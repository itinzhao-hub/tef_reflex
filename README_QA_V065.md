# Core 0.6.5 — Corpus QA + training-history corrections

## Provenance and scope

- Input baseline: 0.6.4 complete project (includes all 0.6.3-ready units and 118 v0.6.4 recovered clips).
- User-supplied QA evidence: `tef_broad_exposure_2026-10-16.json` (`history` and recent `session`).
- User-flagged IDs still active in v0.6.4: **133**. All removed from the READY pool.
- User-flagged IDs restored after conservative phrase-level repair: **50** (new IDs).
- Additional high-confidence proactive clip repairs: **19** (new IDs).
- Unexposed/suspect legacy READY units withheld proactively: **130**.
- Unchanged retained READY units: **3388**.
- New READY count: **3457**. New audio count: **138 MP3** to synthesize for v0.6.5-specific corrected IDs.
- Original 1,618 full source records and 1,215 original REVIEW records are preserved. No source transcript was overwritten to make a correction seem original.

**Important:** some corrections are high-confidence conventional normalizations such as `II` -> `Il`, `AIl6` -> `Allô`, stripping speaker headers, restoring clear French punctuation, or conventional spelling. These are explicitly labeled as edits and are not re-transcribed proof against original audio. Some examples need screenshot confirmation before one can certify word-for-word original equivalence. V0.6.5 focuses on usability, not recreating original historical audio.

## Files

- `data/broad_units.json`: current READY-only corpus (new IDs for changed texts).
- `data/broad_sources.json`: untouched original source provenance.
- `data/broad_quality_v065_fixes.json`: precise per-clip OLD/NEW diff and source ID.
- `data/broad_quality_v065_holds.json`: flagged skips and prospectively held records.
- `v065_user_flags_review.csv`: all flagged clips with full context and whether a conservative repair was produced.
- `v065_future_risk_review.csv`: automated forward-looking risk flags; WATCH is *not* a verdict of incorrectness.
- `v065_optional_manual_review_16.csv`: optional small prioritized 16-row human audit queue (includes full context). No need to audit everything.

## Installation for users still on 0.6.3

1. Export the browser training history once. Back up the project directory and Google TTS manifest. Do not delete `audio/broad/`.
2. Unzip the **full** v0.6.5 package or **incremental** v0.6.5 hotfix over your current repository root. This includes 0.6.4's 118 recovered clips, so you do **not** need to apply 0.6.4 separately.
3. Run `check_broad_audio_remaining.bat`: it counts *actual* missing or stale file-fingerprint pairs for the active 0.6.5 pool.
4. Run `generate_broad_audio_qa_test.bat` to test 8 corrected clips × both voices, then `generate_broad_audio_all.bat` to synthesize **all actually missing** MP3s (including v0.6.4 clips not yet generated). The `generate_broad_audio_qa_all.bat` tool optionally generates only the new 0.6.5 QA correction set.
5. Start locally with `start_broad_local.bat`, and optionally deploy through your existing `push_github.bat`. Local audio and browser history remain separate; unchanged IDs retain exposure records, while changed IDs enter as new items.

- If you currently have **all** 0.6.3 audio but **none** of v0.6.4, **187** active v0.6.5 IDs are new relative to 0.6.3, requiring up to double that number of MP3s. The dry-run script, rather than a theoretical estimate, is authoritative for your actual disk.

## QA gating design

- **READY:** retained clips with the same ID + conservative corrections with new IDs.
- **HOLD:** explicit user flag, or high-risk combination of speaker labels, OCR pronoun glyphs, broken syntax, and terminal punctuation.
- **WATCH:** potential source concern with limited machine evidence; retained, not silently changed or removed.
- No source rewriting, no mandatory arbitrary 9–20 word clips, no mass regeneration of unchanged audio.
- WARNING: no independent sample of all currently published long-form clips has been manually scored for semantic accuracy, and this release should **not** be presented as proving a population-level error rate below 3%.

## Training filters
- Old `MEDIUM` persisted settings retain their meaning (13+ words). New `MID_RANGE` and `LONG_RANGE` filters allow isolated 13–20 and 21+ word mass exposure.
