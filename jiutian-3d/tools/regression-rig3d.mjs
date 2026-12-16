// v2.0 真 3D 骨骼专项回归：GLB 零错加载、统一母骨架、跑动腿骨周期、六槽换装网格切换、武器收拔双态、妖兽/NPC 骨架、GPU 资源零泄漏
export async function rig3d({ j, P, G, EQ, start, wear, ok }) {
  const T = j.THREE;
  await j.loadRigTemplate(); await j.loadRigTemplate("./models/rig-beast.glb");
  ok(j.rigStats().errors === 0 && j.rigStats().state === "ready", "GLB 零错加载");
  const s = await start();
  const h = () => j.hero, rig = () => j.hero.rig;
  ok(rig() && rig().ready, "主角真 3D 骨骼就绪");
  const bones = Object.keys(rig().bones);
  ok(bones.length === 30 && ["Hips", "HandR", "HandL", "ThighL", "ShinR", "BackSocket", "WaistSocketL", "Cape1"].every((b) => bones.includes(b)), "30 骨统一母骨架");
  ok(rig().meshes.every((m) => m.isSkinnedMesh && !m.frustumCulled && m.skeleton === rig().skeleton), "全部部件共用母骨架且关闭视锥裁剪");
  ok(Object.keys(rig().actions).length === 8 && ["Idle", "Walk", "Run", "Dash", "Fly", "Meditate", "Hit", "Death"].every((n) => rig().actions[n]), "8 条 60fps 动画");
  // 跑动腿骨周期变化（相对静止朝向的偏角）
  const ang = (b) => { const r = rig(); return r.bones[b].quaternion.angleTo(new T.Quaternion().copy(r.C[r.bones[b].parent.isBone ? r.bones[b].parent.name : b]).invert().multiply(r.C[b])); };
  const sample = (st, n, move) => {
    const out = [];
    for (let i = 0; i < n; i++) {
      h().root.position.x += Math.sin(h().root.rotation.y) * move / 60; h().root.position.z += Math.cos(h().root.rotation.y) * move / 60;
      j.actors.animateHumanoid(h(), 1 / 60, st); out.push(ang("ThighL"));
    }
    return Math.max(...out) - Math.min(...out);
  };
  sample({ speed: 0 }, 60, 0); // 先让上一组遗留的步速平滑与动画权重完全回落
  ok(sample({ speed: 0 }, 60, 0) < 0.15, "待机腿骨稳定");
  ok(sample({ speed: 1 }, 90, 5.3) > 0.6, "奔跑大腿大步迈动");
  ok(sample({ speed: 0.3 }, 90, 1.5) > 0.3, "行走大腿迈动");
  const knee = []; for (let i = 0; i < 60; i++) { j.actors.animateHumanoid(h(), 1 / 60, { speed: 1 }); h().root.position.x += 0.09; knee.push(ang("ShinR")); }
  ok(Math.max(...knee) > 0.8, "奔跑屈膝");
  // 六槽换装网格实时切换
  for (const p of j.ARMOR.ARMOR_SETS.set_duanyue.pieces) wear(p);
  ok(["P_head_duanyue", "P_a_duanyue", "P_legs_duanyue", "P_feet_duanyue"].every((k) => rig().sel.parts.includes(k)), "断岳四件真 3D 部件上身");
  for (const id of ["h_cloth", "l_cloth", "f_cloth", "a_cloth"]) wear(id);
  ok(["P_head_h_cloth", "P_legs_l_cloth", "P_feet_f_cloth"].every((k) => rig().sel.parts.includes(k)) && !rig().sel.parts.includes("P_a_duanyue"), "卸下回落默认部件");
  // 武器收拔双态：剑归鞘 / 长兵背负
  wear("w_old_sword");
  const wp = new T.Vector3(), hp = new T.Vector3();
  h().drawn = 1; for (let i = 0; i < 30; i++) j.actors.animateHumanoid(h(), 1 / 60, { speed: 0, armed: true });
  h().root.updateMatrixWorld(true); h().blade.getWorldPosition(wp); rig().bones.HandR.getWorldPosition(hp);
  ok(h().weapon.visible && h().weapon.parent && wp.distanceTo(hp) < 1.4 && h().weapon.parent.parent === rig().sockets.handR, "入战剑握手骨");
  for (let i = 0; i < 60; i++) j.actors.animateHumanoid(h(), 1 / 60, { speed: 0, armed: false });
  ok(!h().weapon.visible && h().hilt.visible && h().sheath.parent === rig().sockets.pelvis, "脱战剑归腰鞘");
  wear("w_peach_staff");
  for (let i = 0; i < 10; i++) j.actors.animateHumanoid(h(), 1 / 60, { speed: 0, armed: false });
  h().root.updateMatrixWorld(true); h().weapon.getWorldPosition(wp);
  const stowed = h().weapon.parent === rig().backSock, back = wp.clone();
  for (let i = 0; i < 10; i++) j.actors.animateHumanoid(h(), 1 / 60, { speed: 0, armed: true });
  h().root.updateMatrixWorld(true); h().weapon.getWorldPosition(wp);
  ok(stowed && h().weapon.parent === rig().weaponHome && wp.distanceTo(back) > 0.2, "灵杖脱战背负 / 入战回手");
  // 齐套共鸣光效
  for (const p of j.ARMOR.ARMOR_SETS.set_qingming.pieces) wear(p);
  wear("w_qingming", true);
  for (let i = 0; i < 5; i++) j.actors.animateHumanoid(h(), 1 / 60, { speed: 0 });
  ok(h().setGlow && rig().aura && rig().aura.visible && rig().rim.b.value > 1.1, "齐套觉醒共鸣光环");
  // 妖兽骨架
  const f = G.spawnFoe(-1, ["wolf", 0, 6]);
  ok(f.a.rig && f.a.rig.ready && f.a.rig.beast && Object.keys(f.a.rig.bones).length === 16, "青狼 16 骨四足骨架");
  j.actors.animateWolf(f.a, 1 / 60, { speed: 0 }); const q0 = f.a.rig.bones.HipFL.quaternion.clone(), hip = [];
  for (let i = 0; i < 60; i++) { j.actors.animateWolf(f.a, 1 / 60, { speed: 1 }); hip.push(f.a.rig.bones.HipFL.quaternion.angleTo(q0)); }
  ok(Math.max(...hip) > 0.3, "妖兽对角小跑腿骨摆动 " + Math.max(...hip).toFixed(2));
  G.removeFoe(f);
  // 核心 NPC
  const npc = j.npcs.find((n) => n.a.rig && n.a.rig.ready);
  ok(!!npc && npc.a.rig.meshes.length >= 5, "核心 NPC 真 3D 骨骼");
  // 剪影代理共享母骨架
  const proxies = []; h().root.traverse((o) => { if (o.userData.isSilhouette && o.isSkinnedMesh) proxies.push(o); });
  ok(proxies.length > 0 && proxies.every((p) => p.skeleton === rig().skeleton), "剪影代理随骨骼变形");
  // GPU 资源零泄漏：反复换装重建 6 次
  const info = j.gfx.renderer.info.memory;
  const snap = () => { j.gfx.render(); return [info.geometries, info.textures]; };
  // 模板几何由 GLB 共享常驻：先各穿一次完成首次上传，再测循环重建是否增长
  wear("a_qingming_coat"); snap(); wear("a_cloth"); const a0 = snap();
  for (let i = 0; i < 6; i++) { wear(i % 2 ? "a_cloth" : "a_qingming_coat"); snap(); }
  wear("a_cloth"); const a1 = snap();
  ok(a1[0] <= a0[0] && a1[1] <= a0[1], "反复换装零 GPU 泄漏 " + a0 + "→" + a1);
}
