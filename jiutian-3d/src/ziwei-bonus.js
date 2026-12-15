// 只缓存由星盘决定的先天项。换装、读档、濒危等后天条件在结算处即时判断。
const cache=new WeakMap();
const spouses=new Set(["ay","gqh","ycs","lsn","jsh","jxm","zfy"]);
const waterArts=new Set(["gf_sword_frost","gf_mage_ice","gf_sword_tide","gf_mage_tide","gf_saber_tide","gf_body_wave"]);
const fireArts=new Set(["gf_saber_flame","gf_mage_fire","gf_mage_starfall","gf_sword_thunder","gf_mage_thunder","gf_body_furnace"]);
function derive(z) {
  const ju=z?.wuxingJu, hua=z?.sihua;
  function has(i,stars) {
    const p=z?.palaces?.[i];
    return [...p?.stars||[],...p?.borrowedStars||[],...p?.auxStars||[]].some(k=>stars.includes(k));
  }
  const travel=has(6,["天马","天机","七杀"]);
  return Object.freeze({
    water:ju===2, wood:ju===3, gold:ju===4, earth:ju===5, fire:ju===6,
    lu:[0,4].includes(hua?.禄?.index), quan:[0,8].includes(hua?.权?.index),
    ke:[0,10,6].includes(hua?.科?.index), ji:!!hua?.忌,
    love:has(2,["贪狼","廉贞","太阴","天同"]), travel,
    dash:(ju===2?.94:1)*(travel?.95:1), regen:ju===3?1.2:1
  });
}
const neutral=derive(null);
export function fate(s) {
  const z=s?.ziwei;
  if(!z || typeof z!=="object") return neutral;
  if(!cache.has(z)) cache.set(z,derive(z));
  return cache.get(z);
}
export const fit=(s,sid)=>s?.ziwei?.schoolFit?.[sid] || "常态";
export function affinity(s,sid) {
  const tier=fit(s,sid);
  return tier==="天命极契"?1.12:tier==="契合"?1.06:1;
}
export const manaCost=(s,sid,base)=>Math.round(base*(fit(s,sid)==="契合"?.92:1));
export const artCd=(s,id)=>fate(s).water && waterArts.has(id)?.94:1;
export const artForce=(s,id)=>fate(s).fire && fireArts.has(id)?1.1:1;
export const coinYield=(s,base)=>Math.round(base*(fate(s).lu?1.18:1));
export const learnRate=s=>(fate(s).ke?1.15:1)*(s?.flags?.zwStarDone?1.10:1);
export const burning=(s,p)=>fate(s).ji && p.hp>0 && p.hp<p.maxHp*.35;
export const medal=(s,id)=>s?.eq?.b===id;
export function relationGain(s,id,n,emotion=false) {
  if(n<=0 || !spouses.has(id)) return n;
  return Math.round(n*(fate(s).love?1.2:1)*(!emotion && medal(s,"b_red_luan")?2:1));
}
export function addForgeXp(s) {
  s.frg=(s.frg||0)+1;
  // 件数仍为整数，熟练度单独累计，金局每炉多得两点。
  s.forgeXp=(Number.isSafeInteger(s.forgeXp)?s.forgeXp:(s.frg-1)*10)+(fate(s).gold?12:10);
}
export function applyFateStats(s,st) {
  const z=fate(s), seal=medal(s,"b_ziwei_seal")?1.08:1;
  st.atkMul=(z.gold?1.08:1)*seal;
  st.hpMul=(z.earth?1.14:1)*seal;
  st.mpMul=(z.water?1.12:1)*seal;
  st.def=Math.min(.55,(st.def+(z.earth?.04:0))*seal);
  st.crit=(st.crit+(z.gold?.04:0)+(s.flags.zwRebel?.03:0))*seal;
  st.spd=(1+st.spd)*(z.travel?1.05:1)-1;
  st.critDamage=(st.procs.firefly?1.92:1.72)+(z.fire?.16:0);
}
export function adjustFoeDamage(s,f,heavy,dmg) {
  if(fate(s).quan && (heavy || f.d.boss)) dmg*=1.1;
  if(f.d.boss && medal(s,"b_ziwei_seal")) dmg*=1.12;
  return dmg;
}
