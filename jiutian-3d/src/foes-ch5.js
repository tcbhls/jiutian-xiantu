// 五章魔军。首领由剧情显式召入，普通野怪表只放裂谷巡哨；守山军用同一兵种，战损单独回调。
import { makeLicangBoss, makeBloodLordBoss } from "./city-actors.js";

function demon(n,model,hp,atk,traits) {
  const boss=!!traits.boss;
  return {n,model,hp,atk,ai:"moyuan",moyuanAI:true,element:"demon",aggro:6.4,
    range:2.15,reach:2.43,wind:.61,cd:1.36,spd:3.8,r:boss ? .72 : .42,leash:boss?26:11,
    xp:boss?620:89,coin:boss?[300,420]:[38,56],drop:[["core2",boss?1:.28]],...traits};
}
export const FOES5={
  blood_guard:demon("血煞刀卫","scout_blood",870,89,{
    spd:4.4,cd:1.02,respawn:48,
    over:{robe:0x531f34,robe2:0xd98a4c,armor:0x782b38,armorKind:"iron",pauldron:0x641e2c,mask:0x2c2438,weapon:"saber",saberKind:"cleaver",blade:0xfe6972,eyeCol:0xff4a62},
    weakness:"阵前举刀时用重击破势，让他来不及劈开阵门。"
  }),
  blood_mage:demon("赤咒血使","msz",690,92,{
    spd:3.46,range:5.8,reach:6.65,cd:1.35,respawn:56,
    over:{robe:0x4c193c,robe2:0xd8466e,cape:0x2e0e24,crown:0xb8284e,hair:0xd8c6da,beard:0,mustache:0,eyeCol:0xff4b88,weapon:"mage_staff",shaft:0x361828,blade:0xff4d88},
    weakness:"血咒锁定后可横移，致盲或重击都能打断咒式。"
  }),
  licang:demon("屠阵魔将 · 厉沧","licang",6300,113,{
    boss:1,create:makeLicangBoss,phase2:.46,range:3.22,reach:9.5,spd:4.65,cd:1.18,aggro:12,
    over:{robe:0x342839,robe2:0x7f342b,armor:0x612b34,hair:0xcac4bd,eyeCol:0xff7662,blade:0xf25e40,big:1.38},
    intro:["屠阵魔将 · 厉沧","断碑斩先锁一线，留步避开第二刀"],
    rage:"厉沧震碎腰间血符，断碑斩分作两道！",rageTint:0xff9582,
    weakness:"断碑斩锁定后向侧面闪身，贴身横扫先退再回。困龙阵能制住他。"
  }),
  blood_lord:demon("血影魔君","blood_lord",10800,132,{
    boss:1,create:makeBloodLordBoss,phase2:.5,range:3.28,reach:11.7,spd:4.12,cd:1.23,aggro:16,
    over:{robe:0x321529,robe2:0x810c36,sash:0xba3957,hair:0xe1d2e6,eyeCol:0xfe4060,blade:0xff7492,big:1.64},
    intro:["魔渊之主 · 血影魔君","避血莲，穿阵隙，守住青云七十二峰"],
    rage:"血影魔君 · 万魂归祭！血莲倒卷，莫让他汲取生机。",rageTint:0xff7289,
    weakness:"血莲绽开时内圈留有空隙；半血后先收束，及时撤出血印可阻止他回血。"
  })
};
export const SPAWNS5={
  moyuan:[
    ["blood_guard",-16,13.7],["blood_mage",-3,-9],["blood_guard",2,-4],
    ["blood_guard",18,11],["blood_mage",13,5.3],["blood_guard",13,-6.6],
    ["blood_mage",13,-18.2]
  ]
};
