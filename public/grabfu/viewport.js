(() => {
  const viewport = document.getElementById("viewport");
  const frame = document.getElementById("game-frame");
  window.grabfuTouchDevice = navigator.maxTouchPoints > 0 &&
    (matchMedia("(pointer: coarse)").matches || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent));
  // 16:9 畫面大小與「請將手機橫放」都由 style.css 依視窗大小直接算，這裡不量尺寸。
  // 以前用程式量完寫死，iPhone 新開分頁時瀏覽器先報偏小、之後不一定再通知，畫面就卡在一小塊。
  document.documentElement.classList.toggle("touch", window.grabfuTouchDevice);

  // 網頁外框（橫放提示、載入字、撐滿鈕）的三語文字。遊戲裡換語言時由 Unity 呼叫 grabfuSetLanguage 同步；
  // 遊戲還沒載入前用上次記住的語言，沒有就跟瀏覽器語言走（規則同遊戲：繁中／不分繁簡的中文→中文、日文→日文、其他→英文）。
  const PAGE_TEXT = {
    zh: { fillTitle: "撐滿畫面玩", fillSub: "在新分頁重新開啟", rotateTitle: "請將手機橫放",
      rotateWhy: "橫向畫面才能看清六格佈陣。", rotateTimer: "對戰中轉向時，倒數仍會繼續。",
      lockTitle: "已經橫放還是看到這頁？", lockBody: "請到手機設定關閉「直向鎖定」，或打開「自動旋轉」。",
      loading: "正在準備擂台…", warmup: "選手熱身中…", loadFailed: "載入失敗，請重新整理再試一次。",
      playNow: "開始遊戲", offlinePrepare: "準備離線遊玩", offlineUpdate: "更新離線資料",
      offlineHint: "按「準備離線遊玩」把遊戲存進這台裝置（約 {mb} MB，需要網路），之後斷網也能打開這個網址玩單人。",
      offlineReady: "✓ 已可離線遊玩：斷網也能打開這個網址玩單人。連線對戰仍需要網路。",
      offlineNew: "有新版本，可以更新離線資料（約 {mb} MB）。",
      offlineDownloading: "下載中… {p}%　下載完成前請不要關閉這一頁。",
      offlineFailed: "下載失敗，請確認網路後再試一次。" },
    en: { fillTitle: "Play full screen", fillSub: "Opens in a new tab", rotateTitle: "Rotate your phone",
      rotateWhy: "Landscape fits all six slots on screen.", rotateTimer: "Timers keep running while you rotate.",
      lockTitle: "Already sideways?", lockBody: "Turn off portrait lock or turn on auto-rotate in your phone settings.",
      loading: "Setting up the ring…", warmup: "Fighters warming up…", loadFailed: "Failed to load. Please refresh and try again.",
      playNow: "Play", offlinePrepare: "Get offline play", offlineUpdate: "Update offline data",
      offlineHint: "Save the game on this device (about {mb} MB, needs a connection) to open this page and play solo without internet later.",
      offlineReady: "✓ Ready for offline play: open this page without internet to play solo. Online battles still need a connection.",
      offlineNew: "A new version is out. Update your offline data (about {mb} MB).",
      offlineDownloading: "Downloading… {p}%  Keep this page open until it finishes.",
      offlineFailed: "Download failed. Check your connection and try again." },
    ja: { fillTitle: "全画面で遊ぶ", fillSub: "新しいタブで開きます", rotateTitle: "スマホを横向きにしてね",
      rotateWhy: "横画面なら6マスの布陣が見やすい。", rotateTimer: "対戦中に向きを変えてもカウントは進むよ。",
      lockTitle: "横向きなのにこの画面？", lockBody: "端末の設定で「縦向きロック」をオフにするか、「自動回転」をオンにしてね。",
      loading: "リングを準備中…", warmup: "選手ウォームアップ中…", loadFailed: "読み込みに失敗しました。再読み込みしてね。",
      playNow: "ゲーム開始", offlinePrepare: "オフラインで遊ぶ準備", offlineUpdate: "オフラインデータを更新",
      offlineHint: "ゲームをこの端末に保存すると（約 {mb} MB・通信が必要）、あとでネットなしでもこのページでひとりプレイできるよ。",
      offlineReady: "✓ オフライン準備OK：ネットなしでもこのページでひとりプレイできるよ。オンライン対戦は通信が必要。",
      offlineNew: "新しいバージョンがあるよ。オフラインデータを更新してね（約 {mb} MB）。",
      offlineDownloading: "ダウンロード中… {p}%　終わるまでこのページを閉じないでね。",
      offlineFailed: "ダウンロードに失敗しました。通信を確認してもう一度試してね。" }
  };
  const LANG_KEY = "grabfu.pageLang";
  function browserLang() {
    const l = (navigator.language || "").toLowerCase();
    if (l.startsWith("ja")) return "ja";
    if (l === "zh" || /^zh-(tw|hk|mo|hant)/.test(l)) return "zh";
    return "en";
  }
  let pageLang = browserLang();
  try { const saved = localStorage.getItem(LANG_KEY); if (PAGE_TEXT[saved]) pageLang = saved; } catch (e) { }
  window.grabfuText = key => (PAGE_TEXT[pageLang] || PAGE_TEXT.zh)[key] || PAGE_TEXT.zh[key] || "";
  function applyPageText() {
    document.documentElement.lang = pageLang === "zh" ? "zh-Hant" : pageLang;
    document.querySelectorAll("[data-i18n]").forEach(el => { el.textContent = window.grabfuText(el.dataset.i18n); });
  }
  window.grabfuSetLanguage = code => {
    if (!PAGE_TEXT[code]) return;
    pageLang = code;
    try { localStorage.setItem(LANG_KEY, code); } catch (e) { }
    applyPageText();
  };
  applyPageText();

  // 唯一要程式介入的是軟鍵盤：打字時把外框縮到鍵盤上方，讓暱稱／房號欄位留在畫面內。
  // 只在輸入框有焦點時採用可見高度；iPhone 收起鍵盤後可見高度可能一直報偏小，不能平常也拿來用。
  function typing() {
    const el = document.activeElement;
    return !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable);
  }
  function fitKeyboard() {
    const visible = window.visualViewport;
    viewport.style.height = typing() && visible ? `${Math.min(window.innerHeight, visible.height)}px` : "";
  }
  window.visualViewport?.addEventListener("resize", fitKeyboard);
  document.addEventListener("focusin", fitKeyboard);
  document.addEventListener("focusout", () => setTimeout(fitKeyboard, 0));

  // iPhone 不支援網頁元素全螢幕，itch 的全螢幕鍵按了沒反應（它以為成功了，不會退回撐滿視窗）。
  // 嵌在 itch 裡時另給一顆鈕，用新分頁直接開遊戲本體撐滿瀏覽器；新分頁等於重開，所以第一次點遊戲畫面後就收起。
  const fill = document.getElementById("fill-window");
  let embedded = true;
  try { embedded = window.top !== window.self; } catch (e) { }
  const noFullscreen = /iPhone|iPod/i.test(navigator.userAgent) ||
    !(document.fullscreenEnabled || document.webkitFullscreenEnabled);
  // iPad 的 Safari 支援全螢幕，但全螢幕中一按鍵盤（大廳用 WASD／空白鍵走路出拳）就會跳「你似乎正在全螢幕模式中輸入」
  // 的防護提示、一直打斷，網頁擋不掉。iPad 也給這顆鈕：新分頁撐滿瀏覽器，不進全螢幕就不會跳。
  const iPad = /iPad/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (embedded && window.grabfuTouchDevice && (noFullscreen || iPad)) {
    fill.hidden = false;
    fill.addEventListener("click", () => window.open(location.href, "_blank"));
    frame.addEventListener("pointerdown", () => { fill.hidden = true; }, { once: true });
  }
})();
