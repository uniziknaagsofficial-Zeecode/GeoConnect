import math
from diagrams_lib import *


# ---------------------------------------------------------------- seismic waves

def block(ox, oy, disp, L=520, W=130, D=140, nx=26, ny=5, nz=6, kx=0.62, ky=0.42):
    """A grid-ruled block of ground, deformed by disp(x, y, z) -> (dx, dy, dz), in oblique view."""

    def P(x, y, z):
        dx, dy, dz = disp(x, y, z)
        X, Y, Z = x + dx, y + dy, z + dz
        return (ox + X + kx * Y, oy + Z - ky * Y)

    def run(f, n=36):
        return [P(*f(i / n)) for i in range(n + 1)]

    out = []
    faces = {
        'right': (lambda t: (L, 0, D * (1 - t)), lambda t: (L, W * t, 0), lambda t: (L, W, D * t), lambda t: (L, W * (1 - t), D)),
        'top': (lambda t: (L * t, 0, 0), lambda t: (L, W * t, 0), lambda t: (L * (1 - t), W, 0), lambda t: (0, W * (1 - t), 0)),
        'front': (lambda t: (L * t, 0, 0), lambda t: (L, 0, D * t), lambda t: (L * (1 - t), 0, D), lambda t: (0, 0, D * (1 - t))),
    }
    fills = {'right': '#d3c6ab', 'top': BONE2, 'front': BONE3}
    for name in ('right', 'top', 'front'):
        outline = []
        for edge in faces[name]:
            outline += run(edge)
        out.append(poly(outline, fill=fills[name], stroke='none'))
        grid = []
        if name == 'top':
            grid += [run(lambda t, x=L * i / nx: (x, W * t, 0)) for i in range(1, nx)]
            grid += [run(lambda t, y=W * j / ny: (L * t, y, 0)) for j in range(1, ny)]
        elif name == 'front':
            grid += [run(lambda t, x=L * i / nx: (x, 0, D * t)) for i in range(1, nx)]
            grid += [run(lambda t, z=D * j / nz: (L * t, 0, z)) for j in range(1, nz)]
        else:
            grid += [run(lambda t, y=W * j / ny: (L, y, D * t)) for j in range(1, ny)]
            grid += [run(lambda t, z=D * j / nz: (L, W * t, z)) for j in range(1, nz)]
        for g in grid:
            out.append(poly(g, stroke=G600, width=1.2, closed=False, extra='opacity="0.55"'))
        out.append(poly(outline, stroke=INK, width=2.2))
    return ''.join(out)


def envelope(x, front=400, taper=90):
    if x <= front - taper:
        return 1.0
    if x >= front:
        return 0.0
    return 0.5 * (1 + math.cos(math.pi * (x - (front - taper)) / taper))


K = 2 * math.pi / 250


def p_wave(x, y, z):
    return (18 * math.sin(K * x) * envelope(x), 0, 0)


def s_wave(x, y, z):
    return (0, 0, 15 * math.sin(K * x) * envelope(x))


def love_wave(x, y, z):
    return (0, 30 * math.sin(K * x) * envelope(x) * math.exp(-z / 70), 0)


def rayleigh_wave(x, y, z):
    f = math.exp(-z / 65) * envelope(x)
    return (9 * math.sin(K * x) * f, 0, -15 * math.cos(K * x) * f)


def glyph(kind, cx, cy):
    if kind == 'p':
        return line(cx - 40, cy, cx + 40, cy, VERM, 3.5, end='a-verm', start='a-verm')
    if kind == 's':
        return line(cx, cy - 26, cx, cy + 26, VERM, 3.5, end='a-verm', start='a-verm')
    if kind == 'love':
        dx, dy = 0.62 * 44, -0.42 * 44
        return line(cx - dx, cy - dy, cx + dx, cy + dy, VERM, 3.5, end='a-verm', start='a-verm')
    # Rayleigh: retrograde ellipse, counter-clockwise for a wave travelling to the right.
    return (
        f'<path d="M{cx + 34} {cy} A34 20 0 1 0 {cx} {cy + 20}" fill="none" stroke="{VERM}" stroke-width="3.5" '
        f'marker-end="url(#a-verm)"/>'
    )


def seismic_waves(out):
    d = Doc(1600, 1200, 'Seismic waves', 'How the ground moves as each type of wave passes. All four waves here travel from left to right.')
    panels = [
        (80, 175, 'Body wave', 'P wave (primary)', p_wave, 'p',
         'Compressional. Particles push and pull back and forth along the direction of travel. The fastest wave (about 6 km/s in the crust); it travels through solids, liquids and gases.'),
        (860, 175, 'Body wave', 'S wave (secondary)', s_wave, 's',
         'Shear. Particles move at right angles to the direction of travel. Slower than P (about 3.5 km/s in the crust). S waves cannot pass through liquids, which shows the outer core is liquid.'),
        (80, 640, 'Surface wave', 'Love wave', love_wave, 'love',
         'The ground shakes from side to side, horizontally and at right angles to the direction of travel. Strongest at the surface and fading with depth.'),
        (860, 640, 'Surface wave', 'Rayleigh wave', rayleigh_wave, 'rayleigh',
         'Particles roll in backward (retrograde) ellipses, like ocean swell. A little slower than S waves (about 0.92 V_s) and fading with depth.'),
    ]
    for ox, y0, tag, name, disp, kind, body in panels:
        d.add(
            text(ox, y0 + 20, tag.upper(), 17, 800, VERM, extra='letter-spacing="2"'),
            text(ox, y0 + 60, name, 34, 800, INK),
            block(ox, y0 + 132, disp, nx=40 if kind == 'p' else 26),
        )
        ay = y0 + 312
        d.add(
            line(ox, ay, ox + 110, ay, INK, 3, end='a-ink'),
            text(ox + 124, ay + 7, 'Direction of travel', 19, 600, INK),
            text(ox + 350, ay + 7, 'Particle motion', 19, 600, INK),
            glyph(kind, ox + 545, ay),
        )
        body_svg, _ = para(ox, y0 + 362, body, 660, 20, 28)
        d.add(body_svg)
    d.save(out / 'seismic-waves.svg')


# ------------------------------------------------------ refraction and reflection

V1, V2, H = 1000.0, 3000.0, 30.0
IC = math.asin(V1 / V2)
XH = H * math.tan(IC)
TI = 2 * H * math.sqrt(V2 ** 2 - V1 ** 2) / (V1 * V2) * 1000  # ms
XCROSS = 2 * H * math.sqrt((V2 + V1) / (V2 - V1))
XCRIT = 2 * XH

PX = 6.2
X0 = 150


def gx(m):
    return X0 + m * PX


def gt(ms):
    return 640 - ms * 2.55


SURFACE = 772


def sy(depth):
    return SURFACE + depth * PX


def refraction(out):
    d = Doc(1600, 1200, 'Seismic refraction and reflection',
            'Ray paths through a two-layer ground (bottom) and the travel times they give (top). V_2 is faster than V_1.')

    # ---- travel-time graph
    for m in range(0, 151, 25):
        d.add(line(gx(m), gt(0), gx(m), gt(170), RULE, 1))
        d.add(text(gx(m), gt(0) + 30, str(m), 18, 500, MUTED, 'middle'))
    for ms in range(0, 151, 25):
        d.add(line(gx(0), gt(ms), gx(150), gt(ms), RULE, 1))
        d.add(text(gx(0) - 14, gt(ms) + 6, str(ms), 18, 500, MUTED, 'end'))
    d.add(
        line(gx(0), gt(0), gx(156), gt(0), INK, 2, end='a-ink'),
        line(gx(0), gt(0), gx(0), gt(176), INK, 2, end='a-ink'),
        text((gx(0) + gx(150)) / 2, gt(0) + 62, 'Distance from the source, x (m)', 20, 600, INK, 'middle'),
        text(72, (gt(0) + gt(170)) / 2, 'Travel time, t (ms)', 20, 600, INK, 'middle',
             f'transform="rotate(-90 72 {(gt(0) + gt(170)) / 2:.1f})"'),
    )
    direct = [(gx(m), gt(m * 1000 / V1)) for m in (0, 150)]
    head = [(gx(m), gt(m * 1000 / V2 + TI)) for m in (XCRIT, 150)]
    reflect = [(gx(m), gt(math.sqrt(m ** 2 + 4 * H ** 2) * 1000 / V1)) for m in [i * 150 / 120 for i in range(121)]]
    d.add(
        line(gx(0), gt(TI), *head[0], VERM, 2, dash='7 7'),
        poly(reflect, stroke=OCHRE, width=4, closed=False),
        poly(direct, stroke=G600, width=4, closed=False),
        poly(head, stroke=VERM, width=4, closed=False),
    )
    # labels along the lines
    def along(m, t, slope_ms_per_m, label, color, offset):
        angle = -math.degrees(math.atan(slope_ms_per_m * 2.55 / PX))
        x, y = gx(m), gt(t)
        return halo_text(x, y + offset, label, 19, 700, color, 'start', f'transform="rotate({angle:.1f} {x:.1f} {y:.1f})"')

    d.add(
        along(14, 14, 1, 'Direct wave · slope 1/V_1', G600, 30),
        along(100, 100 / 3 + TI, 1 / 3, 'Head (refracted) wave · slope 1/V_2', VERM, 32),
        along(22, math.sqrt(22 ** 2 + 3600), 0.42, 'Reflected wave', OCHRE, -14),
    )
    # intercept time and crossover
    d.add(
        circle(gx(0), gt(TI), 6, VERM),
        halo_text(gx(0) + 12, gt(TI) + 30, f't_i = {TI:.1f} ms', 18, 700, VERM),
        line(gx(XCROSS), gt(XCROSS), gx(XCROSS), gt(0), MUTED, 1.5, dash='5 6'),
        circle(gx(XCROSS), gt(XCROSS), 6, INK),
        halo_text(gx(XCROSS) + 10, gt(0) - 14, f'crossover distance x_c = {XCROSS:.1f} m', 18, 700, INK),
    )

    # ---- cross-section
    d.add(
        rect(gx(0), sy(0), gx(150) - gx(0), sy(H) - sy(0), SAND),
        rect(gx(0), sy(H), gx(150) - gx(0), 1100 - sy(H), CLAY),
        line(gx(0), sy(0), gx(150), sy(0), INK, 2.5),
        line(gx(0), sy(H), gx(150), sy(H), INK, 2),
        text(gx(150) - 12, sy(0) + 36, 'Layer 1:  V_1 = 1000 m/s', 20, 700, INK, 'end'),
        text(gx(150) - 12, sy(H) + 104, 'Layer 2:  V_2 = 3000 m/s', 20, 700, INK, 'end'),
        line(gx(0) - 34, sy(0) + 4, gx(0) - 34, sy(H) - 4, INK, 2, end='a-ink', start='a-ink'),
        text(gx(0) - 46, (sy(0) + sy(H)) / 2 + 7, 'h = 30 m', 19, 700, INK, 'end'),
    )
    # rays
    d.add(line(gx(0) + 18, sy(0) + 10, gx(62), sy(0) + 10, G600, 3.5, end='a-green'))
    d.add(
        line(gx(0), sy(0), gx(30), sy(H), OCHRE, 3, end='a-ochre'),
        line(gx(30), sy(H), gx(60), sy(0) + 2, OCHRE, 3, end='a-ochre'),
    )
    d.add(
        line(gx(0), sy(0), gx(XH), sy(H), VERM, 3.5, end='a-verm'),
        line(gx(XH), sy(H) + 5, gx(150 - XH), sy(H) + 5, VERM, 3.5, end='a-verm'),
    )
    for r in (XCRIT, 55, 90, 125, 150):
        d.add(line(gx(r - XH), sy(H), gx(r), sy(0) + 3, VERM, 2.4, end='a-verm', extra='opacity="0.9"'))
    # critical angle arc
    ang = math.degrees(math.atan2(-(sy(H) - sy(0)), -(gx(XH) - gx(0))))
    d.add(
        line(gx(XH), sy(H), gx(XH), sy(H) - 78, MUTED, 1.5, dash='4 5'),
        poly(arc_points(gx(XH), sy(H), 52, -90, ang), stroke=INK, width=2, closed=False),
        halo_text(gx(XH) - 34, sy(H) - 62, 'i_c', 20, 800, INK, 'end'),
    )
    # surface: geophones and source
    for m in range(10, 151, 10):
        d.add(poly([(gx(m) - 7, sy(0) - 15), (gx(m) + 7, sy(0) - 15), (gx(m), sy(0))], fill=INK, stroke='none'))
    d.add(star(gx(0), sy(0), 17))
    d.add(
        line(gx(0), sy(0) - 44, gx(XCRIT), sy(0) - 44, MUTED, 1.5, end='a-muted', start='a-muted'),
        text(gx(XCRIT) + 10, sy(0) - 38, 'critical distance: head waves first reach the surface here', 17, 600, MUTED),
        text(gx(0) - 26, sy(0) - 10, 'Source', 18, 700, VERM, 'end'),
    )

    # ---- formula panel
    px, py, pw = 1165, 175, 375
    d.add(rect(px, py, pw, 925, BONE, 18))
    entries = [
        ("Snell's law", 'sin i / V_1 = sin r / V_2'),
        ('Critical angle', 'sin i_c = V_1 / V_2'),
        ('Direct wave', 't = x / V_1'),
        ('Reflected wave', 't = √(x² + 4h²) / V_1'),
        ('Head wave', 't = x / V_2 + t_i'),
        ('Intercept time', 't_i = 2h √(V_2² − V_1²) / V_1V_2'),
        ('Crossover distance', 'x_c = 2h √((V_2 + V_1) / (V_2 − V_1))'),
        ('Depth to the refractor', 'h = t_i V_1V_2 / 2√(V_2² − V_1²)'),
    ]
    y = py + 56
    for label, formula in entries:
        d.add(text(px + 28, y, label.upper(), 15, 800, VERM, extra='letter-spacing="1.5"'))
        d.add(text(px + 28, y + 34, formula, 23, 600, INK))
        y += 88
    note, _ = para(px + 28, y + 8,
                   f'Example: V_1 = 1000 m/s, V_2 = 3000 m/s and h = 30 m give i_c = {math.degrees(IC):.1f}°, t_i = {TI:.1f} ms and x_c = {XCROSS:.1f} m.',
                   pw - 56, 18, 27)
    d.add(note)
    d.save(out / 'seismic-refraction-reflection.svg')


if __name__ == '__main__':
    import pathlib
    import sys

    target = pathlib.Path(sys.argv[1])
    target.mkdir(parents=True, exist_ok=True)
    seismic_waves(target)
    refraction(target)
