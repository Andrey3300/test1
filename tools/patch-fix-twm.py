# Добавляет缺失 хелперы twM/clsFor/pickScene (и numeric для 03/04) в tumble-мосты.
# Без них любой выигрышный спин/покупка бросали ReferenceError -> клиент висел.
import io

BASE = r'E:\PlayDemo_Project\games'

NUM = "const numeric=v=>Number(String(v==null?'':v).replace(/[^0-9.\\-]/g,''))||0;\n"

def helpers(scen, with_numeric):
    return (
        ('    ' + NUM if with_numeric else '') +
        "    const twM=n=>Array.isArray(data[n])&&data[n].length>1?numeric((data[n].at(-2).reply||data[n].at(-2)).tw):0;\n"
        "    const pickScene=(list,test)=>{const ok=list.filter(x=>!test||test(x[1]));let r=Math.random(),s=0;for(const x of ok){s+=x[0];if(r<s)return x[1]}return ok.length?ok[ok.length-1][1]:'loss'};\n"
        "    const clsFor=m=>{let best='loss',bd=Infinity;for(const n of " + scen + "){const t=twM(n);if(!(t>0))continue;const d=Math.abs(Math.log(m/(t/bet)));if(d<bd){bd=d;best=n}}return best};\n"
    )

JOBS = [
    (BASE + r'\03-gates-olympus-1000\offline\gates-bridge.js',
     "    const bet=round(coin*(purchase?2000:bl===1?25:20));\n",
     helpers("['single','double']", True)),
    (BASE + r'\04-gates-olympus\offline\gates-bridge.js',
     "    const bet=round(coin*(purchase?2000:bl===1?25:20));\n",
     helpers("['single','double','single2','double2']", True)),
    (BASE + r'\05-sugar-rush-1000\offline\sugar-bridge.js',
     "    const bet=round(coin*(purchase?(purchaseType==='0'?2000:10000):20));\n",
     helpers("['single','double','single2','double2']", False)),
    (BASE + r'\08-gates-super-scatter\offline\super-bridge.js',
     "    const bet=round(coin*(purchase?(purchaseType==='0'?2000:10000):(bl===1?30:20)));\n",
     helpers("['natural','single','double','single2','orb']", False)),
    (BASE + r'\09-sweet-bonanza-1000\offline\sweet-bridge.js',
     "    const bet=round(coin*(purchase?(purchaseType==='0'?2000:10000):(bl===1?25:20)));\n",
     helpers("['natural','single','double','single2','triple']", False)),
]

for path, anchor, ins in JOBS:
    with io.open(path, 'r', encoding='utf-8') as f:
        src = f.read()
    if 'const twM=' in src:
        print('skip (already patched):', path)
        continue
    if src.count(anchor) != 1:
        print('ANCHOR FAIL', src.count(anchor), path)
        continue
    src = src.replace(anchor, anchor + ins)
    with io.open(path, 'w', encoding='utf-8', newline='') as f:
        f.write(src)
    print('patched:', path)
print('done')
