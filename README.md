# 声浪音乐 SoundWave Desktop

一款基于 **Electron + React + TypeScript + Web Audio API** 打造的跨平台桌面音乐播放器（支持 Windows / macOS / Linux），聚合 100% 合法免费开放音源、全球音乐电台与本地无损音乐库。

## 核心特性

- **合法免费在线曲库**：接入 [Audius](https://audius.co/) 全球独立创作者开放曲库（热门榜单、地下推荐、多流派筛选、全曲免费高音质串流）与 [Internet Archive](https://archive.org/) CC/公版音乐档案（自动解析专辑曲目）。
- **全球免费音乐电台**：接入 Radio Browser 多节点容灾网络，内置华语电台、欧美流行、Lo-Fi 专注、轻音乐古典、爵士、电子、摇滚、助眠白噪音分类，24 小时直播连播。
- **本地无损音乐库**：支持 MP3 / FLAC / WAV / OGG / M4A / AAC，支持选择本地文件夹递归扫描与拖放导入，自动提取 ID3/FLAC 内嵌封面及同名 `.lrc` 歌词文件；Electron 主进程内置支持 HTTP 206 `Range` 跳转的 `soundwave-local://` 协议。
- **沉浸式黑胶唱片页 & 同步歌词**：旋转黑胶唱片 + 唱臂动画、双模式 60fps 频谱可视化（柱状 / 示波器）、自动匹配 [LRCLIB](https://lrclib.net/) 同步歌词，支持点击歌词精准跳转与导入本地 `.lrc`。
- **10 段参量均衡器 (EQ)**：基于 Web Audio API `BiquadFilterNode` 的 32Hz–16kHz 10 段调节、前置增益、8 套预设与实时频响曲线；Electron 主进程为流媒体自动注入 CORS 响应头，电台与在线曲库同样生效。
- **歌单管理与定时关闭**：支持自建歌单、红心收藏、最近播放、JSON 备份导入导出、定时关闭（柔和淡出停止 / 播完当前曲目停止）、深浅色主题切换及系统全局媒体键。

## 快速运行

```bash
npm install
npm run electron:dev
```

或仅启动网页预览模式：

```bash
npm run dev
```

## 打包桌面客户端

```bash
# Linux (AppImage / deb)
npm run dist:linux

# Windows (NSIS 安装包 / Portable 便携版)
npm run dist:win

# macOS (DMG / ZIP)
npm run dist:mac
```

打包产物会输出至 `release/` 目录。
