export async function silhouettes({ j, G, start, wear, ok }) {
  const s = await start(), { gfx, THREE: T } = j, r = gfx.renderer, gl = r.getContext();
  const rt = gfx.rtColor, depth = rt.depthTexture;
  ok(gl.getContextAttributes().stencil && rt.stencilBuffer && depth.format === T.DepthStencilFormat &&
    depth.type === T.UnsignedInt248Type, "画布与离屏 D24S8");
  r.setRenderTarget(rt);
  ok(gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE &&
    gl.getParameter(gl.STENCIL_BITS) === 8, "颜色缓冲完整且模板为八位");
  r.setRenderTarget(null);

  const side = Math.min(128, rt.width, rt.height), auto = r.shadowMap.autoUpdate;
  const before = new Uint8Array(side * side * 4), after = new Uint8Array(before.length);
  function pixels(data) {
    gfx.render();
    r.readRenderTargetPixels(rt, (rt.width - side) >> 1, (rt.height - side) >> 1, side, side, data);
  }
  function diff(proxies) {
    // 只切换剪影，固定动作、光源、镜头与人物。比较原始颜色附件，无需猜测后处理的色值。
    for (const p of proxies) p.visible = false;
    pixels(before);
    for (const p of proxies) p.visible = true;
    pixels(after);
    let count = 0;
    for (let i = 0; i < after.length; i += 4)
      if (before[i] !== after[i] || before[i+1] !== after[i+1] || before[i+2] !== after[i+2]) count++;
    return count;
  }
  function place(x, z) {
    const pos = j.hero.root.position;
    pos.set(x, G.groundH(x, z), z);
    gfx.target.copy(pos); gfx.target.y += .86; gfx.shake = 0; gfx.updateCamera(0);
  }
  const zoom = gfx.zoom;
  let poses = 0, falsePixels = 0, control = 0, wall = 0, tree = 0;
  try {
    gfx.setZoom(2.6);
    r.shadowMap.autoUpdate = false;
    wear("b_taiji_mirror");
    for (const robe of ["a_sect_robe", "a_zixiao_robe"]) {
      wear(robe);
      for (const w of ["w_wuya_box", "w_zhu_gourd", "w_zijin_gourd", "w_likun_saber"]) {
        wear(w, true);
        const h = j.hero, proxies = [], solids = [];
        h.root.traverse(o => {
          if (!o.isMesh) return;
          if (o.userData.isSilhouette) proxies.push(o);
          else for (const m of [].concat(o.material)) if (!m.transparent && m.depthWrite) solids.push(m);
        });
        ok(s.eq.w === w && s.eq.a === robe && !!h.relic && (robe !== "a_zixiao_robe" || h.cape) &&
          (w === "w_wuya_box" ? h.swordBoxObj : w === "w_likun_saber" ? h.sheath : h.gourd), "实装背饰 " + robe + w);
        ok(solids.length > 8 && solids.every(m => m.stencilWrite && m.stencilFunc === T.AlwaysStencilFunc &&
          m.stencilRef === 1 && m.stencilZPass === T.ReplaceStencilOp), "全部实体归属主角 " + w);
        ok(proxies.length > 0 && proxies.every(({material:m}) => m.stencilWrite && m.stencilRef === 1 &&
          m.stencilFunc === T.NotEqualStencilFunc && !m.stencilWriteMask && !m.depthWrite && m.depthFunc === T.GreaterDepth),
          "剪影仅测试外部遮挡 " + w);
        h.root.visible = true; h.t = h.clock = 0; h.drawn = 0;
        place(0, 4);
        const dir = gfx.cam.getWorldDirection(new T.Vector3()), back = Math.atan2(dir.x, dir.z);
        const angles = Array.from({length:8}, (_, i) => i * Math.PI / 4).concat(back);
        for (const speed of [0, 1]) for (const face of angles) {
          h.root.rotation.y = face;
          j.actors.animateHumanoid(h, .073, { speed, armed:false });
          const n = diff(proxies); falsePixels += n; poses++;
          ok(n === 0, "空地误染 " + n + " 像素 " + robe + " " + w + " 朝向 " + face + " 速度 " + speed);
        }
        // 关闭模板比较应当复现旧故障，排除未渲染、读到空图等假阳性。
        const mat = proxies[0].material;
        mat.stencilWrite = false; control += diff(proxies); mat.stencilWrite = true;
        place(10.3, -7.45); const housePixels = diff(proxies); wall += housePixels;
        place(12.15, 3.8); const treePixels = diff(proxies); tree += treePixels;
        ok(housePixels > 10 && treePixels > 10, "东侧民居墙后与阔叶树后剪影 " + housePixels + "/" + treePixels);
      }
    }
    const other = G.spawnFoe(-1, ["wolf", 0, 9]), shared = new T.MeshBasicMaterial();
    const g = new T.BoxGeometry(.25,.25,.25), a = new T.Mesh(g, shared), b = new T.Mesh(g, shared);
    const slot = new T.Group(); j.hero.chest.add(slot); slot.add(a); other.a.root.add(b);
    ok(!shared.stencilWrite && a.material !== b.material && a.material.stencilRef === 1 &&
      b.material.stencilRef === other.a.mat.stencilRef && b.material.stencilRef > 1, "动态挂点与敌我共享材质隔离");
    a.removeFromParent(); b.removeFromParent(); slot.removeFromParent();
    g.dispose(); shared.dispose(); a.material.dispose(); b.material.dispose(); G.removeFoe(other);
    ok(gl.getError() === gl.NO_ERROR, "渲染无 WebGL 错误");
    ok(control > 10, "禁用模板复现 " + control + " 像素");
    ok(poses === 144 && falsePixels === 0, poses + " 姿态误染 " + falsePixels + " 像素");
    ok(wall > 0 && tree > 0, "墙后/树后剪影 " + wall + "/" + tree + " 像素");
  } finally {
    r.shadowMap.autoUpdate = auto; gfx.setZoom(zoom);
  }
}

export async function combos({j, G, P, EQ, start, wear, go, ok}) {
  const s = await start();
  const saber = "heavy_open swift_up spin_cleave leap_execution";
  const staff = "staff_point_volley staff_sky_ritual";
  const ruyi = "ruyi_sweep ruyi_flurry ruyi_vault ruyi_spin360 ruyi_pillar_smash";
  const cases = [
    ["w_old_sword", "sword", "slash_r upward_l lunge_thrust spin_wave"],
    ["w_wood_saber", "saber", saber], ["w_chitong_saber", "saber", saber],
    ["w_peach_staff", "mage", staff], ["w_leizhu", "mage", staff],
    ["w_fuchen", "mage", "whisk_sweep whisk_circle_wind whisk_turn whisk_palm_wave"],
    ["w_zhu_gourd", "gourd", "finger_point finger_flick finger_taiji finger_volley_backstep"],
    ["w_wraps", "body", "jab_r hook_l shoulder_ram spin_kick sky_double_slam"],
    ["w_ruyi", "rod", "iron_heavy_sweep iron_overhead_crush", 1],
    ["w_ruyi", "rod", "rod_up rod_down rod_spin360 rod_extend_thrust", 2],
    ["w_ruyi", "rod", ruyi, 3], ["w_ruyi", "rod", ruyi, 4],
    ["w_likun_saber", "saber", "duanyue_drag_up duanyue_abyss_slam"],
    ["w_qingming", "sword", "qm_stab qm_cross qm_backstab_x qm_spin_ring qm_sheath_detonate"],
    ["w_bihai", "sword", "bh_wave_cut bh_willow_turn bh_glide_spin bh_tsunami_cleave"],
    ["w_wuya_box", "gourd", "wy_twin_swallow wy_six_stream wy_palm_wall wy_levitate_peacock"],
    ["w_longhun_staff", "mage", "lh_twin_serpent lh_stomp_prison lh_chain_hover lh_dragon_judgement"],
    ["w_zhenhai_gauntlet", "body", "zh_heavy_punch zh_elbow_crush zh_iron_wall_guard zh_quake_stomp zh_xuanwu_meteor"]
  ];
  let total = 0, single;
  for (const [id, style, expected, stage] of cases) {
    G.resetCombat(true); go(0, 4);
    if (stage) s.ruyi = stage;
    wear(id);
    const a = EQ.atkData(), n = a.length, tag = id + (stage || "");
    ok(EQ.curStyleId() === style && a.map(x => x.motion).join(" ") === expected, tag + " 招式顺序");
    ok(a.every(x => x.dur > 0 && x.hit > 0 && x.hit < x.dur * .78 &&
      Number.isFinite(x.mul + x.lunge + x.range) && x.mul > 0), tag + " 命中早于连招取消帧");
    if (id === "w_wood_saber") single = a;
    if (id === "w_chitong_saber") ok(a[0].dur > single[0].dur && a[3].mul > single[3].mul, "赤铜重刀蓄力与伤害");
    if (expected === saber) ok(a[3].dur > a[0].dur && a[0].dur > Math.max(a[1].dur, a[2].dur), "重快快极重 " + id);
    if (id === "w_likun_saber") ok(a[0].dur === .56 && a[1].dur === .78, "断岳双重击时长");
    let ctx;
    j.hero.driveMotion = (pose, attack) => {
      ctx = attack; pose.spinY = 2 * Math.PI; pose.shiftZ = -.21;
    };
    // 只启动首式，后续全部走输入缓冲，检查从末式回首式的同一帧。
    j.startAttack(0);
    for (let i = 0; i < n; ++i) {
      j.tick(.017, false);
      const frame = a[i];
      ok(ctx && ctx.i === i && ctx.n === n && ctx.weaponId === id && ctx.styleId === style &&
        ctx.motion === frame.motion && ctx.t === P.atkT / frame.dur && ctx.hitAt === frame.hit / frame.dur,
        tag + " 动画协议 " + i);
      ok(j.hero.bodyPivot.rotation.y === 2 * Math.PI && j.hero.bodyPivot.position.z === -.21 * j.hero.scale &&
        j.hero.body.parent === j.hero.bodyPivot && j.hero.root.rotation.y === P.face, "整身偏移独立于朝向 " + frame.motion);
      if (id === "w_zhenhai" && i === 4) ok(EQ.armored(), "玄武终式蓄力霸体");
      if (expected === saber && !i) ok(EQ.armored(), "破军首式不受击退 " + id);
      j.input.pressed.atk = true;
      for (let k = 0; k < 45 && P.atkI === i; ++k) j.tick(.025, false);
      const next = (i + 1) % n;
      ok(P.atkI === next && ctx.i === next && ctx.motion === a[next].motion && ctx.t === 0, tag + " 缓冲切段 " + next);
      total++;
    }
    G.resetCombat(true); j.tick(.017, false);
    ok(j.hero.bodyPivot.rotation.y === 0 && j.hero.bodyPivot.position.z === 0, tag + " 中断动作归零");
    delete j.hero.driveMotion;
  }
  s.ruyi = 2; wear("w_ruyi"); j.startAttack(3); P.atkQueued = true;
  s.ruyi = 3; j.onEquipChange();
  ok(P.atkI === -1 && !P.atkQueued && EQ.atkData().length === 5, "升阶清理旧段与缓冲");
  ok(total === cases.reduce((n, row) => n + row[2].split(" ").length, 0), cases.length + " 套连段、" + total + " 式循环");
}

export async function comboHits({j, G, P, EQ, fx, start, wear, go, ok}) {
  const s = await start();
  const target = G.spawnFoe(-1, ["wolf", 0, 5]), other = G.spawnFoe(-2, ["wolf", 0, 6]);
  const original = G.damageFoe, log = [];
  G.damageFoe = (victim, dmg, crit, ...args) => {
    log.push({ victim, dmg, crit });
    original(victim, dmg, crit, ...args);
  };
  function setup(id, stage) {
    G.resetCombat(true); go(0, 3);
    if (stage) s.ruyi = stage;
    wear(id, true); log.length = 0; // 基础倍率只测神兵本体（单持），不含套装增伤
    for (const f of [target, other]) Object.assign(f, { x:0, z:f === target ? 5 : 13,
      face:Math.PI, hp:1e6, mhp:1e6, stun:0, brk:0, wet:0, shock:0, rootT:0, eclipse:0 });
  }
  const hits = f => log.filter(row => row.victim === f);
  function advance(t) { for (let i=0; i<Math.round(t*60); ++i) fx.update(1/60, j.gfx.cam); }
  try {
    for (const id of ["w_wood_saber","w_chitong_saber"]) {
      setup(id); j.startAttack(0);
      ok(EQ.armored() && Math.abs(EQ.modifyHurt(100, 0, 5) - 70) < .01, id + " 霸体减伤");
      EQ.onAttackHit(0); ok(target.brk > 0, "第一刀破甲");
      other.z = 1; EQ.onAttackHit(2);
      ok(hits(other).length === 1, "旋身命中身后");
      EQ.onAttackHit(3); ok(target.brk >= 4.5 && hits(other).length === 1, "终式断岳前方重击");
    }
    for (const id of ["w_peach_staff", "w_leizhu"]) {
      setup(id); P.mp -= 30; const mp = P.mp;
      EQ.onAttackHit(0);
      const stars = fx.objs.filter(o => o.kind === "starbolt");
      ok(stars.length === 3 && stars.every(o => o.homing() === target) &&
        stars[0].delay === 0 && stars[1].delay < stars[2].delay, id + " 三连追踪点射");
      advance(.7);
      ok(hits(target).length === 3 && P.mp === mp + 6, "三弹逐一命中回灵");
      other.z = 6.5; j.startAttack(1);
      ok(!P.vx && !P.vz, "擎杖驻足");
      EQ.onAttackHit(1);
      ok(hits(target).length === 4 && hits(other).length === 1, "二式五行阵群伤");
    }
    setup("w_fuchen"); EQ.onAttackHit(1);
    ok(hits(target).length === 2 && target.kbz > 0 && target.kb === 5, "拂尘二段近身震退和符环");
    other.z = 10; EQ.onAttackHit(2); advance(.65);
    ok(hits(target).length === 4, "回身双弧");
    EQ.onAttackHit(3); ok(hits(other).length === 1, "太清灵波贯穿");
    setup("w_zijin_gourd");
    for (let i=0; i<3; ++i) { EQ.onAttackHit(i); advance(.8); }
    EQ.onAttackHit(3);
    ok(fx.objs.filter(o => o.gilded).length === 3, "四次命中剑意齐射");
    setup("w_jingang"); P.hp = P.maxHp / 2; EQ.onAttackHit(4);
    ok(P.hp > P.maxHp / 2 && target.stun > 0, "崩山回血震晕");

    for (let stage=1; stage<=4; ++stage) {
      setup("w_ruyi", stage);
      if (stage > 1) {
        other.z = 1; P.mp -= 20; const mp = P.mp;
        EQ.onAttackHit(stage === 2 ? 2 : 1); advance(.24);
        ok(hits(target).length === 3 && P.mp - mp === (stage === 2 ? 2.5 : 3.5), "旋风与舞花多击只回灵一次 " + stage);
        if (stage > 2) EQ.onAttackHit(3);
        ok(hits(other).length === (stage === 2 ? 3 : 1) && !target.brk, "全周扫击不抢终结破甲 " + stage);
      }
      if (stage === 2) { target.z = 7.4; other.z = 6; other.x = 2; }
      const n = hits(other).length;
      EQ.onAttackHit(EQ.atkData().length - 1);
      ok(target.brk > 0 && (stage !== 2 || hits(other).length === n), "棍法终结破甲与直捅范围 " + stage);
      ok(fx.objs.some(o => o.kind === "fireball") === (stage === 4), "仅四阶追加金罡 " + stage);
    }
    setup("w_ruyi",2); EQ.onAttackHit(2); wear("w_old_sword"); advance(.3);
    ok(hits(target).length === 1, "换装取消棍法后续打点");

    setup("w_likun_saber"); EQ.onAttackHit(1); advance(.6);
    ok(hits(target).length === 4, "断岳重劈与三道追踪地裂");
    setup("w_qingming"); EQ.onAttackHit(2);
    ok(P.z > target.z && hits(target).length === 2 && hits(target).every(h => h.crit) && target.eclipse, "背刺十字双暴击");
    other.eclipse = 1; EQ.onAttackHit(3);
    ok(other.eclipse && target.eclipse && !hits(other).length, "第四段保留远近冥蚀");
    j.startAttack(4); ok(P.vx*Math.sin(P.face) + P.vz*Math.cos(P.face) < 0, "归鞘后撤");
    EQ.onAttackHit(4);
    ok(!other.eclipse && !target.eclipse && hits(other).length === 1, "第五段远近冥蚀一并引爆");
    setup("w_longhun_staff"); other.z = 9.1;
    EQ.onAttackHit(1); ok(target.rootT > 0 && !other.rootT, "水牢禁锢范围");
    other.z = 8.3; target.wet = 0; EQ.onAttackHit(2);
    ok(target.shock > 0 && !target.wet, "三段雷链感电");
    target.shock = 0; EQ.onAttackHit(3);
    ok(target.shock > 0 && target.wet > 0 && other.wet > 0, "四段水雷轰顶刷新两种印记");
    setup("w_zhenhai_gauntlet"); other.z = 1; EQ.onAttackHit(3);
    ok(other.z > 1 && target.z < 5 && hits(other).length === 1, "四段水环聚拢前后敌人");

    // 固定伤害浮动，剔除暴击与防御修正。用旧版完整周期对比新连段实际命中的基础倍率/秒。
    // 同一木桩全吃多段与追击，拂尘在震退圈外测试；不把顿帧和提前输入算进标准周期。
    const random = Math.random;
    let worst = 0;
    try {
      Math.random = () => .5;
      for (const [id, baseline, stage] of [
        ["w_wood_saber",5.22/1.52], ["w_chitong_saber",5.22/1.52],
        ["w_peach_staff",4.2/1.28], ["w_leizhu",4.2/1.28], ["w_fuchen",4.2/1.28],
        ["w_ruyi",4.8/1.38,1], ["w_ruyi",5.31/1.22,2], ["w_ruyi",6.01/1.24,3], ["w_ruyi",7.36/1.20,4],
        ["w_likun_saber",7.35/1.55], ["w_qingming",7.22/1.41], ["w_longhun_staff",5.11/1.39]
      ]) {
        setup(id, stage);
        if (id === "w_fuchen") target.z = 7;
        const frames = EQ.atkData();
        for (let i = 0; i < frames.length; i++) { EQ.onAttackHit(i); advance(.8); }
        const damage = hits(target).reduce((v,h) => v + h.dmg / (h.crit ? 1.72 : 1), 0);
        const dps = damage / P.atk / frames.reduce((v,a) => v + a.dur, 0);
        const delta = Math.abs(dps / baseline - 1);
        ok(delta < .02, "基础倍率/秒 " + id + (stage || "") + " " + dps.toFixed(3) + "/" + baseline.toFixed(3));
        worst = Math.max(worst, delta);
      }
      ok(worst < .02, "12 组基础倍率/秒最大偏差 " + (100 * worst).toFixed(2) + "%");
    } finally { Math.random = random; }
  } finally {
    G.damageFoe = original; G.removeFoe(target); G.removeFoe(other); G.resetCombat(true);
  }
}
