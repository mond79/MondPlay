# 🎵 Mond Play — Premium Local Music Player

> "방치된 로컬 음원 폴더에 Spotify와 Apple Music의 영혼을 불어넣다."

### ⬇️ 원클릭 다운로드 (Windows · macOS · Python 설치 불필요)
- **Windows 설치파일:** [최신 릴리스 다운로드 (MondPlay_Setup.exe)](https://github.com/mond79/MondPlay/releases/latest) *(개인 서명 미포함 — Windows PC 보호 창이 뜨면 **`추가 정보` → `실행`**)*
- **macOS 앱:** [최신 릴리스에서 `MondPlay_macOS.zip` 다운로드](https://github.com/mond79/MondPlay/releases/latest) *(처음 실행 시 **`우클릭` → `열기`**)*
- **트레이 아이콘 지원:** Windows 시계 옆 시스템 트레이 / macOS 상단 메뉴바에서 브라우저 다시 열기·모바일 주소 복사·완전 종료를 바로 제어할 수 있습니다.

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

### 📱 크로스 디바이스 & 통계
| 기능 | 설명 |
|------|------|
| 📱 **모바일·아이패드 최적화 & PWA 설치** | 1024px 태블릿(iPad Pro/Air)까지 터치 시킹·풀스크린 좌우 스와이프 곡 전환 지원, 홈 화면 독립 앱(PWA) 설치 가능 |
| 📷 **같은 Wi-Fi QR 코드 원클릭 접속** | PC 사이드바/설정에서 로컬 IP 자동 감지 오프라인 QR 코드 표시 — 폰·아이패드 카메라로 찍어 즉시 접속 |
| 📊 **청취 통계 대시보드 & 연말 결산 (Wrapped)** | 순수 CSS 차트(탑 아티스트·베스트 트랙·장르 도넛·최근 7일 활동) 및 Spotify Wrapped 스타일 스토리 리캡 |
| ⌨️ **OS 미디어 세션 & 글로벌 단축키** | 키보드 물리 미디어 키 연동 및 `Space`, `←/→`, `Shift+←/→`, `↑/↓`, `M`, `R`, `S`, `F`, `Ctrl+F`, `?` 단축키 |
| 🌐 **4개 국어 다국어 지원 (한·영·일·중)** | **한국어 · English · 日本語 · 简体中文** 실시간 전환 및 브라우저·OS 언어 자동 감지 — 웹 화면과 시스템 트레이 메뉴까지 새로고침 없이 즉시 반영 |
| 🔄 **인앱 자동 업데이트 (SHA-256 무결성 검증)** | 설정 창에서 최신 GitHub Releases 자동 확인·릴리스 노트 미리보기·`SHA256SUMS.txt` 해시 검증 후 Windows 원클릭 자동 업그레이드(macOS 안전 다운로드) 지원 |
| 🔒 **로컬·LAN 보안 설계** | 동일 출처(Same-Origin)/CSRF 차단, PC 파일 탐색·초기화·업데이트 설치 API `localhost` 격리, SQL 컬럼 화이트리스트, 오디오 확장자·이미지 업로드 검증 및 Stored XSS 방어 |
| 💿 **Windows · macOS 설치 패키지 지원** | `PyInstaller` + `Inno Setup` + GitHub Actions 자동 빌드·스모크 테스트 및 OS별 표준 사용자 데이터 경로 격리 |

---

## 🛠️ 기술 스택

**Backend**
- `Python 3.11+` + `Flask 3.0` (Same-Origin/CSRF 방어, 로컬 관리 API 격리, 경량 폴더 자동 감시 스레드)
- `SQLite3` (WAL 모드) — 라이브러리·플레이리스트·아티스트 Bio·통계·설정 관리
- `Mutagen` — MP3/FLAC/M4A/WAV/OGG 메타데이터 읽기/쓰기 및 CP949 자동 복구
- `Pillow` & `ColorThief` — 앨범 아트·아티스트 프로필 검증/리사이징 캐싱 및 대표 색상 추출
- `qrcode` — 오프라인 로컬 네트워크 접속용 QR 코드 즉시 생성
- 무료 오픈 API 연동 — `lrclib.net`(싱크 가사), `iTunes Search API`(600×600 커버·태그), `Deezer Artist API`(1000×1000 아티스트 프로필)

**Frontend**
- Vanilla `JavaScript` (ES6+) — 13개 기능 모듈(`i18n` 포함)로 깔끔하게 분리
- `Web Audio API` — 10밴드 EQ + 노멀라이저 + 곡별 GainNode + 60fps 오디오 비주얼라이저
- `Document Picture-in-Picture API` & `Media Session API` — 미니 플레이어 및 OS 미디어 키 통합
- `PWA` (`manifest.json` + Network-First `service-worker.js`) — 데스크톱·모바일 독립 앱 설치
- Vanilla `CSS` — Glassmorphism + Dynamic Color System + 1024px 태블릿·모바일 반응형

---

## 🚀 설치 및 실행

### 요구사항
- Python 3.11 이상
- pip

### 1. 저장소 클론

```bash
git clone https://github.com/mond79/MondPlay.git
cd MondPlay
```

### 2. 의존성 설치

```bash
pip install -r requirements.txt
```

### 3. 실행

**Windows (간편 실행)**
```
run.bat 파일을 더블클릭
```

**macOS / Linux (원클릭 실행)**
```bash
chmod +x run.sh
./run.sh
```

**또는 터미널에서 직접 실행 (전 OS 공통)**
```bash
python launcher.py
# 개발 서버 모드: python app.py
```

### 4. PC 및 모바일 접속

- **PC 브라우저:** `http://localhost:5000` (주소창 우측 **앱 설치** 버튼으로 독립 PWA 앱 설치 가능)
- **아이폰 / 아이패드:** PC 화면 좌측 하단 **`폰/아이패드 연결`** 버튼 클릭 → 카메라로 **QR 코드** 스캔 (같은 Wi-Fi 환경)

---

## 📁 프로젝트 구조

```
MondPlay/
├── app.py                  # Flask 서버, REST API, 자동 감시, 건강 검진, iTunes/Deezer 매칭, 업로드, QR 생성
├── database.py             # SQLite3 DB 관리, 한글 초성/가사 스마트 검색
├── music_scanner.py        # 음원 스캐너, CP949/Latin-1 한글 자동 복원, 커버 캐시
├── tag_writer.py           # Mutagen 기반 실제 오디오 파일 태그·커버 쓰기 엔진
├── launcher.py             # Windows exe 패키징용 런처 (포트 탐색, AppData 경로, Wi-Fi 허용)
├── MondPlay.spec           # PyInstaller 빌드 설정
├── installer.iss           # Inno Setup Windows 설치 마법사 스크립트
├── requirements.txt
├── run.bat                 # Windows 원클릭 실행 스크립트
├── static/
│   ├── manifest.json       # PWA 웹 앱 매니페스트
│   ├── service-worker.js   # Network-First PWA 서비스 워커
│   ├── img/                # PWA 앱 아이콘 (192px, 512px, Apple Touch Icon)
│   ├── css/
│   │   ├── style.css           # 메인 디자인 시스템, 시네마틱 풀스크린, 모바일/태블릿 반응형
│   │   ├── player.css          # 하단 플레이어 바 스타일
│   │   ├── dialog.css          # 모달 다이얼로그 스타일
│   │   └── context-menu.css    # 우클릭 메뉴 스타일
│   └── js/
│       ├── app.js          # 앱 초기화, 드래그 앤 드롭 업로드, QR 연결, 건강 검진, 자동 감시, 테마 설정
│       ├── player.js       # 재생 엔진 (크로스페이드, LRC 싱크, 곡별 옵션, 터치/스와이프, 단축키)
│       ├── library.js      # 노래·앨범·아티스트 뷰, 아티스트 프로필 자동 매칭, 다중 선택, Lazy Load
│       ├── equalizer.js    # Web Audio API 10밴드 EQ(21 프리셋), 노멀라이저, 곡별 GainNode
│       ├── visualizer.js   # Apple Music 스타일 시네마틱 풀스크린(가사·60fps 스펙트럼·대기열)
│       ├── mini-player.js  # Document PiP 독립 미니 플레이어
│       ├── color-theme.js  # 3종 화면 테마(다크/OLED/라이트) & 포인트 컬러·동적 커버 추출 엔진
│       ├── playlist.js     # 플레이리스트 CRUD 및 드래그 정렬
│       ├── song-info.js    # 6탭 노래 정보 편집기 + iTunes 자동 매칭 미리보기/되돌리기
│       ├── stats.js        # 청취 통계 대시보드
│       ├── wrapped.js      # 연말 결산 (Wrapped) 스토리 뷰
│       └── context-menu.js # 단일/다중 선택 우클릭 컨텍스트 메뉴
├── templates/
│   └── index.html          # 단일 페이지 앱 (SPA)
├── data/                   # SQLite DB, 커버 캐시, 아티스트 이미지, uploads/ (자동 생성)
└── WHITEPAPER.md           # 프로젝트 개발 백서 (1차~21차 진화 및 트러블슈팅 기록)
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

이 프로젝트의 기획 배경, 1차부터 21차까지의 진화 과정, 그리고 AudioContext 보안 샌드박스 우회·60fps 캔버스 최적화·ES6 `const` 전역 참조 함정·CP949 한글 태그 복구·오픈소스 공개 전 자체 보안 감사까지 실제로 부딪힌 기술적 도전과 해결 과정을 상세히 기록한 문서입니다.

👉 [WHITEPAPER.md](./WHITEPAPER.md) 에서 확인하세요.

---

## 📄 라이선스 (License)

이 프로젝트는 **[GNU General Public License v3.0 (GPL-3.0)](./LICENSE)** 라이선스 하에 배포됩니다.

- 누구나 무료로 사용·수정·공유할 수 있으며, 수정본을 재배포할 경우 동일한 GPL-3.0 라이선스로 소스를 공개해야 합니다.
- 본 소프트웨어는 무보증("AS IS")으로 제공됩니다.

### 주요 오픈소스 라이브러리 고지
| 라이브러리 | 용도 | 라이선스 |
|---|---|---|
| [Flask](https://flask.palletsprojects.com/) / Werkzeug / Jinja2 | 백엔드 웹 서버 | BSD-3-Clause |
| [Mutagen](https://mutagen.readthedocs.io/) | 오디오 메타데이터·커버 읽기/쓰기 | GPL-2.0-or-later |
| [Pillow](https://python-pillow.org/) | 이미지 검증·리사이징 | MIT-CMU |
| [ColorThief](https://github.com/fengsp/color-thief-py) | 앨범 아트 대표 색상 추출 | BSD-2-Clause |
| [python-qrcode](https://github.com/lincolnloop/python-qrcode) | 오프라인 Wi-Fi 접속 QR 생성 | BSD-3-Clause |

---

<div align="center">
  <sub>Built with ❤️ — Flask · SQLite · Web Audio API · PWA · Vanilla JS</sub>
</div>
