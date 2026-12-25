<div align="center">

# 🎵 Mond Play — 高品质本地音乐播放器

**为你硬盘中的 MP3 与 FLAC 曲库，注入 Spotify 与 Apple Music 般的沉浸体验。**

[![Latest Release](https://img.shields.io/github/v/release/mond79/MondPlay?style=flat-square&color=fc3c44)](https://github.com/mond79/MondPlay/releases/latest)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg?style=flat-square)](./LICENSE)
[![Platform](https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-555555?style=flat-square)](https://github.com/mond79/MondPlay/releases/latest)
[![Languages](https://img.shields.io/badge/UI%20Languages-EN%20%7C%20KO%20%7C%20JA%20%7C%20ZH-22c55e?style=flat-square)](#-核心功能)

**[English](./README.md)** · **[한국어](./README.ko.md)** · **[日本語](./README.ja.md)** · **🌐 简体中文**

</div>

---

### ⬇️ 一键下载（Windows · macOS · 无需安装 Python）

- **Windows 安装包:** [下载最新版本 (`MondPlay_Setup.exe`)](https://github.com/mond79/MondPlay/releases/latest)
  - *未签名开源安装包 — 若弹出 Windows SmartScreen 提示，请点击 **`更多信息` → `仍要运行`**。*
- **macOS 应用:** [下载最新版本 (`MondPlay_macOS.zip`)](https://github.com/mond79/MondPlay/releases/latest)
  - *macOS 15 及以上首次运行若弹出拦截提示，请点击 **`完成`** → **`系统设置` → `隐私与安全性` → `仍要打开`**（或在终端执行 `xattr -cr MondPlay.app`）。*
- **系统托盘与自动退出:** 通过 Windows 系统托盘 / macOS 菜单栏随时打开页面、复制手机地址或退出；关闭所有标签页 10 秒后自动退出（可在设置与托盘菜单开关）。
- **应用内自动更新:** 在设置中自动检查 GitHub Releases 最新版本，并通过 **`SHA256SUMS.txt`** 完整性校验后安全更新。

---

传统桌面本地音乐播放器往往界面陈旧或难以在手机端访问，而 Spotify、Apple Music 等现代流媒体应用又无法自由管理你硬盘里珍藏的 MP3 与 FLAC 曲库。

**Mond Play** 融合了 **Web Audio API**、**Document Picture-in-Picture API**、**PWA**、**LRC 同步歌词** 以及 **iTunes / Deezer 元数据自动匹配**，让你在电脑、iPad 和 iPhone 上都能享受商业流媒体级别的本地听歌体验。

---

## 📸 界面预览

| 沉浸全屏 · 频谱可视化 | 浅色模式主曲库 |
| :---: | :---: |
| ![Visualizer](images/visualizer.png) | ![Main Light UI](images/main-light.png) |
| **动态同步歌词 + 60fps 频谱** | **3 种主题 · 强调色 · Wi-Fi 二维码** |
| ![Lyrics Fullscreen](images/lyrics-fullscreen.png) | ![Themes & Settings](images/themes-settings.png) |

<details>
<summary>📷 查看更多：深色模式 · 迷你播放器 (PiP) · 听歌统计</summary>

| 深色模式主界面 (Glassmorphism) | 专注歌词模式 (LRC Sync) |
| :---: | :---: |
| ![Main Dark UI](images/main-ui.png) | ![Lyrics](images/lyrics.png) |
| **桌面悬浮迷你播放器 (Document PiP)** | **听歌统计仪表盘 (Stats)** |
| ![PiP](images/pip.png) | ![Stats](images/stats.png) |

</details>

---

## ✨ 核心功能

### 🎧 音频引擎与播放体验
| 功能 | 说明 |
|------|------|
| 🎵 **无损本地流式播放** | 基于 HTTP Range 秒速拖动定位，全面支持 **MP3 / FLAC / M4A / AAC / WAV / OGG** |
| 🎛️ **专业级 10 段均衡器** | Web Audio API `BiquadFilterNode` 内置 21 种预设、实时手调滑块及**单曲独立 EQ 自动切换** |
| 🔊 **音量均衡与智能淡入淡出** | `DynamicsCompressorNode` 自动音量平准、**0–8 秒智能淡入淡出**、0.3 秒柔和播放/暂停 |
| ⚙️ **单曲精细播放选项** | 自定义起止时间（跳过片头/片尾）、记住播放位置、随机播放时跳过、`-100% ~ +100%` 单曲音量微调 |
| 🌙 **睡眠定时** | 15 分钟–2 小时倒计时（最后 30 秒柔和淡出）＋ **「当前歌曲播放完毕后停止」** 选项 |

### 🎬 沉浸式听歌与歌词体验
| 功能 | 说明 |
|------|------|
| 🎬 **Apple Music 风格沉浸全屏 (`F`)** | 大尺寸封面、动态 LRC 同步歌词、播放队列、**60fps 实时频谱可视化**三合一舞台 |
| 🎤 **LRC 同步歌词与微调** | 通过 `lrclib.net` 自动匹配、GPU 加速景深模糊、点击歌词行跳转进度、单曲 `±0.1s / ±0.5s` 同步微调持久化 |
| 🎨 **3 种外观主题 & 6 种强调色** | **深色 · OLED 纯黑 · 浅色**即时切换 ＋ 跟随专辑封面自动取色或 5 种固定强调色 |
| ✨ **艺人头像自动匹配** | 结合 iTunes 官方英文名映射与 Deezer 1000×1000 头像 API，支持单人匹配与缺失头像一键补全（保留手动上传图片） |
| 📺 **悬浮迷你播放器 (PiP)** | 基于 Document Picture-in-Picture API，在桌面任意窗口上方常驻独立迷你播放器 |

### 🗂️ 智能本地曲库管理
| 功能 | 说明 |
|------|------|
| 📎 **拖放导入 & 无线添加音频** | 桌面端任意位置拖放音频文件，或从手机/iPad 无线上传（SHA-256 自动去重） |
| 👀 **文件夹实时自动监控** | 监听已注册文件夹的新增与删除并自动同步，无需手动重扫（外接硬盘断开时自动保护已有曲库） |
| 🩺 **曲库健康检查与安全清理** | 自动诊断**重复曲目**（智能推荐保留高音质版本）、**失效曲目**及**缺失封面/标签**，不删除电脑原文件即可安全清理 |
| ✨ **一键高清封面与标签匹配** | 从 iTunes Search API 自动匹配 600×600 官方高清专辑封面与元数据（支持**预览与一键还原**） |
| 🔤 **老旧乱码标签自动修复** | 扫描/上传时自动修复旧版 MP3 的 `CP949 / Latin-1` 乱码标签，并支持在设置中一键批量转 UTF-8 |
| 🔍 **全维度即时搜索** | 支持按歌曲名、艺人名、歌词片段及韩文首字母极速检索 |
| ✏️ **6 标签页 ID3 元数据编辑器** | 编辑详细信息、封面、LRC 歌词、播放选项、排序与文件规格，并直接同步写回音频文件 |

### 🌐 多语言、跨设备与安全设计
| 功能 | 说明 |
|------|------|
| 🌐 **四国语言界面与系统托盘** | 支持 **简体中文 · English · 한국어 · 日本語** 自动检测，无需刷新即可同步切换网页界面与系统托盘菜单 |
| 🔄 **应用内自动更新** | 设置中自动检查 GitHub Releases 并校验 **`SHA256SUMS.txt`**，Windows 一键静默升级重启（macOS 自动保存到下载目录并打开 Finder） |
| 📷 **局域网 QR 自动认证 & 6 位 PIN 锁** | 扫描离线二维码自动认证（支持锁屏后台播放与 PWA 安装）；手动访问地址需输入 6 位 PIN 码（连续错 5 次锁定 5 分钟，可在设置中开关局域网访问） |
| 📊 **听歌统计与年度总结 (Wrapped)** | 热门艺人、热门单曲、流派分布、近 7 天活跃图表及 Spotify Wrapped 风格故事回顾 |
| ⌨️ **硬件媒体键与全局快捷键** | 支持键盘多媒体按键及 `Space`、`←/→`、`Shift+←/→`、`↑/↓`、`M`、`R`、`S`、`F`、`Ctrl+F`、`?` |
| 🔒 **本地优先安全架构** | Same-Origin/CSRF 防护、PC 文件浏览/重置/更新接口严格隔离至 `localhost`、SQL 字段白名单、Pillow 图片重编码及 XSS 防护 |

---

## 🛠️ 技术栈

- **后端:** Python 3.11+, Flask 3.0, SQLite3 (WAL), Mutagen, Pillow, ColorThief, qrcode, pystray
- **前端:** 原生 Vanilla JavaScript（13 个模块化 ES6 文件，零重型构建工具）, Web Audio API, Document PiP API, Media Session API, PWA Service Worker
- **免密钥免费开放 API:** `lrclib.net`（同步歌词）、`iTunes Search API`（高清封面与标签）、`Deezer API`（艺人高清头像）

---

## 🚀 从源码运行（Windows / macOS / Linux）

```bash
git clone https://github.com/mond79/MondPlay.git
cd MondPlay
pip install -r requirements.txt
```

- **Windows:** `python launcher.py`（或双击 `run.bat`）
- **macOS / Linux:** `chmod +x run.sh && ./run.sh`（或 `python3 launcher.py`）
- **浏览器访问:** `http://localhost:5000`
- **手机 / iPad 访问:** 点击左侧栏底部 **`手机 / iPad 连接`**，在同一 Wi-Fi 下扫描二维码或输入 6 位 PIN 码即可。

### 🐳 使用 Docker Compose 运行
```bash
cp .env.example .env
# 在 docker-compose.yml 中挂载本地音乐目录 (./music:/music:ro) 后启动
docker compose up -d
```
- 设置 `MONDPLAY_PUBLIC_URL=http://<宿主机LAN_IP>:5000` 可让手机扫码直接访问宿主机地址；未设置 `MONDPLAY_PIN` 时会自动生成 6 位 PIN 并打印在容器日志中。

---

## 🎵 支持格式

| 格式 | 播放 | 标签编辑 | 内嵌封面 | 乱码自动修复 |
|------|:----:|:---------:|:--------:|:------------:|
| MP3 | ✅ | ✅ | ✅ | ✅ |
| FLAC | ✅ | ✅ | ✅ | ✅ |
| M4A / AAC | ✅ | ✅ | ✅ | ✅ |
| WAV | ✅ | ✅ | ➖ | ✅ |
| OGG | ✅ | ✅ | ➖ | ✅ |

---

## 📜 开发白皮书

记录了架构演进、60fps 频谱画布优化、AudioContext 安全沙箱处理及安全审计的完整工程笔记（韩文）：

👉 [WHITEPAPER.md](./WHITEPAPER.md)

---

## 📄 开源协议

基于 **[GNU General Public License v3.0 (GPL-3.0)](./LICENSE)** 协议开源发布。

| 依赖库 | 用途 | 开源协议 |
|---|---|---|
| [Flask](https://flask.palletsprojects.com/) / Werkzeug / Jinja2 | 后端 Web 服务器 | BSD-3-Clause |
| [Mutagen](https://mutagen.readthedocs.io/) | 音频元数据与封面读写 | GPL-2.0-or-later |
| [Pillow](https://python-pillow.org/) | 图片校验与缩放 | MIT-CMU |
| [ColorThief](https://github.com/fengsp/color-thief-py) | 专辑封面主色调提取 | BSD-2-Clause |
| [python-qrcode](https://github.com/lincolnloop/python-qrcode) | 离线 Wi-Fi 二维码生成 | BSD-3-Clause |
| [pystray](https://github.com/moses-palmer/pystray) | 跨平台系统托盘图标 | LGPL-3.0-or-later |

---

<div align="center">
  <sub>Built with ❤️ — Flask · SQLite · Web Audio API · PWA · Vanilla JS</sub>
</div>
