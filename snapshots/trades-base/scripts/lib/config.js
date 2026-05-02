// config.js
// Loads .env from the repo root and exposes the four required GHL constants.
// Throws clearly if any required variable is missing.

const path = require('path');
const fs = require('fs');

// Resolve repo root .env: scripts/lib -> scripts -> trades-base -> snapshots -> ghl_assets
const ENV_PATH = path.resolve(__dirname, '..', '..', '..', '..', '.env');

if (!fs.existsSync(ENV_PATH)) {
  throw new Error(
    `[config] .env not found at expected repo root: ${ENV_PATH}\n` +
    `Create it with GHL_TOKEN, GHL_LOCATION_ID, GHL_API_BASE, GHL_API_VERSION.`
  );
}

require('dotenv').config({ path: ENV_PATH });

const REQUIRED = ['GHL_TOKEN', 'GHL_LOCATION_ID', 'GHL_API_BASE', 'GHL_API_VERSION'];
const missing = REQUIRED.filter((k) => !process.env[k]);
if (missing.length) {
  throw new Error(
    `[config] Missing required env var(s): ${missing.join(', ')}\n` +
    `Looked in: ${ENV_PATH}`
  );
}

module.exports = {
  TOKEN: process.env.GHL_TOKEN,
  LOCATION_ID: process.env.GHL_LOCATION_ID,
  API_BASE: process.env.GHL_API_BASE.replace(/\/+$/, ''),
  API_VERSION: process.env.GHL_API_VERSION,
  ENV_PATH,
};
