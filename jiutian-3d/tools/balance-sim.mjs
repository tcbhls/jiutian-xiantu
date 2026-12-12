// 构建后执行 node jiutian-3d/tools/balance-sim.mjs；加 --apply 才会把验证过的系数写回游戏。
import { withGame } from "./browser-harness.mjs";
import { kernel } from "./balance-kernel.mjs";
import fs from "node:fs";
import assert from "node:assert/strict";

const write=process.argv.includes("--apply");
const file=name=>new URL("../"+name,import.meta.url);
const table=file("src/balance-table.js"), report=file("docs/v1.0战斗平衡与全分支压测报告.md");
const rounds=50, seed=0x729c5, dec=(x,n=2)=>x.toFixed(n);
const sum=(rows,k)=>rows.reduce((a,b)=>a+b[k],0);
const max=(rows,k)=>Math.max(...rows.map(r=>r[k]));
const median=values=>{
  const v=values.slice().sort((a,b)=>a-b), i=Math.floor(v.length/2);
  return (v[i]+v[Math.floor((v.length-1)/2)])/2;
};
const pct=x=>dec(x*100,1)+"%";
const group=id=>id.startsWith("w_ruyi:")?"棍阶":base.has(id)?"基础":"传世";
const base=new Set(["w_old_sword","w_wood_saber","w_zhu_gourd","w_peach_staff","w_fuchen","w_wraps"]);
function stat(rows) {
  const runs=sum(rows,"runs"), s=sum(rows,"seconds");
  return {runs,wins:sum(rows,"wins"),rate:pct(sum(rows,"wins")/runs),dps:sum(rows,"damage")/s,
    time:s/runs,taken:sum(rows,"taken")/runs,lock:max(rows,"maxLock"),peak:max(rows,"peakFx")};
}
function check(sample) {
  const {rows,errors,bosses,builds,moves}=sample;
  assert.deepEqual(errors,[]);
  assert.equal(builds.length,22);
  assert.equal(moves.length,6);
  assert.ok(bosses.length>=13);
  assert.equal(new Set(rows.map(r=>r.boss+"/"+r.build)).size,bosses.length*builds.length);
  for(const row of rows) {
    const label=row.build+" 对 "+row.boss;
    assert.equal(row.runs,rounds,label);
    assert.ok(row.policies.every(v=>v>=15)&&moves.every(m=>row.moveRuns[m]>=8),label+" 身法或策略未覆盖");
    assert.ok(Number.isFinite(row.dps) && row.dps>0 && row.maxLock<8,label+" 输出或控制时间异常");
    for(const k of ["nan","leaks","stalls","timeouts","empty"]) assert.equal(row[k],0,label+" "+k);
  }
  for(const id of builds) {
    const matches=rows.filter(r=>r.build===id);
    for(const k of ["casts","attacks","finishers","dodges"]) assert.ok(sum(matches,k)>0,id+" 未触发 "+k);
  }
}
// 分首领取同档中位数，先消除首领气血和转阶段锁血差异，再看构筑在各场的相对位置。
// 棍阶是纵向成长而非同价横评，不抹平阶段收益；仅在相邻阶位实测倒挂时扶正较高阶。
function metrics(sample) {
  const stats={};
  for(const id of sample.builds) {
    const rows=sample.rows.filter(r=>r.build===id);
    const relative=median(rows.map(r=>{
      const family=group(id);
      const peer=family==="棍阶" ? "w_ruyi:"+(Number(id.split(":")[1])-1) : "";
      const others=sample.rows.filter(t=>t.boss===r.boss && (peer?t.build===peer:group(t.build)===family));
      return others.length?r.dps/median(others.map(t=>t.dps)):1;
    }));
    stats[id]={...stat(rows),relative};
  }
  return stats;
}
function calibrate(data) {
  const result={};
  for(const [id,{relative:r}] of Object.entries(data)) {
    const rod=group(id)==="棍阶";
    if(rod?r>=.96:r>=.83&&r<=1.17) continue;
    result[id]=Number(dec(Math.min(1.15,Math.max(.85,Math.pow(1/r,.65))),3));
  }
  return result;
}
function cost(stats) {
  return Object.entries(stats).reduce((s,[id,{relative:r}])=>s+
    (group(id)==="棍阶"?Math.max(0,1-r):Math.max(0,Math.abs(r-1)-.17)),0);
}
const results=await withGame(async ({evalJS,errors,heap})=>{
  const meta=await evalJS(`(()=>{
    const j=window.__jt;j.paused=true;
    return {scales:j.EQ.bossScale,
      bosses:Object.fromEntries(Object.entries(j.FOES).filter(([,v])=>v.boss).map(([k,v])=>[k,v.n])),
      weapons:Object.fromEntries(Object.entries(j.EQUIP).map(([k,v])=>[k,v.n]))};
  })()`);
  assert.ok(meta.scales,"请先构建最新版本");
  async function run(n,factors) {
    const params={rounds:n,seed};
    const sim=await evalJS(`(async()=>{
      const scale=window.__jt.EQ.bossScale;
      for(const k of Object.keys(scale))delete scale[k];
      Object.assign(scale,${JSON.stringify(factors)});
      return (${kernel})(${JSON.stringify(params)});
    })()`);
    assert.deepEqual(errors,[]);
    assert.deepEqual(sim.errors,[]);
    console.log(sum(sim.rows,"runs")+" 场，耗时 "+sim.ms+" ms，特效峰值 "+max(sim.rows,"peakFx"));
    return sim;
  }
  await run(2,{});
  const warm=await heap();
  const before=await run(rounds,{});
  check(before);
  const mid=await heap(), a=metrics(before), factors=write?calibrate(a):meta.scales;
  console.log("对首领倍率",factors);
  const after=await run(rounds,factors);
  check(after);
  const end=await heap(), b=metrics(after);
  console.log("调优前后离群量",cost(a),cost(b),"回收后堆",warm,mid,end);
  assert.ok(cost(b)<=cost(a)+.005,"调优未能改善离群量，不写回");
  assert.ok(end.bytes-mid.bytes<12*1024*1024 && end.nodes-mid.nodes<100 && end.listeners-mid.listeners<100,
    "重复对战后残留异常，排查堆、节点或监听器");
  // 故意削低伤害使对局变长，确保失败、超时与下一场复位也进入覆盖。
  const challenge={rounds:32,seed,bosses:["blood_lord","hanchong_boss"],builds:["w_old_sword","w_ruyi:1"],
    factors:{w_old_sword:.06,"w_ruyi:1":.08}};
  const stress=await evalJS("("+kernel+")("+JSON.stringify(challenge)+")");
  const control=await evalJS("("+kernel+")("+JSON.stringify({rounds:32,seed,bosses:["blood_lord"],builds:["w_xuelian"]})+")");
  for (const set of [stress,control]) {
    assert.deepEqual(set.errors,[]);
    for(const k of ["nan","leaks","stalls"]) assert.equal(sum(set.rows,k),0,"长局 "+k);
  }
  assert.deepEqual(errors,[]);
  assert.equal(sum(control.rows,"wins"),32);
  const lost=sum(stress.rows,"runs")-sum(stress.rows,"wins")-sum(stress.rows,"timeouts");
  console.log("故意折损：战败",lost,"超时",sum(stress.rows,"timeouts"),"恢复后胜场",sum(control.rows,"wins"));
  assert.ok(lost>0 && sum(stress.rows,"timeouts")>0);
  return {before,after,meta,warm,mid,end,a,b,factors,stress,control,lost};
});
const {before,after,meta,warm,mid,end,a,b,factors}=results;
const r=after.rows, final=stat(r), old=stat(before.rows), risk=results.stress.rows;
const fps=after.moves.map(m=>r.reduce((v,q)=>v+q.moveRuns[m],0));
const measures=["激进","常规","谨慎"].map((name,i)=>name+" "+r.reduce((v,q)=>v+q.policies[i],0));
const list=arr=>arr.join("、"), number=x=>dec(x,0);
const name=id=>id.startsWith("w_ruyi:")?"如意棒 "+id.slice(-1)+" 阶":meta.weapons[id];
const fmt=(rows,headers)=>["| "+headers.join(" | ")+" |","|"+headers.map(()=>"---").join("|")+"|",
  ...rows.map(row=>"| "+row.join(" | ")+" |")].join("\n");
const lines=[
  "# v1.0 战斗平衡与全分支压测报告",
  "实测环境：本机隔离 Chromium · WebGL 无头模式 · 固定种子 "+seed+" · 战斗时钟 0.05 秒/步。基准和调后均为 "+
    after.builds.length+" 种构筑 × "+after.bosses.length+" 位首领 × "+rounds+" 局 = **各 "+final.runs+" 局**。另有预热、128 场故意折损及 32 场恢复对照，不混入胜率。",
  "## 结论",
  "调前 / 调后：总伤害除以战斗秒数 "+dec(old.dps)+" / "+dec(final.dps)+" DPS，平均击杀或结束用时 "+
    dec(old.time)+" / "+dec(final.time)+" 秒，胜率 "+old.rate+" / "+final.rate+"。同组离群量从 "+
    dec(cost(a),4)+" 降至 "+dec(cost(b),4)+"，下降 **"+pct(1-cost(b)/Math.max(1e-9,cost(a)))+"**。",
  "基准为能读预警、装备三重功法与身法的自动玩家，在同一测试场单挑。未模拟任务增援、秘境层数倍率、玩家延迟、相机顿帧和长途资源消耗。胜率不代表新手难度，也不代表真机帧率。",
  "## 构筑与自动调优",
  "六大流派包括棍修，一阶棒兼作棍修起点；法修另设拂尘副型。特武取装备表全部十把。每个首领先对基础组和传世组分别求 DPS 中位数，再对各构筑的相对值跨首领取中位。偏离 ±17% 时应用 (1/相对值)^0.65，限幅 ±15%。棍修只比较相邻阶位，倒挂超过 4% 时扶正。离群量是横向超出容差的绝对偏差加棍阶倒挂量的总和。只在对首领的角色招式结算生效。",
  fmt(after.builds.map(id=>[group(id),name(id),number(a[id].dps),number(b[id].dps),dec(a[id].relative),dec(b[id].relative),
    dec(factors[id]??1,3),dec(b[id].time),b[id].rate,number(b[id].taken),dec(b[id].lock)]),
    ["组","构筑","原 DPS","现 DPS","原相对值","现相对值","倍率","秒/局","胜率","承伤/局","最长晕控秒"]),
  "仍超出目标范围的构筑："+(list(after.builds.filter(id=>group(id)!=="棍阶"&&Math.abs(b[id].relative-1)>.17).map(name))||"无")+"。保留单次校正上限，避免用短局爆发直接改写完整连段。",
  "## 首领分布",
  fmt(after.bosses.map(id=>{
    const matches=r.filter(t=>t.boss===id), v=stat(matches);
    return [meta.bosses[id],matches[0].realm,v.runs,v.rate,number(v.dps),dec(v.time),number(v.taken),sum(matches,"strikes"),dec(v.lock)];
  }),["首领","境界索引","实战","胜率","DPS","秒/局","承伤/局","首领出招","最长晕控秒"]),
  "## 帧级检查与内存",
  "三阶身法轮换："+list(after.moves.map((m,i)=>m+" "+fps[i]+" 局"))+"。策略："+list(measures)+"。调后记录普攻 "+
    sum(r,"attacks")+" 段、终式 "+sum(r,"finishers")+" 次、主动施法 "+sum(r,"casts")+" 次、身法 "+sum(r,"dodges")+" 次。",
  fmt([["基准",before.rows],["调后",r],["故意折损",risk],["恢复",results.control.rows]].map(([title,rows])=>
    [title,sum(rows,"runs"),sum(rows,"wins"),sum(rows,"timeouts"),sum(rows,"nan"),sum(rows,"empty"),sum(rows,"stalls"),
      sum(rows,"leaks"),dec(max(rows,"maxLock")),max(rows,"peakFx")]),
    ["组","局数","胜","超时","非有限值","疑似空放","连段停滞","清场残留","最长晕控秒","特效峰值"]),
  "主样本每组第 1 局保留完整特效（每轮 "+sum(r,"fullFx")+" 局），余局省略装饰绘制，保留弹道、定时器、区域、兵器与敌人状态机。检测生命、坐标、技能冷却、弹道和预警的非有限值；单段停留超过 2 秒或近身连续 10 秒无输出记停滞，连续眩晕 8 秒或 60 秒未分胜负拦截。空放按耗灵或进冷却后缺少伤害调用、持续状态和特效等变化筛查，不等于技能必定命中。",
  "每局清理后核对临时特效、预警、拖尾、场景子节点数。两次强制回收后读取存活堆；主测前后 DOM 节点和监听器须无持续大幅增长。这是本次运行的残留筛查，不证明长期无泄漏。",
  fmt([["预热后",warm],["基准后",mid],["复测后",end]].map(([n,v])=>[n,dec(v.bytes/1048576),v.nodes,v.listeners]),
    ["采样","JS 堆 MiB","DOM 节点","监听器"]),
  "长局对照：旧铁剑和一阶棒分别以 6% 和 8% 伤害对战血影魔君、韩崇，主动制造 "+results.lost+" 场战败和 "+
    sum(risk,"timeouts")+" 场超时，随后绯烟血莲刃恢复正常输出，连胜 32 局。该负对照不计入调优。",
  "## 全分支回归与复现",
  "回归入口以固定种子 0x5c0de 二次迁移 24 份历史档、144 种前四章选择组合和 24 份混合坏档，另拒绝 6 种损坏输入。144 种为迁移组合，不是 144 次完整主线通关。剧情实机用例另走厉沧三种裁决、三眼任意顺序、年礼、护山单/双首领、无损/减员/失守、跨图与死亡重试。",
  "复现：先执行 `node jiutian-3d/build.mjs`，再执行 `node jiutian-3d/tools/balance-sim.mjs`。默认复核已提交倍率并生成本报告，追加 `--apply` 重新拟合并写入系数。改表后重新构建，再运行 `node jiutian-3d/tools/regression.mjs` 及附带 `--mobile` 的移动视口全量回归。"
];
if(write) {
  const source=fs.readFileSync(table,"utf8").split("export const BOSS_SCALE")[0];
  fs.writeFileSync(table,source+"export const BOSS_SCALE = "+JSON.stringify(factors,null,2)+";\n");
}
fs.writeFileSync(report,lines.join("\n\n")+"\n");
console.log("报告已生成：",report.pathname);
