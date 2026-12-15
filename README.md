# Ugly Christmas Sweater - Developer Edition

**Every developer deserves an ugly Christmas sweater.**

<p align="center"><img src="media/gallery.svg" width="360" alt="Five ugly Christmas sweaters from the gallery cross-fading in a loop: @taylormileski, @al-evans, @laviniasf, @hubot and @grinch"></p>

Type a GitHub username and get a unique sweater. SHA-256 picks the pattern, your contribution history knits a Fair Isle wave and a row of snowflakes, and the sleeves use your [Dev Tartan](https://leereilly.net/dev-tartan).

👉 **[Knit yours](https://leereilly.net/ugly-christmas-sweater/)**

## How it works

```
"octocat" → toLowerCase → SHA-256 → deterministic sweater pattern
github.com/octocat.contribs → weekly contributions → Fair Isle wave + stitched snowflakes
```

The username hash controls colours, motifs, charts and sleeve details. Contributions are knit into two bands. In the Fair Isle wave, each week becomes a stitched column, with busier weeks forming taller peaks. In the snowflake band, the weeks are divided into up to five groups, oldest to newest; each group's total sets its snowflake size relative to the busiest group, and a group with no contributions is left blank.

The sleeves use the same tartan sett Dev Tartan generates by default for that username, including its 106 clan tartans. Changing the sweater's yarn palette doesn't change the tartan.

The icon motifs come from [GitHub Octicons](https://primer.style/octicons/). `octicons.js` contains a small subset from `@primer/octicons` (MIT).

## Downloading a knitting chart

After knitting a sweater, select **Knitting chart (SVG)** for a numbered stitch grid and yarn colour key. The chart samples the current sweater, including the contribution band and tartan sleeves, before fabric texture and shading are applied. Blended tartan colours are mapped to their nearest yarn colour. The chart also reports how many colours appear in a row.

**This is a colourwork reference, not a complete garment pattern.** It does not specify sizing, gauge, shaping, a back panel, construction or finishing. Some rows use more than two yarn colours, floats are not limited, and woven tartan's blended colours are only approximated. Treat it as a motif chart to adapt to a separate sweater pattern, not ready-to-knit instructions. Contributions change over time, so download a fresh chart for updated contribution bands.

## Features

- 🔒 **Deterministic design**: same username and contribution snapshot, same sweater
- 🧶 **Four yarn palettes**: Classic, GitHub, Microsoft (logo colours) and Extra Ugly
- 📥 **Downloads**: textured SVG sweater, 2048px PNG and flat SVG knitting chart
- 🔗 **Shareable**: `?username=octocat&palette=github` or `#octocat`
- 🖼️ **Gallery** of featured samples and sweaters for developers recently active on GitHub
- **Save your sweater**: download beneath the preview or right-click the sweater to save its PNG
- 📺 **The real thing**: a link to the [GitHub Ugly Sweater](https://thegithubshop.com/products/1550192-ugly-sweater-v-2024)
- ❄️ Snowfall and dark mode toggles
- 🪶 **Zero dependencies**: no build step, no npm

## Running locally

```bash
python3 -m http.server
# open http://localhost:8000
```

Any static file server works. It's deployable to GitHub Pages as-is (`404.html` supports username deep links under `/ugly-christmas-sweater/`).

## Files

| File | What it does |
|---|---|
| `index.html`, `styles.css`, `app.js` | Generator page and UI |
| `sweater.js` | Sweater design and SVG renderer |
| `octicons.js` | Octicons subset (MIT, © GitHub) |
| `tartan.js` | Dev Tartan sett engine port |
| `chrome.js` | Dark mode and snowfall |
| `scene-effects.js` | Catalog flash and printed photo |
| `icons.svg`, `favicon.svg` | Interface and brand icons |
| `about.html`, `404.html` | "What the.." (how it started and how it works), and Santa's missing-page milk break |
| `og-image.png` | 1200 × 630 social preview using the same textured SVG sweater renderer as the site |
| `scripts/generate-social-card.mjs` | Regenerates the social preview with Node.js and Chrome/Chromium |
| `media/gallery.svg` | Animated README preview of five gallery sweaters (transparent, seamless 15-second loop) |
| `scripts/generate-readme-animation.mjs` | Regenerates `media/gallery.svg` with Node.js: `node scripts/generate-readme-animation.mjs` |

To regenerate the social card, run `node scripts/generate-social-card.mjs`. It fetches the display font and uses an isolated headless Chrome profile. Set `CHROME_BIN` if Chrome is installed at a nonstandard path.

## License

[MIT](LICENSE). Octicons are © GitHub, Inc. and also MIT licensed.
