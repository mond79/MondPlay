#!/usr/bin/env bash
# Mond Play — macOS / Linux 원클릭 실행 스크립트
set -e

cd "$(dirname "$0")"

if ! command -v python3 >/dev/null 2>&1; then
    echo "[오류] python3가 설치되어 있지 않습니다. Python 3.11 이상을 설치해 주세요."
    exit 1
fi

if [ ! -d ".venv" ]; then
    echo "[Mond Play] 가상환경(.venv)을 생성하고 필요한 패키지를 설치합니다..."
    python3 -m venv .venv
    .venv/bin/pip install --upgrade pip >/dev/null
    .venv/bin/pip install -r requirements.txt
fi

echo "[Mond Play] 서버를 시작합니다..."
exec .venv/bin/python launcher.py
