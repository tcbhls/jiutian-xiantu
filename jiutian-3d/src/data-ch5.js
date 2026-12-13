// 魔渊问债：任务箭头、交互点和地图沿用同一组坐标。
import { MOYUAN as M } from "./map-moyuan.js";

export const NPCS5 = {
  zfy: { map:"moyuan", n:"祝绯烟", tt:"血煞渊圣女", look:"ycs", x:M.saint[0], z:M.saint[1],
    over:{robe:0x8e183a,robe2:0xe7615a,sash:0x461424,blade:0xff638b,ribbon:0xffac97,sheath:0x531829,mask:0xdce5ec},
    face:-.8, like:"cg", romance:1 }
};
export const COURT = [-6,-10.4];
const step=(map,point,d)=>({map,at:()=>point,d});
const west=(point,d)=>step("moyuan",point,d);
export const QUESTS5 = {
  c5m1:{n:"魔渊问债 · 琉璃焦土",ch:5,steps:[
    step("town",[1.6,-5.2],"带厉沧调兵血符到青云镇醉仙楼，找柳三娘"),
    west(M.saint,"远行至血煞魔渊，在断魂关与红衣银面的祝绯烟交涉"),
    west(M.bones,"过西侧石梁，在柳氏旧阵堂收殓柳衡遗骨"),
    west(M.echo,"沿西岸北行，在残阵前唤回三十年前的留影")
  ]},
  c5m2:{n:"阵堂遗恨 · 三十年一诺",ch:5,steps:[
    west(M.duel,"在屠阵台迎战厉沧；习得天机困龙阵可生擒。黄沙鬼市或沈砚秋处可习"),
    step("town",COURT,"随血符回青云镇，到醉仙楼西侧后院交还遗骨、了结旧债")
  ]},
  c5m3:{n:"血祭青云 · 倒悬七十二峰",ch:5,steps:[
    west(M.altar,"重返魔渊，沿中央石脊北上登血雾祭坛，查探母阵"),
    west(M.core,s=>"深入北端母阵眼夺回阵枢。已断副阵 "+s.flags.c5Eyes+"/3"+(s.flags.c5Pact?"":"，可先找祝绯烟联手"))
  ]},
  c5m4:{n:"青云七十二峰 · 护山之战",ch:5,steps:[
    step("sect",[1.55,12.4],"晋入化神，回青云山门与陆小川会合，擂鼓迎战血影魔君")
  ]},
  sq_bloodseal:{n:"绯烟血莲 · 三煞断脉",ch:5,side:1,steps:[
    west(M.saint,"与断魂关祝绯烟结盟，截断血祭副阵，削弱攻山魔军"),
    ...M.seals.map((p,i)=>west(p,s=>"魔渊东侧 · 破"+["引魂","聚煞","燃血"][i]+"副阵（"+s.flags.c5Eyes+"/3，三处顺序不限）"))
  ]}
};

const liFates=["slain","vengeance","law"];
export const countEyes = bits=>(bits&1)+((bits>>1)&1)+((bits>>2)&1);
export function syncChapter5(s) {
  const {flags:f,q}=s;
  if (!f.chapter4) return;
  f.c5Eyes=countEyes(f.c5Seals);
  q.c5m1=f.c5Echo?"done":f.c5Bones?3:!f.c5Trust?0:!f.zfyMet?1:2;
  if (f.c5Echo) q.c5m2=f.c5Li?"done":f.c5Felled?1:0;
  if (f.c5Li) q.c5m3=f.c5Core?"done":f.c5Altar?1:0;
  if (f.c5Core) q.c5m4=f.chapter5?"done":0;
  if (f.zfyMet) q.sq_bloodseal=f.c5Eyes===3?"done":!f.c5Pact?0:1+[1,2,4].findIndex(b=>!(b&f.c5Seals));
}

// 进度从已确认的剧情事实反推。补回失落的唯一信物，不把一次性数值再发一遍。
export function migrateChapter5(s) {
  const {flags:f,q,bag}=s;
  if (q.c5m4==="done") f.chapter5=1;
  if (f.chapter5) f.chapter4=1;
  if (!f.chapter4) {
    for (const k of Object.keys(QUESTS5)) delete q[k];
    return;
  }
  if (!Array.isArray(s.gear)) s.gear=[];
  if (!s.gf || typeof s.gf!=="object" || Array.isArray(s.gf)) s.gf={};
  const grant=k=>{ if (!s.gear.includes(k)) s.gear.push(k); };
  if (!bag.licang_tally) bag.licang_tally=1;
  // 部分旧快照仅保留任务游标；若押送结果缺失，不凭空授予分支专属奖励。
  if (q.c5m4===0 || q.c5m3==="done") f.c5Core=1;
  if (q.c5m3===1) f.c5Altar=1;
  if (q.c5m3===0 || q.c5m2==="done") f.c5Li ||= "slain";
  if (q.c5m2===1) f.c5Felled=1;
  if (q.c5m2===0 || q.c5m1==="done") f.c5Echo=1;
  if (q.c5m1===3) f.c5Bones=1;
  if (q.c5m1===2) f.zfyMet=f.c5Trust=1;
  if (q.c5m1===1) f.c5Trust=1;
  if (!liFates.includes(f.c5Li)) delete f.c5Li;
  if (f.chapter5) { f.c5Core=1; grant("b_qingyun_seal"); }
  if (f.c5Core) f.c5Altar=1;
  if (f.c5Altar && !f.c5Li) f.c5Li="slain";
  if (f.c5Li==="vengeance") s.gf.gf_misc_meridian ||= 1;
  if (f.c5Li) { f.c5Felled=1; delete f.c5Captive; }
  if (f.c5Captive) f.c5Felled=1;
  if (f.c5Felled) f.c5Echo=1;
  if (f.c5Echo) f.c5Bones=1;
  if (f.c5Bones) f.c5Trust=f.zfyMet=1;
  if (!Number.isInteger(f.c5Seals) || f.c5Seals<0 || f.c5Seals>7)
    f.c5Seals=Number.isInteger(f.c5Eyes)?[0,1,3,7][f.c5Eyes] || 0:0;
  if (f.c5Seals) f.c5Pact=1;
  if (f.c5Pact) f.zfyMet=1;
  if (f.zfyMet) s.fav.zfy ??= 0;
  if (f.c5Seals===7) {
    grant("w_xuelian"); f.gotRuyiMat5=1;
    if (s.ruyi<6 && !bag.ruyi_mat5) bag.ruyi_mat5=1;
  }
  syncChapter5(s);
}
