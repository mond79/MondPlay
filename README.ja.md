<div align="center">

# 🎵 Mond Play — プレミアム・ローカルミュージックプレイヤー

**手元の MP3・FLAC ライブラリに、Spotify や Apple Music のような没入体験を。**

[![Latest Release](https://img.shields.io/github/v/release/mond79/MondPlay?style=flat-square&color=fc3c44)](https://github.com/mond79/MondPlay/releases/latest)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg?style=flat-square)](./LICENSE)
[![Platform](https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-555555?style=flat-square)](https://github.com/mond79/MondPlay/releases/latest)
[![Languages](https://img.shields.io/badge/UI%20Languages-EN%20%7C%20KO%20%7C%20JA%20%7C%20ZH-22c55e?style=flat-square)](#-主な機能)

**[English](./README.md)** · **[한국어](./README.ko.md)** · **🌐 日本語** · **[简体中文](./README.zh-CN.md)**

</div>

---

### ⬇️ ワンクリックダウンロード（Windows · macOS · Python 不要）

- **Windows インストーラー:** [最新版をダウンロード (`MondPlay_Setup.exe`)](https://github.com/mond79/MondPlay/releases/latest)
  - *個人署名なしのオープンソース版のため、Windows SmartScreen が表示された場合は **`詳細情報` → `実行`** をクリックしてください。*
- **macOS アプリ:** [最新版をダウンロード (`MondPlay_macOS.zip`)](https://github.com/mond79/MondPlay/releases/latest)
  - *macOS 15 以降の初回起動時にブロックされた場合は **`完了`** → **`システム設定` → `プライバシーとセキュリティ` → `このまま開く`**（またはターミナルで `xattr -cr MondPlay.app`）。*
- **システムトレイ & 自動終了:** Windows システムトレイ / macOS メニューバーからブラウザ起動・モバイル URL コピー・終了をすぐ操作でき、全ウィンドウを閉じると 10 秒後に自動終了します（設定・トレイで ON/OFF 可能）。
- **アプリ内自動アップデート:** 設定画面から GitHub Releases の最新版を自動確認し、**`SHA256SUMS.txt`** 整合性検証付きで安全にアップデートできます。

---

従来のローカル音楽プレイヤーはデザインが古かったりモバイル連携が不便なものが多く、一方で Spotify や Apple Music のような最新ストリーミングアプリは手元の MP3・FLAC ファイルを自由に管理できません。

**Mond Play** は **Web Audio API**・**Document Picture-in-Picture API**・**PWA**・**LRC 同期歌詞**・**iTunes / Deezer メタデータ自動取得**を組み合わせ、PC・iPad・iPhone のどこでも商用アプリ並みの体験を提供する軽量セルフホスト型ローカルミュージックプレイヤーです。

---

## 📸 スクリーンショット

| シネマティック全画面・ビジュアライザー | ライトモード メインライブラリ |
| :---: | :---: |
| ![Visualizer](images/visualizer.png) | ![Main Light UI](images/main-light.png) |
| **シネマティック歌詞 + 60fps スペクトラム** | **3種テーマ・アクセントカラー・Wi-Fi QR** |
| ![Lyrics Fullscreen](images/lyrics-fullscreen.png) | ![Themes & Settings](images/themes-settings.png) |

<details>
<summary>📷 もっと見る：ダークモード・ミニプレイヤー (PiP)・再生統計</summary>

| ダークモード メイン (Glassmorphism) | 集中歌詞モード (LRC Sync) |
| :---: | :---: |
| ![Main Dark UI](images/main-ui.png) | ![Lyrics](images/lyrics.png) |
| **独立ミニプレイヤー (Document PiP)** | **再生統計ダッシュボード (Stats)** |
| ![PiP](images/pip.png) | ![Stats](images/stats.png) |

</details>

---

## ✨ 主な機能

### 🎧 オーディオエンジン & 再生体験
| 機能 | 説明 |
|------|------|
| 🎵 **高音質ローカルストリーミング** | HTTP Range による高速シーク対応。**MP3 / FLAC / M4A / AAC / WAV / OGG** 全形式をサポート |
| 🎛️ **10バンドイコライザー** | Web Audio API `BiquadFilterNode` による 21 種プリセット・リアルタイム手動調整＋**曲別 EQ 自動適用** |
| 🔊 **音量ノーマライズ & クロスフェード** | `DynamicsCompressorNode` 音量均一化、**0〜8秒スマートクロスフェード**、滑らかな 0.3 秒ソフト再生/一時停止 |
| ⚙️ **曲別の精密再生オプション** | 開始/停止位置の指定、再生位置の記憶、シャッフル時のスキップ、`-100% ~ +100%` の曲別音量補正 |
| 🌙 **スリープタイマー** | 15分〜2時間タイマー（残り 30 秒で緩やかにフェードアウト）＋ **「現在の曲の終了時」** オプション |

### 🎬 シネマティック鑑賞 & 歌詞 UX
| 機能 | 説明 |
|------|------|
| 🎬 **Apple Music 風シネマティック全画面 (`F`)** | 大型ジャケット・リアルタイム LRC 歌詞・再生キュー・**60fps 動的スペクトラムビジュアライザー**の 3 モード統合 |
| 🎤 **同期歌詞 (LRC) & 同期微調整** | `lrclib.net` 自動取得、GPU フォーカスブラー、歌詞行クリックでシーク、曲別 `±0.1s / ±0.5s` オフセット保存 |
| 🎨 **3種テーマ & 6種アクセントカラー** | **ダーク・OLED ピュアブラック・ライト**を即時切替＋ジャケット連動カラー抽出または固定アクセント 5 種 |
| ✨ **アーティスト写真自動マッチング** | iTunes 公式英語名マッピング + Deezer 1000×1000 プロフィール API で個別取得＆未設定アーティストを一括補完（手動画像は保持） |
| 📺 **フローティング・ミニプレイヤー (PiP)** | Document Picture-in-Picture API により他ウィンドウの前面に常駐する独立ミニプレイヤー |

### 🗂️ スマートライブラリ管理
| 機能 | 説明 |
|------|------|
| 📎 **ドラッグ＆ドロップ & ワイヤレス追加** | PC 画面へのドラッグ＆ドロップやスマホからのワイヤレスアップロードに対応（SHA-256 重複防止） |
| 👀 **フォルダのリアルタイム自動監視** | 登録フォルダ内の追加・削除を手動スキャンなしで自動同期（外付けドライブ切断時は既存曲を保護） |
| 🩺 **ライブラリ健康診断 & 安全整理** | **重複曲**（高音質ファイルの維持を推奨）、**リンク切れ曲**、**画像・タグ不足曲**を診断し、元ファイルを削除せず安全に整理 |
| ✨ **ワンクリック高画質ジャケット＆タグ取得** | iTunes Search API から 600×600 公式アートワークと曲情報を自動検索（**プレビュー＆元に戻す**安全機能付き） |
| 🔤 **文字化けタグ自動修復** | 旧形式 MP3 の `CP949 / Latin-1` 文字化けを自動修復＋設定からライブラリ全体を一括 UTF-8 変換 |
| 🔍 **高速検索（曲名・アーティスト・歌詞）** | 曲名・アーティスト名・歌詞フレーズ・韓国語初声による横断検索 |
| ✏️ **6タブ ID3 メタデータエディタ** | 詳細・アートワーク・LRC 歌詞・再生オプション・読み・ファイル情報を編集し、音声ファイルへ即時書き込み |

### 🌐 グローバル・マルチデバイス & セキュリティ
| 機能 | 説明 |
|------|------|
| 🌐 **4言語 UI & システムトレイ対応** | **日本語・English・한국어・简体中文**をブラウザ/OS から自動検出、リロードなしで UI とトレイメニューを即時切替 |
| 🔄 **アプリ内自動アップデート** | 設定画面で GitHub Releases を自動確認、**`SHA256SUMS.txt`** 整合性検証後に Windows は自動アップグレード（macOS は Downloads 保存＋Finder 表示） |
| 📷 **同じ Wi-Fi の QR 自動認証 & 6桁 PIN ロック** | オフライン QR 読み取りで自動ログイン（ロック画面バックグラウンド再生・PWA 対応）。URL 直接アクセス時は 6 桁 PIN で保護（5回誤入力で5分ロック・設定で LAN 接続 ON/OFF 可） |
| 📊 **再生統計 & 年間まとめ (Wrapped)** | トップアーティスト・トップトラック・ジャンル分布・直近 7 日間チャート＋ストーリー形式の年間リキャップ |
| ⌨️ **メディアキー & グローバルショートカット** | 物理メディアキー＋ `Space`, `←/→`, `Shift+←/→`, `↑/↓`, `M`, `R`, `S`, `F`, `Ctrl+F`, `?` に対応 |
| 🔒 **ローカル優先セキュリティ設計** | Same-Origin/CSRF 防御、PC ファイル参照・初期化・更新 API の `localhost` 隔離、SQL ホワイトリスト、Pillow 画像再エンコード、XSS 対策 |

---

## 🛠️ 技術スタック

- **Backend:** Python 3.11+, Flask 3.0, SQLite3 (WAL), Mutagen, Pillow, ColorThief, qrcode, pystray
- **Frontend:** Vanilla JavaScript（13 モジュール構成・ビルド不要）, Web Audio API, Document PiP API, Media Session API, PWA Service Worker
- **無料オープン API（キー不要）:** `lrclib.net`（同期歌詞）, `iTunes Search API`（高画質ジャケット・タグ）, `Deezer API`（アーティスト写真）

---

## 🚀 ソースコードから実行（Windows / macOS / Linux）

```bash
git clone https://github.com/mond79/MondPlay.git
cd MondPlay
pip install -r requirements.txt
```

- **Windows:** `python launcher.py`（または `run.bat` をダブルクリック）
- **macOS / Linux:** `chmod +x run.sh && ./run.sh`（または `python3 launcher.py`）
- **ブラウザで開く:** `http://localhost:5000`
- **スマホ / iPad:** 画面左下の **`スマホ / iPad 接続`** から同じ Wi-Fi 上で QR コードを読み取ってください（6桁 PIN 対応）。

### 🐳 Docker Compose で実行
```bash
cp .env.example .env
# docker-compose.yml で音楽フォルダ (./music:/music:ro) を指定して起動
docker compose up -d
```
- `MONDPLAY_PUBLIC_URL=http://<ホストLAN_IP>:5000` を設定すると QR コードにホストアドレスが反映されます。`MONDPLAY_PIN` 未指定時は自動生成された 6 桁 PIN がログに出力されます。

---

## 🎵 対応フォーマット

| フォーマット | 再生 | タグ編集 | ジャケット埋込 | 文字化け自動修復 |
|------|:----:|:---------:|:--------------:|:----------------:|
| MP3 | ✅ | ✅ | ✅ | ✅ |
| FLAC | ✅ | ✅ | ✅ | ✅ |
| M4A / AAC | ✅ | ✅ | ✅ | ✅ |
| WAV | ✅ | ✅ | ➖ | ✅ |
| OGG | ✅ | ✅ | ➖ | ✅ |

---

## 📜 開発ホワイトペーパー

設計の背景、60fps キャンバス最適化、AudioContext サンドボックス対策、セキュリティ監査の詳細記録（韓国語）：

👉 [WHITEPAPER.md](./WHITEPAPER.md)

---

## 📄 ライセンス

**[GNU General Public License v3.0 (GPL-3.0)](./LICENSE)** のもとで配布されています。

| ライブラリ | 用途 | ライセンス |
|---|---|---|
| [Flask](https://flask.palletsprojects.com/) / Werkzeug / Jinja2 | バックエンド Web サーバー | BSD-3-Clause |
| [Mutagen](https://mutagen.readthedocs.io/) | オーディオメタデータ・画像読み書き | GPL-2.0-or-later |
| [Pillow](https://python-pillow.org/) | 画像検証・リサイズ | MIT-CMU |
| [ColorThief](https://github.com/fengsp/color-thief-py) | ジャケット代表色抽出 | BSD-2-Clause |
| [python-qrcode](https://github.com/lincolnloop/python-qrcode) | オフライン Wi-Fi QR コード生成 | BSD-3-Clause |
| [pystray](https://github.com/moses-palmer/pystray) | クロスプラットフォーム システムトレイ | LGPL-3.0-or-later |

---

<div align="center">
  <sub>Built with ❤️ — Flask · SQLite · Web Audio API · PWA · Vanilla JS</sub>
</div>
