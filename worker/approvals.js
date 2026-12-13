// Store for the panel's login approvals (worker/device.js): a Durable Object instead of KV.
//
// Why: KV is eventually consistent. Each Cloudflare location keeps a read for up to 60 s, so the Mac app kept seeing
// "nothing waiting" and the browser kept seeing "still waiting" for up to a minute after the other side had written.
// A Durable Object has one copy for the whole world: a write is seen by the next read, wherever it comes from, so the
// app sees a login within its 3 s poll and the browser opens within its 2 s poll after Approve.
//
// One object (name "panel") holds a few small keys: approve:<id> (the request) and approve:pending (the id waiting).
// Values keep their own expiry time; an alarm clears old ones. Binding APPROVALS (wrangler.toml, class Approvals,
// SQLite storage, available on the free plan). Without the binding (an older deploy) it falls back to KV.
import { DurableObject } from 'cloudflare:workers';

export class Approvals extends DurableObject {
  async getKey(key) {
    const e = await this.ctx.storage.get(key);
    if (!e) return null;
    if (e.exp && e.exp < Date.now()) { await this.ctx.storage.delete(key); return null; }
    return e.v;
  }
  async putKey(key, value, ttlSec) {
    const exp = Date.now() + ttlSec * 1000;
    await this.ctx.storage.put(key, { v: value, exp });
    const alarm = await this.ctx.storage.getAlarm();
    if (!alarm || alarm > exp + 1000) await this.ctx.storage.setAlarm(exp + 1000);
  }
  async delKey(key) { await this.ctx.storage.delete(key); }
  // take approve:pending only if it still points at this id
  async clearPending(id) {
    const e = await this.ctx.storage.get('approve:pending');
    if (e && e.v === id) await this.ctx.storage.delete('approve:pending');
  }
  async alarm() {
    const now = Date.now();
    let next = 0;
    for (const [k, e] of await this.ctx.storage.list()) {
      if (!e || !e.exp || e.exp < now) await this.ctx.storage.delete(k);
      else if (!next || e.exp < next) next = e.exp;
    }
    if (next) await this.ctx.storage.setAlarm(next + 1000);
  }
}

// { get(key) → value|null, put(key, value, ttlSec), del(key), clearPending(id) }; values are plain JSON values.
export function approvalStore(env) {
  if (env.APPROVALS) {
    const o = env.APPROVALS.get(env.APPROVALS.idFromName('panel'));
    return { get: (k) => o.getKey(k), put: (k, v, ttl) => o.putKey(k, v, ttl), del: (k) => o.delKey(k), clearPending: (id) => o.clearPending(id) };
  }
  const kv = env.CV_SETTINGS;
  return {
    get: async (k) => { const s = await kv.get(k); if (s == null) return null; try { return JSON.parse(s); } catch { return s; } },
    put: (k, v, ttl) => kv.put(k, JSON.stringify(v), { expirationTtl: ttl }),
    del: (k) => kv.delete(k),
    clearPending: async (id) => { if ((await kv.get('approve:pending')) === JSON.stringify(id) || (await kv.get('approve:pending')) === id) await kv.delete('approve:pending'); },
  };
}
