# Ugly Christmas Sweater

**Every developer deserves an ugly Christmas sweater.**

Type a GitHub username and get a unique sweater. SHA-256 picks the pattern, your contribution history shapes a Fair Isle band, and the sleeves use your [Dev Tartan](https://leereilly.net/dev-tartan).

👉 **[Knit yours](https://leereilly.net/ugly-christmas-sweater)**

## How it works

```
"octocat" → toLowerCase → SHA-256 → deterministic sweater pattern
github.com/octocat.contribs → 53 weeks of contributions → Fair Isle wave
```

The username hash controls colours, motifs, charts and sleeve details. The contribution graph is summed into 53 weekly totals; each week becomes a stitched column in a band, with busier weeks forming taller peaks. The band is placed below the top of the sweater, rather than displaying the contribution grid itself.

The sleeves use the same tartan sett Dev Tartan generates for that username, including its 106 clan tartans. Same username, same tartan on both sites.

Every sweater motif is a [GitHub Octicon](https://primer.style/octicons/). `octicons.js` contains a small subset from `@primer/octicons` (MIT).

## Downloading a knitting chart

After knitting a sweater, select **Download Knitting Chart (SVG)** for a numbered stitch grid and yarn colour key. The chart samples the current sweater, including the contribution band and tartan sleeves; blended tartan colours are mapped to their nearest yarn colour. It also reports how many colours appear in a row.

**This is a colourwork reference, not a complete garment pattern.** It does not specify sizing, gauge, shaping, a back panel, construction or finishing. Some rows use more than two yarn colours, floats are not limited, and woven tartan's blended colours are only approximated. Treat it as a motif chart to adapt to a separate sweater pattern, not ready-to-knit instructions. Contributions change over time, so download a fresh chart for an updated wave.

## Features

- 🔒 **Deterministic design**: same username and contribution snapshot, same sweater
- 🧶 **Four yarn palettes**: Classic, GitHub, Microsoft (logo colours) and Extra Ugly
- 📥 **Downloads**: SVG sweater, 2048px PNG and SVG knitting chart
- 🔗 **Shareable**: `?username=octocat&palette=github` or `#octocat`
- 🖼️ **Gallery** of sweaters for developers recently active on GitHub
- 📺 **A cheesy ad** for the real [GitHub Ugly Sweater](https://thegithubshop.com/products/1550192-ugly-sweater-v-2024)
- ❄️ Snowfall and dark mode toggles
- 🪶 **Zero dependencies**: no build step, no npm

## Running locally

```bash
python3 -m http.server
# open http://localhost:8000
```

Any static file server works. It's deployable to GitHub Pages as-is (`404.html` assumes the site lives at `/ugly-christmas-sweater/`).

## Files

| File | What it does |
|---|---|
| `index.html`, `styles.css`, `app.js` | Generator page and UI |
| `sweater.js` | Sweater design and SVG renderer |
| `octicons.js` | Octicons subset (MIT, © GitHub) |
| `tartan.js` | Dev Tartan sett engine port |
| `chrome.js` | Dark mode, snowfall and header sweater |
| `about.html`, `404.html` | How it works, and a sweater that unraveled |
| `og-image.png` | 1200 × 630 social preview. Original sweater art generated with Copilot, locally composited with the title and subtitle. |

## License

[MIT](LICENSE). Octicons are © GitHub, Inc. and also MIT licensed.
