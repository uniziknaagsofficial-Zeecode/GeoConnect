import math
from diagrams_lib import *


# --------------------------------------------------------------- plate boundaries

def fat_arrow(x1, y, x2, color='#ffffff', stroke=INK):
    """A chunky block arrow for plate motion, pointing from x1 to x2."""
    d = 1 if x2 > x1 else -1
    head = 26 * d
    pts = [(x1, y - 9), (x2 - head, y - 9), (x2 - head, y - 19), (x2, y), (x2 - head, y + 19), (x2 - head, y + 9), (x1, y + 9)]
    return poly(pts, fill=color, stroke=stroke, width=2)


def row_text(d, top, name, body):
    d.add(text(1040, top + 64, name, 32, 800, INK))
    chunk, _ = para(1040, top + 106, body, 500, 20, 29)
    d.add(chunk)


def plates(out):
    d = Doc(1600, 1200, 'Plate boundaries',
            'The three ways tectonic plates meet, and the earthquakes and volcanoes each one produces.')
    x0, x1 = 64, 980

    # --- divergent: mid-ocean ridge
    t = 170
    ridge = 520
    d.add(rect(x0, t + 30, x1 - x0, 250, MANTLE, 14))
    d.add(poly([(x0, t + 30), (x1, t + 30), (x1, t + 92), (ridge + 40, t + 76), (ridge, t + 58), (ridge - 40, t + 76), (x0, t + 92)],
               fill=WATER, stroke='none'))
    left = [(x0, t + 92), (ridge - 40, t + 76), (ridge, t + 58), (ridge - 6, t + 118), (x0, t + 158)]
    right = [(x1, t + 92), (ridge + 40, t + 76), (ridge, t + 58), (ridge + 6, t + 118), (x1, t + 158)]
    d.add(poly(left, fill=ROCK, stroke=INK, width=2), poly(right, fill=ROCK, stroke=INK, width=2))
    d.add(poly([(ridge - 70, t + 280), (ridge, t + 64), (ridge + 70, t + 280)], fill=VERM, stroke='none', extra='opacity="0.85"'))
    for dx in (-26, 0, 26):
        d.add(line(ridge + dx, t + 250, ridge + dx * 0.6, t + 170, '#ffffff', 3, end='a-white'))
    d.add(fat_arrow(430, t + 122, 280), fat_arrow(610, t + 122, 760))
    d.add(
        text(ridge, t + 20, 'Mid-ocean ridge', 18, 700, INK, 'middle'),
        line(ridge, t + 27, ridge, t + 52, INK, 1.4),
        text(x0 + 16, t + 60, 'Ocean', 17, 700, BLUE),
        text(x0 + 16, t + 214, 'Asthenosphere', 18, 700, INK),
        text(x0 + 16, t + 140, 'Oceanic lithosphere', 17, 700, '#ffffff'),
        halo_text(ridge + 84, t + 236, 'Magma rises and cools into new crust', 17, 700, VERM),
    )
    row_text(d, t, 'Divergent', 'Plates move apart. Magma rises to fill the gap and cools into new oceanic crust at mid-ocean ridges; on land, rift valleys open (the East African Rift). Shallow earthquakes and high heat flow.')

    # --- convergent: subduction
    t = 475
    d.add(rect(x0, t + 30, x1 - x0, 250, MANTLE, 14))
    d.add(f'<clipPath id="row2"><rect x="{x0}" y="{t + 30}" width="{x1 - x0}" height="250" rx="14"/></clipPath>')
    slab = [(x0, t + 92), (470, t + 96), (540, t + 112), (620, t + 150), (700, t + 205), (780, t + 270), (820, t + 300),
            (770, t + 320), (690, t + 250), (610, t + 196), (535, t + 160), (470, t + 146), (x0, t + 142)]
    continent = [(530, t + 98), (600, t + 70), (x1, t + 70), (x1, t + 190), (676, t + 190), (620, t + 150), (548, t + 113)]
    water = [(x0, t + 30), (600, t + 30), (600, t + 70), (530, t + 98), (505, t + 104), (470, t + 96), (x0, t + 92)]
    d.add(f'<g clip-path="url(#row2)">'
          + rect(600, t + 30, x1 - 600, 42, '#f5f9fa')
          + poly(water, fill=WATER, stroke='none')
          + poly(slab, fill=ROCK, stroke=INK, width=2)
          + poly(continent, fill='#a5876a', stroke=INK, width=2)
          + poly([(735, t + 72), (775, t + 34), (815, t + 72)], fill='#6e5442', stroke=INK, width=2)
          + f'<path d="M700 {t + 232} C 730 {t + 190}, 760 {t + 140}, 775 {t + 40}" fill="none" stroke="{VERM}" stroke-width="6" stroke-linecap="round"/>'
          + '</g>')
    for i, (qx, qy) in enumerate([(500, t + 104), (560, t + 126), (615, t + 156), (668, t + 192), (720, t + 230), (768, t + 268)]):
        d.add(circle(qx, qy, 6, '#ffffff', INK, 2.5))
    d.add(fat_arrow(150, t + 117, 330), fat_arrow(930, t + 130, 780))
    d.add(
        text(500, t + 20, 'Trench', 18, 700, INK, 'middle'),
        line(500, t + 27, 503, t + 98, INK, 1.4),
        text(775, t + 20, 'Volcanic arc', 18, 700, INK, 'middle'),
        text(x0 + 16, t + 60, 'Ocean', 17, 700, BLUE),
        text(x0 + 16, t + 200, 'Asthenosphere', 18, 700, INK),
        text(860, t + 100, 'Continent', 17, 700, '#ffffff'),
        circle(x0 + 24, t + 240, 6, '#ffffff', INK, 2.5),
        text(x0 + 40, t + 246, 'Earthquakes get deeper along the sinking plate', 17, 700, INK),
    )
    row_text(d, t, 'Convergent', 'Plates move together. The denser oceanic plate sinks (subducts) beneath the other, forming a deep trench and a line of volcanoes. Earthquakes get deeper along the sinking plate, down to about 700 km.')

    # --- transform: plan view
    t = 780
    fault = t + 155
    d.add(rect(x0, t + 30, x1 - x0, fault - t - 30, '#e4d6b8', 0), rect(x0, fault, x1 - x0, t + 280 - fault, '#d3bf98', 0))
    d.add(rect(x0, t + 30, x1 - x0, 250, 'none', 14, INK, 2))
    d.add(line(x0, fault, x1, fault, INK, 3.5))
    d.add(line(430, t + 30, 430, fault, BLUE, 7), line(590, fault, 590, t + 280, BLUE, 7))
    d.add(fat_arrow(820, t + 95, 640), fat_arrow(220, t + 215, 400))
    d.add(
        halo_text(x0 + 16, t + 60, 'Plan view: looking down from above', 17, 700, INK),
        halo_text(x1 - 16, fault - 12, 'Transform fault', 18, 800, INK, 'end'),
        halo_text(446, t + 70, 'A stream, cut and offset', 17, 700, BLUE),
        halo_text(606, t + 262, 'by the moving plates', 17, 700, BLUE),
    )
    row_text(d, t, 'Transform', 'Plates slide past each other sideways. Crust is neither made nor destroyed, but shallow earthquakes can be very damaging (the San Andreas Fault in California).')
    d.save(out / 'plate-boundaries.svg')


# -------------------------------------------------------------- methods at a glance

METHODS = [
    ('Seismic', 'refraction and reflection', 'Seismic velocity (from elastic moduli and density)', 'm/s',
     'Layer depths and bedrock, oil and gas structures, engineering sites', VERM),
    ('Gravity', '', 'Density', 'kg/m³; anomalies in mGal',
     'Sedimentary basins, ore bodies, cavities, crustal structure', G600),
    ('Magnetic', '', 'Magnetic susceptibility and remanent magnetisation', 'SI; anomalies in nT',
     'Iron ores, dykes and faults, depth to basement, buried metal', G600),
    ('Resistivity', 'electrical', 'Electrical resistivity', 'Ω·m',
     'Groundwater, clay layers, contamination, foundations', OCHRE),
    ('Induced polarisation', 'IP', 'Chargeability', 'ms or mV/V',
     'Disseminated sulphide ores, clay', OCHRE),
    ('Self-potential', 'SP', 'Natural voltages from chemical reactions and fluid flow', 'mV',
     'Sulphide ores, seepage through dams, geothermal fluids', OCHRE),
    ('Electromagnetic', 'EM', 'Electrical conductivity', 'S/m (often mS/m)',
     'Conductive ores, groundwater, saltwater intrusion, buried metal', BLUE),
    ('GPR', 'ground-penetrating radar', 'Dielectric permittivity', 'relative (no unit)',
     'Shallow layers, pipes and cables, archaeology, concrete', BLUE),
    ('Radiometric', 'gamma-ray', 'Natural radioactivity of potassium, uranium and thorium', '% K; ppm eU, eTh',
     'Geological mapping, uranium and mineral exploration', MUTED),
]


def methods(out):
    d = Doc(1600, 1200, 'Geophysical methods at a glance',
            'What each method responds to, the units it is reported in, and what it is used for.')
    cols = [(64, 300, 'Method'), (364, 360, 'Physical property'), (724, 230, 'Units'), (954, 582, 'Typical uses')]
    top = 172
    d.add(rect(64, top, 1472, 56, INK, 12))
    for x, w, label in cols:
        d.add(text(x + 22, top + 36, label.upper(), 16, 800, BONE, extra='letter-spacing="1.5"'))
    y = top + 56
    rh = 94
    for i, (name, sub, prop, unit, uses, color) in enumerate(METHODS):
        if i % 2 == 0:
            d.add(rect(64, y, 1472, rh, BONE))
        d.add(rect(64, y + 16, 6, rh - 32, color, 3))
        d.add(text(86, y + 42 if sub else y + 54, name, 23, 800, INK))
        if sub:
            d.add(text(86, y + 70, sub, 18, 600, MUTED))
        for (x, w, _), value, size, weight, color2 in (
            (cols[1], prop, 19, 600, INK),
            (cols[2], unit, 19, 700, INK),
            (cols[3], uses, 19, 500, MUTED),
        ):
            lines = wrap(value, w - 44, size)
            start = y + rh / 2 - (len(lines) - 1) * 13 + 7
            for j, ln in enumerate(lines):
                d.add(text(x + 22, start + j * 26, ln, size, weight, color2))
        d.add(line(64, y + rh, 1536, y + rh, RULE, 1))
        y += rh
    legend = [(VERM, 'Seismic'), (G600, 'Potential fields'), (OCHRE, 'Electrical'), (BLUE, 'Electromagnetic'), (MUTED, 'Radiometric')]
    lx = 64
    for color, label in legend:
        d.add(rect(lx, y + 28, 16, 16, color, 4), text(lx + 26, y + 42, label, 17, 700, MUTED))
        lx += 64 + len(label) * 9.5
    d.save(out / 'geophysical-methods.svg')


if __name__ == '__main__':
    import pathlib
    import sys

    target = pathlib.Path(sys.argv[1])
    plates(target)
    methods(target)
