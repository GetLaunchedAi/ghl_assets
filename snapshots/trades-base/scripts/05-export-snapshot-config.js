// 05-export-snapshot-config.js
// Pulls together pipeline, custom field, custom value, and tag IDs from the
// live GHL location and writes one consolidated manifest to
// output/snapshot-manifest.json. Downstream tooling (manual workflow imports,
// future API-supported workflow creation, deploy verification) should reference
// this single file rather than re-querying the API.

const fs = require('fs');
const path = require('path');
const { LOCATION_ID, API_BASE, API_VERSION } = require('./lib/config');
const { api } = require('./lib/api');
const log = require('./lib/log');

const OUTPUT_DIR = path.join(__dirname, 'output');
const OUTPUT_PATH = path.join(OUTPUT_DIR, 'snapshot-manifest.json');
const FIELDS_SPEC = path.join(__dirname, 'data', 'custom-fields.json');
const VALUES_SPEC = path.join(__dirname, 'data', 'custom-values.json');
const TAGS_SPEC = path.join(__dirname, 'data', 'tags.json');

const EXPECTED_PIPELINE_NAME = 'Jobs';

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
  const fieldsSpec = loadJson(FIELDS_SPEC);
  const valuesSpec = loadJson(VALUES_SPEC);
  const tagsSpec = loadJson(TAGS_SPEC);

  log.info('pulling live state from GHL...');

  // Pipeline
  let pipeline = null;
  try {
    const res = await api('GET', `/opportunities/pipelines?locationId=${LOCATION_ID}`);
    const pipelines = Array.isArray(res?.pipelines) ? res.pipelines : (Array.isArray(res) ? res : []);
    pipeline = pipelines.find((p) => String(p.name || '').toLowerCase() === EXPECTED_PIPELINE_NAME.toLowerCase()) || null;
  } catch (e) {
    log.warn('could not fetch pipelines', e.message);
  }

  // Custom fields
  let liveFields = [];
  try {
    const [c, o] = await Promise.all([
      listAll(`/locations/${LOCATION_ID}/customFields?model=contact`, 'customFields'),
      listAll(`/locations/${LOCATION_ID}/customFields?model=opportunity`, 'customFields'),
    ]);
    liveFields = [...c, ...o];
  } catch (e) {
    log.warn('could not fetch custom fields', e.message);
  }

  // Custom values
  let liveValues = [];
  try {
    liveValues = await listAll(`/locations/${LOCATION_ID}/customValues`, 'customValues');
  } catch (e) {
    log.warn('could not fetch custom values', e.message);
  }

  // Tags
  let liveTags = [];
  let tagsSupported = true;
  try {
    liveTags = await listAll(`/locations/${LOCATION_ID}/tags`, 'tags');
  } catch (e) {
    if (e.status === 404 || e.status === 501) {
      tagsSupported = false;
      log.warn('tags endpoint not supported; manifest will list spec tags only');
    } else {
      log.warn('could not fetch tags', e.message);
    }
  }

  // Build maps keyed by name.
  const fieldsByName = {};
  for (const f of liveFields) {
    if (f?.name) fieldsByName[f.name] = { id: f.id, model: f.model || null, dataType: f.dataType || null };
  }
  const valuesByName = {};
  for (const v of liveValues) {
    if (v?.name) valuesByName[v.name] = { id: v.id, value: v.value };
  }

  // Cross-reference spec → live so the manifest highlights drift.
  const fieldsResolved = fieldsSpec.fields.map((spec) => {
    const live = fieldsByName[spec.name];
    return {
      name: spec.name,
      model: spec.model,
      dataType: spec.dataType,
      id: live?.id || null,
      present: !!live,
    };
  });
  const valuesResolved = valuesSpec.values.map((spec) => {
    const live = valuesByName[spec.name];
    const stillPlaceholder = !!spec.placeholder && live && String(live.value) === String(spec.value);
    return {
      name: spec.name,
      category: spec.category,
      id: live?.id || null,
      present: !!live,
      placeholder: !!spec.placeholder,
      stillPlaceholder: !!stillPlaceholder,
    };
  });
  const tagsResolved = tagsSpec.tags.map((name) => {
    const present = tagsSupported
      ? liveTags.some((t) => String(t.name || t).toLowerCase() === name.toLowerCase())
      : null;
    return { name, present };
  });

  const manifest = {
    _doc: 'Consolidated snapshot manifest. Source of truth for downstream tooling. Regenerate by running `npm run export`.',
    generated: {
      at: new Date().toISOString(),
      locationId: LOCATION_ID,
      apiBase: API_BASE,
      apiVersion: API_VERSION,
    },
    tokenRotation: {
      reminder: 'Private Integration tokens are revocable per location. If rotated, update .env and re-run `npm run verify` then `npm run export`.',
    },
    pipeline: pipeline
      ? {
          id: pipeline.id,
          name: pipeline.name,
          stages: (pipeline.stages || []).map((s) => ({ id: s.id, name: s.name, position: s.position })),
        }
      : { id: null, name: EXPECTED_PIPELINE_NAME, stages: [], _warning: 'pipeline not found at export time' },
    customFields: fieldsResolved,
    customValues: valuesResolved,
    tags: {
      endpointSupported: tagsSupported,
      seed: tagsResolved,
    },
    counts: {
      fields: { spec: fieldsSpec.fields.length, present: fieldsResolved.filter((f) => f.present).length },
      values: { spec: valuesSpec.values.length, present: valuesResolved.filter((v) => v.present).length },
      tagsSeed: { spec: tagsSpec.tags.length, present: tagsSupported ? tagsResolved.filter((t) => t.present).length : null },
    },
  };

  if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(manifest, null, 2));
  log.success(`wrote consolidated manifest -> ${OUTPUT_PATH}`);
  log.info(`fields ${manifest.counts.fields.present}/${manifest.counts.fields.spec}, values ${manifest.counts.values.present}/${manifest.counts.values.spec}, pipeline=${pipeline?.id || 'NOT FOUND'}`);
}

main().catch((e) => {
  log.error('unhandled', e.message);
  if (e.stack) console.error(e.stack);
  process.exit(1);
});
