from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

def build_extension():
    root = Path(__file__).resolve().parent
    target = root / 'Shiye-Gemini.zip'
    with ZipFile(target, 'w', compression=ZIP_DEFLATED) as bundle:
        for name in ('manifest.json','open.js','export.html','export.js','collect.js','style.css'):
            bundle.write(root/'gemini-extension'/name, 'Shiye-Gemini/'+name)
        for name in ('providers/gemini.js','lib/common.js'):
            bundle.write(root/'extension'/name, 'Shiye-Gemini/'+name)
        for path in sorted((root/'gemini-extension'/'_locales').rglob('messages.json')):
            bundle.write(path, 'Shiye-Gemini/'+path.relative_to(root/'gemini-extension').as_posix())
        bundle.write(root/'src/ui/icon.svg','Shiye-Gemini/icon.svg')
        bundle.write(root/'LICENSE','Shiye-Gemini/LICENSE')
    return target

if __name__ == '__main__':
    print(build_extension().name)
