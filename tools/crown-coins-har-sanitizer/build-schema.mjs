// Reviewed repository fixtures only. Never learn an allowlist from a user HAR.
import fs from 'node:fs';import vm from 'node:vm';
const ctx={window:{}};vm.runInNewContext(fs.readFileSync('games/19-crown-coins/games-wgl/endorphina2/CrownCoins/offline/coins-fixtures.js','utf8'),ctx);
const rules=Object.create(null),skip=new Set(['round']);
function visit(v,k){if(k&&skip.has(k))return;if(k){const r=rules[k]??={container:false,number:false,boolean:false,null:false,strings:[]};if(v===null)r.null=true;else if(typeof v==='object')r.container=true;else if(typeof v==='number')r.number=true;else if(typeof v==='boolean')r.boolean=true;else if(typeof v==='string'){if(/^-?\d+(?:\.\d+)?$/.test(v))r.number=true;else if(!r.strings.includes(v))r.strings.push(v);}}
 if(Array.isArray(v)){if(k)rules[k].arrayStrings=[...new Set([...(rules[k].arrayStrings||[]),...v.filter(x=>typeof x==='string'&&!/^-?\d+(?:\.\d+)?$/.test(x))])];for(const x of v)visit(x,'');}else if(v&&typeof v==='object')for(const [key,x]of Object.entries(v))visit(x,key);}
for(const v of Object.values(ctx.window.COINS_FIXTURES))visit(v,'');
for(const k of ['data','state','historyItem'])rules[k]={container:true,number:false,boolean:false,null:true,strings:[]};
rules['@type'].strings.push('GameResponse','logic.api.gamelogic.FeatureStateWrapper','logic.api.gamelogic.FeatureID');
const p='tools/crown-coins-har-sanitizer/core.js';let s=fs.readFileSync(p,'utf8');s=s.replace(/\/\* SCHEMA_BEGIN \*\/[\s\S]*?\/\* SCHEMA_END \*\//,'/* SCHEMA_BEGIN */\n const RULES='+JSON.stringify(rules)+';\n /* SCHEMA_END */');fs.writeFileSync(p,s);
