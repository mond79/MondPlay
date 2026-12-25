# -*- mode: python ; coding: utf-8 -*-
# Mond Play — 크로스플랫폼 PyInstaller 빌드 스펙 (Windows exe / macOS .app)

import os
import sys

block_cipher = None

# 프로젝트 루트 경로
PROJECT_ROOT = os.path.abspath(os.path.dirname(SPEC))
sys.path.insert(0, PROJECT_ROOT)
from version import APP_VERSION

platform_hidden = []
if sys.platform == 'win32':
    platform_hidden = ['pystray._win32']
elif sys.platform == 'darwin':
    platform_hidden = ['pystray._darwin']
else:
    platform_hidden = ['pystray._xorg', 'pystray._appindicator']

a = Analysis(
    ['launcher.py'],
    pathex=[PROJECT_ROOT],
    binaries=[],
    datas=[
        # (원본 경로, exe 내 배치 경로)
        (os.path.join(PROJECT_ROOT, 'templates'), 'templates'),
        (os.path.join(PROJECT_ROOT, 'static'),    'static'),
        (os.path.join(PROJECT_ROOT, 'app.py'),       '.'),
        (os.path.join(PROJECT_ROOT, 'database.py'),  '.'),
        (os.path.join(PROJECT_ROOT, 'music_scanner.py'), '.'),
        (os.path.join(PROJECT_ROOT, 'tag_writer.py'),    '.'),
        (os.path.join(PROJECT_ROOT, 'version.py'),       '.'),
        (os.path.join(PROJECT_ROOT, 'updater.py'),       '.'),
    ],
    hiddenimports=[
        'flask',
        'mutagen',
        'mutagen.mp3',
        'mutagen.flac',
        'mutagen.mp4',
        'mutagen.oggvorbis',
        'mutagen.wave',
        'mutagen.id3',
        'colorthief',
        'PIL',
        'PIL.Image',
        'PIL.ImageDraw',
        'PIL.ImageFilter',
        'qrcode',
        'qrcode.image.pil',
        'pystray',
        'jinja2',
        'jinja2.ext',
        'werkzeug',
        'werkzeug.serving',
        'sqlite3',
    ] + platform_hidden,
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[],
    win_no_prefer_redirects=False,
    win_private_assemblies=False,
    cipher=block_cipher,
    noarchive=False,
)

pyz = PYZ(a.pure, a.zipped_data, cipher=block_cipher)

win_icon = os.path.join(PROJECT_ROOT, 'static', 'img', 'mondplay.ico')
mac_icon = os.path.join(PROJECT_ROOT, 'static', 'img', 'mondplay.icns')
exe_icon = win_icon if sys.platform == 'win32' else (mac_icon if os.path.exists(mac_icon) else None)

exe = EXE(
    pyz,
    a.scripts,
    [],
    exclude_binaries=True,
    name='MondPlay',
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=(sys.platform == 'win32'),
    console=False,           # 콘솔 창 숨김 (시스템 트레이 백그라운드 서버)
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
    icon=exe_icon,
)

coll = COLLECT(
    exe,
    a.binaries,
    a.zipfiles,
    a.datas,
    strip=False,
    upx=(sys.platform == 'win32'),
    upx_exclude=[],
    name='MondPlay',
)

if sys.platform == 'darwin':
    app = BUNDLE(
        coll,
        name='MondPlay.app',
        icon=mac_icon if os.path.exists(mac_icon) else None,
        bundle_identifier='com.mond79.mondplay',
        info_plist={
            'CFBundleName': 'Mond Play',
            'CFBundleDisplayName': 'Mond Play',
            'CFBundleShortVersionString': APP_VERSION,
            'LSUIElement': True,
            'NSHighResolutionCapable': True,
        },
    )
