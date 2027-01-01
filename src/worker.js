import { handle } from './core.js';
// Cloudflare: bind KV namespace as CARDS_KV (views + cache persistence).
// Without KV it still runs, but views/cache are per-isolate memory only.
const memory = new Map();
export default {
  async fetch(request, env) {
    const store = env.CARDS_KV
      ? { get: k => env.CARDS_KV.get(k), set: (k, v) => env.CARDS_KV.put(k, v) }
      : { get: async k => memory.get(k) ?? null, set: async (k, v) => memory.set(k, v) };
    return handle(request, env, store);
  }
};
