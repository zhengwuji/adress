/* 纯前端零依赖 QR Code 生成器（UMD + CommonJS/ESM 双兼容）
 * 标准 ISO/IEC 18004：UTF-8 Byte 模式、Version 1–10 自动选择、ECC L/M/Q/H、
 * 完整 Reed-Solomon 纠错、8 种掩码最优罚分选择、对齐/定位/时序图形、格式与版本信息。
 * 无任何外部 CDN、图片或伪二维码占位。
 */
(function (global) {
  "use strict";

  const MIN_VERSION = 1;
  const MAX_VERSION = 10;
  const ECL_FORMAT_BITS = { L: 1, M: 0, Q: 3, H: 2 };

  /* 每块纠错码字数（下标为版本号 1..10） */
  const ECC_PER_BLOCK = {
    L: [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18],
    M: [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26],
    Q: [-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24],
    H: [-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28]
  };

  /* 纠错块数量 */
  const NUM_BLOCKS = {
    L: [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4],
    M: [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5],
    Q: [-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8],
    H: [-1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8]
  };

  const PENALTY_N1 = 3;
  const PENALTY_N2 = 3;
  const PENALTY_N3 = 40;
  const PENALTY_N4 = 10;

  function getNumRawDataModules(ver) {
    let result = (16 * ver + 128) * ver + 64;
    if (ver >= 2) {
      const numAlign = Math.floor(ver / 7) + 2;
      result -= (25 * numAlign - 10) * numAlign - 55;
      if (ver >= 7) result -= 36;
    }
    return result;
  }

  function getNumDataCodewords(ver, ecl) {
    return Math.floor(getNumRawDataModules(ver) / 8) - ECC_PER_BLOCK[ecl][ver] * NUM_BLOCKS[ecl][ver];
  }

  function getAlignmentPatternPositions(ver) {
    if (ver === 1) return [];
    const numAlign = Math.floor(ver / 7) + 2;
    const step = Math.ceil((ver * 4 + 4) / (numAlign * 2 - 2)) * 2;
    const result = [6];
    for (let pos = ver * 4 + 10; result.length < numAlign; pos -= step) result.splice(1, 0, pos);
    return result;
  }

  function getBit(x, i) { return ((x >>> i) & 1) !== 0; }

  function utf8Bytes(str) {
    if (typeof TextEncoder !== "undefined") return Array.from(new TextEncoder().encode(str));
    const out = [];
    for (let i = 0; i < str.length; i++) {
      let cp = str.codePointAt(i);
      if (cp > 0xFFFF) i++;
      if (cp < 0x80) out.push(cp);
      else if (cp < 0x800) out.push(0xC0 | (cp >> 6), 0x80 | (cp & 0x3F));
      else if (cp < 0x10000) out.push(0xE0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3F), 0x80 | (cp & 0x3F));
      else out.push(0xF0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3F), 0x80 | ((cp >> 6) & 0x3F), 0x80 | (cp & 0x3F));
    }
    return out;
  }

  /* ================= GF(256) Reed-Solomon ================= */
  function rsMultiply(x, y) {
    let z = 0;
    for (let i = 7; i >= 0; i--) {
      z = (z << 1) ^ ((z >>> 7) * 0x11D);
      z ^= ((y >>> i) & 1) * x;
    }
    return z & 0xFF;
  }

  function rsComputeDivisor(degree) {
    const result = [];
    for (let i = 0; i < degree - 1; i++) result.push(0);
    result.push(1);
    let root = 1;
    for (let i = 0; i < degree; i++) {
      for (let j = 0; j < result.length; j++) {
        result[j] = rsMultiply(result[j], root);
        if (j + 1 < result.length) result[j] ^= result[j + 1];
      }
      root = rsMultiply(root, 0x02);
    }
    return result;
  }

  function rsComputeRemainder(data, divisor) {
    const result = divisor.map(() => 0);
    for (const b of data) {
      const factor = b ^ result.shift();
      result.push(0);
      for (let i = 0; i < divisor.length; i++) result[i] ^= rsMultiply(divisor[i], factor);
    }
    return result;
  }

  /* ================= 位缓冲 ================= */
  function appendBits(bits, val, len) {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  }

  function bytesFromBits(bits) {
    const out = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      out.push(b);
    }
    return out;
  }

  function charCountBits(ver) { return ver <= 9 ? 8 : 16; }

  function addEccAndInterleave(data, version, ecl) {
    const numBlocks = NUM_BLOCKS[ecl][version];
    const blockEccLen = ECC_PER_BLOCK[ecl][version];
    const rawCodewords = Math.floor(getNumRawDataModules(version) / 8);
    const numShortBlocks = numBlocks - rawCodewords % numBlocks;
    const shortBlockLen = Math.floor(rawCodewords / numBlocks);
    const blocks = [];
    const rsDiv = rsComputeDivisor(blockEccLen);
    for (let i = 0, k = 0; i < numBlocks; i++) {
      const datLen = shortBlockLen - blockEccLen + (i < numShortBlocks ? 0 : 1);
      const dat = data.slice(k, k + datLen);
      k += datLen;
      const ecc = rsComputeRemainder(dat, rsDiv);
      const blk = dat.slice();
      if (i < numShortBlocks) blk.push(0); // 短块占位，交织时跳过
      for (const e of ecc) blk.push(e);
      blocks.push(blk);
    }
    const result = [];
    for (let i = 0; i < blocks[0].length; i++) {
      for (let j = 0; j < blocks.length; j++) {
        if (i !== shortBlockLen - blockEccLen || j >= numShortBlocks) result.push(blocks[j][i]);
      }
    }
    return result;
  }

  /* ================= 矩阵构建 ================= */
  function makeMatrix(version, ecl, allCodewords, maskOpt) {
    const size = version * 4 + 17;
    const modules = [];
    const isFunction = [];
    for (let y = 0; y < size; y++) {
      modules.push(new Array(size).fill(false));
      isFunction.push(new Array(size).fill(false));
    }

    function setFunctionModule(x, y, isDark) {
      if (x < 0 || y < 0 || x >= size || y >= size) return;
      modules[y][x] = isDark;
      isFunction[y][x] = true;
    }

    function drawFinderPattern(x, y) {
      for (let dy = -4; dy <= 4; dy++) {
        for (let dx = -4; dx <= 4; dx++) {
          const dist = Math.max(Math.abs(dx), Math.abs(dy));
          const xx = x + dx, yy = y + dy;
          if (xx >= 0 && yy >= 0 && xx < size && yy < size) {
            setFunctionModule(xx, yy, dist !== 2 && dist !== 4);
          }
        }
      }
    }

    function drawAlignmentPattern(x, y) {
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          setFunctionModule(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
        }
      }
    }

    function drawFormatBits(mask) {
      const data = (ECL_FORMAT_BITS[ecl] << 3) | mask;
      let rem = data;
      for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
      const bits = ((data << 10) | rem) ^ 0x5412;
      for (let i = 0; i <= 5; i++) setFunctionModule(8, i, getBit(bits, i));
      setFunctionModule(8, 7, getBit(bits, 6));
      setFunctionModule(8, 8, getBit(bits, 7));
      setFunctionModule(7, 8, getBit(bits, 8));
      for (let i = 9; i < 15; i++) setFunctionModule(14 - i, 8, getBit(bits, i));
      for (let i = 0; i < 8; i++) setFunctionModule(size - 1 - i, 8, getBit(bits, i));
      for (let i = 8; i < 15; i++) setFunctionModule(8, size - 15 + i, getBit(bits, i));
      setFunctionModule(8, size - 8, true); // 暗模块
    }

    function drawVersion() {
      if (version < 7) return;
      let rem = version;
      for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1F25);
      const bits = (version << 12) | rem;
      for (let i = 0; i < 18; i++) {
        const bit = getBit(bits, i);
        const a = size - 11 + (i % 3);
        const b = Math.floor(i / 3);
        setFunctionModule(a, b, bit);
        setFunctionModule(b, a, bit);
      }
    }

    /* 1) 时序图形 */
    for (let i = 0; i < size; i++) {
      setFunctionModule(6, i, i % 2 === 0);
      setFunctionModule(i, 6, i % 2 === 0);
    }
    /* 2) 定位图形 */
    drawFinderPattern(3, 3);
    drawFinderPattern(size - 4, 3);
    drawFinderPattern(3, size - 4);
    /* 3) 对齐图形 */
    const alignPos = getAlignmentPatternPositions(version);
    const nAlign = alignPos.length;
    for (let i = 0; i < nAlign; i++) {
      for (let j = 0; j < nAlign; j++) {
        if ((i === 0 && j === 0) || (i === 0 && j === nAlign - 1) || (i === nAlign - 1 && j === 0)) continue;
        drawAlignmentPattern(alignPos[i], alignPos[j]);
      }
    }
    /* 4) 预留格式信息（占位），5) 版本信息 */
    drawFormatBits(0);
    drawVersion();

    /* 6) 数据码字按蛇形排布 */
    let bitIndex = 0;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert++) {
        for (let j = 0; j < 2; j++) {
          const x = right - j;
          const upward = ((right + 1) & 2) === 0;
          const y = upward ? size - 1 - vert : vert;
          if (!isFunction[y][x] && bitIndex < allCodewords.length * 8) {
            modules[y][x] = getBit(allCodewords[bitIndex >>> 3], 7 - (bitIndex & 7));
            bitIndex++;
          }
        }
      }
    }

    function applyMask(mask) {
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          if (isFunction[y][x]) continue;
          let invert;
          switch (mask) {
            case 0: invert = (x + y) % 2 === 0; break;
            case 1: invert = y % 2 === 0; break;
            case 2: invert = x % 3 === 0; break;
            case 3: invert = (x + y) % 3 === 0; break;
            case 4: invert = (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0; break;
            case 5: invert = (x * y) % 2 + (x * y) % 3 === 0; break;
            case 6: invert = ((x * y) % 2 + (x * y) % 3) % 2 === 0; break;
            case 7: invert = ((x + y) % 2 + (x * y) % 3) % 2 === 0; break;
            default: throw new Error("invalid mask: " + mask);
          }
          if (invert) modules[y][x] = !modules[y][x];
        }
      }
    }

    function finderPenaltyAddHistory(currentRunLength, runHistory) {
      if (runHistory[0] === 0) currentRunLength += size;
      runHistory.pop();
      runHistory.unshift(currentRunLength);
    }

    function finderPenaltyCountPatterns(runHistory) {
      const n = runHistory[1];
      const core = n > 0 && runHistory[2] === n && runHistory[3] === n * 3 && runHistory[4] === n && runHistory[5] === n;
      return (core && runHistory[0] >= n * 4 && runHistory[6] >= n ? 1 : 0)
        + (core && runHistory[6] >= n * 4 && runHistory[0] >= n ? 1 : 0);
    }

    function finderPenaltyTerminateAndCount(currentRunColor, currentRunLength, runHistory) {
      if (currentRunColor) {
        finderPenaltyAddHistory(currentRunLength, runHistory);
        currentRunLength = 0;
      }
      currentRunLength += size;
      finderPenaltyAddHistory(currentRunLength, runHistory);
      return finderPenaltyCountPatterns(runHistory);
    }

    function getPenaltyScore() {
      let result = 0;
      for (let y = 0; y < size; y++) {
        let runColor = false, runX = 0;
        const hist = [0, 0, 0, 0, 0, 0, 0];
        for (let x = 0; x < size; x++) {
          if (modules[y][x] === runColor) {
            runX++;
            if (runX === 5) result += PENALTY_N1;
            else if (runX > 5) result++;
          } else {
            finderPenaltyAddHistory(runX, hist);
            if (!runColor) result += finderPenaltyCountPatterns(hist) * PENALTY_N3;
            runColor = modules[y][x];
            runX = 1;
          }
        }
        result += finderPenaltyTerminateAndCount(runColor, runX, hist) * PENALTY_N3;
      }
      for (let x = 0; x < size; x++) {
        let runColor = false, runY = 0;
        const hist = [0, 0, 0, 0, 0, 0, 0];
        for (let y = 0; y < size; y++) {
          if (modules[y][x] === runColor) {
            runY++;
            if (runY === 5) result += PENALTY_N1;
            else if (runY > 5) result++;
          } else {
            finderPenaltyAddHistory(runY, hist);
            if (!runColor) result += finderPenaltyCountPatterns(hist) * PENALTY_N3;
            runColor = modules[y][x];
            runY = 1;
          }
        }
        result += finderPenaltyTerminateAndCount(runColor, runY, hist) * PENALTY_N3;
      }
      for (let y = 0; y < size - 1; y++) {
        for (let x = 0; x < size - 1; x++) {
          const color = modules[y][x];
          if (color === modules[y][x + 1] && color === modules[y + 1][x] && color === modules[y + 1][x + 1]) {
            result += PENALTY_N2;
          }
        }
      }
      let dark = 0;
      for (const row of modules) for (const c of row) if (c) dark++;
      const total = size * size;
      const k = Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1;
      result += k * PENALTY_N4;
      return result;
    }

    let chosenMask = maskOpt;
    if (chosenMask === undefined || chosenMask === null) {
      let minPenalty = Infinity;
      for (let m = 0; m < 8; m++) {
        applyMask(m);
        drawFormatBits(m);
        const penalty = getPenaltyScore();
        if (penalty < minPenalty) {
          chosenMask = m;
          minPenalty = penalty;
        }
        applyMask(m);
      }
    } else {
      chosenMask = Number(chosenMask);
      if (!Number.isInteger(chosenMask) || chosenMask < 0 || chosenMask > 7) throw new Error("invalid mask: " + maskOpt);
    }
    applyMask(chosenMask);
    drawFormatBits(chosenMask);

    return {
      size,
      version,
      ecc: ecl,
      mask: chosenMask,
      modules: modules,
      get: function (x, y) { return !!modules[y][x]; }
    };
  }

  /* ================= 公开 API ================= */
  function encodeMatrix(text, opts) {
    opts = opts || {};
    const ecl = String(opts.ecc || opts.level || "M").toUpperCase();
    if (!ECC_PER_BLOCK[ecl]) throw new Error("unsupported ECC level: " + ecl);
    const str = text === undefined || text === null ? "" : String(text);
    const bytes = utf8Bytes(str);
    if (bytes.length > 65535) throw new Error("QR data too long");

    let version = opts.version ? parseInt(opts.version, 10) : 0;
    if (version) {
      if (version < MIN_VERSION || version > MAX_VERSION) throw new Error("version out of range 1..10: " + opts.version);
      const need = 4 + charCountBits(version) + bytes.length * 8;
      if (need > getNumDataCodewords(version, ecl) * 8) throw new Error("data too long for version " + version);
    } else {
      for (let v = MIN_VERSION; v <= MAX_VERSION; v++) {
        const need = 4 + charCountBits(v) + bytes.length * 8;
        if (need <= getNumDataCodewords(v, ecl) * 8) { version = v; break; }
      }
      if (!version) throw new Error("data too long for QR version 1..10 (ecc " + ecl + ")");
    }

    const bits = [];
    appendBits(bits, 0x4, 4); // Byte mode
    appendBits(bits, bytes.length, charCountBits(version));
    for (const b of bytes) appendBits(bits, b, 8);

    const dataCapacityBits = getNumDataCodewords(version, ecl) * 8;
    appendBits(bits, 0, Math.min(4, dataCapacityBits - bits.length));
    appendBits(bits, 0, (8 - (bits.length % 8)) % 8);
    for (let padByte = 0xEC; bits.length < dataCapacityBits; padByte ^= 0xEC ^ 0x11) appendBits(bits, padByte, 8);

    const dataCodewords = bytesFromBits(bits);
    const allCodewords = addEccAndInterleave(dataCodewords, version, ecl);
    return makeMatrix(version, ecl, allCodewords, opts.mask);
  }

  function escapeXml(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function toSvg(text, opts) {
    opts = opts || {};
    const qr = encodeMatrix(text, opts);
    const margin = opts.margin === undefined ? 4 : Math.max(0, Math.floor(Number(opts.margin)) || 0);
    const dim = qr.size + margin * 2;
    const px = opts.size ? Math.max(16, Math.floor(Number(opts.size))) : Math.round(dim * 4);
    const dark = opts.dark || "#000000";
    const light = opts.light || "#ffffff";
    let d = "";
    for (let y = 0; y < qr.size; y++) {
      let x = 0;
      while (x < qr.size) {
        if (!qr.modules[y][x]) { x++; continue; }
        let run = 1;
        while (x + run < qr.size && qr.modules[y][x + run]) run++;
        d += `M${x + margin},${y + margin}h${run}v1h-${run}z`;
        x += run;
      }
    }
    const title = opts.title ? `<title>${escapeXml(opts.title)}</title>` : "";
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dim} ${dim}" width="${px}" height="${px}" shape-rendering="crispEdges" role="img" aria-label="QR Code">`
      + title
      + `<rect width="${dim}" height="${dim}" fill="${escapeXml(light)}"/>`
      + `<path d="${d}" fill="${escapeXml(dark)}"/>`
      + `</svg>`;
  }

  const QR_CORE = {
    VERSION: "1.0.0",
    MIN_VERSION: MIN_VERSION,
    MAX_VERSION: MAX_VERSION,
    ECC_PER_BLOCK: ECC_PER_BLOCK,
    NUM_BLOCKS: NUM_BLOCKS,
    getNumRawDataModules: getNumRawDataModules,
    getNumDataCodewords: getNumDataCodewords,
    getAlignmentPatternPositions: getAlignmentPatternPositions,
    rsMultiply: rsMultiply,
    rsComputeDivisor: rsComputeDivisor,
    rsComputeRemainder: rsComputeRemainder,
    encodeMatrix: encodeMatrix,
    toSvg: toSvg
  };

  global.QR_CORE = QR_CORE;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = QR_CORE;
    module.exports.default = QR_CORE;
  }
})(typeof window !== "undefined" ? window : globalThis);
