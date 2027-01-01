import { useEffect, useRef, useState } from "react";
import Head from "next/head";
import { Unity, useUnityContext } from "react-unity-webgl";
import { browserSupportsAstc } from "../hooks/useUnityBuildVersion";
import { useViewportRequirements } from "../context/ViewportRequirementsContext";
import { useCanvasWidth } from "../hooks/useCanvasWidth";
import { useUnityDevicePixelRatio } from "../hooks/useUnityDevicePixelRatio";
import { useUnitySingleTouch } from "../hooks/useUnitySingleTouch";
import { forgetAnalytics, startAnalytics } from "../lib/playtest";

type Analytics = ReturnType<typeof startAnalytics>;
export default function Playtest() {
  const analytics = useRef<Analytics>(undefined);
  const [build, setBuild] = useState("");
  const [consent, setConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [warning, setWarning] = useState("");
  const [ready, setReady] = useState(false);
  const [link, setLink] = useState("");
  const started = useRef(false);

  useEffect(() => {
    let storageFailed = false;
    function storage() {
      if (storageFailed) return;
      storageFailed = true;
      setWarning("瀏覽器無法儲存進度，關閉後可能需要重新開始。");
      analytics.current?.send("storage_failure");
    }
    function notice(event: Event) {
      const key = (event as CustomEvent).detail;
      if (key === "deckInvalid") setWarning("請先在牌組中裝備十張不同的珠寶牌。");
      if (key === "stageUnavailable") setWarning("此關卡尚未開放，請選擇其他關卡。");
      if (storageFailed && ["restore_success","new_save","restore_failure"].includes(key)) return;
      if (!["restore_success","restore_failure","new_save","game_ready"].includes(key)) return;
      if (key === "restore_failure") setWarning("牌組無法還原，已改用初始牌組。");
      if (key === "game_ready") setReady(true);
      analytics.current?.send(key);
    }
    window.addEventListener("aurayale:exhibition-notice", notice);
    window.addEventListener("aurayale:exhibition-storage-error", storage);
    return () => {
      window.removeEventListener("aurayale:exhibition-notice", notice);
      window.removeEventListener("aurayale:exhibition-storage-error", storage);
      analytics.current?.stop();
    };
  }, []);

  function fail(reason: string) {
    analytics.current?.send("load_failure", { reason });
    void analytics.current?.flush();
    setError(reason === "unsupported" ? "此試玩包需要支援 ASTC 的瀏覽器，請改用手機開啟。" : "遊戲載入失敗，請檢查連線後重試。");
  }
  useEffect(() => {
    if (!build || ready || error) return;
    const timer = window.setTimeout(() => fail("timeout"), 180000);
    return () => clearTimeout(timer);
  }, [build, ready, error]);

  async function start() {
    if (started.current) return;
    started.current = true;
    setLoading(true);
    if (!consent) forgetAnalytics();
    try {
      const res = await fetch("/PlaytestBuild/version.json", { cache: "no-store", signal: AbortSignal.timeout(15000) });
      const m = await res.json();
      if (!res.ok || m.authMode !== "playtest" || m.textureCompression !== "astc" ||
          !/^\d{8}-\d{4}-[a-z0-9]+$/.test(m.buildId)) throw Error();
      if (consent) analytics.current = startAnalytics(m.buildId);
      if (!browserSupportsAstc()) return fail("unsupported");
      setBuild(m.buildId);
    } catch {
      if (consent) analytics.current = startAnalytics("unknown");
      fail("manifest");
    }
  }
  async function copy() {
    const url = location.origin + "/playtest";
    try { await navigator.clipboard.writeText(url); setLink("已複製續玩連結"); }
    catch { setLink(url); }
  }
  return <main className="fixed inset-0 flex items-center justify-center overflow-auto bg-[#100d1c] text-white">
    <Head><title>奧拉遠征 · 試玩</title><meta name="referrer" content="no-referrer" /></Head>
    {error ? <div role="alert" className="p-6">{error}<button className="block p-3 underline" onClick={() => location.reload()}>重新載入</button></div>
      : build ? <Player build={build} ready={ready} fail={fail} />
      : loading ? <p role="status">正在確認遊戲版本…</p>
      : <section className="max-w-sm space-y-5 p-6">
        <h1 className="text-3xl font-bold text-amber-200">奧拉遠征</h1>
        <p>進度只存在目前瀏覽器。請用同一台裝置和瀏覽器續玩，清除資料或使用私密模式可能遺失進度。</p>
        <button className="underline" onClick={copy}>複製續玩連結</button>
        <p role="status" className="break-all">{link}</p>
        {process.env.NEXT_PUBLIC_PLAYTEST_EVENTS && <label className="block text-sm leading-6 text-white/80">
          <input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} /> 同意以匿名識別碼記錄來源、裝置類型、遊玩與回訪行為，供團隊分析試玩體驗，保存 90 天。可不勾選直接遊玩。下次不勾選開始會清除本機分析識別碼及待送資料。
        </label>}
        <button className="w-full rounded-xl bg-amber-200 p-4 font-bold text-slate-950" onClick={start}>開始或繼續遠征</button>
      </section>}
    {warning && <button role="alert" className="absolute bottom-5 z-50 rounded-xl bg-red-950 p-4" onClick={() => setWarning("")}>{warning} ×</button>}
  </main>;
}

function Player({ build, ready, fail }: { build: string; ready: boolean; fail: (reason: string) => void }) {
  const base = `/PlaytestBuild/${build}`;
  const { unityProvider, isLoaded, loadingProgression, initialisationError } = useUnityContext({
    loaderUrl: `${base}/Build.loader.js`, dataUrl: `${base}/Build.data.unityweb`,
    frameworkUrl: `${base}/Build.framework.unityweb`, codeUrl: `${base}/Build.wasm.unityweb`,
    streamingAssetsUrl: `${base}/StreamingAssets`, companyName: "MustaverseDigital",
    productName: "AurayalePlaytest", productVersion: build,
  });
  const { viewportHeight } = useViewportRequirements();
  const canvasWidth = useCanvasWidth(viewportHeight);
  const canvasRef = useUnitySingleTouch();
  const dpr = useUnityDevicePixelRatio({ canvasWidth, canvasHeight: viewportHeight });
  useEffect(() => { if (initialisationError) fail("unity"); }, [initialisationError, fail]);
  return <>
    {(!isLoaded || !ready) && <p role="status" className="absolute">{isLoaded ? "正在還原進度…" : "下載中 " + Math.round(loadingProgression * 100) + "%"}</p>}
    <Unity ref={canvasRef} unityProvider={unityProvider} devicePixelRatio={dpr.effectiveDevicePixelRatio}
      style={{ width: canvasWidth || "100%", height: viewportHeight || "100dvh", visibility: isLoaded && ready ? "visible" : "hidden", touchAction: "none" }} />
  </>;
}
