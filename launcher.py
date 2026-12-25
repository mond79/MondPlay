"""
Mond Play — 크로스플랫폼 실행 런처 (Windows / macOS / Linux)
패키징(PyInstaller) 경로 처리, 시스템 트레이 아이콘, 브라우저 자동 실행 및 깔끔한 종료를 담당합니다.
"""

import sys
import os
import locale
import threading
import webbrowser
import time
import socket
import subprocess

from version import APP_VERSION


_TRAY_STRINGS = {
    'ko': {
        'open': 'Mond Play 열기 (:{port})',
        'copy_mobile': '모바일 주소 복사 ({url})',
        'auto_shutdown': '창 모두 닫으면 자동 종료 (10초 후)',
        'version': '버전 v{ver}',
        'quit': 'Mond Play 종료',
    },
    'en': {
        'open': 'Open Mond Play (:{port})',
        'copy_mobile': 'Copy Mobile URL ({url})',
        'auto_shutdown': 'Auto-quit when all windows close (10s)',
        'version': 'Version v{ver}',
        'quit': 'Quit Mond Play',
    },
    'ja': {
        'open': 'Mond Play を開く (:{port})',
        'copy_mobile': 'モバイルURLをコピー ({url})',
        'auto_shutdown': '全ウィンドウ終了時に自動終了 (10秒後)',
        'version': 'バージョン v{ver}',
        'quit': 'Mond Play を終了',
    },
    'zh-CN': {
        'open': '打开 Mond Play (:{port})',
        'copy_mobile': '复制手机访问地址 ({url})',
        'auto_shutdown': '关闭所有窗口后自动退出 (10秒后)',
        'version': '版本 v{ver}',
        'quit': '退出 Mond Play',
    },
}


def _detect_system_language():
    """OS 기본 언어를 감지해 ko / en / ja / zh-CN 중 하나를 반환합니다."""
    raw = ''
    try:
        if os.name == 'nt':
            import ctypes
            lcid = ctypes.windll.kernel32.GetUserDefaultUILanguage()
            primary = lcid & 0x3FF
            if primary == 0x12:
                return 'ko'
            if primary == 0x11:
                return 'ja'
            if primary == 0x04:
                return 'zh-CN'
            return 'en'
        raw = (os.environ.get('LANG') or os.environ.get('LC_ALL') or locale.getlocale()[0] or '').lower()
    except Exception:
        raw = ''

    if raw.startswith('ko'):
        return 'ko'
    if raw.startswith('ja'):
        return 'ja'
    if raw.startswith('zh'):
        return 'zh-CN'
    return 'en'


def _resolve_tray_lang(flask_app):
    try:
        saved = flask_app._get_language_setting()
    except Exception:
        saved = 'auto'
    if saved in _TRAY_STRINGS:
        return saved
    return _detect_system_language()


def _tray_t(flask_app, key, **kwargs):
    lang = _resolve_tray_lang(flask_app)
    table = _TRAY_STRINGS.get(lang, _TRAY_STRINGS['en'])
    tmpl = table.get(key) or _TRAY_STRINGS['en'].get(key, key)
    return tmpl.format(**kwargs)


def get_base_dir():
    """
    PyInstaller로 패키징된 경우: sys._MEIPASS (임시 압축 해제 폴더)
    일반 실행의 경우: 현재 파일 위치
    """
    if getattr(sys, 'frozen', False):
        return sys._MEIPASS
    return os.path.dirname(os.path.abspath(__file__))


def get_data_dir(base_dir):
    """OS별 표준 사용자 데이터 저장 경로를 반환합니다."""
    if not getattr(sys, 'frozen', False):
        return os.path.join(base_dir, 'data')

    if os.name == 'nt':
        appdata = os.environ.get('APPDATA', os.path.expanduser('~'))
        return os.path.join(appdata, 'MondPlay')
    if sys.platform == 'darwin':
        return os.path.join(os.path.expanduser('~'), 'Library', 'Application Support', 'MondPlay')

    xdg_data = os.environ.get('XDG_DATA_HOME', os.path.join(os.path.expanduser('~'), '.local', 'share'))
    return os.path.join(xdg_data, 'MondPlay')


def find_free_port(start=5000):
    """사용 가능한 포트 찾기 (5000번이 사용 중이면 다음 번호로)"""
    for port in range(start, start + 100):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            if s.connect_ex(('127.0.0.1', port)) != 0:
                return port
    return start


def open_browser(port, delay=1.2):
    """서버가 준비된 후 브라우저 자동 오픈"""
    time.sleep(delay)
    webbrowser.open(f'http://localhost:{port}')


def copy_to_clipboard(text):
    """추가 의존성 없이 OS 기본 클립보드에 주소를 복사합니다."""
    try:
        if os.name == 'nt':
            flags = getattr(subprocess, 'CREATE_NO_WINDOW', 0)
            subprocess.run(
                ['clip'],
                input=text.encode('utf-16le'),
                check=True,
                creationflags=flags,
            )
            return True
        if sys.platform == 'darwin':
            subprocess.run(['pbcopy'], input=text.encode('utf-8'), check=True)
            return True
        subprocess.run(['xclip', '-selection', 'clipboard'], input=text.encode('utf-8'), check=True)
        return True
    except Exception:
        return False


def load_tray_icon(base_dir):
    """시스템 트레이용 Mond Play 아이콘 이미지를 로드합니다."""
    from PIL import Image, ImageDraw

    candidates = [
        os.path.join(base_dir, 'static', 'img', 'icon-192.png'),
        os.path.join(base_dir, 'static', 'img', 'mondplay.ico'),
    ]
    for path in candidates:
        if os.path.isfile(path):
            try:
                img = Image.open(path).convert('RGBA')
                img.thumbnail((64, 64), Image.Resampling.LANCZOS)
                return img
            except Exception:
                pass

    # 폴백 아이콘
    img = Image.new('RGBA', (64, 64), (20, 20, 28, 255))
    draw = ImageDraw.Draw(img)
    draw.ellipse((10, 10, 54, 54), fill=(252, 60, 68, 255))
    return img


def run_with_tray(base_dir, port, mobile_url, server, flask_app, tray_holder):
    """시스템 트레이 아이콘을 띄우고, 종료 메뉴 클릭 시 서버를 깔끔하게 내립니다."""
    try:
        import pystray
        from pystray import MenuItem as Item
    except Exception:
        return False

    local_url = f'http://localhost:{port}'

    def on_open(icon, item):
        webbrowser.open(local_url)

    def on_copy_mobile(icon, item):
        copy_to_clipboard(mobile_url)

    def on_toggle_auto_shutdown(icon, item):
        current = flask_app._is_auto_shutdown_enabled()
        flask_app.db.set_setting('auto_shutdown_on_close', '0' if current else '1')

    def on_quit(icon, item):
        icon.stop()
        threading.Thread(target=server.shutdown, daemon=True).start()

    try:
        icon_image = load_tray_icon(base_dir)
        menu = pystray.Menu(
            Item(lambda item: _tray_t(flask_app, 'open', port=port), on_open, default=True),
            Item(lambda item: _tray_t(flask_app, 'copy_mobile', url=mobile_url), on_copy_mobile),
            pystray.Menu.SEPARATOR,
            Item(
                lambda item: _tray_t(flask_app, 'auto_shutdown'),
                on_toggle_auto_shutdown,
                checked=lambda item: flask_app._is_auto_shutdown_enabled(),
            ),
            Item(lambda item: _tray_t(flask_app, 'version', ver=APP_VERSION), None, enabled=False),
            pystray.Menu.SEPARATOR,
            Item(lambda item: _tray_t(flask_app, 'quit'), on_quit),
        )
        tray = pystray.Icon('MondPlay', icon_image, f'Mond Play v{APP_VERSION} (:{port})', menu)
        tray_holder['icon'] = tray
        tray.run()
        return True
    except Exception as e:
        print(f"[Mond Play] 트레이 초기화 생략: {e}")
        return False


def main():
    base_dir = get_base_dir()
    os.environ['MONDPLAY_BASE_DIR'] = base_dir

    data_dir = get_data_dir(base_dir)
    os.environ['MONDPLAY_DATA_DIR'] = data_dir
    os.makedirs(data_dir, exist_ok=True)

    port = find_free_port(5000)
    os.environ['MONDPLAY_PORT'] = str(port)

    sys.path.insert(0, base_dir)

    try:
        from werkzeug.serving import make_server
        import app as flask_app

        local_ips = flask_app._detect_local_ips()
        primary_ip = local_ips[0] if local_ips else '127.0.0.1'
        mobile_url = f'http://{primary_ip}:{port}'

        print(f"[Mond Play] 서버 시작 — http://localhost:{port}")
        print(f"[Mond Play] 모바일 접속 — {mobile_url} (같은 Wi-Fi)")

        flask_app.start_folder_watcher()
        server = make_server('0.0.0.0', port, flask_app.app, threaded=True)
        tray_holder = {'icon': None}

        def shutdown_all():
            tray = tray_holder.get('icon')
            if tray is not None:
                try:
                    tray.stop()
                except Exception:
                    pass
            try:
                server.shutdown()
            except Exception:
                pass

        flask_app.register_shutdown_callback(shutdown_all)

        # 백그라운드 스레드에서 Flask 서버 구동
        server_thread = threading.Thread(target=server.serve_forever, daemon=True)
        server_thread.start()

        disable_tray = os.environ.get('MONDPLAY_NO_TRAY') == '1'
        if not disable_tray:
            flask_app.start_auto_shutdown_monitor(grace_sec=10.0, silent_ttl_sec=90.0)

        # 브라우저 자동 열기 (CI 스모크 테스트 시 MONDPLAY_NO_BROWSER=1로 비활성화 가능)
        if os.environ.get('MONDPLAY_NO_BROWSER') != '1':
            threading.Thread(target=open_browser, args=(port,), daemon=True).start()

        # 메인 스레드에서 시스템 트레이 실행 (종료 클릭 또는 자동 종료 시 server.shutdown 호출)
        tray_started = False if disable_tray else run_with_tray(base_dir, port, mobile_url, server, flask_app, tray_holder)
        if not tray_started:
            # 헤드리스 환경 등 트레이 미지원 시 서버 유지
            try:
                server_thread.join()
            except KeyboardInterrupt:
                server.shutdown()
        else:
            server.shutdown()
            server.server_close()
    except Exception as e:
        print(f"[Mond Play] 오류 발생: {e}")
        if sys.stdin and sys.stdin.isatty():
            input("엔터를 누르면 종료합니다...")


if __name__ == '__main__':
    main()
