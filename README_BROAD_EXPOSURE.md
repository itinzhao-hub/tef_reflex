# TEF Reflex Core 0.6.2 · Broad Exposure

**Purpose.** Maximize **first auditory exposure to previously unheard authentic French words and propositions**, rather than training recognition of repeated four-choice answers. The existing 0.6.1 reflex trainer, settings, source IDs, historical log and `localStorage` remain unchanged; broad-exposure tracking uses its own key `tef_broad_exposure_v062_history`.

## Open

- GitHub Pages: open `https://<your-user>.github.io/<your-repo>/exposure.html`; choose **广域曝光** from the original page header.
- Local computer (Windows): run `start_broad_local.bat` from the project root.
- Sequence: **listen without text → independently reconstruct meaning → reveal the source transcript → replay against the transcript → self-grade**. No multiple-choice options are supplied.
- Ratings: 完整理解; 漏了部分; **以为懂了、实际理解错误**; 基本没听懂. The last two are distinguished in training history and flagged as high-priority review when the user's scheduler permits reviews.
- If a passage contains an OCR error or stray notes, choose **文本有误 · 跳过**. The clip is excluded from further selections but counted as *skipped*, not as successfully heard; resetting only broad progress re-enables it.
- Mode **先全新，后巩固** exposes all novel clips, in the order `AUTH_NEW → AUTH_OLD → SIMULATED → PREMYFUTURE_PREP`, then returns to weak/missed passages. Mode **新旧交替（8:2）** introduces short consolidation within exposure. Filters let you focus on 3–12-word or 13–30-word passages.
- Audio: **female_normal + male_normal**, both **1.0×**; the default mode alternates by clip, and each replay keeps that clip's voice. Female-only and male-only modes are available. Prefers local Google Cloud TTS MP3; missing MP3 falls back to French-language browser speech synthesis (browser voices may not guarantee gender). **Fixed MP3s are strongly recommended on mobile**, since browser TTS background/autoplay behavior depends on device/browser. One user gesture may be necessary on some phones.

## Exact corpus counts (candidate inventory, not an independent transcript-verification certificate)

| Source | Novel clips | Source records | Original words stored (may double-count overlapping screenshots) |
|:--|--:|--:|--:|
| Official/recent-sourced NEW_1–6 | 1,761 | 311 | 24,621 |
| Older TEF BEFORE_1–14 | 2,211 | 883 | 32,224 |
| STI_1–8 simulated | 1,082 | 351 | 14,258 |
| Premyfuture 5 packs | 491 | 73 | 6,433 |
| **Total** | **5,545** | **1,618** | **77,536** |

**Candidates from OCR.** All **1,086 screenshots** were assessed; **975** produced plausible French candidate text and **111** were skipped as unreliable/duplicative/too short or nontranscript UI. The source pool includes **643 existing original source records already present in Core 0.6.1**; remaining 975 are OCR screenshot candidates. Several of these overlap the same source content. Text in all **5,545 new clips** is an unrewritten contiguous part of its stored source record and carries exact source provenance. The automated text cleaning and segmentation have been programmatically validated, but **4,752 clips are still `OCR_CANDIDATE`** and may contain recognition errors or occasional non-spoken editorial text. **793 clips** have `PRIOR_VERIFIED` provenance (already checked during previous trainer development). The app exposes this provenance status and permits skipping errors.

- 632 clips have 3–8 French words; 1,912 have 9–12; 2,994 have 13–20; 7 have 21–30. None have more than 30.
- Original audio units from Core 0.6.1 were excluded from the new pool when the *entire clip text* matched; overlapping substrings can still occur in longer new clips.
- 94 `DERIVED_SAFE` old-source variants are **not** included in the new exposure pool.
- `data/broad_ocr_audit.json` contains per-screenshot acceptance decisions; `data/broad_sources.json` includes full retained source text; `data/broad_units.json` contains individual clip text, exact token spans, provenance tags and IDs; `data/broad_report.json` has cohort statistics.
- Corpus coverage percentages derived from *retained texts* cannot be treated as exposure percentage of all original French words in 1,086 screenshots. Existing source text may repeat in different screenshots. Testing actual transfer to unseen native audio requires a separate blind test.

## Generate fixed MP3 audio

**No MP3s for the 5,545 new clips are bundled**. You must generate them with your own Google Cloud TTS key if you want fixed voices; this can involve many billed API calls. The two normal-speed profiles come from `config/tts_config.json` (both `speaking_rate: 1.0`). The generated files are saved into `audio/broad/` and tracked by `audio/broad/_tts_manifest.json` without changing the existing `audio/_tts_manifest.json`. Profiles use the existing `config/tts_config.json`.

1. Save/back up your **old `audio/` tree**, its manifests, and browser/PWA site data; then merge this release into your existing repo (do not delete the old audio directory).
2. Run `generate_broad_audio_test.bat` to create the first 12 items in **female_normal AND male_normal** (24 MP3s total). Check both voices and normal pacing.
3. Run `generate_broad_audio_all.bat`. It generates up to **11,090 MP3s** (5,545 clips × 2 normal-speed voices), with resumable, fingerprinted progress. If you already generated 5,545 female-normal files and kept `audio/broad/_tts_manifest.json`, the program automatically reuses them and generates only missing male-normal files (5,545). You can stop and rerun.
4. The previous extra-voices batch file is now disabled: **no fast-voice MP3s are required**. To check the number of missing files without an API key or charges, run `generate_broad_audio_check.bat`.
5. Run `start_broad_local.bat` to test several audio files and the fallback. Push the entire repository via your existing GitHub upload workflow. Refresh the PWA (the Service Worker cache name has changed).

Audio is **not** embedded in this ZIP, and no API keys are stored. To avoid exhausting mobile storage, audio is *cached on demand*, not downloaded all at once on PWA installation. You may generate/push audio in several GitHub batches; undeployed files fall back to browser TTS.

## Dual-voice hotfix (same corpus and history)

- Voice selector defaults to **男女交替 · 正常语速**. Two consecutive *new cards* use different voices; a replay of the current card uses the same voice. Switch to female-only or male-only in the menu if needed.
- No change to broad clip IDs, source corpus, grading, progress/history keys, or old reflex trainer. Service Worker cache version bumped for mobile updates.
- The total number of possible MP3 files doubles, but previously generated female files are not invalidated; they are fingerprint-reused. Browser-TTS fallback uses rate 1.0 and attempts to choose the corresponding French male/female voice, but device voice availability may vary.

## Technical QA / limits

- `node --check exposure.js`, `node --check app.js`, `python -m py_compile tools/generate_broad_audio.py` passed.
- All emitted clip IDs are unique; none contains Chinese characters; every clip has a matching source ID with verified token spans; each has 3–30 French words; original Core 0.6.1 stimulus IDs are untouched.
- The French text quality of `OCR_CANDIDATE` items is *not guaranteed* by syntactic checks. In particular some legacy/third-party screenshots contain typos, shortened phrases or annotations. A lightweight review process (skip obvious errors and consult the original screenshot via provenance tag) is built in rather than treating OCR as human-approved transcription.
- TTS does not reproduce native discourse prosody or speaker changes. Short and medium clips are a breadth-exposure aid, not replacements for authentic, unprompted exam comprehension.

## Desired outcome

The new 0.6.2 mode is an optimized listening-exposure pipeline, not a promise that hearing thousands of synthetic clips makes a learner equivalent to having meticulously studied every original test. Its measurable targets are **novel clip count**, **number of independent source word positions heard**, **subjective misrecognition rate**, and **reperformance without text**. The learner's goal is to broaden the set of previously heard real French expressions before the official examination.
