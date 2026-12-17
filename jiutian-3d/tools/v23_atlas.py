"""青云·语义 UV 原稿。普通 Python + resvg-py；仅改画稿时需重新栅格化。
图1上排：Flow armor_bihai 的 818px 身高→1.48m，眼间距 166px，颏到眼 107px。
共用一张 1024² 无损 PNG：45% 连续五官，云锦、金鳞、发束与玉石独立取样。
"""
from pathlib import Path
import io
from PIL import Image
import resvg_py
import v23_dasheng_uv

def render(path, colors):
    svg = ['''<svg width="1024" height="1024" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="skin" cx=".5" cy=".45" r=".58">
        <stop stop-color="#ffdfbd"/><stop offset=".74" stop-color="#ffd6b1"/><stop offset="1" stop-color="#e69a80"/>
      </radialGradient>
      <radialGradient id="cheek">
        <stop stop-color="#ff9384" stop-opacity=".78"/><stop offset="1" stop-color="#ff9184" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="pupil" x2="0" y2="1">
        <stop stop-color="#191321"/><stop offset=".48" stop-color="#211725"/>
        <stop offset=".90" stop-color="#554053"/><stop offset="1" stop-color="#281e31"/>
      </linearGradient>
      <linearGradient id="silk" x2="0" y2="1">
        <stop stop-color="#b4d1e1"/><stop offset=".19" stop-color="#f6fbff"/>
        <stop offset=".68" stop-color="#c2e5ef"/><stop offset="1" stop-color="#65b6d2"/>
      </linearGradient>
      <linearGradient id="tape" x2="0" y2="1">
        <stop stop-color="#3566a0"/><stop offset=".54" stop-color="#71c1ed"/><stop offset="1" stop-color="#affbff"/>
      </linearGradient>
      <path id="mist" d="M-67 13 C-23 18 -25 -19 -4 -15 C14 -10 4 9 -7 2 C-16 -5 -7 -10 -1 -8 M-27 -6 Q-21 -30 0 -26 C31 -24 16 4 52 -3 M-32 14 Q-15 2 -5 13 C19 34 48 -8 72 3" fill="none" stroke="#fff" stroke-width="7.5" stroke-linecap="round"/>
    </defs>
    <rect width="1024" height="1024" fill="#25212e"/>
    <rect width="768" height="612" fill="url(#skin)"/>
    <path d="M343 445 Q384 462 425 445 Q424 458 410 459 Q384 468 354 459 Q344 456 343 445" fill="#a55542"/>
    <path d="M375 472 Q385 475 395 472" fill="none" stroke="#fff0d8" stroke-width="4" stroke-linecap="round"/>''']
    for s in (-1, 1):
        svg.append(f'''<g transform="translate(384 0) scale({s} 1)">
        <ellipse cx="202" cy="382" rx="67" ry="28" fill="url(#cheek)"/>
        <ellipse cx="202" cy="382" rx="34" ry="12" fill="#ff9c87" opacity=".33"/>
        <path d="M83 228 Q83 211 93 206 Q177 180 222 209 Q237 220 232 221 Q174 212 92 233 Q83 235 83 228" fill="#211825"/>
        <path d="M83 300 Q84 254 154 251 Q226 251 219 317 Q215 366 152 375 Q86 376 83 300" fill="#fffdfb"/>
        <path d="M83 295 Q85 248 149 250 Q219 247 222 299 Q172 268 83 295" fill="#c9bac3"/>
        <path d="M93 297 C92 260 113 247 145 248 Q197 247 197 304 L196 323 C195 358 174 377 145 377 Q93 378 93 328Z" fill="#181220"/>
        <rect x="101" y="256" width="88" height="111" rx="39" fill="url(#pupil)"/>
        <ellipse cx="145" cy="299" rx="26" ry="42" fill="#16111f"/>
        <path d="M110 335 Q141 365 181 334 Q170 367 144 367 Q118 369 110 335" fill="#876676"/>
        <path d="M74 292 Q78 252 138 244 Q204 238 232 273 L219 273 Q232 290 223 324 L210 324 Q210 269 157 265 Q104 258 74 292" fill="#1b1320"/>
        <rect x="119" y="278" width="24" height="24" rx="8" fill="#ffffff"/>
        <circle cx="173" cy="338" r="6.5" fill="#fff4dc"/>
        </g>''')
    from v23_expression import faces
    faces(path.with_name('v23_faces.png'), ''.join(svg))
    svg.append('''<rect x="0" y="616" width="768" height="408" fill="url(#silk)"/>
    <g opacity=".97">''')
    for x in range(0,790,96):
        svg.append(f'<path d="M{x} 628 L{x+30} 988 L{x+49} 988 L{x+10} 871 L{x+4} 738Z" fill="#6fa1c3" opacity=".25"/>')
    for x in range(0,880,151):
        svg.append(f'<use href="#mist" transform="translate({x+9} 921) scale(1 1.65)"/>')
    svg.append('''</g>
    <path d="M0 989H768" stroke="#fff" stroke-width="9"/>
    <path d="M0 1004H768" stroke="#5589ae" stroke-width="12"/>
    <path d="M0 1016H768" stroke="#253960" stroke-width="13"/>
    <rect x="528" y="616" width="64" height="408" fill="url(#tape)"/>
    <path d="M535 617V1024 M585 617V1024" stroke="#306698" stroke-width="7"/>
    <path d="M544 617V1024" stroke="#dcffff" stroke-width="4" opacity=".8"/>
    <rect x="597" y="616" width="171" height="408" fill="#b45622"/>''')
    for y in range(622,1043,20):
        for x in range(598,795,24):
            svg.append(f'<path d="M{x-(y//20%2)*12} {y} l12 -11 12 11 -12 13Z" fill="#ffc345" stroke="#843614" stroke-width="2"/><path d="M{x-(y//20%2)*12+3} {y} l9 -8 8 8" fill="none" stroke="#fff0a4" stroke-width="4"/>')
    from v23_colors import DYES
    for i, (base, light, dark) in enumerate([*colors.values(), *DYES.values()]):
        x, y = 768 + (i%8)*32, (i//8)*64
        if i>=len(colors):
            x,y=(i-len(colors))*32,546
        svg.append(f'''<linearGradient id="s{i}" x2="0" y2="1">
        <stop stop-color="#{light}"/><stop offset=".41" stop-color="#{base}"/>
        <stop offset=".68" stop-color="#{base}"/><stop offset=".72" stop-color="#{dark}"/>
        <stop offset="1" stop-color="#{dark}"/></linearGradient>
        <rect x="{x}" y="{y}" width="32" height="64" fill="url(#s{i})"/>''')
    import v23_armor_colors, v23_beast_uv
    svg.extend(v23_armor_colors.motifs())
    svg.append(v23_beast_uv.paint())
    svg.extend(v23_dasheng_uv.paint())
    svg.append('</svg>')
    data = resvg_py.svg_to_bytes(svg_string=''.join(svg), zoom=2.0)
    im = Image.open(io.BytesIO(data)).convert('RGB').resize((1024,1024),Image.Resampling.LANCZOS)
    im.save(path, optimize=True)

if __name__ == '__main__':
    from v23_colors import COLORS
    render(Path(__file__).with_name('v23_atlas.png'), COLORS)
