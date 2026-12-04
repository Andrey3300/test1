#!/usr/bin/env python3
"""Embed audited core and package a standalone offline cleaner, never recordings."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

folder = Path(__file__).resolve().parent
root = folder.parents[1]
html = (folder / 'index.html').read_text()
start = html.index('<script id="sanitizer-core">') + len('<script id="sanitizer-core">')
end = html.index('</script>', start)
html = html[:start] + '\n' + (folder / 'core.js').read_text() + '\n' + html[end:]
(folder / 'index.html').write_text(html)
output = root / 'downloads/book-of-dead-har-cleaner-v3.zip'
output.parent.mkdir(exist_ok=True)
contents = {
    'book-of-dead-har-cleaner/index.html': html.encode(),
    'book-of-dead-har-cleaner/README.txt': (folder / 'README.md').read_bytes(),
}
with ZipFile(output, 'w', compression=ZIP_DEFLATED) as archive:
    for name, data in contents.items():
        info = ZipInfo(name, date_time=(2026, 11, 29, 0, 0, 0))
        info.compress_type = ZIP_DEFLATED
        info.external_attr = 0o100644 << 16
        archive.writestr(info, data)
with ZipFile(output) as archive:
    assert archive.testzip() is None
    assert set(archive.namelist()) == set(contents)
    for name, data in contents.items():
        assert archive.read(name) == data
print(output.relative_to(root))
