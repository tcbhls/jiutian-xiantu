"""图集右侧小条：木板、镇灵朱符、狼眼。坐标为未缩放 1024 图集像素。"""

COLORS = {
    'b_wood': ('cc8749', 'ffcb80', '934f30'),
    'b_oak': ('935632', 'ce8543', '592e25'),
    'b_joint': ('4c2a24', '7d4a31', '311d20'),
    'b_light': ('eda954', 'ffe09e', 'ac662f'),
    'b_fur': ('786b67', 'a09389', '564752'),
    'b_dark': ('564752', '79655f', '342d3b'),
    'b_ivory': ('f7e3c1', 'fff6df', 'cfaa90'),
    'b_nose': ('281e28', '47353b', '1b1420'),
}


def paint():
    return '''<defs>
      <linearGradient id="b_cedar" x2="0" y2="1">
        <stop stop-color="#ffd586"/><stop offset=".27" stop-color="#da9554"/>
        <stop offset=".65" stop-color="#c88248"/><stop offset="1" stop-color="#8e492b"/>
      </linearGradient>
      <linearGradient id="b_honey" x2="0" y2="1">
        <stop stop-color="#a74c13"/><stop offset=".73" stop-color="#f9a52b"/><stop offset="1" stop-color="#fff187"/>
      </linearGradient>
      <linearGradient id="b_pelt" x2="0" y2="1">
        <stop stop-color="#99887b"/><stop offset=".37" stop-color="#786b67"/>
        <stop offset=".74" stop-color="#786b67"/><stop offset="1" stop-color="#574653"/>
      </linearGradient>
      <linearGradient id="b_paper" x2="0" y2="1">
        <stop stop-color="#ffe778"/><stop offset=".68" stop-color="#ffda45"/><stop offset="1" stop-color="#ffb634"/>
      </linearGradient>
    </defs>
    <g transform="translate(780 535)">
      <rect width="84" height="105" fill="url(#b_cedar)"/>
      <path d="M10 0V105 M23 0V105 M36 0V105 M48 0V105 M61 0V105 M74 0V105 M0 29H84"
          fill="none" stroke="#6b3525" stroke-width="1.15"/>
      <path d="M11 0V105 M24 0V105 M37 0V105 M49 0V105 M62 0V105 M75 0V105 M0 30H84"
          fill="none" stroke="#ffd687" stroke-width=".72" opacity=".7"/>
      <path d="M4 1 Q7 32 5 42 T7 94 M14 9 Q21 32 16 50 T16 104 M31 0 Q33 26 28 37 T31 95
          M43 0 Q41 17 42 36 T44 92 M53 4 Q51 28 54 49 T52 102 M68 7 Q72 33 69 59 T66 98 M80 0 Q81 31 78 47 T81 96
          M27 51 Q24 60 27 65 M56 1 Q55 13 57 19 M18 53 Q20 64 18 74 M64 46 L65 61"
          fill="none" stroke="#9d512f" stroke-width=".95" opacity=".46"/>
    </g>
    <g transform="translate(866 535)">
      <rect width="54" height="105" fill="#9b4828"/>
      <path d="M5 5H49V100H5Z" fill="url(#b_paper)"/>
      <path d="M7 96H47 M7 9H47" stroke="#ffefa0" stroke-width="2"/>
      <path d="M16 19Q25 20 37 16 M27 13Q28 26 13 34 M29 23Q33 30 41 32
        M18 25L16 24 M36 24L38 22 M22 37L27 33L30 35
        M19 41L35 39L23 48L38 46Q36 71 42 86
        M15 48Q17 66 11 86 M23 54L32 53L22 60L32 59L22 66L31 65L22 71L29 70
        M22 77L32 76 M27 72L26 88"
        stroke="#b02d1c" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    </g>
    <g transform="translate(922 535)">
      <rect width="96" height="105" fill="url(#b_pelt)"/>
      <path d="M12 65Q25 56 28 55L50 40L59 41Q58 59 49 68Q29 75 13 70Z" fill="#251824"/>
      <path d="M17 63L54 44Q54 67 41 69H18Z" fill="#fffef5"/>
      <path d="M19 58L47 46Q50 69 34 70Q17 70 19 58Z" fill="url(#b_honey)"/>
      <path d="M26 55L40 49Q41 66 33 65Q26 65 26 55Z" fill="#281824"/>
      <path d="M13 55Q44 36 64 39L56 45Q41 44 14 62Z" fill="#251824"/>
      <path d="M8 49Q8 38 33 25L40 25Q39 37 15 50Z" fill="#49353a"/>
      <path d="M9 46Q10 37 33 25L39 26Q35 38 13 48Z" fill="#f7e3c1"/>
      <circle cx="28" cy="55" r="3.2" fill="white"/>
      <circle cx="39" cy="64" r="1.5" fill="#fffedb"/>
      <path d="M0 71L18 62L23 67Q46 73 62 60L74 65L72 85L0 94Z" fill="#f7e3c1"/>
    </g>'''
