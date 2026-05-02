#!/usr/bin/env node
/**
 * Build script: compile Tailwind for every src/<client> into snapshots/<client>/style.css
 * Also copies shared/utils.js into each snapshots/<client>/script.js if missing.
 *
 * Usage:
 *   node build.js          one-shot build
 *   node build.js --watch  watch mode (rebuilds on change)
 */

const { spawn, execSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const SRC = path.join(__dirname, "src");
const OUT = path.join(__dirname, "snapshots");
const watch = process.argv.includes("--watch");

function getClients() {
  if (!fs.existsSync(SRC)) return [];
  return fs
    .readdirSync(SRC, { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name !== "_template")
    .map((d) => d.name);
}

function ensureSnapshotDir(client) {
  const dir = path.join(OUT, client);
  fs.mkdirSync(dir, { recursive: true });
  const script = path.join(dir, "script.js");
  if (!fs.existsSync(script)) {
    fs.writeFileSync(
      script,
      "/* " + client + " snapshot script. Edit me. */\n(function(){\n  'use strict';\n})();\n"
    );
  }
}

function buildOnce() {
  const clients = getClients();
  if (clients.length === 0) {
    console.log("[build] no clients in src/ (skipping _template). nothing to build.");
    return;
  }
  for (const client of clients) {
    const input = path.join(SRC, client, "input.css");
    if (!fs.existsSync(input)) {
      console.warn("[build] skip " + client + " (no input.css)");
      continue;
    }
    ensureSnapshotDir(client);
    const output = path.join(OUT, client, "style.css");
    console.log("[build] " + client);
    execSync(
      'npx tailwindcss -c tailwind.config.js -i "' +
        input +
        '" -o "' +
        output +
        '" --minify',
      { stdio: "inherit" }
    );
  }
}

function watchAll() {
  const clients = getClients();
  if (clients.length === 0) {
    console.log("[watch] no clients yet. add src/<client>/ to start.");
    return;
  }
  for (const client of clients) {
    const input = path.join(SRC, client, "input.css");
    if (!fs.existsSync(input)) continue;
    ensureSnapshotDir(client);
    const output = path.join(OUT, client, "style.css");
    console.log("[watch] " + client);
    spawn(
      "npx",
      [
        "tailwindcss",
        "-c",
        "tailwind.config.js",
        "-i",
        input,
        "-o",
        output,
        "--watch",
      ],
      { stdio: "inherit", shell: true }
    );
  }
}

if (watch) watchAll();
else buildOnce();
