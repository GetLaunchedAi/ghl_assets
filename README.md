# GHL Assets

CDN-hosted CSS/JS for GHL snapshots. Served via Cloudflare Pages at `cdn.kalamazoowebsitedesign.com`.

## Structure

```
shared/              Shared base styles + utility JS (imported by all snapshots)
src/<client>/        Tailwind source: input.css + content.html
snapshots/<client>/  Compiled output served to GHL
tailwind.config.js   Scans src/**/* for class names
build.js             Loops src/* and compiles each to snapshots/<client>/style.css
```

## Add a new client snapshot

```bash
cp -r src/_template src/client-name
cp -r snapshots/_template snapshots/client-name
# edit src/client-name/input.css and content.html
npm run dev   # watch all clients
```

In GHL snapshot custom code field:

```html
<link rel="stylesheet" href="https://cdn.kalamazoowebsitedesign.com/snapshots/client-name/style.css">
<script defer src="https://cdn.kalamazoowebsitedesign.com/snapshots/client-name/script.js"></script>
```

## Deploy

Push to `main`. Cloudflare Pages auto-builds and deploys to CDN in ~30s.

## Local dev

```bash
npm install
npm run dev          # watch all clients
npm run build        # one-shot build all clients
```
