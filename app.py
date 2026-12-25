"""
Mond Play — Flask 메인 서버
로컬 음원 파일을 위한 프리미엄 뮤직 플레이어의 백엔드 API 서버입니다.
"""

import os
import re
import io
import time
import json
import base64
import hashlib
import hmac
import mimetypes
import secrets
import threading
import urllib.parse
from flask import Flask, render_template, request, jsonify, send_file, Response, abort, redirect, make_response
from PIL import Image

import database as db
import music_scanner as scanner
import tag_writer
import updater
from version import APP_VERSION

# ─── 경로 설정 (PyInstaller exe 패키징 호환) ───
BASE_DIR = os.environ.get('MONDPLAY_BASE_DIR', os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.environ.get('MONDPLAY_DATA_DIR', os.path.join(BASE_DIR, 'data'))

ARTISTS_DIR = os.path.join(DATA_DIR, 'artists')
UPLOADED_MUSIC_DIR = os.path.join(DATA_DIR, 'uploads')
os.makedirs(ARTISTS_DIR, exist_ok=True)
os.makedirs(UPLOADED_MUSIC_DIR, exist_ok=True)

# ─── 스캔 진행 상태 (스레드 간 공유) ───
scan_state = {
    'running': False,
    'current': 0,
    'total': 0,
    'current_file': '',
    'scanned': 0
}

# ─── 실시간 폴더 자동 감시 상태 (Auto-Watch) ───
_watch_lock = threading.Lock()
_watch_thread = None
_watch_state = {
    'enabled': True,
    'running': False,
    'interval_sec': 5,
    'watched_folders': 0,
    'revision': 0,
    'last_event': None,
    'last_check_at': 0.0,
}


def _is_auto_watch_enabled():
    """SQLite 설정에서 실시간 폴더 자동 감시 활성화 여부를 조회합니다. (기본값: 활성화)"""
    return db.get_setting('auto_watch_enabled', '1') != '0'


def _is_file_stable(file_path, settle_sec=0.5):
    """복사·다운로드 중인 파일이 완전히 쓰여졌는지 크기·수정시각으로 확인합니다."""
    try:
        st1 = os.stat(file_path)
        if st1.st_size <= 0:
            return False
        if settle_sec > 0:
            time.sleep(settle_sec)
        st2 = os.stat(file_path)
        return st1.st_size == st2.st_size and st1.st_mtime_ns == st2.st_mtime_ns
    except OSError:
        return False


def _run_watch_cycle(settle_sec=0.5):
    """등록된 음악 폴더를 1회 점검해 새로 추가되거나 삭제된 음원을 DB에 자동 반영합니다."""
    if scan_state['running']:
        return {'added_count': 0, 'removed_count': 0, 'skipped': True}

    if not _watch_lock.acquire(blocking=False):
        return {'added_count': 0, 'removed_count': 0, 'skipped': True}

    try:
        enabled = _is_auto_watch_enabled()
        _watch_state['enabled'] = enabled
        if not enabled:
            _watch_state['watched_folders'] = 0
            return {'added_count': 0, 'removed_count': 0, 'skipped': True}

        folders = [f['path'] for f in db.get_music_folders()]
        # 실제 접근 가능한(마운트된) 폴더만 감시 → 외장하드 분리 시 기존 곡 오삭제 방지
        mounted_folders = [os.path.normpath(f) for f in folders if f and os.path.isdir(f)]
        _watch_state['watched_folders'] = len(mounted_folders)

        if not mounted_folders:
            _watch_state['last_check_at'] = time.time()
            return {'added_count': 0, 'removed_count': 0}

        disk_files_map = {}
        for folder in mounted_folders:
            for fp in scanner.scan_folder(folder):
                norm_key = os.path.normcase(os.path.normpath(fp))
                disk_files_map[norm_key] = fp

        existing_songs = db.get_all_songs()
        db_map = {}
        for s in existing_songs:
            fp = s.get('file_path') or ''
            if fp:
                db_map[os.path.normcase(os.path.normpath(fp))] = s

        # 1. 새로 추가된 음악 파일 자동 스캔
        added_titles = []
        for norm_key, fp in disk_files_map.items():
            if norm_key in db_map:
                continue
            if not _is_file_stable(fp, settle_sec=settle_sec):
                continue
            try:
                metadata = scanner.extract_metadata(fp)
                cover_path = scanner.save_cover_art(fp)
                if cover_path:
                    metadata['dominant_color'] = scanner.get_dominant_color(cover_path)
                db.insert_song(metadata)
                added_titles.append(metadata.get('title') or os.path.basename(fp))
            except Exception as e:
                print(f"[Auto-Watch] 신규 파일 추가 스킵 [{fp}]: {e}")

        # 2. 마운트된 감시 폴더 내에서 실제 디스크에서 삭제된 곡 자동 정리
        mounted_prefixes = [
            os.path.normcase(os.path.normpath(f)).rstrip(os.sep) + os.sep
            for f in mounted_folders
        ]
        removed_count = 0
        for norm_key, s in db_map.items():
            if norm_key in disk_files_map:
                continue
            if not any(norm_key.startswith(pref) for pref in mounted_prefixes):
                continue
            # .musicignore에 의해 제외된 현존 파일은 유지하고, 진짜 사라진 파일만 정리
            if not os.path.isfile(s['file_path']):
                db.delete_song(s['id'])
                removed_count += 1

        if added_titles or removed_count:
            _watch_state['revision'] += 1
            _watch_state['last_event'] = {
                'added': added_titles[:5],
                'added_count': len(added_titles),
                'removed_count': removed_count,
                'timestamp': time.time(),
            }
            print(f"[Auto-Watch] 자동 동기화 완료: +{len(added_titles)}곡 / -{removed_count}곡")

        _watch_state['last_check_at'] = time.time()
        return {'added_count': len(added_titles), 'removed_count': removed_count}
    finally:
        _watch_lock.release()


def _watch_loop():
    """백그라운드 데몬 스레드: 주기적으로 등록된 음악 폴더의 변경 사항을 감지합니다."""
    _watch_state['running'] = True
    while True:
        try:
            _run_watch_cycle(settle_sec=0.5)
        except Exception as e:
            print(f"[Auto-Watch] 감시 주기 오류: {e}")
        time.sleep(_watch_state['interval_sec'])


def start_folder_watcher():
    """백그라운드 폴더 자동 감시 스레드를 중복 없이 1회 시작합니다."""
    global _watch_thread
    if _watch_thread is not None and _watch_thread.is_alive():
        return
    _watch_state['enabled'] = _is_auto_watch_enabled()
    _watch_thread = threading.Thread(target=_watch_loop, name='MondPlayFolderWatcher', daemon=True)
    _watch_thread.start()

app = Flask(
    __name__,
    template_folder=os.path.join(BASE_DIR, 'templates'),
    static_folder=os.path.join(BASE_DIR, 'static')
)
# 업로드 요청 최대 크기 제한 (200MB)
app.config['MAX_CONTENT_LENGTH'] = 200 * 1024 * 1024

_LOOPBACK_ADDRS = {'127.0.0.1', '::1', '::ffff:127.0.0.1'}
_LOOPBACK_HOSTS = {'localhost', '127.0.0.1', '[::1]'}


def _is_local_request():
    """요청이 서버가 실행 중인 PC 자신(localhost)에서 온 것인지 확인합니다."""
    return (request.remote_addr or '') in _LOOPBACK_ADDRS


def _require_local_client():
    """PC 파일시스템 탐색·초기화 등 관리성 API를 localhost로 제한합니다.
    (Docker 모드에서는 PIN 인증을 통과한 세션에 한해 컨테이너 내부 관리 허용)"""
    if _is_local_request():
        return None
    if _is_docker_mode() and _is_lan_authenticated():
        return None
    return jsonify({'error': '이 기능은 PC(localhost)에서만 사용할 수 있습니다'}), 403


def _is_same_origin(origin_header):
    """요청의 Origin 헤더가 현재 서버(request.host)와 동일 출처인지 검증합니다."""
    if not origin_header or origin_header.lower() == 'null':
        return False
    parsed = urllib.parse.urlparse(origin_header)
    if parsed.scheme not in ('http', 'https') or not parsed.netloc:
        return False
    req_host = (request.host or '').lower()
    orig_netloc = parsed.netloc.lower()
    if orig_netloc == req_host:
        return True
    # localhost <-> 127.0.0.1 동일 포트 호환 허용
    orig_host, _, orig_port = orig_netloc.partition(':')
    req_h, _, req_port = req_host.partition(':')
    if orig_host in _LOOPBACK_HOSTS and req_h in _LOOPBACK_HOSTS and orig_port == req_port:
        return True
    return False


def _is_allowed_audio_file(file_path):
    """파일이 실제 존재하는 지원 오디오 확장자 파일인지 검증합니다."""
    if not file_path or not os.path.isfile(file_path):
        return False
    ext = os.path.splitext(file_path)[1].lower()
    return ext in scanner.SUPPORTED_EXTENSIONS


# ─── 클라이언트 생존 감지 & 창 모두 닫으면 자동 종료 (launcher 모드 전용) ───
_clients_lock = threading.Lock()
_active_clients = {}       # client_id -> last_seen_ts
_had_any_client = False
_all_closed_since = None
_last_stream_activity = 0.0
_shutdown_callback = None
_shutdown_monitor_thread = None


def _is_auto_shutdown_enabled():
    """SQLite 설정에서 창 모두 닫힘 시 자동 종료 활성화 여부를 조회합니다. (기본값: 활성화, Docker에서는 비활성)"""
    if _is_docker_mode():
        return False
    return db.get_setting('auto_shutdown_on_close', '1') != '0'


def _is_auto_update_enabled():
    """SQLite 설정에서 시작 시 자동 업데이트 확인 활성화 여부를 조회합니다. (기본값: 활성화)"""
    return db.get_setting('auto_update_check', '1') != '0'


_SUPPORTED_LANGS = {'auto', 'ko', 'en', 'ja', 'zh-CN'}


def _get_language_setting():
    """SQLite 설정에서 저장된 UI 언어 코드를 조회합니다. (기본값: auto)"""
    lang = db.get_setting('language', 'auto') or 'auto'
    return lang if lang in _SUPPORTED_LANGS else 'auto'


# ─── LAN 접근 제어 & QR 자동 토큰 / 6자리 PIN 인증 ───
_LAN_COOKIE_NAME = 'mondplay_lan_auth'
_LAN_COOKIE_MAX_AGE = 30 * 24 * 3600
_pin_lock = threading.Lock()
_pin_failures = {}  # remote_ip -> {'count': int, 'locked_until': float}


def _is_docker_mode():
    return os.environ.get('MONDPLAY_DOCKER') == '1'


def _is_lan_access_enabled():
    """외부 LAN 기기(폰·아이패드) 접속 허용 여부 (기본값: 허용)"""
    if _is_docker_mode():
        return True
    return db.get_setting('lan_access_enabled', '1') != '0'


def _get_or_create_lan_secret():
    secret = db.get_setting('lan_session_secret', '')
    if not secret:
        secret = secrets.token_hex(32)
        db.set_setting('lan_session_secret', secret)
    return secret


def _get_or_create_lan_pin():
    env_pin = (os.environ.get('MONDPLAY_PIN') or '').strip()
    if 4 <= len(env_pin) <= 12:
        return env_pin
    pin = db.get_setting('lan_pin', '')
    if not pin:
        pin = f'{secrets.randbelow(1000000):06d}'
        db.set_setting('lan_pin', pin)
    return pin


def _rotate_lan_pin():
    """새 6자리 PIN과 새 세션 키를 발급해 기존 외부 기기 세션·QR 토큰을 모두 무효화합니다."""
    new_pin = f'{secrets.randbelow(1000000):06d}'
    new_secret = secrets.token_hex(32)
    db.set_setting('lan_pin', new_pin)
    db.set_setting('lan_session_secret', new_secret)
    with _pin_lock:
        _pin_failures.clear()
    return new_pin


def _compute_lan_qr_token():
    secret = _get_or_create_lan_secret()
    pin = _get_or_create_lan_pin()
    return hmac.new(secret.encode('utf-8'), f'qr:{pin}'.encode('utf-8'), hashlib.sha256).hexdigest()[:32]


def _compute_lan_cookie_value():
    secret = _get_or_create_lan_secret()
    pin = _get_or_create_lan_pin()
    return hmac.new(secret.encode('utf-8'), f'cookie:{pin}'.encode('utf-8'), hashlib.sha256).hexdigest()


def _is_lan_authenticated():
    """현재 요청이 PC 로컬이거나 유효한 LAN 세션 쿠키를 가지고 있는지 확인합니다."""
    if os.environ.get('MONDPLAY_NO_AUTH') == '1':
        return True
    if _is_local_request():
        return True
    cookie_val = request.cookies.get(_LAN_COOKIE_NAME) or ''
    if not cookie_val:
        return False
    return hmac.compare_digest(cookie_val, _compute_lan_cookie_value())


def _attach_lan_auth_cookie(resp):
    resp.set_cookie(
        _LAN_COOKIE_NAME,
        _compute_lan_cookie_value(),
        max_age=_LAN_COOKIE_MAX_AGE,
        httponly=True,
        samesite='Lax',
        path='/',
    )
    return resp


def _bootstrap_docker_music_dir():
    """Docker 실행 시 /music 볼륨이 마운트되어 있고 등록 폴더가 없으면 자동 등록·스캔합니다."""
    if not _is_docker_mode():
        return
    music_dir = os.environ.get('MONDPLAY_MUSIC_DIR', '/music')
    if os.path.isdir(music_dir) and not db.get_music_folders():
        db.add_music_folder(music_dir)
        print(f'[Mond Play Docker] 음악 폴더 자동 등록: {music_dir}')
    if os.environ.get('MONDPLAY_NO_AUTH') != '1':
        print(f'[Mond Play Docker] 접속 PIN: {_get_or_create_lan_pin()}')


def register_shutdown_callback(callback):
    """launcher.py가 서버+트레이 종료 콜백을 등록합니다."""
    global _shutdown_callback
    _shutdown_callback = callback


def _parse_client_id_from_request():
    """JSON 또는 sendBeacon(text/plain) 본문에서 client_id를 안전하게 추출합니다."""
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raw = request.get_data(as_text=True) or ''
        try:
            data = json.loads(raw) if raw.strip() else {}
        except Exception:
            data = {}
    cid = str((data or {}).get('client_id') or '').strip()
    return cid[:64] if cid else ''


def _check_auto_shutdown_once(now=None, grace_sec=10.0, silent_ttl_sec=90.0):
    """자동 종료 조건을 1회 점검합니다. 조건 충족 시 True를 반환합니다."""
    global _all_closed_since
    now = time.time() if now is None else now

    with _clients_lock:
        # 무응답(비정상 종료 등) 클라이언트 정리 (단, 최근 오디오 스트리밍 중이면 모바일 잠금화면 보호)
        if now - _last_stream_activity >= silent_ttl_sec:
            stale = [cid for cid, ts in _active_clients.items() if now - ts > silent_ttl_sec]
            for cid in stale:
                _active_clients.pop(cid, None)

        if not _is_auto_shutdown_enabled() or not _had_any_client:
            _all_closed_since = None
            return False

        # 아직 열려있는 탭이 있거나 최근 10초 내 오디오 스트리밍이 살아있으면 유지
        if _active_clients or (now - _last_stream_activity < grace_sec):
            _all_closed_since = None
            return False

        if _all_closed_since is None:
            _all_closed_since = now
            return False

        return (now - _all_closed_since) >= grace_sec


def start_auto_shutdown_monitor(grace_sec=10.0, silent_ttl_sec=90.0):
    """백그라운드 감시 스레드: 모든 브라우저 창이 닫히고 유예 시간이 지나면 서버를 깔끔히 종료합니다."""
    global _shutdown_monitor_thread
    if _shutdown_monitor_thread is not None and _shutdown_monitor_thread.is_alive():
        return

    def _monitor_loop():
        while True:
            time.sleep(2.0)
            try:
                if _check_auto_shutdown_once(grace_sec=grace_sec, silent_ttl_sec=silent_ttl_sec):
                    print("[Mond Play] 모든 브라우저 창이 닫혀 서버를 자동 종료합니다.")
                    cb = _shutdown_callback
                    if cb:
                        cb()
                    break
            except Exception as e:
                print(f"[Auto-Shutdown] 감시 오류: {e}")

    _shutdown_monitor_thread = threading.Thread(target=_monitor_loop, name='MondPlayAutoShutdown', daemon=True)
    _shutdown_monitor_thread.start()


_PUBLIC_AUTH_PATHS = {'/login', '/auth/qr', '/api/auth/pin', '/api/auth/status', '/manifest.json', '/service-worker.js'}


@app.before_request
def guard_cross_site_api():
    """외부 웹사이트의 CSRF·교차 출처 요청 및 미인증 공용 Wi-Fi LAN 접속을 차단합니다."""
    global _last_stream_activity
    path = request.path

    # 1. LAN 접속 제어 및 외부 기기 PIN/QR 세션 인증 (PC localhost는 항상 무인증 허용)
    if not _is_local_request() and not path.startswith('/static/'):
        if not _is_lan_access_enabled():
            if path.startswith('/api/'):
                return jsonify({'error': 'PC 설정에서 모바일·LAN 접속이 비활성화되어 있습니다'}), 403
            return Response(
                '<h3>Mond Play: LAN access is disabled in PC Settings.</h3>',
                status=403,
                mimetype='text/html; charset=utf-8',
            )
        if path not in _PUBLIC_AUTH_PATHS and not _is_lan_authenticated():
            if path.startswith('/api/'):
                return jsonify({'error': 'LAN PIN authentication required', 'auth_required': True}), 401
            return redirect('/login')

    # 2. API 교차 출처(CSRF) 방어
    if not path.startswith('/api/'):
        return None
    sec_fetch_site = (request.headers.get('Sec-Fetch-Site') or '').lower()
    if sec_fetch_site == 'cross-site':
        return jsonify({'error': '교차 출처 요청은 허용되지 않습니다'}), 403
    if request.method in ('POST', 'PUT', 'DELETE', 'PATCH'):
        origin = request.headers.get('Origin')
        if origin is not None and not _is_same_origin(origin):
            return jsonify({'error': '허용되지 않은 출처의 요청입니다'}), 403
    if path.startswith('/api/songs/') and path.endswith('/stream'):
        _last_stream_activity = time.time()
    return None


@app.after_request
def add_header(response):
    response.headers.setdefault('X-Content-Type-Options', 'nosniff')
    response.headers.setdefault('Referrer-Policy', 'same-origin')

    # 앨범 커버는 브라우저 캐시를 허용해 곡 전환 시 즉시 표시 (수정 시 ?t= 타임스탬프로 갱신)
    if request.path.startswith('/api/songs/') and request.path.endswith('/cover'):
        response.cache_control.public = True
        response.cache_control.max_age = 300
        return response

    if request.path.startswith('/api/') or request.path.startswith('/static/') or request.path in ('/', '/service-worker.js', '/manifest.json'):
        response.cache_control.no_store = True
        response.cache_control.no_cache = True
        response.cache_control.max_age = 0
        response.headers['Pragma'] = 'no-cache'
        response.headers['Expires'] = '0'
    return response

# MIME 타입 등록
mimetypes.add_type('audio/flac', '.flac')
mimetypes.add_type('audio/mp4', '.m4a')
mimetypes.add_type('audio/aac', '.aac')
mimetypes.add_type('audio/ogg', '.ogg')


# ─── 페이지 ───

@app.route('/')
def index():
    """메인 페이지"""
    return render_template('index.html')


@app.route('/login')
def login_page():
    """외부 LAN 기기용 6자리 PIN 인증 페이지"""
    if _is_lan_authenticated():
        return redirect('/')
    return render_template('login.html')


@app.route('/auth/qr')
def auth_qr_login():
    """PC QR 코드에 담긴 보안 토큰으로 모바일·아이패드를 원클릭 자동 인증합니다."""
    token = (request.args.get('token') or '').strip()
    if token and hmac.compare_digest(token, _compute_lan_qr_token()):
        resp = make_response(redirect('/'))
        return _attach_lan_auth_cookie(resp)
    return redirect('/login?invalid=1')


@app.route('/api/auth/status', methods=['GET'])
def api_auth_status():
    """현재 클라이언트의 인증 상태 및 LAN 허용 여부 조회"""
    return jsonify({
        'authenticated': _is_lan_authenticated(),
        'is_local': _is_local_request(),
        'lan_enabled': _is_lan_access_enabled(),
    })


@app.route('/api/auth/pin', methods=['POST'])
def api_auth_pin():
    """외부 LAN 기기 6자리 PIN 검증 (IP당 5회 연속 실패 시 60초 잠금)"""
    remote_ip = request.remote_addr or 'unknown'
    now = time.time()

    with _pin_lock:
        rec = _pin_failures.get(remote_ip)
        if rec and rec.get('locked_until', 0) > now:
            retry_after = int(rec['locked_until'] - now) + 1
            return jsonify({'error': 'Too many attempts', 'retry_after': retry_after}), 429

    data = request.get_json(silent=True) or {}
    submitted = str(data.get('pin') or '').strip()
    expected = _get_or_create_lan_pin()

    if submitted and hmac.compare_digest(submitted, expected):
        with _pin_lock:
            _pin_failures.pop(remote_ip, None)
        resp = make_response(jsonify({'success': True}))
        return _attach_lan_auth_cookie(resp)

    with _pin_lock:
        rec = _pin_failures.get(remote_ip) or {'count': 0, 'locked_until': 0.0}
        rec['count'] += 1
        if rec['count'] >= 5:
            rec['locked_until'] = now + 300.0
            rec['count'] = 0
        _pin_failures[remote_ip] = rec

    return jsonify({'error': 'Invalid PIN'}), 401


@app.route('/api/settings/lan-access', methods=['PUT'])
def api_set_lan_access():
    """모바일·LAN 외부 접속 허용 ON/OFF 설정 (PC 로컬 전용)"""
    blocked = _require_local_client()
    if blocked:
        return blocked
    data = request.get_json(silent=True) or {}
    enabled = bool(data.get('enabled', True))
    db.set_setting('lan_access_enabled', '1' if enabled else '0')
    return jsonify({'success': True, 'enabled': enabled})


@app.route('/api/settings/lan-pin/rotate', methods=['POST'])
def api_rotate_lan_pin():
    """새 6자리 LAN 접속 PIN 및 QR 토큰 재발급 (PC 로컬 전용 — 기존 외부 세션 즉시 만료)"""
    blocked = _require_local_client()
    if blocked:
        return blocked
    new_pin = _rotate_lan_pin()
    return jsonify({'success': True, 'pin': new_pin})

@app.route('/manifest.json')
def serve_manifest():
    return app.send_static_file('manifest.json')

@app.route('/service-worker.js')
def serve_service_worker():
    return app.send_static_file('service-worker.js')


# ─── 곡 API ───

@app.route('/api/songs')
def api_get_songs():
    """모든 곡 목록"""
    songs = db.get_all_songs()
    return jsonify(songs)


@app.route('/api/songs/search')
def api_search_songs():
    """곡 검색"""
    query = request.args.get('q', '')
    if not query:
        return jsonify([])
    songs = db.search_songs(query)
    return jsonify(songs)


@app.route('/api/songs/<int:song_id>')
def api_get_song(song_id):
    """곡 상세 정보"""
    song = db.get_song(song_id)
    if song:
        return jsonify(song)
    return jsonify({'error': '곡을 찾을 수 없습니다'}), 404


@app.route('/api/songs/<int:song_id>', methods=['PUT'])
def api_update_song(song_id):
    """곡 메타데이터 업데이트 (DB + 파일 태그 + 미리보기 커버 확정 저장)"""
    raw_data = request.get_json(silent=True)
    if not isinstance(raw_data, dict):
        return jsonify({'error': '잘못된 요청 형식입니다'}), 400

    song = db.get_song(song_id)
    if not song:
        return jsonify({'error': '곡을 찾을 수 없습니다'}), 404

    # 허용된 메타데이터 컬럼만 추출 (file_path 등 민감 컬럼 및 SQL 인젝션 차단)
    cover_b64 = raw_data.get('cover_base64')
    data = {k: v for k, v in raw_data.items() if k in db.ALLOWED_SONG_UPDATE_FIELDS}

    # 미리보기 커버(cover_base64)가 함께 전달된 경우 실제 파일 및 캐시 커버에 저장
    if cover_b64 and isinstance(cover_b64, str):
        try:
            if ',' in cover_b64:
                cover_b64 = cover_b64.split(',', 1)[1]
            image_data = base64.b64decode(cover_b64)

            img = Image.open(io.BytesIO(image_data)).convert('RGB')
            img.thumbnail((500, 500), Image.Resampling.LANCZOS)

            if _is_allowed_audio_file(song['file_path']):
                tag_writer.write_cover_art(song['file_path'], image_data, 'image/jpeg')

            scanner.ensure_cover_dir()
            path_hash = hashlib.md5(song['file_path'].encode('utf-8')).hexdigest()[:16]
            cover_path = os.path.join(scanner.COVER_DIR, f'{path_hash}.jpg')

            img.save(cover_path, 'JPEG', quality=92)
            scanner.invalidate_cover_cache(song['file_path'])

            data['dominant_color'] = scanner.get_dominant_color(cover_path)
        except Exception as e:
            print(f"미리보기 커버 저장 오류: {e}")

    # DB 업데이트
    db.update_song(song_id, data)

    # 파일 태그도 업데이트
    if data and _is_allowed_audio_file(song['file_path']):
        tag_writer.write_metadata(song['file_path'], data)

    return jsonify({'success': True, 'song': db.get_song(song_id)})


@app.route('/api/songs/<int:song_id>', methods=['DELETE'])
def api_delete_song(song_id):
    """곡을 보관함에서 삭제하고, 이후 스캔 방지를 위해 .musicignore에 기록"""
    song = db.get_song(song_id)
    if song and song.get('file_path'):
        file_path = song['file_path']
        folder_path = os.path.dirname(file_path)
        file_name = os.path.basename(file_path)
        
        ignore_path = os.path.join(folder_path, '.musicignore')
        try:
            with open(ignore_path, 'a', encoding='utf-8') as f:
                f.write(file_name + '\n')
        except Exception as e:
            print(f".musicignore 쓰기 오류: {e}")

    db.delete_song(song_id)
    return jsonify({'success': True})


@app.route('/api/smart/recent')
def api_smart_recent():
    """최근 추가된 곡 (최대 50곡)"""
    songs = db.get_recent_songs(50)
    return jsonify(songs)

@app.route('/api/smart/most-played')
def api_smart_most_played():
    """자주 들은 곡 (최대 50곡)"""
    songs = db.get_most_played_songs(50)
    return jsonify(songs)

@app.route('/api/smart/recently-played')
def api_smart_recently_played():
    """최근 재생한 곡 (최대 50곡)"""
    songs = db.get_recently_played_songs(50)
    return jsonify(songs)

@app.route('/api/stats')
def api_get_stats():
    """개인 음악 감상 통계 반환"""
    stats = db.get_total_play_stats()
    top_artists = db.get_top_artists(5)
    top_songs = db.get_most_played_songs(5)
    genre_dist = db.get_genre_distribution()
    recent_activity = db.get_recent_activity()
    return jsonify({
        'summary': stats,
        'top_artists': top_artists,
        'top_songs': top_songs,
        'genre_distribution': genre_dist,
        'recent_activity': recent_activity
    })



@app.route('/api/songs/<int:song_id>/fetch-lyrics')
def api_fetch_lyrics(song_id):
    """lrclib.net API를 사용하여 가사 자동 검색"""
    import urllib.request
    import urllib.parse
    import json

    song = db.get_song(song_id)
    if not song:
        return jsonify({'error': '곡을 찾을 수 없습니다'}), 404
        
    title = song.get('title', '')
    artist = song.get('artist', '')
    
    if not title:
        return jsonify({'error': '곡 제목 정보가 필요합니다'}), 400
        
    try:
        # artist 정보가 있으면 합쳐서 검색, 없으면 title만 검색
        search_query = f"{title} {artist}".strip()
        url = f"https://lrclib.net/api/search?q={urllib.parse.quote(search_query)}"
        
        req = urllib.request.Request(url, headers={'User-Agent': 'MondPlayApp/1.0'})
        with urllib.request.urlopen(req) as response:
            data = json.loads(response.read().decode())
            if isinstance(data, list) and len(data) > 0:
                # 싱크 가사가 있는 결과를 우선적으로 찾기
                best_match = None
                for item in data:
                    if item.get('syncedLyrics'):
                        best_match = item
                        break
                
                # 싱크 가사가 없다면 첫 번째 결과 사용
                if not best_match:
                    best_match = data[0]
                    
                lyrics = best_match.get('syncedLyrics') or best_match.get('plainLyrics')
                if lyrics:
                    # 가져온 가사를 DB에 영구 저장 (캐싱)
                    db.update_song_lyrics(song_id, lyrics)
                    return jsonify({'success': True, 'lyrics': lyrics})
        
        return jsonify({'error': '가사를 찾을 수 없습니다'}), 404
    except Exception as e:
        print(f"가사 검색 오류: {e}")
        return jsonify({'error': '가사 검색 중 오류가 발생했습니다'}), 500


@app.route('/api/songs/<int:song_id>/stream')
def api_stream_song(song_id):
    """곡 오디오 스트리밍"""
    song = db.get_song(song_id)
    if not song:
        return jsonify({'error': '곡을 찾을 수 없습니다'}), 404

    file_path = song['file_path']
    if not _is_allowed_audio_file(file_path):
        return jsonify({'error': '오디오 파일을 찾을 수 없습니다'}), 404

    mime_type = mimetypes.guess_type(file_path)[0] or 'audio/mpeg'
    file_size = os.path.getsize(file_path)

    # Range 헤더 지원 (탐색을 위해)
    range_header = request.headers.get('Range')
    if range_header:
        m = re.match(r'^bytes=(\d*)-(\d*)$', range_header.strip())
        if not m or (not m.group(1) and not m.group(2)):
            return Response(status=416)
        if m.group(1):
            byte_start = int(m.group(1))
            byte_end = int(m.group(2)) if m.group(2) else file_size - 1
        else:
            suffix = int(m.group(2))
            byte_start = max(0, file_size - suffix)
            byte_end = file_size - 1

        if byte_start >= file_size or byte_end < byte_start:
            return Response(status=416)
        byte_end = min(byte_end, file_size - 1)
        content_length = byte_end - byte_start + 1

        def generate():
            with open(file_path, 'rb') as f:
                f.seek(byte_start)
                remaining = content_length
                while remaining > 0:
                    chunk_size = min(8192, remaining)
                    chunk = f.read(chunk_size)
                    if not chunk:
                        break
                    remaining -= len(chunk)
                    yield chunk

        response = Response(
            generate(),
            status=206,
            mimetype=mime_type,
            direct_passthrough=True
        )
        response.headers.add('Content-Range', f'bytes {byte_start}-{byte_end}/{file_size}')
        response.headers.add('Accept-Ranges', 'bytes')
        response.headers.add('Content-Length', str(content_length))
        return response
    else:
        return send_file(file_path, mimetype=mime_type)


@app.route('/api/songs/<int:song_id>/cover')
def api_get_cover(song_id):
    """곡의 앨범 커버 이미지"""
    song = db.get_song(song_id)
    if not song:
        return jsonify({'error': '곡을 찾을 수 없습니다'}), 404

    # 저장된 커버 찾기
    cover_path = scanner.save_cover_art(song['file_path'])
    if cover_path and os.path.exists(cover_path):
        return send_file(cover_path, mimetype='image/jpeg')

    # 기본 커버 없음 → 빈 이미지
    return '', 204


@app.route('/api/songs/<int:song_id>/cover', methods=['PUT'])
def api_update_cover(song_id):
    """앨범 커버 업데이트"""
    song = db.get_song(song_id)
    if not song:
        return jsonify({'error': '곡을 찾을 수 없습니다'}), 404

    if 'cover' not in request.files:
        return jsonify({'error': '이미지 파일이 없습니다'}), 400

    cover_file = request.files['cover']
    image_data = cover_file.read()

    # 이미지 유효성 검증 및 JPEG 재인코딩
    try:
        img = Image.open(io.BytesIO(image_data)).convert('RGB')
        img.thumbnail((500, 500), Image.Resampling.LANCZOS)
        clean_buf = io.BytesIO()
        img.save(clean_buf, 'JPEG', quality=90)
        clean_bytes = clean_buf.getvalue()
    except Exception:
        return jsonify({'error': '유효한 이미지 파일이 아닙니다'}), 400

    # 파일에 커버 내장
    if _is_allowed_audio_file(song['file_path']):
        tag_writer.write_cover_art(song['file_path'], clean_bytes, 'image/jpeg')

    # 캐시 커버 업데이트
    scanner.ensure_cover_dir()
    path_hash = hashlib.md5(song['file_path'].encode('utf-8')).hexdigest()[:16]
    cover_path = os.path.join(scanner.COVER_DIR, f'{path_hash}.jpg')
    with open(cover_path, 'wb') as f:
        f.write(clean_bytes)
    scanner.invalidate_cover_cache(song['file_path'])

    # 색상 재추출
    new_color = scanner.get_dominant_color(cover_path)
    db.update_song(song_id, {'dominant_color': new_color})

    return jsonify({'success': True, 'dominant_color': new_color})


@app.route('/api/songs/<int:song_id>/auto-tag', methods=['POST'])
def api_auto_tag_song(song_id):
    """Apple iTunes Search API를 사용하여 고화질 앨범 커버 및 메타데이터 자동 매칭"""
    import urllib.request
    import urllib.parse
    import json
    import hashlib
    from PIL import Image
    import io

    song = db.get_song(song_id)
    if not song:
        return jsonify({'error': '곡을 찾을 수 없습니다'}), 404

    req_data = request.get_json(silent=True) or {}
    title = (req_data.get('title') or song.get('title') or '').strip()
    artist = (req_data.get('artist') or song.get('artist') or '').strip()

    if not title:
        return jsonify({'error': '검색할 노래 제목이 필요합니다'}), 400

    # 검색어 정제: 괄호나 불필요한 파일명 기호 제거 버전도 대비
    search_query = f"{title} {artist}".strip()

    def query_itunes(term, country='KR'):
        url = f"https://itunes.apple.com/search?term={urllib.parse.quote(term)}&media=music&entity=song&country={country}&limit=5"
        req = urllib.request.Request(url, headers={'User-Agent': 'MondPlay/1.0'})
        with urllib.request.urlopen(req, timeout=8) as resp:
            return json.loads(resp.read().decode('utf-8')).get('results', [])

    try:
        results = query_itunes(search_query, 'KR')
        if not results:
            results = query_itunes(search_query, 'US')
        if not results and artist:
            # 제목만으로 재시도
            results = query_itunes(title, 'KR') or query_itunes(title, 'US')

        if not results:
            return jsonify({'error': '일치하는 음원 정보를 찾을 수 없습니다'}), 404

        best = results[0]

        # 메타데이터 추출
        matched_meta = {
            'title': best.get('trackName') or title,
            'artist': best.get('artistName') or artist,
            'album': best.get('collectionName') or song.get('album', ''),
            'album_artist': best.get('collectionArtistName') or best.get('artistName') or song.get('album_artist', ''),
            'genre': best.get('primaryGenreName') or song.get('genre', ''),
            'track_number': best.get('trackNumber') or song.get('track_number', 0),
            'track_total': best.get('trackCount') or song.get('track_total', 0),
            'disc_number': best.get('discNumber') or song.get('disc_number', 1),
            'disc_total': best.get('discCount') or song.get('disc_total', 1),
        }

        release_date = best.get('releaseDate', '')
        if release_date and len(release_date) >= 4 and release_date[:4].isdigit():
            matched_meta['year'] = int(release_date[:4])
        else:
            matched_meta['year'] = song.get('year', 0)

        # 고화질 앨범 커버 다운로드 (DB/파일에 즉시 저장하지 않고 미리보기용 Base64로 반환)
        artwork_url = best.get('artworkUrl100', '')
        cover_data_url = None

        if artwork_url:
            import re
            import base64
            hi_res_url = re.sub(r'\d+x\d+bb', '600x600bb', artwork_url)
            try:
                img_req = urllib.request.Request(hi_res_url, headers={'User-Agent': 'MondPlay/1.0'})
                with urllib.request.urlopen(img_req, timeout=8) as img_resp:
                    image_data = img_resp.read()

                img = Image.open(io.BytesIO(image_data)).convert('RGB')
                img.thumbnail((500, 500), Image.Resampling.LANCZOS)
                buf = io.BytesIO()
                img.save(buf, 'JPEG', quality=92)
                b64_str = base64.b64encode(buf.getvalue()).decode('ascii')
                cover_data_url = f"data:image/jpeg;base64,{b64_str}"
            except Exception as cov_err:
                print(f"앨범 커버 미리보기 다운로드 실패: {cov_err}")

        # 주의: 사용자가 '확인(저장)'을 누르기 전까지 DB나 원본 파일은 절대 수정하지 않음!
        return jsonify({
            'success': True,
            'meta': matched_meta,
            'cover_data_url': cover_data_url
        })
    except Exception as e:
        print(f"자동 태그 매칭 오류: {e}")
        return jsonify({'error': '자동 매칭 중 오류가 발생했습니다'}), 500


@app.route('/api/songs/<int:song_id>/like', methods=['POST'])
def api_toggle_like(song_id):
    """좋아요 토글"""
    result = db.toggle_like(song_id)
    return jsonify({'liked': result})


@app.route('/api/songs/<int:song_id>/dislike', methods=['POST'])
def api_toggle_dislike(song_id):
    """나빠요 토글"""
    result = db.toggle_dislike(song_id)
    return jsonify({'disliked': result})


@app.route('/api/songs/<int:song_id>/play', methods=['POST'])
def api_increment_play(song_id):
    """재생 횟수 증가"""
    db.increment_play_count(song_id)
    return jsonify({'success': True})


@app.route('/api/songs/<int:song_id>/reset-plays', methods=['POST'])
def api_reset_plays(song_id):
    """재생 횟수 초기화"""
    db.reset_play_count(song_id)
    return jsonify({'success': True})


# ─── 앨범 API ───

@app.route('/api/albums')
def api_get_albums():
    """모든 앨범 목록"""
    albums = db.get_all_albums()
    return jsonify(albums)


@app.route('/api/albums/<path:album_name>')
def api_get_album(album_name):
    """앨범의 곡 목록"""
    artist = request.args.get('artist', '')
    songs = db.get_album_songs(album_name, artist)
    return jsonify(songs)


# ─── 아티스트 API ───

@app.route('/api/artists')
def api_get_artists():
    """모든 아티스트 목록"""
    artists = db.get_all_artists()
    return jsonify(artists)


@app.route('/api/artists/<path:artist_name>')
def api_get_artist(artist_name):
    """아티스트의 곡 목록"""
    songs = db.get_artist_songs(artist_name)
    return jsonify(songs)


@app.route('/api/artists/<path:artist_name>/bio', methods=['GET'])
def api_get_artist_bio(artist_name):
    """아티스트의 소개글 반환"""
    bio = db.get_artist_bio(artist_name)
    return jsonify({"bio": bio})


@app.route('/api/artists/<path:artist_name>/bio', methods=['PUT'])
def api_update_artist_bio(artist_name):
    """아티스트의 소개글 업데이트"""
    data = request.json
    bio = data.get('bio', '')
    db.update_artist_bio(artist_name, bio)
    return jsonify({"success": True})


def _artist_image_path(artist_name):
    """아티스트명을 안전한 파일명(URL-safe Base64)으로 변환해 이미지 경로를 반환합니다."""
    safe_name = base64.urlsafe_b64encode(artist_name.encode('utf-8')).decode('utf-8')
    return os.path.join(ARTISTS_DIR, f"{safe_name}.jpg")


def _itunes_canonical_artist(artist_name, sample_title=''):
    """한글 아티스트명(지수, 아이유, 어반 자카파 등)의 글로벌 공식 영문 아티스트명을 iTunes에서 조회합니다."""
    import urllib.request

    terms = [f"{artist_name} {sample_title}".strip(), artist_name] if sample_title else [artist_name]
    for term in terms:
        url = f"https://itunes.apple.com/search?term={urllib.parse.quote(term)}&country=US&media=music&entity=song&limit=3"
        req = urllib.request.Request(url, headers={'User-Agent': 'MondPlay/1.0'})
        try:
            with urllib.request.urlopen(req, timeout=5) as resp:
                items = json.loads(resp.read().decode('utf-8')).get('results', [])
                if items and items[0].get('artistName'):
                    return items[0]['artistName'].strip()
        except Exception:
            continue
    return ''


def _fetch_and_save_artist_portrait(artist_name):
    """iTunes 영문명 매핑 + Deezer 1000x1000 아티스트 프로필 사진을 조회·검증해 저장합니다."""
    import urllib.request

    raw = (artist_name or '').strip()
    if not raw:
        return None

    queries = []
    # 괄호 분리: "태연 (TAEYEON)" -> 영문명 우선
    m = re.match(r'^(.+?)\s*\((.+?)\)\s*$', raw)
    if m:
        p1, p2 = m.group(1).strip(), m.group(2).strip()
        if sum(c.isascii() for c in p2) >= sum(c.isascii() for c in p1):
            queries.extend([p2, p1])
        else:
            queries.extend([p1, p2])
    else:
        queries.append(raw)

    # 순수 ASCII 영문명이 없으면 DB 대표곡 제목을 함께 사용해 iTunes에서 공식 영문명 조회
    if not any(all(ord(c) < 128 for c in q) for q in queries):
        sample_title = ''
        try:
            artist_songs = db.get_artist_songs(raw)
            if artist_songs:
                sample_title = (artist_songs[0].get('title') or '').strip()
        except Exception:
            pass
        canon = _itunes_canonical_artist(raw, sample_title)
        if canon and canon not in queries:
            queries.insert(0, canon)

    norm_targets = {re.sub(r'\s+', '', q.lower()) for q in queries if q}
    exact_hits = []
    fallback_hits = []

    for q in queries[:2]:
        url = f"https://api.deezer.com/search/artist?q={urllib.parse.quote(q)}&limit=8"
        req = urllib.request.Request(url, headers={'User-Agent': 'MondPlay/1.0'})
        try:
            with urllib.request.urlopen(req, timeout=6) as resp:
                items = json.loads(resp.read().decode('utf-8')).get('data', [])
        except Exception:
            continue

        for idx, item in enumerate(items):
            pic = item.get('picture_xl') or item.get('picture_big') or ''
            if not pic or '/images/artist//' in pic:
                continue
            cname = (item.get('name') or '').strip()
            cnorm = re.sub(r'\s+', '', cname.lower())
            entry = (int(item.get('nb_fan') or 0), cname, pic)
            if cnorm in norm_targets:
                exact_hits.append(entry)
            elif idx < 2:
                fallback_hits.append(entry)

    pool = exact_hits if exact_hits else fallback_hits
    if not pool:
        return None

    pool.sort(key=lambda x: x[0], reverse=True)
    _, matched_name, pic_url = pool[0]

    # 이미지 다운로드 및 PIL 검증·JPEG 저장
    img_req = urllib.request.Request(pic_url, headers={'User-Agent': 'MondPlay/1.0'})
    with urllib.request.urlopen(img_req, timeout=8) as img_resp:
        image_bytes = img_resp.read()

    img = Image.open(io.BytesIO(image_bytes)).convert('RGB')
    img.thumbnail((1000, 1000), Image.Resampling.LANCZOS)

    os.makedirs(ARTISTS_DIR, exist_ok=True)
    img.save(_artist_image_path(raw), 'JPEG', quality=92)
    return {'matched_name': matched_name, 'source': 'Deezer'}


_artist_auto_state = {
    'running': False,
    'current': 0,
    'total': 0,
    'matched': 0,
    'failed': 0,
    'current_artist': '',
}


@app.route('/api/artists/auto-images-status')
def api_auto_artist_images_status():
    """아티스트 프로필 사진 일괄 매칭 진행 상태 반환"""
    return jsonify(_artist_auto_state)


@app.route('/api/artists/auto-images-all', methods=['POST'])
def api_auto_artist_images_all():
    """프로필 사진이 비어 있는 모든 아티스트의 이미지를 백그라운드에서 일괄 자동 매칭합니다."""
    global _artist_auto_state
    if _artist_auto_state['running']:
        return jsonify({'error': '이미 아티스트 프로필 자동 매칭이 진행 중입니다'}), 409

    all_artists = db.get_all_artists()
    missing_artists = [
        a['artist'] for a in all_artists
        if a.get('artist') and not os.path.exists(_artist_image_path(a['artist']))
    ]

    if not missing_artists:
        return jsonify({'started': False, 'total': 0, 'message': '모든 아티스트에 이미 프로필 이미지가 설정되어 있습니다'})

    def _batch_worker(targets):
        global _artist_auto_state
        _artist_auto_state = {
            'running': True,
            'current': 0,
            'total': len(targets),
            'matched': 0,
            'failed': 0,
            'current_artist': '',
        }
        for idx, artist_name in enumerate(targets, 1):
            _artist_auto_state['current'] = idx
            _artist_auto_state['current_artist'] = artist_name
            try:
                res = _fetch_and_save_artist_portrait(artist_name)
                if res:
                    _artist_auto_state['matched'] += 1
                else:
                    _artist_auto_state['failed'] += 1
            except Exception as e:
                print(f"아티스트 프로필 자동 매칭 스킵 [{artist_name}]: {e}")
                _artist_auto_state['failed'] += 1
            time.sleep(0.15)
        _artist_auto_state['running'] = False
        _artist_auto_state['current_artist'] = ''

    threading.Thread(target=_batch_worker, args=(missing_artists,), daemon=True).start()
    return jsonify({'started': True, 'total': len(missing_artists)})


@app.route('/api/artists/<path:artist_name>/auto-image', methods=['POST'])
def api_auto_artist_image(artist_name):
    """단일 아티스트의 고화질 프로필 이미지를 자동으로 찾아 저장합니다."""
    try:
        result = _fetch_and_save_artist_portrait(artist_name)
        if not result:
            return jsonify({'error': '일치하는 아티스트 프로필 이미지를 찾을 수 없습니다'}), 404
        return jsonify({
            'success': True,
            'matched_name': result['matched_name'],
            'source': result['source'],
        })
    except Exception as e:
        print(f"아티스트 프로필 자동 매칭 오류 [{artist_name}]: {e}")
        return jsonify({'error': '프로필 이미지 자동 매칭 중 오류가 발생했습니다'}), 500


@app.route('/api/artists/<path:artist_name>/image', methods=['GET'])
def api_get_artist_image(artist_name):
    """아티스트의 커버 이미지 반환"""
    file_path = _artist_image_path(artist_name)

    if os.path.exists(file_path):
        return send_file(file_path, mimetype='image/jpeg')
    return abort(404)


@app.route('/api/artists/<path:artist_name>/image', methods=['PUT'])
def api_upload_artist_image(artist_name):
    """아티스트 커버 이미지 업로드 및 저장 (PIL 검증 + 재인코딩)"""
    if 'image' not in request.files:
        return jsonify({'error': 'No image file provided'}), 400

    file = request.files['image']
    if file.filename == '':
        return jsonify({'error': 'No selected file'}), 400

    try:
        img = Image.open(file.stream).convert('RGB')
        img.thumbnail((1200, 1200), Image.Resampling.LANCZOS)
    except Exception:
        return jsonify({'error': '유효한 이미지 파일이 아닙니다'}), 400

    file_path = _artist_image_path(artist_name)
    img.save(file_path, 'JPEG', quality=90)
    return jsonify({'success': True})


# ─── 플레이리스트 API ───

@app.route('/api/playlists')
def api_get_playlists():
    """모든 플레이리스트"""
    playlists = db.get_all_playlists()
    return jsonify(playlists)


@app.route('/api/playlists', methods=['POST'])
def api_create_playlist():
    """플레이리스트 생성"""
    data = request.get_json()
    name = data.get('name', '새 플레이리스트')
    playlist_id = db.create_playlist(name)
    return jsonify({'id': playlist_id, 'name': name})


@app.route('/api/playlists/<int:playlist_id>', methods=['PUT'])
def api_rename_playlist(playlist_id):
    """플레이리스트 이름 변경"""
    data = request.get_json()
    name = data.get('name', '')
    db.rename_playlist(playlist_id, name)
    return jsonify({'success': True})


@app.route('/api/playlists/<int:playlist_id>', methods=['DELETE'])
def api_delete_playlist(playlist_id):
    """플레이리스트 삭제"""
    db.delete_playlist(playlist_id)
    return jsonify({'success': True})


@app.route('/api/playlists/<int:playlist_id>/songs')
def api_get_playlist_songs(playlist_id):
    """플레이리스트의 곡 목록"""
    songs = db.get_playlist_songs(playlist_id)
    return jsonify(songs)


@app.route('/api/playlists/<int:playlist_id>/m3u')
def api_export_playlist_m3u(playlist_id):
    """플레이리스트 M3U 형태 다운로드"""
    songs = db.get_playlist_songs(playlist_id)
    conn = db.get_db()
    pl = conn.execute('SELECT name FROM playlists WHERE id = ?', (playlist_id,)).fetchone()
    conn.close()
    
    if not pl:
        return abort(404)
        
    pl_name = pl['name']
    
    m3u_lines = ["#EXTM3U"]
    for song in songs:
        duration = int(song.get('duration', 0))
        artist = song.get('artist', 'Unknown')
        title = song.get('title', 'Unknown')
        file_path = song.get('file_path', '')
        
        m3u_lines.append(f"#EXTINF:{duration},{artist} - {title}")
        m3u_lines.append(file_path)
        
    m3u_text = "\n".join(m3u_lines)

    # 헤더 인젝션 방지: 줄바꿈/제어문자 및 경로 구분자 제거 + RFC 5987 UTF-8 파일명 인코딩
    clean_name = re.sub(r'[\r\n\x00-\x1f<>:"/\\|?*]', '_', pl_name or 'playlist').strip(' .') or 'playlist'
    ascii_fallback = re.sub(r'[^\x20-\x7e]', '_', clean_name).replace('"', '_')
    encoded_name = urllib.parse.quote(f"{clean_name}.m3u")

    return Response(
        m3u_text,
        mimetype="audio/x-mpegurl",
        headers={
            "Content-Disposition": f"attachment; filename=\"{ascii_fallback}.m3u\"; filename*=UTF-8''{encoded_name}"
        }
    )

@app.route('/api/playlists/<int:playlist_id>/songs', methods=['POST'])
def api_add_to_playlist(playlist_id):
    """플레이리스트에 곡 추가"""
    data = request.get_json()
    song_id = data.get('song_id')
    if song_id:
        db.add_song_to_playlist(playlist_id, song_id)
        return jsonify({'success': True})
    return jsonify({'error': 'song_id가 필요합니다'}), 400


@app.route('/api/playlists/<int:playlist_id>/songs/<int:song_id>', methods=['DELETE'])
def api_remove_from_playlist(playlist_id, song_id):
    """플레이리스트에서 곡 제거"""
    db.remove_song_from_playlist(playlist_id, song_id)
    return jsonify({'success': True})


@app.route('/api/playlists/<int:playlist_id>/reorder', methods=['PUT'])
def api_reorder_playlist(playlist_id):
    """플레이리스트 순서 변경"""
    data = request.get_json()
    ps_ids = data.get('ps_ids', [])
    db.reorder_playlist_songs(playlist_id, ps_ids)
    return jsonify({'success': True})


# ─── 스캔 API ───

@app.route('/api/scan', methods=['POST'])
def api_scan():
    """음악 폴더 스캔 (백그라운드 스레드)"""
    global scan_state

    if scan_state['running']:
        return jsonify({'error': '이미 스캔이 진행 중입니다'}), 409

    data = request.get_json() or {}
    folder = data.get('folder', '')

    if folder:
        folders = [folder]
    else:
        folders = [f['path'] for f in db.get_music_folders()]

    if not folders:
        return jsonify({'error': '스캔할 폴더가 없습니다', 'scanned': 0})

    def _scan_worker(folders_to_scan):
        global scan_state
        scan_state = {'running': True, 'current': 0, 'total': 0, 'current_file': '', 'scanned': 0}

        # 먼저 전체 파일 수 계산
        all_files = []
        for f in folders_to_scan:
            all_files.extend(scanner.scan_folder(f))
        scan_state['total'] = len(all_files)

        total_imported = 0
        for i, file_path in enumerate(all_files):
            scan_state['current'] = i + 1
            scan_state['current_file'] = os.path.basename(file_path)

            metadata = scanner.extract_metadata(file_path)
            cover_path = scanner.save_cover_art(file_path)
            if cover_path:
                metadata['dominant_color'] = scanner.get_dominant_color(cover_path)

            db.insert_song(metadata)
            total_imported += 1

        scan_state['scanned'] = total_imported
        scan_state['running'] = False
        scan_state['current_file'] = ''

    thread = threading.Thread(target=_scan_worker, args=(folders,), daemon=True)
    thread.start()

    return jsonify({'started': True})


@app.route('/api/scan/status')
def api_scan_status():
    """스캔 진행 상태 반환"""
    return jsonify(scan_state)


@app.route('/api/watcher/status')
def api_watcher_status():
    """실시간 폴더 자동 감시 상태 및 최근 변경 리비전 반환"""
    if not app.testing:
        start_folder_watcher()
    enabled = _is_auto_watch_enabled()
    _watch_state['enabled'] = enabled
    return jsonify({
        'enabled': enabled,
        'running': _watch_state['running'],
        'interval_sec': _watch_state['interval_sec'],
        'watched_folders': _watch_state['watched_folders'],
        'revision': _watch_state['revision'],
        'last_event': _watch_state['last_event'],
        'is_local': _is_local_request(),
    })


@app.route('/api/settings/auto-watch', methods=['PUT'])
def api_set_auto_watch():
    """실시간 폴더 자동 감시 ON/OFF 설정 (PC 로컬 전용)"""
    blocked = _require_local_client()
    if blocked:
        return blocked

    data = request.get_json(silent=True) or {}
    enabled = bool(data.get('enabled', True))
    db.set_setting('auto_watch_enabled', '1' if enabled else '0')
    _watch_state['enabled'] = enabled
    if enabled and not app.testing:
        start_folder_watcher()
    return jsonify({'success': True, 'enabled': enabled})


@app.route('/api/client/heartbeat', methods=['POST'])
def api_client_heartbeat():
    """열려 있는 브라우저 탭(PC/모바일)의 생존 신호를 기록합니다."""
    global _had_any_client, _all_closed_since
    cid = _parse_client_id_from_request()
    if not cid:
        return jsonify({'ok': False, 'error': 'client_id가 필요합니다'}), 400
    with _clients_lock:
        _active_clients[cid] = time.time()
        _had_any_client = True
        _all_closed_since = None
        active_count = len(_active_clients)
    return jsonify({
        'ok': True,
        'active_clients': active_count,
        'auto_shutdown': _is_auto_shutdown_enabled(),
    })


@app.route('/api/client/bye', methods=['POST'])
def api_client_bye():
    """브라우저 탭이 닫힐 때(sendBeacon) 해당 클라이언트를 즉시 해제하고 유예 타이머를 시작합니다."""
    global _all_closed_since
    cid = _parse_client_id_from_request()
    with _clients_lock:
        if cid:
            _active_clients.pop(cid, None)
        if _had_any_client and not _active_clients and _all_closed_since is None:
            _all_closed_since = time.time()
    return ('', 204)


@app.route('/api/settings/auto-shutdown', methods=['GET'])
def api_get_auto_shutdown():
    """브라우저 창 모두 닫힘 시 자동 종료 설정 상태 조회"""
    return jsonify({
        'enabled': _is_auto_shutdown_enabled(),
        'supported': _shutdown_callback is not None,
        'is_local': _is_local_request(),
    })


@app.route('/api/settings/auto-shutdown', methods=['PUT'])
def api_set_auto_shutdown():
    """브라우저 창 모두 닫힘 시 자동 종료 ON/OFF 설정 (PC 로컬 전용)"""
    blocked = _require_local_client()
    if blocked:
        return blocked
    data = request.get_json(silent=True) or {}
    enabled = bool(data.get('enabled', True))
    db.set_setting('auto_shutdown_on_close', '1' if enabled else '0')
    return jsonify({'success': True, 'enabled': enabled})


# ─── 인앱 자동 업데이트 & 언어 설정 API ───

@app.route('/api/update/status', methods=['GET'])
def api_update_status():
    """현재 앱 버전, 자동 확인 설정, 다운로드/설치 진행 상태 조회"""
    st = updater.get_install_status()
    st['auto_check'] = _is_auto_update_enabled()
    st['is_local'] = _is_local_request()
    return jsonify(st)


@app.route('/api/update/check', methods=['GET'])
def api_update_check():
    """GitHub 최신 릴리스 확인 (force=1로 캐시 무시 가능)"""
    force = request.args.get('force', '0') in ('1', 'true', 'yes')
    result = updater.check_for_update(force=force)
    result['auto_check'] = _is_auto_update_enabled()
    result['is_local'] = _is_local_request()
    return jsonify(result)


@app.route('/api/update/install', methods=['POST'])
def api_update_install():
    """최신 릴리스 다운로드·SHA-256 무결성 검증·설치 시작 (PC 로컬 전용)"""
    blocked = _require_local_client()
    if blocked:
        return blocked
    ok, code, payload = updater.start_update_install(shutdown_callback=_shutdown_callback)
    status_code = 200 if ok else (409 if code in ('already_running', 'already_latest') else 400)
    return jsonify({'ok': ok, 'code': code, 'data': payload}), status_code


@app.route('/api/settings/auto-update', methods=['PUT'])
def api_set_auto_update():
    """시작 시 자동 업데이트 확인 ON/OFF 설정 (PC 로컬 전용)"""
    blocked = _require_local_client()
    if blocked:
        return blocked
    data = request.get_json(silent=True) or {}
    enabled = bool(data.get('enabled', True))
    db.set_setting('auto_update_check', '1' if enabled else '0')
    return jsonify({'success': True, 'enabled': enabled})


@app.route('/api/settings/language', methods=['GET'])
def api_get_language():
    """저장된 UI 언어 설정 조회"""
    return jsonify({
        'language': _get_language_setting(),
        'supported': ['auto', 'ko', 'en', 'ja', 'zh-CN'],
        'is_local': _is_local_request(),
    })


@app.route('/api/settings/language', methods=['PUT'])
def api_set_language():
    """UI 언어 설정 저장 (PC 로컬에서 변경 시 트레이 메뉴와 동기화)"""
    data = request.get_json(silent=True) or {}
    lang = str(data.get('language') or 'auto').strip()
    if lang not in _SUPPORTED_LANGS:
        return jsonify({'error': '지원하지 않는 언어 코드입니다'}), 400
    saved_to_server = False
    if _is_local_request():
        db.set_setting('language', lang)
        saved_to_server = True
    return jsonify({'success': True, 'language': lang, 'saved_to_server': saved_to_server})


# ─── 설정 API ───

@app.route('/api/settings/folders')
def api_get_folders():
    """등록된 음악 폴더 목록 (PC 로컬 전용)"""
    blocked = _require_local_client()
    if blocked:
        return blocked
    folders = db.get_music_folders()
    return jsonify(folders)


@app.route('/api/settings/folders', methods=['POST'])
def api_add_folder():
    """음악 폴더 추가 (PC 로컬 전용)"""
    blocked = _require_local_client()
    if blocked:
        return blocked
    data = request.get_json(silent=True) or {}
    path = data.get('path', '')
    if not path:
        return jsonify({'error': '폴더 경로가 필요합니다'}), 400
    if not os.path.isdir(path):
        return jsonify({'error': '유효하지 않은 폴더 경로입니다'}), 400
    result = db.add_music_folder(path)
    if result:
        return jsonify({'success': True})
    return jsonify({'error': '이미 등록된 폴더입니다'}), 409


@app.route('/api/settings/folders/<int:folder_id>', methods=['DELETE'])
def api_remove_folder(folder_id):
    """음악 폴더 제거 및 해당 곡 삭제 (PC 로컬 전용)"""
    blocked = _require_local_client()
    if blocked:
        return blocked
    db.remove_music_folder(folder_id)
    return jsonify({'success': True})


@app.route('/api/settings/reset', methods=['POST'])
def api_reset_library():
    """보관함 전체 곡 및 메타데이터 초기화 (PC 로컬 전용)"""
    blocked = _require_local_client()
    if blocked:
        return blocked
    db.clear_library()
    return jsonify({'success': True})


@app.route('/api/settings/fix-encoding', methods=['POST'])
def api_fix_encoding():
    """보관함 내 깨진 CP949/Latin-1 한글 태그를 DB와 실제 오디오 파일(UTF-8)에 일괄 복구"""
    songs = db.get_all_songs()
    text_fields = (
        'title', 'artist', 'album', 'album_artist',
        'composer', 'lyricist', 'genre', 'grouping', 'comment', 'lyrics'
    )

    fixed_count = 0
    file_updated_count = 0

    for song in songs:
        updates = {}
        for field in text_fields:
            orig = song.get(field) or ''
            if not orig:
                continue
            repaired = scanner.fix_mojibake(orig)
            if repaired != orig:
                updates[field] = repaired

        if updates:
            db.update_song(song['id'], updates)
            fixed_count += 1
            file_path = song.get('file_path') or ''
            if file_path and os.path.isfile(file_path):
                try:
                    if tag_writer.write_metadata(file_path, updates):
                        file_updated_count += 1
                except Exception as e:
                    print(f"인코딩 복구 파일 쓰기 스킵 [{file_path}]: {e}")

    return jsonify({
        'success': True,
        'fixed_count': fixed_count,
        'file_updated_count': file_updated_count,
        'total_songs': len(songs)
    })


def _song_quality_rank(song):
    """중복곡 그룹 내에서 가장 음질·정보가 좋은 유지 추천 곡을 가려내는 점수 튜플"""
    fmt = (song.get('file_format') or '').upper()
    lossless = 1 if fmt in ('FLAC', 'WAV') else 0
    return (
        lossless,
        int(song.get('bitrate') or 0),
        int(song.get('file_size') or 0),
        int(song.get('play_count') or 0),
        1 if (song.get('lyrics') or '').strip() else 0,
        -int(song.get('id') or 0),
    )


def _health_song_summary(song, extra=None):
    """건강 검진 응답용 경량 곡 요약 (PC 전체 경로는 숨기고 파일명만 노출)"""
    fp = song.get('file_path') or ''
    item = {
        'id': song['id'],
        'title': song.get('title') or os.path.splitext(os.path.basename(fp))[0] or '알 수 없는 곡',
        'artist': song.get('artist') or '',
        'album': song.get('album') or '',
        'file_format': (song.get('file_format') or '').upper(),
        'bitrate': int(song.get('bitrate') or 0),
        'file_size': int(song.get('file_size') or 0),
        'duration': float(song.get('duration') or 0),
        'play_count': int(song.get('play_count') or 0),
        'filename': os.path.basename(fp) if fp else '',
    }
    if extra:
        item.update(extra)
    return item


@app.route('/api/library/health')
def api_library_health():
    """보관함 건강 검진: 유령곡(깨진 파일), 중복곡(동일 파일/동일 제목·아티스트), 커버·태그 누락 곡을 진단합니다."""
    songs = db.get_all_songs()
    ghost_songs = []
    existing_songs = []

    for song in songs:
        fp = song.get('file_path') or ''
        if not fp or not os.path.isfile(fp):
            ghost_songs.append(_health_song_summary(song))
        else:
            existing_songs.append(song)

    # 1. 중복곡 탐지
    duplicate_groups = []
    grouped_ids = set()

    # 1-A. 파일 크기가 같은 곡들만 SHA-256으로 정밀 비교 (완전 동일 파일)
    by_size = {}
    for s in existing_songs:
        sz = int(s.get('file_size') or 0)
        if sz <= 0:
            try:
                sz = os.path.getsize(s['file_path'])
            except OSError:
                sz = 0
        if sz > 0:
            by_size.setdefault(sz, []).append(s)

    for size_group in by_size.values():
        if len(size_group) < 2:
            continue
        by_hash = {}
        for s in size_group:
            try:
                h = _file_sha256(s['file_path'])
                by_hash.setdefault(h, []).append(s)
            except OSError:
                continue
        for hash_group in by_hash.values():
            if len(hash_group) < 2:
                continue
            ranked = sorted(hash_group, key=_song_quality_rank, reverse=True)
            for s in ranked:
                grouped_ids.add(s['id'])
            duplicate_groups.append({
                'reason': '동일 파일 (내용 100% 일치)',
                'songs': [
                    _health_song_summary(s, {'recommended_keep': idx == 0})
                    for idx, s in enumerate(ranked)
                ]
            })

    # 1-B. 아직 묶이지 않은 곡 중 제목+아티스트 일치(대소문자·공백 무시) 탐지
    by_meta = {}
    for s in existing_songs:
        if s['id'] in grouped_ids:
            continue
        t_norm = re.sub(r'\s+', ' ', (s.get('title') or '').strip().lower())
        a_norm = re.sub(r'\s+', ' ', (s.get('artist') or '').strip().lower())
        if not t_norm or not a_norm or a_norm in ('unknown', 'unknown artist', '알 수 없는 아티스트'):
            continue
        by_meta.setdefault((t_norm, a_norm), []).append(s)

    for meta_group in by_meta.values():
        if len(meta_group) < 2:
            continue
        ranked = sorted(meta_group, key=_song_quality_rank, reverse=True)
        duplicate_groups.append({
            'reason': '같은 곡 추정 (제목·아티스트 일치)',
            'songs': [
                _health_song_summary(s, {'recommended_keep': idx == 0})
                for idx, s in enumerate(ranked)
            ]
        })

    # 중복 그룹 정렬: 정리 가능 곡 수가 많은 그룹 우선
    duplicate_groups.sort(key=lambda g: len(g['songs']), reverse=True)
    duplicate_removable_count = sum(len(g['songs']) - 1 for g in duplicate_groups)

    # 2. 커버·메타데이터 누락 곡 탐지
    scanner.ensure_cover_dir()
    incomplete_songs = []
    for s in existing_songs:
        fp = s['file_path']
        path_hash = hashlib.md5(fp.encode('utf-8')).hexdigest()[:16]
        cover_path = os.path.join(scanner.COVER_DIR, f'{path_hash}.jpg')
        if os.path.exists(cover_path):
            has_cover = True
        elif fp in scanner._no_cover_cache:
            has_cover = False
        else:
            has_cover = scanner.save_cover_art(fp) is not None

        missing_fields = []
        if not has_cover:
            missing_fields.append('커버')
        if not (s.get('artist') or '').strip():
            missing_fields.append('아티스트')
        if not (s.get('album') or '').strip():
            missing_fields.append('앨범')

        if missing_fields:
            incomplete_songs.append(_health_song_summary(s, {'missing_fields': missing_fields}))

    return jsonify({
        'total_songs': len(songs),
        'ghost_count': len(ghost_songs),
        'duplicate_group_count': len(duplicate_groups),
        'duplicate_removable_count': duplicate_removable_count,
        'incomplete_count': len(incomplete_songs),
        'ghost_songs': ghost_songs,
        'duplicate_groups': duplicate_groups,
        'incomplete_songs': incomplete_songs,
    })


@app.route('/api/library/cleanup', methods=['POST'])
def api_library_cleanup():
    """선택된 유령곡 또는 중복곡을 보관함에서 안전하게 일괄 정리합니다. (실제 PC 파일은 삭제하지 않음)"""
    data = request.get_json(silent=True) or {}
    mode = (data.get('mode') or '').strip()
    song_ids = data.get('song_ids')

    if mode not in ('ghost', 'duplicate') or not isinstance(song_ids, list) or not song_ids:
        return jsonify({'error': '정리할 대상과 모드가 올바르지 않습니다'}), 400

    removed_count = 0
    for raw_id in song_ids:
        try:
            song_id = int(raw_id)
        except (TypeError, ValueError):
            continue

        song = db.get_song(song_id)
        if not song:
            continue

        fp = song.get('file_path') or ''
        if mode == 'ghost':
            # 유령곡 모드에서는 실제로 디스크에 없는 항목만 제거
            if fp and os.path.isfile(fp):
                continue
        elif mode == 'duplicate':
            # 중복곡 정리 시 재스캔에서 다시 들어오지 않도록 .musicignore에 기록 (원본 파일 보존)
            if fp and os.path.isfile(fp):
                folder_path = os.path.dirname(fp)
                file_name = os.path.basename(fp)
                ignore_path = os.path.join(folder_path, '.musicignore')
                try:
                    existing_ignored = set()
                    if os.path.isfile(ignore_path):
                        with open(ignore_path, 'r', encoding='utf-8') as f:
                            existing_ignored = {line.strip() for line in f if line.strip()}
                    if file_name not in existing_ignored:
                        with open(ignore_path, 'a', encoding='utf-8') as f:
                            f.write(file_name + '\n')
                except Exception as e:
                    print(f".musicignore 기록 오류: {e}")

        db.delete_song(song_id)
        removed_count += 1

    return jsonify({
        'success': True,
        'mode': mode,
        'removed_count': removed_count,
    })


def _detect_local_ips():
    """같은 Wi-Fi 기기에서 접속 가능한 로컬 IPv4 주소 목록을 우선순위순으로 반환합니다."""
    import socket
    import ipaddress

    candidates = []
    # 1. 기본 라우팅 인터페이스 IP 감지
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(('8.8.8.8', 80))
        primary = s.getsockname()[0]
        s.close()
        if primary and not primary.startswith('127.'):
            candidates.append(primary)
    except Exception:
        pass

    # 2. 호스트에 바인딩된 모든 IPv4 주소 수집 (Wi-Fi/이더넷/핫스팟 포함)
    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ip = info[4][0]
            if ip and not ip.startswith('127.') and not ip.startswith('169.254.') and ip not in candidates:
                candidates.append(ip)
    except Exception:
        pass

    if not candidates:
        return ['127.0.0.1']

    def _ip_priority(ip_str):
        try:
            addr = ipaddress.ip_address(ip_str)
            # 가정/사무실 Wi-Fi 공유기 대역(192.168.x.x) 최우선, 그다음 사설 대역, 그다음 기본 라우트
            if ip_str.startswith('192.168.'):
                return (0, candidates.index(ip_str))
            if addr.is_private:
                return (1, candidates.index(ip_str))
            return (2, candidates.index(ip_str))
        except ValueError:
            return (3, 999)

    candidates.sort(key=_ip_priority)
    return candidates


def _get_active_port():
    """현재 Flask 서버가 서비스 중인 포트를 감지합니다."""
    host_header = request.host or ''
    if ':' in host_header:
        port_part = host_header.rsplit(':', 1)[1]
        if port_part.isdigit():
            return int(port_part)
    env_port = os.environ.get('MONDPLAY_PORT', '')
    if env_port.isdigit():
        return int(env_port)
    return 5000


def _get_public_base_url():
    """Docker 등 환경에서 MONDPLAY_PUBLIC_URL이 지정된 경우 정규화된 기본 URL을 반환합니다."""
    raw = (os.environ.get('MONDPLAY_PUBLIC_URL') or '').strip().rstrip('/')
    if raw and (raw.startswith('http://') or raw.startswith('https://')):
        return raw
    return ''


@app.route('/api/network/info')
def api_network_info():
    """같은 Wi-Fi 모바일/아이패드 접속용 주소·보안 PIN 정보 반환"""
    ips = _detect_local_ips()
    port = _get_active_port()
    primary_ip = ips[0]
    public_url = _get_public_base_url()
    is_admin = _is_local_request() or (_is_docker_mode() and _is_lan_authenticated())
    default_url = public_url or f'http://{primary_ip}:{port}'
    payload = {
        'primary_ip': primary_ip,
        'ips': ips,
        'port': port,
        'url': default_url,
        'public_url': public_url,
        'urls': [public_url] if public_url else [f'http://{ip}:{port}' for ip in ips],
        'lan_enabled': _is_lan_access_enabled(),
        'is_local': is_admin,
    }
    if is_admin:
        payload['pin'] = _get_or_create_lan_pin()
    return jsonify(payload)


@app.route('/api/network/qr')
def api_network_qr():
    """로컬 접속용 보안 QR 코드 PNG 이미지를 오프라인에서 즉시 생성하여 반환 (PC 로컬/Docker 인증 관리자 전용)"""
    blocked = _require_local_client()
    if blocked:
        return blocked

    import io
    import qrcode

    ips = _detect_local_ips()
    port = _get_active_port()
    public_url = _get_public_base_url()
    requested_ip = (request.args.get('ip') or '').strip()
    qr_token = _compute_lan_qr_token()

    if public_url:
        target_url = f'{public_url}/auth/qr?token={qr_token}'
    else:
        # 보안상 현재 서버의 유효 IP 목록에 포함된 주소만 허용
        target_ip = requested_ip if requested_ip in ips else ips[0]
        target_url = f'http://{target_ip}:{port}/auth/qr?token={qr_token}'

    qr = qrcode.QRCode(
        version=None,
        error_correction=qrcode.constants.ERROR_CORRECT_M,
        box_size=10,
        border=3,
    )
    qr.add_data(target_url)
    qr.make(fit=True)
    img = qr.make_image(fill_color='#111116', back_color='#ffffff').convert('RGB')

    buf = io.BytesIO()
    img.save(buf, format='PNG')
    buf.seek(0)
    return send_file(buf, mimetype='image/png')


@app.route('/api/tools/directories')
def api_get_directories():
    """서버의 디렉토리 목록을 안전하게 반환합니다. (PC 로컬 전용)"""
    blocked = _require_local_client()
    if blocked:
        return blocked
    path_param = request.args.get('path', '')
    
    # 윈도우 환경에서 빈 경로 요청 시 전체 드라이브(C:, D:, E: 등) 목록을 반환 (내 PC 개념)
    if not path_param and os.name == 'nt':
        import string
        drives = []
        for d in string.ascii_uppercase:
            drive_path = f"{d}:\\"
            if os.path.exists(drive_path):
                drives.append({'name': f"{d}: 드라이브", 'path': drive_path})
        return jsonify({'current_path': '내 PC (전체 드라이브 목록)', 'directories': drives})
        
    # 기본 경로는 시스템 루트
    if not path_param:
        path_param = '/'
    
    try:
        # 경로 순회 보안 (Directory Traversal 방어)
        target_path = os.path.realpath(path_param)
        
        if not os.path.isdir(target_path):
            return jsonify({'error': '유효하지 않은 폴더 경로입니다'}), 400
            
        directories = []
        
        # 상위 디렉토리로 가기 위한 항목 추가
        parent_dir = os.path.dirname(target_path)
        if target_path != parent_dir:
            directories.append({'name': '..', 'path': parent_dir})
        elif os.name == 'nt':
            # 드라이브 루트(C:\, D:\ 등)에 위치한 경우, '..' 누르면 빈 문자열을 요청하여 전체 드라이브 목록을 조회
            directories.append({'name': '..', 'path': ''})
            
        # 권한 없는 폴더 접근 대비 에러 무시
        try:
            items = os.listdir(target_path)
        except PermissionError:
            items = []
            
        for item in items:
            full_path = os.path.join(target_path, item)
            # 숨김 폴더(.) 제외 및 디렉토리만 취합
            if os.path.isdir(full_path) and not item.startswith('.'):
                directories.append({'name': item, 'path': full_path})
                
        # 이름순 정렬 ('..' 은 항상 맨 위로)
        directories = sorted(directories, key=lambda x: (x['name'] != '..', x['name'].lower()))
        
        return jsonify({'current_path': target_path, 'directories': directories})
    except Exception as e:
        print(f"디렉토리 접근 오류: {e}")
        return jsonify({'error': '디렉토리에 접근할 수 없습니다'}), 403

_WIN_RESERVED_NAMES = {
    'con', 'prn', 'aux', 'nul',
    *(f'com{i}' for i in range(1, 10)),
    *(f'lpt{i}' for i in range(1, 10)),
}


def _sanitize_music_filename(raw_name):
    """한글 파일명을 보존하면서 경로 순회 및 Windows 금지 문자만 안전하게 제거합니다."""
    name = os.path.basename(str(raw_name or '').replace('\\', '/')).strip()
    name = re.sub(r'[\x00-\x1f<>:"/\\|?*]', '_', name)
    stem, ext = os.path.splitext(name)
    stem = stem.strip(' .')
    ext = ext.lower()
    if not stem or stem.lower() in _WIN_RESERVED_NAMES:
        stem = f'track_{stem or "untitled"}'
    if len(stem) > 140:
        stem = stem[:140].rstrip(' .')
    return f'{stem}{ext}'


def _file_sha256(file_path):
    """파일의 SHA-256 해시를 스트리밍 계산합니다."""
    h = hashlib.sha256()
    with open(file_path, 'rb') as f:
        for chunk in iter(lambda: f.read(65536), b''):
            h.update(chunk)
    return h.hexdigest()


def _remove_from_musicignore(folder_path, filename):
    """삭제 이력(.musicignore)에 있던 파일이 다시 첨부되면 제외 목록에서 복원합니다."""
    ignore_path = os.path.join(folder_path, '.musicignore')
    if not os.path.isfile(ignore_path):
        return
    try:
        with open(ignore_path, 'r', encoding='utf-8') as f:
            lines = [line.rstrip('\r\n') for line in f]
        filtered = [line for line in lines if line.strip() and line.strip() != filename]
        if len(filtered) != len(lines):
            with open(ignore_path, 'w', encoding='utf-8') as f:
                f.write('\n'.join(filtered) + ('\n' if filtered else ''))
    except Exception as e:
        print(f".musicignore 갱신 오류: {e}")


@app.route('/api/upload-songs', methods=['POST'])
def api_upload_songs():
    """웹에서 직접 첨부·드래그한 음악 파일들을 data/uploads에 저장하고 보관함에 즉시 등록합니다."""
    uploaded_files = request.files.getlist('files')
    if not uploaded_files:
        return jsonify({'error': '첨부된 음악 파일이 없습니다'}), 400

    os.makedirs(UPLOADED_MUSIC_DIR, exist_ok=True)
    added_songs = []
    updated_count = 0
    errors = []

    for storage in uploaded_files:
        raw_name = storage.filename or ''
        if not raw_name:
            continue

        safe_name = _sanitize_music_filename(raw_name)
        ext = os.path.splitext(safe_name)[1].lower()
        if ext not in scanner.SUPPORTED_EXTENSIONS:
            errors.append(f'{raw_name}: 지원하지 않는 형식입니다 ({ext or "확장자 없음"})')
            continue

        tmp_path = os.path.join(UPLOADED_MUSIC_DIR, f'.tmp_{os.urandom(8).hex()}{ext}')
        try:
            storage.save(tmp_path)
            if os.path.getsize(tmp_path) == 0:
                os.remove(tmp_path)
                errors.append(f'{raw_name}: 빈 파일입니다')
                continue

            new_hash = _file_sha256(tmp_path)
            stem, ext_only = os.path.splitext(safe_name)
            dest_name = safe_name
            dest_path = os.path.join(UPLOADED_MUSIC_DIR, dest_name)
            reused_existing = False

            if os.path.exists(dest_path):
                if _file_sha256(dest_path) == new_hash:
                    # 동일 파일 재첨부 시 중복 복사 없이 기존 파일 유지 후 메타데이터/보관함만 갱신
                    os.remove(tmp_path)
                    reused_existing = True
                else:
                    counter = 2
                    while True:
                        cand_name = f'{stem} ({counter}){ext_only}'
                        cand_path = os.path.join(UPLOADED_MUSIC_DIR, cand_name)
                        if not os.path.exists(cand_path):
                            dest_name = cand_name
                            dest_path = cand_path
                            break
                        if _file_sha256(cand_path) == new_hash:
                            os.remove(tmp_path)
                            dest_name = cand_name
                            dest_path = cand_path
                            reused_existing = True
                            break
                        counter += 1

            if not reused_existing:
                os.replace(tmp_path, dest_path)

            _remove_from_musicignore(UPLOADED_MUSIC_DIR, dest_name)

            metadata = scanner.extract_metadata(dest_path)
            cover_path = scanner.save_cover_art(dest_path)
            if cover_path:
                metadata['dominant_color'] = scanner.get_dominant_color(cover_path)

            song_id = db.insert_song(metadata)
            song_row = db.get_song(song_id)
            if reused_existing:
                updated_count += 1
            if song_row:
                added_songs.append(song_row)
        except Exception as e:
            if os.path.exists(tmp_path):
                try:
                    os.remove(tmp_path)
                except OSError:
                    pass
            errors.append(f'{raw_name}: 처리 오류 ({str(e)})')

    if added_songs:
        # '라이브러리 다시 스캔' 시에도 첨부한 곡이 유지되도록 업로드 폴더 자동 등록
        db.add_music_folder(UPLOADED_MUSIC_DIR)

    if not added_songs and errors:
        return jsonify({'success': False, 'error': errors[0], 'errors': errors}), 400

    return jsonify({
        'success': True,
        'added_count': len(added_songs) - updated_count,
        'updated_count': updated_count,
        'total_processed': len(added_songs),
        'songs': added_songs,
        'errors': errors
    })


@app.route('/api/scan/files', methods=['POST'])
def api_scan_files():
    """개별 파일 스캔 및 보관함 추가 (PC 로컬 전용, 지원 오디오 확장자만 허용)"""
    blocked = _require_local_client()
    if blocked:
        return blocked

    data = request.get_json(silent=True) or {}
    paths = data.get('paths', [])

    if not paths or not isinstance(paths, list):
        return jsonify({'error': '파일 경로가 제공되지 않았습니다'}), 400

    imported = 0
    for path in paths:
        if isinstance(path, str) and _is_allowed_audio_file(path):
            metadata = scanner.extract_metadata(path)
            cover_path = scanner.save_cover_art(path)
            if cover_path:
                metadata['dominant_color'] = scanner.get_dominant_color(cover_path)

            db.insert_song(metadata)
            imported += 1

    return jsonify({'success': True, 'count': imported})

# ─── 실행 ───

if __name__ == '__main__':
    local_ips = _detect_local_ips()
    local_ip = local_ips[0] if local_ips else '127.0.0.1'
    debug_mode = os.environ.get('MONDPLAY_DEBUG') == '1'
    run_host = '127.0.0.1' if debug_mode else '0.0.0.0'

    print("[Mond Play] 서버를 시작합니다...")
    print(f"  🖥  로컬:    http://localhost:5000")
    if not debug_mode:
        print(f"  📱 네트워크: http://{local_ip}:5000  (같은 Wi-Fi의 폰/태블릿에서 접속)")
    else:
        print("  🛠️  디버그 모드 활성화 (보안상 127.0.0.1 로컬 전용으로 바인딩)")
    _bootstrap_docker_music_dir()
    start_folder_watcher()
    app.run(debug=debug_mode, host=run_host, port=5000)
