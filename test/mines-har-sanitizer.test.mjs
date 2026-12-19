import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import zlib from 'node:zlib';

const ROOT = path.resolve(import.meta.dirname, '..');
const coreCode = fs.readFileSync(path.join(ROOT, 'tools/mines-har-sanitizer/core.js'), 'utf8');

function loadSanitizer() {
  const c = { console, Object, Array, String, Number, Boolean, Error, Math, Date, JSON, RegExp, Set, Map, Uint8Array, Uint16Array, Uint32Array, DataView, ArrayBuffer, TextDecoder, atob };
  vm.runInNewContext(coreCode + '; globalThis.api = MinesHarSanitizer;', c);
  return {
    sanitizeHar: (raw) => JSON.parse(JSON.stringify(c.api.sanitizeHar(raw))),
    decodeSfsBinaryPackets: (b) => JSON.parse(JSON.stringify(c.api.decodeSfsBinaryPackets(b)))
  };
}
const MinesHarSanitizer = loadSanitizer();

function loadRealSfs() {
  const sfsCode = fs.readFileSync(
    path.join(ROOT, 'games/22-mines/27009/src/assets/script/libs/plugins/sfs2x-api-1.7.17.min.6b9c7.js'),
    'utf8'
  );
  const sb = {
    console, Object, Array, String, Number, Boolean, Error, TypeError, Math, Date, JSON, RegExp,
    Uint8Array, Int16Array, Uint16Array, Uint32Array, Int32Array, Float32Array, Float64Array, ArrayBuffer, DataView,
    Map, Set, URLSearchParams, WebSocket: function () {},
    location: { origin: 'https://example.invalid', search: '' },
    navigator: { userAgent: 'Mozilla/5.0' }
  };
  sb.window = sb;
  sb.self = sb;
  vm.runInNewContext(sfsCode, sb);
  return sb.SFS2X;
}

function wrapBitSwarm(binUint8, { compress = false, bigSized = false } = {}) {
  let payload = Buffer.from(binUint8.buffer ? binUint8 : Uint8Array.from(binUint8));
  let flags = 0x80;
  if (compress) {
    payload = zlib.deflateSync(payload);
    flags |= 0x20;
  }
  if (bigSized || payload.length > 65535) {
    flags |= 0x08;
    const hdr = Buffer.alloc(5);
    hdr.writeUInt8(flags, 0);
    hdr.writeUInt32BE(payload.length, 1);
    return Buffer.concat([hdr, payload]);
  }
  const hdr = Buffer.alloc(3);
  hdr.writeUInt8(flags, 0);
  hdr.writeUInt16BE(payload.length, 1);
  return Buffer.concat([hdr, payload]);
}

function makeExtPacket(SFS, cmd, bodyOrParams) {
  const extObj = new SFS.SFSObject();
  extObj.putUtfString('c', cmd);
  extObj.putInt('r', 77);
  const p = new SFS.SFSObject();
  if (typeof bodyOrParams === 'function') {
    bodyOrParams(p);
  } else {
    p.putUtfString('body', JSON.stringify(bodyOrParams));
  }
  extObj.putSFSObject('p', p);

  const root = new SFS.SFSObject();
  root.putByte('c', 1);
  root.putShort('a', 13);
  root.putSFSObject('p', extObj);
  return root.toBinary();
}

function makeSysLoginPacket(SFS) {
  const p = new SFS.SFSObject();
  p.putUtfString('un', 'SecretNickName');
  p.putUtfString('pw', 'TopSecretPassword123');
  p.putUtfString('zn', 'SecretZoneXYZ');
  const inner = new SFS.SFSObject();
  inner.putUtfString('tk', 'tk_secret_42');
  p.putSFSObject('p', inner);

  const root = new SFS.SFSObject();
  root.putByte('c', 0);
  root.putShort('a', 1);
  root.putSFSObject('p', p);
  return root.toBinary();
}

test('MinesHarSanitizer decodes real SFS2X binary + zlib packets, reconstructs rounds, and leaks zero secrets', () => {
  const SFS = loadRealSfs();

  const initPayload = {
    betRange: [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000],
    defaultBet: 100,
    userPoint: 987654321,
    testMode: false,
    extraMathFactor: 0.97,
    probData: {
      fieldSize: [3, 4, 5, 6],
      bombCountUpperLimit: [8, 15, 24, 35],
      jackPotPrice: [[500, 1500, 5000, 25000]],
      firstNexWinList: [[1.09, 1.24, 1.45, 1.72, 2.1, 2.67, 3.63, 8.73]]
    }
  };

  const lobbyPkt = makeExtPacket(SFS, 'LobbyInfo', (p) => {
    p.putUtfString('NickName', 'SecretNickName');
    p.putInt('Status', 0);
  });

  const sysLoginPkt = makeSysLoginPacket(SFS);
  const initPkt = makeExtPacket(SFS, 'EV_SC_GAME_INIT', initPayload);

  const nwReqPkt = makeExtPacket(SFS, 'EV_CS_MINESWEEPER_NEXT_WIN', (p) => {
    p.putInt('fieldIndex', 0);
    p.putInt('bombCount', 1);
  });
  const nwResPkt = makeExtPacket(SFS, 'EV_SC_MINESWEEPER_NEXT_WIN', {
    nextWinList: [1.09, 1.24, 1.45, 1.72, 2.1, 2.67, 3.63, 8.73],
    jpLevelIndex: [1, 3, 5, 7]
  });

  // Round 1: 3x3 / 1 bomb, pick (1,1)->FLAG(8), pick (2,1)->FLAG(8) with (1,1)->STEPPED(1), pick (0,2)->BOMB(3)
  const betReq1 = makeExtPacket(SFS, 'EV_CS_MINESWEEPER_BET', (p) => {
    p.putLong('totalBet', 100);
    p.putInt('fieldIndex', 0);
    p.putInt('bombCount', 1);
    p.putSFSArray('autoPicture', new SFS.SFSArray());
  });
  const betRes1 = makeExtPacket(SFS, 'EV_SC_MINESWEEPER_BET_SUCCESS', (p) => {
    p.putInt('status', 0);
    p.putLong('totalBet', 100);
    p.putInt('fieldIndex', 0);
    p.putInt('bombCount', 1);
  });

  const spinReq1a = makeExtPacket(SFS, 'EV_CS_MINESWEEPER_SPIN', (p) => { p.putInt('colIndex', 1); p.putInt('rowIndex', 1); });
  const spinRes1a = makeExtPacket(SFS, 'EV_SC_MINESWEEPER_RESULT', {
    picture: [[0, 0, 0], [0, 8, 0], [0, 0, 0]],
    boardWin: 109,
    currentStep: 0,
    jackPotTotalWin: 0,
    jackpotList: [],
    timestamp: 1730000001000,
    isEnd: false,
    userPoint: 987654221
  });

  const spinReq1b = makeExtPacket(SFS, 'EV_CS_MINESWEEPER_SPIN', (p) => { p.putInt('colIndex', 2); p.putInt('rowIndex', 1); });
  const spinRes1b = makeExtPacket(SFS, 'EV_SC_MINESWEEPER_RESULT', {
    picture: [[0, 0, 0], [0, 1, 0], [0, 8, 0]],
    boardWin: 124,
    currentStep: 1,
    jackPotTotalWin: 0,
    jackpotList: [],
    timestamp: 1730000002500,
    isEnd: false,
    userPoint: 987654221
  });

  const spinReq1c = makeExtPacket(SFS, 'EV_CS_MINESWEEPER_SPIN', (p) => { p.putInt('colIndex', 0); p.putInt('rowIndex', 2); });
  const spinRes1c = makeExtPacket(SFS, 'EV_SC_MINESWEEPER_RESULT', {
    picture: [[0, 0, 3], [0, 1, 0], [0, 1, 0]],
    boardWin: 0,
    currentStep: 1,
    jackPotTotalWin: 0,
    jackpotList: [],
    timestamp: 1730000004000,
    isEnd: true,
    userPoint: 987654221
  });

  // Concatenated BlueBox frame: SetPointsResult + unknown future command with secret string
  const setPts = makeExtPacket(SFS, 'SetPointsResult', (p) => {
    p.putInt('Status', 0);
    p.putLong('TIS', 1730000005000);
    p.putLong('UserPoint', 987654521);
  });
  const futureEvt = makeExtPacket(SFS, 'EV_SC_CUSTOM_PROBE', {
    mysteryMult: 1.5,
    playerLeakField: 'https://slotslaunch.com/secret-url'
  });

  const har = {
    log: {
      version: '1.2',
      entries: [
        {
          startedDateTime: '2026-12-10T10:00:00.000Z',
          request: {
            url: 'https://slotslaunch.com/fa-chai/mines?token=SecretTokenXYZ',
            headers: [{ name: 'Cookie', value: 'SuperSecretCookie=abc123' }, { name: 'Authorization', value: 'Bearer-Secret-JWT' }]
          },
          response: { status: 200, content: { text: '<html>slotslaunch</html>' } },
          serverIPAddress: '198.51.100.77'
        },
        {
          startedDateTime: '2026-12-10T10:00:01.000Z',
          request: { url: 'wss://game-secret.example.invalid/BlueBox/websocket?tk=tk_secret_42' },
          _webSocketMessages: [
            { type: 'send', time: 1730000000.1, opcode: 2, data: wrapBitSwarm(sysLoginPkt).toString('base64') },
            { type: 'receive', time: 1730000000.2, opcode: 2, data: wrapBitSwarm(lobbyPkt).toString('base64') },
            { type: 'receive', time: 1730000000.3, opcode: 2, data: wrapBitSwarm(initPkt, { compress: true, bigSized: true }).toString('base64') },
            { type: 'send', time: 1730000000.4, opcode: 2, data: wrapBitSwarm(nwReqPkt).toString('base64') },
            { type: 'receive', time: 1730000000.5, opcode: 2, data: wrapBitSwarm(nwResPkt, { compress: true }).toString('base64') },
            // Concatenate two BitSwarm packets in a single frame to test stream framing
            {
              type: 'send',
              time: 1730000000.6,
              opcode: 2,
              data: Buffer.concat([wrapBitSwarm(betReq1), wrapBitSwarm(spinReq1a)]).toString('base64')
            },
            { type: 'receive', time: 1730000000.7, opcode: 2, data: wrapBitSwarm(betRes1).toString('base64') },
            { type: 'receive', time: 1730000001.0, opcode: 2, data: wrapBitSwarm(spinRes1a, { compress: true }).toString('base64') },
            { type: 'send', time: 1730000002.4, opcode: 2, data: wrapBitSwarm(spinReq1b).toString('base64') },
            { type: 'receive', time: 1730000002.5, opcode: 2, data: wrapBitSwarm(spinRes1b).toString('base64') },
            { type: 'send', time: 1730000003.9, opcode: 2, data: wrapBitSwarm(spinReq1c).toString('base64') },
            { type: 'receive', time: 1730000004.0, opcode: 2, data: wrapBitSwarm(spinRes1c, { compress: true }).toString('base64') }
          ]
        },
        {
          startedDateTime: '2026-12-10T10:00:05.000Z',
          request: {
            url: 'https://bb-secret.example.invalid/BlueBox/BlueBox.do',
            postData: { text: 'sfsHttp=' + encodeURIComponent(wrapBitSwarm(futureEvt).toString('base64')) }
          },
          response: {
            status: 200,
            content: { text: 'sfsHttp=' + wrapBitSwarm(setPts).toString('base64') }
          }
        }
      ]
    }
  };

  const res = MinesHarSanitizer.sanitizeHar(JSON.stringify(har));
  assert.equal(res.diagnostic, false);
  assert.equal(res.output.diagnostics.stats.wsZlibCompressedPackets, 4);
  assert.equal(res.output.diagnostics.stats.blueBoxFrames, 2);
  assert.ok(res.output.analytics.gameInit, 'Must extract zlib-compressed EV_SC_GAME_INIT');
  assert.deepEqual(res.output.analytics.gameInit.probData.firstNexWinList[0], [1.09, 1.24, 1.45, 1.72, 2.1, 2.67, 3.63, 8.73]);
  assert.equal(res.output.analytics.rounds.length, 1);

  const r1 = res.output.analytics.rounds[0];
  assert.equal(r1.outcome, 'bomb');
  assert.equal(r1.steps.length, 3);
  assert.equal(r1.steps[0].clickedSymbol, '8 (FLAG)');
  assert.equal(r1.steps[1].clickedSymbol, '8 (FLAG)');
  assert.equal(r1.steps[1].picture[1][1], 1);
  assert.equal(r1.steps[2].clickedSymbol, '3 (BOMB_STEPPED)');
  assert.deepEqual(res.output.diagnostics.unknownCommands, ['EV_SC_CUSTOM_PROBE']);
  assert.ok(res.output.diagnostics.unknownFields.includes('EV_SC_GAME_INIT.extraMathFactor'));

  // Zero-leak assertions across the entire serialized output
  for (const secret of [
    'slotslaunch',
    'SecretTokenXYZ',
    'SuperSecretCookie',
    'Bearer-Secret-JWT',
    '198.51.100.77',
    'SecretNickName',
    'TopSecretPassword123',
    'SecretZoneXYZ',
    'tk_secret_42',
    '987654321',
    '987654221',
    '987654521',
    'example.invalid',
    '1730000001000',
    'secret-url'
  ]) {
    assert.equal(res.serialized.includes(secret), false, `Output leaked secret: ${secret}`);
  }
});

test('MinesHarSanitizer produces safe diagnostic guidance on empty/missed HAR and ZIP is valid', () => {
  const emptyRes = MinesHarSanitizer.sanitizeHar({ log: { entries: [] } });
  assert.equal(emptyRes.diagnostic, true);
  assert.ok(emptyRes.output.warnings.some(w => w.includes('F5')));

  const html = fs.readFileSync(path.join(ROOT, 'tools/mines-har-sanitizer/index.html'), 'utf8');
  assert.ok(html.includes("connect-src 'none'"));
  assert.ok(html.includes('const MinesHarSanitizer'));
  assert.equal(fs.existsSync(path.join(ROOT, 'downloads/mines-har-cleaner-v1.zip')), true);

  // Run embedded sanitizer script from index.html in a VM to ensure package-cleaner.py embedded cleanly
  const start = html.indexOf('>', html.indexOf('<script id="sanitizer-core"')) + 1;
  const end = html.indexOf('</script>', start);
  const embedded = html.slice(start, end);
  const vmCtx = { console, Object, Array, String, Number, Boolean, Error, Math, Date, JSON, RegExp, Set, Map, Uint8Array, Uint16Array, Uint32Array, DataView, ArrayBuffer, Buffer, TextDecoder, atob };
  const exported = vm.runInNewContext(embedded + '; MinesHarSanitizer;', vmCtx);
  assert.equal(exported.GAME_CODE, '27009');

  // Verify large zlib dynamic-Huffman (btype=2) SFS2X packet decompression + HTML UI script syntax
  const SFS = loadRealSfs();
  const largeProb = {
    fieldSize: [3, 4, 5, 6],
    bombCountUpperLimit: [8, 15, 24, 35],
    jackPotPrice: Array.from({ length: 20 }, (_, i) => [(i + 1) * 500, (i + 1) * 1500, (i + 1) * 5000, (i + 1) * 25000]),
    firstNexWinList: [
      Array.from({ length: 8 }, (_, i) => Number((1.09 + i * 0.37).toFixed(2))),
      Array.from({ length: 15 }, (_, i) => Number((1.03 + i * 0.41).toFixed(2))),
      Array.from({ length: 24 }, (_, i) => Number((1.01 + i * 0.43).toFixed(2))),
      Array.from({ length: 35 }, (_, i) => Number((1.01 + i * 0.45).toFixed(2)))
    ],
    commentNote: 'some random notes '.repeat(120)
  };
  const largePkt = makeExtPacket(SFS, 'EV_SC_GAME_INIT', {
    betRange: [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000],
    defaultBet: 100,
    userPoint: 555666777,
    testMode: false,
    probData: largeProb
  });
  const compressedFrame = wrapBitSwarm(largePkt, { compress: true, bigSized: false });
  // Confirm zlib stream is genuinely non-trivial and roundtrips cleanly
  assert.ok(compressedFrame.length > 300);
  const largeRes = MinesHarSanitizer.sanitizeHar(JSON.stringify({
    log: {
      entries: [{
        _webSocketMessages: [
          { type: 'receive', time: 1730000000.0, opcode: 2, data: compressedFrame.toString('base64') }
        ]
      }]
    }
  }));
  assert.equal(largeRes.diagnostic, false);
  assert.equal(largeRes.output.analytics.gameInit.probData.jackPotPrice.length, 20);
  assert.equal(largeRes.output.analytics.gameInit.probData.firstNexWinList[3].length, 35);
  assert.equal(largeRes.output.analytics.gameInit.probData.commentNote, '[REDACTED_STR]');
  assert.equal(largeRes.serialized.includes('555666777'), false);

  // Verify the UI inline script compiles cleanly
  const uiStart = html.indexOf('<script>', end) + '<script>'.length;
  const uiEnd = html.indexOf('</script>', uiStart);
  assert.ok(uiStart > 0 && uiEnd > uiStart);
  new vm.Script(html.slice(uiStart, uiEnd));
});
