import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const root='games/19-crown-coins/';
test('Crown Coins wrapper launches English and preserves wallet configuration',()=>{
 const elements=new Map(),listeners={};function element(id){if(!elements.has(id))elements.set(id,{addEventListener(){},classList:{remove(){},toggle(){}},contentWindow:{postMessage(){}}});return elements.get(id);}
 const source=fs.readFileSync(root+'offline/coins-wrapper.js','utf8'),context={document:{getElementById:element},location:{search:'?__token=local-test&__site=https%3A%2F%2Fpreview.example&__game=19-crown-coins',origin:'https://preview.example'},URLSearchParams,window:{addEventListener:(type,fn)=>listeners[type]=fn}};vm.runInNewContext(source,context);
 const url=new URL(element('game-frame').src,'https://preview.example/');assert.equal(url.searchParams.get('lang'),'en');assert.equal(url.searchParams.get('__token'),'local-test');assert.equal(url.searchParams.get('__site'),'https://preview.example');assert.equal(url.searchParams.get('__game'),'19-crown-coins');
});
test('Crown Coins direct launch defaults to English even with Russian navigator',()=>{
 const html=fs.readFileSync(root+'games-wgl/endorphina2/CrownCoins/index.html','utf8');const get=html.match(/function getLangParam\(\)\s*\{[\s\S]*?\n\}/)?.[0];assert.ok(get);const context={urlParam:(k,defaultValue)=>defaultValue};vm.runInNewContext(get+';globalThis.result=getLangParam();',context);assert.equal(context.result,'en');assert.ok(html.includes('<html lang="en">'));assert.ok(fs.readFileSync(root+'game.html','utf8').includes('<html lang="en">'));
 assert.ok(fs.existsSync(root+'games-wgl/endorphina2/CrownCoins/resources/localeen.lzm'));
});
