<div align="center">

# 🎵 Mond Play — 高品质本地音乐播放器

**为你硬盘中的 MP3 与 FLAC 曲库，注入 Spotify 与 Apple Music 般的沉浸体验。**

[![Latest Release](https://img.shields.io/github/v/release/mond79/MondPlay?style=flat-square&color=fc3c44)](https://github.com/mond79/MondPlay/releases/latest)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg?style=flat-square)](./LICENSE)
[![Platform](https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-555555?style=flat-square)](https://github.com/mond79/MondPlay/releases/latest)

**[English](./README.md)** · **[한국어](./README.ko.md)** · **[日本語](./README.ja.md)** · **🌐 简体中文**

</div>

---

### ⬇️ 一键下载（Windows · macOS · 无需安装 Python）

- **Windows 安装包:** [下载最新版本 (`MondPlay_Setup.exe`)](https://github.com/mond79/MondPlay/releases/latest)
  - *未签名开源安装包 — 若弹出 Windows SmartScreen 提示，请点击 **`更多信息` → `仍要运行`**。*
- **macOS 应用:** [下载最新版本 (`MondPlay_macOS.zip`)](https://github.com/mond79/MondPlay/releases/latest)
  - *macOS 15 及以上首次运行若弹出拦截提示，请点击 **`完成`** → **`系统设置` → `隐私与安全性` → `仍要打开`**（或在终端执行 `xattr -cr MondPlay.app`）。*
- **系统托盘与自动退出:** 支持系统托盘菜单快速打开、复制手机访问地址与退出，关闭全部窗口 10 秒后自动退出（可在设置中开关）。
- **应用内自动更新:** 在设置中一键检查 GitHub Releases，并通过 **`SHA256SUMS.txt`** 完整性校验后安全更新。

---

## 📸 界面预览

| 沉浸全屏 · 频谱可视化 | 浅色模式主曲库 |
| :---: | :---: |
| ![Visualizer](images/visualizer.png) | ![Main Light UI](images/main-light.png) |
| **动态同步歌词 + 60fps 频谱** | **3 种主题 · 强调色 · Wi-Fi 二维码** |
| ![Lyrics Fullscreen](images/lyrics-fullscreen.png) | ![Themes & Settings](images/themes-settings.png) |

---

## ✨ 核心功能

- **🎵 无损本地流式播放:** 支持 MP3 / FLAC / M4A / AAC / WAV / OGG，HTTP Range 秒速定位拖动
- **🎛️ 10 段均衡器与淡入淡出:** 21 种预设、单曲独立 EQ、音量均衡、0–8 秒智能淡入淡出、睡眠定时
- **🎬 Apple Music 风格沉浸全屏 (`F`):** 动态 LRC 同步歌词（自动搜索 + ±0.1s/±0.5s 微调）、60fps 实时频谱可视化、播放队列三合一
- **🎨 3 种外观主题 & 6 种强调色:** 深色 / OLED 纯黑 / 浅色模式 + 跟随专辑封面自动取色
- **🗂️ 智能本地曲库管理:** 拖放/无线添加音频、文件夹实时自动监控、曲库健康检查（重复曲目·失效文件·缺失标签）、iTunes 高清封面与标签自动匹配、Deezer 艺人头像自动补全
- **🌐 四国语言界面与托盘支持:** 简体中文、English、한국어、日本語，自动检测浏览器/系统语言，无需刷新即时切换
- **📱 局域网 Wi-Fi 二维码直连:** 同一 Wi-Fi 下手机/iPad 扫码即听，支持 PWA 添加到主屏幕
- **🔒 本地优先安全设计:** Same-Origin/CSRF 防护、敏感管理与更新接口仅限 `localhost`、更新包 `SHA-256` 校验

---

## 🚀 从源码运行

```bash
git clone https://github.com/mond79/MondPlay.git
cd MondPlay
pip install -r requirements.txt
```

- **Windows:** `python launcher.py`
- **macOS / Linux:** `chmod +x run.sh && ./run.sh`
- **浏览器访问:** `http://localhost:5000`

---

## 📄 开源协议

基于 **[GNU General Public License v3.0 (GPL-3.0)](./LICENSE)** 协议开源发布。
