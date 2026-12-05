#!/usr/bin/env python3
"""Standalone local HAR cleaner. Package only reviewed HTML/docs, never captures."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
folder = Path(__file__).resolve().parent
root = folder.parents[1]
html = (folder / 'index.html').read_text()
core = (folder / 'core.js').read_text()
assert '</script' not in core.lower()
start = html.index('>', html.index('<script id="sanitizer-core"')) + 1
end = html.index('</script>', start)
html = html[:start] + '\n' + core + '\n' + html[end:]
(folder / 'index.html').write_text(html)
contents = {'index.html': html.encode(), 'README.txt': (folder / 'README.md').read_bytes()}
output = root / 'downloads/shining-crown-amusnet-har-cleaner-v4-1.zip'
output.parent.mkdir(exist_ok=True)
with ZipFile(output, 'w', compression=ZIP_DEFLATED) as archive:
    for name, data in contents.items():
        info = ZipInfo('shining-crown-amusnet-har-cleaner-v4-1/' + name, date_time=(2026, 11, 29, 0, 0, 0))
        info.compress_type = ZIP_DEFLATED
        info.external_attr = 0o100644 << 16
        archive.writestr(info, data)
with ZipFile(output) as archive:
    assert archive.testzip() is None
    assert len(archive.namelist()) == 2
    for name, data in contents.items():
        assert archive.read('shining-crown-amusnet-har-cleaner-v4-1/' + name) == data
print(output.relative_to(root))
