# TEF Broad Exposure 0.6.4 — REVIEW pool safe recovery

## What changed

0.6.3 was measured by the user at fewer than 3% obvious bad-text flags after 100+ exposures. This release **does not loosen that quality threshold**. All 1,215 REVIEW entries were screened with surrounding source text and structural/semantic completeness checks. A second-pass candidate set was examined and only 118 clearly usable, source-traceable clips were released. Everything else remains withheld; do not interpret the unreleased count as an estimate of recoverable good clips.

- READY: **3,676** = **3,558 existing clips unchanged** + **118 recovered clips**.
- 118 newly released clips cover **1,501 newly exposed word positions**, spread over **108 source records** (counted against previous READY, not against all original screenshots).
- New by provenance: AUTH_NEW 28; AUTH_OLD 55; SIMULATED 27; PREMYFUTURE_PREP 8. All 118 have `ocr_status: OCR_CANDIDATE`; they are not represented as manually verified original transcripts.
- All 1,618 source records remain intact, and all 1,215 previous REVIEW rows remain in `data/broad_quality_review.json` with `v064_status` and recovered clip IDs. **114 REVIEW rows** contain some newly released material, and **1,101** have no newly released material; `PARTIALLY_RECOVERED` does **not** mean their entire source is cleared.
- Quality criteria: no isolated obvious exam questions, answer options, headline fragments, corrupted lexical tokens, mismatched speaker turns, hanging conjunctions, or unsound synthetic sentence joins. Short finite sentences and naturally complete direct questions were accepted; highly ambiguous OCR runs remain deferred.
- Some recovered clips had only a final period or question mark restored. No French lexical word was invented, rewritten, or deleted from their source spans. First-letter capitalization was normalized when necessary.
- Unchanged audio ID/text pairs are unaffected, as is localStorage history `tef_broad_exposure_v062_history` and the dual-normal voice alternation / stale-playback bug fix.

## Incremental installation (recommended)

1. BACK UP the current folder and browser exposure export. Keep `audio/`, `audio/broad/`, and `audio/broad/_tts_manifest.json` **untouched**.
2. Unzip `tef_reflex_trainer_v064_review_recovery_hotfix.zip` directly into the existing **repository root**, merging/overwriting same-name files. Do not put the files under an extra subfolder.
3. Check: `py -3 tools\verify_broad_quality.py` or `check_broad_audio_remaining.bat`.
4. Test synthesis first with `generate_broad_audio_test.bat`; then use `generate_broad_audio_all.bat`. With **all prior 0.6.3 audio present with matching manifest fingerprints**, only **236 MP3s** are new (118 IDs × female_normal/male_normal). If any older 0.6.3 MP3s are still missing, the generator will report those too. Never use `--force` unless intentionally re-synthesizing.
5. Test locally with `start_broad_local.bat`. Push with your normal `push_github.bat` only after confirming good playback.

Only data and cache/versioning changed. The training UI, scheduling, history schema and play-state logic were not reworked.

## Data

- `data/broad_units.json` — all current READY clips, with 0.6.3 entries unchanged.
- `data/broad_sources.json` — identical to 0.6.3; source context/provenance available.
- `data/broad_quality_review.json` — all original REVIEW entries plus incremental recovery annotations.
- `data/broad_recovery_manifest.json` — the **exact 118 new clip IDs**, texts, origins and contiguous source word-index spans. This doubles as the incremental TTS list.
- `data/broad_report.json` — counters and source-level word-position recovery.

## Limitations

Manual semantic screening focused on the recovered candidate clips and local contexts, not a line-by-line comparison with all 1,086 original screenshot images. French OCR lexical inaccuracies can remain; `READY` means conservative structural promotion, **not** certified transcription. The previously reported <3% figure is the user's observed sample from 0.6.3, not a statistically established guarantee for the 118 additions. Continue marking faulty items as SKIP and export logs for future targeted corrections.
