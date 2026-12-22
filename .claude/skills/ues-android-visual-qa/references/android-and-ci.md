# Android build, emulator and CI

## Workflow
`.github/workflows/prototype-0.1-build.yml` runs for pull requests and for pushes to `develop` or `main` that change `prototype/**`:

1. **Web build + tests**: `npm ci`, `npm test`, `npm run build`.
2. **Android debug APK**: Java 17, `npx cap sync android`, `./gradlew assembleDebug assembleDebugAndroidTest`.
3. **Android emulator smoke test**: API 34, Pixel 6 profile, software GPU, `AppSmokeTest`.

Artifacts: `use-prototype-0.4-debug-apk` (for the owner's phone), `…-web`, `…-android-test-apk`, `…-android-smoke-evidence` (screenshots, logcat).

```bash
R=repos/muhammedkakajanow-arch/upstream-engineering-simulator
gh api "$R/actions/runs?branch=<branch>&per_page=5" --jq '.workflow_runs[]|[.id,.head_sha[0:7],.status,.conclusion]|@tsv'
gh api "$R/actions/runs/<run_id>/jobs" --jq '.jobs[]|[.id,.name,.conclusion]|@tsv'
gh api "$R/actions/jobs/<job_id>/logs" | grep -n -E 'FAIL|Error|Assertion|USE_DIAG' | head -40
```
Artifact downloads can be refused by the cloud container's network. The failure text in the job log includes `__USE_DIAG`.

## Local APK
```bash
cd prototype && npm run android:apk     # Android SDK and Java 17 needed
```
Output: `prototype/android/app/build/outputs/apk/debug/`. The npm script calls `./gradlew`, which the default Windows npm shell cannot run. There, run `npm run android:sync`, then `gradlew.bat assembleDebug` in `android/`.

## Known emulator failure patterns
Details are in `prototype/docs/BENCHMARK-0.5.md` §2.8 and §3.8.
- **UI-thread stalls**: the first draw of new shaders or textures blocks software GL for seconds. Look at `maxFrameGapMs` and `stallLog`. Fix it in the warm-up, not with a longer timeout.
- **Taps without effect**: compare `lastPointerDown` and `lastClick`. If the page never received the tap, the cause is input timing on the emulator.
- **Maven HTTP 429**: a download rate limit, not a code fault.

A failure that also happens on `develop` is still a failure. Say that it is not new, and do not merge over it.

## Contract with the smoke test
`AppSmokeTest.java` uses DOM ids and `window.__USE_DIAG` (`frames`, `assets`, `sky`, `sceneOk`, …). Renaming one breaks CI only late, in the emulator job, so search the test for a name before you change it.
