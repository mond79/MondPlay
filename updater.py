"""
Mond Play — 인앱 자동 업데이트 모듈
GitHub Releases API로 최신 버전을 확인하고, SHA256SUMS.txt 무결성 검증 후
Windows에서는 Inno Setup 무음 자동 업그레이드를, macOS에서는 안전 다운로드를 수행합니다.
"""

import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

from version import (
    ALLOWED_DOWNLOAD_PREFIX,
    APP_VERSION,
    RELEASES_API_URL,
    RELEASES_PAGE_URL,
)

_CACHE_TTL_SEC = 600  # 10분 캐시 (GitHub API rate limit 보호)
_lock = threading.Lock()
_last_check_result = None
_last_check_at = 0.0

_install_state = {
    'status': 'idle',       # idle | downloading | verifying | launching_installer | downloaded_manual | error
    'percent': 0,
    'downloaded': 0,
    'total': 0,
    'message': '',
    'error_code': '',
    'target_version': '',
    'saved_path': '',
}


def parse_version(version_str):
    """'v1.1.0' 또는 '1.0.2' 같은 버전 문자열을 정수 튜플로 변환합니다."""
    if not version_str:
        return (0,)
    cleaned = str(version_str).strip().lstrip('vV')
    nums = [int(n) for n in re.findall(r'\d+', cleaned)[:4]]
    return tuple(nums) if nums else (0,)


def is_newer_version(latest_str, current_str=APP_VERSION):
    """latest_str이 current_str보다 높은 버전이면 True를 반환합니다."""
    a = parse_version(latest_str)
    b = parse_version(current_str)
    max_len = max(len(a), len(b))
    a_pad = a + (0,) * (max_len - len(a))
    b_pad = b + (0,) * (max_len - len(b))
    return a_pad > b_pad


def detect_runtime_mode():
    """현재 실행 환경(Windows 설치형 exe / macOS .app / Docker / 소스 실행)을 판별합니다."""
    if os.environ.get('MONDPLAY_DOCKER') == '1':
        return {
            'platform': 'linux',
            'frozen': False,
            'mode': 'docker',
            'can_auto_install': False,
        }

    frozen = bool(getattr(sys, 'frozen', False))
    if sys.platform == 'win32':
        plat = 'windows'
    elif sys.platform == 'darwin':
        plat = 'macos'
    else:
        plat = 'linux'

    if plat == 'windows' and frozen:
        mode = 'windows_exe'
        can_auto_install = True
    elif plat == 'macos' and frozen:
        mode = 'macos_app'
        can_auto_install = True
    else:
        mode = 'source'
        can_auto_install = False

    return {
        'platform': plat,
        'frozen': frozen,
        'mode': mode,
        'can_auto_install': can_auto_install,
    }


def _select_platform_assets(assets, plat):
    """릴리스 에셋 목록에서 현재 OS에 맞는 설치파일과 SHA256SUMS.txt를 찾습니다."""
    target_asset = None
    checksum_asset = None

    for item in (assets or []):
        name = str(item.get('name') or '')
        url = str(item.get('browser_download_url') or '')
        if not name or not url:
            continue
        if name.upper() == 'SHA256SUMS.TXT':
            checksum_asset = item
            continue
        if plat == 'windows' and re.match(r'^MondPlay_Setup_v[\d.]+\.exe$', name, re.IGNORECASE):
            target_asset = item
        elif plat == 'macos' and re.match(r'^MondPlay_macOS_v[\d.]+\.zip$', name, re.IGNORECASE):
            target_asset = item

    return target_asset, checksum_asset


def parse_sha256sums(text):
    """sha256sum 형식('HEX  filename' 또는 'HEX *filename')을 {filename: hex}로 파싱합니다."""
    result = {}
    for line in (text or '').splitlines():
        line = line.strip()
        if not line:
            continue
        m = re.match(r'^([0-9a-fA-F]{64})\s+\*?(.+)$', line)
        if m:
            digest = m.group(1).lower()
            fname = os.path.basename(m.group(2).strip())
            result[fname] = digest
    return result


def verify_file_sha256(file_path, expected_hex):
    """파일의 SHA-256 해시를 스트리밍 계산해 expected_hex와 일치하는지 확인합니다."""
    expected = (expected_hex or '').strip().lower()
    if not re.fullmatch(r'[0-9a-f]{64}', expected):
        return False
    h = hashlib.sha256()
    with open(file_path, 'rb') as f:
        while True:
            chunk = f.read(65536)
            if not chunk:
                break
            h.update(chunk)
    return h.hexdigest().lower() == expected


def _is_trusted_download_url(url):
    """다운로드 URL이 공식 MondPlay GitHub Releases 경로인지 검증합니다."""
    if not url or not isinstance(url, str):
        return False
    return url.startswith(ALLOWED_DOWNLOAD_PREFIX)


def _fetch_json(url, timeout=8):
    req = urllib.request.Request(
        url,
        headers={
            'User-Agent': f'MondPlay/{APP_VERSION}',
            'Accept': 'application/vnd.github+json',
        },
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode('utf-8'))


def _fetch_text(url, timeout=10):
    req = urllib.request.Request(url, headers={'User-Agent': f'MondPlay/{APP_VERSION}'})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read().decode('utf-8', errors='replace')


def check_for_update(force=False, timeout=8):
    """GitHub 최신 릴리스를 조회해 업데이트 가능 여부를 반환합니다."""
    global _last_check_result, _last_check_at

    runtime = detect_runtime_mode()
    now = time.time()

    with _lock:
        if not force and _last_check_result is not None and (now - _last_check_at) < _CACHE_TTL_SEC:
            cached = dict(_last_check_result)
            cached['cached'] = True
            return cached

    try:
        data = _fetch_json(RELEASES_API_URL, timeout=timeout)
        tag_name = str(data.get('tag_name') or '').strip()
        latest_version = tag_name.lstrip('vV') or APP_VERSION
        update_available = is_newer_version(latest_version, APP_VERSION)

        target_asset, checksum_asset = _select_platform_assets(data.get('assets'), runtime['platform'])
        asset_url = str((target_asset or {}).get('browser_download_url') or '')
        checksum_url = str((checksum_asset or {}).get('browser_download_url') or '')
        asset_trusted = _is_trusted_download_url(asset_url)
        checksum_trusted = _is_trusted_download_url(checksum_url)

        result = {
            'ok': True,
            'cached': False,
            'current_version': APP_VERSION,
            'latest_version': latest_version,
            'update_available': update_available,
            'release_name': str(data.get('name') or f'Mond Play v{latest_version}'),
            'release_notes': str(data.get('body') or '')[:4000],
            'release_url': str(data.get('html_url') or RELEASES_PAGE_URL),
            'published_at': str(data.get('published_at') or ''),
            'asset_name': str((target_asset or {}).get('name') or ''),
            'asset_size': int((target_asset or {}).get('size') or 0),
            'asset_url': asset_url if asset_trusted else '',
            'checksum_url': checksum_url if checksum_trusted else '',
            'has_checksum': bool(asset_trusted and checksum_trusted),
            'runtime': runtime,
            'checked_at': now,
        }

        with _lock:
            _last_check_result = result
            _last_check_at = now
        return dict(result)
    except urllib.error.HTTPError as e:
        return {
            'ok': False,
            'error_code': 'rate_limit' if e.code == 403 else 'http_error',
            'error': f'GitHub API HTTP {e.code}',
            'current_version': APP_VERSION,
            'release_url': RELEASES_PAGE_URL,
            'runtime': runtime,
            'checked_at': now,
        }
    except Exception as e:
        return {
            'ok': False,
            'error_code': 'network_error',
            'error': str(e),
            'current_version': APP_VERSION,
            'release_url': RELEASES_PAGE_URL,
            'runtime': runtime,
            'checked_at': now,
        }


def get_install_status():
    """현재 업데이트 다운로드·설치 진행 상태와 캐시된 최신 버전 정보를 반환합니다."""
    with _lock:
        return {
            'current_version': APP_VERSION,
            'release_url': RELEASES_PAGE_URL,
            'runtime': detect_runtime_mode(),
            'install': dict(_install_state),
            'last_check': dict(_last_check_result) if _last_check_result else None,
        }


def _set_install_state(**kwargs):
    with _lock:
        _install_state.update(kwargs)


def _download_with_progress(url, dest_path, expected_size=0):
    req = urllib.request.Request(url, headers={'User-Agent': f'MondPlay/{APP_VERSION}'})
    with urllib.request.urlopen(req, timeout=60) as resp:
        header_len = int(resp.headers.get('Content-Length') or 0)
        total = header_len or expected_size
        downloaded = 0
        with open(dest_path, 'wb') as out:
            while True:
                chunk = resp.read(65536)
                if not chunk:
                    break
                out.write(chunk)
                downloaded += len(chunk)
                pct = int(min(99, (downloaded * 100) / total)) if total > 0 else 0
                _set_install_state(
                    status='downloading',
                    downloaded=downloaded,
                    total=total,
                    percent=pct,
                )


def _run_install_worker(check_info, shutdown_callback=None):
    runtime = check_info['runtime']
    asset_name = check_info['asset_name']
    asset_url = check_info['asset_url']
    checksum_url = check_info['checksum_url']
    target_version = check_info['latest_version']
    tmp_dir = None

    try:
        # 1. 공식 SHA256SUMS.txt 조회 및 대상 파일 해시 확인 (Fail-Closed)
        _set_install_state(
            status='downloading',
            percent=0,
            downloaded=0,
            total=check_info.get('asset_size') or 0,
            target_version=target_version,
            error_code='',
            message='',
            saved_path='',
        )
        sums_text = _fetch_text(checksum_url, timeout=15)
        sums = parse_sha256sums(sums_text)
        expected_hash = sums.get(os.path.basename(asset_name))
        if not expected_hash:
            _set_install_state(
                status='error',
                error_code='checksum_missing',
                message='SHA256SUMS.txt에서 설치파일 해시를 찾을 수 없습니다.',
            )
            return

        # 2. 임시 폴더에 설치파일 다운로드
        tmp_dir = tempfile.mkdtemp(prefix='mondplay_update_')
        safe_name = os.path.basename(asset_name)
        dest_path = os.path.join(tmp_dir, safe_name)
        _download_with_progress(asset_url, dest_path, expected_size=check_info.get('asset_size') or 0)

        # 3. SHA-256 무결성 검증
        _set_install_state(status='verifying', percent=100)
        if not verify_file_sha256(dest_path, expected_hash):
            shutil.rmtree(tmp_dir, ignore_errors=True)
            _set_install_state(
                status='error',
                error_code='checksum_mismatch',
                message='다운로드 파일의 SHA-256 무결성 검증에 실패했습니다.',
            )
            return

        # 4. OS별 안전 설치 실행
        if runtime['mode'] == 'windows_exe':
            flags = (
                getattr(subprocess, 'DETACHED_PROCESS', 0)
                | getattr(subprocess, 'CREATE_NEW_PROCESS_GROUP', 0)
            )
            subprocess.Popen(
                [dest_path, '/SILENT', '/CLOSEAPPLICATIONS', '/RESTARTAPPLICATIONS'],
                creationflags=flags,
                close_fds=True,
            )
            _set_install_state(
                status='launching_installer',
                percent=100,
                saved_path=dest_path,
            )
            # 프론트엔드가 상태를 수신할 수 있도록 잠시 대기 후 깔끔하게 종료
            if callable(shutdown_callback):
                def _delayed_exit():
                    time.sleep(1.5)
                    try:
                        shutdown_callback()
                    except Exception:
                        pass
                threading.Thread(target=_delayed_exit, name='MondPlayUpdateExit', daemon=True).start()
            return

        if runtime['mode'] == 'macos_app':
            downloads_dir = os.path.join(os.path.expanduser('~'), 'Downloads')
            os.makedirs(downloads_dir, exist_ok=True)
            final_path = os.path.join(downloads_dir, safe_name)
            shutil.move(dest_path, final_path)
            shutil.rmtree(tmp_dir, ignore_errors=True)
            try:
                subprocess.Popen(['open', '-R', final_path])
            except Exception:
                pass
            _set_install_state(
                status='downloaded_manual',
                percent=100,
                saved_path=final_path,
            )
            return

        shutil.rmtree(tmp_dir, ignore_errors=True)
        _set_install_state(
            status='error',
            error_code='unsupported_mode',
            message='소스 실행 모드에서는 자동 설치를 지원하지 않습니다.',
        )
    except Exception as e:
        if tmp_dir:
            shutil.rmtree(tmp_dir, ignore_errors=True)
        _set_install_state(
            status='error',
            error_code='download_failed',
            message=str(e),
        )


def start_update_install(shutdown_callback=None):
    """최신 릴리스 다운로드·검증·설치를 백그라운드 스레드로 시작합니다."""
    with _lock:
        if _install_state['status'] in ('downloading', 'verifying', 'launching_installer'):
            return False, 'already_running', dict(_install_state)

    info = check_for_update(force=True)
    if not info.get('ok'):
        return False, info.get('error_code') or 'network_error', info

    if not info.get('update_available'):
        return False, 'already_latest', info

    runtime = info['runtime']
    if not runtime.get('can_auto_install'):
        return False, 'source_mode', info

    if not info.get('asset_url') or not info.get('has_checksum'):
        return False, 'missing_verified_asset', info

    worker = threading.Thread(
        target=_run_install_worker,
        args=(info, shutdown_callback),
        name='MondPlayUpdater',
        daemon=True,
    )
    worker.start()
    return True, 'started', get_install_status()
