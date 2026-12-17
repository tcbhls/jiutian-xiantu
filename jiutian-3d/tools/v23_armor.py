"""除齐天外的七套 Flow 战衣。每套四个完整槽，发饰安装在不带发髻的基础发壳上。"""

from math import sin, cos, pi, tau, acos

from v23_head import topknot, jade, tails
from v23_robe import jacket, skirt, shoes, band, spine
from v23_surface import Part, pair, blend, smooth, clamp

GILT = 'a_filigree'
IRON = 'a_iron'
STEEL = 'a_steel'
GARNET = 'a_garnet'


def gem(p, x, y, z, r, h, color, bone='Head', rim=GILT):
    """双层尖角宝石包镶。"""
    for size, dz, c in ((1,0,rim), (.69,.014,color)):
        p.loft([(y+h*t*size, r*w*size, .018*w, x, z+dz)
                for w,t in [(.05,-1),(.92,-.27),(1,.13),(.74,.44),(.04,1)]],
               c,bone,12,.68)
    p.oval((x-r*.16,y+h*.19,z+.031),(.008,.011,.004),'pure',bone,n=8,m=5)


def dragon_band(p, color):
    # 项圈后沿低于额前，露出圆润顶发及发髻。
    p.loft([(1.055,.341,.352,0,-.016), (1.069,.354,.368,0,-.016),
            (1.10,.353,.368,0,-.016), (1.112,.336,.353,0,-.016)],
           color,'Head',n=36,warp=lambda x,y,z,a,j: (x,y+.035*cos(a),z))


def horns(p, s, long):
    z = .129 if long else .041
    ht = 1.525 if long else 1.472
    x = s*(.167 if long else .232)
    color = 'gold' if long else 'a_horn'
    p.sweep([(x,1.205,z,.052),(x+s*.025,1.26,z-.027,.062),
             (.282*s,1.327,-.007,.045),(.313*s,1.395,-.066,.030),
             (.292*s,ht,-.125,.002)],color,'Head',n=14,steps=4)
    p.sweep([(.27*s,1.321,-.012,.034),(.233*s,1.357,-.035,.021),
             (.217*s,1.432,-.036,.002)],color,'Head',n=10,steps=2)


def helm():
    """断岳：开脸曲壳的下边界贴合太阳穴与下颌，战盔下方不额外塞丸子头。"""
    p = Part('crown',.8)
    n = 40
    rings = []
    for j in range(-1,13):
        row = []
        for i in range(n):
            a = tau*(i/n-.5)
            t = abs(a)
            edge = 1.057+.056*smooth(t/.32)-.32*smooth((t-.68)/.48)-.017*smooth(t-1)
            phi = acos((edge-1.)/.39) * (1-.98*max(0,j)/12)
            r = sin(phi)*(.77 if j<0 else 1)
            row.append((.38*r*sin(a),1+.39*cos(phi),.392*r*cos(a)-.024))
        rings.append(row)
    # 每四分之一周镜像一次，线性铺满背面，避免余弦极值把后脑中心鳞纹横向放大。
    p.rings(rings,IRON,'Head',lambda u,v,x,y,z:(784+144*abs((2*u+.25)%1-.5),526-68*v))
    # 眉铠、赤瞳、层叠侧翼、收下颌的颊甲和后脑垂甲。
    for s,_ in pair:
        horns(p,s,False)
        p.sweep([(.025*s,1.055,.340,.032),(.121*s,1.093,.339,.028),
                 (.225*s,1.095,.287,.034),(.286*s,1.05,.220,.037),
                 (.293*s,.883,.191,.033),(.228*s,.788,.218,.044),
                 (.205*s,.696,.188,.020)], STEEL,'Head',n=12,steps=2)
        p.loft([(.688,.022,.039,.212*s,.196),(.734,.056,.076,.245*s,.155),
                (.79,.073,.129,.278*s,.09),(.856,.065,.156,.328*s,.033),
                (.977,.069,.159,.33*s,.044),(1.094,.073,.121,.303*s,.121),
                (1.145,.035,.08,.294*s,.103)], IRON,'Head',n=16,power=.71)
        for j in range(3):
            y = 1.015-j*.128
            p.sweep([(.284*s,y,.196,.028,.024),(.331*s,y+.026,.14,.069,.050),
                     (.374*s,y+.073,.048,.057,.041),((.416+.018*(j%2))*s,y+.174,-.073,.003,.003)],
                    STEEL,'Head',n=10,steps=3,axis=(0,1,0))
        p.sweep([(.101*s,1.127,.349,.008),(.156*s,1.149,.327,.026),
                 (.202*s,1.171,.296,.007)],'ruby','Head',n=10,steps=2,axis=(0,1,0))
        p.sweep([(.054*s,1.148,.367,.019,.021),(.133*s,1.194,.334,.043,.043),
                 (.214*s,1.229,.274,.040,.039),(.26*s,1.294,.177,.003,.005)],
                STEEL,'Head',n=12,steps=3,axis=(0,1,0))
        p.sweep([(.087*s,1.121,.352,.010),(.137*s,1.116,.349,.014),
                 (.23*s,1.131,.278,.023),(.276*s,1.17,.216,.003)],'lock','Head',n=8,steps=2)
    for y,z in [(1.22,.32),(1.301,.245),(1.372,.139)]:
        p.loft([(y-.07,.026,.046,0,z+.011),(y-.029,.078,.075,0,z),
                (y,.07,.105,0,z-.026),(y+.081,.007,.112,0,z-.142)],
               STEEL,'Head',n=10,power=1.5)
    for y,z in [(.917,-.397),(1.016,-.404),(1.116,-.392),(1.211,-.35),(1.293,-.274)]:
        p.loft([(y-.059,.006,.012,0,z-.011),(y-.016,.063,.026,0,z),
                (y+.045,.064,.032,0,z+.015),(y+.069,.018,.024,0,z+.041)],
               STEEL,'Head',n=10,power=1.25)
    p.loft([(1.024,.009,.022,0,.365),(1.069,.122,.064,0,.35),
            (1.123,.094,.072,0,.359),(1.152,.063,.048,0,.343)],STEEL,'Head',n=12,power=.82)
    for s,_ in pair:
        p.oval((.047*s,1.105,.418),(.018,.013,.011),'ink','Head',8,5)
    return p


def sword_crown():
    p = Part('crown',.76)
    topknot(p,'gold')
    tails(p,GILT,.14)
    p.sweep([(-.265,1.386,-.057,.01),(-.281,1.372,-.052,.019),
             (-.235,1.356,-.057,.015),(.099,1.357,-.057,.014),(.279,1.358,-.057,.004)],
            'gold','Head',n=12,steps=3,axis=(0,0,1))
    for c,d,z in [('bronze',1.,.03),(GILT,.79,.051)]:
        p.loft([(y,r*d,.029,0,z-.42*(y-1.32)) for y,r in
                [(1.31,.122),(1.365,.110),(1.39,.074),(1.506,.086),(1.529,.101),
                 (1.551,.083),(1.599,.007)]],c,'Head',n=14,power=.59)
    gem(p,0,1.387,.091,.054,.064,'gold')
    p.sweep([(0,1.413,.042,.011),(0,1.51,.002,.01),(0,1.579,-.026,.003)],
            'sun','Head',n=8,steps=2)
    for s,_ in pair:
        p.sweep([(.037*s,1.415,.04,.005),(.052*s,1.523,-.005,.006),
                 (0,1.576,-.027,.005)],'bronze','Head',n=8,steps=2)
    return p


def thunder():
    """雷龙法冠：双角、龙目与步摇分开绑，坠穗随 HairRoot 延迟摆动。"""
    p = Part('crown',.69)
    topknot(p,'gold')
    dragon_band(p,'gold')
    gem(p,0,1.363,.052,.044,.043,'a_quartz')
    gem(p,0,1.135,.377,.068,.089,'a_quartz')
    for s,_ in pair:
        horns(p,s,True)
        p.sweep([(.054*s,1.14,.349,.02),(.083*s,1.18,.338,.026),
                 (.12*s,1.26,.307,.002)],'a_iris','Head',n=10,steps=3)
        p.sweep([(.064*s,1.119,.353,.011),(.126*s,1.161,.337,.035),
                 (.222*s,1.194,.278,.004)],'a_dark','Head',n=10,steps=3,axis=(0,1,0))
        p.oval((.121*s,1.159,.364),(.019,.019,.015),'a_quartz','Head',n=10,m=7)
        for turn in (1,-1):
            p.sweep([(.184*s,1.144,.301,.022),(.236*s,1.159+turn*.027,.264,.031),
                     (.288*s,1.201+turn*.093,.193,.034),(.335*s,1.285+turn*.087,.108,.002)],
                    'a_iris','Head',n=10,steps=3,axis=(0,1,0))
        p.sweep([(.071*s,1.296,-.225,.015),(.221*s,1.226,-.193,.017),
                 (.39*s,1.183,-.164,.016),(.448*s,1.168,-.162,.022),
                 (.475*s,1.206,-.162,.019),(.439*s,1.232,-.164,.008)],
                GILT,'Head',n=10,steps=3,axis=(0,0,1))
        def pendant(x,y,z):
            return blend('Head','HairRoot',smooth((1.092-y)/.48)*.58)
        p.sweep([(.452*s,1.172,-.17,.007),(.458*s,1.055,-.182,.006),
                 (.461*s,.906,-.19,.006)],GILT,pendant,n=8,steps=2)
        p.oval((.458*s,1.026,-.182),(.033,.043,.033),'a_quartz',pendant,n=8,m=6,power=1.42)
        p.oval((.462*s,.90,-.194),(.026,.026,.026),'gold',pendant,n=10,m=6)
        for i in (-1,1):
            p.sweep([(.46*s,.899,-.19,.013),((.467+.014*i)*s,.803,-.214,.023),
                     ((.491+.017*i)*s,.691,-.243,.019),((.50+.029*i)*s,.625+.022*i,-.237,.005)],
                    'a_iris' if i<0 else 'a_quartz',pendant,n=8,steps=2)
    return p


def lotus():
    p = Part('crown',.72)
    topknot(p,'gold')
    dragon_band(p,'bronze')
    # 十二片起伏有别的莲瓣环绕整颗头，正、后各一颗红宝石；短叶压在长叶根部。
    for i in range(12):
        a = tau*i/12
        sa,ca = sin(a),cos(a)
        y = 1.083+.032*ca
        h = .183+.042*ca+.061*(i in (0,6))
        for width,dr,dh,c in [(1.,0,0,GILT),(.76,.017,.025,GARNET if ca>0 else 'a_blood')]:
            rows=[]
            for t,r,w,d in [(0,.34,.055,.024),(.32,.348,.094,.031),(.58,.342,.073,.028),
                            (.86,.356,.028,.017),(1,.361,.003,.004)]:
                radius = r+dr+.047*(1-abs(ca))*t
                rows.append((sa*radius,y+t*(h-dh),ca*radius-.009,w*width,d*width))
            p.sweep(rows,c,'Head',n=10,steps=2,axis=(ca,0,-sa))
        b=a+.5*pi/6
        sb,cb=sin(b),cos(b)
        p.sweep([(.35*sb,y-.004,.35*cb-.008,.028,.014),
                 (.377*sb,y+.041,.377*cb-.008,.047,.019),
                 (.391*sb,y+.104,.391*cb-.008,.002,.002)],
                'gold','Head',n=10,steps=2,axis=(cb,0,-sb))
    gem(p,0,1.134,.392,.061,.092,'a_blood')
    p.sweep([(0,1.19,.377,.032,.012),(0,1.239,.381,.032,.012),
             (0,1.319,.359,.003,.003)],'a_blood','Head',n=10,steps=3)
    p.oval((-.015,1.256,.393),(.009,.018,.005),'linen','Head',n=8,m=5)
    p.oval((0,1.077,-.418),(.04,.051,.024),'ruby','Head',12,7,power=1.37)
    return p


# 主色、暗衬、压边、辅色、嵌石。青冥和镇海原图仅有发箍；碧海另用青云的云锦版型。
LAYOUT = {
    'duanyue': (STEEL,IRON,'a_horn','wine','bronze'),
    'qingming': ('a_dusk','a_shadow','a_mint','a_dusk','a_mint'),
    'zhenhai': ('a_sea','a_shadow','a_brass','a_shell','jade'),
    'wuya': ('a_slate','a_indigo',GILT,'pure','gold'),
    'longhun': ('a_purple','a_dark',GILT,'a_iris','a_quartz'),
    'xuelian': ('a_claret','coal','gold',GARNET,'a_blood'),
}
ROBES = ('wuya','longhun','xuelian')
PLATE = ('duanyue','zhenhai')


def armor_paint(kind):
    if kind not in PLATE:
        return None
    cx = 820 if kind=='duanyue' else 900
    return lambda u,v,x,y,z: (cx+35*sin(tau*u),525-67*v)


def mantle(p, kind):
    # 龙魂披风分双幅，血莲披风正中相连。面片是有厚度的闭合截面。
    def weight(x,y,z):
        return blend('Cape1','Cape2',smooth((.51-y)/.17))

    if kind=='longhun':
        for s,_ in pair:
            rows = [(.086,.151,.046,s*.263,-.306),(.11,.154,.045,s*.263,-.31),
                    (.285,.123,.041,s*.209,-.245),(.477,.093,.035,s*.154,-.184),
                    (.596,.086,.04,s*.122,-.143),(.642,.054,.029,s*.106,-.083)]
            def pleats(x,y,z,a,j):
                return x, y+.012*cos(3*a), z+.014*cos(5*a)
            p.loft(rows,'a_stars',weight,n=22,power=.83,warp=pleats)
            for d in (-1,1):
                p.sweep([(cx+d*rx,y,cz,.009) for y,rx,rz,cx,cz in rows],
                        GILT,weight,n=8,steps=2)
            for i in range(6):
                y=.134+i*.058
                x=s*(.258-.043*(i%2)-i*.012)
                z=-.344+i*.019
                r=.013 if i==2 else .006
                p.oval((x,y,z),(r,r*1.4,.027),'a_quartz',weight,8,5)
    else:
        rows=[(.082,.347,.053,0,-.252),(.105,.349,.056,0,-.252),
              (.263,.297,.052,0,-.233),(.427,.222,.039,0,-.18),
              (.55,.19,.035,0,-.15),(.64,.131,.04,0,-.101)]
        def folds(x,y,z,a,j):
            return x, y+.015*cos(4*a), z+.022*cos(7*a)
        p.loft(rows,'a_blood',weight,n=36,power=.81,warp=folds)
        for s,_ in pair:
            p.sweep([(s*rx*.855,y,cz-rz*.57,.017) for y,rx,rz,_,cz in rows],
                    GARNET,weight,n=8,steps=2)
        p.sweep([(-.131,.603,-.142,.031),(0,.536,-.201,.04),
                 (.131,.603,-.142,.031)],'a_blood',weight,n=10,steps=5,axis=(0,1,0))


def sleeve(p, s, side, kind):
    main, dark, trim, accent, stone = LAYOUT[kind]
    wide, heavy = kind in ROBES, kind in PLATE
    upper, fore = 'UpperArm'+side, 'Forearm'+side
    paint = armor_paint(kind)

    def elbow(x,y,z):
        return blend(upper,fore,smooth((.55-y)/.09))

    def cuff(x,y,z,a,j):
        return x,y+(.089*cos(a)*clamp((.55-y)/.22) if wide else 0),z

    if wide:
        rows=[(.316,.077,.15,s*.29,-.063),(.342,.082,.155,s*.287,-.058),
              (.417,.081,.127,s*.266,-.032),(.514,.082,.098,s*.232,-.007),
              (.601,.081,.089,s*.195,0),(.63,.062,.068,s*.171,0)]
    else:
        rows=[(.378,.051,.06,s*.277,.014),(.43,.064,.073,s*.26,.01),
              (.508,.078,.081,s*.238,.004),(.591,.082,.093,s*.208,0),
              (.634,.046,.06,s*.172,0)]
    p.loft(rows,'pure' if kind=='wuya' else main,elbow,n=20,warp=cuff)
    y,rx,rz,cx,cz=rows[0]
    for color,w,dh in [(dark,.006,.055),(trim,.009,.028)]:
        p.loft([(y+t*dh,rx+w-.004*abs(t-.5),rz+w,cx-.008*s*t,cz)
                for t in (0,.23,.88,1)],color,fore,n=18,warp=cuff)
    if not wide:
        p.loft([(.411,.068,.074,s*.268,.012),(.462,.077,.089,s*.259,.008),
                (.48,.075,.085,s*.251,.003)],accent,fore,n=16,power=.82)
        p.sweep([(.28*s,.39,.077,.009),(.27*s,.435,.096,.013),(.25*s,.473,.093,.009)],
                trim,fore,n=8,steps=2)
    else:
        # 直接在袖口的同轴剖面上缝绣线，转腕时不与袖子分离。
        def embroidery(x,y,z,a,j):
            x,y,z=cuff(x,y,z,a,j)
            return x,y+.009*cos(6*a),z
        p.loft([(y+.059+t*.013,rx+.007,rz+.002,cx-.017*s,cz+.016)
                for t in (0,.5,1)],trim if kind=='wuya' else accent,fore,n=24,warp=embroidery)
    def visor(x,y,z,a,j):
        return x, y+(.030 if wide else .017)*s*sin(a)+.011*sin(a)**2, z
    for i in range(1 if wide else 2):
        y, x = .559-.062*i, .221+.027*i
        r=.105 if heavy or wide else .087
        for edge,c,dy in [(True,trim,-.012),(False,main,0)]:
            p.loft([(y+dy+h,r*w,.12*w,x*s,0) for h,w in
                    ([(0,.98),(.009,1.06),(.025,1.02)] if edge else
                     [(0,1),(.019,1.04),(.055,.88),(.073,.55)])],
                   c,upper,n=16,power=.8,warp=visor,paint=paint if i and not edge else None)
    if heavy or wide:
        p.sweep([(.172*s,.583,.091,.009),(.198*s,.572,.112,.012),
                 (.223*s,.591,.114,.013),(.264*s,.586,.108,.009),(.31*s,.612,.059,.004)],
                accent if kind!='wuya' else trim,upper,n=8,steps=3,axis=(0,1,0))


def tunic(kind):
    p = Part('robe',.66)
    main,dark,trim,accent,stone = LAYOUT[kind]
    p.loft([(.359,.175,.129,0,0),(.418,.174,.135,0,0),(.535,.191,.145,0,0),
            (.597,.203,.136,0,0),(.634,.181,.124,0,0),(.661,.101,.095,0,0)],
           main,spine,n=24,power=.82,paint=(lambda u,v,x,y,z:
               ((820 if kind=='duanyue' else 900)+34*sin(2*tau*u),525-67*v)) if kind in PLATE else None)
    band(p,.637,.048,.125,.113,dark,'Chest')
    for s,side in pair:
        sleeve(p,s,side,kind)
        if kind in PLATE:
            # 正面鳞甲与胸口金属镶边。
            p.sweep([(.157*s,.461,.118,.016),(.148*s,.54,.136,.015),
                     (.13*s,.599,.125,.017),(.11*s,.649,.067,.016)],
                    'wine' if kind=='duanyue' else 'ochre',spine,n=9,steps=2)
            p.sweep([(0,.453,.152,.012),(0,.553,.158,.011),
                     (.105*s,.587,.14,.013),(.149*s,.585,.112,.007)],
                    trim,spine,n=9,steps=2,axis=(0,0,1))
        else:
            # 青冥、道服、魔袍的交襟方向统一；肩颈留缝给领口和下颌转动。
            lapel = [(.094*s,.65,.089,.026),(.074*s,.61,.128,.024),
                     (0,.541,.155+.008*s,.024)]
            if s==1:
                lapel.append((-.091,.454,.134,.021))
            p.sweep(lapel,'a_mint' if kind=='qingming' else accent,spine,n=10,steps=3)
            if kind in ROBES:
                p.sweep([(.106*s,.45,.131,.009),(.126*s,.56,.12,.009),
                         (.144*s,.63,.054,.012),(.114*s,.612,-.11,.01)],
                        trim,spine,n=8,steps=2)
    band(p,.402,.109,.199,.158,dark)
    band(p,.403,.032,.204,.162,accent if kind!='wuya' else GILT)
    for y in (.356,.449):
        band(p,y,.013,.203,.161,trim)
    if kind!='qingming':
        gem(p,0,.401,.17,.054,.048,stone,'Hips',trim)
    if kind in ('longhun','xuelian'):
        mantle(p,kind)
    return p


def trousers(kind):
    p = Part('robe',.70)
    main,dark,trim,accent,_ = LAYOUT[kind]
    long = kind in ROBES
    low = .119 if long else .178
    if kind=='qingming':
        low=.141
    for s, side in pair:
        thigh, shin = 'Thigh'+side, 'Shin'+side
        p.loft([(.074,.056,.06,.132*s,0),(.118,.08,.084,.132*s,0),
                (.174,.091,.095,.132*s,0),(.206,.092,.098,.132*s,0),
                (.297,.092,.103,.115*s,0),(.371,.093,.111,.092*s,0)],
               dark,lambda x,y,z:blend(thigh,shin,smooth((.25-y)/.112)),n=16,power=.82)

        def drape(x,y,z):
            if y>.23:
                return blend(thigh,'Hips',smooth((y-.241)/.126))
            return blend(thigh,shin,.52*smooth((.224-y)/.106))

        def flare(x,y,z,a,j):
            return x,y+(.023*s*sin(a)+.008*cos(4*a))*smooth((.345-y)/.105),z

        p.loft([(low,.124,.155,.132*s,0),(low+.022,.128,.162,.13*s,0),
                (.27,.109,.147,.111*s,0),(.326,.103,.134,.1*s,0),(.382,.089,.122,.089*s,0)],
               main,drape,n=22,power=.74,warp=flare,paint=armor_paint(kind))
        p.loft([(low-.018,.117,.151,.132*s,0),(low-.01,.132,.166,.132*s,0),
                (low+.01,.134,.169,.13*s,0),(low+.019,.124,.158,.13*s,0)],
               trim,drape,n=20,power=.74,warp=flare)
        p.sweep([(.115*s,.334,.135,.009),(.125*s,.25,.151,.011),
                 (.148*s,low,.167,.01)],trim,drape,n=8,steps=3)
        if long:
            p.sweep([(.215*s,low+.044,.133,.006),(.198*s,low+.08,.139,.006),
                     (.173*s,low+.06,.149,.006),(.183*s,low+.041,.148,.006),
                     (.194*s,low+.059,.142,.005)],accent if kind=='xuelian' else trim,
                    drape,n=8,steps=2)
    # 蔽膝自腰带垂下；前后共用清晰竖版纹样，不将布纹投射到腿部或脸上。
    def panel(u,v,x,y,z):
        if kind in PLATE:
            return (820 if kind=='duanyue' else 900)+350*x,524-65*v
        return 954+26*ROBES.index(kind)+130*x,522-66*v

    y0=low-.048
    for c,dz,w in [(trim,0,1.),(main,.012,.819)]:
        p.loft([(y0+.017*(w<1),.012,.007,0,.182+dz),
                (low+.003,.084*w,.011,0,.182+dz),
                (low+.046,.081*w,.011,0,.183+dz),
                (.294,.069*w,.013,0,.173+dz),
                (.353,.063*w,.013,0,.158+dz)],
               c,'Hips',n=14,power=.64,
               paint=panel if w<1 and (long or kind in PLATE) else None)
    return p


def footwear(kind):
    p=Part('robe',.72)
    main,dark,trim,accent,_ = LAYOUT[kind]
    shoes(p,dark,IRON if kind!='wuya' else 'ochre',accent if kind=='xuelian' else trim)
    for s,side in pair:
        x,b=.132*s,'Foot'+side
        p.loft([(.079,.074,.084,x,.012),(.092,.076,.086,x,.008),
                (.114,.076,.082,x,.002)],trim if kind in PLATE else main,b,n=14,power=.82)
        if kind in PLATE:
            p.sweep([(x-.04*s,.041,.14,.012), (x,.058,.132,.023),
                     (x+.049*s,.029,.132,.009)],accent,b,n=10,steps=3)
    return p


def tide():
    # 碧海保留 Flow 原图的交领、长云锦以及白靴；双水滴簪尾有别于青云单珠。
    head=jade(.74)
    head.oval((.197,1.337,-.064),(.023,.029,.024),'teal','Head',n=12,m=7)
    for s,_ in pair:
        head.sweep([(.11*s,1.337,.01,.007),(.126*s,1.384,-.035,.012),
                    (.164*s,1.411,-.096,.002)],'ice','Head',n=10,steps=3)
    a,l,f=[Part('robe',.73) for _ in range(3)]
    jacket(a,'white','navy','ice','teal')
    skirt(l,'cloud','teal','aqua')
    shoes(f,'white','blue','ice')
    return head,a,l,f


def armor():
    parts={}
    crowns={'duanyue':helm,'wuya':sword_crown,'longhun':thunder,'xuelian':lotus}
    for kind in (*LAYOUT,'bihai'):
        if kind=='bihai':
            outfit=tide()
        else:
            if kind in crowns:
                head=crowns[kind]()
            else:
                head=Part('crown',.84)
                topknot(head,'a_mint' if kind=='qingming' else 'aqua')
            outfit=(head,tunic(kind),trousers(kind),footwear(kind))
        for slot,p in zip(('head','a','legs','feet'),outfit):
            parts[f'P_{slot}_{kind}']=p
    return parts
