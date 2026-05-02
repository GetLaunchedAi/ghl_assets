// api.js
// Tiny GHL v2 API client built on Node 18+ native fetch.
//
// Exports:
//   api(method, path, body)   -> parsed JSON, throws on non-2xx
//   paginated(path, opts)     -> async generator yielding items across pages
//   sleep(ms)
//
// Behavior:
//   - Auth + version + JSON headers added automatically
//   - Retries on 429 (rate-limited) up to 3 times with 1s/2s/4s backoff
//   - On non-2xx that isn't 429, throws an Error with status + verbatim body
//   - Adds a small 200ms delay between non-paginated calls to stay polite

const { TOKEN, API_BASE, API_VERSION } = require('./config');
const log = require('./log');

const DEFAULT_DELAY_MS = 200;
const MAX_RETRIES_429 = 3;

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function buildUrl(p) {
  if (/^https?:\/\//i.test(p)) return p;
  if (!p.startsWith('/')) p = '/' + p;
  return API_BASE + p;
}

function buildHeaders(hasBody) {
  const h = {
    Authorization: `Bearer ${TOKEN}`,
    Version: API_VERSION,
    Accept: 'application/json',
  };
  if (hasBody) h['Content-Type'] = 'application/json';
  return h;
}

async function api(method, path, body, opts = {}) {
  const url = buildUrl(path);
  const init = {
    method,
    headers: buildHeaders(!!body),
  };
  if (body !== undefined && body !== null) {
    init.body = typeof body === 'string' ? body : JSON.stringify(body);
  }

  let attempt = 0;
  let lastErr;

  while (attempt <= MAX_RETRIES_429) {
    let res;
    try {
      res = await fetch(url, init);
    } catch (netErr) {
      // Network error: retry up to MAX_RETRIES_429 with backoff.
      lastErr = netErr;
      if (attempt === MAX_RETRIES_429) {
        throw new Error(`[api] ${method} ${path} network failure after ${attempt} retries: ${netErr.message}`);
      }
      const wait = Math.pow(2, attempt) * 1000;
      log.warn(`network error, retrying in ${wait}ms`, method, path, netErr.message);
      await sleep(wait);
      attempt++;
      continue;
    }

    const text = await res.text();
    let parsed = null;
    if (text) {
      try { parsed = JSON.parse(text); } catch (e) { parsed = text; }
    }

    if (res.status === 429) {
      if (attempt === MAX_RETRIES_429) {
        throw new Error(`[api] ${method} ${path} rate-limited; gave up after ${attempt} retries`);
      }
      const wait = Math.pow(2, attempt) * 1000;
      log.warn(`429 rate-limited, retrying in ${wait}ms`, method, path);
      await sleep(wait);
      attempt++;
      continue;
    }

    if (res.status < 200 || res.status >= 300) {
      const bodyForErr = typeof parsed === 'string' ? parsed : JSON.stringify(parsed);
      const err = new Error(
        `[api] ${method} ${path} -> HTTP ${res.status}\n` +
        `body: ${bodyForErr}`
      );
      err.status = res.status;
      err.body = parsed;
      err.method = method;
      err.path = path;
      throw err;
    }

    // Polite delay between successful calls (skipped if caller opts out).
    if (!opts.noDelay) await sleep(DEFAULT_DELAY_MS);
    return parsed;
  }

  // Should not be reachable.
  throw lastErr || new Error(`[api] ${method} ${path} exhausted retries`);
}

// paginated: yields each item from a list endpoint, walking pages.
// GHL list endpoints typically accept a `limit` and either `skip` or `startAfterId`.
// We support both patterns by inspecting the response shape.
//
// Usage:
//   for await (const item of paginated('/locations/.../customFields', { itemsKey: 'customFields' })) { ... }
async function* paginated(path, opts = {}) {
  const itemsKey = opts.itemsKey;       // optional explicit key, else auto-detect
  const limit = opts.limit || 100;
  let skip = 0;
  let safety = 0;

  // eslint-disable-next-line no-constant-condition
  while (true) {
    if (safety++ > 100) throw new Error(`[paginated] safety stop at 100 pages on ${path}`);

    const sep = path.includes('?') ? '&' : '?';
    const pagedPath = `${path}${sep}limit=${limit}&skip=${skip}`;
    const data = await api('GET', pagedPath);

    // Find the array in the response.
    let items;
    if (itemsKey && Array.isArray(data?.[itemsKey])) {
      items = data[itemsKey];
    } else if (Array.isArray(data)) {
      items = data;
    } else {
      // Auto-detect first array-valued key.
      const k = data && typeof data === 'object'
        ? Object.keys(data).find((k) => Array.isArray(data[k]))
        : null;
      items = k ? data[k] : [];
    }

    if (!items || items.length === 0) return;
    for (const it of items) yield it;
    if (items.length < limit) return;
    skip += items.length;
  }
}

module.exports = { api, paginated, sleep };
