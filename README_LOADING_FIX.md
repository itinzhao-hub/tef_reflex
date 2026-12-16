# Core 0.6.2 · Data loading repair (2026-10-14)

This is a startup/deployment hotfix; the 5,545 broad exposure items, source texts, voices, audio paths and all `localStorage` records remain unchanged. Do NOT regenerate MP3s. Keep existing `audio/` and manifests.

## Root cause / high-risk areas

The distributed `data/broad_units.json` (5,545 units), `data/broad_sources.json` (1,618 sources), and `data/broad_report.json` are syntactically valid. A missing or outdated GitHub Pages data file, stale Service Worker cache, an accidentally nested ZIP root, or opening `exposure.html` with `file://` can all result in the old generic "题库加载失败" banner. The previous `push_github.bat` also failed to stage *untracked files* when no existing tracked files had changed: now fixed.

## Update

- Merge the hotfix files into your existing Git repository ROOT (`exposure.html` and `index.html` belong at the same level as `data/` and `sw.js`).
- Check that `data/broad_units.json`, `data/broad_sources.json`, and `data/broad_report.json` really exist in the root `data/` folder. The 3 JSON files are included in the full release and, as a safeguard, in this hotfix.
- Preserve `audio/` and its manifests. No synthesis work is needed.
- Run the **updated** `push_github.bat`; it includes untracked JSON files.
- After GitHub Pages deployment completes, open `https://YOUR-USERNAME.github.io/YOUR-REPO/data/broad_units.json` directly. It should show a JSON list beginning with `[`, not a 404 page.
- Reopen `exposure.html` and refresh. The application now identifies the exact failing filename and HTTP status, and has a retry button. If using local files, double-click `start_broad_local.bat` instead of opening `exposure.html` directly.

## Changed code

- `exposure.js`: named-file fetch errors; data schema checks; retry button; cache-busting requests; direct-page SW registration; no changes to ratings/scheduler.
- `sw.js`: network-first for HTML/JS/JSON, cache-first for audio; robust cache update on incomplete deployments.
- `push_github.bat`: always stage all new files before deciding there is nothing to commit.
- `start_broad_local.bat`: bind to separate port 8766 to avoid opening an older/unrelated local server.
- Three `data/broad_*.json` files included for repairing incomplete deployment.

If the error persists, capture the *small error text below "题库加载失败"*, or tell us which JSON URL returns 404; this will pinpoint deployment layout/caching.
