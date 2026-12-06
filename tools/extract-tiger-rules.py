#!/usr/bin/env python3
"""Extract a narrow, literal native payout table; no JavaScript execution."""
import importlib.util
import hashlib
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('tiger_schema', ROOT / 'tools/extract-tiger-schema.py')
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


def extract_rules():
    raw = (ROOT / module.SOURCE).read_bytes()
    source = module.decode_strings(raw.decode())
    start = source.index("'GConstants':[function")
    end = source.index('cc["_RF"]["pop"]()', start)
    constants = source[start:end]
    # Resolve only explicit name['literal']=number/name assignments. Never eval JS.
    graph = {}
    for m in re.finditer(r'''(\w+)\['([0-9]+)'\]=(0x[0-9a-f]+|[0-9]+|[A-Za-z_$][\w$]*);''', constants):
        value = m[3]
        graph.setdefault(m[1], {})[m[2]] = int(value, 0) if re.fullmatch(r'0x[0-9a-f]+|[0-9]+', value) else value
    root = re.search(r'\w+\["PAY_OUT_DATA"\]=(\w+),', constants)[1]
    pays = {symbol: graph[node]['3'] for symbol, node in graph[root].items()}
    assert pays == {'0':250, '2':100, '3':25, '4':10, '5':8, '6':5, '7':3}
    # Pin the actual client display branch as evidence alongside independent outcomes.
    condition = 'g2["winPositions"][g7]>=0x1&&g2["winPositions"][g7]<=0x3&&g6++'
    threshold = 'g2&&g2["winPositions"]&&g6>=0x3?'
    preview = 'z["playSmallWin"](w/0xa,g8)'
    ui_start = source.index("'BaseUIHelper':[function")
    ui_end = source.index('cc["_RF"]["pop"]()', ui_start)
    ui = source[ui_start:ui_end]
    assert all(fragment in ui for fragment in [condition, threshold, preview])
    return dict(version='tiger-payout-rules-2' , source=module.SOURCE,
                sourceSha256=hashlib.sha256(raw).hexdigest(), nativeModule='GConstants.PAY_OUT_DATA',
                linePayoutMultipliers=pays,
                lines={'1':[1,4,7], '2':[0,3,6], '3':[2,5,8], '4':[0,4,8], '5':[2,4,6]},
                lineProvenance='Five line IDs and positions verified against sanitized replies, not extracted reel strips.',
                wild=0, normalState=1, respinState=4, screenMultiplier=10, multiplierLineIds=[1,2,3],
                multiplierEvidence=dict(module='BaseUIHelper.playBigWin',
                                        countCondition=condition, countThreshold=threshold, previewDivision=preview,
                                        validation='Three winning horizontal lines; validated with uniform and mixed-symbol/wild captured outcomes.'),
                scope='Deterministic rules only; no symbol probabilities, reel strips, RNG or deployed wallet integration.')

if __name__ == '__main__':
    path = ROOT / 'lib/tiger-rules21.json'
    path.write_text(json.dumps(extract_rules(), ensure_ascii=False, indent=2) + '\n')
    print(path.relative_to(ROOT))
