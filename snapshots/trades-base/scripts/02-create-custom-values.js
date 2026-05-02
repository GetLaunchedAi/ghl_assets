// 02-create-custom-values.js
// Create account-level custom values on the GHL location, idempotently.
// - Reads data/custom-values.json
// - Lists existing values and skips any whose name matches (case-insensitive)
// - POSTs new values with { name, value }
// - Reports placeholders that the operator must fill in
// - Writes a manifest of {name -> id} for downstream scripts

const fs = require('fs');
const path = require('path');
const { LOCATION_ID } = require('./lib/config');
const { api } = require('./lib/api');
const log = require('./lib/log');

const SPEC_PATH = path.join(__dirname, 'data', 'custom-values.json');
const OUTPUT_DIR = path.join(__dirname, 'output');
const OUTPUT_PATH = path.join(OUTPUT_DIR, 'custom-values.created.json');

async function listExistingValues() {
  const res = await api('GET', `/locations/${LOCATION_ID}/customValues`);
  if (Array.isArray(res)) return res;
  if (Array.isArray(res?.customValues)) return res.customValues;
  if (res && typeof res === 'object') {
    const k = Object.keys(res).find((k) => Array.isArray(res[k]));
    if (k) return res[k];
  }
  return [];
}

async function main() {
  if (!fs.existsSync(SPEC_PATH)) {
    log.error(`spec file missing: ${SPEC_PATH}`);
    process.exit(1);
  }
  const spec = JSON.parse(fs.readFileSync(SPEC_PATH, 'utf8'));
  if (!Array.isArray(spec.values) || spec.values.length === 0) {
    log.error('spec.values is empty');
    process.exit(1);
  }
  log.info(`loaded ${spec.values.length} custom value spec(s)`);

  log.info('fetching existing custom values...');
  let existing;
  try {
    existing = await listExistingValues();
  } catch (e) {
    log.error('failed to list existing custom values', e.message);
    process.exit(1);
  }
  log.info(`found ${existing.length} existing value(s)`);

  const byName = new Map();
  for (const v of existing) {
    if (v && v.name) byName.set(String(v.name).toLowerCase(), v);
  }

  const manifest = {};
  const placeholders = [];
  let createdCount = 0;
  let skippedCount = 0;

  for (const valSpec of spec.values) {
    const key = valSpec.name.toLowerCase();
    const existingVal = byName.get(key);

    if (existingVal) {
      log.info(`skip: "${valSpec.name}" already exists (id=${existingVal.id})`);
      manifest[valSpec.name] = { id: existingVal.id, created: false, category: valSpec.category };
      skippedCount++;
      if (valSpec.placeholder) placeholders.push(valSpec.name);
      continue;
    }

    const payload = { name: valSpec.name, value: String(valSpec.value) };
    try {
      const res = await api('POST', `/locations/${LOCATION_ID}/customValues`, payload);
      const created = res?.customValue || res?.value || res;
      const id = created?.id || created?._id || null;
      log.success(`created "${valSpec.name}" id=${id} category=${valSpec.category}`);
      manifest[valSpec.name] = { id, created: true, category: valSpec.category, placeholder: !!valSpec.placeholder };
      if (valSpec.placeholder) placeholders.push(valSpec.name);
      createdCount++;
    } catch (e) {
      log.error(`failed to create "${valSpec.name}"`, `status=${e.status}`, `body=${typeof e.body === 'string' ? e.body : JSON.stringify(e.body)}`);
      manifest[valSpec.name] = { id: null, created: false, error: { status: e.status, body: e.body } };
    }
  }

  if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(manifest, null, 2));
  log.success(`wrote manifest -> ${OUTPUT_PATH}`);
  log.info(`summary: created=${createdCount} skipped=${skippedCount} total=${spec.values.length}`);

  if (placeholders.length) {
    log.warn(`${placeholders.length} value(s) contain operator placeholders and must be filled in before go-live:`);
    for (const n of placeholders) log.warn(`  - ${n}`);
  } else {
    log.success('no placeholder values flagged');
  }
}

main().catch((e) => {
  log.error('unhandled', e.message);
  if (e.stack) console.error(e.stack);
  process.exit(1);
});
