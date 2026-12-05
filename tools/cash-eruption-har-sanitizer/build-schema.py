"""Static scalar vocabulary from the reviewed local IGT fixtures, not user HARs."""
import json,re
from pathlib import Path
folder=Path(__file__).resolve().parent
fixture=json.loads((folder.parents[1]/'games/21-cash-eruption/offline/mock-data.json').read_text())
private=re.compile(r'token|session|balance|player|user|auth|cookie|secret|password|email|url|host|origin|address|time|extra|softwareid|currency',re.I)
rules={}
def walk(v):
 if isinstance(v,dict):
  for k,x in v.items():
   if private.search(k) or k=='TransactionId':continue
   r=rules.setdefault(k,{'container':False,'number':False,'boolean':False,'null':False,'strings':set()})
   if x is None:r['null']=True
   elif isinstance(x,(dict,list)):r['container']=True;walk(x)
   elif isinstance(x,bool):r['boolean']=True
   elif isinstance(x,(int,float)):r['number']=True
   elif isinstance(x,str):
    if re.fullmatch(r'-?\d{1,12}(?:\.\d{1,8})?',x):r['number']=True
    else:r['strings'].add(x)
 elif isinstance(v,list):
  for x in v:walk(x)
for key in ['init','paytable','losses','wins','cash','free']:walk(fixture[key])
for key in ['GameLogicRequest','GameLogicResponse','ActionInput','PatternSliderInput','PickerInput','WagerInput']:rules.setdefault(key,{'container':True,'number':False,'boolean':False,'null':False,'strings':set()})
# Reviewed bounded game vocabulary, not just the subset observed in fixtures.
# 5 columns x 3 rows, max 15 occupied cells; native named triggers combine
# occupancy, up to 3 missed respins and the declared BetPerPattern choices.
bets=[int(p['@name'].removeprefix('JackpotBet')) for p in fixture['paytable']['RGSResponse']['PaytableResponse']['PrizeInfo'] if p['@name'].startswith('JackpotBet')]
coords={f'L0C{c}R{r}' for c in range(5) for r in range(3)}
rules['@cellName']['strings'].update(coords)
rules['@name']['strings'].update(coords)
# Paytable declares symbols not necessarily seen in the retained gameplay fixtures.
symbols=sorted(rules['@symbolID']['strings'] | rules['@id']['strings'])
rules['#text']['strings'].update(symbols)
for count in range(1,16):
 rules['@name']['strings'].add(f'{count} Cells')
 for symbol in symbols+['MINI','MINOR','MAJOR']:
  for key in ['@name','@payName']:rules[key]['strings'].add(f'{count} {symbol}')
 for jackpot in ['MINI','MINOR','MAJOR']:
  for bet in bets:
   for key in ['@name','@payName']:rules[key]['strings'].add(f'{count} {jackpot} BET {bet}')
 for missed in range(1,4):
  for bet in bets:rules['@name']['strings'].add(f'{count}Spin{missed}Bet{bet}')
for r in rules.values():r['strings']=sorted(r['strings'])
p=folder/'core.js';s=p.read_text();a=s.index('/* SCHEMA_BEGIN */');b=s.index('/* SCHEMA_END */')+len('/* SCHEMA_END */');s=s[:a]+'/* SCHEMA_BEGIN */\n const RULES='+json.dumps(rules,ensure_ascii=False,separators=(',',':'))+';\n /* SCHEMA_END */'+s[b:];p.write_text(s)
print(len(rules),'reviewed field rules')
