#!/usr/bin/env python3
"""Static, dependency-free string-table inspection; never executes client JS.
Only literal strings / literal concatenations are decoded. Native assets unchanged.
"""
import ast
import hashlib
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
SOURCE = 'games/01-fortune-tiger/126/assets/main/index.f551f.js'
STRING = r'''(?:"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')'''


def decode_strings(source):
    table_match = re.search(r'function (\w+)\(\)\{var \w+=(\[.*?\]);\w+=function\(\)\{return \w+;\};return \w+\(\);\}', source)
    if not table_match:
        raise ValueError('Unsupported string table')
    table = ast.literal_eval(table_match[2])
    if not isinstance(table, list) or not all(isinstance(s, str) for s in table):
        raise ValueError('Not a literal string table')
    lookup = re.search(r'function (\w+)\(\w+,\w+\)\{var \w+=\w+\(\);\w+=function\(\w+,\w+\)\{\w+=\w+-(0x[\da-f]+);', source)
    if not lookup:
        raise ValueError('Unsupported lookup')
    offset = int(lookup[2], 16)
    aliases = {lookup[1]}
    assignments = re.findall(r'\b([\w$]+)\s*=\s*([\w$]+)\s*[,;]', source)
    while True:
        previous = len(aliases)
        aliases.update(left for left, right in assignments if right in aliases)
        if len(aliases) == previous:
            break
    def replace(match):
        name, index = match.groups()
        index = int(index, 16) - offset
        return json.dumps(table[index]) if name in aliases and 0 <= index < len(table) else match[0]
    decoded = re.sub(r'\b([\w$]+)\((0x[\da-f]+)\)', replace, source)
    concat = re.compile('(' + STRING + r')\s*\+\s*(' + STRING + ')')
    while True:
        merged = concat.sub(lambda m: json.dumps(ast.literal_eval(m[1]) + ast.literal_eval(m[2])), decoded)
        if merged == decoded:
            break
        decoded = merged
    return decoded


def extract_schema():
    raw = (ROOT / SOURCE).read_bytes()
    source = decode_strings(raw.decode())
    rows = []
    for module in ['GSlotTransactionModel', 'SlotTransactionModel']:
        start = source.index("'" + module + "':[function")
        end = source.index('cc["_RF"]["pop"]()', start)
        fragment = source[start:end]
        pattern = r'__decorate\(\[\w+\["api"\]\((.*?)\)\],\w+\["prototype"\],(' + STRING + r'),void (?:0x0|0)\)'
        for match in re.finditer(pattern, fragment):
            args = [s.strip() for s in match[1].split(',')]
            if not re.fullmatch(STRING, args[0]) or not re.fullmatch(STRING, args[2]):
                raise ValueError('Non-literal API declaration')
            rows.append(dict(module=module, name=ast.literal_eval(args[0]), tag=int(args[1], 0),
                             type=ast.literal_eval(args[2]), property=ast.literal_eval(match[2]),
                             declaration=match[0]))
    targets = {row['tag']: row for row in rows if row['tag'] in [56, 104, 106, 108]}
    assert {n: (r['name'], r['type']) for n, r in targets.items()} == {
        56: ('fstc', 'int32'), 104: ('ist', 'bool'), 106: ('fws', 'int32'), 108: ('irs', 'bool')}
    assert len(rows) == 20, len(rows)
    return dict(source=SOURCE, sha256=hashlib.sha256(raw).hexdigest(),
                method='Static literal table substitution only; no client execution. Declarations are schema evidence, not server RNG.',
                fields=rows)

if __name__ == '__main__':
    output = ROOT / 'reports/fortune-tiger-schema/schema.json'
    output.write_text(json.dumps(extract_schema(), ensure_ascii=False, indent=2) + '\n')
    print(output.relative_to(ROOT))
