# Playtest 01

獨立入口 /playtest 只讀取 /PlaytestBuild/version.json 和對應的 Mobile ASTC 版本。主機不載入帳號流程。使用支援 WebGL 2 與 ASTC 的手機瀏覽器。從 [Unity 試玩建置](https://github.com/MustaverseDigital/gemfi-gaming/pull/100) 取得完整輸出後，從 Web 專案根目錄執行下列本機封裝指令。此目錄不進 Git，部署時須另帶 public/PlaytestBuild 並保留 Brotli 標頭。

```sh
node --input-type=module -e 'import { stagePlaytest } from "./scripts/deploy-unity-build.mjs"; console.log(stagePlaytest(process.argv[1]))' ../gemfi-gaming/Builds/AurayalePlaytest/MobileASTC
```

- NEXT_PUBLIC_PLAYTEST_EVENTS 填入 [API v1](https://github.com/MustaverseDigital/gemfi-api-server/pull/15) 的完整 HTTPS 端點，路徑為 /api/playtest/v1/events。未設定時不啟用分析。
- NEXT_PUBLIC_PLAYTEST_COHORT 預設 qa，招募時依分組使用 cold 或 warm。兩項均於 Next.js 建置時設定。
- 範例連結 /playtest?src=discord&creative=a。src 允許 discord、reddit、instagram、facebook、youtube、threads，其餘歸為 direct。creative 允許 a、b、c，其餘為 none。續玩連結不帶參數。
- 分析預設關閉。玩家按下開始後才建立分析工作階段，landing_view 只代表同意且開始的訪客，無法作為全部曝光的分母。未勾選開始會清除分析 ID、去重資料及待送事件，保留本機遊戲進度。已入庫資料依 API 保存政策處理。
- 前景每 30 秒記一次累積秒數。離線最多暫存 500 筆，達上限時拒收新事件。重送保留原識別碼，收到確認才移除，422 指定的無效事件會捨棄。關頁前來不及投遞的事件在下次同意後補送。
- game_ready 由 Unity Title 可操作訊號觸發。還原失敗與不允許儲存均顯示提示。版本不同仍沿用同一瀏覽器的試玩存檔。

## 驗收

使用隔離的 PostgreSQL 和僅監聽 127.0.0.1:45313 的測試 API。設定 PLAYTEST_BRIDGE 指向 Unity 外掛才會執行跨 repo 測試。

```sh
pnpm exec tsc --noEmit
PLAYTEST_BRIDGE=../gemfi-gaming/Assets/Plugins/WebGL/PlaytestEvents.jslib pnpm exec vitest run
```

2027-01-02 本機 12 組 105 項通過，包括來源、直接回訪、清除儲存、拒絕分析、背景計時、斷線重送、實際橋接外掛至本機 API 的合成事件。Next 開發伺服器 GET /playtest 回 200。尚須在 iOS Safari、Android Chrome 和內建瀏覽器記錄版本、載入、切換背景、關頁續玩、跨版本還原與拒絕儲存行為。
