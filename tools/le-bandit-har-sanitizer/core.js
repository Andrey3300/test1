'use strict';
// Le Bandit / Hacksaw Gaming game 1309 only (e.g. slotslaunch.com/hacksaw-gaming/le-bandit).
// Reviewed against client bundle 1309/1.26.2 (main.js, hacksaw-casino.min.js, bandit-fixtures.js).
// No raw URLs, hostnames, headers, cookies, tokens, passwords, balances, player/session IDs or unknown strings exported.
const LeBanditHarSanitizer=(()=>{
 const GAME_ID='1309';
 const MAX_BYTES=128*1024*1024,MAX_BODY=4*1024*1024,MAX_NODES=3000000,MAX_ENTRIES=200000;
 const GRID_COLS=6,GRID_ROWS=5,GRID_SIZE=30,GRID_PREFIX='.-';
 const VALID_SYMBOL_NAMES=Object.freeze({
  0:'WILD',
  1:'LOW_1_10',
  2:'LOW_2_J',
  3:'LOW_3_Q',
  4:'LOW_4_K',
  5:'LOW_5_A',
  6:'HIGH_1_TRAP',
  7:'HIGH_2_CHEESE',
  8:'HIGH_3_BEER',
  9:'HIGH_4_BREAD',
  10:'HIGH_5_HAT',
  12:'FS_SCATTER',
  13:'ACTIVATOR_RAINBOW',
  21:'CASH_1',
  22:'CASH_2',
  23:'CASH_5',
  24:'CASH_10',
  25:'CASH_20',
  26:'CASH_30',
  27:'CASH_40',
  28:'CASH_50',
  29:'CASH_100',
  30:'CASH_150',
  31:'CASH_200',
  32:'CASH_250',
  33:'CASH_500',
  34:'CASH_1000',
  35:'CASH_2500',
  36:'CASH_5000',
  40:'MULT_CLOVER',
  50:'COLLECT_POT',
  51:'COLLECTED_POT'
 });
 const CASH_ID_VALUES=Object.freeze({
  21:1,22:2,23:5,24:10,25:20,26:30,27:40,28:50,29:100,30:150,31:200,32:250,33:500,34:1000,35:2500,36:5000
 });
 const FEATURE_MODES=Object.freeze({
  base:{label:'Обычный спин',defaultMult:1},
  mod_bonus:{label:'BonusHunt FeatureSpins',defaultMult:3},
  mod_activator:{label:'Rainbow FeatureSpins',defaultMult:50},
  fs_consume:{label:'Luck of the Bandit (Bonus Buy)',defaultMult:100},
  fs_progressive:{label:'All That Glitters Is Gold (Bonus Buy)',defaultMult:250},
  fs_epic:{label:'Treasure at the End of the Rainbow',defaultMult:null}
 });
 const VALID_ETN=new Set([
  'reveal','collapse','feature_enter','feature_exit','feature_upgrade','max_win_reached',
  'fs_consume_reveal','fs_consume_collapse',
  'fs_progressive_reveal','fs_progressive_collapse',
  'fs_epic_reveal','fs_epic_collapse'
 ]);
 const VALID_ACTION_TYPES=new Set([
  'gridwin','remove','bonusfeaturewon','activePositions','activator',
  'replace','collect','mult','cashWin','bonusFeatureUpgrade','retrigger'
 ]);
 const VALID_ROUND_STATUS=new Set(['wfwpc','completed','ongoing','started','pending','paused','cancelled']);
 const VALID_CONTINUE_ACTIONS=new Set(['win_presentation_complete','hold','continue','complete']);
 const VALID_BONUS_IDS=new Set(['mod_bonus','mod_activator','fs_consume','fs_progressive','fs_epic']);
 const VALID_REEL_SETS=new Set(['default','fs','fs_consume','fs_progressive','fs_epic','base']);
 const PRIVATE_KEYS=new Set([
  'sessionuuid','playerid','name','partner','partnerid','token','accountbalance','balance',
  'realbalance','bonusbalance','currencycode','currency','languagecode','useragent','country',
  'jurisdiction','clienttype','ip','ipaddress','freeroundoffer','offer','offerid','promotionid',
  'progressiondata','gamestate','ongoingrounds','servertime','customdata','customlaunchdata',
  'cheatcode','rngs','triggerbeterrorcode','seq','lobbyurl','cashierurl','historyurl',
  'rchistoryurl','rciframeurl','integrateorigin','integrateiframeurl','selfexclusionurl',
  'playerlimitsurl','selftesturl','movetomoneyurl','realmoneyurl','sessionnet','sessionelapsed',
  'cookie','authorization','password','pass','secret','auth','jwt','bearer','wallet','hash','sig','signature'
 ]);

 const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v),own=(v,k)=>Object.hasOwn(v,k);
 const round2=v=>Math.round(v*100)/100;
 const round4=v=>Math.round(v*10000)/10000;
 const centNum=v=>{
  if(typeof v==='number'&&Number.isSafeInteger(v)&&v>=0&&v<=1e12)return v;
  if(typeof v==='string'&&/^\d{1,12}$/.test(v)){const n=Number(v);if(Number.isSafeInteger(n)&&n>=0&&n<=1e12)return n;}
  return null;
 };
 const centStr=v=>{
  const n=centNum(v);
  return n===null?undefined:String(n);
 };
 const intRange=(v,min,max)=>{
  if(typeof v==='number'&&Number.isInteger(v)&&v>=min&&v<=max)return v;
  if(typeof v==='string'&&/^-?\d{1,7}$/.test(v)){const n=Number(v);if(Number.isInteger(n)&&n>=min&&n<=max)return n;}
  return undefined;
 };
 const flag=v=>typeof v==='boolean'?v:undefined;
 const num=(v,min=0,max=1e9)=>{
  if(typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max)return v;
  if(typeof v==='string'&&/^\d{1,10}(?:\.\d{1,6})?$/.test(v)){
   const n=Number(v);if(Number.isFinite(n)&&n>=min&&n<=max)return n;
  }
  return undefined;
 };

 function mask30(v){
  return typeof v==='string'&&v.length===GRID_SIZE&&/^[01]{30}$/.test(v)?v:undefined;
 }

 function grid32(v){
  if(typeof v!=='string'||v.length!==GRID_SIZE+2)return undefined;
  if(v.charCodeAt(0)-40!==GRID_COLS||v.charCodeAt(1)-40!==GRID_ROWS)return undefined;
  for(let i=2;i<v.length;i++){
   const code=v.charCodeAt(i)-40;
   if(code<0||code>65)return undefined;
  }
  return v;
 }

 function decodeGrid32(g){
  if(!g||g.length!==GRID_SIZE+2)return null;
  const cells=new Array(GRID_SIZE);
  for(let i=0;i<GRID_SIZE;i++)cells[i]=g.charCodeAt(i+2)-40;
  return cells;
 }

 function posIndex(v){
  const n=intRange(v,0,GRID_SIZE-1);
  return n===undefined?undefined:(typeof v==='string'?String(n):n);
 }

 function sizeBucket(n){
  return n<=0?'0':n<=256?'1-256B':n<=2048?'257B-2KiB':n<=16384?'2-16KiB':n<=131072?'16-128KiB':n<=MAX_BODY?'128KiB-4MiB':'>4MiB';
 }

 function matchEndpoint(rawUrl){
  if(typeof rawUrl!=='string'||rawUrl.length>8192)return null;
  let candidate=rawUrl,kind=null,foreignGame=false,detectedGameId=null;
  for(let depth=0;depth<3;depth++){
   let parsed;
   try{parsed=new URL(candidate,'https://example.invalid');}catch{return null;}
   const qGame=parsed.searchParams.get('gameId')??parsed.searchParams.get('gameid')??parsed.searchParams.get('game_id');
   if(typeof qGame==='string'&&/^\d{1,8}$/.test(qGame)){
    detectedGameId=qGame;
    if(qGame!==GAME_ID)foreignGame=true;
   }
   const p=parsed.pathname;
   if(/(?:^|\/)(?:api(?:\/v\d+)?)?\/play\/bet\/?$/i.test(p)){kind='bet';break;}
   if(/(?:^|\/)(?:api(?:\/v\d+)?)?\/meta\/gameInfo\/?$/i.test(p)){kind='game-info';break;}
   if(/(?:^|\/)(?:api(?:\/v\d+)?)?\/play\/authenticate\/?$/i.test(p)){kind='authenticate';break;}
   let wrapped=null;
   for(const key of['url','target','endpoint','path','u','dest','action','method','route']){
    const val=parsed.searchParams.get(key);
    if(val){wrapped=val;break;}
   }
   if(!wrapped)break;
   candidate=wrapped;
  }
  if(!kind)return foreignGame?{kind:null,foreignGame:true,detectedGameId}:null;
  return{kind,foreignGame,detectedGameId};
 }

 function extract(har){
  if(!object(har)||!object(har.log)||!Array.isArray(har.log.entries))throw Error('Ожидается HAR с массивом log.entries.');
  if(har.log.entries.length>MAX_ENTRIES)throw Error('Лимит числа записей HAR.');
  let nodes=0,bodyBytes=0,bodyIssues=[],bodyRequest=true,lastBodyDiagnostic=null;
  const touch=()=>{if(++nodes>MAX_NODES)throw Error('Превышен лимит узлов разбора.');};
  const issue=(stage,code)=>{if(bodyIssues.length<12)bodyIssues.push({stage,code});};
  const bodyDone=(request,outcome,extra)=>{lastBodyDiagnostic={direction:request?'request':'response',outcome,...extra};};

  const stats={
   harEntries:har.log.entries.length,
   recognizedEntries:0,
   ignoredEntries:0,
   otherGameEntries:0,
   preflightEntries:0,
   betRequests:0,
   betResponses:0,
   spinResponsesWithEvents:0,
   confirmRequests:0,
   nonZeroStatusResponses:0,
   gameInfoResponses:0,
   authenticateResponses:0,
   jsonMessages:0,
   unavailableBodies:0,
   oversizedBodies:0,
   unsupportedBodies:0,
   malformedBodies:0,
   httpErrorEntries:0,
   requestsWithoutResponse:0,
   responsesWithoutRequest:0,
   privateFieldsRemoved:0,
   unknownFieldsRemoved:0,
   rejectedValues:0,
   localRoundRefs:0
  };
  const diagnostics={
   httpStatuses:{},
   bodyOutcomes:{},
   wsEntries:0,
   wsMessages:0,
   ignoredJsonEntries:0,
   issues:[]
  };
  const roundMap=new Map();
  const ref=raw=>{
   if(typeof raw!=='string'&&typeof raw!=='number')return undefined;
   const key=String(raw).trim();
   if(!key||key.length>128)return undefined;
   if(!roundMap.has(key))roundMap.set(key,'round-'+(++stats.localRoundRefs));
   return roundMap.get(key);
  };
  const entries=[];

  function recordDiag(diag){
   if(!diag)return;
   const k=diag.direction+':'+diag.outcome;
   diagnostics.bodyOutcomes[k]=(diagnostics.bodyOutcomes[k]||0)+1;
   if(Array.isArray(diag.issues)){
    for(const it of diag.issues){
     if(diagnostics.issues.length<30)diagnostics.issues.push({direction:diag.direction,...it});
    }
   }
  }

  function countRemoved(v,depth=0){
   if(depth>16||!v||typeof v!=='object')return;
   touch();
   if(Array.isArray(v)){
    for(const x of v)countRemoved(x,depth+1);
    return;
   }
   for(const k of Object.keys(v)){
    if(PRIVATE_KEYS.has(k.toLowerCase()))stats.privateFieldsRemoved++;
    else stats.unknownFieldsRemoved++;
    countRemoved(v[k],depth+1);
   }
  }

  function sanitizeBetList(rawBets){
   if(!Array.isArray(rawBets)||!rawBets.length||rawBets.length>8)return undefined;
   const out=[];
   for(const item of rawBets){
    touch();
    if(!object(item)){stats.rejectedValues++;continue;}
    const clean={};
    for(const k of Object.keys(item)){
     if(k==='betAmount'){
      const cs=centStr(item[k]);
      if(cs!==undefined&&Number(cs)>0)clean.betAmount=cs;
      else stats.rejectedValues++;
     }else if(k==='buyBonus'){
      if(item[k]===null||item[k]===undefined)continue;
      if(typeof item[k]==='string'&&(VALID_BONUS_IDS.has(item[k])||/^[a-z][a-z0-9_]{1,40}$/.test(item[k]))){
       clean.buyBonus=item[k];
      }else stats.rejectedValues++;
     }else if(PRIVATE_KEYS.has(k.toLowerCase())){
      stats.privateFieldsRemoved++;
     }else{
      stats.unknownFieldsRemoved++;
      countRemoved(item[k]);
     }
    }
    if(clean.betAmount!==undefined)out.push(clean);
   }
   return out.length?out:undefined;
  }

  function sanitizeAction(raw){
   touch();
   if(!object(raw)||typeof raw.at!=='string'){stats.rejectedValues++;return null;}
   const at=raw.at;
   if(!VALID_ACTION_TYPES.has(at)){
    stats.unknownFieldsRemoved++;
    countRemoved(raw.data);
    return null;
   }
   const clean={at};
   for(const k of Object.keys(raw)){
    if(k==='at'||k==='data')continue;
    if(PRIVATE_KEYS.has(k.toLowerCase()))stats.privateFieldsRemoved++;
    else{stats.unknownFieldsRemoved++;countRemoved(raw[k]);}
   }
   if(object(raw.data)){
    const d=raw.data,outData={};
    for(const k of Object.keys(d)){
     touch();
     if(at==='gridwin'){
      if(k==='winAmount'){const v=centStr(d[k]);if(v!==undefined)outData.winAmount=v;else stats.rejectedValues++;}
      else if(k==='symbol'){const v=intRange(d[k],0,65);if(v!==undefined)outData.symbol=String(v);else stats.rejectedValues++;}
      else if(k==='mask'){const v=mask30(d[k]);if(v!==undefined)outData.mask=v;else stats.rejectedValues++;}
      else if(k==='count'){const v=intRange(d[k],1,GRID_SIZE);if(v!==undefined)outData.count=v;else stats.rejectedValues++;}
      else{stats.unknownFieldsRemoved++;countRemoved(d[k]);}
     }else if(at==='remove'||at==='activePositions'){
      if(k==='mask'){const v=mask30(d[k]);if(v!==undefined)outData.mask=v;else stats.rejectedValues++;}
      else{stats.unknownFieldsRemoved++;countRemoved(d[k]);}
     }else if(at==='activator'){
      if(k==='p'){const v=posIndex(d[k]);if(v!==undefined)outData.p=v;else stats.rejectedValues++;}
      else{stats.unknownFieldsRemoved++;countRemoved(d[k]);}
     }else if(at==='replace'){
      if(k==='g'){const v=grid32(d[k]);if(v!==undefined)outData.g=v;else stats.rejectedValues++;}
      else{stats.unknownFieldsRemoved++;countRemoved(d[k]);}
     }else if(at==='collect'){
      if(k==='collectedCash'){const v=intRange(d[k],0,1e8);if(v!==undefined)outData.collectedCash=v;else stats.rejectedValues++;}
      else if(k==='p'){const v=posIndex(d[k]);if(v!==undefined)outData.p=v;else stats.rejectedValues++;}
      else if(k==='h'){const v=mask30(d[k]);if(v!==undefined)outData.h=v;else stats.rejectedValues++;}
      else{stats.unknownFieldsRemoved++;countRemoved(d[k]);}
     }else if(at==='mult'){
      if(k==='p'){const v=posIndex(d[k]);if(v!==undefined)outData.p=v;else stats.rejectedValues++;}
      else if(k==='m'){const v=intRange(d[k],1,1000);if(v!==undefined)outData.m=typeof d[k]==='string'?String(v):v;else stats.rejectedValues++;}
      else if(k==='hitPositions'&&Array.isArray(d[k])&&d[k].length<=GRID_SIZE){
       const arr=[];
       for(const hp of d[k]){const v=posIndex(hp);if(v!==undefined)arr.push(v);else stats.rejectedValues++;}
       outData.hitPositions=arr;
      }else if(k==='resultingWinAmounts'&&Array.isArray(d[k])&&d[k].length<=GRID_SIZE){
       const arr=[];
       for(const rw of d[k]){const v=centStr(rw);if(v!==undefined)arr.push(v);else stats.rejectedValues++;}
       outData.resultingWinAmounts=arr;
      }else{stats.unknownFieldsRemoved++;countRemoved(d[k]);}
     }else if(at==='cashWin'){
      if(k==='winAmount'){const v=centStr(d[k]);if(v!==undefined)outData.winAmount=v;else stats.rejectedValues++;}
      else if(k==='h'){const v=mask30(d[k]);if(v!==undefined)outData.h=v;else stats.rejectedValues++;}
      else{stats.unknownFieldsRemoved++;countRemoved(d[k]);}
     }else if(at==='bonusfeaturewon'){
      if(k==='bfw'){
       if(typeof d[k]==='string'&&(VALID_BONUS_IDS.has(d[k])||/^[a-z][a-z0-9_]{1,40}$/.test(d[k])))outData.bfw=d[k];
       else stats.rejectedValues++;
      }else if(k==='bfc'){
       const v=intRange(d[k],0,1000);if(v!==undefined)outData.bfc=v;else stats.rejectedValues++;
      }else{stats.unknownFieldsRemoved++;countRemoved(d[k]);}
     }else if(at==='bonusFeatureUpgrade'){
      if(k==='h'){const v=mask30(d[k]);if(v!==undefined)outData.h=v;else stats.rejectedValues++;}
      else if(k==='bfw'||k==='bonusFeatureWon'){
       if(typeof d[k]==='string'&&(VALID_BONUS_IDS.has(d[k])||/^[a-z][a-z0-9_]{1,40}$/.test(d[k])))outData.bfw=d[k];
       else stats.rejectedValues++;
      }else if(k==='bfc'||k==='s'){
       const v=intRange(d[k],0,1000);if(v!==undefined)outData[k]=v;else stats.rejectedValues++;
      }else{stats.unknownFieldsRemoved++;countRemoved(d[k]);}
     }else if(at==='retrigger'){
      if(k==='h'){const v=mask30(d[k]);if(v!==undefined)outData.h=v;else stats.rejectedValues++;}
      else if(k==='s'){const v=intRange(d[k],1,1000);if(v!==undefined)outData.s=v;else stats.rejectedValues++;}
      else{stats.unknownFieldsRemoved++;countRemoved(d[k]);}
     }
    }
    clean.data=outData;
   }else if(raw.data!==undefined&&raw.data!==null){
    stats.rejectedValues++;
   }
   return clean;
  }

  function sanitizeEvent(raw){
   touch();
   if(!object(raw))return null;
   const out={};
   let badGrid=false;
   for(const k of Object.keys(raw)){
    touch();
    const v=raw[k];
    if(k==='et'){const n=intRange(v,0,100);if(n!==undefined)out.et=n;else stats.rejectedValues++;}
    else if(k==='etn'){
     if(typeof v==='string'&&(VALID_ETN.has(v)||/^fs_[a-z_]{1,24}_(?:reveal|collapse)$/.test(v)))out.etn=v;
     else{stats.unknownFieldsRemoved++;out.etnRejected=true;}
    }else if(k==='en'){
     const n=intRange(v,0,100000);if(n!==undefined)out.en=typeof v==='string'?String(n):n;else stats.rejectedValues++;
    }else if(k==='ba'||k==='bc'||k==='wa'||k==='wc'||k==='awa'||k==='awc'){
     const cs=centStr(v);if(cs!==undefined)out[k]=cs;else stats.rejectedValues++;
    }else if(k==='c'){
     if(!object(v)){stats.rejectedValues++;continue;}
     const cOut={};
     for(const ck of Object.keys(v)){
      touch();
      const cv=v[ck];
      if(ck==='reelSet'){
       if(typeof cv==='string'&&(VALID_REEL_SETS.has(cv)||/^[a-zA-Z0-9_-]{1,32}$/.test(cv)))cOut.reelSet=cv;
       else stats.rejectedValues++;
      }else if(ck==='stops'){
       if(Array.isArray(cv)&&cv.length===GRID_COLS){
        const stops=[];
        let ok=true;
        for(const s of cv){const sn=intRange(s,0,10000);if(sn===undefined){ok=false;break;}stops.push(String(sn));}
        if(ok)cOut.stops=stops;else stats.rejectedValues++;
       }else stats.rejectedValues++;
      }else if(ck==='grid'){
       const g=grid32(cv);
       if(g!==undefined)cOut.grid=g;
       else{
        if(typeof cv==='string'&&cv.length>=2&&cv.charCodeAt(0)>=41&&cv.charCodeAt(1)>=41)badGrid=true;
        stats.rejectedValues++;
       }
      }else if(ck==='bonusFeatureWon'){
       if(typeof cv==='string'&&(VALID_BONUS_IDS.has(cv)||/^[a-z][a-z0-9_]{1,40}$/.test(cv)))cOut.bonusFeatureWon=cv;
       else if(cv!==null)stats.rejectedValues++;
      }else if(ck==='bonusFeatureCount'){
       const n=intRange(cv,0,1000);if(n!==undefined)cOut.bonusFeatureCount=n;else stats.rejectedValues++;
      }else if(ck==='actions'){
       if(Array.isArray(cv)&&cv.length<=500){
        const acts=[];
        for(const act of cv){const clean=sanitizeAction(act);if(clean)acts.push(clean);}
        cOut.actions=acts;
       }else stats.rejectedValues++;
      }else if(PRIVATE_KEYS.has(ck.toLowerCase())){
       stats.privateFieldsRemoved++;
      }else{
       stats.unknownFieldsRemoved++;
       countRemoved(cv);
      }
     }
     if(Object.keys(cOut).length)out.c=cOut;
    }else if(PRIVATE_KEYS.has(k.toLowerCase())){
     stats.privateFieldsRemoved++;
    }else{
     stats.unknownFieldsRemoved++;
     countRemoved(v);
    }
   }
   if(badGrid)return{foreignGrid:true};
   if(out.etnRejected){delete out.etnRejected;}
   return Object.keys(out).length?out:null;
  }

  function sanitizeBetRequest(raw){
   const out={};
   for(const k of Object.keys(raw)){
    touch();
    if(k==='bets'){
     const b=sanitizeBetList(raw.bets);
     if(b)out.bets=b;else stats.rejectedValues++;
    }else if(k==='continueInstructions'&&object(raw.continueInstructions)){
     const ci={};
     for(const ck of Object.keys(raw.continueInstructions)){
      if(ck==='action'){
       const a=raw.continueInstructions[ck];
       if(typeof a==='string'&&(VALID_CONTINUE_ACTIONS.has(a)||/^[a-z][a-z0-9_]{1,40}$/.test(a)))ci.action=a;
       else stats.rejectedValues++;
      }else if(PRIVATE_KEYS.has(ck.toLowerCase()))stats.privateFieldsRemoved++;
      else{stats.unknownFieldsRemoved++;countRemoved(raw.continueInstructions[ck]);}
     }
     if(Object.keys(ci).length)out.continueInstructions=ci;
    }else if(k==='autoplay'){
     const f=flag(raw.autoplay);if(f!==undefined)out.autoplay=f;else stats.rejectedValues++;
    }else if(k==='roundId'){
     const r=ref(raw.roundId);if(r!==undefined)out.roundId=r;else stats.rejectedValues++;
    }else if(PRIVATE_KEYS.has(k.toLowerCase())){
     stats.privateFieldsRemoved++;
    }else{
     stats.unknownFieldsRemoved++;
     countRemoved(raw[k]);
    }
   }
   return Object.keys(out).length?out:null;
  }

  function sanitizeBetResponse(raw){
   const out={};
   let hasForeignGrid=false;
   for(const k of Object.keys(raw)){
    touch();
    if(k==='statusCode'){
     const n=intRange(raw[k],0,99999);if(n!==undefined)out.statusCode=n;else stats.rejectedValues++;
    }else if(k==='statusMessage'){
     if(typeof raw[k]==='string'&&raw[k].length>0)out.hasStatusMessage=true;
    }else if(k==='round'&&object(raw.round)){
     const rIn=raw.round,rOut={};
     for(const rk of Object.keys(rIn)){
      touch();
      if(rk==='roundId'){
       const r=ref(rIn.roundId);if(r!==undefined)rOut.roundId=r;else stats.rejectedValues++;
      }else if(rk==='status'){
       if(typeof rIn.status==='string'&&(VALID_ROUND_STATUS.has(rIn.status)||/^[a-z_]{1,24}$/.test(rIn.status)))rOut.status=rIn.status;
       else stats.rejectedValues++;
      }else if(rk==='possibleActions'&&Array.isArray(rIn.possibleActions)&&rIn.possibleActions.length<=16){
       const pa=[];
       for(const a of rIn.possibleActions){
        if(typeof a==='string'&&(VALID_CONTINUE_ACTIONS.has(a)||/^[a-z][a-z0-9_]{1,40}$/.test(a)))pa.push(a);
        else stats.rejectedValues++;
       }
       rOut.possibleActions=pa;
      }else if(rk==='totalBetAmount'||rk==='wa'||rk==='awa'){
       const cs=centStr(rIn[rk]);if(cs!==undefined)rOut[rk]=cs;else stats.rejectedValues++;
      }else if(rk==='events'&&Array.isArray(rIn.events)&&rIn.events.length<=2500){
       const evs=[];
       for(const ev of rIn.events){
        const se=sanitizeEvent(ev);
        if(se&&se.foreignGrid){hasForeignGrid=true;break;}
        if(se)evs.push(se);
       }
       if(hasForeignGrid)break;
       rOut.events=evs;
      }else if(PRIVATE_KEYS.has(rk.toLowerCase())){
       stats.privateFieldsRemoved++;
      }else{
       stats.unknownFieldsRemoved++;
       countRemoved(rIn[rk]);
      }
     }
     if(hasForeignGrid)return{foreignGame:true};
     if(Object.keys(rOut).length)out.round=rOut;
    }else if(PRIVATE_KEYS.has(k.toLowerCase())){
     stats.privateFieldsRemoved++;
    }else{
     stats.unknownFieldsRemoved++;
     countRemoved(raw[k]);
    }
   }
   if(!out.round&&out.statusCode===undefined)return null;
   return out;
  }

  function sanitizeGameInfo(raw){
   const dataObj=object(raw.data)?raw.data:(object(raw.reelSets)||Array.isArray(raw.symbols)?raw:null);
   if(!dataObj)return null;
   if(dataObj.gameId!==undefined&&String(dataObj.gameId)!==GAME_ID)return{foreignGame:true};
   const outData={};
   for(const k of Object.keys(dataObj)){
    touch();
    const v=dataObj[k];
    if(k==='reelSets'&&Array.isArray(v)&&v.length<=16){
     const sets=[];
     for(const rs of v){
      if(!object(rs))continue;
      const rsClean={};
      if(typeof rs.name==='string'&&/^[a-zA-Z0-9_-]{1,32}$/.test(rs.name))rsClean.name=rs.name;
      if(Array.isArray(rs.reels)&&rs.reels.length<=12){
       const reels=[];
       for(const r of rs.reels){
        if(!object(r)||!Array.isArray(r.symbols)||r.symbols.length>1000)continue;
        const syms=[];
        for(const s of r.symbols){const sn=intRange(s,0,99);if(sn!==undefined)syms.push(String(sn));else stats.rejectedValues++;}
        reels.push({symbols:syms});
       }
       rsClean.reels=reels;
      }
      if(Object.keys(rsClean).length)sets.push(rsClean);
     }
     outData.reelSets=sets;
    }else if(k==='symbols'&&Array.isArray(v)&&v.length<=80){
     const syms=[];
     for(const s of v){
      if(!object(s))continue;
      const sc={};
      if(s.id!==undefined){const id=intRange(s.id,0,999);if(id!==undefined)sc.id=id;else stats.rejectedValues++;}
      if(typeof s.name==='string'&&/^[A-Z0-9_]{1,40}$/.test(s.name))sc.name=s.name;
      if(typeof s.isWild==='boolean')sc.isWild=s.isWild;
      if(typeof s.isScatter==='boolean')sc.isScatter=s.isScatter;
      if(Array.isArray(s.payouts)&&s.payouts.length<=30){
       const po=[];
       for(const p of s.payouts){
        if(!object(p))continue;
        const pc={};
        const minC=intRange(p.minCount,1,30),maxC=intRange(p.maxCount,1,30);
        if(minC!==undefined)pc.minCount=minC;
        if(maxC!==undefined)pc.maxCount=maxC;
        if(p.multiplier!==undefined){const m=num(p.multiplier,0,100000);if(m!==undefined)pc.multiplier=m;}
        if(p.payoutCents!==undefined){const ps=centStr(p.payoutCents);if(ps!==undefined)pc.payoutCents=ps;}
        if(Object.keys(pc).length)po.push(pc);
       }
       sc.payouts=po;
      }
      if(Object.keys(sc).length)syms.push(sc);
     }
     outData.symbols=syms;
    }else if(k==='lines'){
     if(v===null)outData.lines=null;
     else if(Array.isArray(v)&&v.length<=100){
      const ls=[];
      for(const line of v){
       if(Array.isArray(line)&&line.length<=GRID_COLS&&line.every(x=>intRange(x,0,GRID_ROWS-1)!==undefined))ls.push(line.map(Number));
      }
      outData.lines=ls;
     }else stats.rejectedValues++;
    }else if(k==='baseBetLevel'||k==='jackpotSizeCents'){
     const cs=centStr(v);if(cs!==undefined)outData[k]=cs;else stats.rejectedValues++;
    }else if(k==='rtp'||k==='hitFrequency'){
     const n=num(v,0,1000);if(n!==undefined)outData[k]=String(n);else stats.rejectedValues++;
    }else if(k==='oddsOfMaxWin'||k==='maximumWinMultiplier'){
     const n=num(v,0,1e12);if(n!==undefined)outData[k]=String(n);else stats.rejectedValues++;
    }else if(k==='gameSpecificInfo'&&object(v)){
     const gs={};
     for(const gk of Object.keys(v)){
      if((gk==='coinValues'||gk==='multipliers')&&Array.isArray(v[gk])&&v[gk].length<=50){
       gs[gk]=v[gk].map(x=>num(x,0,100000)).filter(x=>x!==undefined);
      }else if(typeof v[gk]==='number'||typeof v[gk]==='boolean'){
       gs[gk]=v[gk];
      }else if(PRIVATE_KEYS.has(gk.toLowerCase()))stats.privateFieldsRemoved++;
      else{stats.unknownFieldsRemoved++;countRemoved(v[gk]);}
     }
     if(Object.keys(gs).length)outData.gameSpecificInfo=gs;
    }else if(PRIVATE_KEYS.has(k.toLowerCase())){
     stats.privateFieldsRemoved++;
    }else{
     stats.unknownFieldsRemoved++;
     countRemoved(v);
    }
   }
   if(!Object.keys(outData).length)return null;
   const res={};
   const sc=intRange(raw.statusCode,0,99999);
   if(sc!==undefined)res.statusCode=sc;
   res.data=outData;
   return res;
  }

  function sanitizeAuthRequest(raw){
   if(raw.gameId!==undefined&&String(raw.gameId)!==GAME_ID)return{foreignGame:true};
   const out={};
   for(const k of Object.keys(raw)){
    touch();
    if(k==='gameId')out.gameId=GAME_ID;
    else if(k==='gameVersion'&&typeof raw[k]==='string'&&/^[0-9.]{1,20}$/.test(raw[k]))out.gameVersion=raw[k];
    else if(k==='channel'){const c=intRange(raw[k],0,10);if(c!==undefined)out.channel=c;}
    else if(k==='mode'){const m=intRange(raw[k],0,10);if(m!==undefined)out.mode=m;}
    else if(PRIVATE_KEYS.has(k.toLowerCase()))stats.privateFieldsRemoved++;
    else{stats.unknownFieldsRemoved++;countRemoved(raw[k]);}
   }
   return Object.keys(out).length?out:null;
  }

  function sanitizeAuthResponse(raw){
   if(raw.gameId!==undefined&&String(raw.gameId)!==GAME_ID)return{foreignGame:true};
   const out={};
   for(const k of Object.keys(raw)){
    touch();
    const v=raw[k];
    if(k==='statusCode'){const n=intRange(v,0,99999);if(n!==undefined)out.statusCode=n;}
    else if(k==='betLevels'&&Array.isArray(v)&&v.length<=100){
     const bl=[];
     for(const b of v){const cs=centStr(b);if(cs!==undefined&&Number(cs)>0)bl.push(cs);else stats.rejectedValues++;}
     if(bl.length)out.betLevels=bl;
    }else if(k==='defaultBetLevel'){
     const cs=centStr(v);if(cs!==undefined&&Number(cs)>0)out.defaultBetLevel=cs;else stats.rejectedValues++;
    }else if(k==='autoplayAlternatives'&&Array.isArray(v)&&v.length<=30){
     out.autoplayAlternatives=v.map(x=>intRange(x,1,10000)).filter(x=>x!==undefined);
    }else if(k==='bonusGames'&&Array.isArray(v)&&v.length<=20){
     const bgs=[];
     for(const bg of v){
      if(!object(bg))continue;
      const bOut={};
      if(typeof bg.bonusGameId==='string'&&(VALID_BONUS_IDS.has(bg.bonusGameId)||/^[a-z][a-z0-9_]{1,40}$/.test(bg.bonusGameId)))bOut.bonusGameId=bg.bonusGameId;
      if(bg.betCostMultiplier!==undefined){const m=num(bg.betCostMultiplier,1,10000);if(m!==undefined)bOut.betCostMultiplier=String(m);}
      if(typeof bg.featureBuyItemType==='string'&&/^[A-Za-z0-9_]{1,40}$/.test(bg.featureBuyItemType))bOut.featureBuyItemType=bg.featureBuyItemType;
      if(bg.expectedRtp!==undefined){const r=num(bg.expectedRtp,0,200);if(r!==undefined)bOut.expectedRtp=r;}
      if(bg.rtp!==undefined){const r=num(bg.rtp,0,200);if(r!==undefined)bOut.rtp=r;}
      if(Object.keys(bOut).length)bgs.push(bOut);
     }
     if(bgs.length)out.bonusGames=bgs;
    }else if(k==='maxFeatureCost'||k==='maxFeatureSpinCost'||k==='maxExposure'){
     const cs=centStr(v);if(cs!==undefined)out[k]=cs;
    }else if(k==='serverVersion'||k==='serverGameVersion'){
     if(typeof v==='string'&&/^[0-9a-zA-Z._-]{1,32}$/.test(v))out[k]=v;
    }else if(PRIVATE_KEYS.has(k.toLowerCase())){
     stats.privateFieldsRemoved++;
    }else{
     stats.unknownFieldsRemoved++;
     countRemoved(v);
    }
   }
   return Object.keys(out).length?out:null;
  }

  function unwrapJsonPayload(raw,kind,request){
   let cur=raw;
   for(let depth=0;depth<3;depth++){
    if(!object(cur))return null;
    if(kind==='bet'){
     if(request&&(cur.bets||cur.continueInstructions||cur.roundId))return cur;
     if(!request&&(cur.round||cur.statusCode!==undefined&&!object(cur.data)&&!object(cur.result)&&!object(cur.response)))return cur;
    }else if(kind==='game-info'){
     if(!request&&(object(cur.data)&&(cur.data.reelSets||cur.data.symbols)||Array.isArray(cur.reelSets)||Array.isArray(cur.symbols)))return cur;
    }else if(kind==='authenticate'){
     if(request&&(cur.gameId!==undefined||cur.gameVersion!==undefined))return cur;
     if(!request&&(cur.betLevels||cur.bonusGames||cur.accountBalance||cur.statusCode!==undefined&&!object(cur.data)&&!object(cur.result)))return cur;
    }
    const nextKey=['data','result','response','payload','body'].find(k=>object(cur[k]));
    if(!nextKey)break;
    cur=cur[nextKey];
   }
   return object(cur)?cur:null;
  }

  function tryPeekJson(content){
   if(!content||typeof content.text!=='string'||!content.text.length||content.text.length>MAX_BODY)return null;
   let text=content.text;
   if(content.encoding==='base64'){
    try{
     const rawBin=atob(text);
     const bytes=Uint8Array.from(rawBin,c=>c.charCodeAt(0));
     text=new TextDecoder('utf-8',{fatal:false}).decode(bytes);
    }catch{return null;}
   }else if(content.encoding){
    return null;
   }
   if(!/^\s*\{/.test(text))return null;
   try{const obj=JSON.parse(text);return object(obj)?obj:null;}catch{return null;}
  }

  function inferKindFromBodies(entryObj,reqInput,resContent){
   if(Array.isArray(entryObj?._webSocketMessages)&&entryObj._webSocketMessages.length){
    diagnostics.wsEntries++;
    diagnostics.wsMessages+=entryObj._webSocketMessages.length;
   }
   const mime=String(resContent?.mimeType||'').toLowerCase();
   if(/^(?:image|video|audio|font)\/|javascript|css|html|svg|wasm/.test(mime))return null;
   const resRaw=tryPeekJson(resContent);
   const reqRaw=tryPeekJson(reqInput);
   if(!resRaw&&!reqRaw)return null;

   const resBet=resRaw?unwrapJsonPayload(resRaw,'bet',false):null;
   const reqBet=reqRaw?unwrapJsonPayload(reqRaw,'bet',true):null;
   if(resBet&&object(resBet.round)&&Array.isArray(resBet.round.events)){
    const evs=resBet.round.events;
    if(evs.length>0){
     let has6x5=false,hasOtherGrid=false,hasValidEtn=false;
     for(const ev of evs){
      if(!object(ev))continue;
      if(typeof ev.etn==='string'&&VALID_ETN.has(ev.etn))hasValidEtn=true;
      const g=ev.c?.grid;
      if(typeof g==='string'&&g.length>=2){
       if(grid32(g)!==undefined)has6x5=true;
       else if(g.charCodeAt(0)>=41&&g.charCodeAt(1)>=41)hasOtherGrid=true;
      }
     }
     if(hasOtherGrid&&!has6x5)return{kind:null,foreignGame:true};
     if(has6x5&&hasValidEtn)return{kind:'bet',foreignGame:false,inferred:true};
    }else if(reqBet&&object(reqBet.continueInstructions)&&typeof reqBet.continueInstructions.action==='string'&&VALID_CONTINUE_ACTIONS.has(reqBet.continueInstructions.action)&&resBet.round.roundId!==undefined){
     return{kind:'bet',foreignGame:false,inferred:true};
    }
   }

   const resGi=resRaw?unwrapJsonPayload(resRaw,'game-info',false):null;
   const giData=resGi?(object(resGi.data)?resGi.data:resGi):null;
   if(giData&&Array.isArray(giData.reelSets)&&Array.isArray(giData.symbols)){
    if(giData.gameId!==undefined&&String(giData.gameId)!==GAME_ID)return{kind:null,foreignGame:true};
    const hasBanditSym=giData.symbols.some(s=>object(s)&&(s.name==='ACTIVATOR'||s.name==='COLLECT'||s.name==='FS'));
    const hasSixReels=giData.reelSets.some(rs=>object(rs)&&Array.isArray(rs.reels)&&rs.reels.length===GRID_COLS);
    if(hasBanditSym&&hasSixReels)return{kind:'game-info',foreignGame:false,inferred:true};
   }

   const reqAuth=reqRaw?unwrapJsonPayload(reqRaw,'authenticate',true):null;
   const resAuth=resRaw?unwrapJsonPayload(resRaw,'authenticate',false):null;
   if((reqAuth&&String(reqAuth.gameId)===GAME_ID)||(resAuth&&String(resAuth.gameId)===GAME_ID)){
    if(resAuth&&(Array.isArray(resAuth.betLevels)||Array.isArray(resAuth.bonusGames)))return{kind:'authenticate',foreignGame:false,inferred:true};
   }
   if((reqAuth&&reqAuth.gameId!==undefined&&String(reqAuth.gameId)!==GAME_ID)||(resAuth&&resAuth.gameId!==undefined&&String(resAuth.gameId)!==GAME_ID)){
    return{kind:null,foreignGame:true};
   }

   if(resRaw)diagnostics.ignoredJsonEntries++;
   return null;
  }

  function jsonBody(raw,request,kind){
   const src=unwrapJsonPayload(raw,kind,request);
   if(!src)return null;
   if(kind==='bet')return request?sanitizeBetRequest(src):sanitizeBetResponse(src);
   if(kind==='game-info')return request?null:sanitizeGameInfo(src);
   if(kind==='authenticate')return request?sanitizeAuthRequest(src):sanitizeAuthResponse(src);
   return null;
  }

  function decodeBodyText(content){
   if(!content||typeof content.text!=='string'||!content.text.length){stats.unavailableBodies++;return{error:'missing-content'};}
   let text=content.text;
   if(text.length>MAX_BODY){stats.oversizedBodies++;return{error:'over-body-limit'};}
   bodyBytes+=text.length;if(bodyBytes>MAX_BYTES*2)throw Error('Лимит объёма тел.');
   if(content.encoding&&content.encoding!=='base64'){stats.unsupportedBodies++;return{error:'unsupported-har-encoding'};}
   if(content.encoding==='base64'){
    try{
     const rawBin=atob(text);
     const bytes=Uint8Array.from(rawBin,c=>c.charCodeAt(0));
     text=new TextDecoder('utf-8',{fatal:false}).decode(bytes);
    }catch{stats.malformedBodies++;return{error:'malformed-base64'};}
   }
   return{text};
  }

  function body(content,request,kind){
   bodyIssues=[];bodyRequest=request;
   const decoded=decodeBodyText(content);
   if(decoded.error){bodyDone(request,decoded.error,{size:sizeBucket(content?.text?.length||0)});return null;}
   const text=decoded.text;
   if(!/^\s*\{/.test(text)){
    stats.unsupportedBodies++;
    bodyDone(request,'non-json-body',{size:sizeBucket(text.length)});
    return null;
   }
   let raw;
   try{raw=JSON.parse(text);}catch{
    stats.malformedBodies++;
    bodyDone(request,'invalid-json',{size:sizeBucket(text.length)});
    return null;
   }
   const data=jsonBody(raw,request,kind);
   if(!data){
    stats.unsupportedBodies++;
    bodyDone(request,'json-schema-unrecognized',{size:sizeBucket(text.length)});
    return null;
   }
   if(data.foreignGame){
    bodyDone(request,'foreign-game-ignored');
    return data;
   }
   stats.jsonMessages++;
   bodyDone(request,'json-recognized');
   return data;
  }

  for(const e of har.log.entries){
   touch();
   const post=e?.request?.postData;
   const reqInput=post&&typeof post.text==='string'?post:(post&&Array.isArray(post.params)?{text:new URLSearchParams(post.params.filter(p=>typeof p?.name==='string'&&typeof p?.value==='string').map(p=>[p.name,p.value])).toString()}:null);
   let match=matchEndpoint(e?.request?.url);
   if(!match)match=inferKindFromBodies(e,reqInput,e?.response?.content);
   if(!match){stats.ignoredEntries++;continue;}
   if(match.foreignGame){stats.otherGameEntries++;continue;}
   const method=String(e?.request?.method||'').toUpperCase();
   if(method==='OPTIONS'){stats.recognizedEntries++;stats.preflightEntries++;continue;}

   const kind=match.kind;
   const status=Number.isInteger(e?.response?.status)&&(e.response.status===0||e.response.status>=100)&&e.response.status<=599?e.response.status:null;
   const statusCategory=status===null?'unavailable':String(status);

   const req=kind==='game-info'?null:body(reqInput,true,kind);
   const requestDiagnostic=lastBodyDiagnostic;
   if(req?.foreignGame){stats.otherGameEntries++;recordDiag(requestDiagnostic);continue;}

   const res=body(e?.response?.content,false,kind);
   const responseDiagnostic=lastBodyDiagnostic;
   if(res?.foreignGame){stats.otherGameEntries++;recordDiag(responseDiagnostic);continue;}

   stats.recognizedEntries++;
   diagnostics.httpStatuses[statusCategory]=(diagnostics.httpStatuses[statusCategory]||0)+1;
   if(status>=400)stats.httpErrorEntries++;
   recordDiag(req?requestDiagnostic:null);
   recordDiag(responseDiagnostic);

   let reqSeq,row;
   if(req){
    reqSeq=entries.length+1;
    row={sequence:reqSeq,direction:'request',kind,data:req};
    entries.push(row);
    if(kind==='bet'){
     stats.betRequests++;
     if(req.continueInstructions)stats.confirmRequests++;
    }
   }
   if(res){
    entries.push({sequence:entries.length+1,direction:'response',kind,...(reqSeq?{replyTo:reqSeq}:{}),data:res});
    if(typeof res.statusCode==='number'&&res.statusCode!==0)stats.nonZeroStatusResponses++;
    if(kind==='bet'){
     stats.betResponses++;
     if(Array.isArray(res.round?.events)&&res.round.events.length>0)stats.spinResponsesWithEvents++;
    }else if(kind==='game-info'){
     stats.gameInfoResponses++;
    }else if(kind==='authenticate'){
     stats.authenticateResponses++;
    }
    if(kind!=='game-info'&&!req)stats.responsesWithoutRequest++;
   }else if(req){
    row.responseDiagnostic={...responseDiagnostic,httpStatus:status,...(typeof e?.response?._error==='string'&&e.response._error?{transportErrorReported:true}:{})};
    if(kind==='bet')stats.requestsWithoutResponse++;
   }
  }

  const analytics=summarize(entries);

  const warnings=[];
  if(!analytics.spins.spinRounds)warnings.push('Нет ответов play/bet с событиями и сеткой 6x5 (Le Bandit). Это диагностика: большую серию пока не записывайте. Проверьте только этот JSON.');
  if(!stats.gameInfoResponses)warnings.push('Ответ meta/gameInfo не найден (возможен старт записи HAR уже после загрузки игры).');
  if(stats.otherGameEntries)warnings.push('Отброшены записи другой игры Hacksaw (не gameId=1309 / не сетка 6x5): '+stats.otherGameEntries+'.');
  if(stats.requestsWithoutResponse||stats.responsesWithoutRequest)warnings.push('Есть неполные пары запрос/ответ.');
  if(stats.unknownFieldsRemoved||stats.rejectedValues||stats.unsupportedBodies||stats.malformedBodies)warnings.push('Неизвестные или неподдержанные поля и значения не копировались в результат.');
  if(stats.preflightEntries)warnings.push('OPTIONS preflight не считаются спинами.');
  if(stats.httpErrorEntries)warnings.push('Зафиксированы HTTP-ошибки (только статус-коды в диагностике).');
  if(stats.oversizedBodies)warnings.push('Пропущены тела больше 4 МиБ.');

  const output={
   version:'le-bandit-cleaner-1',
   schemaRevision:'hacksaw-le-bandit-1309-1',
   game:'Le Bandit',
   gameId:1309,
   provider:'Hacksaw Gaming',
   source:'har',
   ordering:'har-entry-request-response-no-deduplication',
   note:'Only Le Bandit (Hacksaw Gaming, game 1309) /play/bet, /meta/gameInfo and public /play/authenticate configuration fields are retained. Round IDs are replaced with local round-N labels. No URLs, hostnames, headers, cookies, tokens, passwords, balances, player IDs, session UUIDs or raw opaque strings are exported. Empirical summary reflects this capture only.',
   stats,
   analytics,
   diagnostics,
   entries,
   warnings
  };
  return{output,serialized:JSON.stringify(output,null,2),diagnostic:analytics.spins.spinRounds===0};
 }

 function summarize(entries){
  const bySeq=new Map(entries.map(e=>[e.sequence,e]));

  // Extract bonus multipliers from authenticate responses if present
  const modeCostMult={};
  for(const [k,v] of Object.entries(FEATURE_MODES)){
   if(v.defaultMult!==null)modeCostMult[k]=v.defaultMult;
  }
  const authSummaries=[];
  for(const e of entries){
   if(e.direction==='response'&&e.kind==='authenticate'){
    authSummaries.push({
     betLevelsCents:e.data.betLevels??null,
     defaultBetLevelCents:e.data.defaultBetLevel??null,
     autoplayAlternatives:e.data.autoplayAlternatives??null,
     bonusGames:e.data.bonusGames??null,
     maxFeatureCost:e.data.maxFeatureCost??null,
     maxFeatureSpinCost:e.data.maxFeatureSpinCost??null,
     maxExposure:e.data.maxExposure??null
    });
    if(Array.isArray(e.data.bonusGames)){
     for(const bg of e.data.bonusGames){
      if(bg.bonusGameId&&bg.betCostMultiplier){
       const m=Number(bg.betCostMultiplier);
       if(Number.isFinite(m)&&m>=1)modeCostMult[bg.bonusGameId]=m;
      }
     }
    }
   }
  }

  const gameInfoSummary=entries
   .filter(e=>e.direction==='response'&&e.kind==='game-info')
   .map(g=>{
    const d=g.data?.data;
    return{
     rtp:d?.rtp??null,
     hitFrequency:d?.hitFrequency??null,
     oddsOfMaxWin:d?.oddsOfMaxWin??null,
     maximumWinMultiplier:d?.maximumWinMultiplier??null,
     baseBetLevel:d?.baseBetLevel??null,
     reelSetNames:Array.isArray(d?.reelSets)?d.reelSets.map(r=>r.name).filter(Boolean):[],
     reelLengths:Array.isArray(d?.reelSets)?Object.fromEntries(d.reelSets.filter(r=>r.name&&Array.isArray(r.reels)).map(r=>[r.name,r.reels.map(x=>x.symbols?.length??0)])):null,
     symbolCount:Array.isArray(d?.symbols)?d.symbols.length:0
    };
   });

  // Group events by roundId (or sequence if roundId absent)
  const roundOrder=[];
  const roundsById=new Map();
  let confirmOnlyCalls=0;
  for(const e of entries){
   if(e.direction!=='response'||e.kind!=='bet')continue;
   const req=e.replyTo?bySeq.get(e.replyTo)?.data:null;
   const evs=Array.isArray(e.data?.round?.events)?e.data.round.events:[];
   const rId=e.data?.round?.roundId??req?.roundId??('seq-'+e.sequence);
   if(evs.length===0&&req?.continueInstructions){
    confirmOnlyCalls++;
    const existing=roundsById.get(rId);
    if(existing&&e.data?.round?.status)existing.status=e.data.round.status;
    continue;
   }
   if(evs.length===0)continue;
   const isNewBetSpin=Array.isArray(req?.bets)&&req.bets.length>0;
   let rec=!isNewBetSpin?roundsById.get(rId):null;
   if(!rec){
    rec={
     roundRef:rId,
     reqBetAmountCents:null,
     buyBonus:null,
     paidCostCents:null,
     totalWinCents:0,
     status:e.data?.round?.status??null,
     events:[]
    };
    roundsById.set(rId,rec);
    roundOrder.push(rec);
   }
   const reqBet0=Array.isArray(req?.bets)&&req.bets[0]?req.bets[0]:null;
   if(reqBet0){
    const ba=centNum(reqBet0.betAmount);
    if(ba!==null&&rec.reqBetAmountCents===null)rec.reqBetAmountCents=ba;
    if(reqBet0.buyBonus&&!rec.buyBonus)rec.buyBonus=reqBet0.buyBonus;
   }
   if(e.data?.round?.totalBetAmount!==undefined&&rec.paidCostCents===null){
    const tb=centNum(e.data.round.totalBetAmount);
    if(tb!==null&&tb>0)rec.paidCostCents=tb;
   }
   if(e.data?.round?.status)rec.status=e.data.round.status;
   rec.events.push(...evs);
  }

  const modeStats={};
  const ensureMode=m=>{
   if(!modeStats[m])modeStats[m]={
    mode:m,
    label:FEATURE_MODES[m]?.label??m,
    rounds:0,
    winningRounds:0,
    hitRatePct:0,
    baseBetSumCents:0,
    paidBetSumCents:0,
    totalWinSumCents:0,
    empiricalRtpPaidPct:null,
    maxWinToBaseX:0,
    maxWinToPaidX:0
   };
   return modeStats[m];
  };

  const winBuckets={'0x':0,'gt0_1x':0,'1_5x':0,'5_10x':0,'10_20x':0,'20_50x':0,'50_100x':0,'100x_plus':0};
  const stakeMap=new Map();
  const baseDepthCounts={},fsDepthCounts={};
  const clusterSymbolCounts={};
  const clusterSizeBuckets={'5':0,'6':0,'7':0,'8':0,'9_10':0,'11_12':0,'13_plus':0};
  const cloverMultCounts={};
  const coinTierCounts={bronze_1_5:0,silver_10_40:0,gold_50_5000:0};
  const triggerByMode={fs_consume:0,fs_progressive:0,fs_epic:0};
  const fsSessions=[];

  let baseTotalWinCents=0,fsTotalWinCents=0,totalPaidCents=0,totalWinCents=0;
  let totalBaseReveals=0,totalBaseCollapses=0,totalFsReveals=0,totalFsCollapses=0;
  let maxWinToBaseX=0,maxWinToPaidX=0,maxWinCapHits=0;
  let activatorTriggersTotal=0,activatorBase=0,activatorFs=0;
  let goldenSquaresActivatedTotal=0,collectEvents=0,cloverEvents=0,cashWinEvents=0;
  let upgradeEvents=0,retriggerEvents=0,retriggerSpinsAwarded=0;

  const baseSymbolGridCounts={};
  for(const id of [0,1,2,3,4,5,6,7,8,9,10,12,13]){
   baseSymbolGridCounts[id]={id,name:VALID_SYMBOL_NAMES[id],col1:0,col2:0,col3:0,col4:0,col5:0,col6:0,total:0};
  }
  let baseInitialGridsForSymbols=0;

  for(const r of roundOrder){
   const evs=r.events;
   const firstEv=evs[0];
   let mode=r.buyBonus;
   if(!mode){
    if(firstEv?.etn==='fs_consume_reveal')mode='fs_consume';
    else if(firstEv?.etn==='fs_progressive_reveal')mode='fs_progressive';
    else if(firstEv?.etn==='fs_epic_reveal')mode='fs_epic';
    else mode='base';
   }

   const firstBa=centNum(firstEv?.ba);
   const mult=modeCostMult[mode]??1;
   let baseBet=r.reqBetAmountCents;
   let paidCost=r.paidCostCents;
   if(paidCost===null&&firstBa!==null&&firstBa>0){
    paidCost=baseBet!==null&&firstBa===baseBet&&mult>1?baseBet*mult:firstBa;
   }
   if(baseBet===null&&paidCost!==null){
    baseBet=mult>0?Math.round(paidCost/mult):paidCost;
   }
   if(paidCost===null&&baseBet!==null){
    paidCost=baseBet*mult;
   }
   paidCost=paidCost??0;
   baseBet=baseBet??paidCost;

   // Final accumulated win in round
   let roundWin=0;
   let stepSum=0;
   let sawAwa=false;
   for(const ev of evs){
    const w=centNum(ev.wa);if(w!==null)stepSum+=w;
    const awa=centNum(ev.awa);if(awa!==null){roundWin=awa;sawAwa=true;}
   }
   if(!sawAwa)roundWin=stepSum;

   r.totalWinCents=roundWin;
   totalPaidCents+=paidCost;
   totalWinCents+=roundWin;

   const ms=ensureMode(mode);
   ms.rounds++;
   if(roundWin>0)ms.winningRounds++;
   ms.baseBetSumCents+=baseBet;
   ms.paidBetSumCents+=paidCost;
   ms.totalWinSumCents+=roundWin;

   const baseX=baseBet>0?roundWin/baseBet:0;
   const paidX=paidCost>0?roundWin/paidCost:0;
   if(baseX>ms.maxWinToBaseX)ms.maxWinToBaseX=round2(baseX);
   if(paidX>ms.maxWinToPaidX)ms.maxWinToPaidX=round2(paidX);
   if(baseX>maxWinToBaseX)maxWinToBaseX=baseX;
   if(paidX>maxWinToPaidX)maxWinToPaidX=paidX;

   if(mode==='base'&&paidCost>0){
    if(roundWin===0)winBuckets['0x']++;
    else if(paidX<1)winBuckets.gt0_1x++;
    else if(paidX<5)winBuckets['1_5x']++;
    else if(paidX<10)winBuckets['5_10x']++;
    else if(paidX<20)winBuckets['10_20x']++;
    else if(paidX<50)winBuckets['20_50x']++;
    else if(paidX<100)winBuckets['50_100x']++;
    else winBuckets['100x_plus']++;
   }

   const sk=`${baseBet}|${mode}`;
   const sRow=stakeMap.get(sk)??{baseBetCents:baseBet,mode,rounds:0,paidBetSumCents:0,totalWinSumCents:0};
   sRow.rounds++;
   sRow.paidBetSumCents+=paidCost;
   sRow.totalWinSumCents+=roundWin;
   stakeMap.set(sk,sRow);

   // Event-level inspection
   let inFs=mode==='fs_consume'||mode==='fs_progressive'||mode==='fs_epic';
   let baseCascades=0,fsSpinCascades=0,hasFsSpin=false;
   let roundBaseWin=0,roundFsWin=0;
   let activeSession=inFs?{
    roundRef:r.roundRef,
    entryType:'feature_buy',
    initialMode:mode,
    finalMode:mode,
    baseBetCents:baseBet,
    paidCostCents:paidCost,
    freeSpinsPlayed:0,
    collapses:0,
    upgrades:0,
    retriggers:0,
    retriggeredSpins:0,
    activatorHits:0,
    goldenSquaresActivated:0,
    collectHits:0,
    cloverHits:0,
    fsWinCents:0,
    totalWinCents:roundWin,
    winBaseX:baseBet>0?round2(roundWin/baseBet):null,
    winPaidX:paidCost>0?round2(roundWin/paidCost):null,
    maxWinReached:false
   }:null;

   for(const ev of evs){
    const etn=ev.etn||'';
    const wa=centNum(ev.wa)??0;
    const isFsEvent=etn.startsWith('fs_');

    if(etn==='max_win_reached'){
     maxWinCapHits++;
     if(activeSession)activeSession.maxWinReached=true;
    }
    if(etn==='feature_enter'){
     inFs=true;
     const bm=ev.c?.bonusFeatureWon||'fs_consume';
     if(triggerByMode[bm]!==undefined)triggerByMode[bm]++;
     if(!activeSession){
      activeSession={
       roundRef:r.roundRef,
       entryType:'natural_trigger',
       initialMode:bm,
       finalMode:bm,
       baseBetCents:baseBet,
       paidCostCents:paidCost,
       freeSpinsPlayed:0,
       collapses:0,
       upgrades:0,
       retriggers:0,
       retriggeredSpins:0,
       activatorHits:0,
       goldenSquaresActivated:0,
       collectHits:0,
       cloverHits:0,
       fsWinCents:0,
       totalWinCents:roundWin,
       winBaseX:baseBet>0?round2(roundWin/baseBet):null,
       winPaidX:paidCost>0?round2(roundWin/paidCost):null,
       maxWinReached:false
      };
     }
    }else if(etn==='feature_upgrade'){
     upgradeEvents++;
     if(activeSession){
      activeSession.upgrades++;
      if(ev.c?.bonusFeatureWon)activeSession.finalMode=ev.c.bonusFeatureWon;
     }
    }else if(etn==='feature_exit'){
     inFs=false;
    }

    if(etn==='reveal'){
     totalBaseReveals++;
     baseCascades=0;
     // Symbol distribution strictly on natural base spins (mode === 'base') with full 6x5 grid
     if(mode==='base'&&ev.c?.grid){
      const cells=decodeGrid32(ev.c.grid);
      if(cells){
       baseInitialGridsForSymbols++;
       for(let row=0;row<GRID_ROWS;row++){
        for(let col=0;col<GRID_COLS;col++){
         const id=cells[row*GRID_COLS+col];
         if(baseSymbolGridCounts[id]){
          baseSymbolGridCounts[id]['col'+(col+1)]++;
          baseSymbolGridCounts[id].total++;
         }
        }
       }
      }
     }
    }else if(etn==='collapse'){
     totalBaseCollapses++;
     baseCascades++;
    }else if(/^fs_[a-z_]+_reveal$/.test(etn)){
     totalFsReveals++;
     if(hasFsSpin){
      const fk=String(fsSpinCascades);
      fsDepthCounts[fk]=(fsDepthCounts[fk]||0)+1;
     }
     hasFsSpin=true;
     fsSpinCascades=0;
     if(activeSession)activeSession.freeSpinsPlayed++;
    }else if(/^fs_[a-z_]+_collapse$/.test(etn)){
     totalFsCollapses++;
     fsSpinCascades++;
     if(activeSession)activeSession.collapses++;
    }

    if(isFsEvent||inFs){roundFsWin+=wa;if(activeSession)activeSession.fsWinCents+=wa;}
    else roundBaseWin+=wa;

    const actions=ev.c?.actions;
    if(Array.isArray(actions)){
     let prevReplaceCells=ev.c?.grid?decodeGrid32(ev.c.grid):null;
     let pendingCollectMask=null;
     let sawCashWinInEvent=false;
     for(const act of actions){
      const d=act.data||{};
      if(act.at==='gridwin'){
       const sym=String(d.symbol??'?');
       const cnt=Number(d.count);
       if(sym!=='12'&&cnt>=5){
        clusterSymbolCounts[sym]=(clusterSymbolCounts[sym]||0)+1;
        if(cnt===5)clusterSizeBuckets['5']++;
        else if(cnt===6)clusterSizeBuckets['6']++;
        else if(cnt===7)clusterSizeBuckets['7']++;
        else if(cnt===8)clusterSizeBuckets['8']++;
        else if(cnt===9||cnt===10)clusterSizeBuckets['9_10']++;
        else if(cnt===11||cnt===12)clusterSizeBuckets['11_12']++;
        else if(cnt>=13)clusterSizeBuckets['13_plus']++;
       }
      }else if(act.at==='activator'){
       activatorTriggersTotal++;
       if(isFsEvent||inFs)activatorFs++;else activatorBase++;
       if(activeSession)activeSession.activatorHits++;
       pendingCollectMask=null;
      }else if(act.at==='replace'&&d.g){
       const cells=decodeGrid32(d.g);
       if(cells){
        for(let pos=0;pos<GRID_SIZE;pos++){
         const id=cells[pos];
         const isNewlyRolled=pendingCollectMask
          ?pendingCollectMask[pos]==='1'
          :(!prevReplaceCells||prevReplaceCells[pos]!==id);
         if(isNewlyRolled){
          const val=CASH_ID_VALUES[id];
          if(val!==undefined){
           if(val<=5)coinTierCounts.bronze_1_5++;
           else if(val<=40)coinTierCounts.silver_10_40++;
           else coinTierCounts.gold_50_5000++;
          }
         }
        }
        prevReplaceCells=cells;
        pendingCollectMask=null;
       }
      }else if(act.at==='collect'){
       collectEvents++;
       if(typeof d.h==='string'&&d.h.length===GRID_SIZE)pendingCollectMask=d.h;
       if(activeSession)activeSession.collectHits++;
      }else if(act.at==='mult'){
       cloverEvents++;
       const mKey=String(d.m??'?')+'x';
       cloverMultCounts[mKey]=(cloverMultCounts[mKey]||0)+1;
       if(activeSession)activeSession.cloverHits++;
      }else if(act.at==='cashWin'){
       cashWinEvents++;
       sawCashWinInEvent=true;
       if(typeof d.h==='string'){
        const cnt=[...d.h].filter(c=>c==='1').length;
        goldenSquaresActivatedTotal+=cnt;
        if(activeSession)activeSession.goldenSquaresActivated+=cnt;
       }
      }else if(act.at==='retrigger'){
       retriggerEvents++;
       const sp=intRange(d.s,1,1000)??0;
       retriggerSpinsAwarded+=sp;
       if(activeSession){activeSession.retriggers++;activeSession.retriggeredSpins+=sp;}
      }else if(act.at==='bonusFeatureUpgrade'){
       upgradeEvents++;
       if(activeSession)activeSession.upgrades++;
      }
     }
     if(!sawCashWinInEvent){
      const ap=actions.find(a=>a.at==='activePositions'&&typeof a.data?.mask==='string');
      if(ap&&ev.etn!=='feature_enter'){
       const cnt=[...ap.data.mask].filter(c=>c==='1').length;
       goldenSquaresActivatedTotal+=cnt;
       if(activeSession)activeSession.goldenSquaresActivated+=cnt;
      }
     }
    }
   }

   if(hasFsSpin){
    const fk=String(fsSpinCascades);
    fsDepthCounts[fk]=(fsDepthCounts[fk]||0)+1;
   }
   const bk=String(baseCascades);
   baseDepthCounts[bk]=(baseDepthCounts[bk]||0)+1;
   baseTotalWinCents+=roundBaseWin;
   fsTotalWinCents+=roundFsWin;
   if(activeSession)fsSessions.push(activeSession);
  }

  for(const m of Object.values(modeStats)){
   m.hitRatePct=m.rounds>0?round2((m.winningRounds/m.rounds)*100):0;
   m.empiricalRtpPaidPct=m.paidBetSumCents>0?round2((m.totalWinSumCents/m.paidBetSumCents)*100):null;
  }

  const baseOnly=modeStats.base??null;
  const totalBaseCells=baseInitialGridsForSymbols*GRID_SIZE;
  const perSymbol=Object.values(baseSymbolGridCounts).map(s=>({
   ...s,
   sharePct:totalBaseCells>0?round2((s.total/totalBaseCells)*100):0
  }));

  return{
   spins:{
    spinRounds:roundOrder.length,
    confirmOnlyCalls,
    baseModeRounds:baseOnly?.rounds??0,
    baseHitRatePct:baseOnly?.hitRatePct??0,
    baseEmpiricalRtpPct:baseOnly?.empiricalRtpPaidPct??null,
    overallPaidCents:totalPaidCents,
    overallWinCents:totalWinCents,
    overallEmpiricalRtpPct:totalPaidCents>0?round2((totalWinCents/totalPaidCents)*100):null,
    baseEventsWinCents:baseTotalWinCents,
    fsEventsWinCents:fsTotalWinCents,
    maxWinToBaseX:round2(maxWinToBaseX),
    maxWinToPaidX:round2(maxWinToPaidX),
    maxWinCapHits,
    byMode:modeStats,
    baseWinBuckets:winBuckets
   },
   clustersAndCascades:{
    baseReveals:totalBaseReveals,
    baseCollapses:totalBaseCollapses,
    fsReveals:totalFsReveals,
    fsCollapses:totalFsCollapses,
    baseDepthCounts,
    fsDepthCounts,
    clusterSymbolCounts,
    clusterSizeBuckets
   },
   rainbowAndCoins:{
    activatorTriggersTotal,
    activatorBase,
    activatorFs,
    goldenSquaresActivatedTotal,
    collectEvents,
    cloverEvents,
    cloverMultCounts,
    cashWinEvents,
    coinTierCounts
   },
   freeSpinsAndBonuses:{
    naturalTriggersByMode:triggerByMode,
    totalNaturalTriggers:triggerByMode.fs_consume+triggerByMode.fs_progressive+triggerByMode.fs_epic,
    upgradeEvents,
    retriggerEvents,
    retriggerSpinsAwarded,
    sessions:fsSessions.slice(0,200)
   },
   symbols:{
    baseInitialGrids:baseInitialGridsForSymbols,
    totalActiveCells:totalBaseCells,
    perSymbol
   },
   stakes:[...stakeMap.values()].map(s=>({
    ...s,
    empiricalRtpPct:s.paidBetSumCents>0?round2((s.totalWinSumCents/s.paidBetSumCents)*100):null
   })),
   gameInfo:gameInfoSummary,
   authConfig:authSummaries
  };
 }

 return Object.freeze({MAX_BYTES,GRID_COLS,GRID_ROWS,GRID_SIZE,VALID_SYMBOL_NAMES,decodeGrid32,extract});
})();
