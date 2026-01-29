const cache = new Map();             // TTL = 2 000 ms
export function cached(key, ttl, fn) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.t < ttl) return hit.v;

  const p = fn();
  cache.set(key, { v: p, t: Date.now() });
  p.finally(() => setTimeout(() => cache.delete(key), ttl));
  return p;
}