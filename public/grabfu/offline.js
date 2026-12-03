/* 「準備離線遊玩」：只在架在網站上的部署出現（旁邊有 offline-assets.json 才算；itch 上沒有這個檔，照舊直接開始）。
 *
 * 網站模式下，遊戲不會一打開就開始載入，而是先停在載入畫面給兩顆鈕：
 *   開始遊戲：照常載入（已經準備過離線包的話，整包從裝置裡拿）。
 *   準備離線遊玩：把 offline-assets.json 列的每個檔下載進一個快取，全部存完才寫完成標記，然後重新整理。
 * 先準備、後開始是刻意的：一邊跑遊戲一邊下載一百多 MB，手機記憶體吃不消。
 * 真正攔請求、從快取回應的是 sw.js；這裡只負責下載與畫面。
 */
(() => {
  const PREFIX = "grabfu-offline-";
  const base = new URL("./", location.href);
  const DONE = new URL("__complete__", base).href;
  const MANIFEST = new URL("offline-assets.json", base).href;
  const text = (key, values) => grabfuText(key).replace(/\{(\w+)\}/g, (_, k) => values?.[k] ?? "");

  async function fetchManifest() {
    if (!("serviceWorker" in navigator) || !("caches" in window) || !window.isSecureContext) return null;
    try {
      const res = await fetch(MANIFEST);
      if (!res.ok) return null;
      const m = await res.json();
      return typeof m.version === "string" && Array.isArray(m.files) && m.files.length ? m : null;
    } catch (e) {
      return null;
    }
  }

  // 已完成的離線包：{ version, intact }。intact＝檔案數對得上（瀏覽器清掉部分儲存空間時會變 false）。
  async function readyPackage(manifest) {
    for (const name of await caches.keys()) {
      if (!name.startsWith(PREFIX)) continue;
      const cache = await caches.open(name);
      if (!(await cache.match(DONE))) continue;
      const stored = (await cache.keys()).length;
      return { version: name.slice(PREFIX.length), intact: stored >= manifest.files.length + 2 };
    }
    return null;
  }

  async function download(manifest, onProgress) {
    const name = PREFIX + manifest.version;
    // 上次沒下載完的半成品先清掉；已完成的舊版留著，新版沒成功前照樣能玩
    for (const n of await caches.keys()) {
      if (!n.startsWith(PREFIX)) continue;
      if (n === name || !(await (await caches.open(n)).match(DONE))) await caches.delete(n);
    }
    const cache = await caches.open(name);
    const total = manifest.files.reduce((sum, f) => sum + (f.bytes || 0), 0) || 1;
    let received = 0;
    for (const file of manifest.files) {
      const url = new URL(file.path, base).href;
      // grabfu-download 參數讓 sw.js 放行、直接上網拿最新的，不會把舊離線包的檔案抄進新包；
      // 存進快取時用不帶參數的網址，之後遊戲照常請求就對得上
      const res = await fetch(url + "?grabfu-download=" + encodeURIComponent(manifest.version),
        { cache: "reload", credentials: "omit" });
      if (!res.ok || !res.body) throw new Error(`下載失敗 ${res.status}：${file.path}`);
      const reader = res.body.getReader();
      const counted = new ReadableStream({
        async pull(ctl) {
          const { done, value } = await reader.read();
          if (done) { ctl.close(); return; }
          received += value.byteLength;
          onProgress(Math.min(received / total, 0.99));
          ctl.enqueue(value);
        }
      });
      const headers = { "Content-Type": res.headers.get("Content-Type") || "application/octet-stream" };
      await cache.put(url, new Response(counted, { headers }));
    }
    await cache.put(MANIFEST, new Response(JSON.stringify(manifest), { headers: { "Content-Type": "application/json" } }));
    await cache.put(DONE, new Response(manifest.version));
    for (const n of await caches.keys()) if (n.startsWith(PREFIX) && n !== name) await caches.delete(n);
    try { await navigator.storage?.persist?.(); } catch (e) { }
    onProgress(1);
  }

  window.grabfuOfflineGate = async start => {
    const manifest = await fetchManifest();
    if (!manifest) { start(); return; }
    window.grabfuSiteMode = true;
    try { await navigator.serviceWorker.register("sw.js"); } catch (e) { console.warn("[離線] 背景程式註冊失敗", e); }

    const card = document.getElementById("offline-card");
    const note = document.getElementById("offline-note");
    const play = document.getElementById("offline-play");
    const prep = document.getElementById("offline-prepare");
    const loadingText = document.getElementById("loading-text");
    const bar = document.getElementById("progress");
    const mb = Math.round(manifest.files.reduce((s, f) => s + (f.bytes || 0), 0) / 1048576);

    const pkg = await readyPackage(manifest);
    const ready = pkg && pkg.intact;
    if (ready && pkg.version === manifest.version) {
      note.textContent = text("offlineReady");
      prep.hidden = true;
    } else if (ready) {
      note.textContent = text("offlineReady") + " " + text("offlineNew", { mb });
      prep.textContent = text("offlineUpdate");
    } else {
      note.textContent = text("offlineHint", { mb });
    }

    bar.hidden = true;
    loadingText.textContent = "";
    card.hidden = false;

    play.addEventListener("click", () => {
      card.hidden = true;
      bar.hidden = false;
      loadingText.textContent = grabfuText("loading");
      start();
    }, { once: true });

    prep.addEventListener("click", async () => {
      play.disabled = prep.disabled = true;
      note.classList.remove("failed");
      try {
        await download(manifest, p => { note.textContent = text("offlineDownloading", { p: Math.round(p * 100) }); });
        location.reload();
      } catch (e) {
        console.error("[離線] 準備失敗", e);
        note.textContent = text("offlineFailed");
        note.classList.add("failed");
        play.disabled = prep.disabled = false;
      }
    });
  };
})();
