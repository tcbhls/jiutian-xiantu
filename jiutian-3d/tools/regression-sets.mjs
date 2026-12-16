// v2.0《黑神话》式 6 槽披挂与神器阶梯回归：旧档补齐、单件独门妙用、2/3/4/5 件阶梯、神兵 E/U 解放与回退、齐套玩法质变、真 3D 换装着色、装备面板与章节投放
export async function sets({ j, P, G, EQ, start, wear, ok, tick }) {
  const A = j.ARMOR, E = j.EQUIP;
  // 1) 旧三槽存档自动补齐默认头/裤/鞋
  let s = await start({ eq: { w: "w_old_sword", a: "a_cloth", b: null }, gear: ["w_old_sword", "a_cloth"] });
  ok(s.eq.head === "h_cloth" && s.eq.legs === "l_cloth" && s.eq.feet === "f_cloth", "旧档补齐六槽");
  ok(["h_cloth", "l_cloth", "f_cloth"].every((id) => s.gear.includes(id)), "旧档补发默认三件");
  ok(Object.keys(A.ARMOR_SETS).length === 8, "八套主题套装");
  for (const [id, set] of Object.entries(A.ARMOR_SETS)) {
    const slots = set.pieces.map((p) => E[p]?.slot);
    ok(slots.includes("a") && slots.includes("legs") && [3, 4, 5].includes(set.pieces.length) && set.pieces.every((p) => E[p]?.setId === id && E[p].uniqueTrait), id + " 必含衣裤且件件带妙用");
  }
  ok(["h_drunk_hat", "h_ghost_mask", "l_smith_greaves", "f_qingyun_boots", "f_penglai_boots", "a_tianji_robe"].every((id) => E[id] && !E[id].setId && E[id].uniqueTrait), "六件传奇散件");
  // 2) 单件独门妙用即刻生效
  const base = j.G.EQ && j.ARMOR.armorEffects(s, E).fx;
  ok(!Object.keys(base).length, "散修三件无妙用");
  wear("h_drunk_hat");
  ok(A.armorEffects(s, E).fx.critPct === 0.08 && s.eq.head === "h_drunk_hat", "斗笠醉剑暴击 +8%");
  wear("f_qingyun_boots");
  ok(A.armorEffects(s, E).fx.dashGuard === 0.25, "问道轻履闪身减伤");
  // 3) 齐天套 2/3/5 件阶梯 + 如意 U 槽解放
  s.ruyi = 3; wear("w_ruyi");
  ok(A.spiritLocked(s, "q") && A.spiritLocked(s, "e") && !A.spiritLocked(s, "u"), "如意单持双技 U 自由");
  const pieces = A.ARMOR_SETS.set_dasheng.pieces;
  wear(pieces[0]); wear(pieces[1]);
  let act = A.armorEffects(s, E).active;
  ok(act.includes("set_dasheng:2") && !act.includes("set_dasheng:3"), "齐天两件");
  wear(pieces[2]);
  ok(A.armorEffects(s, E).active.includes("set_dasheng:3") && A.armorEffects(s, E).fx.critCdr > 0, "齐天三件暴击缩冷却");
  wear(pieces[3]); ok(!A.spiritLocked(s, "u"), "四件未解放");
  wear(pieces[4]);
  act = A.armorEffects(s, E).active;
  ok(act.includes("set_dasheng:5") && A.spiritLocked(s, "u") && A.armorEffects(s, E).fx.stanceMax === 0.15, "齐天五件解放法天象地");
  ok(document.querySelector("#b-s3") && !document.querySelector("#b-s3").classList.contains("hide") && document.querySelector("#b-s3 .sk-lb").textContent === "法天", "U 键显示法天");
  P.mp = P.maxMp; P.cd3 = 0; G.resetCombat?.(true); j.castS3(); tick(0.5);
  ok(EQ.faTian() > 0 && P.cd3 > 0 && j.hero.root.scale.x > 1.2, "法天象地真身降世");
  tick(9); ok(EQ.faTian() === 0 && Math.abs(j.hero.root.scale.x - 1) < 1e-6, "法相结束复原");
  // 换装回退：卸下一件即收回 U 绝技
  wear("h_cloth");
  ok(!A.spiritLocked(s, "u") && !A.armorEffects(s, E).active.includes("set_dasheng:5"), "缺件回退");
  // 4) 七件传世神兵：单持仅 Q，齐套解放 E
  for (const [setId, set] of Object.entries(A.ARMOR_SETS)) {
    if (set.weapon === "w_ruyi") continue;
    for (const k in { head: 1, legs: 1, feet: 1 }) wear({ head: "h_cloth", legs: "l_cloth", feet: "f_cloth" }[k]);
    wear("a_cloth"); wear(set.weapon, true);
    ok(A.spiritLocked(s, "q") && !A.spiritLocked(s, "e"), setId + " 单持基础技");
    for (const p of set.pieces) wear(p);
    ok(A.spiritLocked(s, "e") && !s.slots.e && A.isSetFull(s, E, setId), setId + " 齐套解放 " + set.unlockName);
    const page = EQ.menuPage(() => {}).body;
    ok(page.includes('data-set="' + setId + '"') && ["w", "head", "a", "legs", "feet", "b"].every((k) => page.includes('data-slot="' + k + '"')), setId + " 六槽装备图与进度条");
  }
  // 5) 齐套玩法质变：断岳半血霸体 / 镇海致命护盾
  for (const p of A.ARMOR_SETS.set_duanyue.pieces) wear(p);
  wear("w_likun_saber"); P.hp = P.maxHp;
  ok(EQ.armor.armored() && EQ.armored(), "断岳齐套霸体");
  P.hp = P.maxHp * 0.4; ok(!EQ.armor.armored(), "半血以下霸体解除");
  for (const p of A.ARMOR_SETS.set_zhenhai.pieces) wear(p);
  wear("w_zhenhai_gauntlet"); P.hp = 20; P.shield = 0; P.inv = 0; EQ.armor.reset();
  G.hurtPlayer(99999, P.x + 1, P.z);
  ok(!P.dead && P.hp > 0 && P.shield > 0, "镇海玄水护盾免死");
  // 6) 真 3D 换装：部件切换与贴图保真/实时着色（v2.2 贴图件保留 0xffffff 原画色，无贴图件按外观实时染色）
  wear("a_qingming_coat");
  const rig = j.hero.rig;
  if (rig && rig.ready) {
    ok(rig.sel.parts.some((k) => k.startsWith("P_a_")) && rig.sel.parts.length >= 6, "换装部件齐全不光身");
    const expectedRobe = rig.mats.robe && rig.mats.robe.map ? 0xffffff : E.a_qingming_coat.look.robe;
    ok(rig.mats.robe && rig.mats.robe.color.getHex() === expectedRobe, "衣甲贴图保真或实时着色");
  } else ok(true, "像素风跳过 3D 换装");
  // 7) 章节投放：读档按进度补发
  s = await start({ flags: { fly: 1, chapter1: 1, chapter2: 1 } });
  ok(s.gear.includes("a_qingming_coat") && s.gear.includes("h_dasheng_crown") && !s.gear.includes("a_dasheng_mail"), "一二章投放路径");
}
