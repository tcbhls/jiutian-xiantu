// v2.0 真 3D 骨骼专项回归：GLB 零错加载、统一母骨架、跑动腿骨周期、六槽换装网格切换、武器收拔双态、妖兽/NPC 骨架、GPU 资源零泄漏
export async function rig3d({ j, P, G, EQ, start, wear, ok }) {
  const T = j.THREE;
  const tpl = await j.loadRigTemplate(); await j.loadRigTemplate("./models/rig-beast.glb");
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
  // v2.2：上下半身同时工作时，连续两周期逐帧对照 GLB 原始局部旋转，防止只剩一次过渡摆动。
  for (const [name, move, speed] of [["Run", 3.9, 1], ["Walk", 1.45, .3]]) {
    const action = rig().actions[name], clip = action.getClip(), frames = Math.round(clip.duration * 60);
    const tracks = clip.tracks.filter(t => /^(Thigh|Shin|Foot)[LR]\.quaternion$/.test(t.name));
    ok(tracks.length === 6 && frames > 10, name + " 双腿六关节动画轨道");
    const channels = tracks.map(t => ({ key:t.name.split(".")[0], source:t.createInterpolant(), samples:[] }));
    const st = { speed, cast:.5, armed:true };
    sample(st, 120, move); // 以素材原速稳定播放，保持上身施法动作，排除前一状态混合权重
    const target = new T.Quaternion();
    let error = 0;
    for (let i = 0; i < frames * 2; i++) {
      sample(st, 1, move);
      for (const { key, source, samples } of channels) {
        const q = rig().bones[key].quaternion.clone().normalize();
        error = Math.max(error, q.angleTo(target.fromArray(source.evaluate(action.time)).normalize()));
        samples.push(q);
      }
    }
    ok(error < .02, name + " 施法中双腿仍跟随原始动画，最大角差 " + error.toFixed(4));
    for (const { key, samples } of channels) {
      const cycle = samples.slice(0, frames);
      const span = Math.max(...cycle.map(a => Math.max(...cycle.map(b => a.angleTo(b)))));
      const drift = Math.max(...cycle.map((q,i) => q.angleTo(samples[i+frames])));
      const min = key.startsWith("Thigh") ? (name === "Run" ? 1 : .5) : key.startsWith("Shin") ? .4 : .1;
      ok(span > min && drift < .04, name + " 60fps " + key + " 两周期摆幅 " + span.toFixed(2));
    }
  }
  // 六槽换装网格实时切换
  for (const p of j.ARMOR.ARMOR_SETS.set_duanyue.pieces) wear(p);
  ok(["P_head_duanyue", "P_a_duanyue", "P_legs_duanyue", "P_feet_duanyue"].every((k) => rig().sel.parts.includes(k)), "断岳四件真 3D 部件上身");
  for (const id of ["h_cloth", "l_cloth", "f_cloth", "a_cloth"]) wear(id);
  const defaults = tpl.partMap.P_char_hero?.getObjectByProperty("isSkinnedMesh", true) ?
    ["P_char_hero"] : ["P_head_h_cloth", "P_legs_l_cloth", "P_feet_f_cloth"];
  ok(defaults.every((k) => rig().sel.parts.includes(k)) && !rig().sel.parts.includes("P_a_duanyue"), "卸下回落默认整模或部件");
  // 武器收拔双态：剑归鞘 / 长兵背负
  wear("w_old_sword");
  const wp = new T.Vector3(), hp = new T.Vector3();
  const r = rig();
  ok(r.weaponScale >= 1.18 && r.weaponScale <= 1.25, "Q 版武器按比例缩放");
  for (const side of ["L", "R"]) {
    const slot = r.sockets["hand" + side];
    const anchor = tpl.rest["WeaponSocket" + side] || tpl.rest["Hand" + side];
    ok(slot.parent === r.bones["Hand" + side] && Math.abs(slot.scale.x - r.weaponScale) < 1e-5 &&
      r.root.worldToLocal(slot.getWorldPosition(wp)).distanceTo(anchor.P) < .001, side + " 手绑定姿态锚点");
  }
  h().drawn = 1; for (let i = 0; i < 30; i++) j.actors.animateHumanoid(h(), 1 / 60, { speed: 0, armed: true });
  h().root.updateMatrixWorld(true); h().blade.getWorldPosition(wp); rig().bones.HandR.getWorldPosition(hp);
  ok(h().weapon.visible && h().weapon.parent && wp.distanceTo(hp) < 1.4 && h().weapon.parent.parent === rig().sockets.handR, "入战剑握手骨");
  for (let i = 0; i < 60; i++) j.actors.animateHumanoid(h(), 1 / 60, { speed: 0, armed: false });
  ok(!h().weapon.visible && h().hilt.visible && h().sheath.parent === rig().sockets.pelvis &&
    rig().sockets.pelvis.parent === rig().bones.WaistSocketL, "脱战剑归腰鞘");
  wear("w_peach_staff");
  for (let i = 0; i < 10; i++) j.actors.animateHumanoid(h(), 1 / 60, { speed: 0, armed: false });
  h().root.updateMatrixWorld(true); h().weapon.getWorldPosition(wp);
  const stowed = h().weapon.parent === rig().backSock && rig().backSock.parent === rig().bones.BackSocket &&
    Math.abs(rig().backSock.scale.x - rig().weaponScale) < 1e-5, back = wp.clone();
  for (let i = 0; i < 10; i++) j.actors.animateHumanoid(h(), 1 / 60, { speed: 0, armed: true });
  h().root.updateMatrixWorld(true); h().weapon.getWorldPosition(wp);
  ok(stowed && h().weapon.parent === rig().weaponHome && wp.distanceTo(back) > 0.2, "灵杖脱战背负 / 入战回手");
  wear("w_huangsha_blades", true);
  const twin = h().cityGear.twin;
  let gripError = 0;
  for (let i = 0; i < 32; i++) {
    sample({ speed:1, armed:true }, 1, 4);
    gripError = Math.max(gripError, twin.getWorldPosition(wp).distanceTo(h().handL.getWorldPosition(hp)));
  }
  ok(gripError < .001 && twin.getObjectByName("fensha_left") && h().foreL.getObjectByName("fensha_left"),
    "后挂双刀跑动中左手握点误差 " + gripError.toFixed(5));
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
  // 以合批前真正参与绘制的源图元计数，不能用增加绘制批次来凑齐部件数。
  ok(!!npc && npc.a.rig.sourceCount >= (npc.a.rig.sel.whole ? 1 : 5) &&
    npc.a.rig.meshes.some(m => m.visible && m.isSkinnedMesh), "核心 NPC 真 3D 骨骼");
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

// v2.1：在实际游戏的渲染器上编译两条材质路径，读颜色附件验证，不能只数节点或查源码。
export async function anime({ j, G, ok, start, wear }) {
  const T = j.THREE, renderer = j.gfx.renderer, gl = renderer.getContext();
  const tpl = await j.loadRigTemplate();
  await j.loadRigTemplate("./models/rig-beast.glb");
  await start({ flags: { fly: 1, ycs: 1 } });
  const outlines = rig => rig.meshes.flatMap(m => m.children.filter(c => c.userData.isAnimeOutline));
  function checkActor(a, name) {
    const r = a.rig;
    ok(r?.ready && !r.disposed && r.root.visible && r.root.parent === a.body &&
      r.skeleton.bones.length === 30 && r.meshes.some(m => m.visible) &&
      r.bodyMeshes.every(m => !m.visible) && !a.pixelSprite?.mesh.visible, name + " 母骨架替换旧身体");
    if (!r.isHero && tpl.partMap["P_char_" + a.kind]?.getObjectByProperty("isSkinnedMesh", true)) {
      ok(r.sel.whole && r.sel.parts.length === 1 && r.sel.parts[0] === r.sel.whole, name + " 专属 Flow 整模优先");
    }
    ok(r.meshes.every(m => m.isSkinnedMesh && m.skeleton === r.skeleton && m.material.userData.anime &&
      m.geometry.attributes.skinIndex && m.geometry.attributes.skinWeight), name + " GPU 蒙皮赛璐璐主体");
    const hulls = outlines(r);
    ok((a.look.ghost || hulls.length > 0) && hulls.every(o => o.isSkinnedMesh && o.visible &&
      o.geometry === o.parent.geometry && o.skeleton === r.skeleton && o.bindMatrix.equals(o.parent.bindMatrix) &&
      o.material.side === T.BackSide && !o.parent.material.transparent &&
      !["eye","white","mouth","blush"].includes(o.parent.material.userData.role) &&
      !o.userData.sil && !o.children.some(c => c.userData.isSilhouette)), name + " 外描边共用几何骨架、不描五官和透明片");
  }
  checkActor(j.hero, "主角");
  const town = j.npcs.map(n => n.id);
  ok(["wxz","sxc","swl","zdc","zzs","wts","wth","hss"].every(id => town.includes(id)), "青云镇原未接入角色齐全");
  // 包括初始隐藏、夜间限定与自定义首领，不按 RIG_KINDS 过滤，以免漏接时测试也漏掉。
  for (const n of j.npcs) checkActor(n.a, "青云镇 " + n.id);
  const enemies = Object.entries(j.FOES).filter(([, d]) => !d.quad && !d.marine);
  const before = j.rigStats().live;
  for (const [kind] of enemies) {
    const f = G.spawnFoe(-1, [kind, 0, 4]);
    try { checkActor(f.a, "敌人 " + kind); } finally { G.removeFoe(f); }
  }
  ok(j.rigStats().live === before, enemies.length + " 种人形敌人移除不残留骨架");

  // 从可换装衣袍借一个蒙皮图元，在内存模拟原画整模；不依赖云裳当前是否已经有专属 GLB。
  const robe = tpl.partMap.P_a_long_wide || Object.values(tpl.partMap).find(p => p.name.startsWith("P_a_"));
  const candidates = [];
  robe.traverse(o => { if (o.isSkinnedMesh && !o.material.transparent) candidates.push(o); });
  const src = candidates.find(o => o.material.name === "robe") || candidates.sort((a,b) => b.geometry.attributes.position.count - a.geometry.attributes.position.count)[0];
  const geo = src.geometry.clone(), mat = src.material.clone();
  const cv = document.createElement("canvas");
  cv.width = 2; cv.height = 1;
  const ctx = cv.getContext("2d");
  // sRGB 188 约为线性 128，既可检查暗部，也不会因亮部被 255 截断而假通过。
  ctx.fillStyle = "#bc0000"; ctx.fillRect(0,0,1,1);
  ctx.fillStyle = "#0000bc"; ctx.fillRect(1,0,1,1);
  const map = new T.CanvasTexture(cv);
  map.colorSpace = T.SRGBColorSpace; map.minFilter = map.magFilter = T.NearestFilter;
  mat.map = map; mat.color.setHex(0x454545); mat.name = "Flow_Atlas";
  mat.vertexColors = true;
  geo.setAttribute("color", new T.BufferAttribute(new Float32Array(geo.attributes.position.count * 3).fill(.3), 3));
  geo.setAttribute("uv", new T.BufferAttribute(new Float32Array(geo.attributes.position.count * 2).fill(.25), 2));
  const undo = [];
  function installSlot(name) {
    const saved = tpl.partMap[name], parent = saved?.parent || robe.parent;
    const slot = src.clone(false);
    slot.name = name; slot.geometry = geo; slot.material = mat;
    saved?.removeFromParent(); parent.add(slot); tpl.partMap[name] = slot;
    undo.push(() => {
      slot.removeFromParent();
      if (saved) { parent.add(saved); tpl.partMap[name] = saved; }
      else delete tpl.partMap[name];
    });
  }
  const onlySlot = (r, key) => r.sel.parts.length === 1 && r.sel.parts[0] === key &&
    r.meshes.length === 1 && r.meshes[0].geometry === geo && r.meshes[0].material.map === map;
  const scene = new T.Scene(), cam = new T.OrthographicCamera(-1.1, 1.1, 1.96, -.24, .1, 12);
  scene.background = new T.Color(0xdddddd);
  const sun = new T.DirectionalLight(0xfff6e6, 2);
  sun.position.set(1,3,4);
  scene.add(sun, new T.HemisphereLight(0xffffff, 0xbbccff, 1.2));
  cam.position.z = 5; cam.layers.enableAll();
  const wall = new T.Mesh(new T.PlaneGeometry(3, 3), new T.MeshBasicMaterial({ color: 0x252525 }));
  wall.position.set(0,.85,2);
  const rt = new T.WebGLRenderTarget(224, 224, { stencilBuffer: true }), prev = renderer.getRenderTarget();
  function draw() {
    const data = new Uint8Array(rt.width * rt.height * 4);
    renderer.setRenderTarget(rt);
    renderer.render(scene, cam);
    renderer.readRenderTargetPixels(rt, 0, 0, rt.width, rt.height, data);
    return data;
  }
  function count(test) {
    let n = 0;
    for (let i = 0; i < rt.width * rt.height * 4; i += 4) if (test(i)) n++;
    return n;
  }
  const equipped = { ...j.S.eq };
  const head = [tpl.rest.Head, tpl.rest.HairRoot, tpl.rest.Neck].filter(Boolean).map(b => [b.P, b.P.y]);
  let probe;
  try {
    for (const kind of ["hero", "hero_sect", "ycs"]) installSlot("P_char_" + kind);
    j.refreshHeroLook();
    ok(onlySlot(j.hero.rig, "P_char_hero"), "默认主角独占整模，不叠通用部件");
    const band = j.hero.rig.meshes[0].material.userData.hairBandY;
    wear("w_peach_staff"); wear("b_taiji_mirror");
    const accessories = () => j.hero.weapon?.parent && j.hero.relic?.kind === "mirror";
    ok(onlySlot(j.hero.rig, "P_char_hero") && accessories(), "法宝、武器不顶掉整模");
    for (const id of [...j.ARMOR.ARMOR_SETS.set_duanyue.pieces, "a_sect_robe", "a_zixiao_robe", "a_hunt_armor"]) {
      wear(id);
      const r = j.hero.rig, item = j.EQUIP[id];
      const expected = item.meshKey ? r.sel.parts.includes(item.meshKey) : r.sel.parts.some(k => k.startsWith("P_a_"));
      ok(expected && !r.sel.parts.some(k => k.startsWith("P_char_")) && !r.root.getObjectByName("P_char_hero") &&
        !r.meshes.some(m => m.geometry === geo) && accessories(), id + " 单槽换装不被整模覆盖");
      wear(equipped[item.slot]);
      ok(onlySlot(j.hero.rig, "P_char_hero"), id + " 卸装恢复整模");
    }
    j.API.setLook("hero_sect");
    ok(onlySlot(j.hero.rig, "P_char_hero_sect"), "门派默认装选择专属整模");
    for (const [p,y] of head) p.y = y - .18;
    probe = G.spawnFoe(-1, ["ycs_spar", 0, 4]);
    for (const [p,y] of head) p.y = y;
    const a = probe.a, rig = a.rig;
    ok(onlySlot(rig, "P_char_ycs"), "切磋敌人优先云裳整模并保留贴图");
    a.root.position.set(0,0,0); a.shadow.visible = false; scene.add(a.root);
    j.actors.animateHumanoid(a, 1/60, { speed: 0 });
    checkActor(a, "贴图对照");
    const cloth = rig.meshes.find(m => m.material.map === map);
    ok(cloth?.geometry.attributes.uv && cloth.visible, "衣袍保留 GLB 贴图和 UV");
    const red = draw(), uv = cloth.geometry.attributes.uv;
    const program = renderer.properties.get(cloth.material).currentProgram.program;
    const location = gl.getUniformLocation(program, "uHairBandY");
    ok(location !== null && Math.abs(gl.getUniform(program, location) - (band - .18)) < .001, "GPU 发带高度随头骨绑定位置变化");
    for (let i = 0; i < uv.count; i++) uv.setX(i, .75);
    uv.needsUpdate = true;
    const blue = draw();
    const sampled = i => red[i] > red[i+2]+24 && blue[i+2] > blue[i]+24;
    const dyed = count(sampled);
    ok(dyed > 40, "只移动 UV，红蓝取样变化 " + dyed + " 像素");
    const faithful = n => n >= 111 && n <= 138;
    ok(count(i => sampled(i) && faithful(red[i]) && faithful(blue[i+2]) && blue[i+1] < 5) >= dyed * .98,
      "原画贴图保真：双色明暗均落在 0.88~1.06 附近，不乘暗顶点色");
    const hulls = outlines(rig);
    for (const o of hulls) o.visible = false;
    const bare = draw();
    for (const o of hulls) o.visible = true;
    const ink = i => bare[i] === bare[0] && bare[i+1] === bare[1] && bare[i+2] === bare[2] &&
      Math.max(blue[i], blue[i+1], blue[i+2]) < 80;
    ok(count(ink) > 12, "背面膨胀在模型轮廓外实际落墨");
    a.hitFlash = .08; j.actors.animateHumanoid(a, 0, { speed: 0 });
    const flash = draw();
    ok(count(i => sampled(i) && Math.min(flash[i],flash[i+1],flash[i+2]) > 220) > dyed * .8 &&
      count(i => ink(i) && flash[i] < 80) > 10, "蒙皮衣袍白闪不漂白外描边");
    a.hitFlash = 0; j.actors.animateHumanoid(a, 0, { speed: 0 });
    const restored = draw();
    ok(count(i => sampled(i) && restored[i+2] > restored[i]+24) > dyed * .8, "白闪后恢复贴图色");
    const proxies = [];
    a.root.traverse(o => { if (o.userData.isSilhouette) proxies.push(o); });
    function silhouetteDiff() {
      for (const o of proxies) o.visible = false;
      const off = draw();
      for (const o of proxies) o.visible = true;
      const on = draw();
      return count(i => off[i] !== on[i] || off[i+1] !== on[i+1] || off[i+2] !== on[i+2]);
    }
    ok(proxies.some(o => o.isSkinnedMesh) && silhouetteDiff() === 0, "贴图角色与描边无遮挡时剪影零误染");
    scene.add(wall);
    ok(silhouetteDiff() > 40, "正对照：墙后仍透出剪影");
    ok(gl.getError() === gl.NO_ERROR, "贴图、白闪、描边和模板编译绘制无 WebGL 错误");
  } finally {
    for (const [p,y] of head) p.y = y;
    for (const restore of undo) restore();
    renderer.setRenderTarget(prev);
    if (probe) G.removeFoe(probe);
    Object.assign(j.S.eq, equipped);
    j.API.setLook("hero"); j.onEquipChange();
    wall.geometry.dispose(); wall.material.dispose(); rt.dispose();
    geo.dispose(); mat.dispose(); map.dispose();
  }

  // 借用已有小型二进制 GLB 验证建筑加载桥，不依赖美工待交的 props-town.glb。
  const fallback = new T.Group();
  j.W.group.add(fallback);
  const invalid = URL.createObjectURL(new Blob(["invalid glTF payload"]));
  try {
    const failed = await j.gfx.loadPropPack(invalid, fallback);
    ok(!failed && fallback.visible, "不可用建筑包静默保留旧外观");
  } finally { URL.revokeObjectURL(invalid); }
  const pack = await j.gfx.loadPropPack("./models/rig-beast.glb", fallback);
  const props = [];
  pack?.traverse(o => { if (o.isMesh && !o.userData.isAnimeOutline) props.push(o); });
  ok(pack?.parent === fallback.parent && !fallback.visible && props.length > 0 &&
    props.every(o => o.material.userData.anime && o.children.some(c => c.userData.isAnimeOutline)),
    "成功解析 GLB 后才替换，建筑材质与轻墨线就绪");
  j.gfx.render();
  let total = town.length;
  for (const id of ["sect","sea","penglai","tianji","tiangong","huangsha","moyuan"]) {
    await j.travel(id);
    ok(j.mapId === id && j.npcs.length > 0, id + " NPC 已加载");
    for (const n of j.npcs) checkActor(n.a, id + " " + n.id);
    total += j.npcs.length;
    j.tick(.016, true);
  }
  ok(j.rigStats().errors === 0, town.length + " 名青云镇 NPC、全五章 " + total + " 个 NPC 实例零遗留方块身体");
  // 地图只缓存两张；固定三图顺序强制淘汰，再比较相同终点的常驻量，排除首次上传的模板与纹理。
  async function cycle() {
    for (const id of ["sect","sea","town"]) {
      await j.travel(id); j.tick(.016, true);
    }
    const { geometries, textures } = renderer.info.memory;
    return [geometries, textures, j.rigStats().live];
  }
  const warm = await cycle();
  for (let i = 0; i < 2; i++) {
    const now = await cycle();
    ok(now.every((n,k) => n <= warm[k]), "切图几何、纹理、存活骨架不增长 " + warm + "→" + now);
  }
  ok(gl.getError() === gl.NO_ERROR, "全章切图与角色重建零 WebGL 错误");
}
