import { fireEvent, render, screen, waitFor, cleanup } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { startAnalytics, forgetAnalytics } from "../src/lib/playtest";

vi.mock("next/head", () => ({ default: () => null }));
vi.mock("../src/hooks/useUnityBuildVersion", () => ({ browserSupportsAstc: () => true }));
vi.mock("../src/context/ViewportRequirementsContext", () => ({ useViewportRequirements: () => ({ viewportHeight: 844 }) }));
vi.mock("../src/hooks/useCanvasWidth", () => ({ useCanvasWidth: () => 390 }));
vi.mock("../src/hooks/useUnityDevicePixelRatio", () => ({ useUnityDevicePixelRatio: () => ({ effectiveDevicePixelRatio: 3 }) }));
vi.mock("react-unity-webgl", () => ({
  Unity: () => <canvas aria-label="player" />,
  useUnityContext: () => ({ unityProvider: {}, isLoaded: true }),
}));
import Page from "../src/pages/playtest";

const build = '20261231-0000-abcd';
const pending = () => Object.keys(localStorage).filter(k => k.includes('.pending.')).map(k => JSON.parse(localStorage.getItem(k)!));
afterEach(() => {
  cleanup(); forgetAnalytics(); localStorage.clear();
  vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.useRealTimers();
  history.replaceState({}, '', '/playtest');
});

test('refusing still allows loading, preserves save, waits for Unity readiness and shows storage warning', async () => {
  vi.stubEnv('NEXT_PUBLIC_PLAYTEST_EVENTS', '/events');
  const fetcher = vi.fn().mockResolvedValue({ok:true,json:async()=>({buildId:build,authMode:'playtest',textureCompression:'astc'})});
  vi.stubGlobal('fetch', fetcher);
  localStorage.setItem('aurayale.playtest.save.v1.SchemaVersion','1');
  localStorage.setItem('aurayale.playtest.v1.identity','{}');
  render(<Page/>);
  fireEvent.click(screen.getByText("開始或繼續遠征"));
  await screen.findByLabelText("player");
  expect(screen.getByRole("status")).toBeTruthy();
  fireEvent(window,new CustomEvent('aurayale:exhibition-notice',{detail:'game_ready'}));
  expect(screen.queryByRole("status")).toBeNull();
  fireEvent(window,new Event('aurayale:exhibition-storage-error'));
  expect(screen.getByRole('alert')).toBeTruthy();
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(window.AurayalePlaytestV1).toBeUndefined();
  expect(localStorage.length).toBe(1);
});

test('offline replay keeps ids, direct return preserves first touch, clear rotates id', async () => {
  history.replaceState({}, '', '/playtest?src=discord&creative=a&token=secret');
  const fetcher = vi.fn().mockRejectedValueOnce(Error('offline')).mockImplementation(async (_,init) =>
    ({ok:true,json:async()=>({inserted:JSON.parse(init.body).length,duplicates:0})}));
  vi.stubGlobal('fetch', fetcher);
  const page = startAnalytics(build,'/events')!;
  const first = pending()[0];
  expect(first.source).toBe('discord');
  expect(JSON.stringify(first)).not.toContain('secret');
  await waitFor(()=>expect(fetcher).toHaveBeenCalledTimes(1));
  window.dispatchEvent(new Event('online'));
  await waitFor(()=>expect(pending()).toHaveLength(0));
  expect(fetcher.mock.calls[1][1].body).toEqual(fetcher.mock.calls[0][1].body);
  page.stop();
  history.replaceState({}, '', '/playtest');
  const back = startAnalytics(build,'/events')!;
  expect(pending()[0]).toMatchObject({source:'direct',first_source:'discord',anonymous_id:first.anonymous_id});
  expect(pending()[0].session_id).not.toBe(first.session_id);
  back.stop(); localStorage.clear();
  const fresh = startAnalytics(build,'/events')!;
  expect(pending()[0].anonymous_id).not.toBe(first.anonymous_id);
  fresh.stop();
});

test('background does not count or restart a session', () => {
  vi.useFakeTimers();
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(Error()));
  const hidden = vi.spyOn(document,'hidden','get').mockReturnValue(false);
  const page = startAnalytics(build,'/events')!;
  vi.advanceTimersByTime(15000);
  hidden.mockReturnValue(true); document.dispatchEvent(new Event('visibilitychange'));
  vi.advanceTimersByTime(60000);
  hidden.mockReturnValue(false); document.dispatchEvent(new Event('visibilitychange'));
  vi.advanceTimersByTime(15000);
  expect(pending().filter(r=>r.event_name==='heartbeat').map(r=>r.properties.foreground_seconds)).toEqual([30]);
  expect(pending().filter(r=>r.event_name==='session_start')).toHaveLength(1);
  page.stop();
});

test.skipIf(!process.env.PLAYTEST_BRIDGE)('real Unity plugin -> host -> local API receipts',async()=>{
  const library: Record<string,(s:string)=>void> = {};
  runInNewContext(readFileSync(process.env.PLAYTEST_BRIDGE!,'utf8'), {
    LibraryManager:{library},mergeInto:Object.assign,window,document,localStorage,crypto,performance,UTF8ToString:(s:string)=>s,
  });
  const page = startAnalytics(build,'http://127.0.0.1:45313/api/playtest/v1/events')!;
  await waitFor(()=>expect(pending()).toHaveLength(0));
  page.send('new_save'); page.send('game_ready');
  const signal = (kind:string,fields={}) => library.PlaytestRecord(JSON.stringify({kind,...fields}));
  signal('start',{stage:'InGameTutorial',tutorial:true,forced:true});
  signal('hand',{count:1,patterns:['SuitMatch']});
  signal('win'); signal('complete');
  expect(pending()).toHaveLength(9);
  await page.flush();
  expect(pending()).toHaveLength(0);
  page.stop();
});
