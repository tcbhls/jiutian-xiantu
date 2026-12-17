"""衣身、广袖、可迈步的双裁袍摆和鞋履；版型边界与齐天四槽共用。"""
from math import sin, cos, pi
from v23_surface import Part, blend, pair, smooth, spline, clamp
from v23_colors import uv


def spine(x,y,z):
    return blend('Spine','Chest',smooth((y-.45)/.15)) if y>.45 else blend('Hips','Spine',smooth((y-.39)/.06))


def band(p,y,h,rx,rz,c,b='Hips',x=0,z=0):
    p.loft([(y-h*.5,rx*.965,rz*.962,x,z),(y-h*.36,rx,rz,x,z),
            (y+h*.36,rx,rz,x,z),(y+h*.5,rx*.965,rz*.962,x,z)],c,b,24,.88)


def jacket(p,body='white',border='navy',trim='aqua',belt='blue',wide=True,pendant=True):
    p.loft(spline([(.363,.178,.13,0,0),(.417,.172,.133,0,0),(.52,.189,.142,0,0),
                   (.592,.205,.133,0,0),(.632,.182,.124,0,0),(.656,.105,.102,0,0)],2),
            body,spine,24,.84)
    band(p,.645,.056,.127,.115,trim,'Chest')
    for s,side in ((1,"R"),(-1,"L")):
        # 两襟叠穿，藏住内襟下端。
        strip=[(-s*.103,.656,.064,.024,.013),(-s*.08,.602,.128,.029,.012),
               (0,.525,.148 if s>0 else .161,.03,.013)]
        if s>0: strip.append((s*.016,.5,.14,.021,.008))
        else: strip.extend([(-.07,.46,.139,.028,.013),(-.088,.422,.115,.021,.009)])
        for c,dr,dz in [(border,.008,0),(trim,0,.006)]:
            p.sweep([(x,y,z+dz,r+dr,h) for x,y,z,r,h in strip],c,spine,10,3)
        p.sweep([(s*.094,.43,.117,.016,.01),(s*.111,.535,.13,.019,.012),
                 (s*.125,.602,.117,.021,.013),(s*.15,.642,.038,.02,.012),
                 (s*.146,.633,-.071,.019,.01),(s*.132,.587,-.105,.012,.009)],trim,spine,8,2)
        def arm(x,y,z):
            return blend('UpperArm'+side,'Forearm'+side,smooth((.55-y)/.095))
        # 袖底沿后下方自然垂坠，袖口上倾露出握点。
        if wide:
            rows=[(.316,.073,.14,s*.289,-.063),(.334,.085,.154,s*.288,-.06),
                  (.381,.083,.153,s*.274,-.059),(.455,.077,.115,s*.25,-.025),
                  (.543,.081,.094,s*.215,-.012),(.606,.078,.09,s*.182,0),
                  (.637,.048,.058,s*.159,0),(.642,.021,.036,s*.145,0)]
        else:
            rows=[(.383,.056,.066,s*.272,.012),(.447,.068,.075,s*.259,0),
                  (.526,.075,.083,s*.226,0),(.61,.079,.086,s*.182,0),(.638,.038,.047,s*.147,0)]
        def cuff(x,y,z,a,j):
            return (x,y+(.091*cos(a)*clamp((.548-y)/.213) if wide else 0.),z)
        def sleeve(u,v,x,y,z):
            if body!='white': return uv(body,u,v)
            return uv('cloud',u,.025+.93*v)
        p.loft(spline(rows,2),body,arm,20,.94,paint=sleeve,warp=cuff)
        y,rx,rz,cx,cz=rows[0]
        for c,off,th,w in [(border,-.007,.066,.007),(trim,-.008,.041,.01)]:
            edge=[(y+off+th*t,rx+w-.004*abs(t-.5),rz+w,cx-.01*s*t,cz) for t in [0,.2,.8,1.]]
            p.loft(edge,c,arm,20,.94,warp=cuff)
        if wide:
            p.oval((s*.284,.33,-.073),(.061,.079,.081),'sky' if body=='white' else body,'Forearm'+side,12,7)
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


def skirt(p,fabric='cloud',border='blue',pants='silk',short=False):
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
            return blend(thigh,shin,.75*smooth((.23-y)/.13))
        def fold(x,y,z,a,j):
            k=clamp((.365-y)/.25)
            return (x,y+.015*k*(s*sin(a)+.2),z*(1+.034*cos(6*a)*k))
        def silk(u,v,x,y,z):
            return uv(fabric,u,(v if fabric!='cloud' else clamp((y-.081)/.349)))
        rows=[(.079,.12,.157,s*.131,0),(.096,.133,.176,s*.135,0),
              (.14,.129,.172,s*.13,0),(.249,.111,.147,s*.11,0),
              (.331,.103,.139,s*.092,0),(.383,.097,.133,s*.088,0)]
        if short:
            rows=[(.19+(y-.097)*.68,rx*.94,rz*.98,x*.94,z) for y,rx,rz,x,z in rows]
        p.loft(spline(rows,2),fabric,drape,24,.68,paint=silk,warp=fold)
        if fabric=='cloud':
            p.loft([(.083,.124,.167,s*.131,0),(.09,.134,.178,s*.133,0),
                    (.106,.133,.177,s*.134,0)],'sky',drape,24,.68,warp=fold)
        p.sweep([(x+s*.019,y,z+.001,.012,.007) for y,r,z,x,_ in rows[1:]],border,drape,8,2)


def shoes(p,top='white',sole='navy',edge='sky'):
    for s,side in pair:
        b='Foot'+side
        x=.132*s
        p.loft([(.001,.066,.099,x,.029),(.007,.079,.117,x,.029),(.024,.081,.121,x,.029),
                (.031,.077,.116,x,.029)],sole,b,16,.8)
        p.loft([(.02,.076,.116,x,.029),(.038,.079,.121,x,.029),(.066,.076,.11,x,.024),
                (.086,.069,.087,x,.011),(.109,.065,.069,x,0),(.139,.06,.063,x,0)],top,b,16,.85)
        p.sweep([(x+s*.048,.029,.134,.01),(x+s*.024,.062,.128,.009),
                 (x,.074,.113,.01),(x-s*.018,.085,.097,.01)],edge,b,8,2)


def clothes(detail=1.):
    a,l,f=[Part('robe',detail) for _ in range(3)]
    jacket(a)
    skirt(l)
    shoes(f)
    return a,l,f
