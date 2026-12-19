# plague-inc.-game-remake
---

# Blight Theory

An original real-time pandemic strategy game. Plain HTML/CSS/JS, no build step, no dependencies.

## Quickest option: one file, no GitHub or CDN

`blight-theory-single.html` is the whole game in one file (styles, markup, code and map data inline). Open it in a browser, or in Google Sites choose Insert > Embed > **Embed code**, paste the entire file, Next, Insert, then resize the block. Regenerate it with `node build/single.js`.


## Folder layout (repo root)

```
YOUR_REPO/
├── index.html            tiny shell, just loads blight-theory.js (use with GitHub Pages)
├── blight-theory.js      loader + all game code
├── blight-theory.css     styles
├── ui.html               HUD / menu markup, fetched by the loader
├── world.json            map data (150 regions)
├── embed/
│   └── google-sites-embed.html   snippet for Google Sites
├── .nojekyll
└── README.md
```

All files sit in one folder. The loader finds its sibling files from its own `<script src>`, so the
same code works from localhost, GitHub Pages, jsDelivr and an embed with no path edits.

## 1. Push to GitHub

```bash
git init && git add . && git commit -m "Blight Theory"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git
git push -u origin main
git tag v1.0.0 && git push origin v1.0.0
```

## 2. jsDelivr URLs

Public repo required. Replace `YOUR_USERNAME` / `YOUR_REPO`.

| What | URL |
|---|---|
| Game script (latest main) | `https://cdn.jsdelivr.net/gh/YOUR_USERNAME/YOUR_REPO@main/blight-theory.js` |
| Game script (pinned, recommended) | `https://cdn.jsdelivr.net/gh/YOUR_USERNAME/YOUR_REPO@v1.0.0/blight-theory.js` |
| Styles | `https://cdn.jsdelivr.net/gh/YOUR_USERNAME/YOUR_REPO@v1.0.0/blight-theory.css` |
| Markup | `https://cdn.jsdelivr.net/gh/YOUR_USERNAME/YOUR_REPO@v1.0.0/ui.html` |
| Map data | `https://cdn.jsdelivr.net/gh/YOUR_USERNAME/YOUR_REPO@v1.0.0/world.json` |

jsDelivr sends `Access-Control-Allow-Origin: *`, so the loader's `fetch()` of `ui.html` and
`world.json` works cross-origin. **jsDelivr serves `.html` as `text/plain`**, so do not point an
iframe straight at an `index.html` on jsDelivr; it will show source text. Use the script URL
(below) or GitHub Pages.

`@main` is cached for hours. After pushing, either use a new tag (`@v1.0.1`) or purge:
`https://purge.jsdelivr.net/gh/YOUR_USERNAME/YOUR_REPO@main/blight-theory.js`

## 3. Embed in Google Sites

**Option A (jsDelivr loader, no hosting needed)**
1. In Google Sites choose Insert > Embed > the **Embed code** tab.
2. Paste the contents of `embed/google-sites-embed.html`:

```html
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="margin:0;background:#05090d">
<script src="https://cdn.jsdelivr.net/gh/YOUR_USERNAME/YOUR_REPO@v1.0.0/blight-theory.js"></script>
</body>
</html>
```
3. Click Next, Insert, then resize the block to full page width and about 700px tall or more
   (Google Sites embeds are a fixed-size iframe; the game fills whatever size it is given).

**Option B (GitHub Pages iframe)**
Repo Settings > Pages > Deploy from branch `main` / root. Then Insert > Embed > **By URL** and enter
`https://YOUR_USERNAME.github.io/YOUR_REPO/`. Or use the Embed code tab with
`<iframe src="https://YOUR_USERNAME.github.io/YOUR_REPO/" style="width:100%;height:100%;border:0" allowfullscreen></iframe>`.

## Overrides and notes

- To load assets from a different folder, set `window.BLIGHT_BASE = 'https://host/path/';` before the script tag.
- Progress is saved to `localStorage`. Sandboxed iframes may block it; the game still plays, it just won't remember progress.
- Audio starts after the first click (browser autoplay rules). Press `M` to mute.
- Controls: Space pause, 1-2 speed, C collect DNA, M mute, Esc menu.

## Rebuilding

Edit `build/template.html`, then run `node build/split.js` to regenerate the root files. `node build/prep.js` rebuilds `world.json` from `build/ne.geojson`. Test scripts in `build/tests` use Playwright.
