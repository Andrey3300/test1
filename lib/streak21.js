// Lucky Streak 3: native wire encoder around the EXISTING sim21 reel model.
// No new strips, frequencies, RTP fitting, or sampled presentation scenes.
import fs from'node:fs';import crypto from'node:crypto';import{STRIPS21}from'./strips21.js';import{sim21ServerSpin}from'./sim21.js';
export const STREAK='18-lucky-streak-3',STREAK_MATH=STRIPS21[STREAK],STREAK_DATA=JSON.parse(fs.readFileSync(new URL('./streak-native21.json',import.meta.url)));
if(crypto.createHash('sha256').update(JSON.stringify(STREAK_MATH)).digest('hex')!==STREAK_DATA.mathSha256)throw Error('Lucky Streak native/math mismatch');
export const STREAK_BETS=Object.freeze(STREAK_DATA.paytable.bets_set),STREAK_DENOMS=Object.freeze(STREAK_DATA.paytable.denoms_set.map(Number)),STREAK_RTP=199700/208000*100;
export const streakCash=x=>Math.round((x+Number.EPSILON)*100)/100;
export function streakBetAllowed(bet){return typeof bet==='number'&&Number.isFinite(bet)&&bet<=Number(STREAK_DATA.paytable.maxbet_in_money)&&STREAK_BETS.some(b=>STREAK_DENOMS.some(d=>Math.abs(bet-b*d*5)<1e-9));}
function options(o){if(['buy','purchase','ante','fs','forceFs','featureBuy','gamble'].some(k=>o[k]!==undefined&&o[k]!==false&&o[k]!==0)||['win','profile','scenario','sampleIndex','stops','grid','bonusId','buyInId','mode','forceBonus','fsIndex'].some(k=>o[k]!==undefined)||o.purchaseType!==undefined&&o.purchaseType!==0||o.lines!==undefined&&o.lines!==5)throw Object.assign(Error('Lucky Streak: no purchase, forced outcomes or demonstration gamble'),{status:400});}
export function streakStake(o){options(o);const b=o.betPerLine,d=o.denomination;if(!streakBetAllowed(o.bet)||!STREAK_BETS.includes(b)||!STREAK_DENOMS.includes(d)||o.lines!==5||Math.abs(o.bet-b*d*5)>1e-9)throw Object.assign(Error('Invalid native Lucky Streak stake'),{status:400});return{bet:streakCash(o.bet),betPerLine:b,denomination:d,lines:5};}
const clone=structuredClone,position=([xPos,yPos])=>({'@type':'logic.api.paytable.slot.spinresult.Position2D',xPos,yPos});
export function streakDraw(rng,stake,light=false){
 const checked=streakStake(stake),{bet,betPerLine:b,denomination:d}=checked;
 // Preserve original draw order: one independent stop on each of the three strips.
 const random=()=>{const n=rng();if(typeof n!=='number'||!(n>=0&&n<1))throw RangeError('Invalid Lucky Streak RNG');return n;};
 const exact=sim21ServerSpin(STREAK,random,bet),grid=exact.grid,items=[];
 for(const line of STREAK_MATH.lines.filter(l=>l.n>0)){
  const icons=line.p.map(([x,y])=>grid[x][y]),s=icons[0];if(!icons.every(v=>v===s))continue;
  items.push({...clone(STREAK_DATA.lineItem),positions:line.p.map(position),icons,jokers:[0,0,0],strip_icons:[...icons],combo_id:s-1,line_number:line.n,playing_symbol:s,win:STREAK_MATH.pays[s]*b});
 }
 const full=grid.flat().every(s=>s===grid[0][0]);if(full){const s=grid[0][0],positions=STREAK_MATH.lines.find(l=>l.n===0).p.map(position),icons=positions.map(()=>s);items.push({...clone(STREAK_DATA.fullItem),positions,icons,jokers:icons.map(()=>0),strip_icons:[...icons],playing_symbol:s,win:STREAK_MATH.pays[s]*b*5});}
 const credits=items.reduce((s,i)=>s+i.win,0),win=streakCash(credits*d);if(Math.abs(exact.totalWin-win)>1e-7)throw Error('Lucky Streak native/evaluator mismatch');
 const result={stake:bet,totalWin:win,baseWin:win,featureWin:0,feature:'base',fs:null,model:'existing-streak-strips-v1',modelKind:'extracted-reels-native-wire',modelGrade:'exact',approximate:false,configuredRtpPct:STREAK_RTP,reportedRtpPct:98.01,modelMaxWinX:150,fullScreen:full,note:'Unchanged existing50x26x32 reel model, uniform stops and native paytable; exact local expectation96.009615%, not certification of original98.01% variant. Demo gamble disabled.'};
 if(light)return{...result,rounds:[]};
 const g=clone(STREAK_DATA.initial),f=g.features[0];g.betting_param={'@type':'logic.api.gamelogic.slot.Slot_Betting_Parameters',denom:String(d),bet_per_line:b,num_of_lines:5,extra_bet:0,bonusId:'',buyInId:null};f.current_win=credits;f.status=g.status=win?'IN_PROGRESS':'FINISHED';const spin=f.last_step.reaction.spin_result;spin.drum=clone(grid);spin.final_drum=null;spin.items=items;
 const wrap=x=>({'@type':'GameResponse',data:clone(x),jackpot:null}),nativeReplies=[{method:'START_GAME',payload:wrap(g)}];
 if(win){f.status='FINISHED';nativeReplies.push({method:'END_FEATURE',payload:clone(g)});g.status='FINISHED';nativeReplies.push({method:'END_GAME',payload:wrap(g)});}
 return{...result,nativeReplies,rounds:[{mode:'base',grid:grid.map(c=>c.map(String)),win,wins:items.map(i=>({line:i.line_number,symbol:String(i.playing_symbol),win:streakCash(i.win*d),cells:i.positions.map(p=>[p.xPos,p.yPos])})),scatter:{count:0,cells:[],pay:0},streak:{fullScreen:full}}]};
}
export function streakSpin(rng,bet,opts={}){options(opts);let stake=opts.stake;if(!stake){outer:for(const b of STREAK_BETS)for(const d of STREAK_DENOMS)if(Math.abs(b*d*5-bet)<1e-9){stake={bet,betPerLine:b,denomination:d,lines:5};break outer;}}if(!stake)throw RangeError('Unsupported Lucky Streak stake');if(Math.abs(stake.bet-bet)>1e-9)throw RangeError('Inconsistent Lucky Streak stake');return streakDraw(rng,stake,!!opts.light);}
