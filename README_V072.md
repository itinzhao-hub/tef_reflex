# 0.7.1 → 0.7.2
1. 两端同步完成后导出 JSON 到仓库外，关闭旧页面。备份原项目。
2. 将本包内容覆盖到 exposure.html 所在根目录，保留 cloud-config.js、audio/broad 和 _tts_manifest.json。
3. 运行 generate_broad_audio_v072.bat。37 个新 ID 需 74 个文件，原缓存匹配时复制 10 个并合成 64 个。失败可重跑。全库检查应为 6908 个文件 remaining 0。若仍有缺失，检查原清单和目录后可运行 generate_broad_audio_all.bat 补齐。
4. 本地验证后检查 git status，排除密钥和个人日志，确认新 MP3 已纳入提交，再运行 push_github.bat。两端重开 exposure.html，确认 0.7.2 和 3454 条。无需导入历史或修改 Firebase。
5. data/broad_quality_v072_audit.json 记录原条目和新条目。08、33 暂缓，02、07、29 拆分，05、22 合并邻项。旧记录及音频保留。回退时恢复备份的程序和题库，不清空浏览器或云端历史。
