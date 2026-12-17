"""以 Flow 青白正背侧剪影为剖面：脸、耳廓、发壳、鬓角、顶髻、珠簪、垂带。"""
from math import pi, sin, cos, acos, exp
from v23_surface import Part, blend, smooth, pair, spline, clamp
from v23_colors import uv


def base(detail=1., face='face', ears=True):
    p = Part('face' if face=='face' else 'face_npc',detail)
    # 柔和平颊至尖颏的过渡，眼高处加宽正面平区；微翘鼻只有几毫米起伏。
    rows = [
        (.665,.050,.066,0,.113),(.671,.132,.152,0,.091),(.698,.214,.225,0,.066),
        (.753,.269,.269,0,.039),(.810,.292,.289,0,.027),(.888,.305,.302,0,.015),
        (.990,.308,.308,0,.006),(1.079,.305,.299,0,0),(1.15,.275,.274,0,-.006),
        (1.205,.235,.22,0,-.016),(1.255,.156,.14,0,-.017),(1.273,.064,.058,0,-.021)]
    def nose(x,y,z,a,j):
        if z>0:
            z+=.023*exp(-(x/.044)**2-((y-.81)/.035)**2)
            z-=.021*smooth((abs(x)-.085)/.16)*smooth((z-.1)/.1)
        else:
            z*=1-.24*smooth((.924-y)/.175)
        return (x,y,z)
    p.loft(spline(rows,2), 'face', 'Head', n=56 if face=='blind' else 48, power=.86,
           paint=lambda u,v,x,y,z:uv('face',x,min(1.184,y)), warp=nose)
    if face!='face':
        from v23_expression import layout
        col,row=layout(face)
        p.tex=[((col+min(.982,max(.018,u/768)))*256,(row+v/612)*256)
               if u<768 else ((col+.13)*256,(row+.5)*256) for u,v in p.tex]
        if face=='blind':
            # 光头前后共用同一块无五官肤色；消除投影边界以及顶极的颜色突变。
            corners=(i for polygon in p.faces for i in polygon)
            for index,vi in enumerate(corners):
                x,negz,y=p.verts[vi]
                if y>1.025 or negz>=0:
                    t=smooth((y-1.025)/.076) if negz<0 else 1.
                    u,v=p.tex[index]
                    p.tex[index]=(u*(1-t)+(col+.5+.25*x)*256*t,
                                  v*(1-t)+(row+.12-.18*(y-1.08))*256*t)
        p.role='face'
    for s,side in pair:
        if ears:
            p.oval((s*.326,.862,.035),(.057,.078,.058),'sea' if face=='tide' else 'skin','Head',16,10)
            p.oval((s*.355,.865,.066),(.028,.041,.028),'teal' if face=='tide' else 'ear','Head',14,8)
            p.oval((s*.353,.847,.072),(.026,.021,.024),'sea' if face=='tide' else 'skin','Head',12,7)
        p.oval((s*.29,.36,.03),(.055,.055,.059),'sea' if face=='tide' else 'skin','Hand'+side,14,9,.84)
        p.oval((s*.26,.369,.069),(.029,.032,.034),'sea' if face=='tide' else 'skin','Hand'+side,10,6)
    p.loft([(.57,.076,.07,0,0),(.635,.09,.085,0,0),(.755,.094,.091,0,0)],'skin','Neck',16)
    return p


def hair(detail=1., color='hair', accent='lock', covered=False):
    p = Part('hair',detail)
    # 极角曲面：前缘宽且连续，太阳穴处才下降。后脑一直包到颈线，不用任何投影补洞。
    rings=[]
    n=max(32,round(64*detail/4)*4)
    for row in [-2,-1]+[i/14 for i in range(15)]:
        ring=[]
        for i in range(n):
            a=2*pi*(i/n-.5)
            t=abs(a)
            edge=1.121-.027*exp(-(a/.22)**2)-.018*smooth((t-.52)/.26)
            edge-=.155*smooth((t-.75)/.48)+.218*smooth((t-1.21)/.57)+.041*smooth((t-1.78)/.62)
            phi=acos((edge-.994)/.342)*(1.-.971*max(row,0))
            r=sin(phi)
            d=1.+(.012*cos(a*12)+.007*cos(a*18))*r
            if row<0:
                d*=.74 if row==-2 else .949
            d+=.22*smooth((t-1.39)/.54)*smooth((phi-1.82)/.74)
            y=.994+.342*cos(phi)+(.022 if row==-2 else -.006 if row==-1 else 0)
            x=.345*sin(a)*r*d
            z=(.368 if cos(a)>0 else .344)*cos(a)*r*d-.027
            if covered:
                inset=1-.023*smooth((y-1.)/.085)
                x*=inset
                z*=inset
                y-=.012*smooth((y-1.07)/.29)
            ring.append((x,y,z))
        rings.append(ring)
    p.rings(rings,color,'Head',lambda u,v,x,y,z:uv(color,u,clamp(.2+(y-.86)*1.25+.035*cos(24*pi*u))))
    if covered:
        for s,_ in pair:
            p.sweep([(s*.292,.861,.118,.006,.008),(s*.299,.949,.131,.031,.053),
                     (s*.283,1.041,.157,.053,.052),(s*.214,1.131,.178,.054,.044)],
                    color,'Head',12,4,axis=(s*.68,0,-.74))
        return p
    # 额前收束成倒圆角短发瓣，两侧扫向耳根。
    p.sweep([(0,1.081,.309,.009,.008),(0,1.112,.312,.072,.020),(0,1.155,.291,.111,.034),
             (0,1.234,.234,.122,.033),(0,1.293,.146,.103,.026),(0,1.326,.028,.058,.009)],
             accent,'Head',16,3)
    for s,_ in pair:
        p.sweep([(s*.28,.846,.125,.008,.009),(s*.288,.889,.131,.022,.030),
                 (s*.286,.975,.153,.038,.055),(s*.26,1.067,.181,.062,.062),
                 (s*.204,1.159,.198,.072,.064),(s*.139,1.243,.169,.072,.049),
                 (s*.085,1.305,.064,.05,.019),(s*.043,1.322,-.04,.018,.01)],
                color,'Head',14,3,axis=(.72*s,0,-.7))
        p.sweep([(s*.222,1.098,.205,.012,.008),(s*.204,1.125,.248,.046,.029),
                 (s*.153,1.17,.256,.055,.025),(s*.109,1.242,.204,.055,.019),
                 (s*.068,1.312,.069,.025,.008)],accent,'Head',12,3)
    return p


def silk_weight(x,y,z):
    return blend('Head','HairRoot',smooth((1.12-y)/.31))


def tails(p, color='ribbon', gap=0.):
    # 玉冠的带尾略向两肩外翻，使前视能读到两笔蓝色、侧视仍垂在发壳之后。
    flare = .081 if color=='ribbon' else 0.
    for s,_ in pair:
        p.sweep([(s*(.209+gap+flare*.74),.552,-.467,.027,.009),(s*(.215+gap+flare),.618,-.484,.037,.014),
                 (s*(.157+gap+flare*.85),.722,-.457,.038,.012),(s*(.097+gap+flare*.24),.851,-.406,.033,.011),
                 (s*.078,1.014,-.376,.03,.012),(s*.055,1.166,-.342,.03,.011),
                 (s*.04,1.272,-.246,.028,.013),(s*.035,1.329,-.171,.022,.012)],
                 color,silk_weight,10,3,axis=(1,.18*s,.35*s))


def topknot(p, band='teal', lock='hair'):
    p.oval((0,1.386,-.125),(.133,.091,.119),lock,'Head',24,12,.87,
           paint=lambda u,v,x,y,z:uv(lock,u,clamp(.18+.47*v+.3*exp(-((v-.64)/.09)**2)+.055*cos(14*pi*u))))
    p.loft([(1.298,.111,.105,0,-.117),(1.312,.135,.129,0,-.117),
            (1.334,.133,.127,0,-.117),(1.344,.123,.12,0,-.117)],band,'Head',24)


def jade(detail=1.):
    p=Part('crown',detail)
    topknot(p)
    tails(p)
    p.sweep([(-.261,1.338,-.077,.014),(-.12,1.332,-.058,.012),
             (.128,1.332,-.058,.012),(.26,1.337,-.077,.003)],'ice','Head',10,3,(0,1,0))
    p.oval((-.237,1.338,-.077),(.033,.033,.032),'teal','Head',12,8)
    p.oval((-.244,1.347,-.055),(.016,.014,.012),'ice','Head',10,6)
    for s,_ in pair:
        p.sweep([(0,1.328,.068,.012),(s*.054,1.333,.051,.018),
                 (s*.107,1.356,.004,.009),(s*.14,1.336,-.076,.007)],
                 'teal','Head',8,3,(0,1,0))
        p.oval((s*.07,1.358,.033),(.023,.025,.021),'ice','Head',12,8)
    p.oval((0,1.361,.054),(.051,.064,.033),'teal','Head',16,10)
    p.oval((0,1.363,.079),(.041,.049,.022),'ice','Head',16,10)
    p.oval((0,1.36,.096),(.026,.035,.013),'teal','Head',14,8)
    p.oval((-.007,1.376,.108),(.009,.012,.005),'pure','Head',8,5)
    return p
