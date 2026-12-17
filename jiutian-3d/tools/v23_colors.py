"""材质三段色带：固有色、顶光、暗部；UV 仅在色带内插值。"""
COLORS = {
    'skin': ('ffd6b1','ffe2bf','e39980'), 'ear': ('e68f78','f8ac88','bd6658'),
    'ink': ('24202b','393441','151420'), 'hair': ('302d39','4b4855','1f1c29'),
    'lock': ('35323d','54505c','23202d'), 'gleam': ('4d4b59','696675','373443'),
    'white': ('e4f5fd','ffffff','a4c5da'), 'pure': ('ffffff','ffffff','dbf3ff'),
    'aqua': ('9adeee','e8ffff','549bc4'), 'navy': ('254369','3c6691','192841'),
    'blue': ('387cb0','6ac2dc','244b7c'), 'sky': ('589eca','9ae6fa','31639e'),
    'jade': ('38b681','bcffce','12634d'), 'moss': ('196052','3b9a72','0d413d'),
    'teal': ('3295a6','99fff2','16516d'), 'ice': ('9ff5ed','efffff','44a5b9'),
    'gold': ('f9ad38','fff194','bd581b'), 'sun': ('ffd353','ffffb3','e38823'),
    'ochre': ('904320','d77523','632430'), 'bronze': ('bc671e','ffb93a','672531'),
    'wine': ('8d1d31','c63036','451831'), 'red': ('db3135','ff7940','99142b'),
    'ruby': ('f1283c','ff9858','a1052c'), 'coal': ('322436','653040','1f1727'),
    'silk': ('b2e0ef','f5ffff','6794bb'), 'linen': ('fff0c4','fffbe5','efb476'),
}
from v23_armor_colors import COLORS as ARMOR
from v23_beast_uv import COLORS as BEAST
COLORS.update(ARMOR)
COLORS.update(BEAST)
assert len(COLORS)<=56


def uv(name, u, v):
    if name in DYES: return (16+32*list(DYES).index(name),601-46*v)
    if name=='face': return (384+u*1000,1202-v*1000)
    if name=='cloud': return (12+500*u,1009-382*v)
    if name=='ribbon': return (533+54*u,1011-380*v)
    if name=='scales': return (608+149*u,1008-378*v)
    i = list(COLORS).index(name)
    return (784+i%8*32, 55+i//8*64-46*v)

# 下巴以外、纹样区上方独立的 NPC 色带
DYES = {
    'walnut':('503737','735445','322227'), 'copper':('925c38','c08051','593728'),
    'umber':('6a4430','925d3f','412624'), 'khaki':('958171','b1977a','635249'),
    'ash':('ece6e3','fffffc','b8b6bf'), 'frost':('cbd6e5','fafcff','969cba'),
    'metal':('505263','808299','333442'), 'steel':('747988','a1a6b6','414754'),
    'denim':('93b4d4','c5ddf4','607fa7'), 'cream':('fff3da','fffdf6','d7bf99'),
    'spruce':('17524a','28786a','0f3238'), 'fern':('7e8544','bcb978','50512e'),
    'mint':('a6ceb1','d1efc1','659984'), 'indigo':('27324e','505d7c','15172b'),
    'lilac':('674583','ab7acc','412961'), 'plum':('3e2648','69436c','291933'),
    'lagoon':('285665','568192','193544'), 'coral':('e75e56','ffae70','af3031'),
    'rust':('ab3e26','df7244','792326'), 'shadow':('3f3840','575565','23212c'),
    'clay':('905042','c67653','642b2c'), 'sea':('afe0e5','e5ffff','61b3bd')
}
