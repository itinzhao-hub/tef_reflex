# Core 0.6.3 – 源级语料质量重建（2026-10）

## 核心结果

- 0.6.2：5,545条广域clip；0.6.3的READY池：3,558条（此前已核验来源 696；OCR质量门控候选 2,862）。
- 暂缓发布 REVIEW：1,215个候选片段，来自629份来源。这些不是废弃文本；在 `data/broad_quality_review.json` 和 `manual_review_priority_20.csv` 中保留，等待需要时复核原图。
- 保持不变并可沿用MP3的clip ID：1,193条；更新句界、文本或内容后需要新MP3的clip ID：2,365条，默认男女正常语速，最多新生成约4,730个MP3。
- 根据此前训练日志已排除18个手工 SKIP 的旧刺激ID。其来源仍保留；经过改正/重切的内容使用新ID重新进入未见题池。

## 实际处理方式

1. **全来源上下文**：以 `broad_sources.json` 中的完整原文为裁切单位，而不是从原有clip再次剪切。来源保留 `source_file`、`source_set`、原始OCR文字 `source_raw_text`（有文本改动时）和质量检查记录。
2. **先区分正文与考试题目**：剥离能完整定位的ABCD选项及明确的题目导语。无法确认结束边界的材料转 REVIEW。
3. **句界恢复**：参考可信标点、明显的句首大写及有限的句法证据；不再按9–20词目标强制截断句子。完整句可超过30词。
4. **质量门控**：有疑似残留选项、OCR杂符、缺失结尾、破损标点、多句无明确边界的材料不生成音频，先进入 REVIEW。
5. **去重并保持历史**：已经存在、文本完全一致且未被SKIP的ID可复用原MP3；所有历史保存在旧的 `tef_broad_exposure_v062_history` localStorage key 下，没有清空或自动改写。

**质量限定：READY不等于逐句人工审校。** 这是严格的**自动上下文级/句法结构筛选版**；不能保证零OCR错误，也不能宣称已恢复和真人听力音频逐字相同。暂缓复核是为了减少训练中被错误文本打断，而不是声称已经精听完全部上传原文。

## 升级/部署（先本地验证，再更新GitHub）

1. 备份现有项目，**保留原 `audio/`、`audio/broad/_tts_manifest.json`**；不要清除浏览器网站数据。
2. 将补丁覆盖到项目根目录（必须包含 `data/` 和 `tools/`），不要多套一层文件夹。原0.6.1反射题库完全不变。
3. 双击 `check_broad_audio_remaining.bat`，检查待合成数量。原有相同ID且文字未变的音频将使用manifest自动复用。
4. 运行 `generate_broad_audio_test.bat` 先生成/核对前12条的男女正常速音频；再运行 `generate_broad_audio_all.bat` 增量生成缺失音频。无需重新生成全部11,090个旧MP3。
5. 运行 `start_broad_local.bat`，重点抽查新题开头、结尾、自动播放/复听是否正常。确认后 `push_github.bat`。
6. 可运行 `py -3 tools\verify_broad_quality.py` 验证来源、词位和ID一致性。

**注意：**原`audio/broad`里失效的旧MP3不会被补丁自动删除，以免误删你此前已经合成的文件。未来可单独执行经过核对的清理；现在不需要清理。

## 人工审核范围

`manual_review_priority_20.csv`只包含20份改革后真题中可能追回较多词位的REVIEW上下文；这不是你必须完成的任务。其他待审材料保留供后续按价值排序处理，而非要求你人工审查1,000多条。

## 精确变更

- `data/broad_units.json`：只包含READY刺激，保留来源关系与词位。
- `data/broad_sources.json`：完整来源（含必要的移除选项和规范化后的正文文本，原始文本有修改时保存在 `source_raw_text`）。
- `data/broad_quality_review.json`：全部待审核片段及原因。
- `data/broad_report.json`：新统计。
- `exposure.js`、`exposure.html`、`sw.js`：0.6.3版本标识与缓存升级，**保留原来的播放竞态修复与本地训练历史键**。
- `tools/verify_broad_quality.py` / `check_broad_audio_remaining.bat`：离线验收工具。
