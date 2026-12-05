import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const dir='tools/hot-hot-fruit-har-sanitizer/',core=fs.readFileSync(dir+'core.js','utf8'),html=fs.readFileSync(dir+'index.html','utf8'),fixture=JSON.parse(fs.readFileSync('games/02-hot-hot-fruit/offline/mock-data.json'));
function api(){const c={TextDecoder,Uint8Array,atob,URLSearchParams};vm.createContext(c);vm.runInContext(core+';this.api=HotHarSanitizer',c);return c.api;}
const extract=x=>JSON.parse(JSON.stringify(api().extract(x))),request=(mode='base')=>({header:{ssotoken:'PRIVATE_TOKEN'},game:{action:'game',sessionid:'PRIVATE_SESSION'},portmessage:JSON.stringify({coinValue:.5,betLevel:1,numLines:15,gameMode:mode,pssid:'PRIVATE_PSSID'})});
const entry=(req,res,extra={})=>({request:{url:'https://PRIVATE_HOST/PRIVATE_PATH?token=PRIVATE',headers:[{name:'Cookie',value:'PRIVATE_COOKIE'}],postData:{text:JSON.stringify(req)}},response:{content:{text:JSON.stringify(res)}},...extra}),har=entries=>({log:{entries}}),clean=v=>{const x=structuredClone(v);delete x.gssid;return x;};
test('Hot standalone HTML embeds reviewed core and prevents all network/persistence/eval',()=>{
 assert.equal(html.split('<script id="sanitizer-core">')[1].split('</script>')[0],'\n'+core+'\n');assert.match(html,/connect-src 'none'/);assert.doesNotMatch(core,/\bfetch\s*\(|XMLHttpRequest|WebSocket|localStorage|eval\s*\(|new Function/);assert.match(html,/textContent/);assert.doesNotMatch(html,/innerHTML\s*=/);
});
test('Hot all8 native examples retain complete grids, meta.is2, virtual reels and payouts, with local HTTP pairing',()=>{
 const replies=[...fixture.losses,fixture.win],out=extract(har(replies.map(r=>entry(request(),r)))).output;assert.equal(out.stats.baseSpinRequests,8);assert.equal(out.stats.gridReplies,8);assert.equal(out.stats.missingGameResponses,0);
 for(let i=0;i<8;i++){assert.deepEqual(out.entries[2*i+1].data.portmessage,clean(replies[i].portmessage));assert.equal(out.entries[2*i+1].replyTo,2*i+1);}
 assert.ok(out.stats.hotReplies>0);assert.deepEqual(out.entries[0].data.portmessage,{coinValue:.5,betLevel:1,numLines:15,gameMode:'base'});
});
test('Hot private root/player/session/source fields and adversarial unknown keys/values never exported',()=>{
 const r=structuredClone(fixture.win);r.PRIVATE_DYNAMIC_KEY=123456789;r.portmessage.token='PRIVATE_PM_TOKEN';r.portmessage.meta={is2:true,PRIVATE_NESTED_KEY:'PRIVATE_NESTED',email:'PRIVATE_EMAIL'};r.portmessage.nextgamestate='PRIVATE_MODE';r.portmessage.linewins[0].unknown='PRIVATE_LINE';r.portmessage.linewins[0].wincash='PRIVATE_NUMBER';r.portmessage.virtualreels[0][0]='PRIVATE_VECTOR';
 const o=extract(har([entry(request(),r)]));assert.ok(!o.serialized.includes('PRIVATE'));assert.ok(!o.serialized.includes('123456789'));assert.ok(!o.serialized.includes('offline-test'));assert.ok(o.output.stats.privateFieldsRemoved>0);assert.ok(o.output.stats.unknownFieldsRemoved>0);assert.ok(o.output.stats.rejectedValues>=3);assert.equal(o.output.entries[1].data.portmessage.virtualreels[0][0],null);assert.equal(o.output.entries[1].data.portmessage.virtualreels[0].length,7);
 const hostile=JSON.parse('{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}}}');r.portmessage.meta=hostile;extract(har([entry(request(),r)]));assert.equal({}.polluted,undefined);
});
test('Hot preserves public init numeric ladders/config and restore mechanics, never original IDs',()=>{
 const r=structuredClone(fixture.init);r.game.init.gamertp=96.7;r.portmessage.resumegames=[{betcoin:.5,betlevel:1,betlines:15,gamemode:'freegame',numfreegames:20,currfreegame:4,virtualreels:fixture.win.portmessage.virtualreels,gameinstanceid:'PRIVATE_RESTORE',friendlygameid:12345,HotHotFruit_symbolLockMatrix:[[0,2,0],[1,0,0]]}];
 const o=extract(har([entry({game:{action:'init'},header:{token:'PRIVATE'}},r)]));assert.equal(o.output.stats.initResponses,1);const d=o.output.entries[1].data;assert.equal(d.game.init.stakeincrement,fixture.init.game.init.stakeincrement);assert.equal(d.game.init.gamertp,96.7);assert.equal(d.portmessage.resumegames[0].currfreegame,4);assert.ok(!o.serialized.includes('PRIVATE'));assert.ok(!o.serialized.includes('12345'));
 r.game.init.stakeincrement='0.5|PRIVATE';assert.ok(!extract(har([entry({game:{action:'init'}},r)])).serialized.includes('PRIVATE'));
});
test('Hot synthetic trigger/free/retrigger/lock/final sequence retained; free steps are not paid spins',()=>{
 const replies=Array.from({length:4},(_,i)=>{const r=structuredClone(fixture.win);Object.assign(r.portmessage,{featuretriggered:i===0,featureretriggered:i===2,winfreegames:i===0?20:i===2?5:0,numfreegames:i<2?20:25,currentfreegame:i,freegamesleft:i===3?0:20-i,isgamedone:i===3,nextgamestate:i===3?'main':'freegame',HotHotFruit_symbolLockMatrix:[[0,2,0],[0,0,0],[1,0,0],[0,0,0],[0,0,0]]});return r;});
 const o=extract(har(replies.map((r,i)=>entry(request(i?'free':'base'),r)))).output;assert.equal(o.stats.baseSpinRequests,1);assert.equal(o.stats.freeStepRequests,3);assert.equal(o.stats.lockMatrixReplies,4);assert.equal(o.stats.featureTriggers,1);for(let i=0;i<4;i++)assert.deepEqual(o.entries[2*i+1].data.portmessage,clean(replies[i].portmessage));
});
test('Hot does not pretend unknown dynamic betStates are recovered or expose their keys',()=>{
 const r=structuredClone(fixture.init);r.portmessage.HotHotFruit_betStates={PRIVATE_USER_KEY:{HotHotFruit_symbolLockMatrix:[[1,2,3]]}};const o=extract(har([entry({game:{action:'init'}},r)]));assert.equal(o.output.stats.unsupportedBetStates,1);assert.match(o.output.warnings.join(' '),/betStates/);assert.ok(!o.serialized.includes('PRIVATE_USER_KEY'));
});
test('Hot finds protocol at renamed endpoint, decodes base64 UTF8, JSON PM/outer strings and form parameters',()=>{
 const forms=[{postData:{text:JSON.stringify(request())}},{postData:{text:JSON.stringify(JSON.stringify(request()))}},{postData:{text:new URLSearchParams({data:JSON.stringify(request()),token:'PRIVATE_FORM'}).toString()}},{postData:{params:[{name:'request',value:JSON.stringify(request())}]}}];
 for(const f of forms){const e=entry(request(),fixture.win);e.request={url:'https://PRIVATE/renamed',...f};e.response.content={encoding:'base64',text:Buffer.from(JSON.stringify(fixture.win)).toString('base64')};const o=extract(har([e]));assert.equal(o.output.stats.baseSpinRequests,1);assert.equal(o.output.stats.gridReplies,1);assert.ok(!o.serialized.includes('PRIVATE'));}
});
test('Hot preserves repeated entries and does not deduplicate loss or request sequence',()=>{
 const e=entry(request(),fixture.losses[0]),o=extract(har([e,e,e])).output;assert.equal(o.entries.length,6);assert.deepEqual(o.entries.map(e=>e.sequence),[1,2,3,4,5,6]);assert.deepEqual(o.entries.filter(e=>e.direction==='response').map(e=>e.replyTo),[1,3,5]);
});
test('Hot missing body/grid and orphan replies warn explicitly, zero-grid is diagnostic not a useful capture',()=>{
 const missing=entry(request(),fixture.win);delete missing.response.content.text;const o=extract(har([missing,entry(null,fixture.win),entry(request(),{game:{action:'game'},portmessage:{wincash:5}})]));assert.equal(o.output.stats.missingGameResponses,1);assert.equal(o.output.stats.unmatchedGameResponses,1);assert.equal(o.output.stats.gameRepliesWithoutGrid,1);assert.equal(o.output.stats.unavailableBodies,1);
 const zero=extract(har([{request:{url:'https://PRIVATE'},response:{status:200}}]));assert.equal(zero.diagnostic,true);assert.match(zero.output.warnings.join(' '),/Большую серию пока не записывайте/);assert.ok(!zero.serialized.includes('PRIVATE'));
});
test('Hot malformed PM, unsupported actions and hostile values never echo input/error fragments',()=>{
 const e=entry(request(),{game:{action:'game'},portmessage:'{"PRIVATE_BROKEN'}),bad=entry({game:{action:'PRIVATE_ACTION'},portmessage:{}},fixture.win);const o=extract(har([e,bad]));assert.equal(o.output.stats.malformedBodies,1);assert.equal(o.output.stats.unsupportedActions,1);assert.ok(!o.serialized.includes('PRIVATE'));assert.ok(o.output.stats.gameRepliesWithoutGrid>0);
});
test('Hot enforces depth/body limits and refuses cleaned JSON as source',()=>{
 assert.throws(()=>api().extract({format:'habanero-hot-hot-fruit-extract/v1',entries:[]}));const r=structuredClone(fixture.win);let nested={};r.portmessage.meta=nested;for(let i=0;i<35;i++)nested=nested.meta={};assert.throws(()=>extract(har([entry(request(),r)])),/Лимит/);
 const e=entry(request(),fixture.win);e.response.content.text='x'.repeat(4*1024*1024+1);const o=extract(har([e]));assert.equal(o.output.stats.oversizedBodies,1);assert.equal(o.output.stats.missingGameResponses,1);assert.match(o.output.warnings.join(' '),/больше4 МБ/);
});
test('Hot full export is never truncated to preview and contains all1000 request/response pairs',()=>{
 const o=extract(har(Array.from({length:1000},()=>entry(request(),fixture.win))));assert.equal(o.output.entries.length,2000);assert.equal(o.output.stats.gridReplies,1000);assert.ok(o.serialized.length>240000);assert.equal(JSON.parse(o.serialized).entries.at(-1).sequence,2000);
});

test('Hot large binary assets in ordinary with-content HAR do not prevent processing game packets',()=>{
 const asset={request:{url:'https://PRIVATE/atlas.png'},response:{content:{mimeType:'image/png',encoding:'base64',text:'A'.repeat(4*1024*1024+1)}}};const o=extract(har([asset,entry(request(),fixture.win)]));assert.equal(o.output.stats.gridReplies,1);assert.equal(o.output.stats.oversizedBodies,0);assert.equal(o.output.stats.ignoredBodies,1);assert.ok(!o.serialized.includes('PRIVATE'));
});

test('Hot malformed reel shapes produce explicit missing-grid diagnostics instead of crashing or claiming complete grids',()=>{
 for(const reels of [{meta:{is2:true}},[1,2,3,4,5],[null,null,null,null,null]]){const r=structuredClone(fixture.win);r.portmessage.reels=reels;const o=extract(har([entry(request(),r)]));assert.equal(o.output.stats.gridReplies,0);assert.equal(o.output.stats.gameRepliesWithoutGrid,1);assert.equal(o.diagnostic,true);}
});
