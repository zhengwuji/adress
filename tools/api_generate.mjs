// 本地 server.py 与命令行共用的 /api/generate 执行入口，直接复用 Pages Functions 的 generate.js
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { onRequestGet } from "../Workers 和 Pages/functions/api/generate.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const rawQuery = process.argv[2] || "";
const url = "http://127.0.0.1/api/generate" + (rawQuery ? (rawQuery.startsWith("?") ? rawQuery : "?" + rawQuery) : "");

const env = {
  ASSETS: {
    async fetch(u) {
      const p = new URL(u).pathname.replace(/^\/+/, "");
      const file = path.join(ROOT, p);
      if (!fs.existsSync(file)) return new Response("not found", { status: 404 });
      const text = fs.readFileSync(file, "utf-8");
      return new Response(text, { status: 200, headers: { "Content-Type": "application/json" } });
    }
  }
};

const res = await onRequestGet({ request: new Request(url), env });
const body = await res.text();
process.stdout.write(JSON.stringify({ status: res.status, body }));
