"""NPC 眉形、瞳色、口型与肤色版。单次绘制 4×4 小图，所有角色共享一个采样器。"""
import re

NAMES = 'gentle amber jadegirl plumgirl tough worker fierce elder blind guard cold violet blood tide silver redgirl'.split()


def layout(name):
    i=NAMES.index(name)
    return i%4,i//4


def faces(path, master):
    import io
    import resvg_py
    from PIL import Image
    sheet=Image.new('RGB',(1024,1024))
    for name in NAMES:
        col,row=layout(name)
        eye,blush,brow,base,glow = {
            'gentle':('6e3929',.65,'55332e','fcd3b4','fff0dd'),
            'amber':('8d4e2b',.7,'633323','ffd3b4','ffead5'),
            'jadegirl':('3a516f',.68,'202239','ffd9bf','ffede1'),
            'plumgirl':('764456',.75,'43232c','ffdbbd','fff0dd'),
            'redgirl':('c84032',.6,'3b1822','ffccad','ffe7d1'),
            'tough':('493430',.13,'2d2124','e7ab83','f2c097'),
            'worker':('51312c',.24,'462724','ecb68f','ffd3aa'),
            'fierce':('522b26',.1,'1a141c','edb98f','ffdab3'),
            'elder':('634f55',.2,'eeedf2','fac3a1','ffdbb8'),
            'blind':('47393c',.2,'f0e9e3','f1ba91','fbd1a9'),
            'guard':('372528',.35,'261b22','ffd1ab','ffdfbd'),
            'cold':('423357',.12,'231b27','ffd3b6','ffe5ca'),
            'violet':('af41e3',.15,'241e2d','ffd8c4','ffe3d1'),
            'blood':('f12a32',0,'783550','ecbdd4','fff0fa'),
            'tide':('16c4d3',0,'1b4053','92cbd7','d1f4f3'),
            'silver':('625567',.15,'dcddea','fbd0b2','ffe9ce'),
        }[name]
        doc=master.replace('#ffdfbd','#'+glow).replace('#ffd6b1','#'+base).replace('#211825','#'+brow)
        doc=doc.replace('#554053','#'+eye).replace('#876676','#'+eye).replace('#211725','#'+eye)
        doc=doc.replace('opacity=".33"',f'opacity="{blush*.42}"').replace('stop-opacity=".78"',f'stop-opacity="{blush}"')
        if name=='tide':
            doc=doc.replace('#e69a80','#5b98b1')
        if name in ('cold','violet','blood','guard','tough','fierce'):
            doc=re.sub('M343 445[^"]+', 'M353 452 Q384 444 415 452 L414 460 Q384 456 354 460Z',doc)
            doc=doc.replace('M375 472 Q385 475 395 472','M375 472')
        if name in ('gentle','amber','jadegirl','plumgirl','redgirl'):
            doc=re.sub('M83 228[^"]+', 'M78 222 Q153 165 216 201 Q217 207 206 207 Q148 185 78 222Z',doc)
            doc=doc.replace('M74 292 Q78 252','M68 299 Q78 252').replace('232 273 L219 273','244 258 L219 272')
        if name in ('tough','fierce','blood','tide','violet','guard'):
            doc=re.sub('M83 228[^"]+','M72 243 Q69 211 87 209 L210 165 L230 169 L217 203 L94 244Z',doc)
            doc=doc.replace('M74 292 Q78 252','M74 300 Q78 263').replace('232 273 L219 273','235 225 L219 265')
        if name in ('elder','silver','blind','worker'):
            doc=doc.replace('M83 228 Q83 211','M83 212 Q83 182').replace('Q177 174 222 205','Q177 182 222 218')
            doc+='<path d="M311 154 Q384 170 457 154 M343 176 Q384 183 425 176" fill="none" stroke="#b16855" stroke-width="5" opacity=".55"/>'
        if name=='blind':
            doc=re.sub('<path d="M83 300.*?</g>', '</g>',doc,flags=re.S)
        if name in ('blood','tide','violet'):
            doc=doc.replace('#16111f','#'+eye)
        if name=='violet':
            for x,y in [(167,377),(184,403),(205,380),(222,404),(198,427)]:
                doc+=f'<path d="M{x} {y} l9 -9 9 9 -9 9Z" fill="#642885"/>'
        doc=doc.replace('width="1024" height="1024"','width="768" height="612"')+'</svg>'
        image=Image.open(io.BytesIO(resvg_py.svg_to_bytes(svg_string=doc))).convert('RGB')
        sheet.paste(image.resize((256,256),Image.Resampling.LANCZOS),(col*256,row*256))
    sheet.save(path,optimize=True)
