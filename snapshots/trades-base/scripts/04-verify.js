// 04-verify.js
// Compare the data/*.json specs to what is actually live in GHL and report drift.
// Exit code:
//   0 — everything required is in place (placeholders are warnings, not errors)
//   1 — at least one required field/value/tag is missing, OR the pipeline check fails

const fs = require('fs');
const path = require('path');
const { LOCATION_ID } = require('./lib/config');
const { api } = require('./lib/api');
const log = require('./lib/log');

const FIELDS_SPEC = path.join(__dirname, 'data', 'custom-fields.json');
const VALUES_SPEC = path.join(__dirname, 'data', 'custom-values.json');
const TAGS_SPEC = path.join(__dirname, 'data', 'tags.json');

const EXPECTED_PIPELINE_NAME = 'Jobs';
const EXPECTED_STAGES = [
  'New Lead',
  'Contacted',
  'Quoted',
  'Scheduled',
  'In Progress',
  'Completed',
  'Review Requested',
];

function loadJson(p) {
  if (!fs.existsSync(p)) throw new Error(`spec missing: ${p}`);
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

async function listAll(p, key) {
  const res = await api('GET', p);
  if (Array.isArray(res)) return res;
  if (Array.isArray(res?.[key])) return res[key];
  if (res && typeof res === 'object') {
    const k = Object.keys(res).find((k) => Array.isArray(res[k]));
    if (k) return res[k];
  }
  return [];
}

async function main() {
  let exitCode = 0;
  const errors = [];
  const warnings = [];

  const fieldsSpec = loadJson(FIELDS_SPEC);
  const valuesSpec = loadJson(VALUES_SPEC);
  const tagsSpec = loadJson(TAGS_SPEC);

  // ---------- Custom fields ----------
  log.info('verifying custom fields...');
  let liveFields = [];
  try {
    const [c, o] = await Promise.all([
      listAll(`/locations/${LOCATION_ID}/customFields?model=contact`, 'customFields'),
      listAll(`/locations/${LOCATION_ID}/customFields?model=opportunity`, 'customFields'),
    ]);
    liveFields = [...c, ...o];
  } catch (e) {
    log.error('failed to list custom fields', e.message);
    errors.push('could not list custom fields');
  }
  const liveFieldNames = new Set(liveFields.map((f) => String(f.name || '').toLowerCase()));
  const specFieldNames = new Set(fieldsSpec.fields.map((f) => f.name.toLowerCase()));

  const missingFields = fieldsSpec.fields.filter((f) => !f.system && !liveFieldNames.has(f.name.toLowerCase()));
  if (missingFields.length) {
    for (const f of missingFields) {
      log.error(`MISSING field: "${f.name}" (${f.dataType}, ${f.model})`);
      errors.push(`missing field: ${f.name}`);
    }
  } else {
    log.success(`all ${fieldsSpec.fields.length} spec fields present in GHL`);
  }

  // Informational: extras live in GHL that aren't in our spec.
  const extras = liveFields.filter((f) => f.name && !specFieldNames.has(String(f.name).toLowerCase()));
  if (extras.length) {
    log.info(`info: ${extras.length} field(s) exist in GHL but not in spec (informational, not an error):`);
    for (const f of extras) log.info(`   - "${f.name}" (id=${f.id}, model=${f.model || '?'}) — left untouched`);
  }

  // ---------- Custom values ----------
  log.info('verifying custom values...');
  let liveValues = [];
  try {
    liveValues = await listAll(`/locations/${LOCATION_ID}/customValues`, 'customValues');
  } catch (e) {
    log.error('failed to list custom values', e.message);
    errors.push('could not list custom values');
  }
  const liveValueByName = new Map();
  for (const v of liveValues) if (v?.name) liveValueByName.set(String(v.name).toLowerCase(), v);

  const missingValues = valuesSpec.values.filter((v) => !liveValueByName.has(v.name.toLowerCase()));
  for (const v of missingValues) {
    if (v.category === 'required') {
      log.error(`MISSING required custom value: "${v.name}"`);
      errors.push(`missing required value: ${v.name}`);
    } else {
      log.warn(`missing optional custom value: "${v.name}" (category=${v.category})`);
      warnings.push(`missing optional value: ${v.name}`);
    }
  }
  if (!missingValues.length) log.success(`all ${valuesSpec.values.length} spec values present in GHL`);

  // Placeholder check: spec value flagged as placeholder AND live value matches the placeholder string.
  const stillPlaceholder = [];
  for (const specVal of valuesSpec.values) {
    if (!specVal.placeholder) continue;
    const live = liveValueByName.get(specVal.name.toLowerCase());
    if (live && String(live.value) === String(specVal.value)) {
      stillPlaceholder.push(specVal.name);
    }
  }
  if (stillPlaceholder.length) {
    log.warn(`${stillPlaceholder.length} custom value(s) still hold placeholder content:`);
    for (const n of stillPlaceholder) log.warn(`  - ${n}`);
    warnings.push(`${stillPlaceholder.length} placeholder values pending`);
  }

  // Extras
  const specValueNames = new Set(valuesSpec.values.map((v) => v.name.toLowerCase()));
  const extraValues = liveValues.filter((v) => v.name && !specValueNames.has(String(v.name).toLowerCase()));
  if (extraValues.length) {
    log.info(`info: ${extraValues.length} custom value(s) exist in GHL but not in spec (informational):`);
    for (const v of extraValues) log.info(`   - "${v.name}"`);
  }

  // ---------- Tags ----------
  log.info('verifying tags...');
  let liveTags = [];
  let tagsSupported = true;
  try {
    liveTags = await listAll(`/locations/${LOCATION_ID}/tags`, 'tags');
  } catch (e) {
    if (e.status === 404 || e.status === 501) {
      log.warn(`tags endpoint not supported (HTTP ${e.status}); skipping tag verification (tags create lazily)`);
      tagsSupported = false;
    } else {
      log.error('failed to list tags', e.message);
      errors.push('could not list tags');
    }
  }

  if (tagsSupported) {
    const liveTagNames = new Set(liveTags.map((t) => String(t.name || t).toLowerCase()));
    const missingTags = tagsSpec.tags.filter((t) => !liveTagNames.has(t.toLowerCase()));
    if (missingTags.length) {
      // Tags are auto-created on first use, so a missing seeded tag is a warning, not an error.
      log.warn(`${missingTags.length} tag(s) not yet present in GHL (will auto-create on first use):`);
      for (const t of missingTags) log.warn(`  - ${t}`);
      warnings.push(`${missingTags.length} tags not seeded`);
    } else {
      log.success(`all ${tagsSpec.tags.length} seed tags present`);
    }
  }

  // ---------- Pipeline ----------
  log.info('verifying pipeline...');
  try {
    const res = await api('GET', `/opportunities/pipelines?locationId=${LOCATION_ID}`);
    const pipelines = Array.isArray(res?.pipelines) ? res.pipelines : (Array.isArray(res) ? res : []);
    const jobs = pipelines.find((p) => String(p.name || '').toLowerCase() === EXPECTED_PIPELINE_NAME.toLowerCase());
    if (!jobs) {
      log.error(`pipeline "${EXPECTED_PIPELINE_NAME}" not found`);
      errors.push('pipeline missing');
    } else {
      const stageNames = (jobs.stages || []).map((s) => s.name);
      if (stageNames.length !== EXPECTED_STAGES.length || !EXPECTED_STAGES.every((n, i) => stageNames[i] === n)) {
        log.error(`pipeline stages drift. expected: [${EXPECTED_STAGES.join(', ')}], got: [${stageNames.join(', ')}]`);
        errors.push('pipeline stages drift');
      } else {
        log.success(`pipeline "${EXPECTED_PIPELINE_NAME}" has ${stageNames.length} stages in the expected order (id=${jobs.id})`);
      }
    }
  } catch (e) {
    log.error('failed to list pipelines', e.message);
    errors.push('could not list pipelines');
  }

  // ---------- Final report ----------
  log.info('---');
  if (errors.length === 0) {
    log.success(`verify: PASS (warnings=${warnings.length})`);
  } else {
    log.error(`verify: FAIL (errors=${errors.length}, warnings=${warnings.length})`);
    for (const e of errors) log.error(`  - ${e}`);
    exitCode = 1;
  }
  process.exit(exitCode);
}

main().catch((e) => {
  log.error('unhandled', e.message);
  if (e.stack) console.error(e.stack);
  process.exit(1);
});
