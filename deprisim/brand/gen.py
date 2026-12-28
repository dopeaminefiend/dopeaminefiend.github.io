# Generates Deprisim logo variants as SVG. Usage: python3 -I gen.py
BANDS = ["#FEDA75", "#FA7E1E", "#D62976", "#962FBF", "#4F5BD5"]  # warm-to-cool social gradient

def lerp(a, b, t): return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
def pts(*ps): return " ".join(f"{x:.1f},{y:.1f}" for x, y in ps)

def logo(tri, left_face, right_face, fan_y, exit_y, rounded, style):
    """left_face runs top to bottom, so band 0 (yellow, top of the fan) meets the
    upper part of the face and the bands never cross."""
    n = len(BANDS)
    t0, t1 = 0.34, 0.66
    entry = [lerp(*left_face, t0 + (t1 - t0) * i / n) for i in range(n + 1)]
    ex = lerp(*right_face, 0.5)
    fy = [fan_y[0] + (fan_y[1] - fan_y[0]) * i / n for i in range(n + 1)]
    bands = "".join(
        f'<polygon points="{pts((-4, fy[i]), (-4, fy[i+1]), entry[i+1], entry[i])}" fill="{c}"/>'
        for i, c in enumerate(BANDS))
    # Inside the prism each colour narrows to the exit point, where they become one white beam.
    inner = "".join(
        f'<polygon points="{pts(entry[i], entry[i+1], ex)}" fill="{c}" opacity=".85"/>'
        for i, c in enumerate(BANDS))
    beam = pts((ex[0], ex[1] - 4), (ex[0], ex[1] + 4), (516, exit_y + 9), (516, exit_y - 9))
    rx = 112 if rounded else 0
    if style == "outline":
        prism = f'<polygon points="{pts(*tri)}" fill="url(#glass)" stroke="#fff" stroke-width="10" stroke-linejoin="round"/>'
        edge = ""
    else:  # glass: translucent fill, hairline edge
        prism = f'<polygon points="{pts(*tri)}" fill="url(#glass2)" stroke="#fff" stroke-opacity=".55" stroke-width="5" stroke-linejoin="round"/>'
        edge = f'<polygon points="{pts(*tri)}" fill="none" stroke="#fff" stroke-opacity=".9" stroke-width="5" stroke-linejoin="round" stroke-dasharray="0 0"/>'
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <radialGradient id="bg" cx="50%" cy="45%" r="70%"><stop offset="0" stop-color="#1c1c24"/><stop offset="1" stop-color="#060608"/></radialGradient>
    <linearGradient id="glass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".10"/><stop offset="1" stop-color="#fff" stop-opacity=".02"/></linearGradient>
    <linearGradient id="glass2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#cfd6ff" stop-opacity=".30"/><stop offset=".6" stop-color="#8a93c8" stop-opacity=".14"/><stop offset="1" stop-color="#fff" stop-opacity=".06"/></linearGradient>
    <radialGradient id="hot" cx="{ex[0]:.0f}" cy="{ex[1]:.0f}" r="70" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <filter id="glow" x="-20%" y="-200%" width="140%" height="500%"><feGaussianBlur stdDeviation="7"/></filter>
    <clipPath id="c"><rect width="512" height="512" rx="{rx}"/></clipPath>
    <clipPath id="t"><polygon points="{pts(*tri)}"/></clipPath>
  </defs>
  <g clip-path="url(#c)">
    <rect width="512" height="512" fill="url(#bg)"/>
    {bands}
    {prism}
    <g clip-path="url(#t)">{inner}<circle cx="{ex[0]:.0f}" cy="{ex[1]:.0f}" r="70" fill="url(#hot)"/></g>
    <polygon points="{beam}" fill="#fff" filter="url(#glow)" opacity=".75"/>
    <polygon points="{beam}" fill="#fff"/>
  </g>
</svg>'''

# A: upright triangle (apex up). Left face listed top -> bottom.
A = dict(tri=[(256, 96), (424, 392), (88, 392)], left_face=((256, 96), (88, 392)),
         right_face=((256, 96), (424, 392)), fan_y=(250, 470), exit_y=262)
# B: inverted triangle (apex down).
B = dict(tri=[(88, 112), (424, 112), (256, 408)], left_face=((88, 112), (256, 408)),
         right_face=((424, 112), (256, 408)), fan_y=(10, 230), exit_y=282)

for name, spec, style in [("a-upright", A, "outline"), ("b-inverted", B, "outline"), ("c-inverted-glass", B, "glass")]:
    open(f"{name}.svg", "w").write(logo(**spec, rounded=True, style=style))
    open(f"{name}-square.svg", "w").write(logo(**spec, rounded=False, style=style))
