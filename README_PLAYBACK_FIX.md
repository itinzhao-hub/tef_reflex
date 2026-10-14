# TEF Reflex Core 0.6.2 · 重播叠音修复（2026-10-14）

## 修复内容

**症状**：新题首次播放正常；同一道题再次点「听一次」或「对照原文复听」后，浏览器 TTS 与本地 MP3 偶尔同时响起。

**原因**：旧 `exposure.js` 只使用题目级 `cardToken` 判别异步回调是否过期。重播相同题目不会改变这个 token。停止旧 MP3 后，旧 `play()` Promise 的延迟拒绝或 `error` 事件仍可能触发 TTS 回退；此时新 MP3 已经开始播放。

**修复**：

- 为每一次播放分配独立的 `activePlayId`，阻止旧音频/旧 TTS 的迟到回调产生效果。
- 在 `pause()` / `load()` 前先解绑旧媒体事件回调。
- 同一段 MP3 的 `onerror` 与 `play().catch()` 即使同时触发，也只准许启动一次 TTS 回退；启动前停止错误 MP3。
- 切题、重播、自动揭示复听都能中止前一条声音；男女声正常语速功能保持不变。
- 提升 Service Worker 缓存版本，降低旧播放脚本残留风险。

## 更新方法

1. **只将这个ZIP内的 `exposure.js` 和 `sw.js` 覆盖合并到现有GitHub仓库根目录。** `README_PLAYBACK_FIX.md` 仅供阅读。
2. **不要删除** `audio/`、`data/`、本地生成的 MP3 或音频 manifest；也不需要重新生成音频。
3. 运行你现有的 `push_github.bat` 推送，等待 GitHub Pages 部署完成。关闭之前的训练标签页并重新打开 `exposure.html`。若仍显示旧脚本，强制刷新或用无痕窗口测试。
4. 测试第一条首次播放、连续点击「听一次」两三遍、揭示后的「对照原文复听」，确认任意时刻只有一个声源。

本补丁不变更题库、词位、进度、`localStorage` 的键名，也不修改已有旧版 `index.html` 四选一反射器。

## 测试说明

已通过 JavaScript 静态语法检查，以及 Chromium 模拟回归测试：同一张卡的上一播放请求延迟失败、上一播放器迟到 `onerror`、MP3 缺失时 `onerror` + `play().catch` 双重触发、从 TTS 回到 MP3、实际点击页面「听一次」按钮。移动设备上使用真实 MP3 的最终验证仍需在用户设备完成。
