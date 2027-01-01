// Browser-only. Storage used here is independent of Unity's local save.
const prefix = 'aurayale.playtest.v1.';
const identity = prefix + 'identity';
const pending = prefix + 'pending.';
type Fact = {
  schema_version: 1; event_id: string; event_name: string; occurred_at: string;
  anonymous_id: string; session_id: string; build: string; properties: object;
};
type Host = Pick<Fact, 'anonymous_id'|'session_id'|'build'> & {
  consent: boolean; enqueue: (event: Fact) => boolean;
};
declare global {
  interface Window {
    AurayalePlaytestV1?: Host;
    __aurayaleGameplayV1?: { dispose(): void };
  }
}
export function forgetAnalytics() {
  if (window.AurayalePlaytestV1) window.AurayalePlaytestV1.consent = false;
  window.__aurayaleGameplayV1?.dispose();
  delete window.AurayalePlaytestV1;
  try {
    Object.keys(localStorage).filter(k => k.startsWith(prefix)).forEach(k => localStorage.removeItem(k));
  } catch { /* storage unavailable */ }
}

export function startAnalytics(build: string, endpoint = process.env.NEXT_PUBLIC_PLAYTEST_EVENTS) {
  if (!endpoint) return;
  try {
    const query = new URLSearchParams(location.search);
    const source = query.get('src') || '';
    const creative = query.get('creative') || '';
    const touch = {
      source: ['discord','reddit','instagram','facebook','youtube','threads'].includes(source) ? source : 'direct',
      creative: ['a','b','c'].includes(creative) ? creative : 'none',
    };
    const stored = localStorage.getItem(identity);
    const profile = stored ? JSON.parse(stored) : {
      id: crypto.randomUUID(), first_source: touch.source, first_creative: touch.creative,
    };
    if (!stored) localStorage.setItem(identity, JSON.stringify(profile));
    const context = {
      ...touch, first_source: profile.first_source, first_creative: profile.first_creative,
      device: /iPad|Tablet/i.test(navigator.userAgent) ? 'tablet' :
        /Mobile|Android/i.test(navigator.userAgent) ? 'mobile' : 'desktop',
      cohort: process.env.NEXT_PUBLIC_PLAYTEST_COHORT || 'qa',
    };
    const ids = { anonymous_id: profile.id, session_id: crypto.randomUUID(), build };
    let busy = false, next = 0, failures = 0;
    let request: AbortController | undefined;
    const keys = () => Object.keys(localStorage).filter(k => k.startsWith(pending));
    const active = () => host.consent && JSON.parse(localStorage.getItem(identity) || 'null')?.id === profile.id;
    const host: Host = {
      ...ids, consent: true,
      enqueue(event) {
        try {
          if (!active() || event.anonymous_id !== profile.id || event.session_id !== ids.session_id ||
              event.build !== ids.build || keys().length >= 500) return false;
          localStorage.setItem(pending + event.event_id, JSON.stringify({ ...event, ...context }));
          return true;
        } catch { return false; }
      },
    };
    window.AurayalePlaytestV1 = host;
    function send(event_name: string, properties = {}) {
      host.enqueue({ ...ids, schema_version: 1, event_id: crypto.randomUUID(),
        occurred_at: new Date().toISOString(), event_name, properties });
    }
    async function flush() {
      if (busy || Date.now() < next) return;
      busy = true;
      let timeout: number | undefined;
      try {
        if (!active()) return;
        const batch = keys().slice(0, 24);
        if (!batch.length) return;
        const data = batch.map(key => {
          try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; }
        });
        request = new AbortController();
        timeout = window.setTimeout(() => request?.abort(), 12000);
        const response = await fetch(endpoint!, {
          method: 'POST', body: JSON.stringify(data), headers: { 'Content-Type': 'application/json' },
          credentials: 'omit', referrerPolicy: 'no-referrer', keepalive: true,
          signal: request.signal,
        });
        const receipt = await response.json();
        if (response.ok && receipt.inserted + receipt.duplicates === batch.length) {
          batch.forEach(key => localStorage.removeItem(key));
        } else if (response.status === 422 && Number.isInteger(receipt.index) && batch[receipt.index]) {
          localStorage.removeItem(batch[receipt.index]);
        } else throw new Error('No receipt');
        failures = 0;
      } catch { next = Date.now() + Math.min(60000, 1000 * 2 ** ++failures); }
      finally { clearTimeout(timeout); request = undefined; busy = false; }
    }
    let since = document.hidden ? null : performance.now(), elapsed = 0, last = 0;
    function tick() {
      const now = performance.now();
      if (since !== null) elapsed += now - since;
      since = document.hidden ? null : now;
      if (elapsed - last >= 30000) {
        send('heartbeat', { foreground_seconds: Math.floor(elapsed / 1000) });
        last = elapsed;
      }
      void flush();
    }
    function online() { next = 0; void flush(); }
    function changed(e: StorageEvent) { if (e.key === null || e.key === identity) stop(); }
    const timer = window.setInterval(tick, 3000);
    window.addEventListener('storage', changed);
    window.addEventListener('online', online);
    document.addEventListener('visibilitychange', tick);
    function stop() {
      host.consent = false;
      request?.abort();
      clearInterval(timer);
      window.removeEventListener('storage', changed);
      window.removeEventListener('online', online);
      document.removeEventListener('visibilitychange', tick);
      if (window.AurayalePlaytestV1 === host) {
        window.__aurayaleGameplayV1?.dispose();
        delete window.AurayalePlaytestV1;
      }
    }
    send('landing_view');
    send('session_start');
    if ((performance.getEntriesByType?.('navigation')[0] as PerformanceNavigationTiming)?.type === 'reload') send('reload');
    send('game_load_start');
    void flush();
    return { send, stop, flush };
  } catch { return; }
}
