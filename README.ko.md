<div align="center">

# 🎵 Mond Play — Premium Local Music Player

> "방치된 로컬 음원 폴더에 Spotify와 Apple Music의 영혼을 불어넣다."

[![Latest Release](https://img.shields.io/github/v/release/mond79/MondPlay?style=flat-square&color=fc3c44)](https://github.com/mond79/MondPlay/releases/latest)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg?style=flat-square)](./LICENSE)
[![Platform](https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-555555?style=flat-square)](https://github.com/mond79/MondPlay/releases/latest)

**[English](./README.md)** · **🌐 한국어** · **[日本語](./README.ja.md)** · **[简体中文](./README.zh-CN.md)**

</div>

---

### ⬇️ 원클릭 다운로드 (Windows · macOS · Python 설치 불필요)
- **Windows 설치파일:** [최신 릴리스 다운로드 (MondPlay_Setup.exe)](https://github.com/mond79/MondPlay/releases/latest) *(개인 서명 미포함 — Windows PC 보호 창이 뜨면 **`추가 정보` → `실행`**)*
- **macOS 앱:** [최신 릴리스에서 `MondPlay_macOS.zip` 다운로드](https://github.com/mond79/MondPlay/releases/latest) *(최신 macOS(Sequoia 이상) 처음 실행 시 차단 팝업이 뜨면 `완료` → **`시스템 설정` → `개인정보 보호 및 보안` → `확인 없이 열기`** 또는 터미널에서 `xattr -cr MondPlay.app`)*
- **트레이 아이콘 & 자동 종료:** Windows 시계 옆 시스템 트레이 / macOS 상단 메뉴바에서 열기·모바일 주소 복사·완전 종료를 바로 제어할 수 있으며, 모든 창을 닫으면 10초 후 자동 종료됩니다.
- **인앱 자동 업데이트:** 설정 창에서 최신 버전을 확인하고 `SHA256SUMS.txt` 무결성 검증 후 원클릭으로 업데이트할 수 있습니다.

기존의 데스크톱 로컬(MP3) 플레이어들은 대부분 디자인이 올드하거나 모바일 연동이 불편했습니다. 반면 아름다운 경험을 제공하는 최신 스트리밍 앱(Spotify, Apple Music)들은 내 하드디스크에 있는 음원을 자유롭게 관리해주지 못합니다.

이 프로젝트는 **"왜 로컬 음원을 들을 때는 최신 상용 앱 수준의 아름다운 UI, 감성적인 가사 경험, 모바일 편의성을 포기해야 할까?"** 라는 질문에서 출발했습니다.

Web Audio API, Document Picture-in-Picture API, PWA(Service Worker), iTunes Search API 등 최신 웹·백엔드 기술을 한계까지 끌어올려, PC·아이패드·아이폰 어디서나 상용 앱 수준의 감상 경험을 제공하는 **풀스택 프리미엄 로컬 뮤직 플레이어**입니다.

---

## 📸 스크린샷 및 데모 (Screenshots)

| 시네마틱 풀스크린 · 비주얼라이저 | 라이트 모드 메인 보관함 |
| :---: | :---: |
| ![Visualizer](images/visualizer.png) | ![Main Light UI](images/main-light.png) |
| **시네마틱 가사 + 실시간 스펙트럼** | **3종 테마 · 포인트 컬러 · Wi-Fi QR 설정** |
| ![Lyrics Fullscreen](images/lyrics-fullscreen.png) | ![Themes & Settings](images/themes-settings.png) |

<details>
<summary>📷 더 보기: 다크 모드 · 미니 플레이어(PiP) · 감상 통계</summary>

| 다크 모드 메인 (Glassmorphism) | 집중 가사 모드 (LRC Sync) |
| :---: | :---: |
| ![Main Dark UI](images/main-ui.png) | ![Lyrics](images/lyrics.png) |
| **독립형 미니 플레이어 (PiP API)** | **감상 통계 대시보드 (Stats)** |
| ![PiP](images/pip.png) | ![Stats](images/stats.png) |

</details>

---

## ✨ 핵심 기능 및 차별점

### 🎧 오디오 엔진 & 재생 경험
| 기능 | 설명 |
|------|------|
| 🎵 **고음질 로컬 스트리밍** | HTTP Range 헤더 기반 무손실 탐색 스트리밍. MP3, FLAC, M4A, AAC, WAV, OGG 전 포맷 지원 |
| 🎛️ **전문가급 10밴드 이퀄라이저** | Web Audio API `BiquadFilterNode` 기반 21가지 프리셋 및 실시간 수동 제어 + **곡별 EQ 자동 적용** |
| 🔊 **볼륨 노멀라이제이션 & 크로스페이드** | `DynamicsCompressorNode` 자동 음량 평준화, **0~8초 스마트 크로스페이드**, Soft Pause/Play(0.3초 페이드) |
| ⚙️ **곡별 정밀 재생 옵션** | 곡별 시작/중단 시간 지정(인트로·아웃트로 컷), 재생 위치 기억, 셔플 시 건너뛰기, `-100% ~ +100%` 곡별 볼륨 보정 |
| 🌙 **취침 타이머** | 15분~2시간 예약 종료(마지막 30초 서서히 페이드아웃) + **「현재 곡 끝날 때 정지」** 옵션 |

### 🎬 시네마틱 감상 & 가사 UX
| 기능 | 설명 |
|------|------|
| 🎬 **Apple Music 스타일 시네마틱 풀스크린 (`F`)** | 대형 앨범 커버·실시간 LRC 가사·대기열·**60fps 동적 스펙트럼 비주얼라이저** 3모드 통합 + 풀스크린 내 원클릭 가사 자동 검색 |
| 🎤 **LRC 싱크 가사 & 미세조정** | GPU 가속 블러 포커스·탄성 스크롤 애니메이션, 가사 줄 클릭 구간 이동, 곡별 `±0.1s / ±0.5s` 싱크 오프셋 저장 및 DB 영구 캐싱 |
| 🎨 **3종 화면 테마 & 포인트 컬러 6종** | **다크(기본) · OLED 퓨어 블랙 · 라이트 모드** 실시간 전환 + 앨범 커버 자동 연동 또는 고정 포인트 컬러 5종 선택 (라이트 모드 자동 대비 보정, 깜빡임 방지 선적용) |
| ✨ **아티스트 프로필 사진 자동 매칭** | iTunes 공식 영문명 매핑 + Deezer 1000×1000 프로필 API 연동으로 개별 자동 매칭 및 사진 없는 아티스트 일괄 채우기 지원 (수동 업로드 사진은 그대로 보존) |
| 📺 **독립형 미니 플레이어 (PiP API)** | Document Picture-in-Picture 신기술로 브라우저 밖 모니터 구석에 독립 미니 플레이어 상주 |

### 🗂️ 스마트 라이브러리 & 로컬 음원 관리
| 기능 | 설명 |
|------|------|
| 📎 **드래그 앤 드롭 & 무선 파일 첨부** | PC 창 어디든 음악 파일을 끌어다 놓거나 모바일 파일 앱에서 무선 업로드 (SHA-256 중복 방지, `.musicignore` 자동 복원) |
| 👀 **음악 폴더 실시간 자동 감시 (Auto-Watch)** | 등록된 폴더에 새 곡을 넣거나 지우면 수동 스캔 없이 몇 초 만에 자동 반영 (외장 드라이브 분리 시 기존 곡 보호, PC·모바일 자동 동기화, 설정 ON/OFF) |
| 🩺 **보관함 건강 검진 & 원클릭 정리** | 파일 내용(SHA-256) 및 제목·아티스트 기반 **중복곡(고음질 유지 추천)**, 사라진 **유령곡**, **커버·태그 누락 곡**을 진단해 원본 파일 삭제 없이 안전하게 정리 |
| 🔤 **깨진 한글 태그 자동 보정 & 일괄 복구** | 구형 국산 MP3의 `CP949/Latin-1` 깨짐(`ºÐÈ«½Å` → `분홍신`)을 스캔·업로드 시 자동 복원 + 설정에서 기존 보관함 원클릭 UTF-8 일괄 변환 |
| ✨ **원클릭 iTunes 고화질 커버 & 태그 매칭** | 600×600 공식 앨범 커버와 앨범명·장르·연도·트랙 번호를 자동 검색 (**미리보기 + 원래 정보 되돌리기** 안전장치 지원) |
| 🔍 **한글 초성 & 가사 본문 스마트 검색** | `ㄹㅅㄹㅍ`(르세라핌) 같은 초성 검색과 가사 한 구절만 입력해도 곡을 찾아주는 통합 검색 |
| ✏️ **실시간 메타데이터(ID3) 6탭 편집기** | 세부사항·표지·가사·옵션·정렬·파일 정보 편집 및 실제 오디오 파일 태그 즉시 동기화 |
| ↔️ **다중 선택 & 드래그 대기열 조작** | `Ctrl`/`Shift` 다중 선택 플로팅 바, 대기열·플레이리스트 드래그 앤 드롭 정렬, M3U 플레이리스트 내보내기 |

### 📱 크로스 디바이스, 글로벌 & 보안
| 기능 | 설명 |
|------|------|
| 🌐 **4개 국어 다국어 지원 (한·영·일·중)** | **한국어 · English · 日本語 · 简体中文** 실시간 전환 및 브라우저·OS 언어 자동 감지 — 웹 화면과 시스템 트레이 메뉴까지 새로고침 없이 즉시 반영 |
| 🔄 **인앱 자동 업데이트 (SHA-256 무결성 검증)** | 설정 창에서 최신 GitHub Releases 자동 확인·릴리스 노트 미리보기·`SHA256SUMS.txt` 해시 검증 후 Windows 원클릭 자동 업그레이드(macOS 안전 다운로드) 지원 |
| 📱 **모바일·아이패드 최적화 & 잠금화면 재생** | 1024px 태블릿(iPad Pro/Air)까지 터치 시킹·풀스크린 스와이프·PWA 홈 화면 설치 및 **화면 꺼짐 백그라운드 재생** 지원 |
| 📷 **같은 Wi-Fi QR 자동 인증 & 6자리 PIN 잠금** | PC에서 보안 토큰 포함 오프라인 QR 코드 표시(스캔 시 자동 로그인), 주소 직접 입력 시 **6자리 PIN 잠금**(5회 오입력 5분 잠금, 새 PIN 재발급 시 기존 세션 만료, 설정에서 LAN 접속 ON/OFF 가능) |
| 📊 **청취 통계 대시보드 & 연말 결산 (Wrapped)** | 순수 CSS 차트(탑 아티스트·베스트 트랙·장르 도넛·최근 7일 활동) 및 Spotify Wrapped 스타일 스토리 리캡 |
| ⌨️ **OS 미디어 세션 & 글로벌 단축키** | 키보드 물리 미디어 키 연동 및 `Space`, `←/→`, `Shift+←/→`, `↑/↓`, `M`, `R`, `S`, `F`, `Ctrl+F`, `?` 단축키 |
| 🔒 **로컬·LAN 보안 설계** | 동일 출처(Same-Origin)/CSRF 차단, PC 파일 탐색·초기화·업데이트 설치 API `localhost` 격리, SQL 컬럼 화이트리스트, 오디오 확장자·이미지 업로드 검증 및 Stored XSS 방어 |
| 💿 **Windows · macOS 설치 패키지 지원** | `PyInstaller` + `Inno Setup` + GitHub Actions 자동 빌드·스모크 테스트 및 OS별 표준 사용자 데이터 경로 격리 |

---

## 🛠️ 기술 스택

**Backend**
- `Python 3.11+` + `Flask 3.0` (Same-Origin/CSRF 방어, 로컬 관리 API 격리, 경량 폴더 자동 감시 스레드)
- `SQLite3` (WAL 모드) — 라이브러리·플레이리스트·아티스트 Bio·통계·설정 관리
- `Mutagen` — MP3/FLAC/M4A/WAV/OGG 메타데이터 읽기/쓰기 및 CP949 자동 복구
- `Pillow` & `ColorThief` — 앨범 아트·아티스트 프로필 검증/리사이징 캐싱 및 대표 색상 추출
- `qrcode` & `pystray` — 오프라인 로컬 네트워크 접속용 QR 코드 및 크로스플랫폼 시스템 트레이
- 무료 오픈 API 연동 — `lrclib.net`(싱크 가사), `iTunes Search API`(600×600 커버·태그), `Deezer Artist API`(1000×1000 아티스트 프로필)

**Frontend**
- Vanilla `JavaScript` (ES6+) — 13개 기능 모듈(`i18n` 포함)로 깔끔하게 분리
- `Web Audio API` — 10밴드 EQ + 노멀라이저 + 곡별 GainNode + 60fps 오디오 비주얼라이저
- `Document Picture-in-Picture API` & `Media Session API` — 미니 플레이어 및 OS 미디어 키 통합
- `PWA` (`manifest.json` + Network-First `service-worker.js`) — 데스크톱·모바일 독립 앱 설치
- Vanilla `CSS` — Glassmorphism + Dynamic Color System + 1024px 태블릿·모바일 반응형

---

## 🚀 소스에서 직접 실행하기

### 요구사항
- Python 3.11 이상 / pip

```bash
git clone https://github.com/mond79/MondPlay.git
cd MondPlay
pip install -r requirements.txt
```

- **Windows:** `python launcher.py` (또는 `run.bat` 더블클릭)
- **macOS / Linux:** `chmod +x run.sh && ./run.sh`
- **PC 브라우저:** `http://localhost:5000`
- **아이폰 / 아이패드:** PC 화면 좌측 하단 **`폰/아이패드 연결`** → 카메라로 **QR 코드** 스캔 (또는 6자리 PIN 입력)

### 🐳 Docker Compose로 실행하기
```bash
cp .env.example .env
# docker-compose.yml에서 음악 폴더 경로(./music:/music:ro) 지정 후 실행
docker compose up -d
```
- `MONDPLAY_PUBLIC_URL=http://<호스트_LAN_IP>:5000`을 지정하면 QR 코드에 컨테이너 IP 대신 호스트 주소가 표시됩니다.
- `MONDPLAY_PIN`을 미지정하면 최초 실행 시 6자리 PIN이 자동 생성되어 컨테이너 로그에 출력됩니다.

---

## 📁 프로젝트 구조

```
MondPlay/
├── app.py                  # Flask 서버, REST API, 자동 감시, 건강 검진, iTunes/Deezer 매칭, 업로드, QR 생성
├── version.py              # 앱 버전 및 배포 메타데이터 단일 관리
├── updater.py              # GitHub Releases 조회, SHA-256 무결성 검증, Windows 자동 업그레이드
├── database.py             # SQLite3 DB 관리, 한글 초성/가사 스마트 검색
├── music_scanner.py        # 음원 스캐너, CP949/Latin-1 한글 자동 복원, 커버 캐시
├── tag_writer.py           # Mutagen 기반 실제 오디오 파일 태그·커버 쓰기 엔진
├── launcher.py             # 크로스플랫폼 런처 (4개국어 트레이, 포트 탐색, 자동 종료)
├── MondPlay.spec           # PyInstaller 빌드 설정 (Windows exe / macOS .app)
├── installer.iss           # Inno Setup 다국어 Windows 설치 마법사 스크립트
├── static/
│   ├── i18n/               # 4개 국어 번역 사전 (ko, en, ja, zh-CN)
│   ├── js/                 # 13개 프론트엔드 모듈 (i18n, app, player, library, visualizer 등)
│   ├── css/                # 디자인 시스템, 3종 테마, 시네마틱 풀스크린, 반응형
│   └── img/                # PWA 앱 아이콘 및 윈도우/맥 아이콘
├── templates/index.html    # 단일 페이지 앱 (SPA)
└── WHITEPAPER.md           # 프로젝트 개발 백서
```

---

## 🎵 지원 포맷

| 포맷 | 재생 | 태그 편집 | 앨범 아트 내장 | 깨진 한글 자동 복원 |
|------|:----:|:---------:|:--------------:|:-------------------:|
| MP3  | ✅   | ✅         | ✅              | ✅                  |
| FLAC | ✅   | ✅         | ✅              | ✅                  |
| M4A / AAC | ✅ | ✅      | ✅              | ✅                  |
| WAV  | ✅   | ✅         | ➖              | ✅                  |
| OGG  | ✅   | ✅         | ➖              | ✅                  |

---

## 📜 개발 백서

👉 [WHITEPAPER.md](./WHITEPAPER.md) 에서 기획 배경과 트러블슈팅 기록을 확인하세요.

---

## 📄 라이선스 (License)

이 프로젝트는 **[GNU General Public License v3.0 (GPL-3.0)](./LICENSE)** 라이선스 하에 배포됩니다.

| 라이브러리 | 용도 | 라이선스 |
|---|---|---|
| [Flask](https://flask.palletsprojects.com/) / Werkzeug / Jinja2 | 백엔드 웹 서버 | BSD-3-Clause |
| [Mutagen](https://mutagen.readthedocs.io/) | 오디오 메타데이터·커버 읽기/쓰기 | GPL-2.0-or-later |
| [Pillow](https://python-pillow.org/) | 이미지 검증·리사이징 | MIT-CMU |
| [ColorThief](https://github.com/fengsp/color-thief-py) | 앨범 아트 대표 색상 추출 | BSD-2-Clause |
| [python-qrcode](https://github.com/lincolnloop/python-qrcode) | 오프라인 Wi-Fi 접속 QR 생성 | BSD-3-Clause |
| [pystray](https://github.com/moses-palmer/pystray) | 크로스플랫폼 시스템 트레이 | LGPL-3.0-or-later |

---

<div align="center">
  <sub>Built with ❤️ — Flask · SQLite · Web Audio API · PWA · Vanilla JS</sub>
</div>
