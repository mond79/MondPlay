# 🎵 Mond Play — Premium Local Music Player

> "방치된 로컬 음원 폴더에 Spotify와 Apple Music의 영혼을 불어넣다."

기존의 데스크톱 로컬(MP3) 플레이어들은 대부분 디자인이 올드하거나 모바일 연동이 불편했습니다. 반면 아름다운 경험을 제공하는 최신 스트리밍 앱(Spotify, Apple Music)들은 내 하드디스크에 있는 음원을 자유롭게 관리해주지 못합니다.

이 프로젝트는 **"왜 로컬 음원을 들을 때는 최신 상용 앱 수준의 아름다운 UI, 감성적인 가사 경험, 모바일 편의성을 포기해야 할까?"** 라는 질문에서 출발했습니다.

Web Audio API, Document Picture-in-Picture API, PWA(Service Worker), iTunes Search API 등 최신 웹·백엔드 기술을 한계까지 끌어올려, PC·아이패드·아이폰 어디서나 상용 앱 수준의 감상 경험을 제공하는 **풀스택 프리미엄 로컬 뮤직 플레이어**입니다.

---

## 📸 스크린샷 및 데모 (Screenshots)

| 메인 플레이어 (Glassmorphism) | 집중 가사 모드 (LRC Sync) |
| :---: | :---: |
| ![Main UI](images/main-ui.png) | ![Lyrics](images/lyrics.png) |
| **미니 플레이어 (PiP API)** | **감상 통계 대시보드 (Stats)** |
| ![PiP](images/pip.png) | ![Stats](images/stats.png) |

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
| 🎨 **Dynamic Color Extraction** | 재생 중인 앨범 커버의 핵심 색상을 실시간 추출해 앱 전체 배경·강조색·스펙트럼 테마에 동적 반영 |
| 📺 **독립형 미니 플레이어 (PiP API)** | Document Picture-in-Picture 신기술로 브라우저 밖 모니터 구석에 독립 미니 플레이어 상주 |

### 🗂️ 스마트 라이브러리 & 로컬 음원 관리
| 기능 | 설명 |
|------|------|
| 📎 **드래그 앤 드롭 & 무선 파일 첨부** | PC 창 어디든 음악 파일을 끌어다 놓거나 모바일 파일 앱에서 무선 업로드 (SHA-256 중복 방지, `.musicignore` 자동 복원) |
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
| 💿 **Windows 설치 패키지 지원** | `PyInstaller` + `Inno Setup` 기반 exe 패키징 및 `%APPDATA%\MondPlay` 사용자 데이터 안전 격리 |

---

## 🛠️ 기술 스택

**Backend**
- `Python 3.11+` + `Flask 3.0` + `Flask-CORS`
- `SQLite3` (WAL 모드) — 라이브러리·플레이리스트·아티스트 Bio·통계 관리
- `Mutagen` — MP3/FLAC/M4A/WAV/OGG 메타데이터 읽기/쓰기 및 CP949 자동 복구
- `Pillow` & `ColorThief` — 앨범 아트 리사이징 캐싱 및 대표 색상 추출
- `qrcode` — 오프라인 로컬 네트워크 접속용 QR 코드 즉시 생성

**Frontend**
- Vanilla `JavaScript` (ES6+) — 12개 기능 모듈로 깔끔하게 분리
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
git clone https://github.com/mond79/MusicPlay.git
cd MusicPlay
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

**또는 터미널에서 직접 실행**
```bash
python app.py
```

**Windows 설치 런처 모드 (자동 포트 탐색 + 브라우저 자동 실행)**
```bash
python launcher.py
```

### 4. PC 및 모바일 접속

- **PC 브라우저:** `http://localhost:5000` (주소창 우측 **앱 설치** 버튼으로 독립 PWA 앱 설치 가능)
- **아이폰 / 아이패드:** PC 화면 좌측 하단 **`폰/아이패드 연결`** 버튼 클릭 → 카메라로 **QR 코드** 스캔 (같은 Wi-Fi 환경)

---

## 📁 프로젝트 구조

```
MusicPlay/
├── app.py                  # Flask 서버, REST API, iTunes 매칭, 파일 업로드, QR 생성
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
│       ├── app.js          # 앱 초기화, 전역 모듈 등록, 드래그 앤 드롭 업로드, QR 연결 모달
│       ├── player.js       # 재생 엔진 (크로스페이드, LRC 싱크, 곡별 옵션, 터치/스와이프, 단축키)
│       ├── library.js      # 노래·앨범·아티스트 뷰, 다중 선택, Lazy Load
│       ├── equalizer.js    # Web Audio API 10밴드 EQ(21 프리셋), 노멀라이저, 곡별 GainNode
│       ├── visualizer.js   # Apple Music 스타일 시네마틱 풀스크린(가사·60fps 스펙트럼·대기열)
│       ├── mini-player.js  # Document PiP 독립 미니 플레이어
│       ├── color-theme.js  # 앨범 커버 동적 컬러 테마 엔진
│       ├── playlist.js     # 플레이리스트 CRUD 및 드래그 정렬
│       ├── song-info.js    # 6탭 노래 정보 편집기 + iTunes 자동 매칭 미리보기/되돌리기
│       ├── stats.js        # 청취 통계 대시보드
│       ├── wrapped.js      # 연말 결산 (Wrapped) 스토리 뷰
│       └── context-menu.js # 단일/다중 선택 우클릭 컨텍스트 메뉴
├── templates/
│   └── index.html          # 단일 페이지 앱 (SPA)
├── data/                   # SQLite DB, 커버 캐시, 아티스트 이미지, uploads/ (자동 생성)
└── WHITEPAPER.md           # 프로젝트 개발 백서 (1차~17차 진화 및 트러블슈팅 기록)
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

이 프로젝트의 기획 배경, 1차부터 17차까지의 진화 과정, 그리고 AudioContext 보안 샌드박스 우회·60fps 캔버스 최적화·ES6 `const` 전역 참조 함정·CP949 한글 태그 복구까지 실제로 부딪힌 기술적 도전과 해결 과정을 상세히 기록한 문서입니다.

👉 [WHITEPAPER.md](./WHITEPAPER.md) 에서 확인하세요.

---

## 📄 라이선스

This project is for personal and educational use.

---

<div align="center">
  <sub>Built with ❤️ — Flask · SQLite · Web Audio API · PWA · Vanilla JS</sub>
</div>
