# Unity WebGL → /battle

## 用 GitHub Actions 發布

在兩個 repo 的任一目錄執行對應指令。

```sh
# 展覽版 /exhibition
gh workflow run release-webgl.yml -R MustaverseDigital/aurayale-web --ref main -f edition=exhibition

# 正式帳號版 /battle
gh workflow run release-webgl.yml -R MustaverseDigital/aurayale-web --ref main -f edition=account

# 同一次發布更新兩個版本
gh workflow run release-webgl.yml -R MustaverseDigital/aurayale-web --ref main -f edition=both
```

Actions 從 `gemfi-gaming/master` 建置所選版本，每版包含桌機 DXT 和手機 ASTC，並驗證實際的手機貼圖封裝。`both` 依序執行兩次 Unity 建置，避免同一個專案同時被兩個 Editor 使用。兩版都建置成功、網站測試與建置通過後，才會開一份發布 PR。PR 合併到網站 `main` 後，Vercel 自動上線，Actions 再核對正式站的版本清單、Brotli 與快取標頭，以及實際下載的 ASTC 封裝和 SHA-256。PR 和正式站驗證結果可在 Actions 查看。

`account` 和 `both` 會在發布 PR 將 `webgl-release.json` 的 `accountEnabled` 設為 `true`，開放 `/battle` 登入。`exhibition` 只更新展覽包。需要重新暫停帳號版時，把同一設定改為 `false` 並合併，即會恢復 `/battle` 到 `/exhibition` 的暫時轉址。

首次啟用需要把 workflow 合併到網站 `main`，並在 `aurayale-web` 的 Actions 設定下列項目。

- 一台帶有 `unity-webgl` 標籤的 self-hosted macOS runner，安裝並啟用 Unity **6000.3.1f1**、WebGL Build Support 和 `gh`。Unity 安裝於自訂位置時，設定 Actions 變數 `UNITY_EDITOR_PATH`。
- `UNITY_SOURCE_TOKEN` 需能讀取 `gemfi-gaming` 與 `DEAL-core` 的 Contents。
- `WEBGL_RELEASE_TOKEN` 需能寫入 `aurayale-web` 的 Contents 與 Pull requests。使用具備網站發布權限的 GitHub 帳號發行的 fine-grained PAT，讓發布 PR 正常觸發現有 CI。

需要手動重跑正式站檢查時，從預期上線版本的網站 checkout 執行下列指令。真帳號登入、展覽離線流程和 iPhone 測試依後面的驗收步驟進行。

```sh
node scripts/verify-webgl-release.mjs https://www.mustaversegames.xyz
```

## 本機建置與匯入

Requirements: Unity **6000.3.1f1** with WebGL Build Support, Node >=20 (22 recommended), pnpm 9.15.4. Keep the two repositories as sibling directories and close the Unity Editor before running a batch build.

```sh
corepack pnpm install --frozen-lockfile
cp .env.example .env.local
# Set NEXT_PUBLIC_PRIVY_APP_ID to the existing production Privy app ID.
corepack pnpm build:unity
corepack pnpm test
corepack pnpm typecheck
corepack pnpm build
corepack pnpm start
```

`build:unity` invokes `Aurayale.Editor.WebGLBuild.BuildVariants` in `../gemfi-gaming`, logs to `gemfi-gaming/Logs/aurayale-webgl-build.log`, then imports Desktop and MobileASTC into separate immutable `public/Build/<buildId>/` directories. Supply a different Unity project as its first argument; set `UNITY_EDITOR_PATH` to override the editor executable.

The build starts with Title and includes InGameTutorial, InGame, and OutGame. It rejects `EXHIBITION_BUILD` and uses `AURAYALE_WEB_AUTH` so the website supplies the current account instead of restoring a previous Unity account. Both `EditorUserBuildSettings.webGLBuildSubtarget` and `BuildPlayerOptions.subtarget` are explicitly set (the latter otherwise resets the build to Generic). Desktop uses DXT and the original importer sizes; MobileASTC uses ASTC and a 1024 maximum. Existing explicit WebGL DXT/DXT Crunch overrides are temporarily changed to ASTC 6×6 without Crunch. Importer and Editor settings are restored in `finally` after each build; do not edit importers or forcibly terminate Unity while the build is running.

To import an existing build without rebuilding:

```sh
corepack pnpm deploy:unity ../gemfi-gaming/Builds/AurayaleWeb
# The nested Build directory also works. --keep N controls retained versions.
```

The importer accepts either the two-variant root or a legacy single-player output. It validates both variants before publishing the pair, converts gzip/raw builds to Brotli, normalises filenames, includes versioned StreamingAssets, writes asset hashes in manifest.json, and atomically switches version.json. With two variants, `--keep 3` retains up to six player directories, always protecting both selected builds. Build IDs contain Taipei time and a hash of the player, StreamingAssets, and variant identity. Commit the new directories and version.json together. Vercel deploys pushes to main to the existing production site.

The mobile import gate parses the actual Unity 6000.3 release `.data` archive and its Texture2D headers. It rejects a mobile player with zero ASTC textures, any DXT/BC texture, or a texture dimension above 1024 — except the Texture2D names in `MOBILE_OVERSIZE_ALLOWLIST` (`scripts/audit-unity-textures.mjs`), which may reach 2048: the full-screen backgrounds exempted by gemfi-gaming's `WebGLBuild.MobileMaxTextureSizeExemptions` and the two pre-baked `NotoSansTC-Regular SDF` font atlases. Keep that list in step with the Unity side; the audit records the allowed ones in `allowedOversize`. The result is saved as `textureAudit` in its manifest. Unsupported archive schemas fail closed. This is an asset-format check, not a measurement of browser or GPU memory.

```sh
node scripts/audit-unity-textures.mjs ../gemfi-gaming/Builds/AurayaleWeb/MobileASTC/Build/MobileASTC.data.unityweb --mobile
```

`version.json` retains a desktop `buildId` for old clients and adds `variants.desktop` and `variants.mobileAstc`. Before mounting Unity, mobile browsers probe `WEBGL_compressed_texture_astc` on a disposable WebGL2 context. Supported phones select MobileASTC; desktop browsers and unsupported devices use Desktop. The probe context is released immediately. Fallback avoids an unsupported ASTC format but does not guarantee low memory on a phone without ASTC.

For diagnostics, `/battle?unityBuild=desktop` selects Desktop, and `?unityBuild=mobile-astc` requests MobileASTC only when the extension is available. Combine with `unityDpr=1.5`, `2`, or `3` for controlled comparisons. The selected build, format and DPR are recorded in the privacy-safe `aurayale:webgl:last-render-budget` sessionStorage entry; no account tokens are logged. After the ASTC release, the iPhone 12 remained stable through repeated scene switches at DPR 3. The mobile default therefore uses a DPR cap of 3 and a 3-million-pixel budget. On a 390×844 canvas this is 1170×2532 pixels; larger viewports are limited by the pixel budget. `?unityDpr=1.5` can reproduce the earlier rendering budget.

Keep next.config.js and vercel.json in sync: `.unityweb` requires `Content-Encoding: br`; version directories are immutable; version.json uses no-store. Keep the neutral `.unityweb` filenames to avoid Vercel recompressing JavaScript or WebAssembly.

## Touch input

Both Unity canvases use `useUnitySingleTouch` and `touch-action: none`. The browser boundary forwards only the first finger, filters mixed touch lists and secondary pointer events, and waits for all held fingers to lift before accepting another owner. The Unity `Input.multiTouchEnabled` setting alone did not block secondary WebGL touches in browser testing. Bind the guard through its callback ref: react-unity-webgl exposes its canvas after the initial render, so a mount-only effect can miss it. Mouse input and website controls outside the canvas keep their normal events.

## Account flow

1. Open `/battle` or click Start Adventure on `/aurayale`.
2. Sign in through the existing Privy app (email, Google, or wallet). Reloads restore the Privy session automatically.
3. Exchange the Privy token at `/api/privy-login` using `bsc-testnet`; load the account's gems and deck. Shared login controls issue one request and share retry/error state.
4. Only after this succeeds, fetch version.json and mount the player.
5. After Unity loads, send `WebBridge.SetPlayerInfoJson` with the backend JWT, player ID, name, and wallet address. Unity's PlayerSessionService/PostLoginPipeline fetches the backend deck. No stale localStorage.battleDeck is sent.
6. Unity's Start button routes first-time players to the tutorial and returning players to the lobby using their server profile. Switching accounts clears the previous account's local tutorial/deck cache.

For local use, `.env.local` needs the **existing public** NEXT_PUBLIC_PRIVY_APP_ID. NEXT_PUBLIC_GAME_API_URL defaults to `https://aurayale.mustaversegames.xyz/api`, matching the current Unity player. The legacy NEXT_PUBLIC_API_URL is ignored so a stale Vercel setting cannot select the previous Zeabur deployment. A custom backend must also match the Unity GameServerApi scene configuration. Production continues using Vercel's existing Privy environment variable. Google/email sign-in requires the relevant domain to be permitted in the Privy app.

## Verification

The test suite checks concurrent login controls under StrictMode, retries after failure, logout during an in-flight request, account changes, battle access gating, bridge identity delivery, compressed artifact formats, versioned StreamingAssets, and safe failure when a build is invalid.

Before release, verify a real account at `/battle`, refresh the page, click Unity's Start button, and check the correct deck/name and tutorial/lobby routing. Never use a Privy access token or a placeholder as the Unity Bearer token; only the Aura backend JWT is valid.

On the affected iPhone 12, verify both Safari and Chrome: cold launch → OutGame → InGame → return to OutGame, repeat several battles, then reload and repeat with cached assets. Also test reopening after a previous crash: the failure point can vary with process/resource pressure. Confirm the selected build is `mobile-astc`; successful download or entry into OutGame alone is not sufficient. If a reload persists, collect the matching Jetsam/browser event before deciding whether scene-transition unloading or lightweight lobby data is the next fix.
