"""Flow 人物衣橱。整模和散件共用版型，不再从成品网格按高度硬切。"""
from v23_surface import Part, pair
from v23_head import base, hair, topknot, tails
from v23_robe import jacket, skirt, shoes, band
from v23_cast import (tuft, white_ring, beard, kerchief, knot, helmet, hood, mask, blindfold,
                      goggles, long_locks, ornament, spikes, horns, apron, cape)
from v23_beast import puppet, puppet_head


# 面部、发色、发式、衣、缘、襟、带、下装、靴
CAST = {
 'hero_sect':'face hair bun white navy teal blue cloud white',
 'wxz':'blind ash bald khaki umber walnut umber khaki walnut',
 'wts':'worker walnut bun copper walnut umber umber copper walnut',
 'han':'cold hair bun metal ink steel red metal ink',
 'zdc':'guard hair helm wine shadow metal metal metal walnut',
 'swl':'gentle walnut scarf denim blue cream cream denim copper',
 'zzs':'face hair official lagoon shadow linen ink lagoon ink',
 'sxc':'face walnut goggles copper umber clay umber copper umber',
 'wth':'worker walnut band copper walnut umber red copper walnut',
 'hss':'guard hair hood spruce ink gold umber spruce ink',
 'gqh':'jadegirl indigo pony white navy teal teal white indigo',
 'jsh':'plumgirl walnut braids cream mint mint khaki mint cream',
 'archer':'guard walnut hood fern umber walnut umber fern umber',
 'ay':'gentle hair pony teal spruce linen umber teal linen',
 'bandit':'fierce walnut band umber walnut copper red umber walnut',
 'blood_lord':'blood frost demon wine plum gold ruby wine wine',
 'boss':'tough ink spikes coal wine metal wine shadow ink',
 'hsl':'elder ash official cream khaki steel shadow cream walnut',
 'jxm':'cold indigo pony navy indigo blue indigo navy ink',
 'lsn':'amber umber braids red wine linen rust wine red',
 'qx':'silver ash sage white denim frost denim cloud white',
 'siren_gen':'tide lagoon demon lagoon indigo gold a_shell navy lagoon',
 'sm':'violet hair long plum ink lilac plum plum ink',
 'ycs':'gentle ink long white blue sky aqua cloud white',
 'ysr':'amber copper braids fern umber linen umber fern umber',
 'zfy':'redgirl walnut braids wine coal gold wine wine wine',
}
SHORT={'wts','han','zdc','sxc','wth','bandit','gqh','boss','jxm','lsn','ysr','archer','siren_gen'}
WIDE={'qx','zzs','wxz','hero_sect','jsh','ycs','zfy','blood_lord','sm','hsl'}


def hairdo(p,kind,c,style,tie):
    if style=='bald':
        white_ring(p)
        blindfold(p,'shadow')
        return
    if style=='hood':
        p.role='robe'
        hood(p,'spruce' if kind=='hss' else 'fern','ink' if kind=='hss' else 'walnut')
        return
    covered=style in ('band','helm','scarf','goggles')
    p.extend(hair(p.detail,c,'lock' if c=='hair' else c,covered))
    if covered: p.role='robe'
    if style=='helm':
        helmet(p)
    elif style=='scarf':
        kerchief(p,'denim')
    elif style=='band':
        p.loft([(1.036,.346,.365,0,-.018),(1.054,.359,.381,0,-.016),
                (1.128,.345,.367,0,-.017),(1.166,.319,.336,0,-.021),
                (1.177,.30,.312,0,-.024)],tie,'Head',40)
        knot(p,tie)
        if kind=='bandit': mask(p,'red')
    elif style=='goggles':
        goggles(p)
    elif style=='spikes':
        spikes(p,'ink')
    elif style=='demon':
        long_locks(p,'loose',c,c)
        horns(p,'coral' if kind=='siren_gen' else 'ruby')
        for s,_ in pair:
            tuft(p,[(s*.302,.854,0,.065),(.371*s,.895,-.029,.056),
                    (.444*s,.967,-.053,.005)],'sea' if kind=='siren_gen' else 'ash')
        if kind=='blood_lord':
            for s,_ in pair:
                tuft(p,[(0,1.083,.329,.018),(.107*s,1.194,.282,.031),(.141*s,1.356,.168,.005)],'sun')
            p.oval((0,1.171,.307),(.043,.074,.029),'ruby','Head',12,8)
    elif style in ('long','pony','sage'):
        long_locks(p,style,c,tie)
        if style!='pony':
            topknot(p,tie,c)
            ornament(p,tie,'jade')
    elif style=='official':
        p.loft([(1.295,.083,.09,0,-.093),(1.411,.118,.113,0,-.09),
                (1.454,.103,.087,0,-.089)],'metal','Head',16,.62)
        band(p,1.32,.027,.119,.125,'gold','Head',z=-.101)
        ornament(p,'copper','gold')
    elif style=='braids':
        topknot(p,tie,c)
        ornament(p,tie,'ruby' if kind in ('zfy','lsn') else 'mint')
        for s,_ in pair:
            p.oval((s*.235,.955,-.218),(.144,.153,.157),c,'Head',16,10)
            tuft(p,[(0,1.233,.237,.051,.038),(.14*s,1.143,.296,.065,.04),
                    (.274*s,1.025,.181,.088,.041),(.331*s,1.017,.061,.034,.026)],c)
            tuft(p,[(.297*s,1.01,.117,.031),(.289*s,.831,.132,.021),(.293*s,.693,.152,.004)],c)
            if kind in ('zfy','lsn'):
                p.oval((s*.164,1.316,.058),(.052,.056,.042),'red','Head',12,7)
                p.oval((s*.165,1.317,.092),(.027,.027,.02),'gold','Head',10,6)
    else:
        topknot(p,tie,c)
        if kind=='hero_sect':
            tails(p,'teal')


def character(kind,stylebook):
    face,c,style,body,edge,trim,belt,fabric,foot=stylebook.split()
    detail=.63 if kind in ('wxz','gqh','wth','jsh','swl','ycs','zfy','hero_sect') else .55
    p=base(detail,face,ears=style not in ('helm','hood'))
    p.role='crown' if style=='bald' else 'hair'
    hairdo(p,kind,c,style,{'wth':'umber','gqh':'teal','bandit':'red','jxm':'sky','qx':'mint'}.get(kind,belt))
    p.role='robe'
    jacket(p,body,edge,trim,belt,kind in WIDE,kind in ('zzs','hero_sect','ay','hss','qx','hsl'))
    skirt(p,fabric,trim,edge,kind in SHORT)
    shoes(p,foot,'shadow',trim if foot=='white' else edge)
    if kind in ('wts','sxc','swl','lsn','jsh'):
        apron(p,'cream' if kind in ('swl','lsn','jsh') else 'copper')
    if kind in ('wxz','qx','hsl','wts','boss','zzs','zdc','han','wth'):
        shape={'zzs':'mustache','zdc':'mustache','wts':'full','boss':'full','han':'chin','wth':'stubble'}
        beard(p,shape.get(kind,'long'),c)
    if kind in ('zdc','boss','siren_gen','han','blood_lord','sm'):
        for s,side in pair:
            for j in range(2):
                band(p,.606-.055*j,.064,.11,.109,edge if j else trim,'UpperArm'+side,.208*s+.023*s*j)
            band(p,.445,.087,.077,.079,edge,'Forearm'+side,.26*s)
            band(p,.411,.017,.078,.079,trim,'Forearm'+side,.26*s)
        if kind!='han':
            p.loft([(.434,.167,.149,0,0),(.494,.192,.164,0,0),(.576,.189,.158,0,0)],
                   'metal' if kind=='zdc' else edge,'Chest',18,.74)
            for i in (-1,0,1):
                band(p,.497+.041*i,.012,.196,.168,trim,'Chest')
            if kind!='zdc': cape(p,edge)
    if kind=='zfy':
        # 半面银甲在眼眶之外合拢。
        tuft(p,[(-.273,.856,.155,.033),(-.236,.975,.219,.059),(-.119,1.007,.304,.057),
                (-.025,.983,.335,.03),(-.024,.821,.335,.018)],'frost')
        tuft(p,[(-.278,.887,.154,.031),(-.234,.787,.203,.045),
                (-.161,.785,.281,.023),(-.071,.821,.321,.006)],'steel')
    return p


def extras(parts):
    def piece(name,role='robe'):
        p=Part(role,.58)
        parts['P_'+name]=p
        return p
    for name in ['mid_narrow','long_armor','mid_armor','tianji']:
        metal='armor' in name
        jacket(piece('a_'+name),'metal' if metal else 'lagoon','ink','steel' if metal else 'cream',
               'gold' if name=='tianji' else 'copper',False,False)
    skirt(piece('legs_smith'),'copper','walnut','umber',True)
    shoes(piece('feet_qingyun'),'white','navy','blue')
    shoes(piece('feet_penglai'),'aqua','lagoon','gold')
    for name in ['bald','crown','long','loose','lowbun','pony','saintess','topknot','wild']:
        p=piece('hair_'+name,'hair')
        if name=='bald':
            white_ring(p)
            continue
        p.extend(hair(.56, covered=(name=='lowbun')))
        if name in ('long','loose','pony','saintess'):
            long_locks(p,name,'hair','teal')
        if name in ('crown','topknot','saintess'):
            topknot(p,'gold')
        if name=='wild':
            spikes(p,'hair')
    helmet(piece('head_helmet','crown'))
    hood(piece('head_hood','crown'),'spruce','shadow')
    kerchief(piece('head_turban','crown'),'khaki')
    mask(piece('head_ghost','crown'),'metal')
    p=piece('head_drunk','crown')
    p.loft([(1.102,.473,.472,0,0),(1.127,.482,.478,0,0),(1.382,.132,.133,0,0),
            (1.411,.061,.062,0,0)],'copper','Head',32)
    for name,c in [('merchant_cap','umber'),('scholar','metal')]:
        p=piece('head_'+name,'crown')
        p.oval((0,1.174,-.024),(.36,.206,.365),c,'Head',24,12,.72)
        band(p,1.132,.067,.374,.377,'gold','Head',z=-.023)
        ornament(p,'bronze','jade')
    parts['P_head_puppet']=puppet_head()
    cape(piece('cape_default','cape'),'navy')
    for kind in ('long','full','mustache'):
        beard(piece('beard_'+kind),kind,'ash' if kind=='long' else 'walnut')
    apron(piece('extra_apron'),'cream')
    blindfold(piece('extra_blindfold'),'shadow')
    goggles(piece('extra_goggles'))
    mask(piece('extra_mask'),'ink')
    p=piece('extra_eyepatch')
    p.oval((-.15,.888,.287),(.106,.082,.034),'ink','Head',16,8)
    tuft(p,[(-.307,.964,.107,.015),(-.133,.895,.306,.014),(.059,.805,.309,.015),
            (.253,.776,.209,.014)],'ink')


def collect(parts):
    from v23_armor import armor
    for k,book in CAST.items():
        parts['P_char_'+k]=character(k,book)
    parts['P_char_puppet']=puppet()
    parts.update(armor())
    extras(parts)
    print('角色数',sum(k.startswith('P_char_') for k in parts),'几何顶点',sum(len(p.verts) for p in parts.values()))
    assert len(parts)>=96
