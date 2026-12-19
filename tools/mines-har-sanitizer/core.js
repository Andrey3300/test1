'use strict';
// Fa Chai Gaming — Mines (game 27009) local HAR sanitizer & SFS2X protocol extractor.
// Designed for captures from https://slotslaunch.com/fa-chai/mines and compatible mirrors.
// Runs 100% locally in memory; strips URLs, hosts, IPs, headers, cookies, tokens, nicknames, and raw balances.
const MinesHarSanitizer = (() => {
  const GAME_CODE = '27009';
  const MAX_BYTES = 128 * 1024 * 1024;
  const MAX_BODY = 6 * 1024 * 1024;
  const MAX_NODES = 3000000;
  const MAX_ENTRIES = 200000;

  const SYMBOL_NAMES = Object.freeze({
    0: 'NOT_STEPPED',
    1: 'STEPPED',
    2: 'BOMB_NOT_STEPPED',
    3: 'BOMB_STEPPED',
    4: 'GIFT_ONE',
    5: 'GIFT_TWO',
    6: 'GIFT_THREE',
    7: 'GIFT_FOUR',
    8: 'FLAG',
    9: 'AUTO_SET',
    10: 'GRAY_BOARD',
    11: 'GRAY_BOMB'
  });

  const KNOWN_EXT_COMMANDS = new Set([
    'EV_CS_MINESWEEPER_BET',
    'EV_CS_MINESWEEPER_NEXT_WIN',
    'EV_CS_MINESWEEPER_SPIN',
    'EV_CS_MINESWEEPER_CASH_OUT',
    'EV_CS_MINESWEEPER_RNG',
    'EV_CS_SET_FEATURE',
    'EV_SC_GAME_INIT',
    'EV_SC_MINESWEEPER_NEXT_WIN',
    'EV_SC_MINESWEEPER_BET_SUCCESS',
    'EV_SC_MINESWEEPER_RESULT',
    'EV_SC_ERROR_NOTIFY',
    'LobbyInfo',
    'TI',
    'SetPointsResult',
    'maintainNotify'
  ]);

  const SFS_SYSTEM_ACTIONS = Object.freeze({
    0: 'Handshake',
    1: 'Login',
    2: 'Logout',
    3: 'GetRoomList',
    4: 'JoinRoom',
    5: 'AutoJoin',
    6: 'CreateRoom',
    7: 'GenericMessage',
    8: 'ChangeRoomName',
    9: 'ChangeRoomPassword',
    10: 'ObjectMessage',
    11: 'SetRoomVariables',
    12: 'SetUserVariables',
    13: 'CallExtension',
    14: 'LeaveRoom',
    15: 'SubscribeRoomGroup',
    16: 'UnsubscribeRoomGroup',
    17: 'SpectatorToPlayer',
    18: 'PlayerToSpectator',
    19: 'ChangeRoomCapacity',
    20: 'PublicMessage',
    21: 'PrivateMessage',
    22: 'ModeratorMessage',
    23: 'AdminMessage',
    24: 'KickUser',
    25: 'BanUser',
    26: 'FindRooms',
    27: 'FindUsers',
    28: 'PingPong',
    29: 'SetUserPosition',
    1000: 'UserEnterRoom',
    1001: 'UserCountChange',
    1002: 'UserLost',
    1003: 'RoomLost',
    1004: 'UserExitRoom',
    1005: 'ClientDisconnection'
  });

  const SFS_TYPE = Object.freeze({
    NULL: 0,
    BOOL: 1,
    BYTE: 2,
    SHORT: 3,
    INT: 4,
    LONG: 5,
    FLOAT: 6,
    DOUBLE: 7,
    UTF_STRING: 8,
    BOOL_ARRAY: 9,
    BYTE_ARRAY: 10,
    SHORT_ARRAY: 11,
    INT_ARRAY: 12,
    LONG_ARRAY: 13,
    FLOAT_ARRAY: 14,
    DOUBLE_ARRAY: 15,
    UTF_STRING_ARRAY: 16,
    SFS_ARRAY: 17,
    SFS_OBJECT: 18,
    TEXT: 20
  });

  const PRIVATE_KEYS = new Set([
    'token', 'tk', 'bk', 'key', 'secret', 'password', 'pw', 'pass', 'auth', 'authorization',
    'cookie', 'setcookie', 'session', 'sessionid', 'sessionuuid', 'jwt', 'bearer',
    'nickname', 'username', 'un', 'name', 'playername', 'playerid', 'accountid', 'uid', 'userid',
    'ip', 'ipaddress', 'clientip', 'serverip', 'serveripaddress', 'host', 'hostname', 'domain', 'origin',
    'referer', 'url', 'uri', 'lobbyurl', 'cashierurl', 'historyurl', 'apipath', 'cdnurl', 'cdnresurl',
    'weburl', 'zn', 'zone', 'rn', 'room', 'roomname', 'roomid', 'gameseqno', 'roundid', 'seq', 'rng',
    'currency', 'currencycode', 'country', 'languagecode', 'useragent', 'wallet', 'signature', 'sig', 'hash',
    'servertime', 'launchdata', 'customdata'
  ]);

  const BALANCE_KEYS = new Set(['userpoint', 'balance', 'accountbalance', 'realbalance', 'bonusbalance', 'point']);
  const TIMESTAMP_KEYS = new Set(['timestamp', 'tis', 'time', 'ts']);

  const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const own = (v, k) => Object.prototype.hasOwnProperty.call(v, k);
  const round2 = v => Math.round(v * 100) / 100;
  const round4 = v => Math.round(v * 10000) / 10000;
  const normKey = k => String(k || '').toLowerCase().replace(/[^a-z0-9]/g, '');

  const utf8Decoder = typeof TextDecoder !== 'undefined' ? new TextDecoder('utf-8', { fatal: false }) : null;
  function bytesToUtf8(u8) {
    if (utf8Decoder) return utf8Decoder.decode(u8);
    if (typeof Buffer !== 'undefined') return Buffer.from(u8).toString('utf8');
    let out = '';
    for (let i = 0; i < u8.length; i++) out += String.fromCharCode(u8[i]);
    return out;
  }

  function base64ToBytes(str) {
    if (typeof str !== 'string') return null;
    const clean = str.replace(/\s+/g, '');
    if (!clean || clean.length % 4 === 1 || !/^[A-Za-z0-9+/_-]*={0,2}$/.test(clean)) return null;
    const std = clean.replace(/-/g, '+').replace(/_/g, '/');
    const pad = std.length % 4 ? std + '='.repeat(4 - (std.length % 4)) : std;
    try {
      if (typeof atob === 'function') {
        const bin = atob(pad);
        const out = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
        return out;
      }
      if (typeof Buffer !== 'undefined') {
        const buf = Buffer.from(pad, 'base64');
        return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
      }
    } catch (_) {}
    return null;
  }

  // --- Synchronous RFC 1950 (zlib) + RFC 1951 (DEFLATE) inflate (zero external dependencies) ---
  const FIXED_LIT_LEN = (() => {
    const lens = new Uint8Array(288);
    for (let i = 0; i <= 143; i++) lens[i] = 8;
    for (let i = 144; i <= 255; i++) lens[i] = 9;
    for (let i = 256; i <= 279; i++) lens[i] = 7;
    for (let i = 280; i <= 287; i++) lens[i] = 8;
    return lens;
  })();
  const FIXED_DIST_LEN = new Uint8Array(32).fill(5);
  const LEN_BASE = [3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258];
  const LEN_EXTRA = [0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0];
  const DIST_BASE = [1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577];
  const DIST_EXTRA = [0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13];
  const CL_ORDER = [16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15];

  function buildHuffTree(lengths) {
    let maxBits = 0;
    for (let i = 0; i < lengths.length; i++) if (lengths[i] > maxBits) maxBits = lengths[i];
    if (maxBits === 0) return { maxBits: 0, counts: new Uint16Array(1), symbols: new Uint16Array(0) };
    const counts = new Uint16Array(maxBits + 1);
    for (let i = 0; i < lengths.length; i++) if (lengths[i] > 0) counts[lengths[i]]++;
    const offsets = new Uint16Array(maxBits + 1);
    let total = 0;
    for (let b = 1; b <= maxBits; b++) {
      offsets[b] = total;
      total += counts[b];
    }
    const symbols = new Uint16Array(total);
    for (let s = 0; s < lengths.length; s++) {
      const len = lengths[s];
      if (len > 0) symbols[offsets[len]++] = s;
    }
    return { maxBits, counts, symbols };
  }

  const FIXED_LIT_TREE = buildHuffTree(FIXED_LIT_LEN);
  const FIXED_DIST_TREE = buildHuffTree(FIXED_DIST_LEN);

  function inflateRaw(src, startOffset) {
    let bytePos = startOffset || 0;
    let bitBuf = 0;
    let bitCount = 0;

    function needBits(n) {
      while (bitCount < n) {
        if (bytePos >= src.length) throw new Error('Unexpected EOF in deflate stream');
        bitBuf |= src[bytePos++] << bitCount;
        bitCount += 8;
      }
    }
    function readBits(n) {
      if (n === 0) return 0;
      needBits(n);
      const val = bitBuf & ((1 << n) - 1);
      bitBuf >>>= n;
      bitCount -= n;
      return val;
    }
    function decodeSym(tree) {
      let code = 0;
      let first = 0;
      let index = 0;
      for (let len = 1; len <= tree.maxBits; len++) {
        code |= readBits(1);
        const count = tree.counts[len];
        if (code - count < first) return tree.symbols[index + (code - first)];
        index += count;
        first += count;
        first <<= 1;
        code <<= 1;
      }
      throw new Error('Invalid Huffman symbol in deflate stream');
    }

    const out = [];
    let isFinal = 0;
    while (!isFinal) {
      isFinal = readBits(1);
      const btype = readBits(2);
      if (btype === 0) {
        bitBuf = 0;
        bitCount = 0;
        if (bytePos + 4 > src.length) throw new Error('Truncated stored block');
        const len = src[bytePos] | (src[bytePos + 1] << 8);
        const nlen = src[bytePos + 2] | (src[bytePos + 3] << 8);
        bytePos += 4;
        if ((len ^ 0xffff) !== nlen) throw new Error('Invalid stored block length');
        if (bytePos + len > src.length) throw new Error('Stored block exceeds input');
        for (let i = 0; i < len; i++) out.push(src[bytePos++]);
      } else if (btype === 1 || btype === 2) {
        let litTree = FIXED_LIT_TREE;
        let distTree = FIXED_DIST_TREE;
        if (btype === 2) {
          const hlit = readBits(5) + 257;
          const hdist = readBits(5) + 1;
          const hclen = readBits(4) + 4;
          const clLens = new Uint8Array(19);
          for (let i = 0; i < hclen; i++) clLens[CL_ORDER[i]] = readBits(3);
          const clTree = buildHuffTree(clLens);
          const allLens = new Uint8Array(hlit + hdist);
          let idx = 0;
          while (idx < hlit + hdist) {
            const sym = decodeSym(clTree);
            if (sym < 16) {
              allLens[idx++] = sym;
            } else if (sym === 16) {
              if (idx === 0) throw new Error('Invalid repeat code');
              const rep = 3 + readBits(2);
              const prev = allLens[idx - 1];
              for (let r = 0; r < rep && idx < allLens.length; r++) allLens[idx++] = prev;
            } else if (sym === 17) {
              const rep = 3 + readBits(3);
              for (let r = 0; r < rep && idx < allLens.length; r++) allLens[idx++] = 0;
            } else if (sym === 18) {
              const rep = 11 + readBits(7);
              for (let r = 0; r < rep && idx < allLens.length; r++) allLens[idx++] = 0;
            }
          }
          litTree = buildHuffTree(allLens.subarray(0, hlit));
          distTree = buildHuffTree(allLens.subarray(hlit));
        }
        while (true) {
          const sym = decodeSym(litTree);
          if (sym < 256) {
            out.push(sym);
          } else if (sym === 256) {
            break;
          } else {
            const li = sym - 257;
            if (li < 0 || li >= LEN_BASE.length) throw new Error('Invalid length symbol');
            const length = LEN_BASE[li] + readBits(LEN_EXTRA[li]);
            const di = decodeSym(distTree);
            if (di < 0 || di >= DIST_BASE.length) throw new Error('Invalid distance symbol');
            const dist = DIST_BASE[di] + readBits(DIST_EXTRA[di]);
            if (dist <= 0 || dist > out.length) throw new Error('Invalid backreference distance');
            for (let k = 0; k < length; k++) out.push(out[out.length - dist]);
          }
          if (out.length > MAX_BODY) throw new Error('Inflated payload exceeds safety limit');
        }
      } else {
        throw new Error('Reserved deflate block type');
      }
    }
    return new Uint8Array(out);
  }

  function inflateZlib(src) {
    if (!(src instanceof Uint8Array) || src.length < 2) throw new Error('Empty zlib stream');
    const cmf = src[0];
    const flg = src[1];
    if ((cmf & 0x0f) === 8 && (((cmf << 8) | flg) % 31) === 0) {
      const fdict = (flg & 0x20) ? 4 : 0;
      if (src.length < 2 + fdict) throw new Error('Truncated zlib header');
      return inflateRaw(src, 2 + fdict);
    }
    // Fallback to raw deflate if packet omitted 2-byte zlib header
    return inflateRaw(src, 0);
  }

  // --- SmartFoxServer 2X (BitSwarmClient 1.7.x) Binary Reader ---
  class BinReader {
    constructor(u8) {
      this.u8 = u8;
      this.dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
      this.pos = 0;
    }
    remaining() { return this.u8.length - this.pos; }
    ensure(n) { if (this.pos + n > this.u8.length) throw new Error('SFS binary EOF'); }
    readUint8() { this.ensure(1); return this.u8[this.pos++]; }
    readInt16() { this.ensure(2); const v = this.dv.getInt16(this.pos, false); this.pos += 2; return v; }
    readUint16() { this.ensure(2); const v = this.dv.getUint16(this.pos, false); this.pos += 2; return v; }
    readInt32() { this.ensure(4); const v = this.dv.getInt32(this.pos, false); this.pos += 4; return v; }
    readUint32() { this.ensure(4); const v = this.dv.getUint32(this.pos, false); this.pos += 4; return v; }
    readFloat32() { this.ensure(4); const v = this.dv.getFloat32(this.pos, false); this.pos += 4; return v; }
    readFloat64() { this.ensure(8); const v = this.dv.getFloat64(this.pos, false); this.pos += 8; return v; }
    readBytes(n) {
      if (n < 0) throw new Error('Negative byte slice');
      this.ensure(n);
      const slice = this.u8.subarray(this.pos, this.pos + n);
      this.pos += n;
      return slice;
    }
  }

  function decodeSfsTypedValue(r, depth) {
    if (depth > 32) throw new Error('SFS nesting depth exceeded');
    const type = r.readUint8();
    switch (type) {
      case SFS_TYPE.NULL: return null;
      case SFS_TYPE.BOOL: return r.readUint8() !== 0;
      case SFS_TYPE.BYTE: return r.readUint8();
      case SFS_TYPE.SHORT: return r.readInt16();
      case SFS_TYPE.INT: return r.readInt32();
      case SFS_TYPE.LONG: {
        const hi = r.readInt32();
        const lo = r.readUint32();
        return hi * 4294967296 + lo;
      }
      case SFS_TYPE.FLOAT: return round4(r.readFloat32());
      case SFS_TYPE.DOUBLE: return r.readFloat64();
      case SFS_TYPE.UTF_STRING: {
        const len = r.readUint16();
        return bytesToUtf8(r.readBytes(len));
      }
      case SFS_TYPE.TEXT: {
        const len = r.readUint32();
        return bytesToUtf8(r.readBytes(len));
      }
      case SFS_TYPE.BOOL_ARRAY: {
        const count = r.readUint16();
        const arr = [];
        for (let i = 0; i < count; i++) arr.push(r.readUint8() !== 0);
        return arr;
      }
      case SFS_TYPE.BYTE_ARRAY: {
        const len = r.readInt32();
        if (len < 0) throw new Error('Negative BYTE_ARRAY len');
        const bytes = r.readBytes(len);
        if (bytes.length > 0 && bytes[0] === SFS_TYPE.SFS_OBJECT) {
          try { return decodeSfsObjectBytes(bytes, depth + 1); } catch (_) {}
        }
        const text = bytesToUtf8(bytes);
        if (text && (text[0] === '{' || text[0] === '[')) {
          try { return JSON.parse(text); } catch (_) {}
        }
        return { __byteArrayLength: bytes.length };
      }
      case SFS_TYPE.SHORT_ARRAY: {
        const count = r.readUint16();
        const arr = [];
        for (let i = 0; i < count; i++) arr.push(r.readInt16());
        return arr;
      }
      case SFS_TYPE.INT_ARRAY: {
        const count = r.readUint16();
        const arr = [];
        for (let i = 0; i < count; i++) arr.push(r.readInt32());
        return arr;
      }
      case SFS_TYPE.LONG_ARRAY: {
        const count = r.readUint16();
        const arr = [];
        for (let i = 0; i < count; i++) {
          const hi = r.readInt32();
          const lo = r.readUint32();
          arr.push(hi * 4294967296 + lo);
        }
        return arr;
      }
      case SFS_TYPE.FLOAT_ARRAY: {
        const count = r.readUint16();
        const arr = [];
        for (let i = 0; i < count; i++) arr.push(round4(r.readFloat32()));
        return arr;
      }
      case SFS_TYPE.DOUBLE_ARRAY: {
        const count = r.readUint16();
        const arr = [];
        for (let i = 0; i < count; i++) arr.push(r.readFloat64());
        return arr;
      }
      case SFS_TYPE.UTF_STRING_ARRAY: {
        const count = r.readUint16();
        const arr = [];
        for (let i = 0; i < count; i++) {
          const len = r.readUint16();
          arr.push(bytesToUtf8(r.readBytes(len)));
        }
        return arr;
      }
      case SFS_TYPE.SFS_ARRAY: {
        r.pos -= 1;
        return decodeSfsArrayReader(r, depth + 1);
      }
      case SFS_TYPE.SFS_OBJECT: {
        r.pos -= 1;
        return decodeSfsObjectReader(r, depth + 1);
      }
      default:
        throw new Error('Unknown SFSDataType: ' + type);
    }
  }

  function decodeSfsArrayReader(r, depth) {
    const t = r.readUint8();
    if (t !== SFS_TYPE.SFS_ARRAY) throw new Error('Expected SFS_ARRAY');
    const size = r.readInt16();
    if (size < 0) throw new Error('Negative SFS_ARRAY size');
    const arr = [];
    for (let i = 0; i < size; i++) arr.push(decodeSfsTypedValue(r, depth));
    return arr;
  }

  function decodeSfsObjectReader(r, depth) {
    const t = r.readUint8();
    if (t !== SFS_TYPE.SFS_OBJECT) throw new Error('Expected SFS_OBJECT');
    const size = r.readUint16();
    const out = {};
    for (let i = 0; i < size; i++) {
      const kLen = r.readUint16();
      const key = bytesToUtf8(r.readBytes(kLen));
      out[key] = decodeSfsTypedValue(r, depth);
    }
    return out;
  }

  function decodeSfsObjectBytes(u8, depth = 0) {
    const r = new BinReader(u8);
    return decodeSfsObjectReader(r, depth);
  }

  function decodeSfsBinaryPackets(bytes) {
    const packets = [];
    if (!(bytes instanceof Uint8Array) || bytes.length < 3) return packets;

    // Case 1: bare SFSObject (starts with SFS_OBJECT = 0x12)
    if (bytes[0] === SFS_TYPE.SFS_OBJECT) {
      try {
        const obj = decodeSfsObjectBytes(bytes, 0);
        if (isObj(obj)) {
          packets.push({ compressed: false, obj });
          return packets;
        }
      } catch (_) {}
    }

    // Case 2: BitSwarm transport framing: [flags(1)] [length(2 or 4)] [payload (optionally zlib)]
    let offset = 0;
    while (offset + 3 <= bytes.length) {
      const flags = bytes[offset];
      if ((flags & 0x80) === 0) break;
      const compressed = (flags & 0x20) !== 0;
      const bigSized = (flags & 0x08) !== 0;
      const hdrLen = bigSized ? 5 : 3;
      if (offset + hdrLen > bytes.length) break;
      const dv = new DataView(bytes.buffer, bytes.byteOffset + offset, hdrLen);
      const bodyLen = bigSized ? dv.getUint32(1, false) : dv.getUint16(1, false);
      if (bodyLen <= 0 || bodyLen > MAX_BODY || offset + hdrLen + bodyLen > bytes.length) break;
      let payload = bytes.subarray(offset + hdrLen, offset + hdrLen + bodyLen);
      offset += hdrLen + bodyLen;
      if (compressed) {
        payload = inflateZlib(payload);
      }
      if (payload.length > 0 && payload[0] === SFS_TYPE.SFS_OBJECT) {
        const obj = decodeSfsObjectBytes(payload, 0);
        packets.push({ compressed, obj });
      }
    }
    return packets;
  }

  // --- Safe JSON parsing & Allowlist Sanitization ---
  function tryParseJson(str) {
    if (typeof str !== 'string') return null;
    const t = str.trim();
    if (!t || (t[0] !== '{' && t[0] !== '[')) return null;
    if (t.length > MAX_BODY) return null;
    try { return JSON.parse(t); } catch (_) { return null; }
  }

  function looksLikeMinesPayload(obj) {
    if (!isObj(obj)) return false;
    if (typeof obj.cmd === 'string' && KNOWN_EXT_COMMANDS.has(obj.cmd)) return true;
    const keys = Object.keys(obj);
    const markers = [
      'probData', 'fieldSize', 'bombCountUpperLimit', 'firstNexWinList', 'jackPotPrice',
      'nextWinList', 'jpLevelIndex', 'betRange', 'picture', 'boardWin', 'currentStep',
      'jackPotTotalWin', 'jackpotList', 'totalBet', 'fieldIndex', 'bombCount', 'colIndex',
      'rowIndex', 'autoPicture', 'isEnd'
    ];
    let hits = 0;
    for (const m of markers) if (own(obj, m)) hits++;
    if (hits >= 2) return true;
    if (keys.includes('body') && typeof obj.body === 'string') {
      const inner = tryParseJson(obj.body);
      if (inner && looksLikeMinesPayload(inner)) return true;
    }
    return false;
  }

  function createSanitizerContext() {
    return {
      firstTimestampMs: null,
      rawStartBalance: null,
      prevRawBalance: null,
      unknownCommands: new Set(),
      unknownFields: new Set(),
      redactedStringCount: 0,
      strippedPrivateKeysCount: 0,
      hasGameInit: false
    };
  }

  function toElapsedMs(rawTs, ctx) {
    if (typeof rawTs !== 'number' || !Number.isFinite(rawTs)) return undefined;
    if (ctx.firstTimestampMs === null) ctx.firstTimestampMs = rawTs;
    const delta = Math.round(rawTs - ctx.firstTimestampMs);
    return delta >= 0 ? delta : 0;
  }

  function recordBalance(rawBal, ctx) {
    if (typeof rawBal !== 'number' || !Number.isFinite(rawBal)) return null;
    const val = Math.round(rawBal);
    if (ctx.rawStartBalance === null) ctx.rawStartBalance = val;
    const delta = ctx.prevRawBalance === null ? 0 : (val - ctx.prevRawBalance);
    ctx.prevRawBalance = val;
    return {
      balanceDelta: delta,
      userPointRelative: val - ctx.rawStartBalance
    };
  }

  function sanitizePictureGrid(grid) {
    if (!Array.isArray(grid) || grid.length < 1 || grid.length > 12) return undefined;
    const out = [];
    for (const col of grid) {
      if (!Array.isArray(col) || col.length < 1 || col.length > 12) return undefined;
      const cOut = [];
      for (const cell of col) {
        if (typeof cell !== 'number' || !Number.isInteger(cell) || cell < -1 || cell > 99) return undefined;
        cOut.push(cell);
      }
      out.push(cOut);
    }
    return out;
  }

  function sanitizeValueRecursive(val, keyHint, ctx, depth = 0, path = '') {
    if (depth > 14) return undefined;
    const nk = normKey(keyHint);
    if (nk && PRIVATE_KEYS.has(nk)) {
      ctx.strippedPrivateKeysCount++;
      return undefined;
    }
    if (val === null) return null;
    if (typeof val === 'boolean') return val;
    if (typeof val === 'number') {
      if (!Number.isFinite(val)) return null;
      return Number.isInteger(val) ? val : round4(val);
    }
    if (typeof val === 'string') {
      // Allow only known commands, parsed nested JSON, or short math numbers; all arbitrary strings are redacted!
      const parsed = tryParseJson(val);
      if (parsed && (isObj(parsed) || Array.isArray(parsed))) {
        return sanitizeValueRecursive(parsed, keyHint, ctx, depth + 1, path);
      }
      if (KNOWN_EXT_COMMANDS.has(val)) return val;
      if (/^-?\d{1,5}(?:\.\d{1,6})?$/.test(val)) return Number(val);
      ctx.redactedStringCount++;
      return '[REDACTED_STR]';
    }
    if (Array.isArray(val)) {
      if (val.length > 2000) return `[ARRAY_LEN_${val.length}]`;
      const out = [];
      for (let i = 0; i < val.length; i++) {
        const sv = sanitizeValueRecursive(val[i], '', ctx, depth + 1, path + '[]');
        if (sv !== undefined) out.push(sv);
      }
      return out;
    }
    if (isObj(val)) {
      const out = {};
      for (const k of Object.keys(val)) {
        if (k === '__byteArrayLength') continue;
        const nkc = normKey(k);
        if (PRIVATE_KEYS.has(nkc)) {
          ctx.strippedPrivateKeysCount++;
          continue;
        }
        if (BALANCE_KEYS.has(nkc)) {
          const b = recordBalance(val[k], ctx);
          if (b) {
            out.balanceDelta = b.balanceDelta;
            out.userPointRelative = b.userPointRelative;
          }
          continue;
        }
        if (TIMESTAMP_KEYS.has(nkc)) {
          const rel = toElapsedMs(val[k], ctx);
          if (rel !== undefined) out.elapsedMs = rel;
          continue;
        }
        if (k === 'picture' || k === 'autoPicture') {
          const g = sanitizePictureGrid(val[k]);
          if (g !== undefined) out[k] = g;
          continue;
        }
        const subPath = path ? path + '.' + k : k;
        if (!KNOWN_ALLOWED_DATA_KEYS.has(k)) ctx.unknownFields.add(subPath);
        const sv = sanitizeValueRecursive(val[k], k, ctx, depth + 1, subPath);
        if (sv !== undefined) out[k] = sv;
      }
      return out;
    }
    return undefined;
  }

  const KNOWN_ALLOWED_DATA_KEYS = new Set([
    'status', 'Status', 'errorCode', 'betRange', 'defaultBet', 'testMode', 'probData',
    'fieldSize', 'bombCountUpperLimit', 'jackPotPrice', 'firstNexWinList',
    'totalBet', 'fieldIndex', 'bombCount', 'autoPicture', 'colIndex', 'rowIndex',
    'nextWinList', 'jpLevelIndex', 'picture', 'boardWin', 'currentStep',
    'jackPotTotalWin', 'jackpotList', 'isDisplay', 'jackpotType', 'totalWin',
    'isEnd', 'body', 'gameId', 'c', 'a', 'p', 'r'
  ]);

  function sanitizeExtensionPayload(cmd, rawParams, ctx) {
    let source = isObj(rawParams) ? rawParams : {};
    if (typeof source.body === 'string') {
      const parsedBody = tryParseJson(source.body);
      if (isObj(parsedBody)) {
        source = Object.assign({}, source, { body: undefined }, parsedBody);
        delete source.body;
      }
    } else if (isObj(source.body)) {
      source = Object.assign({}, source, source.body);
      delete source.body;
    }

    if (cmd === 'LobbyInfo' || cmd === 'TI' || cmd === 'maintainNotify') {
      // Never retain NickName or server/table identifiers
      if (own(source, 'NickName')) ctx.strippedPrivateKeysCount++;
      const out = { acknowledged: true };
      if (typeof source.Status === 'number') out.status = source.Status;
      return out;
    }

    if (cmd === 'SetPointsResult') {
      const out = {};
      if (typeof source.Status === 'number') out.status = source.Status;
      if (typeof source.UserPoint === 'number') {
        const b = recordBalance(source.UserPoint, ctx);
        if (b) Object.assign(out, b);
      }
      if (typeof source.TIS === 'number') out.elapsedMs = toElapsedMs(source.TIS, ctx);
      return out;
    }

    if (cmd === 'EV_SC_GAME_INIT') {
      ctx.hasGameInit = true;
    }

    if (!KNOWN_EXT_COMMANDS.has(cmd)) {
      ctx.unknownCommands.add(cmd);
    }

    return sanitizeValueRecursive(source, '', ctx, 0, cmd);
  }

  function extractFromSfsObject(sfsObj, direction, timeOffsetMs, ctx) {
    const outEvents = [];
    if (!isObj(sfsObj)) return outEvents;

    // Standard SFS2X root packet: { c: controllerId, a: actionId, p: params }
    if (own(sfsObj, 'c') && own(sfsObj, 'a') && isObj(sfsObj.p)) {
      const ctrl = sfsObj.c;
      const action = sfsObj.a;
      const params = sfsObj.p;

      // Controller 1, action 13 => ExtensionRequest / ExtensionResponse
      if (ctrl === 1 && action === 13 && typeof params.c === 'string') {
        const cmd = params.c.replace(/[^A-Za-z0-9_.-]/g, '').slice(0, 64) || 'UNKNOWN_EXT';
        const payload = sanitizeExtensionPayload(cmd, params.p || {}, ctx);
        outEvents.push({
          transport: 'ws_sfs2x_ext',
          direction,
          offsetMs: timeOffsetMs,
          cmd,
          data: payload
        });
        return outEvents;
      }

      // Controller 0 => SystemController (keep metadata only, zero credentials/tokens/zone/room)
      if (ctrl === 0) {
        const actName = SFS_SYSTEM_ACTIONS[action] || ('System_' + action);
        if (own(params, 'un') || own(params, 'pw') || own(params, 'tk') || own(params, 'zn')) {
          ctx.strippedPrivateKeysCount++;
        }
        outEvents.push({
          transport: 'ws_sfs2x_sys',
          direction,
          offsetMs: timeOffsetMs,
          cmd: actName,
          data: { actionId: action }
        });
        return outEvents;
      }
    }

    // Fallback: direct extension-shaped object
    if (typeof sfsObj.cmd === 'string') {
      const cmd = sfsObj.cmd.replace(/[^A-Za-z0-9_.-]/g, '').slice(0, 64);
      const payload = sanitizeExtensionPayload(cmd, sfsObj.params || sfsObj.p || sfsObj, ctx);
      outEvents.push({
        transport: 'ws_json_ext',
        direction,
        offsetMs: timeOffsetMs,
        cmd,
        data: payload
      });
      return outEvents;
    }

    if (looksLikeMinesPayload(sfsObj)) {
      const guessCmd = own(sfsObj, 'probData') ? 'EV_SC_GAME_INIT'
        : (own(sfsObj, 'picture') && own(sfsObj, 'isEnd')) ? 'EV_SC_MINESWEEPER_RESULT'
        : own(sfsObj, 'nextWinList') ? 'EV_SC_MINESWEEPER_NEXT_WIN'
        : own(sfsObj, 'colIndex') ? 'EV_CS_MINESWEEPER_SPIN'
        : own(sfsObj, 'totalBet') ? 'EV_CS_MINESWEEPER_BET'
        : 'HTTP_MINES_PAYLOAD';
      outEvents.push({
        transport: 'json_direct',
        direction,
        offsetMs: timeOffsetMs,
        cmd: guessCmd,
        data: sanitizeExtensionPayload(guessCmd, sfsObj, ctx)
      });
    }
    return outEvents;
  }

  function decodeHarTextContent(contentObj) {
    if (!isObj(contentObj) || typeof contentObj.text !== 'string') return '';
    if (contentObj.encoding === 'base64') {
      const u8 = base64ToBytes(contentObj.text);
      return u8 ? bytesToUtf8(u8) : '';
    }
    return contentObj.text;
  }

  function sanitizeHar(rawInput) {
    let har;
    let rawByteLen = 0;
    if (typeof rawInput === 'string') {
      rawByteLen = rawInput.length;
      if (rawByteLen > MAX_BYTES) throw new Error('HAR exceeds 128 MiB limit');
      har = JSON.parse(rawInput);
    } else if (isObj(rawInput)) {
      har = rawInput;
      rawByteLen = JSON.stringify(rawInput).length;
    } else {
      throw new Error('Unsupported HAR input');
    }

    const logEntries = har && har.log && Array.isArray(har.log.entries) ? har.log.entries : [];
    if (logEntries.length > MAX_ENTRIES) throw new Error('Too many HAR entries');

    const ctx = createSanitizerContext();
    const events = [];
    const stats = {
      totalHarEntries: logEntries.length,
      wsEntriesSeen: 0,
      wsFramesSeen: 0,
      wsBinarySfsPackets: 0,
      wsZlibCompressedPackets: 0,
      wsJsonFrames: 0,
      httpEntriesScanned: 0,
      blueBoxFrames: 0,
      minesHttpConfigsFound: 0,
      droppedNoiseEntries: 0,
      unparsedBinaryFrames: 0
    };

    let baseHarEpochMs = null;

    for (const entry of logEntries) {
      if (!isObj(entry)) continue;
      let entryEpochMs = null;
      if (typeof entry.startedDateTime === 'string') {
        const parsed = Date.parse(entry.startedDateTime);
        if (Number.isFinite(parsed)) {
          entryEpochMs = parsed;
          if (baseHarEpochMs === null) baseHarEpochMs = parsed;
        }
      }

      const wsMessages = Array.isArray(entry._webSocketMessages) ? entry._webSocketMessages : null;
      if (wsMessages && wsMessages.length > 0) {
        stats.wsEntriesSeen++;
        for (const msg of wsMessages) {
          if (!isObj(msg) || typeof msg.data !== 'string') continue;
          stats.wsFramesSeen++;
          const dir = msg.type === 'send' ? 'send' : 'receive';
          const msgMs = typeof msg.time === 'number' && Number.isFinite(msg.time)
            ? Math.max(0, Math.round((msg.time > 1e11 ? msg.time : msg.time * 1000) - (baseHarEpochMs || 0)))
            : (entryEpochMs !== null && baseHarEpochMs !== null ? Math.max(0, Math.round(entryEpochMs - baseHarEpochMs)) : 0);

          const trimmed = msg.data.trim();
          // 1) Try plain JSON WebSocket message
          if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
            const parsed = tryParseJson(trimmed);
            if (parsed) {
              stats.wsJsonFrames++;
              const extracted = extractFromSfsObject(parsed, dir, msgMs, ctx);
              for (const ev of extracted) events.push(ev);
              continue;
            }
          }

          // 2) Try base64 -> SFS2X binary packets (including zlib-compressed frames) or UTF-8 JSON
          const u8 = base64ToBytes(msg.data);
          if (u8 && u8.length > 0) {
            try {
              const pkts = decodeSfsBinaryPackets(u8);
              if (pkts.length > 0) {
                for (const p of pkts) {
                  stats.wsBinarySfsPackets++;
                  if (p.compressed) stats.wsZlibCompressedPackets++;
                  const extracted = extractFromSfsObject(p.obj, dir, msgMs, ctx);
                  for (const ev of extracted) events.push(ev);
                }
                continue;
              }
            } catch (_) {
              stats.unparsedBinaryFrames++;
            }
            const asText = bytesToUtf8(u8).trim();
            if (asText.startsWith('{') || asText.startsWith('[')) {
              const parsed = tryParseJson(asText);
              if (parsed) {
                stats.wsJsonFrames++;
                const extracted = extractFromSfsObject(parsed, dir, msgMs, ctx);
                for (const ev of extracted) events.push(ev);
                continue;
              }
            }
          }
          if (msg.opcode === 2) stats.unparsedBinaryFrames++;
        }
        continue;
      }

      // 3) Check HTTP entries for BlueBox polling or Mines JSON payloads (URLs/headers NEVER copied)
      stats.httpEntriesScanned++;
      const req = isObj(entry.request) ? entry.request : {};
      const res = isObj(entry.response) ? entry.response : {};
      const offsetMs = entryEpochMs !== null && baseHarEpochMs !== null ? Math.max(0, Math.round(entryEpochMs - baseHarEpochMs)) : 0;

      // BlueBox POST body: sfsHttp=...
      const postText = req.postData && typeof req.postData.text === 'string' ? req.postData.text : '';
      let matchedHttp = false;
      if (postText && postText.includes('sfsHttp=')) {
        const m = postText.match(/sfsHttp=([^&]+)/);
        if (m) {
          const decodedParam = decodeURIComponent(m[1]);
          const u8 = base64ToBytes(decodedParam);
          if (u8) {
            try {
              const pkts = decodeSfsBinaryPackets(u8);
              for (const p of pkts) {
                stats.blueBoxFrames++;
                matchedHttp = true;
                for (const ev of extractFromSfsObject(p.obj, 'send', offsetMs, ctx)) events.push(ev);
              }
            } catch (_) {}
          }
        }
      }

      // HTTP response content
      const respText = decodeHarTextContent(res.content);
      if (respText && respText.length <= MAX_BODY) {
        const t = respText.trim();
        if (t.startsWith('sfsHttp=')) {
          const u8 = base64ToBytes(decodeURIComponent(t.slice(8)));
          if (u8) {
            try {
              const pkts = decodeSfsBinaryPackets(u8);
              for (const p of pkts) {
                stats.blueBoxFrames++;
                matchedHttp = true;
                for (const ev of extractFromSfsObject(p.obj, 'receive', offsetMs, ctx)) events.push(ev);
              }
            } catch (_) {}
          }
        } else {
          const jsonBody = tryParseJson(t);
          if (jsonBody) {
            const candidates = [];
            if (isObj(jsonBody)) {
              candidates.push(jsonBody);
              for (const wrap of ['data', 'result', 'response', 'payload']) {
                if (isObj(jsonBody[wrap])) candidates.push(jsonBody[wrap]);
              }
            }
            for (const cand of candidates) {
              if (looksLikeMinesPayload(cand)) {
                stats.minesHttpConfigsFound++;
                matchedHttp = true;
                for (const ev of extractFromSfsObject(cand, 'receive', offsetMs, ctx)) events.push(ev);
                break;
              }
            }
          }
        }
      }

      if (!matchedHttp) stats.droppedNoiseEntries++;
    }

    // --- Reconstruct Mines Rounds & Multiplier Tables from sanitized events ---
    const analytics = buildAnalytics(events, stats, ctx);
    const minesDataCount = events.filter(e => e.transport !== 'ws_sfs2x_sys').length;
    const diagnostic = minesDataCount === 0;

    const warnings = [];
    if (diagnostic) {
      warnings.push(
        'В HAR не найдено игровых команд Fa Chai Mines (27009). ' +
        'Частая причина: DevTools (Network + Preserve log) были открыты ПОСЛЕ загрузки игры, поэтому Chrome не записал WebSocket-фреймы. ' +
        'Откройте F12 → Network → включите Preserve log → нажмите F5 → сыграйте несколько раундов и сохраните HAR заново.'
      );
    } else if (!analytics.gameInit) {
      warnings.push(
        'Записаны ходы игры, но не найден EV_SC_GAME_INIT (возможно, F5 нажали уже после подключения). ' +
        'В следующий раз включите Preserve log и нажмите F5 перед входом в игру, чтобы захватить также официальный probData.'
      );
    }
    if (stats.unparsedBinaryFrames > 0) {
      warnings.push(`Не удалось декодировать ${stats.unparsedBinaryFrames} нестандартных бинарных фреймов (не-SFS2X или фрагментированные).`);
    }

    const output = {
      schema: 'mines-27009-har-sanitized-v1',
      game: { provider: 'Fa Chai Gaming', name: 'Mines', gameCode: GAME_CODE },
      privacy: {
        rawUrlsStripped: true,
        rawHeadersStripped: true,
        cookiesAndTokensStripped: true,
        nicknamesAndIdsStripped: true,
        rawBalancesConvertedToDelta: true,
        rawTimestampsConvertedToElapsedMs: true,
        strippedPrivateKeysCount: ctx.strippedPrivateKeysCount,
        redactedUnknownStringsCount: ctx.redactedStringCount
      },
      warnings,
      diagnostics: {
        harByteLength: rawByteLen,
        stats,
        unknownCommands: Array.from(ctx.unknownCommands),
        unknownFields: Array.from(ctx.unknownFields)
      },
      analytics,
      events
    };

    return {
      diagnostic,
      output,
      serialized: JSON.stringify(output, null, 2)
    };
  }

  function buildAnalytics(events, stats, ctx) {
    const commandCounts = {};
    let gameInit = null;
    const nextWinTables = {};
    const rounds = [];
    let activeRound = null;
    const observedSymbolCounts = {};

    function tallySymbols(grid, bucket) {
      if (!Array.isArray(grid)) return;
      for (const col of grid) {
        if (!Array.isArray(col)) continue;
        for (const v of col) {
          bucket[v] = (bucket[v] || 0) + 1;
          observedSymbolCounts[v] = (observedSymbolCounts[v] || 0) + 1;
        }
      }
    }

    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      const key = `${ev.direction}:${ev.cmd}`;
      commandCounts[key] = (commandCounts[key] || 0) + 1;

      const d = ev.data || {};
      if (ev.cmd === 'EV_SC_GAME_INIT' && !gameInit) {
        gameInit = {
          betRange: d.betRange || null,
          defaultBet: d.defaultBet ?? null,
          testMode: d.testMode ?? null,
          probData: d.probData || null
        };
      }

      if (ev.cmd === 'EV_CS_MINESWEEPER_NEXT_WIN') {
        activeRound && (activeRound._pendingNextWinKey = `${d.fieldIndex}:${d.bombCount}`);
        // Track last requested next-win params
        nextWinTables._lastReq = { fieldIndex: d.fieldIndex, bombCount: d.bombCount };
      }

      if (ev.cmd === 'EV_SC_MINESWEEPER_NEXT_WIN' && Array.isArray(d.nextWinList)) {
        const req = nextWinTables._lastReq;
        const n = req && gameInit && gameInit.probData && Array.isArray(gameInit.probData.fieldSize)
          ? gameInit.probData.fieldSize[req.fieldIndex]
          : (req ? [3, 4, 5, 6][req.fieldIndex] : '?');
        const bc = req ? req.bombCount : Math.max(1, (n * n || 25) - d.nextWinList.length);
        const tKey = `${n}x${n}_${bc}b`;
        nextWinTables[tKey] = {
          fieldSize: n,
          bombCount: bc,
          nextWinList: d.nextWinList,
          jpLevelIndex: d.jpLevelIndex || null
        };
      }

      if (ev.cmd === 'EV_CS_MINESWEEPER_BET') {
        if (activeRound && !activeRound.ended) rounds.push(activeRound);
        const fi = typeof d.fieldIndex === 'number' ? d.fieldIndex : 0;
        const fieldSize = gameInit && gameInit.probData && Array.isArray(gameInit.probData.fieldSize)
          ? (gameInit.probData.fieldSize[fi] || [3, 4, 5, 6][fi] || 3)
          : ([3, 4, 5, 6][fi] || 3);
        const isAuto = Array.isArray(d.autoPicture) && d.autoPicture.length > 0 &&
          d.autoPicture.some(col => Array.isArray(col) && col.some(x => x === 1));
        activeRound = {
          roundIndex: rounds.length + 1,
          fieldIndex: fi,
          fieldSize,
          bombCount: d.bombCount ?? null,
          totalBet: d.totalBet ?? null,
          mode: isAuto ? 'auto' : 'manual',
          betAccepted: false,
          cashOutRequested: false,
          ended: false,
          outcome: 'incomplete',
          boardWin: 0,
          jackPotTotalWin: 0,
          steps: [],
          finalSymbolCounts: null
        };
      }

      if (ev.cmd === 'EV_SC_MINESWEEPER_BET_SUCCESS' && activeRound) {
        activeRound.betAccepted = d.status === 0;
        if (typeof d.totalBet === 'number') activeRound.totalBet = d.totalBet;
        if (typeof d.bombCount === 'number') activeRound.bombCount = d.bombCount;
      }

      if (ev.cmd === 'EV_CS_MINESWEEPER_SPIN' && activeRound) {
        activeRound._lastClick = { colIndex: d.colIndex, rowIndex: d.rowIndex };
      }

      if (ev.cmd === 'EV_CS_MINESWEEPER_CASH_OUT' && activeRound) {
        activeRound.cashOutRequested = true;
      }

      if (ev.cmd === 'EV_SC_MINESWEEPER_RESULT') {
        if (!activeRound) {
          const fiSize = Array.isArray(d.picture) ? d.picture.length : null;
          activeRound = {
            roundIndex: rounds.length + 1,
            fieldIndex: fiSize ? [3, 4, 5, 6].indexOf(fiSize) : null,
            fieldSize: fiSize,
            bombCount: null,
            totalBet: null,
            mode: 'unknown',
            betAccepted: true,
            cashOutRequested: false,
            ended: false,
            outcome: 'incomplete',
            boardWin: 0,
            jackPotTotalWin: 0,
            steps: [],
            finalSymbolCounts: null
          };
        }
        const counts = {};
        tallySymbols(d.picture, counts);
        const click = activeRound._lastClick || null;
        activeRound._lastClick = null;
        const clickedVal = click && Array.isArray(d.picture) && d.picture[click.colIndex]
          ? d.picture[click.colIndex][click.rowIndex]
          : null;

        activeRound.steps.push({
          stepNo: activeRound.steps.length + 1,
          click,
          clickedSymbol: clickedVal !== null ? `${clickedVal} (${SYMBOL_NAMES[clickedVal] || 'UNK'})` : null,
          currentStep: d.currentStep ?? null,
          boardWin: d.boardWin ?? 0,
          jackPotTotalWin: d.jackPotTotalWin ?? 0,
          isEnd: Boolean(d.isEnd),
          symbolCounts: counts,
          picture: d.picture || null
        });

        if (d.isEnd) {
          activeRound.ended = true;
          activeRound.boardWin = d.boardWin ?? 0;
          activeRound.jackPotTotalWin = d.jackPotTotalWin ?? 0;
          activeRound.finalSymbolCounts = counts;
          const hasExplodedBomb = (counts[3] || 0) > 0;
          if (hasExplodedBomb && activeRound.boardWin === 0) {
            activeRound.outcome = 'bomb';
          } else if (activeRound.cashOutRequested) {
            activeRound.outcome = 'cash_out';
          } else if (activeRound.mode === 'auto') {
            activeRound.outcome = activeRound.boardWin > 0 ? 'auto_win' : 'auto_loss';
          } else {
            activeRound.outcome = 'full_clear';
          }
          delete activeRound._lastClick;
          delete activeRound._pendingNextWinKey;
          rounds.push(activeRound);
          activeRound = null;
        }
      }
    }

    if (activeRound) {
      delete activeRound._lastClick;
      delete activeRound._pendingNextWinKey;
      rounds.push(activeRound);
    }
    delete nextWinTables._lastReq;

    const completedRounds = rounds.filter(r => r.ended);
    const outcomeSummary = {};
    for (const r of rounds) outcomeSummary[r.outcome] = (outcomeSummary[r.outcome] || 0) + 1;

    return {
      commandCounts,
      totalEvents: events.length,
      gameInit,
      nextWinTables,
      roundsCount: rounds.length,
      completedRoundsCount: completedRounds.length,
      outcomeSummary,
      observedSymbols: Object.keys(observedSymbolCounts)
        .map(k => Number(k))
        .sort((a, b) => a - b)
        .map(id => ({ id, name: SYMBOL_NAMES[id] || 'UNKNOWN', occurrences: observedSymbolCounts[id] })),
      rounds
    };
  }

  return Object.freeze({
    GAME_CODE,
    SYMBOL_NAMES,
    sanitizeHar,
    decodeSfsBinaryPackets,
    inflateZlib
  });
})();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = MinesHarSanitizer;
}
