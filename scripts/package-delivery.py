"""Build private source and Xcode archives. No account files, signing keys or caches."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import plistlib
import re
import subprocess
import tempfile
from xml.etree import ElementTree
from zipfile import ZipFile, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'delivery'
os.chdir(ROOT)
OUT.mkdir(exist_ok=True)
top = {
    '.env.example', '.gitignore', '.nvmrc', '.prettierrc', 'package-lock.json',
    'package.json', 'PLAN.md', 'README.md', 'DRESSCODE.html', 'index.html',
    'capacitor.config.ts', 'eslint.config.js', 'playwright.config.ts',
    'start-dresscode.sh', 'tsconfig.json', 'vite.config.ts',
}
roots = {'android', 'ios', 'docs', 'public', 'scripts', 'server', 'src', 'tests'}


def sources():
    """Read the project allowlist, including new files prior to the first commit."""
    if Path('.git').exists():
        paths = subprocess.check_output(['git', 'ls-files', '-c', '-o', '--exclude-standard', '-z'])
        names = (Path(os.fsdecode(p)) for p in paths.split(b'\0') if p)
    else:
        excluded = {'build', 'node_modules', '.gradle', 'DerivedData', 'xcuserdata', 'Pods', '.local',
                    'capacitor-cordova-ios-plugins', 'capacitor-cordova-android-plugins', '__pycache__'}
        def include(p):
            return (not excluded.intersection(p.parts)
                    and not p.as_posix().startswith(('android/app/src/main/assets/', 'ios/App/App/public/'))
                    and p.name not in {'capacitor.config.json', 'config.xml', 'local.properties'})
        names = (p for folder in roots | top for p in (Path(folder).rglob('*') if folder in roots
                 else [Path(folder)]) if include(p))
    return {p: p for p in names if (p.as_posix() in top or p.parts[0] in roots) and p.is_file()}


def validate(p):
    if p.is_symlink() or not p.resolve().is_relative_to(ROOT):
        raise ValueError('The archive contains an external link')
    if p.name.startswith('.env') and p.name != '.env.example':
        raise ValueError('Environment files cannot be included in the archive')
    if p.suffix.lower() in {'.pem', '.p12', '.pfx', '.der', '.key', '.jks', '.keystore',
                           '.mobileprovision', '.sqlite', '.sqlite3', '.db', '.jsonl', '.log', '.pyc'}:
        raise ValueError('The archive contains a private or temporary file')
    if p.name in {'local.properties', 'key.properties', 'google-services.json', '.DS_Store'}:
        raise ValueError('Local settings cannot be included in the archive')


def ios_files():
    files = {p: p for p in sources() if p.parts[0] == 'ios'}
    app = Path('ios/App/App')
    public = app/'public'
    config = app/'capacitor.config.json'
    assert len(json.loads(config.read_text())['packageClassList']) == 7
    for item in [config, app/'config.xml', *public.rglob('*')]:
        if item.is_file():
            files[item] = item
    plist = plistlib.loads((app/'Info.plist').read_bytes())
    assert all(plist.get(k) for k in ('NSLocationWhenInUseUsageDescription','NSCameraUsageDescription', 'NSPhotoLibraryUsageDescription',
                                     'NSPhotoLibraryAddUsageDescription'))
    assert not plistlib.loads((app/'PrivacyInfo.xcprivacy').read_bytes())['NSPrivacyTracking']
    for x in [app/'config.xml', *app.glob('*.lproj/*.storyboard')]:
        ElementTree.parse(x)
    for asset in (app/'Assets.xcassets').rglob('Contents.json'):
        for entry in json.loads(asset.read_text()).get('images', []):
            if 'filename' in entry:
                assert (asset.parent / entry['filename']).is_file()
    project = Path('ios/App/App.xcodeproj/project.pbxproj').read_text()
    for name in ['PrivacyInfo.xcprivacy', 'public', 'capacitor.config.json', 'Assets.xcassets', 'config.xml']:
        assert name + ' in Resources' in project, name
    manifest = Path('ios/App/CapApp-SPM/Package.swift')
    packages = re.findall(r'path: "(\.\./\.\./\.\./node_modules/@capacitor/[^"]+)"', manifest.read_text())
    assert len(packages) == 7
    for relative in packages:
        folder = (manifest.parent/relative).resolve().relative_to(ROOT)
        package = folder/'Package.swift'
        for target in re.findall(r'path: "(ios/[^"]+)"', package.read_text()):
            assert any(p.suffix in {'.swift', '.m', '.mm'} for p in (folder/target).rglob('*')), folder/target
        for p in [package, folder/'LICENSE', folder/'package.json', *(folder/'ios').rglob('*')]:
            if p.is_file() and '.build' not in p.parts and 'xcuserdata' not in p.parts:
                files[p] = p
    for file in ['clip-vision.onnx', 'u2netp.onnx', 'labels.json']:
        item = Path('models') / file
        with (public/item).open('rb') as bundled, (Path('public')/item).open('rb') as original:
            assert hashlib.file_digest(bundled, 'sha256').digest() == hashlib.file_digest(original, 'sha256').digest()
    html = (public/'index.html').read_text()
    for path in re.findall(r'(?:src|href)="/(assets/[^"]+)"', html):
        assert (public/path).is_file()
    assert len(list((public/'wardrobe').glob('*.webp'))) == 32
    assert any((public/'assets').glob('*.wasm'))
    files[Path('README.md')] = Path('docs/IOS.md')
    files[Path('LAUNCH.md')] = Path('docs/LAUNCH.md')
    return files


def write_archive(name, folder, files):
    target = OUT / ('DRESSCODE-' + name + '.zip')
    with tempfile.TemporaryDirectory(dir=OUT) as scratch:
        staging = Path(scratch)/'bundle.zip'
        with ZipFile(staging, 'w', ZIP_DEFLATED, compresslevel=6) as archive:
            for dest, source in sorted(files.items()):
                validate(source)
                archive.write(source, folder/dest)
        with ZipFile(staging) as archive:
            assert archive.testzip() is None
            assert len(archive.namelist()) == len(files)
        staging.replace(target)
    print(target.name, len(files), 'files,', target.stat().st_size, 'bytes')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('target', choices=['ios', 'source'])
    if parser.parse_args().target == 'ios':
        write_archive('iOS-Xcode', Path('DRESSCODE-iOS'), ios_files())
    else:
        files = sources()
        # The offline source archive includes the model downloaded during build.
        model = Path('public/models/clip-vision.onnx')
        files[model] = model
        for required in ['README.md', 'package-lock.json', 'android/gradlew',
                         'ios/App/App.xcodeproj/project.pbxproj', 'public/models/clip-vision.onnx',
                         'public/models/u2netp.onnx', 'docs/OPERATION.md', 'src/App.tsx']:
            assert Path(required) in files, required
        write_archive('source', Path('DRESSCODE'), files)

