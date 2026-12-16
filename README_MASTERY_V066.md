# TEF Broad Exposure Core 0.6.6 — Clip Mastery States

## Upgrade from 0.6.5

1. Back up your project and export your current exposure history once.
2. Merge the hotfix into the EXISTING project root, replacing only `exposure.html`, `exposure.css`, `exposure.js`, and `sw.js`. The fifth file is this README.
3. Do **not** delete or regenerate `data/`, `audio/`, `_tts_manifest.json`, or your browser's site data.
4. Start locally using `start_broad_local.bat`, refresh the exposure page, then push to GitHub if wanted.

No MP3 generation, database migration, Git LFS, new libraries, or additional build commands are required.

## States (computed from each clip's existing self-grade history)

- **UNSEEN / 未学习**: no graded exposure, not skipped.
- **LEARNING / 学习中**: graded at least once, most recent grade is PARTIAL, UNKNOWN or MISREAD; CLEAR streak = 0.
- **WEAK / 欠熟练**: latest grade CLEAR, previous graded attempt was not CLEAR (or there is no previous grade); streak = 1.
- **MASTERED / 已熟练**: latest two graded attempts are both CLEAR; streak >= 2.
- **SKIPPED / 文本有误**: marked `skipped: true`; excluded from all training selection, counted separately.

A **replay of the same card** is not an extra attempt. Only a completed grading event advances the grade streak. Two CLEARs can span multiple sessions; a new PARTIAL, UNKNOWN or MISREAD resets a streak. Long-standing grade history is read from the existing `tef_broad_exposure_v062_history` localStorage key, never copied, cleared, or transformed. Only clips present in the active `data/broad_units.json` are counted in the five status counters.

## UI and selection

Five counters and a proportional progress strip appear above the card. Counts respect the **source and length filters**; the new **status filter** restricts which cards are drawn but does not change the summary denominator. The active card shows its current status. The four existing self-grade buttons are untouched.

An explicit status filter takes precedence over the existing schedule selector. Otherwise, NEW_FIRST remains new-first; SMART (8:2) can now pick any not-yet-mastered reviewed card (including one CLEAR streak); REVIEW prioritizes LEARNING, then WEAK, then MASTERED. Existing audio fallback, male/female alternation, logs and skip button are unchanged.

## Troubleshooting

If you still see the old UI on GitHub Pages, ensure the updated `sw.js` was pushed, wait for deployment, then reload the site. Do not clear browser data without exporting your training history first.

The separate Audio QA scripts from Core 0.6.5 address missing MP3s, not mastery states. Core 0.6.6 neither adds new audio IDs nor fixes already-missing MP3s.
