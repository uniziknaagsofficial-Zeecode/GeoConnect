"""Small SVG helpers shared by the GeoConnect reference diagrams."""
import math
import textwrap

INK = '#0f3b2c'
G600 = '#1d6448'
G300 = '#8fb3a2'
MUTED = '#4f5f57'
FAINT = '#7d8a83'
VERM = '#d6391f'
OCHRE = '#b7791f'
BLUE = '#2f6f95'
BONE = '#f7f3ea'
BONE2 = '#efe8da'
BONE3 = '#e3dac9'
RULE = '#ddd6c8'
SAND = '#f1e6cc'
CLAY = '#dcc6a0'
ROCK = '#b98d62'
MANTLE = '#ecd2b4'
WATER = '#d5e6ea'
FONT = 'Helvetica, Arial, sans-serif'


def esc(s):
    return s.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')


def rich(s, size):
    """Turn _x / _{xy} into subscripts and ^x / ^{xy} into superscripts."""
    segments = []  # (text, offset, small)
    buf = ''
    i = 0
    while i < len(s):
        c = s[i]
        if c in '_^' and i + 1 < len(s):
            if buf:
                segments.append((buf, 0))
                buf = ''
            if s[i + 1] == '{':
                j = s.index('}', i)
                part = s[i + 2:j]
                i = j + 1
            else:
                part = s[i + 1]
                i += 2
            segments.append((part, round(size * 0.28, 1) if c == '_' else -round(size * 0.4, 1)))
        else:
            buf += c
            i += 1
    if buf:
        segments.append((buf, 0))
    out = []
    current = 0
    small = round(size * 0.68, 1)
    for text, offset in segments:
        dy = round(offset - current, 1)
        attrs = f' dy="{dy}"' if dy else ''
        if offset:
            attrs += f' font-size="{small}"'
        out.append(f'<tspan{attrs}>{esc(text)}</tspan>' if attrs else esc(text))
        current = offset
    return ''.join(out)


def text(x, y, s, size=22, weight=400, fill=INK, anchor='start', extra=''):
    # SVG collapses repeated spaces; keep deliberate gaps with no-break spaces.
    s = s.replace('  ', '  ')
    return (
        f'<text x="{x:.1f}" y="{y:.1f}" font-family="{FONT}" font-size="{size}" font-weight="{weight}" '
        f'fill="{fill}" text-anchor="{anchor}"{(" " + extra) if extra else ""}>{rich(s, size)}</text>'
    )


def halo_text(x, y, s, size=20, weight=600, fill=INK, anchor='start', extra=''):
    """Text with a white outline, for labels that sit on lines or fills."""
    halo = 'stroke="#ffffff" stroke-width="6" stroke-linejoin="round" paint-order="stroke"'
    return text(x, y, s, size, weight, fill, anchor, (halo + ' ' + extra).strip())


def wrap(s, width, size):
    chars = max(10, int(width / (size * 0.5)))
    return textwrap.wrap(s, chars)


def para(x, y, s, width, size=21, lh=None, fill=MUTED, weight=400):
    lh = lh or round(size * 1.42)
    lines = wrap(s, width, size)
    parts = [text(x, y + i * lh, line, size, weight, fill) for i, line in enumerate(lines)]
    return ''.join(parts), y + (len(lines) - 1) * lh


def line(x1, y1, x2, y2, color=INK, width=2, dash=None, end=None, start=None, extra=''):
    a = f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{color}" stroke-width="{width}" stroke-linecap="round"'
    if dash:
        a += f' stroke-dasharray="{dash}"'
    if end:
        a += f' marker-end="url(#{end})"'
    if start:
        a += f' marker-start="url(#{start})"'
    return a + (' ' + extra if extra else '') + '/>'


def poly(points, fill='none', stroke=INK, width=2, closed=True, dash=None, extra='', end=None):
    pts = ' '.join(f'{x:.1f},{y:.1f}' for x, y in points)
    tag = 'polygon' if closed else 'polyline'
    a = f'<{tag} points="{pts}" fill="{fill}" stroke="{stroke}" stroke-width="{width}" stroke-linejoin="round" stroke-linecap="round"'
    if dash:
        a += f' stroke-dasharray="{dash}"'
    if end:
        a += f' marker-end="url(#{end})"'
    return a + (' ' + extra if extra else '') + '/>'


def rect(x, y, w, h, fill, rx=0, stroke='none', width=0, extra=''):
    return (
        f'<rect x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" rx="{rx}" fill="{fill}" '
        f'stroke="{stroke}" stroke-width="{width}"{(" " + extra) if extra else ""}/>'
    )


def circle(cx, cy, r, fill, stroke='none', width=0, extra=''):
    return f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{r:.1f}" fill="{fill}" stroke="{stroke}" stroke-width="{width}"{(" " + extra) if extra else ""}/>'


def arc_points(cx, cy, r, a0, a1, n=30):
    """Points on a circular arc; angles in degrees, screen coordinates."""
    return [
        (cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cy + r * math.sin(math.radians(a0 + (a1 - a0) * i / n)))
        for i in range(n + 1)
    ]


def star(cx, cy, r, fill=VERM, points=8):
    pts = []
    for i in range(points * 2):
        rr = r if i % 2 == 0 else r * 0.45
        a = math.pi * i / points - math.pi / 2
        pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
    return poly(pts, fill=fill, stroke='#ffffff', width=2)


MARKER_COLORS = {'ink': INK, 'verm': VERM, 'green': G600, 'ochre': OCHRE, 'blue': BLUE, 'muted': MUTED, 'white': '#ffffff'}


def markers():
    out = []
    for name, color in MARKER_COLORS.items():
        for size, suffix in ((14, ''), (22, '-lg')):
            out.append(
                f'<marker id="a-{name}{suffix}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="{size}" '
                f'markerHeight="{size}" markerUnits="userSpaceOnUse" orient="auto-start-reverse">'
                f'<path d="M0 0.8L10 5L0 9.2z" fill="{color}"/></marker>'
            )
    return '<defs>' + ''.join(out) + '</defs>'


class Doc:
    def __init__(self, w, h, title, subtitle):
        self.w, self.h, self.title, self.subtitle = w, h, title, subtitle
        self.parts = []

    def add(self, *parts):
        self.parts.extend(parts)

    def render(self):
        head = (
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {self.w} {self.h}" width="{self.w}" '
            f'height="{self.h}" role="img"><title>{esc(self.title)}</title>'
        )
        frame = [
            rect(0, 0, self.w, self.h, '#ffffff'),
            markers(),
            text(64, 94, self.title, 50, 800, INK),
            text(64, 136, self.subtitle, 24, 400, MUTED),
            line(64, self.h - 66, self.w - 64, self.h - 66, RULE, 1.5),
            text(64, self.h - 32, 'GeoConnect · Department of Geophysics', 18, 700, FAINT),
        ]
        return head + ''.join(frame) + ''.join(self.parts) + '</svg>'

    def save(self, path):
        path.write_text(self.render(), encoding='utf-8')
