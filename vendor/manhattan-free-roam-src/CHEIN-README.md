# manhattan-free-roam, patched for the Chein homepage

Upstream: https://github.com/huangserva/manhattan-free-roam (MIT code, ODbL city data, CC BY 4.0 models).

This folder holds the source with our embed patches (search `EMBED` in `src/main.js` and `body.embed` in `index.html`):
`?embed` mode with no start screen, night on, `window.__embed = { paused, shot, u, open }` driven by the host page,
a treasure chest on the night-street shot, a floor on the adaptive resolution, and relative asset paths.

`public/` (city.json, models, shots.json) is not copied here; the built copy lives in `atlab/public/city/`.
To rebuild: put upstream's `public/` next to `src/`, copy `shots/trailer3.json` to `public/shots.json`, then

    /Users/fanning/atlab/node_modules/.bin/vite build --base ./ --config /dev/null

and copy `dist/assets` and `dist/index.html` into `atlab/public/city/`.
