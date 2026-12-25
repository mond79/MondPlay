<div align="center">

# 🎵 Mond Play — Premium Local Music Player

**Give your local MP3 & FLAC library the soul of Spotify and Apple Music.**

[![Latest Release](https://img.shields.io/github/v/release/mond79/MondPlay?style=flat-square&color=fc3c44)](https://github.com/mond79/MondPlay/releases/latest)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg?style=flat-square)](./LICENSE)
[![Platform](https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-555555?style=flat-square)](https://github.com/mond79/MondPlay/releases/latest)
[![Languages](https://img.shields.io/badge/UI%20Languages-EN%20%7C%20KO%20%7C%20JA%20%7C%20ZH-22c55e?style=flat-square)](#-key-features)

**🌐 English** · **[한국어](./README.ko.md)** · **[日本語](./README.ja.md)** · **[简体中文](./README.zh-CN.md)**

</div>

---

### ⬇️ One-Click Download (Windows · macOS · No Python Required)

- **Windows Installer:** [Download Latest (`MondPlay_Setup.exe`)](https://github.com/mond79/MondPlay/releases/latest)
  - *Unsigned open-source installer — if Windows SmartScreen appears, click **`More info` → `Run anyway`**.*
- **macOS App:** [Download Latest (`MondPlay_macOS.zip`)](https://github.com/mond79/MondPlay/releases/latest)
  - *First launch on macOS 15+: if Gatekeeper blocks it, click **`Done`** → **`System Settings` → `Privacy & Security` → `Open Anyway`** (or run `xattr -cr MondPlay.app` in Terminal).*
- **System Tray & Auto-Quit:** Control Mond Play from the Windows system tray or macOS menu bar. Automatically shuts down 10 seconds after all browser tabs are closed (configurable in Settings & tray menu).
- **In-App Auto-Update:** Check for new releases right inside Settings with automatic **`SHA256SUMS.txt`** integrity verification.

---

Most desktop local music players feel dated or lack seamless mobile access, while modern streaming apps like Spotify and Apple Music don't let you truly own and organize your local MP3/FLAC collection.

**Mond Play** bridges that gap — combining **Web Audio API**, **Document Picture-in-Picture API**, **PWA**, **LRC Synced Lyrics**, and **iTunes / Deezer metadata matching** into a lightweight, self-hosted local music player that feels native on PC, iPad, and iPhone.

---

## 📸 Screenshots

| Cinematic Fullscreen · Visualizer | Light Mode Main Library |
| :---: | :---: |
| ![Visualizer](images/visualizer.png) | ![Main Light UI](images/main-light.png) |
| **Cinematic Lyrics + 60fps Spectrum** | **3 Themes · 6 Accent Colors · Wi-Fi QR** |
| ![Lyrics Fullscreen](images/lyrics-fullscreen.png) | ![Themes & Settings](images/themes-settings.png) |

<details>
<summary>📷 More screenshots: Dark Mode · Mini Player (PiP) · Listening Stats</summary>

| Dark Mode Main (Glassmorphism) | Focus Lyrics Mode (LRC Sync) |
| :---: | :---: |
| ![Main Dark UI](images/main-ui.png) | ![Lyrics](images/lyrics.png) |
| **Floating Mini Player (Document PiP)** | **Listening Stats Dashboard** |
| ![PiP](images/pip.png) | ![Stats](images/stats.png) |

</details>

---

## ✨ Key Features

### 🎧 Audio Engine & Playback
| Feature | Description |
|---------|-------------|
| 🎵 **Lossless Local Streaming** | HTTP Range streaming with instant seeking for **MP3, FLAC, M4A, AAC, WAV, and OGG** |
| 🎛️ **10-Band Equalizer** | Web Audio API `BiquadFilterNode` with 21 presets, live manual sliders, and **per-track EQ auto-switching** |
| 🔊 **Normalization & Crossfade** | `DynamicsCompressorNode` loudness leveling, **0–8s smart crossfade**, and smooth 0.3s soft play/pause |
| ⚙️ **Per-Track Playback Options** | Custom start/stop trim, remember playback position, skip when shuffling, and `-100% ~ +100%` per-track volume trim |
| 🌙 **Sleep Timer** | 15m–2h countdown with 30-second gentle fade-out + **"End of current track"** option |

### 🎬 Cinematic Experience & Lyrics
| Feature | Description |
|---------|-------------|
| 🎬 **Apple Music-Style Fullscreen (`F`)** | Unified 3-mode stage: large album art, live synced lyrics, queue, and **60fps dynamic spectrum visualizer** |
| 🎤 **Synced LRC Lyrics & Offset** | Auto-fetch via `lrclib.net`, GPU-accelerated focus blur, click-to-seek lines, and per-track `±0.1s / ±0.5s` sync offset |
| 🎨 **3 Themes & 6 Accent Colors** | Instant switching between **Dark, OLED Pure Black, and Light** + dynamic album-art color extraction or 5 fixed accents |
| ✨ **Artist Photo Auto-Matching** | Automatic 1000×1000 artist portraits (single or bulk fill for missing photos while preserving custom uploads) |
| 📺 **Floating Mini Player (PiP)** | Document Picture-in-Picture mini player that stays above your other desktop windows |

### 🗂️ Smart Library Management
| Feature | Description |
|---------|-------------|
| 📎 **Drag & Drop + Wireless Upload** | Drop audio files anywhere on desktop or upload wirelessly from phone/iPad (SHA-256 deduplication) |
| 👀 **Real-Time Folder Auto-Watch** | Automatically detects added or removed tracks in watched folders (protects library if an external drive is unplugged) |
| 🩺 **Library Health Check** | Finds **duplicates** (recommends highest bitrate to keep), **ghost tracks**, and **missing covers/tags** — cleans safely without deleting PC files |
| ✨ **One-Click HD Cover & Tag Match** | Fetches 600×600 official album artwork & metadata from iTunes Search API with **preview & undo** |
| 🔤 **Legacy Encoding Auto-Repair** | Automatically fixes garbled legacy `CP949 / Latin-1` tags on scan/upload + one-click bulk UTF-8 repair |
| 🔍 **Instant Search (Title · Artist · Lyrics)** | Search by title, artist, lyric snippet, or Korean initial consonants |
| ✏️ **6-Tab ID3 Metadata Editor** | Edit details, artwork, LRC lyrics, playback options, sorting, and file specs — writes directly back to audio files |

### 🌐 Global, Multi-Device & Security
| Feature | Description |
|---------|-------------|
| 🌐 **4 UI & Tray Languages** | **English, 한국어, 日本語, 简体中文** with browser/OS auto-detection — switches UI and system tray instantly without reload |
| 🔄 **In-App Auto-Update** | Checks GitHub Releases in Settings, verifies **`SHA256SUMS.txt`**, and auto-upgrades on Windows (safe Finder download on macOS) |
| 📷 **Same Wi-Fi QR + 6-Digit PIN** | Offline QR code with automatic session token for iPhone/iPad (PWA + lock-screen background playback); manual LAN entry requires a 6-digit PIN (5-attempt lockout, toggleable in Settings) |
| 📊 **Listening Stats & Year Wrapped** | Top artists, top tracks, genre chart, 7-day activity, and Spotify Wrapped-style story recap |
| ⌨️ **Media Keys & Global Shortcuts** | OS hardware media keys + `Space`, `←/→`, `Shift+←/→`, `↑/↓`, `M`, `R`, `S`, `F`, `Ctrl+F`, `?` |
| 🔒 **Local-First Security** | Localhost-exempt + LAN QR token & 6-digit PIN lock, Same-Origin/CSRF checks, localhost isolation for admin/updater APIs, SQL allowlists, Pillow image re-encoding, and XSS hardening |

---

## 🛠️ Tech Stack

- **Backend:** Python 3.11+, Flask 3.0, SQLite3 (WAL), Mutagen, Pillow, ColorThief, qrcode, pystray
- **Frontend:** Vanilla JavaScript (13 modular ES6 files, zero heavy build step), Web Audio API, Document PiP API, Media Session API, PWA Service Worker
- **Keyless Free APIs:** `lrclib.net` (synced lyrics), `iTunes Search API` (HD artwork & metadata), `Deezer API` (artist portraits)

---

## 🚀 Run from Source (Windows / macOS / Linux)

```bash
git clone https://github.com/mond79/MondPlay.git
cd MondPlay
pip install -r requirements.txt
```

- **Windows:** `python launcher.py` (or double-click `run.bat`)
- **macOS / Linux:** `chmod +x run.sh && ./run.sh` (or `python3 launcher.py`)
- **Open in Browser:** `http://localhost:5000`
- **Phone / iPad:** Click **`Phone / iPad Connect`** in the bottom-left sidebar and scan the QR code on the same Wi-Fi (or enter the 6-digit PIN).

### 🐳 Run with Docker Compose

```bash
cp .env.example .env
# Edit docker-compose.yml to mount your music folder (./music:/music:ro)
docker compose up -d
```

- Set `MONDPLAY_PUBLIC_URL=http://<YOUR_LAN_IP>:5000` so the mobile QR code points to your host LAN IP.
- Set `MONDPLAY_PIN=123456` for a custom PIN, or check `docker logs mondplay` for the auto-generated 6-digit PIN.
- Music folders are mounted read-only (`:ro`) by default to keep your audio library safe; database and cache persist in `./data`.

---

## 🎵 Supported Formats

| Format | Playback | Tag Editing | Embedded Artwork | Auto Encoding Repair |
|--------|:--------:|:-----------:|:----------------:|:--------------------:|
| MP3 | ✅ | ✅ | ✅ | ✅ |
| FLAC | ✅ | ✅ | ✅ | ✅ |
| M4A / AAC | ✅ | ✅ | ✅ | ✅ |
| WAV | ✅ | ✅ | ➖ | ✅ |
| OGG | ✅ | ✅ | ➖ | ✅ |

---

## 📜 Development Whitepaper

Detailed engineering notes covering architecture evolution, AudioContext sandbox handling, 60fps canvas optimization, and security audits (in Korean):

👉 [WHITEPAPER.md](./WHITEPAPER.md)

---

## 📄 License

Distributed under the **[GNU General Public License v3.0 (GPL-3.0)](./LICENSE)**.

| Library | Purpose | License |
|---|---|---|
| [Flask](https://flask.palletsprojects.com/) / Werkzeug / Jinja2 | Backend web server | BSD-3-Clause |
| [Mutagen](https://mutagen.readthedocs.io/) | Audio metadata & cover read/write | GPL-2.0-or-later |
| [Pillow](https://python-pillow.org/) | Image validation & resizing | MIT-CMU |
| [ColorThief](https://github.com/fengsp/color-thief-py) | Dominant cover color extraction | BSD-2-Clause |
| [python-qrcode](https://github.com/lincolnloop/python-qrcode) | Offline Wi-Fi QR code generation | BSD-3-Clause |
| [pystray](https://github.com/moses-palmer/pystray) | Cross-platform system tray icon | LGPL-3.0-or-later |

---

<div align="center">
  <sub>Built with ❤️ — Flask · SQLite · Web Audio API · PWA · Vanilla JS</sub>
</div>
