# CHROME BLEED

Six live WebGL loops on a black page, where every shape bleeds into a full spectrum: navy, electric blue, cyan, mint, lime, yellow, orange, red, dark brown. You can edit every loop in the browser and export it as a seamless GIF.

**Live:** https://saulofilho.github.io/chrome-bleed/

![CHROME BLEED](og.png)

## The loops

| Loop | Motif | What it is |
|---|---|---|
| Tracking | `dashes` | Rows of short dashes, each row drifting at its own speed, with tracking tears |
| Macro | `columns` | Columns of thin white rungs that slide and break, throwing vertical sparks |
| Micro | `drips` | A falling dot grid that stretches into drips and flames at the edges |
| Cramp | `hourglass` | White ray lines converging in an X, torn into columns, with sparks along the rays |
| Fan | `fan` | Swirled wedges inside a circle, rays leaking out as a halo |
| Star | `fan` | A smaller, straight-cut fan with long rays |

## How it works

- Each motif is a greyscale pattern `pat(uv)` written in GLSL (`bleed.js`).
- The fragment shader samples that pattern 16 times along one direction (`dir(uv)`). It measures **coverage** (how much signal there is) and the **centroid** (where along the smear the signal sits).
- The centroid picks the colour from a 10-stop ramp, and coverage sets the brightness. So a small shape smeared longer than itself turns into a full spectrum from end to end and fades into black on both sides.
- `white` makes signal centred in the smear (solid bodies, dense stripes) burn toward cream instead of the middle of the ramp.
- Some motifs also draw a `crisp()` layer of unsmeared white lines (the rungs in Macro, the rays in Cramp), so only their sparks turn into colour.
- A second, longer smear at low weight adds the glow.
- All motion is driven by a phase `P` from 0 to 1 over one loop, with whole-number multipliers and hashes wrapped with `mod`. Because of that, the last frame flows straight into the first.

## Editing

Click **Edit** (or open `#edit`), then click any loop:

- **Motif, aspect, row** pick the pattern, the frame shape, and which loops sit side by side.
- **Smear, density, warp, white, circle, loop, seed** are the shader parameters. *Loop* is the period in seconds; *Shuffle seed* rolls a new layout.
- **Palette, flip, colour stops:** pick a ramp (`bleed`, `ember`, `phosphor`), reverse it, or edit any of the 10 stops.
- **Duplicate / Delete / Reset loop / Reset all.**
- **Copy config** copies a `window.PIECES = [...]` snippet. Paste it into `pieces.js` to make your edits the new defaults.

Edits are saved in `localStorage` (`chrome-bleed/v1`), so they only live in your browser until you copy them into `pieces.js`.

## GIF export

**Export GIF** renders exactly one period offscreen at 320, 480 or 640 px wide, at 20 or 25 fps, so the GIF loops with no seam. It builds a 256-colour palette by median cut from 8 sample frames and encodes GIF89a with LZW. No libraries or network are needed.

## Files

| File | Role |
|---|---|
| `index.html` | Page |
| `style.css` | Black page, rows, editor panel |
| `pieces.js` | `PALETTES` and `PIECES`: the six loops as plain data |
| `bleed.js` | Shaders, renderer, page layout (`window.CHROME`) |
| `editor.js` | Edit panel, saving, config copy, GIF encoder |

## Run locally

```bash
python3 -m http.server 8941
```

Then open http://localhost:8941. It needs a browser with WebGL2.

## Credits

The look is a study after **SCART** by Charlie Le Maignan (https://charlielemaignan.com/projects/scart). The shaders, motifs and code here are original; none of the original videos are used.
