#!/usr/bin/env python3
"""Build the requested standalone download, with no captures or external assets."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

root = Path(__file__).resolve().parents[2]
output = root / 'downloads/book-of-the-fallen-har-cleaner.zip'
output.parent.mkdir(exist_ok=True)
contents = {
    'book-of-the-fallen-har-cleaner/index.html': (root / 'tools/har-sanitizer/index.html').read_bytes(),
    'book-of-the-fallen-har-cleaner/README.txt': (root / 'tools/har-sanitizer/README.md').read_bytes(),
}
with ZipFile(output, 'w', compression=ZIP_DEFLATED) as archive:
    for name, data in contents.items():
        info = ZipInfo(name, date_time=(2026, 11, 29, 0, 0, 0))
        info.compress_type = ZIP_DEFLATED
        info.external_attr = 0o100644 << 16
        archive.writestr(info, data)
with ZipFile(output) as archive:
    assert archive.testzip() is None
    for name, data in contents.items():
        assert archive.read(name) == data
print(output.relative_to(root))
