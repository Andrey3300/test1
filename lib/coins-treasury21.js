import {TREASURY_RULES as R} from './coins-treasury-rules21.js';
const clone=structuredClone,royalPositions=[1,4,7],goldPositions=[0,2,3,5,6,8],symbols=new Map([[1,11],[2,12],[5,13],[10,14],[15,15],[25,16],[50,17],[150,18],[1000,19]]);
function unit(rng){const n=rng();if(typeof n!=='number'||!(n>=0&&n<1))throw RangeError('Invalid Treasury RNG');return n;}
function pick(rng,weights){let t=Math.floor(unit(rng)*weights.reduce((s,w)=>s+w,0));for(let i=0;i<weights.length;i++){if(t<weights[i])return i;t-=weights[i];}throw Error('Invalid Treasury weights');}
function shuffle(rng,a){a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(unit(rng)*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
export function treasuryPlan(rng){const family=pick(rng,R.familyWeights),regular=()=>R.values[pick(rng,R.valueWeights)],k=family===0?pick(rng,R.initialCollectors)+1:family===1?1:2,royals=shuffle(rng,royalPositions),gold=()=>goldPositions[Math.floor(unit(rng)*goldPositions.length)];
 const initialGold=[{position:[0,3,6][Math.floor(unit(rng)*3)],value:family===2?1000:regular()},{position:[2,5,8][Math.floor(unit(rng)*3)],value:family===2?150:regular()}],waves=[];
 if(family===0){const n=pick(rng,R.extraWaves);for(let i=0;i<n;i++)waves.push({value:regular(),addRoyal:unit(rng)<.25});}
 else if(family===1){const u=pick(rng,R.ultraCounts)+1;for(let i=0;i<u;i++)waves.push({value:1000,addRoyal:false});if(pick(rng,R.ultraExtraRegular))waves.push({value:regular(),addRoyal:false});}
 else for(const value of R.twoCollectorExtras)if(unit(rng)<.5)waves.push({value,addRoyal:false});
 const totals=new Map(royals.slice(0,k).map(p=>[p,0])),events=[];
 function event(golds,added=[],trigger=false){for(const p of added)totals.set(p,0);const gain=golds.reduce((s,g)=>s+g.value,0);for(const[p,v]of totals)totals.set(p,v+gain);events.push({trigger,gold:golds,added,collectors:[...totals].map(([position,winX])=>({position,winX}))});}
 event(initialGold,royals.slice(0,k),true);
 for(const w of waves){const blanks=Math.floor(unit(rng)*3);for(let i=0;i<blanks;i++)event([]);const added=w.addRoyal&&totals.size<3?[royals[totals.size]]:[];event([{position:gold(),value:w.value}],added);}
 for(let i=0;i<3;i++)event([]);
 let tries=3;for(const e of events){tries=e.trigger||e.gold.length||e.added.length?3:tries-1;e.tries=tries;if(tries<0)throw Error('Invalid Treasury attempt plan');}
 const winX=[...totals.values()].reduce((s,v)=>s+v,0);if(winX>R.maxWinX||tries!==0)throw Error('Treasury plan exceeded structural bound');return{version:R.version,family:['regular','ultra','two-collectors-ultra'][family],winX,events};
}
const type=(name)=>'logic.api.'+name;
const field=(symbol=-1,win=0)=>({'@type':type('gamelogic.rabbits.Rabbits_Field'),power:0,symbol,win,surpriseWin:0});
const fieldPosition=p=>({'@type':type('paytable.slot.spinresult.Position2D'),xPos:p,yPos:0});
export function encodeTreasury(template,plan){
 const first=clone(template.frames[0].payload.data),f=first.features[1],startTemplate=template.frames.find(r=>r.method==='START_FEATURE').payload,stepTemplate=template.frames.find(r=>r.method==='STEP_FEATURE').payload.state;
 // Native bonus uses row-major positions 0..8, unlike the 3 column base drum.
 function state(event,beforeCollection=false){const s=clone(startTemplate.current_state),fields=Array.from({length:9},()=>field());
  for(const c of event.collectors)fields[c.position]=field(10,beforeCollection?0:c.winX);
  if(beforeCollection)for(const g of event.gold)fields[g.position]=field(symbols.get(g.value),g.value);
  s.fields=fields;s.tries=event.tries;if(!event.trigger){s.strips_current=null;s.strips_next=null;}s.strips_changed_bet=null;
  s.states=(s.states||[]).filter(x=>x['@type']!==type('paytable.slot.extensions.CollectorExtensionState'));
  s.states.push({'@type':type('paytable.slot.extensions.CollectorExtensionState'),flights:beforeCollection?[]:event.gold.flatMap(g=>event.collectors.map(c=>({'@type':type('paytable.slot.extensions.Flight'),from:g.position,to:c.position,win:null}))),totalWin:null});return s;
 }
 const opening=plan.events[0],baseSpin=first.features[0].last_step.reaction.spin_result;
 const baseGrid=[[2,3,4],[5,6,7],[8,9,2]];
 for(const c of opening.collectors)baseGrid[c.position%3][Math.floor(c.position/3)]=10;for(const g of opening.gold)baseGrid[g.position%3][Math.floor(g.position/3)]=symbols.get(g.value);
 baseSpin.drum=clone(baseGrid);baseSpin.final_drum=clone(baseGrid);const positions=[...opening.gold.map(g=>g.position),...opening.collectors.map(c=>c.position)],icons=positions.map(p=>baseGrid[p%3][Math.floor(p/3)]);
 for(const item of baseSpin.items){item.positions=positions.map(p=>({'@type':type('paytable.slot.spinresult.Position2D'),xPos:p%3,yPos:Math.floor(p/3)}));item.icons=[...icons];item.strip_icons=[...icons];item.jokers=icons.map(()=>0);}
 baseSpin.triggers=positions.map((p,i)=>({'@type':type('paytable.slot.spinresult.Trigger_Data'),icon:icons[i],position:{'@type':type('paytable.slot.spinresult.Position2D'),xPos:p%3,yPos:Math.floor(p/3)}}));
 f.init_parameters=clone(startTemplate.init_parameters);f.init_parameters.initDrum=Array.from({length:9},()=>[20]);for(const g of opening.gold)f.init_parameters.initDrum[g.position]=[symbols.get(g.value)];for(const c of opening.collectors)f.init_parameters.initDrum[c.position]=[10];
 f.current_state=state(opening);f.prev_current_state=state(opening,true);f.current_win=opening.collectors.reduce((s,c)=>s+c.winX*5,0);f.status='NOT_STARTED';f.last_step=null;
 const frames=[],wrap=g=>({'@type':'GameResponse',data:clone(g),jackpot:null}),push=(method,payload)=>frames.push({method,payload:clone(payload)});push('START_GAME',wrap(first));first.features[0].status='FINISHED';push('END_FEATURE',first);f.status='IN_PROGRESS';push('START_FEATURE',f);
 const itemTemplate=stepTemplate.last_step.reaction.spin_result.items[0];
 for(const e of plan.events.slice(1)){
  const prev=clone(f.current_state);f.prev_current_state=prev;f.current_state=state(e);f.current_win=e.collectors.reduce((s,c)=>s+c.winX*5,0);f.last_step=clone(stepTemplate.last_step);const spin=f.last_step.reaction.spin_result;
  spin.drum=Array.from({length:9},()=>[20]);for(const c of e.collectors)spin.drum[c.position]=[10];for(const g of e.gold)spin.drum[g.position]=[symbols.get(g.value)];spin.final_drum=Array.from({length:9},()=>[20]);for(const c of e.collectors)spin.final_drum[c.position]=[10];
  spin.items=[...e.gold.map(g=>({position:g.position,symbol:symbols.get(g.value),win:g.value})),...e.added.map(position=>({position,symbol:10,win:0}))].map(x=>({...clone(itemTemplate),positions:[fieldPosition(x.position)],icons:[x.symbol],strip_icons:[x.symbol],jokers:[0],win:x.win}));
  push('STEP_FEATURE',{'@type':type('gamelogic.FeatureStateWrapper'),state:f,historyItem:first});
 }
 f.status='FINISHED';push('END_FEATURE',first);first.status='FINISHED';push('END_GAME',wrap(first));
 return{origin:'rule-generated-v2',kind:'treasury',stakeCredits:5,winCredits:plan.winX*5,generated:{version:plan.version,family:plan.family,events:plan.events},frames};
}
