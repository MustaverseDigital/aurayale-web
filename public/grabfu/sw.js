/* GrabFu 離線遊玩的背景程式（只在架在網站上、有 offline-assets.json 的部署才會被註冊；itch 上不會）。
 *
 * 管的範圍就是遊戲所在的資料夾（sw.js 的同一層以下），網站其他頁面一律不碰。
 * 「準備離線遊玩」由頁面（offline.js）把整包檔案下載進一個快取，全部存完才寫入完成標記。
 * 這裡只做一件事：有完成的離線包，就整包從裡面拿——頁面、程式、資料都同一版，不會新舊混用；
 * 沒有離線包、或那個檔不在包裡，就照常上網拿。
 * offline-assets.json 例外：有網路時一律拿最新的（頁面靠它判斷有沒有新版），斷網才用包裡那份。
 */
const PREFIX = "grabfu-offline-";
const DONE = "__complete__";
const SCOPE = new URL("./", self.location).href;
const MANIFEST = new URL("offline-assets.json", SCOPE).href;
const INDEX = new URL("index.html", SCOPE).href;

self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));

async function readyCache() {
  for (const name of await caches.keys()) {
    if (!name.startsWith(PREFIX)) continue;
    const cache = await caches.open(name);
    if (await cache.match(new URL(DONE, SCOPE).href)) return cache;
  }
  return null;
}

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET" || !req.url.startsWith(SCOPE)) return;
  const url = new URL(req.url);
  // 帶這個參數的是 offline.js 在下載新離線包：放行直接上網，不能拿舊包的檔案回應。
  // 不用 cache: "reload" 判斷——使用者按重新整理時，瀏覽器送出的請求也是那個模式，斷網重整就會整頁失敗。
  if (url.searchParams.has("grabfu-download")) return;
  url.search = "";
  const key = req.mode === "navigate" || url.href === SCOPE ? INDEX : url.href;
  if (key === new URL("sw.js", SCOPE).href) return;

  event.respondWith((async () => {
    const cache = await readyCache();
    if (key === MANIFEST) {
      try {
        return await fetch(req, { cache: "no-store" });
      } catch (err) {
        const hit = cache && await cache.match(MANIFEST);
        if (hit) return hit;
        throw err;
      }
    }
    const hit = cache && await cache.match(key);
    return hit || fetch(req);
  })());
});
