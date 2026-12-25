<div align="center">

# 🎵 Mond Play — プレミアム・ローカルミュージックプレイヤー

**手元の MP3・FLAC ライブラリに、Spotify や Apple Music のような没入体験を。**

[![Latest Release](https://img.shields.io/github/v/release/mond79/MondPlay?style=flat-square&color=fc3c44)](https://github.com/mond79/MondPlay/releases/latest)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg?style=flat-square)](./LICENSE)
[![Platform](https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-555555?style=flat-square)](https://github.com/mond79/MondPlay/releases/latest)

**[English](./README.md)** · **[한국어](./README.ko.md)** · **🌐 日本語** · **[简体中文](./README.zh-CN.md)**

</div>

---

### ⬇️ ワンクリックダウンロード（Windows · macOS · Python 不要）

- **Windows インストーラー:** [最新版をダウンロード (`MondPlay_Setup.exe`)](https://github.com/mond79/MondPlay/releases/latest)
  - *個人署名なしのオープンソース版のため、Windows SmartScreen が表示された場合は **`詳細情報` → `実行`** をクリックしてください。*
- **macOS アプリ:** [最新版をダウンロード (`MondPlay_macOS.zip`)](https://github.com/mond79/MondPlay/releases/latest)
  - *macOS 15 以降の初回起動時にブロックされた場合は **`完了`** → **`システム設定` → `プライバシーとセキュリティ` → `このまま開く`**（またはターミナルで `xattr -cr MondPlay.app`）。*
- **システムトレイ & 自動終了:** トレイアイコンからブラウザ起動・モバイル URL コピー・終了を操作でき、全ウィンドウを閉じると 10 秒後に自動終了します（設定で ON/OFF 可能）。
- **アプリ内自動アップデート:** 設定画面から最新リリースを確認し、**`SHA256SUMS.txt`** 整合性検証付きで安全にアップデートできます。

---

## 📸 スクリーンショット

| シネマティック全画面・ビジュアライザー | ライトモード メインライブラリ |
| :---: | :---: |
| ![Visualizer](images/visualizer.png) | ![Main Light UI](images/main-light.png) |
| **同期歌詞 + 60fps スペクトラム** | **3種テーマ・アクセントカラー・Wi-Fi QR** |
| ![Lyrics Fullscreen](images/lyrics-fullscreen.png) | ![Themes & Settings](images/themes-settings.png) |

---

## ✨ 主な機能

- **🎵 高音質ローカル再生:** MP3 / FLAC / M4A / AAC / WAV / OGG 対応、HTTP Range ストリーミング
- **🎛️ 10バンドイコライザー & クロスフェード:** 21種プリセット・曲別 EQ 自動適用・音量ノーマライズ・0〜8秒クロスフェード・スリープタイマー
- **🎬 Apple Music 風シネマティック全画面 (`F`):** 同期歌詞（LRC 自動取得・±0.1s/±0.5s 同期微調整）、60fps スペクトラムビジュアライザー、再生キューを統合
- **🎨 3種テーマ & 6種アクセントカラー:** ダーク / OLED ブラック / ライトモード + ジャケット連動カラー
- **🗂️ スマートライブラリ管理:** ドラッグ＆ドロップ追加、フォルダリアルタイム自動監視、ライブラリ健康診断（重複・リンク切れ・タグ不足整理）、iTunes 高画質ジャケット＆タグ自動取得、Deezer アーティスト写真自動取得
- **🌐 4言語 UI & トレイ対応:** 日本語・English・한국어・简体中文（ブラウザ・OS 言語を自動検出、リロード不要で即時切替）
- **📱 同じ Wi-Fi のスマホ / iPad から QR 接続:** カメラで読み取るだけで即再生、PWA としてホーム画面に追加可能
- **🔒 ローカル優先セキュリティ:** Same-Origin/CSRF 防御、ローカル管理 API の `localhost` 隔離、`SHA-256` アップデート検証

---

## 🚀 ソースコードから実行

```bash
git clone https://github.com/mond79/MondPlay.git
cd MondPlay
pip install -r requirements.txt
```

- **Windows:** `python launcher.py`
- **macOS / Linux:** `chmod +x run.sh && ./run.sh`
- **ブラウザ:** `http://localhost:5000`

---

## 📄 ライセンス

**[GNU General Public License v3.0 (GPL-3.0)](./LICENSE)** のもとで公開されています。
