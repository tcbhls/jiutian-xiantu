"""衣身、广袖、可迈步的双裁袍摆和鞋履；版型边界与齐天四槽共用。"""
from math import sin, cos, pi, atan2
from v23_surface import Part, blend, pair, smooth, spline, clamp
from v23_colors import uv


def spine(x,y,z):
    return blend('Spine','Chest',smooth((y-.45)/.15)) if y>.45 else blend('Hips','Spine',smooth((y-.39)/.06))


def band(p,y,h,rx,rz,c,b='Hips',x=0,z=0):
    p.loft([(y-h*.5,rx*.965,rz*.962,x,z),(y-h*.36,rx,rz,x,z),
            (y+h*.36,rx,rz,x,z),(y+h*.5,rx*.965,rz*.962,x,z)],c,b,24,.88)


def jacket(p,body='white',border='navy',trim='aqua',belt='blue',wide=True,pendant=True,*,qingyun=False):
    p.loft(spline([(.363,.178,.13,0,0),(.417,.172,.133,0,0),(.52,.189,.142,0,0),
                   (.592,.205,.133,0,0),(.632,.182,.124,0,0),(.656,.105,.102,0,0)],2),
            body,spine,24,.84)
    if qingyun:
        # 立领后高前低；喉口由交襟露出暖色三角，避免一条亮蓝环横截脖颈。
        p.loft([(.588,.009,.012,0,.131),(.615,.036,.027,0,.115),
                (.653,.068,.054,0,.074),(.696,.073,.064,0,.031)],'skin','Neck',18)
        p.loft([(.625,.124,.107,0,-.016),(.66,.129,.114,0,-.016),
                (.687,.109,.102,0,-.017)],trim,'Chest',24,warp=lambda x,y,z,a,j:(x,y-.062*max(0,cos(a))**2,z))
    else:
        band(p,.645,.056,.127,.115,trim,'Chest')
    for s,side in ((1,"R"),(-1,"L")):
        # 两襟叠穿，藏住内襟下端。
        strip=[(-s*.103,.656,.064,.024,.013),(-s*.08,.602,.128,.029,.012),
               (0,.525,.148 if s>0 else .161,.03,.013)]
        if s>0: strip.append((s*.016,.5,.14,.021,.008))
        else: strip.extend([(-.07,.46,.139,.028,.013),(-.088,.422,.115,.021,.009)])
        if qingyun:
            # 内层白襟靠颈，外层冰青长襟叠向左腰；沿整个肩背保留窄蓝滚边。
            inner=[(s*.074,.669,.082,.015,.009),(s*.046,.627,.136,.013,.008),
                   (0,.583,.147,.013,.009)]
            for c,dr,dz in [(border,.006,0),('pure',0,.005)]:
                p.sweep([(x,y,z+dz,r+dr,h) for x,y,z,r,h in inner],c,spine,8,3)
            strip=[(-s*.109,.666,.047,.020,.012),(-s*.088,.607,.125,.023,.012),
                   (0,.516,.148 if s>0 else .164,.023,.011)]
            strip.extend([(s*.011,.498,.14,.017,.008)] if s>0 else
                         [(-.067,.45,.14,.023,.012),(-.089,.411,.117,.019,.009)])
        for c,dr,dz in [(border,.008,0),(trim,0,.006)]:
            p.sweep([(x,y,z+dz,r+dr,h) for x,y,z,r,h in strip],c,spine,10,3)
        piping=[(s*.094,.43,.117,.016,.01),(s*.111,.535,.13,.019,.012),
                (s*.125,.602,.117,.021,.013),(s*.15,.642,.038,.02,.012),
                (s*.146,.633,-.071,.019,.01),(s*.132,.587,-.105,.012,.009)]
        if qingyun:
            piping=piping[:4]
            p.sweep([(x,y,z,r+.006,h) for x,y,z,r,h in piping],border,spine,8,2)
            piping=[(x,y,z+.005,r-.003,h) for x,y,z,r,h in piping]
        p.sweep(piping,trim,spine,8,2)
        def arm(x,y,z):
            return blend('UpperArm'+side,'Forearm'+side,smooth((.55-y)/.095))
        # 袖底沿后下方自然垂坠，袖口上倾露出握点。
        if qingyun:
            rows=[(.29,.067,.194,s*.292,-.109),(.32,.079,.202,s*.29,-.11),
                  (.389,.081,.191,s*.275,-.1),(.462,.071,.146,s*.249,-.062),
                  (.543,.069,.107,s*.213,-.028),(.605,.068,.093,s*.18,0),
                  (.642,.049,.061,s*.16,0),(.649,.023,.035,s*.144,0)]
        elif wide:
            rows=[(.316,.073,.14,s*.289,-.063),(.334,.085,.154,s*.288,-.06),
                  (.381,.083,.153,s*.274,-.059),(.455,.077,.115,s*.25,-.025),
                  (.543,.081,.094,s*.215,-.012),(.606,.078,.09,s*.182,0),
                  (.637,.048,.058,s*.159,0),(.642,.021,.036,s*.145,0)]
        else:
            rows=[(.383,.056,.066,s*.272,.012),(.447,.068,.075,s*.259,0),
                  (.526,.075,.083,s*.226,0),(.61,.079,.086,s*.182,0),(.638,.038,.047,s*.147,0)]
        def cuff(x,y,z,a,j):
            if qingyun:
                return (x,y+(.094*cos(a)+.008*sin(a)**2)*clamp((.546-y)/.212),
                        z+.01*smooth((-z-.1)/.2))
            return (x,y+(.091*cos(a)*clamp((.548-y)/.213) if wide else 0.),z)
        def sleeve(u,v,x,y,z):
            if body!='white': return uv(body,u,v)
            if qingyun: return uv('cloud',.598+(u-.5)*.79,clamp((v-.16)*1.21))
            return uv('cloud',u,.025+.93*v)
        y,rx,rz,cx,cz=rows[0]
        if qingyun:
            # 袖里、翻边和云锦在同一曲面上分环着色，避免重叠表面闪烁或露出虚线。
            edge=[(.262,.036,.139,s*.29,-.12),(.268,.051,.174,s*.29,-.117),
                  (.279,.064,.192,s*.29,-.11),(.291,.077,.197,s*.292,-.109),
                  (.316,.083,.205,s*.29,-.109),(.326,.081,.203,s*.289,-.108)]
            shape=edge+spline(rows,2)[3:]
            start,vertices=len(p.tex),len(p.verts)
            p.loft(shape,body,arm,24,.91,paint=sleeve,warp=cuff)
            n=(len(p.verts)-vertices)//len(shape)
            for i,c in enumerate(('sky','sky','navy','aqua','blue')):
                a=start+4*n*i
                p.tex[a:a+4*n]=[uv(c,.5,.53)]*(4*n)
            p.tex[-2*n:-n]=[uv('sky',.5,.7)]*n
            continue
        p.loft(spline(rows,2),body,arm,20,.94,paint=sleeve,warp=cuff)
        for c,off,th,w in [(border,-.007,.066,.007),(trim,-.008,.041,.01)]:
            edge=[(y+off+th*t,rx+w-.004*abs(t-.5),rz+w,cx-.01*s*t,cz) for t in [0,.2,.8,1.]]
            p.loft(edge,c,arm,20,.94,warp=cuff)
        if wide:
            p.oval((s*.284,.33,-.073),(.061,.079,.081),'sky' if body=='white' else body,'Forearm'+side,12,7)
    if qingyun:
        sash(p)
        return
    band(p,.408,.111,.19,.153,border)
    for y in [.379,.433]:
        band(p,y,.036,.195,.155,belt)
    band(p,.405,.02,.197,.158,trim)
    p.oval((0,.407,.162),(.042,.037,.018),border,'Hips',14,8)
    p.oval((0,.407,.176),(.03,.026,.012),'jade','Hips',14,8)
    if not pendant:
        return
    # 竖绦和翡翠环，贴合前裾。
    cord=[(.086,.436,.147,.007),(.10,.39,.148,.009),(.111,.333,.162,.007)]
    p.sweep(cord,'moss','Hips',8,3)
    p.oval((.111,.317,.17),(.041,.043,.016),'moss','Hips',16,9)
    p.oval((.111,.318,.18),(.032,.034,.013),'jade','Hips',16,8)
    p.oval((.111,.318,.191),(.011,.012,.004),'moss','Hips',10,6)
    p.sweep([(.111,.29,.171,.007),(.114,.255,.18,.015),(.118,.203,.184,.016)],'jade','Hips',8,3)
    p.sweep([(-.085,.416,.15,.016,.01),(-.091,.351,.165,.023,.009),(-.105,.195,.194,.022,.01)],
            belt,'Hips',8,3)


def sash(p):
    band(p,.393,.116,.194,.16,'navy',z=.005)
    for y in (.365,.419):
        band(p,y,.025,.196,.163,'blue',z=.005)
    band(p,.393,.017,.198,.165,'teal',z=.005)
    for z,rx,ry,col in [(.173,.048,.038,'navy'),(.182,.037,.031,'moss'),(.19,.025,.021,'jade')]:
        p.oval((0,.391,z),(rx,ry,.012),col,'Hips',12,8,.8)
    p.oval((-.009,.399,.202),(.008,.006,.003),'ice','Hips',8,5)
    p.sweep([(.085,.413,.16,.008),(.104,.366,.164,.009),(.11,.315,.178,.008)],'moss','Hips',8,3)
    for z,rx,ry,col in [(.18,.041,.043,'moss'),(.19,.033,.035,'jade'),(.202,.012,.012,'moss')]:
        p.oval((.11,.289,z),(rx,ry,.013),col,'Hips',16,9)
    p.oval((.101,.305,.204),(.008,.006,.003),'ice','Hips',8,5)
    p.sweep([(.11,.26,.184,.009),(.115,.222,.19,.016),(.118,.155,.195,.014)],'jade','Hips',8,3)
    p.sweep([(-.086,.407,.164,.014,.01),(-.09,.35,.177,.021,.011),(-.101,.171,.215,.019,.011)],
            'blue','Hips',8,3)


def skirt(p,fabric='cloud',border='blue',pants='silk',short=False,*,qingyun=False):
    for s,side in pair:
        thigh,shin='Thigh'+side,'Shin'+side
        def leg(x,y,z):
            return blend(thigh,shin,smooth((.244-y)/.105))
        p.loft([(.071,.059,.061,s*.132,0),(.115,.071,.075,s*.132,0),
                (.19,.072,.078,s*.128,0),(.27,.076,.088,s*.109,0),(.361,.085,.101,s*.086,0)],pants,leg,14)
        # 中缝分裁为左右两片，在裆上方渐变回同一腰围，膝盖下随小腿。
        def drape(x,y,z):
            if y>.25:
                return blend(thigh,'Hips',smooth((y-.25)/.11))
            bend=.75*smooth((.23-y)/.13)
            if qingyun:
                # 踝部已按足底接地反解；长袍下缘跟随靴子，避免蹬地时随胫骨翻进地面。
                step=.80*smooth((.218-y)/.105)
                return {thigh:(1.-bend)*(1.-step),shin:bend*(1.-step),'Foot'+side:step}
            return blend(thigh,shin,bend)
        def fold(x,y,z,a,j):
            k=clamp((.365-y)/.25)
            if qingyun:
                return (x,y+.018*k*(s*sin(a)+.2)+.024*k*max(0,-cos(a))**2,
                        z*(1+k*(.022*cos(6*a)+(.29 if z<0 else .162))))
            return (x,y+.015*k*(s*sin(a)+.2),z*(1+.034*cos(6*a)*k))
        def silk(u,v,x,y,z):
            if qingyun:
                # 以前后居中、侧缝对花的连续图案替代每条腿各转一圈的重复花纹。
                arc=atan2(max(.0001,s*x),z)/pi
                return uv('cloud',clamp((.296 if s>0 else .598)+s*.604*arc),clamp((y-.063)/.369))
            return uv(fabric,u,(v if fabric!='cloud' else clamp((y-.081)/.349)))
        rows=[(.079,.12,.157,s*.131,0),(.096,.133,.176,s*.135,0),
              (.14,.129,.172,s*.13,0),(.249,.111,.147,s*.11,0),
              (.331,.103,.139,s*.092,0),(.383,.097,.133,s*.088,0)]
        if qingyun:
            rows=[(.055,.124,.169,s*.13,0),(.072,.136,.179,s*.133,0),
                  (.14,.125,.168,s*.127,0),(.249,.11,.146,s*.109,0),
                  (.331,.101,.139,s*.094,0),(.377,.097,.134,s*.089,0)]
        if short:
            rows=[(.19+(y-.097)*.68,rx*.94,rz*.98,x*.94,z) for y,rx,rz,x,z in rows]
        p.loft(spline(rows,2),fabric,drape,24,.68,paint=silk,warp=fold)
        if qingyun:
            p.loft([(.055,.124,.168,s*.13,0),(.064,.136,.18,s*.133,0),
                    (.073,.136,.18,s*.133,0)],'sky',drape,24,.68,warp=fold)
            for col,dx,w,dz in [('navy',-.031,.012,0),('silk',.006,.026,.003),('blue',.045,.009,-.002)]:
                p.sweep([(x+s*dx*clamp((.369-y)/.2),y,z*(1+.184*clamp((.365-y)/.25))+dz,w,.006)
                         for y,r,z,x,_ in rows[1:]],col,drape,8,2)
            p.sweep([(x+s*.014,y+.021*clamp((.365-y)/.25),-z*(1+.31*clamp((.365-y)/.25)),.011,.006)
                     for y,r,z,x,_ in rows[1:]],'sky',drape,8,2)
            continue
        elif fabric=='cloud':
            p.loft([(.083,.124,.167,s*.131,0),(.09,.134,.178,s*.133,0),
                    (.106,.133,.177,s*.134,0)],'sky',drape,24,.68,warp=fold)
        p.sweep([(x+s*.019,y,z+.001,.012,.007) for y,r,z,x,_ in rows[1:]],border,drape,8,2)


def shoes(p,top='white',sole='navy',edge='sky',*,qingyun=False):
    for s,side in pair:
        b='Foot'+side
        x=(.148 if qingyun else .132)*s
        p.loft([(.001,.066,.099,x,.029),(.007,.079,.117,x,.029),(.024,.081,.121,x,.029),
                (.031,.077,.116,x,.029)],sole,b,16,.8)
        p.loft([(.02,.076,.116,x,.029),(.038,.079,.121,x,.029),(.066,.076,.11,x,.024),
                (.086,.069,.087,x,.011),(.109,.065,.069,x,0),(.139,.06,.063,x,0)],top,b,16,.85)
        p.sweep([(x+s*.048,.029,.134,.01),(x+s*.024,.062,.128,.009),
                 (x,.074,.113,.01),(x-s*.018,.085,.097,.01)],edge,b,8,2)
        if qingyun:
            band(p,.032,.011,.081,.123,'sky',b,x,.029)


def clothes(detail=1.):
    a,l,f=[Part('robe',detail) for _ in range(3)]
    jacket(a,qingyun=True)
    skirt(l,qingyun=True)
    shoes(f,qingyun=True)
    # 统一校正前襟弧面，滚边、云纹和玉佩保持同一层距。Blender 的 -Y 对应模型正面。
    a.verts=[(x,y-.019*smooth((-y-.063)/.079)*smooth((.653-z)/.105),z) for x,y,z in a.verts]
    l.verts=[(x,y-.016*smooth((-y-.084)/.087),z) for x,y,z in l.verts]
    # 后跟与足心接地，前掌微翘，给走跑混合时的脚尖下压留余量。
    f.verts=[(x,y-.02*smooth((-y-.04)/.094)*smooth((z-.008)/.024),
              z+.010*smooth((-y-.022)/.099)*smooth((.037-z)/.022)) for x,y,z in f.verts]
    return a,l,f
