# GrabFu《不搶武德》展覽網頁

入口為 `/grabfu`，會導向 `/grabfu/index.html`。這是獨立的 Unity WebGL 靜態頁面，直接使用 GrabFu 的響應式外框、三語載入畫面及離線下載功能。

## 更新遊戲

來源專案為同層的 `garena_rayark_gamejam/GrabFu`，Unity 版本為 **6000.3.1f1**，需安裝 WebGL Build Support。

在 Unity 選擇 **GrabFu → Build → WebGL（公司網站版）**，或在關閉該專案的 Editor 後執行：

```sh
/Applications/Unity/Hub/Editor/6000.3.1f1/Unity.app/Contents/MacOS/Unity \
  -batchmode -quit \
  -projectPath ../garena_rayark_gamejam/GrabFu \
  -buildTarget WebGL \
  -executeMethod GrabFu.Editor.BuildScript.BuildWebGLSite \
  -logFile /tmp/grabfu-webgl-site.log
```

建置完成後，使用已安裝 Python `brotli` 套件的環境匯入：

```sh
python ../garena_rayark_gamejam/tools/package_site.py .
pnpm test
pnpm typecheck
pnpm build
pnpm start
```

產物位於 `public/grabfu/`，包括 `version.json` 與 `offline-assets.json`。將整包產物和相關設定一起提交、部署。`version.json` 記錄遊戲版本、來源提交及建置時間；建置使用當下的來源工作目錄，發布前應確認其中的本機變更。

## 展場離線使用

1. 使用展場設備的瀏覽器，連網開啟 `/grabfu/index.html`，並將這個網址加入書籤。
2. 點選「準備離線遊玩」，等待下載完成並自動重新整理。
3. 確認畫面顯示離線就緒，點選「開始遊戲」。
4. 關閉分頁，斷網後重新開啟同一書籤，確認可以進入單人遊戲。`/grabfu` 是需要連網的轉址捷徑；離線時請使用完整網址。

每台設備、每個瀏覽器都需要各自下載一次。瀏覽器清除網站儲存空間後需要重新準備。離線包支援單機遊玩；連線對戰仍需網路。

Service Worker 的範圍為 `/grabfu/`。`.unityweb` 產物使用 Brotli，`next.config.js` 和 `vercel.json` 必須維持相同的 `Content-Encoding: br` 設定；檔名沒有內容雜湊，因此上線資源需要重新驗證快取。離線功能自行保留完整版本。

## 發布驗證

- 確認 `/grabfu` 正確導向，遊戲頁及所有清單資源可下載。
- 確認 `.unityweb` 的 HTTP Brotli 標頭與實際壓縮內容一致。
- 在瀏覽器進入遊戲標題及單人流程，確認沒有載入錯誤。
- 完成離線準備後，關閉頁面、停用網路並重新開啟入口，確認遊戲可啟動。
