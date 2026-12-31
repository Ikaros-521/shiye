"""Build the self-contained Windows x64 distribution with Python 3."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from hashlib import sha256
from tempfile import TemporaryDirectory
from urllib.request import urlretrieve
import sys
from build_extension import build_extension

root = Path(__file__).resolve().parent
node = 'node-v24.24.0-win-x64'
checksum = '97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc'
out = root / '拾页-Windows-x64.zip'
with TemporaryDirectory() as temp:
    runtime = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(temp) / (node + '.zip')
    if not runtime.exists():
        urlretrieve('https://nodejs.org/dist/v24.24.0/' + node + '.zip', runtime)
    if sha256(runtime.read_bytes()).hexdigest() != checksum:
        raise ValueError('Node.js checksum mismatch')
    src = root / 'src'
    with ZipFile(runtime) as binary, ZipFile(out,'w',compression=ZIP_DEFLATED) as bundle:
        bundle.write(build_extension(),'Shiye/app/ui/Shiye-Gemini.zip')
        for name in ('node.exe', 'LICENSE'):
            bundle.writestr('Shiye/app/' + name, binary.read(node + '/' + name))
        bundle.writestr('Shiye/启动拾页.cmd', (src/'start.cmd').read_text(encoding='utf-8').replace('\n','\r\n').encode())
        for path in sorted(src.rglob('*')):
            rel = path.relative_to(src)
            if path.is_file() and not path.name.startswith('.') and (rel.parts[0] in ('ui','vendor') or path.suffix=='.mjs'):
                bundle.write(path,'Shiye/app/'+rel.as_posix())
print(out.name)
