import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync(new URL('../tools/har-sanitizer/index.html',import.meta.url),'utf8');
const core=html.match(/<script id="sanitizer-core">([\s\S]*?)<\/script>/)[1];
const ctx={URL,URLSearchParams,TextDecoder,Uint8Array,atob};vm.createContext(ctx);vm.runInContext(core+';this.api=HarGameSanitizer;',ctx);
const extract=entries=>ctx.api.extract({log:{entries}});
function entry({url='https://demo.invalid/gs2c/ge/v3/gameService?mgckey=DEMO_SESSION_SECRET',action='doSpin',response='s=1,2,3&c=0.20&l=10&w=2.00&tw=2.00',post,encoding}={}){
 return{startedDateTime:'2026-01-01T00:00:00Z',serverIPAddress:'192.0.2.1',request:{url,method:'POST',headers:[{name:'Authorization',value:'Bearer DEMO_AUTH_SECRET'}],cookies:[{name:'session',value:'DEMO_COOKIE_SECRET'}],postData:{text:post??`action=${action}&c=0.20&l=10&mgckey=DEMO_POST_SECRET&password=DEMO_PASSWORD_SECRET`}},response:{status:200,headers:[{name:'Set-Cookie',value:'DEMO_RESPONSE_COOKIE_SECRET'}],content:{text:response,encoding}}};
}
test('HAR export has no origin, credentials, headers, raw payload, timestamps or balances',()=>{
 const {output,serialized}=extract([entry({response:'s=1,2,3&w=2.00&balance=123456.78&balance_cash=77777&token=DEMO_REPLY_SECRET&user_id=888&stime=999&ntp=456'})]);
 assert.equal(output.entries.length,1);assert.equal(output.entries[0].response.s,'1,2,3');assert.equal(output.entries[0].response.w,'2.00');
 for(const fragment of ['DEMO_','demo.invalid','192.0.2.1','2026-01-01','123456.78','77777','888','999','Authorization','postData','"headers":','startedDateTime','serverIPAddress','mgckey'])assert.ok(!serialized.includes(fragment),fragment);
 assert.equal(Object.keys(output.entries[0].request).sort().join(','),'c,l');
});
test('Only exact gameService endpoints with supported game actions are extracted',()=>{
 const {output}=extract([entry({url:'https://demo.invalid/login',post:'action=doSpin&password=secret'}),entry({url:'https://demo.invalid/gameServiceEvil'}),entry({action:'login'}),entry({url:'https://demo.invalid/gameService?token=x',action:'doInit'}),entry()]);
 assert.equal(output.entries.length,2);assert.equal(output.entries.map(r=>r.action).join(','),'doInit,doSpin');assert.equal(output.stats.unsupportedActions,1);
});
test('Native Splash fixtures retain grids, fish, extra-spin and bonus scene fields',()=>{
 const fixture=JSON.parse(fs.readFileSync(new URL('../games/06-big-bass-splash/offline/mock-data.json',import.meta.url)));
 const frames=[];
 for(const [name,values]of Object.entries(fixture))if(Array.isArray(values))for(const frame of values){
  const reply=frame.reply??frame;frames.push(entry({action:frame.action??'doSpin',response:new URLSearchParams(reply).toString()}));
 }
 frames.unshift(entry({action:'doInit',response:new URLSearchParams(fixture.init).toString()}));
 const {output,serialized}=extract(frames);assert.equal(output.entries.length,frames.length);
 for(const [i,r]of output.entries.entries()){
  const original=Object.fromEntries(new URLSearchParams(frames[i].response.content.text));
  for(const key of ['s','sa','sb','w','tw','mo','mo_t','mo_tv','mo_m','mo_c','mo_tw','mo_wpos','stf','is','g','trail','accm','accv','fs','fs_total','fsmax','purInit','accInit','paytable'])if(original[key]!==undefined)assert.equal(r.response[key],original[key],`${i}: ${key}`);
 }
 assert.ok(!serialized.includes('100,000.00'));
});
test('Splash fsmore retrigger is retained only as a validated numeric field',()=>{
 const {output,serialized}=extract([entry({response:'s=1,2,3&fsmore=10'}),entry({response:'s=1,2,3&fsmore=DEMO_SECRET'})]);
 assert.equal(output.entries[0].response.fsmore,'10');assert.equal(output.entries[1].response.fsmore,undefined);
 assert.ok(!serialized.includes('DEMO_SECRET'));assert.ok(output.stats.rejectedValues>0);
});
test('Unknown features are reported as field names only, never as values',()=>{
 const {output,serialized}=extract([entry({response:'s=1,2,3&rocket_feature=DEMO_UNKNOWN_SECRET&email=someone@example.invalid'})]);
 assert.equal(output.unknownFieldNames.response.join(','),'rocket_feature');assert.ok(!serialized.includes('DEMO_UNKNOWN_SECRET'));assert.ok(!serialized.includes('someone'));
});
test('Known field names do not bypass value validation, including nested objects and encoded secrets',()=>{
 const fields={s:'eyJabcdefghijk.abcdefghijk',w:'DEMO_PASSWORD_SECRET',trail:'token~demo',g:{accountid:123456789},mo:'https://demo.invalid/a',accv:'user@example.invalid',stf:'<img src=x onerror=alert(1)>',sa:'abc%40example.invalid',sb:'123456789012345678901234567890',is:'1,2,3'};
 const {output,serialized}=extract([entry({response:JSON.stringify(fields)})]);
 assert.equal(Object.keys(output.entries[0].response).join(','),'is');assert.ok(output.stats.rejectedValues>=9);assert.ok(!serialized.includes('example.invalid'));
});
test('Base64 UTF-8 responses and form params work without exporting their raw encoding',()=>{
 const e=entry({response:Buffer.from('s=1,2,3&g={bg_0:{bgid:"0",bgt:"69",end:"0",rw:"0.00"}}&w=0.00').toString('base64'),encoding:'base64'});
 e.request.postData={params:[{name:'action',value:'doBonus'},{name:'ind',value:'0'},{name:'session',value:'DEMO_PARAM_SECRET'}]};
 const {output,serialized}=extract([e]);assert.equal(output.entries[0].action,'doBonus');assert.equal(output.entries[0].response.s,'1,2,3');assert.equal(output.entries[0].request.ind,'0');assert.ok(!serialized.includes('DEMO_PARAM_SECRET'));
});
test('Missing, invalid and unsupported response encodings do not fall back to raw content',()=>{
 const entries=[entry({response:''}),entry({response:'DEMO_RAW_SECRET',encoding:'gzip'}),entry({response:'%%%DEMO_BAD_BASE64',encoding:'base64'}),entry({response:'<html>DEMO_RAW_SECRET</html>'})];
 const {output,serialized}=extract(entries);assert.equal(output.entries.length,4);assert.ok(output.entries.every(e=>e.responseUnavailable));assert.ok(!serialized.includes('DEMO_'));assert.ok(output.stats.unreadableResponses>=3);
});
test('Nested JSON wrappers, duplicate and prototype-like fields fail safely',()=>{
 const e=entry({url:'https://demo.invalid/gameService',response:'s=1,2,3&s=4,5,6&s=7,8,9&__proto__=DEMO_SECRET&w=1.00'});
 const a=extract([e]);assert.equal(a.output.entries[0].response.s,undefined);assert.ok(!a.serialized.includes('DEMO_SECRET'));assert.equal(a.output.stats.duplicateFields,2);
 const b=extract([entry({post:JSON.stringify({data:{action:'doSpin',c:.2,l:10,token:'DEMO_JSON_SECRET'}}),response:JSON.stringify({result:{s:[1,2,3],w:0,trail:'mm~0;l2~0'}})})]);
 assert.equal(b.output.entries[0].response.s,'[1,2,3]');assert.equal(b.output.entries[0].response.w,'0');assert.ok(!b.serialized.includes('DEMO_JSON_SECRET'));
 assert.throws(()=>ctx.api.extract({foo:1}),/log.entries/);
});
test('Single HTML contains no remote assets, persistence or network API calls; UI renders data as text',()=>{
 assert.match(html,/connect-src 'none'/);assert.match(html,/form-action 'none'/);assert.match(html,/base-uri 'none'/);
 assert.ok(!/<(?:script|link|img|iframe)[^>]+(?:src|href)=/i.test(html));
 for(const pattern of [/\bfetch\s*\(/,/XMLHttpRequest/,/\bWebSocket\s*\(/,/localStorage\./,/sessionStorage\./,/\.innerHTML\s*=/,/\beval\s*\(/,/new Function/])assert.ok(!pattern.test(html),String(pattern));
 assert.match(html,/\.textContent=serialized\.slice/);assert.ok(html.includes("a.download=$('game').value+'-sanitized.json'"));
});

test('Bonanza native fixture retains nonempty game fields, RTP declaration and retriggers',()=>{
 const fixture=JSON.parse(fs.readFileSync(new URL('../games/10-big-bass-bonanza/offline/mock-data.json',import.meta.url)));
 const replies=[fixture.init,...Object.values(fixture).filter(Array.isArray).flat().map(f=>f.reply??f)];
 const {output,serialized}=extract(replies.map((r,i)=>entry({action:i?'doSpin':'doInit',response:new URLSearchParams(r).toString()})));
 const permitted=k=>!['balance','balance_cash','balance_bonus','index','counter','stime','ntp','gmb'].includes(k);
 replies.forEach((r,i)=>{for(const [k,v]of Object.entries(r))if(String(v)&&permitted(k))assert.equal(output.entries[i].response[k],String(v),`${i}: ${k}`);});
 assert.equal(output.game.selectedProfile,'big-bass-bonanza');assert.equal(output.entries[0].response.rtp,'96.71');
 assert.ok(output.entries.some(r=>r.response.fsmore==='10'));assert.ok(!serialized.includes('100,000.00'));
});
test('Bonanza ordered natural/purchased sessions retain duplicates, pur=0, FS and collect without website filtering',()=>{
 const frames=[entry({action:'doInit'}),entry(),entry(),entry({post:'action=doSpin&c=0.2&l=10&pur=0',response:'s=1,1,1&fsmax=10'}),entry({action:'doBonus'}),entry({response:'fs=1&fsmax=10&mo_c=1&accv=1;1~4&mo_tw=20'}),entry({action:'doCollect'})];
 const {output}=extract(frames);assert.equal(output.entries.length,7);
 assert.equal(output.entries[1].response.s,output.entries[2].response.s);assert.equal(output.entries[3].request.pur,'0');
 assert.deepEqual(Array.from(output.entries,r=>r.sequence),[1,2,3,4,5,6,7]);
 assert.equal(output.entries[5].response.accv,'1;1~4');assert.equal(output.entries[6].action,'doCollect');
 const splash=ctx.api.extract({log:{entries:frames}},'big-bass-splash');assert.equal(splash.output.game.selectedProfile,'big-bass-splash');
 assert.throws(()=>ctx.api.extract({log:{entries:frames}},'__proto__'),/Unknown game profile/);
});


function fallenFrames(){
 const x=JSON.parse(fs.readFileSync(new URL('../games/20-book-of-the-fallen/offline/mock-data.json',import.meta.url))),out=[];
 function visit(v){
  if(Array.isArray(v)){v.forEach(visit);return;}
  if(!v||typeof v!=='object')return;
  if(v.reply){out.push(v);return;}
  if(v.na){out.push({action:v.paytable?'doInit':'doSpin',reply:v});return;}
  Object.values(v).forEach(visit);
 }visit(x);return out;
}
test('Fallen every native nested choice/FS fixture keeps expansion, selection, purchase and grid fields',()=>{
 const frames=fallenFrames();assert.ok(frames.length>250);
 const {output,serialized}=ctx.api.extract({log:{entries:frames.map(f=>entry({action:f.action,response:new URLSearchParams(f.reply).toString()}))}},'book-of-the-fallen');
 assert.equal(output.entries.length,frames.length);assert.equal(output.game.selectedProfile,'book-of-the-fallen');assert.equal(output.stats.unsupportedActions,0);assert.equal(output.stats.rejectedValues,3,'only empty scatters/wilds/bonuses omitted');
 assert.equal(output.entries.filter(e=>e.action==='doMysteryScatter').length,18);
 for(const [i,f]of frames.entries())for(const [k,v]of Object.entries(f.reply)){
  if(['balance','balance_cash','balance_bonus','index','counter','stime','ntp','gmb','fsbonus'].includes(k)||String(v)==='')continue;
  assert.equal(output.entries[i].response[k],String(v),`${i}: ${k}`);
 }
 assert.ok(output.entries.some(e=>e.response.me&&e.response.mes));assert.ok(output.entries.some(e=>e.response.ch));assert.ok(!serialized.includes('100,000.00'));assert.ok(!serialized.includes('DEMO_'));
});
test('Fallen new allowlisted fields validate values and preserve mystery choice requests without leaking secrets',()=>{
 const frames=[entry({action:'doMysteryScatter',post:'action=doMysteryScatter&ind=8&c=0.2&l=10&mgckey=DEMO_SECRET',response:'ms=11&ch=ind~8&me=11~1,2~6,7&mes=11~11,11,3&fsmore=10&ls=0'}),entry({response:'ms=DEMO_SECRET&ch=ind~token&me=https://demo.invalid&mes=12345678901234567890&wsc=session~private'})];
 const {output,serialized}=ctx.api.extract({log:{entries:frames}},'book-of-the-fallen');assert.equal(output.entries[0].request.ind,'8');assert.equal(output.entries[0].response.ms,'11');assert.equal(output.entries[0].response.ch,'ind~8');assert.equal(output.entries[0].response.fsmore,'10');assert.equal(Object.keys(output.entries[1].response).length,0);assert.equal(output.stats.rejectedValues,5);assert.ok(!serialized.includes('DEMO_SECRET'));assert.ok(!serialized.includes('demo.invalid'));
});
test('Fallen long ordered export is complete even beyond preview limit and missing bodies stay explicit',()=>{
 const frames=Array.from({length:1500},()=>entry({response:'s=1,2,3,4,5,6,7,8,9,10,11,1,2,3,4&sa=1,2,3,4,5&sb=5,4,3,2,1&w=0.00&tw=0.00&na=s'}));frames.push(entry({response:''}));
 const {output,serialized}=ctx.api.extract({log:{entries:frames}},'book-of-the-fallen');assert.ok(serialized.length>240000);const downloaded=JSON.parse(serialized);assert.equal(downloaded.entries.length,1501);assert.equal(downloaded.entries[1499].sequence,1500);assert.equal(downloaded.entries[1500].responseUnavailable,true);assert.equal(output.stats.missingResponses,1);
 assert.match(html,/<option value="book-of-the-fallen" selected>/);assert.match(html,/book-of-the-fallen-sanitized.json/);
});
