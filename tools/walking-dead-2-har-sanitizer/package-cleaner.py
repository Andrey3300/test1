#!/usr/bin/env python3
"""Standalone offline cleaner/recorder. Never package any recordings."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
folder = Path(__file__).resolve().parent
root = folder.parents[1]
core = (folder / 'core.js').read_text()
recorder = (folder / 'recorder-template.js').read_text().replace('/* EMBED_CORE */', core)
(folder / 'recorder.js').write_text(recorder)
html = (folder / 'index.html').read_text()
for marker, text in [('sanitizer-core', core), ('recorder-source', recorder)]:
    start = html.index('>', html.index('<script id="' + marker + '"')) + 1
    end = html.index('</script>', start)
    assert '</script' not in text.lower()
    html = html[:start] + '\n' + text + '\n' + html[end:]
(folder / 'index.html').write_text(html)
output = root / 'downloads/walking-dead-2-har-cleaner-v2.zip'
contents = {'index.html': html.encode(), 'recorder.js': recorder.encode(), 'README.txt': (folder / 'README.md').read_bytes()}
with ZipFile(output, 'w', compression=ZIP_DEFLATED) as archive:
    for name, data in contents.items():
        info = ZipInfo('walking-dead-2-har-cleaner/' + name, date_time=(2026, 11, 29, 0, 0, 0))
        info.compress_type = ZIP_DEFLATED
        info.external_attr = 0o100644 << 16
        archive.writestr(info, data)
with ZipFile(output) as archive:
    assert archive.testzip() is None
    assert len(archive.namelist()) == 3
print(output.relative_to(root))
