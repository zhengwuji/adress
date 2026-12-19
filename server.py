# -*- coding: utf-8 -*-
"""
美国地址生成器 - 本地服务（推荐启动方式）

    python server.py            # 打开 http://127.0.0.1:8790/

在静态文件服务之外提供数据更新接口：
    GET  /api/health          健康检查（含端口与更新服务状态）
    GET  /api/ping            探测更新服务是否可用
    GET  /api/generate        生成测试身份（复用常驻 Node worker）
    POST /api/update          触发数据更新（重新下载 GeoNames 全部国家并重建）
    GET  /api/update/status   查询更新进度 {running, started, ok, log[]}
"""
import atexit
import json
import os
import posixpath
import queue
import subprocess
import sys
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parent
PORT = 8790
GENERATE_TIMEOUT = 10.0
ALLOWED_ROOT_FILES = {"index.html", "manifest.webmanifest", "sw.js"}
ALLOWED_STATIC_PREFIXES = ("css/", "js/", "icons/")
EXTENSION_DOWNLOAD = "extension/adress-autofill-mv3.zip"

_state = {"running": False, "started": False, "ok": None, "log": []}
_lock = threading.Lock()


def run_update():
    with _lock:
        _state.update({"running": True, "started": True, "ok": None, "log": []})
    try:
        proc = subprocess.Popen(
            [sys.executable, "-u", str(ROOT / "tools" / "build_data.py"), "--force"],
            cwd=str(ROOT), stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
            text=True, encoding="utf-8", errors="replace")
        for line in proc.stdout:
            with _lock:
                _state["log"].append(line.rstrip())
                _state["log"] = _state["log"][-200:]
        code = proc.wait()
        with _lock:
            _state["ok"] = (code == 0)
            _state["log"].append(f"[exit {code}]")
    except Exception as e:
        with _lock:
            _state["ok"] = False
            _state["log"].append(f"ERROR: {e}")
    finally:
        with _lock:
            _state["running"] = False


# 常驻 Node worker：通过 stdin/stdout 的 JSON 行协议复用 generate.js，
# 避免每次 /api/generate 请求都重新冷启动 node 进程。
_NODE_WORKER_JS = r"""
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { pathToFileURL } from "node:url";

// 保证 stdout 只输出 JSON 行协议；库内调试输出改到 stderr。
for (const name of ["log", "info", "debug", "warn"]) {
  console[name] = (...args) => console.error(...args);
}

const root = process.cwd();
const generatePath = path.join(root, "Workers 和 Pages", "functions", "api", "generate.js");
const { onRequestGet } = await import(pathToFileURL(generatePath).href);

const env = {
  ASSETS: {
    async fetch(u) {
      const p = new URL(u).pathname.replace(/^\/+/, "");
      const file = path.resolve(root, p);
      const prefix = root.endsWith(path.sep) ? root : root + path.sep;
      if (file !== root && !file.startsWith(prefix)) return new Response("not found", { status: 404 });
      if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
        return new Response("not found", { status: 404 });
      }
      const text = fs.readFileSync(file, "utf-8");
      return new Response(text, { status: 200, headers: { "Content-Type": "application/json" } });
    }
  }
};

function send(obj) {
  process.stdout.write(JSON.stringify(obj) + "\n");
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
for await (const line of rl) {
  if (!line || !line.trim()) continue;
  let id = null;
  try {
    const req = JSON.parse(line);
    id = req.id ?? null;
    const rawQuery = typeof req.query === "string" ? req.query : "";
    const url = "http://127.0.0.1/api/generate" +
      (rawQuery ? (rawQuery.startsWith("?") ? rawQuery : "?" + rawQuery) : "");
    const res = await onRequestGet({ request: new Request(url), env });
    const body = await res.text();
    send({ id, ok: true, status: res.status, body });
  } catch (err) {
    send({ id, ok: false, error: String((err && err.stack) || err) });
  }
}
"""


class NodeGenerateWorker:
    """线程安全的常驻 Node 生成器；异常自动重启，关闭时清理子进程。"""

    def __init__(self, root: Path):
        self.root = root
        self._lock = threading.Lock()
        self._proc = None
        self._responses = None
        self._next_id = 0
        self._closed = False

    @staticmethod
    def _reader(proc, responses):
        try:
            stream = proc.stdout
            if stream is None:
                return
            for line in stream:
                responses.put(line.rstrip("\r\n"))
        except Exception:
            pass
        finally:
            # None 表示 worker 输出流结束（进程退出或管道断开）
            responses.put(None)

    def _spawn_locked(self):
        env = os.environ.copy()
        env["PYTHONIOENCODING"] = "utf-8"
        env["NODE_NO_WARNINGS"] = "1"
        proc = subprocess.Popen(
            ["node", "--input-type=module", "-e", _NODE_WORKER_JS],
            cwd=str(self.root),
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            text=True,
            encoding="utf-8",
            errors="replace",
            bufsize=1,
            env=env,
        )
        responses = queue.Queue()
        self._proc = proc
        self._responses = responses
        threading.Thread(
            target=self._reader, args=(proc, responses), daemon=True,
            name="node-generate-reader",
        ).start()

    def _stop_locked(self):
        proc = self._proc
        self._proc = None
        self._responses = None
        if proc is None:
            return
        try:
            if proc.stdin is not None:
                proc.stdin.close()
        except Exception:
            pass
        if proc.poll() is None:
            try:
                # 关闭 stdin 后 worker 的 readline 循环会结束并正常退出
                proc.wait(timeout=1.0)
            except subprocess.TimeoutExpired:
                try:
                    proc.terminate()
                except Exception:
                    pass
                try:
                    proc.wait(timeout=2.0)
                except subprocess.TimeoutExpired:
                    try:
                        proc.kill()
                    except Exception:
                        pass
                    try:
                        proc.wait(timeout=1.0)
                    except Exception:
                        pass
        try:
            if proc.stdout is not None:
                proc.stdout.close()
        except Exception:
            pass
        try:
            if proc.stderr is not None:
                proc.stderr.close()
        except Exception:
            pass

    def _request_locked(self, query: str, timeout: float):
        proc = self._proc
        responses = self._responses
        if proc is None or proc.stdin is None or responses is None:
            raise RuntimeError("node worker is not running")
        if proc.poll() is not None:
            raise RuntimeError("node worker exited")

        self._next_id += 1
        req_id = self._next_id
        payload = json.dumps({"id": req_id, "query": query}, ensure_ascii=False)
        try:
            proc.stdin.write(payload + "\n")
            proc.stdin.flush()
        except Exception as exc:
            raise RuntimeError(f"node worker write failed: {exc}") from exc

        try:
            raw = responses.get(timeout=timeout)
        except queue.Empty as exc:
            raise TimeoutError("node worker timed out") from exc
        if raw is None:
            raise RuntimeError("node worker closed stdout")
        try:
            msg = json.loads(raw)
        except json.JSONDecodeError as exc:
            raise RuntimeError(f"invalid node worker response: {raw[:200]}") from exc
        if not isinstance(msg, dict) or msg.get("id") != req_id:
            raise RuntimeError("node worker response id mismatch")
        if not msg.get("ok"):
            raise RuntimeError(str(msg.get("error") or "node worker error"))
        return msg

    def generate(self, query: str, timeout: float = GENERATE_TIMEOUT):
        with self._lock:
            if self._closed:
                raise RuntimeError("node worker closed")
            last_exc = None
            # 第一次失败后停止旧进程、自动重启并重试一次；仍失败则交给调用方回退。
            for _attempt in range(2):
                try:
                    if self._proc is None or self._proc.poll() is not None:
                        self._stop_locked()
                        self._spawn_locked()
                    return self._request_locked(query, timeout)
                except Exception as exc:
                    last_exc = exc
                    self._stop_locked()
            raise RuntimeError(f"node worker failed after restart: {last_exc}")

    def close(self):
        with self._lock:
            self._closed = True
            self._stop_locked()


_generator = NodeGenerateWorker(ROOT)


@atexit.register
def _shutdown_generator():
    try:
        _generator.close()
    except Exception:
        pass


def _generate_once_fallback(query: str):
    """单次 Node 冷启动回退路径（常驻 worker 重启失败时使用）。"""
    proc = subprocess.run(
        ["node", str(ROOT / "tools" / "api_generate.mjs"), query],
        cwd=str(ROOT), capture_output=True, text=True, encoding="utf-8",
        errors="replace", timeout=GENERATE_TIMEOUT,
    )
    if proc.returncode != 0:
        raise RuntimeError((proc.stderr or "").strip() or f"node exited {proc.returncode}")
    out = json.loads(proc.stdout)
    if not isinstance(out, dict) or "body" not in out:
        raise RuntimeError("invalid generate output")
    return out


def _static_rel_path(raw_path: str):
    """把请求路径解码并规范化；只返回安全的相对路径或 None。"""
    if not raw_path.startswith("/"):
        return None
    try:
        decoded = unquote(raw_path, errors="strict")
    except UnicodeDecodeError:
        return None
    if "\x00" in decoded:
        return None
    decoded = decoded.replace("\\", "/")
    rel = posixpath.normpath(decoded.lstrip("/"))
    if rel in ("", "."):
        return "index.html"
    if rel == ".." or rel.startswith("../") or rel.startswith("/"):
        return None
    return rel


def _allowed_static_file(rel: str):
    if not rel:
        return None
    lower = rel.lower()
    parts = lower.split("/")
    # 纵深防御：即便站点白名单目录内出现敏感段/扩展名，也一律拒绝。
    if any(part == ".git" or part == "server.py" or part == "tools" or part == ".env"
           or part.startswith(".env.") or part == "workers 和 pages" for part in parts):
        return None
    if lower.endswith(".txt"):
        return None
    if lower.endswith(".zip") and rel != EXTENSION_DOWNLOAD:
        return None
    allowed = rel in ALLOWED_ROOT_FILES or rel == EXTENSION_DOWNLOAD
    if not allowed:
        allowed = any(rel.startswith(prefix) for prefix in ALLOWED_STATIC_PREFIXES)
    if not allowed:
        return None
    try:
        target = (ROOT / rel).resolve()
        if not target.is_relative_to(ROOT):
            return None
        if not target.is_file():
            return None
        return target
    except (OSError, ValueError):
        return None


class LocalHTTPServer(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=str(ROOT), **kw)

    def log_message(self, fmt, *args):
        pass  # 静默访问日志

    def _raw_path(self):
        return self.path.split("?", 1)[0].split("#", 1)[0]

    def _json(self, obj, code=200, head_only=False):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        if not head_only:
            self.wfile.write(body)

    def _raw_json(self, body_str, code=200):
        body = (body_str if isinstance(body_str, str) else str(body_str)).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        try:
            self.wfile.write(body)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def _not_found(self, head_only=False):
        return self._json({"ok": False, "error": "not found"}, 404, head_only=head_only)

    def _serve_static(self, head_only=False):
        rel = _static_rel_path(self._raw_path())
        if _allowed_static_file(rel) is None:
            return self._not_found(head_only=head_only)
        if head_only:
            return super().do_HEAD()
        return super().do_GET()

    def _handle_generate(self, query: str):
        try:
            try:
                out = _generator.generate(query, GENERATE_TIMEOUT)
            except Exception:
                out = _generate_once_fallback(query)
            return self._raw_json(out.get("body", ""), int(out.get("status", 200)))
        except Exception as e:
            return self._json({"ok": False, "error": str(e)}, 500)

    def do_GET(self):
        parsed = urlsplit(self.path)
        route = parsed.path
        if route == "/api/health":
            return self._json({"ok": True, "port": PORT, "updater": True})
        if route == "/api/ping":
            return self._json({"ok": True, "updater": True})
        if route == "/api/client-context":
            return self._json({"ok": True, "ip": self.client_address[0], "local": True})
        if route == "/api/generate":
            return self._handle_generate(parsed.query)
        if route == "/api/update/status":
            with _lock:
                return self._json({k: (list(v) if isinstance(v, list) else v) for k, v in _state.items()})
        return self._serve_static()

    def do_HEAD(self):
        parsed = urlsplit(self.path)
        if parsed.path in ("/api/health", "/api/ping", "/api/client-context", "/api/update/status"):
            route = parsed.path
            if route == "/api/health":
                return self._json({"ok": True, "port": PORT, "updater": True}, head_only=True)
            if route == "/api/ping":
                return self._json({"ok": True, "updater": True}, head_only=True)
            if route == "/api/client-context":
                return self._json({"ok": True, "ip": self.client_address[0], "local": True}, head_only=True)
            with _lock:
                return self._json({k: (list(v) if isinstance(v, list) else v) for k, v in _state.items()}, head_only=True)
        return self._serve_static(head_only=True)

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Max-Age", "600")
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_POST(self):
        route = urlsplit(self.path).path
        if route == "/api/update":
            try:
                length = int(self.headers.get("Content-Length") or 0)
            except ValueError:
                length = 0
            if 0 < length <= 1_048_576:
                try:
                    self.rfile.read(length)
                except Exception:
                    pass
            with _lock:
                if _state["running"]:
                    return self._json({"ok": False, "error": "already running"}, 409)
                threading.Thread(target=run_update, daemon=True).start()
            return self._json({"ok": True, "started": True})
        return self._json({"ok": False, "error": "not found"}, 404)


def main():
    if hasattr(sys.stdout, "reconfigure"):
        try:
            sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        except Exception:
            pass
    server = LocalHTTPServer(("127.0.0.1", PORT), Handler)
    print(f"美国地址生成器已启动: http://127.0.0.1:{PORT}/")
    print("数据更新接口已启用（页面右上角「更新数据」按钮可用）")
    print("按 Ctrl+C 停止")
    try:
        server.serve_forever(poll_interval=0.2)
    except KeyboardInterrupt:
        print("\n正在停止…")
    finally:
        try:
            server.server_close()
        finally:
            _generator.close()
        print("已停止")


if __name__ == "__main__":
    main()
