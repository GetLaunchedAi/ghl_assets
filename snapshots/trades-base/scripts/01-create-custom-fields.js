// 01-create-custom-fields.js
// Create custom fields on the GHL location, idempotently.
// - Reads data/custom-fields.json
// - Lists existing fields and skips any whose name matches (case-insensitive)
// - POSTs new fields with the GHL v2 customFields shape
// - Writes a manifest of {name -> id} for downstream scripts

const fs = require('fs');
const path = require('path');
const { LOCATION_ID } = require('./lib/config');
const { api } = require('./lib/api');
const log = require('./lib/log');

const SPEC_PATH = path.join(__dirname, 'data', 'custom-fields.json');
const OUTPUT_DIR = path.join(__dirname, 'output');
const OUTPUT_PATH = path.join(OUTPUT_DIR, 'custom-fields.created.json');

// Build the GHL POST body for a single field spec entry.
function toGhlPayload(spec) {
  // GHL API has a typo: MONETORY (not MONETARY). Translate.
  let dataType = spec.dataType;
  if (dataType === 'MONETARY') dataType = 'MONETORY';

  const payload = {
    name: spec.name,
    dataType,
    model: spec.model,
    placeholder: spec.placeholder || '',
  };

  // SINGLE_OPTIONS / MULTIPLE_OPTIONS / RADIO / CHECKBOX want options: ["string", ...]
  const optionsTypes = new Set(['SINGLE_OPTIONS', 'MULTIPLE_OPTIONS', 'RADIO', 'CHECKBOX']);
  if (optionsTypes.has(dataType)) {
    let opts = Array.isArray(spec.options) ? spec.options.map((l) => String(l)) : [];
    // CHECKBOX needs at least one option; use ["Yes"] for boolean-style.
    if (dataType === 'CHECKBOX' && opts.length === 0) opts = ['Yes'];
    if (opts.length === 0) {
      throw new Error(`field "${spec.name}" type ${dataType} requires options`);
    }
    payload.options = opts;
  }

  return payload;
}

// Fetch current fields on the location. GHL scopes by model — fetch both
// contact and opportunity fields and merge.
async function listExistingFields() {
  async function fetchOne(model) {
    const path = model
      ? `/locations/${LOCATION_ID}/customFields?model=${model}`
      : `/locations/${LOCATION_ID}/customFields`;
    const res = await api('GET', path);
    if (Array.isArray(res)) return res;
    if (Array.isArray(res?.customFields)) return res.customFields;
    if (res && typeof res === 'object') {
      const k = Object.keys(res).find((k) => Array.isArray(res[k]));
      if (k) return res[k];
    }
    return [];
  }
  const [contact, opportunity] = await Promise.all([
    fetchOne('contact'),
    fetchOne('opportunity'),
  ]);
  return [...contact, ...opportunity];
}

async function main() {
  if (!fs.existsSync(SPEC_PATH)) {
    log.error(`spec file missing: ${SPEC_PATH}`);
    process.exit(1);
  }
  const spec = JSON.parse(fs.readFileSync(SPEC_PATH, 'utf8'));
  if (!Array.isArray(spec.fields) || spec.fields.length === 0) {
    log.error('spec.fields is empty');
    process.exit(1);
  }

  log.info(`loaded ${spec.fields.length} field spec(s) from ${SPEC_PATH}`);

  log.info('fetching existing custom fields from GHL...');
  let existing;
  try {
    existing = await listExistingFields();
  } catch (e) {
    log.error('failed to list existing custom fields', e.message);
    process.exit(1);
  }
  log.info(`found ${existing.length} existing field(s) on location ${LOCATION_ID}`);

  // Build a map keyed by lowercased name for skip detection.
  const byName = new Map();
  for (const f of existing) {
    if (f && f.name) byName.set(String(f.name).toLowerCase(), f);
  }

  // Manifest accumulates name -> { id, created }
  const manifest = {};
  let createdCount = 0;
  let skippedCount = 0;

  for (const fieldSpec of spec.fields) {
    const key = fieldSpec.name.toLowerCase();
    const existingField = byName.get(key);

    if (existingField) {
      log.info(`skip: "${fieldSpec.name}" already exists (id=${existingField.id})`);
      manifest[fieldSpec.name] = { id: existingField.id, created: false, model: existingField.model || fieldSpec.model };
      skippedCount++;
      continue;
    }

    const payload = toGhlPayload(fieldSpec);
    try {
      const res = await api('POST', `/locations/${LOCATION_ID}/customFields`, payload);
      // Response shape is typically { customField: { id, ... } } or the field object directly.
      const created = res?.customField || res?.field || res;
      const id = created?.id || created?._id || null;
      log.success(`created "${fieldSpec.name}" id=${id} (${fieldSpec.dataType}, ${fieldSpec.model})`);
      manifest[fieldSpec.name] = { id, created: true, model: fieldSpec.model, dataType: fieldSpec.dataType };
      createdCount++;
    } catch (e) {
      // GHL "already exists" comes back as 400 with existingId in body.meta — treat as skip.
      const body = typeof e.body === 'string' ? (() => { try { return JSON.parse(e.body); } catch { return null; } })() : e.body;
      const existingId = body?.meta?.existingId;
      if (existingId) {
        log.info(`skip: "${fieldSpec.name}" already exists per API (id=${existingId})`);
        manifest[fieldSpec.name] = { id: existingId, created: false, model: fieldSpec.model };
        skippedCount++;
        continue;
      }
      log.error(`failed to create "${fieldSpec.name}"`, `status=${e.status}`, `body=${typeof e.body === 'string' ? e.body : JSON.stringify(e.body)}`);
      log.error(`payload was: ${JSON.stringify(payload)}`);
      manifest[fieldSpec.name] = { id: null, created: false, error: { status: e.status, body: e.body } };
    }
  }

  if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(manifest, null, 2));
  log.success(`wrote manifest -> ${OUTPUT_PATH}`);
  log.info(`summary: created=${createdCount} skipped=${skippedCount} total=${spec.fields.length}`);
}

main().catch((e) => {
  log.error('unhandled', e.message);
  if (e.stack) console.error(e.stack);
  process.exit(1);
});
