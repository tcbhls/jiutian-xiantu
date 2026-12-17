"""七套防具的着色梯度和三个窄幅刺绣图案。"""

COLORS = {
    'a_steel': ('433e4d','79717c','28232f'),
    'a_iron': ('302a39','595361','211a29'),
    'a_horn': ('bb3439','ff7660','741e31'),
    'a_dusk': ('244550','427182','162a38'),
    'a_shadow': ('162737','344957','101826'),
    'a_mint': ('38a99e','90fff2','257077'),
    'a_shell': ('337985','73cbbc','1d4157'),
    'a_sea': ('264760','427c8d','16273f'),
    'a_brass': ('d49b62','ffdf9c','895138'),
    'a_slate': ('446385','7793ac','2b3853'),
    'a_indigo': ('2b324e','556180','1b2039'),
    'a_filigree': ('efc575','fff2b6','b77938'),
    'a_purple': ('55448d','8971bd','392959'),
    'a_dark': ('31234e','554992','20172e'),
    'a_iris': ('9a63c7','deb6ff','562e79'),
    'a_quartz': ('ba68e1','fae4ff','7630ad'),
    'a_stars': ('352d67','7264bf','211941'),
    'a_claret': ('56263a','8d4752','361929'),
    'a_garnet': ('d12450','ff8192','7d1539'),
    'a_blood': ('821936','c33151','490e29'),
}


def motifs():
    """断岳暗钢鳞 / 镇海龟甲 / 剑纹、雷纹、莲纹。每块纹理留出独立采样边。"""
    for n, (base, light, dark) in enumerate((('423e4b','6a6373','251f2c'),('438791','7acdc5','183a51'))):
        x = 780 + 80*n
        yield f'<clipPath id="mail{n}"><rect x="{x}" y="451" width="80" height="80"/></clipPath>'
        yield f'<g clip-path="url(#mail{n})"><rect x="{x}" y="451" width="80" height="80" fill="#{dark}"/>'
        for j in range(8):
            for i in range(6):
                cx, cy = x+16*i+8*(j%2), 450+j*12
                yield f'''<g transform="translate({cx},{cy})">
                <path d="M-7 -4L0 -7 7 -4 7 3 0 8 -7 3Z" fill="#{base}"/>
                <path d="M-6 -4L0 -7 6 -4 0 -4 -6 0Z" fill="#{light}"/></g>'''
        yield '</g>'
    for n,(dark,light,pattern) in enumerate((
        ('446385','f8da95', 'M12 8L16 16 12 21 8 16Z M12 22V52 M4 29L12 34 20 29 M4 53Q10 49 12 62Q14 49 20 53'),
        ('55448d','eab5e3', 'M4 9L12 19 20 9 M12 19L7 29 14 32 9 46 14 49 12 64 M4 50L12 64 21 50'),
        ('56263a','f0476c', 'M12 9Q2 20 12 29Q22 20 12 9Z M4 20Q6 32 12 32Q19 31 20 20 M12 62Q0 50 6 42Q13 42 7 48 M12 62Q24 50 18 42Q11 42 17 48')
    )):
        yield f'''<g transform="translate({941+n*26},451)">
        <rect width="26" height="80" fill="#{dark}"/>
        <path d="{pattern}" stroke="#{light}" fill="none" stroke-width="1.8" stroke-linejoin="round"/>
        </g>'''
