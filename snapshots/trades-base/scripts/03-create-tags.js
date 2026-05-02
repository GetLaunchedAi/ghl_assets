// 03-create-tags.js
// Create static tags on the GHL location, idempotently.
// GHL often creates tags lazily on first contact-tag attach, so a dedicated
// tags endpoint may not exist for Private Integration tokens. We attempt the
// documented endpoint and gracefully no-op on 404/501.
// - Reads data/tags.json
// - Lists existing tags and skips matches (case-insensitive)
// - POSTs each missing tag with { name }
// - Writes manifest

const fs = require('fs');
const path = require('path');
const { LOCATION_ID } = require('./lib/config');
const { api } = require('./lib/api');
const log = require('./lib/log');

const SPEC_PATH = path.join(__dirname, 'data', 'tags.json');
const OUTPUT_DIR = path.join(__dirname, 'output');
const OUTPUT_PATH = path.join(OUTPUT_DIR, 'tags.created.json');

async function listExistingTags() {
  try {
    const res = await api('GET', `/locations/${LOCATION_ID}/tags`);
    if (Array.isArray(res)) return res;
    if (Array.isArray(res?.tags)) return res.tags;
    if (res && typeof res === 'object') {
      const k = Object.keys(res).find((k) => Array.isArray(res[k]));
      if (k) return res[k];
    }
    return [];
  } catch (e) {
    if (e.status === 404 || e.status === 501) {
      log.warn(`GET /tags returned ${e.status}; tags endpoint not supported on this token. Tags will be created lazily by GHL on first attach. Skipping seed.`);
      return null; // signal: endpoint not supported
    }
    throw e;
  }
}

async function main() {
  if (!fs.existsSync(SPEC_PATH)) {
    log.error(`spec file missing: ${SPEC_PATH}`);
    process.exit(1);
  }
  const spec = JSON.parse(fs.readFileSync(SPEC_PATH, 'utf8'));
  if (!Array.isArray(spec.tags) || spec.tags.length === 0) {
    log.error('spec.tags is empty');
    process.exit(1);
  }
  log.info(`loaded ${spec.tags.length} tag(s)`);

  log.info('fetching existing tags...');
  const existing = await listExistingTags();

  // If endpoint unsupported, write a manifest noting that and exit 0.
  if (existing === null) {
    if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR, { recursive: true });
    fs.writeFileSync(OUTPUT_PATH, JSON.stringify({
      _note: 'GHL tags endpoint not supported on this Private Integration token. Tags will be created lazily on first attach.',
      tags: spec.tags.map((name) => ({ name, created: false, lazy: true })),
    }, null, 2));
    log.success(`wrote manifest (lazy mode) -> ${OUTPUT_PATH}`);
    return;
  }

  log.info(`found ${existing.length} existing tag(s)`);
  const byName = new Set(existing.map((t) => String(t.name || t).toLowerCase()));

  const manifest = { tags: [] };
  let createdCount = 0;
  let skippedCount = 0;

  for (const tagName of spec.tags) {
    const key = tagName.toLowerCase();
    if (byName.has(key)) {
      log.info(`skip: tag "${tagName}" already exists`);
      manifest.tags.push({ name: tagName, created: false });
      skippedCount++;
      continue;
    }

    try {
      const res = await api('POST', `/locations/${LOCATION_ID}/tags`, { name: tagName });
      const created = res?.tag || res;
      const id = created?.id || created?._id || null;
      log.success(`created tag "${tagName}" id=${id}`);
      manifest.tags.push({ name: tagName, created: true, id });
      createdCount++;
    } catch (e) {
      if (e.status === 404 || e.status === 501) {
        log.warn(`POST /tags returned ${e.status}; switching to lazy mode for remaining tags`);
        manifest.tags.push({ name: tagName, created: false, lazy: true });
        // Push remaining ones as lazy too and break.
        const idx = spec.tags.indexOf(tagName);
        for (let i = idx + 1; i < spec.tags.length; i++) {
          manifest.tags.push({ name: spec.tags[i], created: false, lazy: true });
        }
        break;
      }
      // 422 / 400 — most likely the tag already existed but was missed by our list call.
      // Treat duplicate-name as a soft skip; surface other body content for debug.
      const bodyStr = typeof e.body === 'string' ? e.body : JSON.stringify(e.body);
      if (/already exists|duplicate/i.test(bodyStr)) {
        log.info(`skip (server says exists): "${tagName}"`);
        manifest.tags.push({ name: tagName, created: false });
        skippedCount++;
        continue;
      }
      log.error(`failed to create tag "${tagName}"`, `status=${e.status}`, `body=${bodyStr}`);
      manifest.tags.push({ name: tagName, created: false, error: { status: e.status, body: e.body } });
    }
  }

  if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(manifest, null, 2));
  log.success(`wrote manifest -> ${OUTPUT_PATH}`);
  log.info(`summary: created=${createdCount} skipped=${skippedCount} total=${spec.tags.length}`);
}

main().catch((e) => {
  log.error('unhandled', e.message);
  if (e.stack) console.error(e.stack);
  process.exit(1);
});
