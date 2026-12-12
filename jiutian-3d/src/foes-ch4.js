// 百城敌人表。任务相位、首杀材料和唯一神兵在剧情结算，野外刷新不重复发放任务物品。
import { makeFireCrow, animateFireCrow, makeBeastKing } from "./city-actors.js";

function enemy(n,model,hp,atk,props={}) {
  const boss=!!props.boss, elite=!!props.elite;
  return {
    n,model,hp,atk,cityAI:true,ai:"city",r:boss ? .68 : .46,range:2.05,
    spd:3.7,wind:.58,cd:boss ? 1.28 : 1.5,aggro:boss ? 11 : 6.4,leash:boss ? 18 : 12,
    xp:boss ? 390 : elite ? 120 : 54,coin:boss ? [180,260] : elite ? [45,72] : [24,40],
    drop:[["core2",boss ? 1 : .32]], ...props
  };
}

export const FOES4={
  fire_crow:enemy("赤焰火鸦","fire_crow",460,58,{
    create:makeFireCrow,animate:animateFireCrow,quad:"crow",lh:2.1,element:"fire",
    ranged:1,reach:10,spd:5.7,cd:1.33,respawn:42
  }),
  lava_puppet:enemy("失控熔岩铁傀","ironpuppet",680,66,{
    elite:1,element:"fire",spd:2.95,r:.61,range:2.7,cd:1.75,respawn:58,
    over:{skin:0xb54c22,armor:0x422d32,blade:0xff812d,eyeCol:0xffc244}
  }),
  yuwen_guard:enemy("宇文家霸炉供奉","boss",1250,72,{
    elite:1,reach:6,spd:4.15,element:"fire",over:{armor:0xc09046,robe:0x582029,blade:0xd77738,big:1.19}
  }),
  yanmo_boss:enemy("炎魔 · 焚心","ironpuppet",3400,84,{
    boss:1,reach:10,range:2.75,element:"fire",intro:["赤焰裂谷 · 炎魔焚心","破熔岩盾，避开连环火柱"],
    over:{big:1.88,skin:0xff6820,robe:0x852a20,armor:0x501c23,blade:0xffb32a,eyeCol:0xffec51},
    rage:"焚心 · 地脉沸腾！",rageTint:0xff9a66
  }),
  syq_boss:enemy("执念阵师 · 沈砚秋","msz",3600,86,{
    boss:1,reach:11,ranged:1,spd:4.6,over:{robe:0x244d54,robe2:0xc9ebdd,big:1.16},
    intro:["演星原 · 沈砚秋","四象剑阵 · 周天星陨"],rage:"沈砚秋逆转星斗，星陨连珠！",rageTint:0x96dfff
  }),
  lpp_boss:enemy("守火人 · 炉婆婆","swl",3500,88,{
    boss:1,reach:8.5,element:"fire",spd:3.2,
    over:{hair:0xe4ddce,robe:0x883b33,robe2:0xc28c68,weapon:"staff",shaft:0xb6602f,pose:"cane",big:1.12},
    intro:["地火眼 · 守火人","留意赤铜拐前方的地火裂纹"],rage:"炉火不息 · 地火浪叠涌"
  }),
  sand_corpse:enemy("荒漠沙尸","bandit",520,62,{
    reach:7.25,element:"demon",respawn:49,over:{skin:0xb0a66d,skin2:0x927d58,robe:0x977341,eyeCol:0x97dc67,mask:0x766246}
  }),
  black_thug:enemy("黑市恶徒 · 血煞暗卫","scout_blood",640,68,{
    spd:5.4,cd:.94,reach:6.4,respawn:54,element:"demon",over:{robe:0x2e2334,robe2:0xc43739,blade:0xf69275}
  }),
  tianji_cmd:enemy("天机阁金甲执律统领","zdc",2600,78,{
    elite:1,reach:8.5,cd:1.21,over:{robe:0x223951,armor:0xd6a346,pauldron:0xb68132,big:1.3},
    intro:["天机阁 · 执律追兵","避开金锁与突刺"]
  }),
  kugu_gen:enemy("古战场统帅 · 枯骨将军","siren_gen",3800,88,{
    boss:1,element:"demon",reach:8.3,range:3.46,
    over:{skin:0xdfd5b6,skin2:0xa2907a,armor:0x374039,scales:0x9dffa9,robe:0x3f322a,blade:0x83ffbc,eyeCol:0x96ffac},
    intro:["白骨荒漠 · 枯骨将军","鬼火巨戟 · 沙兵列阵"],rage:"白骨为兵，荒沙为阵！",rageTint:0xacffc8
  }),
  hanchong_boss:enemy("叛宗魔长老 · 韩崇","qx",4100,92,{
    boss:1,phase2:.5,reach:9,over:{robe:0x53688f,sash:0xe8cd82,blade:0xbcd7ef},
    intro:["青云执事堂 · 韩崇","当众诛邪，清正门风"],rage:"韩崇揭下伪装 · 血煞噬魂！",rageTint:0xff647a
  }),
  beast_king:enemy("兽潮统领 · 赤焰裂山妖王","alpha",4500,95,{
    boss:1,create:makeBeastKing,quad:"alpha",lh:3.23,r:.94,spd:4.56,reach:10,range:3.24,
    element:"fire",leash:21,intro:["青云镇 · 兽潮压境","避开冲撞，坚守城门"],rage:"裂山妖王狂暴 · 赤焰冲城！"
  })
};

export const SPAWNS4={
  tianji:[],
  tiangong:[["fire_crow",-12,-19],["lava_puppet",11,-20],["lava_puppet",-11,-27],["fire_crow",12,-28]],
  huangsha:[["sand_corpse",5,-6],["black_thug",11,-15],["sand_corpse",16,12],["black_thug",23,5],["sand_corpse",26,-4]]
};
