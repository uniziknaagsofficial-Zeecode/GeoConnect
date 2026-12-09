import math
from diagrams_lib import *


# ------------------------------------------------------------- resistivity arrays

def electrode(x, yg, label, color):
    return (
        rect(x - 4, yg - 16, 8, 44, '#5b4a3a', 2)
        + circle(x, yg - 18, 6, color)
        + text(x - 14, yg - 2, label, 24, 800, color, 'end')
    )


def meter(cx, cy, label, color):
    return circle(cx, cy, 24, '#ffffff', color, 3) + text(cx, cy + 9, label, 24, 800, color, 'middle')


def dim(x1, x2, y, label):
    return (
        line(x1 + 2, y, x2 - 2, y, MUTED, 1.6, end='a-muted', start='a-muted')
        + line(x1, y - 10, x1, y + 10, MUTED, 1.4)
        + line(x2, y - 10, x2, y + 10, MUTED, 1.4)
        + halo_text((x1 + x2) / 2, y + 7, label, 20, 700, INK, 'middle')
    )


def current_arcs(xa, xb, yg, depths):
    out = []
    mid, half = (xa + xb) / 2, (xb - xa) / 2
    for depth in depths:
        out.append(
            f'<path d="M{xa} {yg + 4} A{half} {depth} 0 0 0 {xb} {yg + 4}" fill="none" stroke="{VERM}" '
            f'stroke-width="1.6" stroke-dasharray="6 6" opacity="0.7"/>'
        )
    return ''.join(out)


def array_row(d, top, name, a, m, n, b, dims, formulas):
    yg = top + 150
    left, right = 64, 1040
    d.add(text(left, top + 4, name, 30, 800, INK))
    d.add(rect(left, yg, right - left, 76, SAND), line(left, yg, right, yg, INK, 2.5))
    d.add(current_arcs(a, b, yg, (24, 46, 68)))
    # current loop A-B (high) and potential loop M-N (low)
    hi, lo = yg - 96, yg - 58
    d.add(poly([(a, yg - 24), (a, hi), (b, hi), (b, yg - 24)], stroke=VERM, width=2.5, closed=False))
    d.add(poly([(m, yg - 24), (m, lo), (n, lo), (n, yg - 24)], stroke=G600, width=2.5, closed=False))
    d.add(meter((a + b) / 2, hi, 'I', VERM), meter((m + n) / 2, lo, 'V', G600))
    for x, label, color in ((a, 'A', VERM), (m, 'M', G600), (n, 'N', G600), (b, 'B', VERM)):
        d.add(electrode(x, yg, label, color))
    for x1, x2, label in dims:
        d.add(dim(x1, x2, yg + 104, label))
    # formula card
    fx, fw = 1090, 450
    d.add(rect(fx, top - 6, fw, 196, BONE, 16))
    y = top + 34
    for i, f in enumerate(formulas):
        size = 22 if i == 0 else 25
        weight = 500 if i == 0 else 700
        color = MUTED if i == 0 else INK
        d.add(text(fx + 28, y, f, size, weight, color))
        y += 46 if i == 0 else 52


def resistivity(out):
    d = Doc(1600, 1200, 'Electrical resistivity arrays',
            'Current I flows in through A and B; the voltage ΔV is read between M and N. Apparent resistivity ρ_a = K · ΔV / I.')
    array_row(d, 200, 'Wenner', 190, 440, 690, 940,
              [(190, 440, 'a'), (440, 690, 'a'), (690, 940, 'a')],
              ['AM = MN = NB = a', 'K = 2πa', 'ρ_a = 2πa · ΔV / I'])
    array_row(d, 505, 'Schlumberger', 150, 500, 630, 980,
              [(150, 565, 'L = AB/2'), (565, 630, 'l')],
              ['MN = 2l is small; AB = 2L (MN ≤ AB/5)', 'K = π(L² − l²) / 2l', 'ρ_a = K · ΔV / I'])
    array_row(d, 810, 'Dipole–dipole', 150, 640, 770, 280,
              [(150, 280, 'a'), (280, 640, 'n·a'), (640, 770, 'a')],
              ['AB = MN = a, and BM = n·a', 'K = πn(n + 1)(n + 2)a', 'ρ_a = K · ΔV / I'])
    note, _ = para(64, 1100,
                   'ρ_a apparent resistivity (Ω·m) · ΔV voltage between M and N (V) · I current (A) · K geometric factor (m). '
                   'Clay and salty water have low resistivity; dry sand, gravel and solid rock have high resistivity.',
                   1480, 19, 26)
    d.add(note)
    d.save(out / 'resistivity-arrays.svg')


# ----------------------------------------------------------------- gravity sphere

def gravity(out):
    d = Doc(1600, 1200, 'Gravity anomaly of a buried sphere',
            'A body denser than the rock around it pulls slightly harder, giving a bell-shaped anomaly centred above it.')
    cx, unit = 590, 150

    def X(u):
        return cx + u * unit

    def Yg(g):
        return 560 - g * 315

    # axes
    d.add(
        line(X(-3), Yg(0), X(3.1), Yg(0), INK, 2, end='a-ink'),
        line(X(-3), Yg(0), X(-3), Yg(1.12), INK, 2, end='a-ink'),
        text(X(-3) - 14, Yg(1.12) + 8, 'Δg', 22, 800, INK, 'end'),
        text(X(3.1), Yg(0) + 34, 'x', 22, 800, INK, 'end'),
        text(X(2.2), Yg(0) + 34, 'distance along the profile', 19, 600, MUTED, 'middle'),
    )
    pts = [(X(u), Yg(1 / (1 + u * u) ** 1.5)) for u in [-3 + 6 * i / 240 for i in range(241)]]
    d.add(f'<polygon points="{" ".join(f"{x:.1f},{y:.1f}" for x, y in pts)} {X(3):.1f},{Yg(0):.1f} {X(-3):.1f},{Yg(0):.1f}" fill="{VERM}" opacity="0.08"/>')
    d.add(poly(pts, stroke=VERM, width=4.5, closed=False))
    half = 0.766
    d.add(
        line(X(-3), Yg(1), cx, Yg(1), MUTED, 1.5, dash='5 6'),
        text(X(-3) + 12, Yg(1) - 12, 'Δg_{max} = GM / z²', 20, 700, INK),
        line(X(-half), Yg(0.5), X(half), Yg(0.5), INK, 1.5, dash='5 6'),
        circle(X(half), Yg(0.5), 6, INK),
        circle(X(-half), Yg(0.5), 6, INK),
        line(cx + 2, Yg(0.5) + 26, X(half) - 2, Yg(0.5) + 26, INK, 1.6, end='a-ink', start='a-ink'),
        halo_text(X(half) + 16, Yg(0.5) + 6, 'half-width x_{1/2}', 20, 700, INK),
        halo_text(X(half) + 16, Yg(0.5) + 32, '(where Δg falls to half the peak)', 17, 500, MUTED),
        line(cx, Yg(1) + 8, cx, 650, MUTED, 1.2, dash='2 6'),
    )
    # section
    ys = 650
    depth = 150
    d.add(
        rect(X(-3), ys, X(3) - X(-3), 380, SAND),
        line(X(-3), ys, X(3), ys, INK, 2.5),
        circle(cx, ys + depth, 74, ROCK, INK, 2),
        circle(cx - 22, ys + depth - 24, 20, '#ffffff', extra='opacity="0.18"'),
        text(cx, ys + depth + 44, 'Δρ > 0', 22, 800, '#ffffff', 'middle'),
        line(cx - 120, ys + 4, cx - 120, ys + depth, INK, 1.8, end='a-ink', start='a-ink'),
        line(cx - 120, ys + depth, cx - 2, ys + depth, MUTED, 1.2, dash='4 5'),
        text(cx - 134, ys + depth / 2 + 8, 'z', 24, 800, INK, 'end'),
        line(cx, ys + depth, cx + 74, ys + depth, INK, 1.8),
        text(cx + 40, ys + depth - 10, 'R', 20, 800, '#ffffff', 'middle'),
        text(X(3) - 16, ys + 330, 'Host rock, density ρ', 20, 700, INK, 'end'),
        text(cx + 96, ys + depth + 60, 'Denser body (excess mass M)', 19, 700, INK),
    )
    for i in range(13):
        u = -3 + i * 0.5
        d.add(poly([(X(u) - 7, ys - 14), (X(u) + 7, ys - 14), (X(u), ys)], fill=INK, stroke='none'))
    d.add(text(X(-3), ys - 26, 'gravity stations', 17, 700, MUTED))

    # formulas
    px, py, pw = 1110, 175, 430
    d.add(rect(px, py, pw, 925, BONE, 18))
    blocks = [
        ('Anomaly along the profile', ['Δg(x) = G M z / (x² + z²)^{3/2}']),
        ('Excess mass', ['M = (4/3) π R³ Δρ']),
        ('Depth to the centre', ['z ≈ 1.305 x_{1/2}']),
        ('Free-air correction', ['+ 0.3086 h  mGal', '(h = height above datum, m)']),
        ('Bouguer correction', ['− 0.04193 ρ h  mGal', '(ρ in g/cm³, h in m)']),
        ('Bouguer anomaly', ['Δg_B = g_{obs} − g_n + 0.3086h', '− 0.04193ρh + TC']),
        ('Units', ['1 mGal = 10^{−5} m/s²', 'G = 6.674 × 10^{−11} m³ kg^{−1} s^{−2}']),
    ]
    y = py + 54
    for label, lines in blocks:
        d.add(text(px + 28, y, label.upper(), 15, 800, VERM, extra='letter-spacing="1.5"'))
        for j, f in enumerate(lines):
            small = f.startswith('(')
            d.add(text(px + 28, y + 34 + j * 32, f, 17 if small else 22, 500 if small else 700, MUTED if small else INK))
        y += 70 + 32 * len(lines)
    note, _ = para(px + 28, y - 6, 'g_n is normal gravity at the station’s latitude; TC is the terrain correction.', pw - 56, 17, 24)
    d.add(note)
    d.save(out / 'gravity-anomaly.svg')


# ---------------------------------------------------------------- magnetic field

def magnetic(out):
    d = Doc(1600, 1200, "The Earth's magnetic field",
            'Close to the field of a bar magnet (a dipole) tilted about 10° from the spin axis, and the parts we measure.')
    C = (450, 590)
    R = 140
    tilt = math.radians(10)
    m = (math.sin(tilt), -math.cos(tilt))  # towards geographic north, screen coords
    p = (math.cos(tilt), math.sin(tilt))

    def at(r, theta, side=1):
        return (C[0] + r * (math.cos(theta) * m[0] + side * math.sin(theta) * p[0]),
                C[1] + r * (math.cos(theta) * m[1] + side * math.sin(theta) * p[1]))

    d.add(f'<clipPath id="panel"><rect x="40" y="200" width="820" height="780"/></clipPath>')
    lines_svg = []
    for L in (1.22, 1.55, 2.0, 2.65):
        t0 = math.asin(math.sqrt(1 / L))
        ts = [t0 + (math.pi - 2 * t0) * i / 160 for i in range(161)]
        for side in (1, -1):
            pts = [at(L * R * math.sin(t) ** 2, t, side) for t in ts]
            lines_svg.append(poly(pts, stroke=G600, width=2.2, closed=False, extra='opacity="0.85"'))
            # arrow at the equator, pointing north (field runs south to north outside the Earth)
            ex, ey = at(L * R, math.pi / 2, side)
            lines_svg.append(line(ex - 9 * m[0], ey - 9 * m[1], ex + 9 * m[0], ey + 9 * m[1], G600, 2.2, end='a-green'))
    d.add(f'<g clip-path="url(#panel)">{"".join(lines_svg)}</g>')
    # Earth and its bar magnet
    d.add(circle(C[0], C[1], R, '#dbe9ef', INK, 2.5))
    d.add(circle(C[0], C[1], R * 0.55, MANTLE, extra='opacity="0.9"'))
    ang = math.degrees(tilt)
    d.add(
        f'<g transform="rotate({ang:.1f} {C[0]} {C[1]})">'
        + rect(C[0] - 17, C[1] - 82, 34, 82, '#ffffff', 4, INK, 2)
        + rect(C[0] - 17, C[1], 34, 82, VERM, 4, INK, 2)
        + text(C[0], C[1] - 32, 'S', 24, 800, INK, 'middle')
        + text(C[0], C[1] + 50, 'N', 24, 800, '#ffffff', 'middle')
        + '</g>'
    )
    # axes
    d.add(
        line(C[0], C[1] - R - 120, C[0], C[1] + R + 120, INK, 1.6, dash='8 7'),
        text(C[0], C[1] - R - 134, 'Geographic North Pole', 18, 700, INK, 'middle'),
        text(C[0], C[1] + R + 152, 'Geographic South Pole', 18, 700, INK, 'middle'),
    )
    top = (C[0] + (R + 92) * m[0], C[1] + (R + 92) * m[1])
    bottom = (C[0] - (R + 92) * m[0], C[1] - (R + 92) * m[1])
    d.add(
        line(*bottom, *top, VERM, 2, dash='3 6'),
        text(top[0] + 14, top[1] + 4, 'North magnetic pole', 18, 700, VERM),
        text(bottom[0] - 14, bottom[1] + 10, 'South magnetic pole', 18, 700, VERM, 'end'),
    )
    # magnetic equator
    # inclination at magnetic latitude 45°
    theta = math.radians(45)
    S = at(R, theta)
    rhat = (math.cos(theta) * m[0] + math.sin(theta) * p[0], math.cos(theta) * m[1] + math.sin(theta) * p[1])
    that = (math.sin(theta) * m[0] - math.cos(theta) * p[0], math.sin(theta) * m[1] - math.cos(theta) * p[1])
    inc = math.atan(2 * math.tan(math.radians(45)))
    F = (math.cos(inc) * that[0] - math.sin(inc) * rhat[0], math.cos(inc) * that[1] - math.sin(inc) * rhat[1])
    d.add(
        line(S[0] - 70 * that[0], S[1] - 70 * that[1], S[0] + 70 * that[0], S[1] + 70 * that[1], INK, 1.6, dash='5 5'),
        line(S[0] - 92 * F[0], S[1] - 92 * F[1], S[0] + 4 * F[0], S[1] + 4 * F[1], VERM, 4, end='a-verm-lg'),
    )
    # Measure I on the outside: between the horizontal (looking south) and the arrow's tail.
    a0 = math.degrees(math.atan2(-that[1], -that[0]))
    a1 = math.degrees(math.atan2(-F[1], -F[0]))
    if a1 - a0 > 180:
        a1 -= 360
    elif a0 - a1 > 180:
        a1 += 360
    d.add(poly(arc_points(S[0], S[1], 40, a0, a1), stroke=INK, width=2, closed=False))
    mid = math.radians((a0 + a1) / 2)
    d.add(halo_text(S[0] + 60 * math.cos(mid), S[1] + 60 * math.sin(mid) + 6, 'I', 22, 800, INK, 'middle'))
    d.add(halo_text(S[0] + 70, S[1] - 54, 'At 45° magnetic latitude, I ≈ 63°', 17, 700, INK))
    body, _ = para(64, 940,
                   'Outside the Earth the field runs from the southern hemisphere to the northern one. A compass needle’s north end points to the North magnetic pole, so that pole is magnetically a south pole. Inclination is 0° at the magnetic equator and ±90° at the magnetic poles.',
                   780, 19, 27)
    d.add(body)

    # ---- components
    O = (1095, 225)
    E = (-0.55, 0.45)
    Fm, I, D = 380, math.radians(60), math.radians(35)
    Hm, Zm = Fm * math.cos(I), Fm * math.sin(I)
    Xc, Yc = Hm * math.cos(D), Hm * math.sin(D)

    def P3(n, e, z):
        return (O[0] + n + e * E[0], O[1] + e * E[1] + z)

    plane = [P3(0, 0, 0), P3(330, 0, 0), P3(330, 250, 0), P3(0, 250, 0)]
    d.add(poly(plane, fill='#e6efe9', stroke=G300, width=1.5))
    Hend = P3(Xc, Yc, 0)
    Fend = P3(Xc, Yc, Zm)
    Zend = P3(0, 0, Zm)
    d.add(
        line(*O, *P3(360, 0, 0), INK, 2, end='a-ink'),
        line(*O, *P3(0, 280, 0), INK, 2, end='a-ink'),
        line(*O, *P3(0, 0, 400), INK, 2, end='a-ink'),
        text(*P3(372, 0, 8), 'North (X)', 19, 700, INK),
        text(P3(0, 280, 0)[0] - 8, P3(0, 280, 0)[1] + 28, 'East (Y)', 19, 700, INK, 'end'),
        text(P3(0, 0, 400)[0], P3(0, 0, 400)[1] + 34, 'Down (Z)', 19, 700, INK, 'middle'),
        line(*Hend, *P3(Xc, 0, 0), MUTED, 1.4, dash='4 5'),
        line(*Hend, *P3(0, Yc, 0), MUTED, 1.4, dash='4 5'),
        line(*Hend, *Fend, MUTED, 1.4, dash='4 5'),
        line(*Fend, *Zend, MUTED, 1.4, dash='4 5'),
        line(*O, *Zend, BLUE, 4.5, end='a-blue-lg'),
        line(*O, *Hend, G600, 4.5, end='a-green-lg'),
        line(*O, *Fend, VERM, 5, end='a-verm-lg'),
        halo_text((O[0] + Fend[0]) / 2 + 26, (O[1] + Fend[1]) / 2 + 30, 'F  total field', 21, 800, VERM),
        halo_text(Hend[0] + 16, Hend[1] + 4, 'H  horizontal', 19, 800, G600),
        halo_text(O[0] - 14, (O[1] + Zend[1]) / 2 + 6, 'Z  vertical', 19, 800, BLUE, 'end'),
    )
    # D arc in the horizontal plane, I arc in the vertical plane through H
    darc = [P3(95 * math.cos(D * t / 30), 95 * math.sin(D * t / 30), 0) for t in range(31)]
    d.add(poly(darc, stroke=INK, width=2, closed=False))
    dl = P3(128 * math.cos(D / 2), 128 * math.sin(D / 2), 0)
    d.add(halo_text(dl[0], dl[1] + 8, 'D', 21, 800, INK, 'middle'))
    hx, hy = Xc / Hm, Yc / Hm
    iarc = [P3(120 * math.cos(I * t / 30) * hx, 120 * math.cos(I * t / 30) * hy, 120 * math.sin(I * t / 30)) for t in range(31)]
    d.add(poly(iarc, stroke=INK, width=2, closed=False))
    il = P3(150 * math.cos(I / 2) * hx, 150 * math.cos(I / 2) * hy, 150 * math.sin(I / 2))
    d.add(halo_text(il[0] + 4, il[1] + 8, 'I', 21, 800, INK, 'middle'))

    px, py, pw = 900, 715, 640
    d.add(rect(px, py, pw, 385, BONE, 18))
    rows = [
        ('D  declination: the angle from true north to H', 18, 600, MUTED, 0),
        ('I  inclination: the angle down from the horizontal to F', 18, 600, MUTED, 28),
        ('H = F cos I        Z = F sin I', 24, 700, INK, 58),
        ('tan I = Z / H      X = H cos D      Y = H sin D', 24, 700, INK, 46),
        ('Dipole field:  tan I = 2 tan λ', 24, 700, INK, 46),
        ('λ = magnetic latitude', 18, 600, MUTED, 30),
        ('F is about 25 000 nT at the equator and 65 000 nT near the poles', 18, 600, MUTED, 50),
        ('1 nT = 10^{−9} T', 18, 600, MUTED, 28),
    ]
    y = py + 48
    for s, size, weight, color, gap in rows:
        y += gap
        d.add(text(px + 30, y, s, size, weight, color))
    d.save(out / 'earth-magnetic-field.svg')


if __name__ == '__main__':
    import pathlib
    import sys

    target = pathlib.Path(sys.argv[1])
    resistivity(target)
    gravity(target)
    magnetic(target)
