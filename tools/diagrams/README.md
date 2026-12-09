# Study diagrams

The seven GeoConnect diagrams on the Study references page are drawn by these scripts, so they can be corrected or extended and redrawn in seconds.

| Script | Diagrams |
| --- | --- |
| `diag_seismic.py` | Seismic waves (P, S, Love, Rayleigh); Refraction and reflection |
| `diag_fields.py` | Resistivity arrays; Gravity anomaly and corrections; The Earth's magnetic field |
| `diag_earth.py` | Plate boundaries; Geophysical methods at a glance |
| `diagrams_lib.py` | Shared colours, text helpers and the page frame (title, subtitle, footer) |

## Redraw them

```
python tools/diagrams/build.py
```

This rewrites the SVG, the 2400 × 1800 PNG download and the 800 px card thumbnail for every diagram in `client/src/assets/diagrams/`. It needs Python 3 with Pillow (`pip install pillow`) and Microsoft Edge, which turns each SVG into a PNG.

To change wording, edit the text in the script and redraw. To add a diagram, write a function that builds a `Doc(1600, 1200, title, subtitle)` and saves it, call it from the script's `__main__` block, then add an entry to `client/src/lib/references.ts`.

## Notes

- The drawings use Helvetica or Arial, because an SVG shown in an `<img>` cannot load the site's web fonts.
- In text, `_x` or `_{xy}` makes a subscript and `^x` or `^{xy}` a superscript, for example `V_1` and `kg/m^3`.
- Colours match the site's palette: deep green, vermillion, ochre and blue on white.
