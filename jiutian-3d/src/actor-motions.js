// 全兵种正手人体工学握持架势（待机 / 奔跑 / 御剑 / 闪身）与 56 式全身大动态差异化普攻骨骼武打引擎。
// 核心准则：
// 1. 彻底废除 162° 反手倒提（aimW 2.82）与 SPIRIT_POSES 偷懒复用映射；
// 2. 严格锁定手腕俯仰 wx 在人体正手生理区间 [-0.52, +0.82]，靠肩关节外旋 (rsy > 0) 与外展 (rsz > 0) 实现右后外侧平提疾奔，虎口 100% 朝向剑格/刀格 (+Z)；
// 3. 每种普通流派、如意棒四阶与六大传世神兵均拥有专属待机/奔跑架势与大动态全身连招（弓步、马步、360° spinY 旋身、双手握柄、凌空跃劈、撑杆飞跃、归鞘弹格）。

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ease = (t) => t * t * (3 - 2 * t);
const easeOut = (t) => 1 - (1 - t) * (1 - t);
const easeSnap = (t) => 1 - Math.pow(1 - clamp01(t), 3);

/** 按招式 hitAt 归一化进度切分「蓄力前摇 / 爆发打击 / 顿挫收势」三阶段参数 */
function splitPhase(a, hitAt = 0.36) {
  const h = clamp(hitAt || 0.36, 0.16, 0.74);
  const wEnd = h * 0.78;
  const sEnd = Math.min(0.86, h + 0.14);
  const wind = clamp01(a / Math.max(0.05, wEnd));
  const strike = a <= wEnd ? 0 : clamp01((a - wEnd) / Math.max(0.06, h - wEnd + 0.04));
  const hold = a >= h && a <= sEnd ? 1 : 0;
  const rec = a <= sEnd ? 0 : clamp01((a - sEnd) / Math.max(0.08, 1 - sEnd));
  return {
    wind: ease(wind),
    snap: easeSnap(strike),
    hold,
    rec: ease(rec),
    rk: 1 - ease(rec),
    bell: Math.sin(clamp01(a / Math.max(0.45, sEnd + 0.1)) * Math.PI)
  };
}

/** 双手协同握长柄辅助：让左臂跨胸自然贴合右手长刀柄/杖柄/棒尾，零穿胸腹 */
function bindTwoHands(p, blend = 1, lift = 0) {
  const tx = clamp(p.rsx * 0.92 - 0.12 + lift, -2.68, 0.25);
  p.lsx = lerp(p.lsx, tx, blend);
  p.lsy = lerp(p.lsy, -0.34, blend);
  p.lsz = lerp(p.lsz, clamp(0.56 + (p.rsz - 0.3) * 0.45, 0.22, 0.88), blend);
  p.lex = lerp(p.lex, clamp(p.rex * 0.55 - 0.46, -1.45, -0.18), blend);
  p.lez = lerp(p.lez, 0.28, blend);
}

/* ============================================================================
 * 一、全兵种定制化待机架势（脱战仙姿 vs 入战临敌架势，100% 正手握持）
 * ============================================================================ */
export function applyWeaponIdlePose(p, A, T, armed) {
  const L = A.look;
  if (!L.atkStyle && !L.special && L.weapon !== "whisk") return false;
  const breath = Math.sin(T * 2.2);

  // 1. 奇兵 · 无涯三十六剑匣：双掌胸前结天罡剑印，背后机关匣微启，双肩金剑吞吐寒芒
  if (L.swordBox || L.special === "wuya") {
    p.lhx = -0.12; p.lk = 0.18; p.rhx = 0.10; p.rk = 0.14; p.by = -0.015;
    p.lsx = -0.64 + breath * 0.03; p.lsz = 0.16; p.lex = -1.32; p.lez = 0.78;
    p.rsx = -0.64 + breath * 0.03; p.rsz = -0.16; p.rex = -1.32; p.rez = -0.78;
    p.hx = -0.04; p.lean = -0.02;
    return true;
  }

  // 2. 养剑葫芦：右手潇洒负于后腰，左手竖剑指于胸前（逍遥剑仙风范）
  if (L.gourd || L.atkStyle === "gourd") {
    p.tw = -0.16; p.lhx = -0.08; p.lk = 0.12; p.rhx = 0.08; p.rk = 0.10;
    p.rsx = 0.62; p.rsz = 0.04; p.rex = -0.08; p.rez = -1.02;
    p.lsx = -0.74 + breath * 0.03; p.lsz = 0.14; p.lex = -1.34; p.lez = 0.58;
    p.hz = Math.sin(T * 0.7) * 0.025;
    return true;
  }

  // 3. 奇兵 · 镇海玄武拳铠：沉重低马步，双臂玄武兽首重铠交叉合盾护于胸前
  if (L.special === "zhenhai" || L.atkStyle === "sb_zhenhai") {
    p.by = -0.085; p.lean = 0.07;
    p.lhx = -0.34; p.lhz = -0.20; p.lk = 0.54;
    p.rhx = -0.34; p.rhz = 0.20; p.rk = 0.54;
    p.lsx = -0.88 + breath * 0.025; p.lsz = 0.26; p.lex = -1.48; p.lez = 0.58;
    p.rsx = -0.82 + breath * 0.025; p.rsz = -0.26; p.rex = -1.52; p.rez = -0.58;
    return true;
  }

  // 4. 普通体修拳套/缠手带：敏捷八极/咏春抱拳桩（前手探问，后拳蓄肋）
  if (L.atkStyle === "fist") {
    p.by = -0.04; p.tw = -0.24;
    p.lhx = -0.24; p.lk = 0.34; p.rhx = 0.18; p.rk = 0.24;
    p.lsx = -0.94 + breath * 0.03; p.lsz = -0.12; p.lex = -1.02; p.lez = 0.22;
    p.rsx = -0.32; p.rsz = 0.26; p.rex = -1.52; p.rez = -0.38;
    return true;
  }

  // 5. 奇兵 · 沧溟龙魂杖：双手胸前结驭龙法印，真龙神杖悬浮于身前右斜侧呼吸浮动！
  if (L.special === "longhun" || L.atkStyle === "sb_longhun") {
    p.lhx = -0.10; p.lk = 0.15; p.rhx = 0.08; p.rk = 0.12;
    p.lsx = -0.68 + breath * 0.03; p.lsz = 0.18; p.lex = -1.28; p.lez = 0.72;
    p.rsx = -0.62 - breath * 0.03; p.rsz = -0.12; p.rex = -1.22; p.rez = -0.66;
    p.wx = 0.12; p.wy = 0.18; p.wz = 0;
    A._wFloat = {
      x: 0.34,
      y: 0.12 + Math.sin(T * 2.5) * 0.055,
      z: 0.16,
      rx: -1.36 + Math.sin(T * 1.8) * 0.05,
      ry: 0.16,
      rz: Math.sin(T * 1.5) * 0.06
    };
    return true;
  }

  // 6. 普通灵杖（桃木灵杖 / 紫霄雷灵杖）：右手正握黄金分割中上段微离地斜立（杖底悬地约 +5cm 零穿地），杖首晶核朝前上方发光
  if (L.weapon === "mage_staff") {
    p.tw = -0.12; p.lhx = -0.08; p.lk = 0.12; p.rhx = 0.06; p.rk = 0.10;
    p.lsx = -0.58; p.lsz = 0.16; p.lex = -1.34; p.lez = 0.66;
    p.rsx = -0.64 + breath * 0.02; p.rsy = 0.24; p.rsz = 0.34; p.rex = -1.04;
    p.wx = 0.28; p.wy = 0.12; p.wz = 0;
    return true;
  }

  // 7. 太清拂尘：脱战为道家经典「右手执玉柄、雪白尘尾自然横搭左小臂弯」仙姿；入战扬尘蓄势
  if (L.weapon === "whisk") {
    if (!armed) {
      p.tw = -0.08;
      p.lsx = -0.56; p.lsz = 0.22; p.lex = -1.32; p.lez = 0.76;
      p.rsx = -0.52 + breath * 0.02; p.rsy = -0.62; p.rsz = 0.16; p.rex = -0.88;
      p.wx = 0.52; p.wy = -0.32; p.wz = 0.28;
    } else {
      p.tw = -0.20; p.lhx = -0.14; p.lk = 0.20; p.rhx = 0.12; p.rk = 0.16;
      p.lsx = -0.76; p.lsz = -0.18; p.lex = -1.18; p.lez = 0.48;
      p.rsx = -0.62 + breath * 0.03; p.rsy = 0.35; p.rsz = 0.38; p.rex = -0.74;
      p.wx = 0.24; p.wy = 0.18; p.wz = 0.22;
    }
    return true;
  }

  // 11. 英魂 · 守门破阵枪（首把玩家长枪！）：沉稳弓马步，右手握后把于右胯侧、左手前伸正握中前杆，龙牙枪尖斜指前上方
  if (L.special === "shoumen" || L.atkStyle === "sb_shoumen") {
    p.by = -0.055; p.tw = -0.32; p.lean = 0.04;
    p.lhx = -0.28; p.lhz = -0.10; p.lk = 0.38;
    p.rhx = 0.22; p.rhz = 0.10; p.rk = 0.28;
    p.rsx = -0.34 + breath * 0.02; p.rsy = 0.16; p.rsz = 0.34; p.rex = -0.66;
    p.wx = 0.34; p.wy = -0.22; p.wz = 0.06;
    p.lsx = -0.92 + breath * 0.02; p.lsy = -0.24; p.lsz = 0.34; p.lex = -0.68; p.lez = 0.32;
    return true;
  }

  // 12. 凶兵 · 血影焚沙双刃（首把玩家双弯刀！）：低伏猎豹桩，左右双手双弯刀在胸前呈凶悍十字交叉蓄杀姿
  if (L.special === "fensha" || L.atkStyle === "sb_fensha") {
    p.by = -0.08; p.lean = 0.14; p.tw = 0.08;
    p.lhx = -0.34; p.lhz = -0.14; p.lk = 0.50;
    p.rhx = 0.26; p.rhz = 0.14; p.rk = 0.40;
    p.rsx = -0.78 + breath * 0.025; p.rsy = -0.46; p.rsz = 0.24; p.rex = -0.82; p.rez = -0.24;
    p.wx = 0.36; p.wy = -0.22; p.wz = 0.42;
    p.lsx = -0.84 + breath * 0.025; p.lsy = 0.46; p.lsz = -0.24; p.lex = -0.78; p.lez = 0.24;
    return true;
  }

  // 以下为可收鞘/藏耳兵刃：仅在已拔出（armed 或无鞘）时应用入战专属持械架势
  if (A.sheathable && !armed) return false;

  // 8. 神兵 · 青冥幽影剑（唯一允许特色刺客潜行架势）：压低身形、左手探前鬼爪/副剑、右手横剑蓄杀
  if (L.special === "qingming" || L.atkStyle === "sb_qingming") {
    p.by = -0.095; p.lean = 0.24; p.tw = 0.32;
    p.lhx = -0.40; p.lk = 0.58; p.rhx = 0.34; p.rk = 0.42;
    p.lsx = -1.10 + breath * 0.03; p.lsz = -0.24; p.lex = -0.56; p.lez = 0.22;
    p.rsx = 0.18; p.rsy = 1.72; p.rsz = 0.46; p.rex = -0.56;
    p.wx = 0.38; p.wy = -0.18; p.wz = 0.65;
    return true;
  }

  // 9. 凶兵 · 黑鳞断岳刀（及双手重巨刀）：沉腰阔步，双手握长柄将巨刀厚背重重扛在右肩外侧！
  if (L.special === "duanyue" || L.weapon === "greatsaber") {
    p.by = -0.075; p.lean = -0.03; p.tw = -0.18;
    p.lhx = -0.26; p.lhz = -0.14; p.lk = 0.40;
    p.rhx = 0.20; p.rhz = 0.14; p.rk = 0.32;
    p.rsx = -0.82 + breath * 0.02; p.rsy = 0.18; p.rsz = 0.36; p.rex = -1.46;
    p.wx = 0.22; p.wy = 0.32; p.wz = 0.12;
    p.lsx = -0.88; p.lsy = -0.28; p.lsz = 0.52; p.lex = -1.12; p.lez = 0.82;
    return true;
  }

  // 9.5 魔兵 · 绯烟血莲刃：魔道圣女妖异轻灵正手架势（微侧腰肢，右手正手斜擎血玉莲刃于右前外侧，左手胸颊侧拈血莲花印）
  if (L.special === "xuelian" || L.atkStyle === "sb_xuelian") {
    p.by = -0.025 + Math.sin(T * 2.4) * 0.014;
    p.tw = -0.34; p.brz = 0.035;
    p.lhx = -0.20; p.lk = 0.26; p.rhx = 0.16; p.rk = 0.18;
    p.rsx = -0.46 + breath * 0.025; p.rsy = 0.44; p.rsz = 0.34; p.rex = -0.52;
    p.wx = 0.48; p.wy = 0.16; p.wz = -0.18;
    p.lsx = -1.04 + breath * 0.03; p.lsz = 0.16; p.lex = -1.32; p.lez = 0.68;
    return true;
  }

  // 10. 单手阔刀（砍山刀 / 赤铜战刀）：沉膝微侧身，右手正手提刀护于右胁前外侧，左手张掌护胸
  if (L.weapon === "saber") {
    p.by = -0.05; p.tw = -0.28;
    p.lhx = -0.24; p.lk = 0.34; p.rhx = 0.18; p.rk = 0.24;
    p.rsx = -0.56 + breath * 0.02; p.rsy = 0.32; p.rsz = 0.38; p.rex = -0.74;
    p.wx = 0.38; p.wy = 0.16; p.wz = -0.15;
    p.lsx = -0.74; p.lsz = -0.18; p.lex = -0.96; p.lez = 0.42;
    return true;
  }

  // 11. 如意金箍棒（1阶沉猛铁杵 / 2阶盘龙武棍 / 3-4阶大圣灵动棍架）
  if (L.weapon === "ruyi") {
    const stg = L.rodStage || 1;
    if (stg === 1) {
      p.by = -0.055; p.tw = -0.18; p.lhx = -0.22; p.lk = 0.32; p.rhx = 0.18; p.rk = 0.26;
      p.rsx = -0.46; p.rsy = 0.16; p.rsz = 0.42; p.rex = -0.84;
      p.wx = -0.12; p.wy = 0.12; p.wz = 0.08;
      bindTwoHands(p, 0.72);
    } else if (stg === 2) {
      p.by = -0.035; p.tw = -0.24; p.lhx = -0.18; p.lk = 0.26; p.rhx = 0.14; p.rk = 0.20;
      p.rsx = -0.48 + breath * 0.02; p.rsy = 0.24; p.rsz = 0.46; p.rex = -0.74;
      p.wx = 0.06; p.wy = 0.14; p.wz = 0.12;
      p.lsx = -0.66; p.lsz = -0.20; p.lex = -1.04; p.lez = 0.38;
    } else if (stg >= 6) {
      // 六阶鸿蒙真身架势：气息渊渟岳峙，右手九环紫金神珍斜擎肩侧吞吐星霞，左手胸前立太古定海法印
      p.by = -0.02 + Math.sin(T * 2.4) * 0.016;
      p.tw = -0.30; p.lhx = -0.22; p.lk = 0.28; p.rhx = 0.16; p.rk = 0.20;
      p.rsx = -0.68 + breath * 0.03; p.rsy = 0.28; p.rsz = 0.50; p.rex = -0.74;
      p.wx = 0.10; p.wy = 0.16; p.wz = 0.20;
      p.lsx = -0.88 + breath * 0.025; p.lsz = 0.14; p.lex = -1.32; p.lez = 0.62;
    } else if (stg >= 5) {
      // 五阶混元大圣架势：傲立微蹲，右手金箍棒斜擎肩外侧流火吞吐，左手胸前单掌立佛道混元印
      p.by = -0.045; p.tw = -0.28; p.lhx = -0.24; p.lk = 0.32; p.rhx = 0.18; p.rk = 0.22;
      p.rsx = -0.62 + breath * 0.03; p.rsy = 0.26; p.rsz = 0.48; p.rex = -0.78;
      p.wx = 0.12; p.wy = 0.16; p.wz = 0.18;
      p.lsx = -0.82 + breath * 0.025; p.lsz = 0.12; p.lex = -1.28; p.lez = 0.58;
    } else {
      // 三/四阶大圣架势：灵动微蹲，右手外展斜擎金箍棒，左手齐眉探爪
      p.by = -0.04; p.tw = -0.26; p.lhx = -0.22; p.lk = 0.30; p.rhx = 0.16; p.rk = 0.22;
      p.rsx = -0.54 + breath * 0.03; p.rsy = 0.28; p.rsz = 0.48; p.rex = -0.72;
      p.wx = 0.08; p.wy = 0.14; p.wz = 0.16;
      p.lsx = -0.96 + breath * 0.03; p.lsz = -0.16; p.lex = -1.16; p.lez = 0.44;
    }
    return true;
  }

  // 仙兵 · 破军庚金剑：杀伐剑帅架势（右手正手横提白金重剑于胸肩侧前，左手剑指按于虎首剑格蓄势）
  if (L.special === "pojun" || L.atkStyle === "sb_pojun") {
    p.by = -0.045; p.tw = -0.26;
    p.lhx = -0.22; p.lk = 0.30; p.rhx = 0.18; p.rk = 0.22;
    p.rsx = -0.68 + breath * 0.02; p.rsy = -0.18; p.rsz = 0.34; p.rex = -0.76;
    p.wx = 0.42; p.wy = -0.24; p.wz = -0.28;
    p.lsx = -0.86 + breath * 0.02; p.lsy = -0.22; p.lsz = 0.34; p.lex = -1.04; p.lez = 0.42;
    return true;
  }

  // 12. 普通长剑 & 【仙兵 · 碧海潮生剑】：右手正手斜前下提剑（剑尖斜指右前下方安全高度），左手胸前掐剑诀
  if (L.weapon === "sword") {
    const bihai = L.special === "bihai";
    p.by = bihai ? Math.sin(T * 2.4) * 0.015 : -0.02;
    p.tw = -0.22; p.lhx = -0.16; p.lk = 0.22; p.rhx = 0.14; p.rk = 0.16;
    p.rsx = -0.24 + breath * 0.02; p.rsy = 0.42; p.rsz = 0.28; p.rex = -0.22;
    p.wx = 0.72; p.wy = 0.14; p.wz = -0.10;
    p.lsx = -0.82 + breath * 0.025; p.lsz = 0.18; p.lex = -1.28; p.lez = 0.62;
    return true;
  }

  return false;
}

/* ============================================================================
 * 二、全兵种 100% 正手握持奔跑 / 御剑 / 闪身姿态（根除 2.82 rad 反手倒提！）
 * ============================================================================ */
export function applyWeaponMovePose(q, A, sp, sw, holding) {
  const L = A.look;
  // 无手持实体长兵的专属流派奔跑手势
  if (L.gourd || L.atkStyle === "gourd") {
    q.rsx = 0.64; q.rsz = 0.05; q.rex = -0.08; q.rez = -1.02; // 右手稳负后腰
    q.lsx = -0.58 - sw * 0.22; q.lsz = 0.10; q.lex = -1.18; q.lez = 0.48;
    return;
  }
  if (L.swordBox || L.special === "wuya") {
    q.lsx = -0.56 - sw * 0.2; q.lsz = 0.12; q.lex = -1.24; q.lez = 0.68;
    q.rsx = -0.56 + sw * 0.2; q.rsz = -0.12; q.rex = -1.24; q.rez = -0.68;
    return;
  }
  if (L.special === "zhenhai") {
    q.lsx = -0.78 - sw * 0.35; q.lsz = 0.14; q.lex = -1.36; q.lez = 0.42;
    q.rsx = -0.78 + sw * 0.35; q.rsz = -0.14; q.rex = -1.36; q.rez = -0.42;
    return;
  }
  if (L.special === "shoumen" || L.atkStyle === "sb_shoumen") {
    // 守门破阵枪：双手正手斜提长枪破风冲锋（右手握后把、左手前托枪杆，枪尖斜朝前上方，枪尾离地绝不插地！）
    q.rsx = -0.32 + sw * 0.08; q.rsy = 0.16; q.rsz = 0.36; q.rex = -0.76;
    q.wx = 0.38; q.wy = -0.20; q.wz = 0.06;
    q.lsx = -0.84 + sw * 0.06; q.lsy = -0.26; q.lsz = 0.40; q.lex = -0.72; q.lez = 0.32;
    return;
  }
  if (L.special === "fensha" || L.atkStyle === "sb_fensha") {
    // 血影焚沙双刃：双刃掠风疾奔（左右双臂向两侧外后方舒展平提双弯刀，100% 正手如大漠苍鹰掠沙！）
    q.rsx = 0.28 + sw * 0.12; q.rsy = 1.78; q.rsz = 0.46; q.rex = -0.36;
    q.wx = 0.38; q.wy = 0.12; q.wz = -0.18;
    q.lsx = 0.28 - sw * 0.12; q.lsy = -1.78; q.lsz = -0.46; q.lex = -0.36; q.lez = 0.18;
    return;
  }
  if (!holding) return;

  if (L.special === "duanyue" || L.weapon === "greatsaber") {
    // 双手重巨刀：沉肩双手握长柄，将巨刀正手斜拖于身体右外后侧狂奔（千钧重量感！）
    q.rsx = 0.24 + sw * 0.06; q.rsy = 1.84; q.rsz = 0.38; q.rex = -0.24;
    q.wx = 0.42; q.wy = 0.12; q.wz = -0.22;
    q.lsx = -0.44; q.lsy = -0.42; q.lsz = 0.72; q.lex = -0.62; q.lez = 0.36;
  } else if (L.special === "xuelian" || L.atkStyle === "sb_xuelian") {
    // 魔兵·绯烟血莲刃：翩若惊鸿掠影疾奔（右手正手向身体右后外侧舒展平曳血玉弯刃，左广袖胸前拂风，100% 正手绝不反握！）
    q.rsx = 0.22 + sw * 0.10; q.rsy = 1.82; q.rsz = 0.44; q.rex = -0.36;
    q.wx = 0.36; q.wy = 0.14; q.wz = -0.14;
    q.lsx = -0.82 - sw * 0.28; q.lsz = 0.14; q.lex = -1.16; q.lez = 0.52;
  } else if (L.weapon === "saber") {
    // 单手阔刀：右手正手提刀于右胯外前侧前倾疾冲
    q.rsx = -0.08 + sw * 0.12; q.rsy = 1.18; q.rsz = 0.36; q.rex = -0.48;
    q.wx = 0.52; q.wy = 0.12; q.wz = -0.18;
    q.lsx = -0.45 - sw * 0.55; q.lsz = -0.18; q.lex = -0.82;
  } else if (L.special === "qingming") {
    // 青冥幽影剑：压低身形刺客潜行疾奔
    q.rsx = 0.32 + sw * 0.10; q.rsy = 2.05; q.rsz = 0.48; q.rex = -0.42;
    q.wx = 0.34; q.wy = 0.05; q.wz = 0.55;
    q.lsx = -0.92 - sw * 0.25; q.lsz = -0.22; q.lex = -0.62;
  } else if (L.weapon === "sword") {
    // 普通长剑 & 碧海潮生剑：肩部外旋 (rsy=1.92) + 正手自然垂腕 (wx=0.36)，剑身斜向右外后方平提，100% 正手握持！
    q.rsx = 0.28 + sw * 0.10; q.rsy = 1.92; q.rsz = 0.42; q.rex = -0.34;
    q.wx = 0.36; q.wy = 0.12; q.wz = -0.12;
    q.lsx = -0.62 - sw * 0.35; q.lsz = 0.12; q.lex = -1.14; q.lez = 0.46;
  } else if (L.weapon === "mage_staff" || L.special === "longhun") {
    // 灵杖 & 沧溟龙魂杖：右手正执黄金分割中上段斜横身侧前方，杖首朝前上方，杖底离地安全悬浮
    q.rsx = -0.42 + sw * 0.08; q.rsy = 0.55; q.rsz = 0.36; q.rex = -0.88;
    q.wx = 0.24; q.wy = 0.12; q.wz = 0;
    q.lsx = -0.52 - sw * 0.4; q.lsz = 0.12; q.lex = -1.15; q.lez = 0.45;
  } else if (L.weapon === "ruyi") {
    // 如意金箍棒：正手斜横右腰外侧疾奔
    q.rsx = -0.28 + sw * 0.10; q.rsy = 0.42; q.rsz = 0.42; q.rex = -0.86;
    q.wx = -0.08; q.wy = 0.12; q.wz = 0.10;
  } else if (L.weapon === "spear" || L.weapon === "trident" || L.weapon === "staff" || L.weapon === "fish_rod") {
    q.rsx = -0.28; q.rsy = 0.24; q.rsz = 0.38; q.rex = -0.92;
    q.wx = -0.12; q.wy = 0.10;
  } else if (L.weapon === "broom" || L.weapon === "hoe") {
    q.rsx = -0.38; q.rsz = 0.30; q.rex = -0.88; q.wx = 0.11; q.wy = 0.22;
  } else if (L.weapon === "whisk" || L.weapon === "jade_ruyi" || L.weapon === "hammer" || L.weapon === "small_hammer" || L.weapon === "diviner") {
    q.rsx = -0.38 + sw * 0.1; q.rsy = 0.32; q.rsz = 0.32; q.rex = -0.88;
    q.wx = 0.42; q.wy = 0.18;
  } else if (L.weapon === "bow") {
    q.rsx = sw * 0.35; q.rsz = 0.28; q.rex = -0.40; q.wx = 0.22; q.wy = 0.15;
  } else {
    q.rsx = 0.24 + sw * 0.10; q.rsy = 1.85; q.rsz = 0.40; q.rex = -0.34;
    q.wx = 0.36; q.wy = 0.14;
  }
}

/** 御剑飞行持械姿态：正手平掠身侧外后方，绝不反手倒提亦绝不向下插穿脚下飞剑 */
export function applyWeaponFlyPose(p, L, sp, pole) {
  if (L.special === "fensha") {
    p.rsx = 0.28 + sp * 0.16; p.rsy = 1.82; p.rsz = 0.48; p.rex = -0.30; p.wx = 0.34; p.wy = 0.12;
    p.lsx = 0.28 + sp * 0.16; p.lsy = -1.82; p.lsz = -0.48; p.lex = -0.30;
    return;
  }
  if (!L.weapon) return;
  if (pole) {
    p.rsx = -0.32 + sp * 0.15; p.rsy = 0.48; p.rsz = 0.46; p.rex = -0.68;
    p.wx = 0.28; p.wy = 0.12; p.wz = 0;
  } else {
    p.rsx = 0.24 + sp * 0.18; p.rsy = 1.88; p.rsz = 0.46; p.rex = -0.28;
    p.wx = 0.32; p.wy = 0.14; p.wz = -0.10;
  }
}

/** 6 大可进阶【身法】专属全身骨骼闪避身姿 + 全兵种正手外展持械保护（零反手、零穿地） */
export function applyWeaponDashPose(p, L, k, pole, dashStyle = "ma_wind", rawProgress = 0.5) {
  const u = clamp01(rawProgress);
  if (dashStyle === "ma_bull") {
    // 4. 《金刚踏罡冲》：重装霸体铁山猛撞身姿！（沉马步低重心、拧腰顶右肩屈肘狂冲，绝非轻飘闪避！）
    p.by = lerp(p.by, -0.055, k);
    p.lean = lerp(p.lean, 0.12, k);
    p.cx = lerp(p.cx || 0, 0.32, k);
    p.tw = lerp(p.tw, 0.92, k);
    p.brz = lerp(p.brz, -0.18, k);
    p.rhx = lerp(p.rhx, -0.76, k); p.rk = lerp(p.rk, 0.68, k);
    p.lhx = lerp(p.lhx, 0.58, k); p.lk = lerp(p.lk, 0.26, k);
    p.lsx = lerp(p.lsx, -0.78, k); p.lsz = lerp(p.lsz, -0.32, k); p.lex = lerp(p.lex, -1.48, k);
    if (!L.weapon) {
      p.rsx = lerp(p.rsx, -1.12, k); p.rsz = lerp(p.rsz, -0.20, k); p.rex = lerp(p.rex, -1.86, k);
    } else if (pole) {
      p.rsx = lerp(p.rsx, -0.44, k); p.rsy = lerp(p.rsy, 0.42, k); p.rsz = lerp(p.rsz, 0.48, k); p.rex = lerp(p.rex, -0.92, k);
      p.wx = lerp(p.wx, 0.26, k); p.wy = lerp(p.wy, 0.14, k);
    } else {
      p.rsx = lerp(p.rsx, 0.28, k); p.rsy = lerp(p.rsy, 1.88, k); p.rsz = lerp(p.rsz, 0.46, k); p.rex = lerp(p.rex, -0.52, k);
      p.wx = lerp(p.wx, 0.34, k); p.wy = lerp(p.wy, 0.12, k);
    }
    p.mouth = Math.max(p.mouth, 0.72 * k);
    return;
  }

  if (dashStyle === "ma_cloud") {
    // 2. 《踏雪流云步》：翩若惊鸿侧身 360° 轻灵旋掠，左手竖剑指拈雪，凌波微浮！
    p.spinY = ease(u) * Math.PI * 2;
    p.by = lerp(p.by, 0.14, k);
    p.lean = lerp(p.lean, 0.10, k);
    p.brz = lerp(p.brz, -0.14, k);
    p.lhx = lerp(p.lhx, -0.42, k); p.lk = lerp(p.lk, 0.64, k);
    p.rhx = lerp(p.rhx, 0.28, k); p.rk = lerp(p.rk, 0.36, k);
    p.lsx = lerp(p.lsx, -1.28, k); p.lsz = lerp(p.lsz, 0.18, k); p.lex = lerp(p.lex, -1.16, k); p.lez = lerp(p.lez, 0.56, k);
  } else if (dashStyle === "ma_maze") {
    // 3. 《萤火迷踪步》：优雅旋腰侧滑步，左手拈天机卦诀于额前洒出流萤！
    p.by = lerp(p.by, 0.11, k);
    p.lean = lerp(p.lean, -0.06, k);
    p.tw = lerp(p.tw, -0.72, k);
    p.brz = lerp(p.brz, 0.16, k);
    p.lhx = lerp(p.lhx, -0.48, k); p.lk = lerp(p.lk, 0.56, k);
    p.rhx = lerp(p.rhx, 0.36, k); p.rk = lerp(p.rk, 0.32, k);
    p.lsx = lerp(p.lsx, -1.58, k); p.lsz = lerp(p.lsz, -0.24, k); p.lex = lerp(p.lex, -0.96, k); p.lez = lerp(p.lez, 0.48, k);
  } else if (dashStyle === "ma_thunder") {
    // 6. 《九霄雷光遁》：化作奔雷腾空电射，双膝微收凌空破阵，左手剑指前引紫电！
    p.by = lerp(p.by, 0.18, k);
    p.lean = lerp(p.lean, 0.14, k);
    p.cx = lerp(p.cx || 0, 0.28, k);
    p.lhx = lerp(p.lhx, -0.58, k); p.lk = lerp(p.lk, 0.86, k);
    p.rhx = lerp(p.rhx, 0.46, k); p.rk = lerp(p.rk, 0.48, k);
    p.lsx = lerp(p.lsx, -1.54, k); p.lsz = lerp(p.lsz, -0.10, k); p.lex = lerp(p.lex, -0.08, k);
  } else if (dashStyle === "ma_shadow") {
    // 5. 《血影瞬步》：刺客暗影鬼步折跃，压低上身，左手鬼爪横护胸前
    p.by = lerp(p.by, -0.04, k);
    p.lean = lerp(p.lean, 0.14, k);
    p.cx = lerp(p.cx || 0, 0.26, k);
    p.tw = lerp(p.tw, 0.48, k);
    p.lhx = lerp(p.lhx, 0.64, k); p.rhx = lerp(p.rhx, -0.82, k); p.lk = lerp(p.lk, 0.82, k); p.rk = lerp(p.rk, 0.32, k);
    p.lsx = lerp(p.lsx, -1.06, k); p.lsz = lerp(p.lsz, 0.26, k); p.lex = lerp(p.lex, -0.92, k);
  } else {
    // 1. 《御风步》（默认轻身）：清风绕足踏风疾掠（轻盈离地 +8cm 免擦地，双臂如青鹏双翼向后舒展）
    p.by = lerp(p.by, 0.08, k);
    p.lean = lerp(p.lean, 0.14, k);
    p.cx = lerp(p.cx || 0, 0.30, k);
    p.lsx = lerp(p.lsx, 1.05, k); p.lsz = lerp(p.lsz, -0.34, k); p.lex = lerp(p.lex, -0.20, k);
    p.lhx = lerp(p.lhx, 0.68, k); p.rhx = lerp(p.rhx, -0.86, k); p.lk = lerp(p.lk, 0.88, k); p.rk = lerp(p.rk, 0.30, k);
  }

  // 右手与双刀兵刃在一切身法下均 100% 保持正手握持外展破风，绝不反手倒提或插地！
  if (L.special === "fensha") {
    p.rsx = lerp(p.rsx, 0.38, k); p.rsy = lerp(p.rsy, 1.88, k); p.rsz = lerp(p.rsz, 0.48, k); p.rex = lerp(p.rex, -0.30, k);
    p.wx = lerp(p.wx, 0.34, k); p.wy = lerp(p.wy, 0.12, k);
    if (dashStyle === "ma_wind" || dashStyle === "ma_shadow") {
      p.lsx = lerp(p.lsx, 0.38, k); p.lsy = lerp(p.lsy, -1.88, k); p.lsz = lerp(p.lsz, -0.48, k); p.lex = lerp(p.lex, -0.30, k);
    }
    return;
  }
  if (!L.weapon) {
    p.rsx = lerp(p.rsx, 0.85, k); p.rsz = lerp(p.rsz, 0.42, k); p.rex = lerp(p.rex, -0.25, k);
    return;
  }
  if (pole) {
    p.rsx = lerp(p.rsx, -0.28, k); p.rsy = lerp(p.rsy, 0.56, k); p.rsz = lerp(p.rsz, 0.54, k); p.rex = lerp(p.rex, -0.62, k);
    p.wx = lerp(p.wx, 0.24, k); p.wy = lerp(p.wy, 0.14, k);
  } else {
    p.rsx = lerp(p.rsx, 0.42, k); p.rsy = lerp(p.rsy, 1.98, k); p.rsz = lerp(p.rsz, 0.48, k); p.rex = lerp(p.rex, -0.28, k);
    p.wx = lerp(p.wx, 0.34, k); p.wy = lerp(p.wy, 0.12, k);
  }
}

/* ============================================================================
 * 三、56 式独立全身大动态武打普攻关键帧（彻底废除 SPIRIT_POSES，每段剪影截然不同）
 * ============================================================================ */
export function driveWeaponAttack(p, attack, A) {
  const L = A.look;
  const a = clamp01(attack.t);
  const ph = splitPhase(a, attack.hitAt);
  const { wind, snap, rk, bell } = ph;
  const m = attack.motion || "";
  const out = { wScaleX: 1, wScaleZ: 1, wPosZ: 0 };
  // 攻击瞬间解除悬浮灵杖待机偏移，交由手掌紧握发招
  A._wFloat = null;

  // 魔兵·绯烟血莲刃专属四式「血蝶旋舞」全身武打关键帧（轻灵诡魅，独立于旧剑法与碧海剑舞，100% 正手握持）
  if (L.special === "xuelian" || L.atkStyle === "sb_xuelian") {
    const idx = attack.i || 0;
    const s = snap;
    if (idx === 0) {
      // 第 1 式【绯蝶掠影】：交叉垫步拧腰，右手正手由右后向左前下方划出凄美新月血弧，左广袖向后舒展如蝶翼
      p.shiftZ = 0.28 * s * rk; p.by = (-0.06 * wind - 0.04 * s) * rk;
      p.rhx = lerp(0.22, -0.62, s) * rk; p.rk = 0.50;
      p.lhx = lerp(-0.20, 0.50, s) * rk; p.lk = 0.20;
      p.tw = lerp(-0.82 * wind, 0.96, s) * rk; p.lean = 0.22 * s * rk; p.brz = 0.14 * s * rk;
      p.rsx = (s > 0 ? lerp(-1.86, -0.58, s) : lerp(-0.46, -1.86, wind)) * rk;
      p.rsy = lerp(0.52, -0.48, s) * rk; p.rsz = lerp(0.76, -0.24, s) * rk; p.rex = -0.18;
      p.wx = lerp(0.28, 0.54, s); p.wy = 0.16; p.wz = lerp(-0.26, 0.88, s);
      p.lsx = lerp(-0.92, 0.88, s) * rk; p.lsz = -0.66; p.lex = -0.22;
    } else if (idx === 1) {
      // 第 2 式【红莲倒卷】：柔腰微仰侧旋步，血玉弯刃贴膝自左下方反手腕正握挑掠向天，带起漫天莲瓣
      p.shiftZ = 0.22 * s * rk; p.by = (-0.09 * wind + 0.16 * s) * rk;
      p.spinY = lerp(0.32 * wind, -0.46, s) * rk;
      p.lhx = lerp(0.18, -0.56, s) * rk; p.lk = 0.44; p.rhx = lerp(-0.18, 0.44, s) * rk; p.rk = 0.22;
      p.tw = lerp(0.86 * wind, -0.94, s) * rk; p.lean = lerp(0.18 * wind, -0.22, s) * rk; p.brz = -0.15 * s * rk;
      p.rsx = (s > 0 ? lerp(-0.26, -2.18, s) : lerp(-0.5, -0.26, wind)) * rk;
      p.rsy = lerp(-0.48 * wind, 0.46, s) * rk; p.rsz = lerp(-0.18 * wind, 0.68, s) * rk; p.rex = -0.16;
      p.wx = 0.36; p.wy = 0.18; p.wz = -0.94 * rk;
      p.lsx = lerp(-0.45, -1.76, s) * rk; p.lsz = 0.28; p.lex = -0.84; p.lez = 0.52;
    } else if (idx === 2) {
      // 第 3 式【翩若血蝶】：轻盈离地凌波 360° 飞旋一周，双袖大展如盛放红莲，弯刃拉出满月血环！
      const spinK = ease(clamp01((a - 0.03) / 0.88));
      p.spinY = spinK * Math.PI * 2;
      p.by = Math.sin(clamp01(a / 0.84) * Math.PI) * 0.28;
      p.lhx = -0.44 * bell; p.lk = 0.64 * bell; p.rhx = 0.30 * bell; p.rk = 0.42 * bell;
      p.lean = 0.16 * bell; p.brz = 0.18 * bell; p.tw = 0.36 * bell;
      p.rsx = -1.46 * bell - 0.20; p.rsy = 0.28 * bell; p.rsz = 0.90 * bell + 0.16; p.rex = -0.10;
      p.wx = 0.42; p.wy = 0.16; p.wz = 1.46 * bell;
      p.lsx = -1.54 * bell; p.lsz = -0.86 * bell; p.lex = -0.16;
    } else {
      // 第 4 式【血莲终绽】：腾空旋跃 360° 后高举绯烟血莲刃斜劈坠落，左手拈诀引爆全场莲瓣！
      const jump = Math.sin(clamp01(a / 0.68) * Math.PI);
      const spinK = ease(clamp01(a / 0.62));
      p.spinY = -spinK * Math.PI * 2;
      p.by = jump * 0.54; p.shiftZ = 0.34 * s * rk;
      p.lhx = -0.62 * jump; p.lk = 0.88 * jump; p.rhx = 0.36 * jump; p.rk = 0.52 * jump;
      p.lean = (s > 0 ? lerp(-0.28, 0.42, s) : -0.28 * wind) * rk;
      p.tw = (s > 0 ? lerp(-0.54, 0.78, s) : -0.54 * wind) * rk;
      p.rsx = (s > 0 ? lerp(-2.54, -0.48, s) : lerp(-0.5, -2.54, wind)) * rk;
      p.rsz = lerp(0.42, -0.12, s) * rk; p.rex = -0.16;
      p.wx = lerp(0.22, 0.58, s); p.wy = 0.14; p.wz = 0.32;
      p.lsx = lerp(-1.82, -0.96, s) * rk; p.lsz = 0.22; p.lex = -1.12; p.lez = 0.64;
    }
    return out;
  }

  switch (m) {
    /* -------------------- 1. 剑修四段（斜斩跨步 → 反身挑剑 → 一字大弓步直刺 → 360° 旋身剑气） -------------------- */
    case "slash_r": {
      const s = snap;
      p.shiftZ = 0.20 * s * rk; p.by = (-0.04 * wind - 0.06 * s) * rk;
      p.rhx = lerp(0.18, -0.58, s) * rk; p.rk = lerp(0.18, 0.52, s);
      p.lhx = lerp(-0.18, 0.48, s) * rk; p.lk = 0.18;
      p.tw = lerp(-0.68 * wind, 0.82, s) * rk; p.lean = lerp(-0.08 * wind, 0.24, s) * rk; p.brz = 0.10 * s * rk;
      p.rsx = lerp(lerp(-0.3, -2.18, wind), -0.42, s) * rk;
      p.rsy = lerp(0.38, -0.45, s) * rk; p.rsz = lerp(0.58, -0.14, s) * rk; p.rex = -0.18;
      p.wx = lerp(0.22, 0.56, s); p.wy = 0.16; p.wz = lerp(-0.25, 0.45, s);
      p.lsx = lerp(-0.85, 0.68, s) * rk; p.lsz = -0.54; p.lex = -0.32;
      break;
    }
    case "upward_l": {
      const s = snap;
      p.shiftZ = 0.16 * s * rk; p.by = (-0.08 * wind + 0.09 * s) * rk;
      p.spinY = lerp(-0.34 * wind, 0.26, s) * rk;
      p.lhx = lerp(0.15, -0.54, s) * rk; p.lk = 0.46; p.rhx = lerp(-0.15, 0.42, s) * rk; p.rk = 0.20;
      p.tw = lerp(0.74 * wind, -0.86, s) * rk; p.lean = lerp(0.16 * wind, -0.14, s) * rk; p.brz = -0.11 * s * rk;
      p.rsx = lerp(lerp(-0.3, -0.38, wind), -2.06, s) * rk;
      p.rsy = lerp(-0.55 * wind, 0.42, s) * rk; p.rsz = lerp(-0.18 * wind, 0.62, s) * rk; p.rex = -0.16;
      p.wx = 0.34; p.wy = 0.20; p.wz = -0.82 * rk;
      p.lsx = lerp(-0.35, -1.52, s) * rk; p.lsz = -0.48; p.lex = -0.38;
      break;
    }
    case "lunge_thrust": {
      // 第 3 段标志性剪影：大弓步全身压低前冲，右臂笔直前刺 + 左臂向后平展成流线「一」字！
      const s = snap;
      p.shiftZ = (-0.12 * wind + 0.38 * s) * rk;
      p.by = (-0.06 * wind - 0.15 * s) * rk;
      p.rhx = lerp(0.24 * wind, -0.84, s) * rk; p.rk = lerp(0.22, 0.78, s);
      p.lhx = lerp(-0.24 * wind, 0.76, s) * rk; p.lk = 0.08;
      p.tw = lerp(-0.56 * wind, 0.58, s) * rk;
      p.lean = lerp(-0.10 * wind, 0.42, s) * rk;
      p.rsx = lerp(-0.75, -1.24, s) * rk; p.rsy = 0; p.rsz = lerp(0.32, 0.04, s) * rk; p.rex = lerp(-1.18, -0.02, s);
      // 正手伸腕补偿，使剑尖沿水平 +Z 笔直刺出，wx≈+0.82 严守正手极限
      p.wx = lerp(0.25, 0.80, s) * rk; p.wy = 0; p.wz = 0;
      out.wPosZ = 0.24 * s * rk;
      p.lsx = lerp(-0.78, 1.24, s) * rk; p.lsz = lerp(0.15, -0.58, s) * rk; p.lex = lerp(-1.05, -0.04, s);
      break;
    }
    case "spin_wave": {
      // 第 4 段标志性剪影：整个人 360° 原地腾步疾旋一周甩出半月剑气！
      const spinK = ease(clamp01((a - 0.06) / 0.84));
      p.spinY = -spinK * Math.PI * 2;
      p.by = Math.sin(clamp01(a / 0.78) * Math.PI) * 0.26;
      p.lhx = -0.34 * bell; p.lk = 0.54 * bell; p.rhx = 0.28 * bell; p.rk = 0.38 * bell;
      p.lean = 0.14 * bell; p.brz = -0.14 * bell; p.tw = 0.32 * bell;
      p.rsx = lerp(-0.4, -1.48, bell); p.rsy = 0.25 * bell; p.rsz = lerp(0.32, 0.84, bell); p.rex = -0.10;
      p.wx = 0.42; p.wy = 0.14; p.wz = 1.38 * bell;
      p.lsx = -1.52 * bell; p.lsz = -0.78 * bell; p.lex = -0.18;
      break;
    }

    /* -------------------- 2. 刀修四段（双手高举过顶蓄力沉劈 → 贴身拧腰反撩 → 360° 旋身狂扫 → 腾空劈山斩） -------------------- */
    case "heavy_open": {
      // 第 1 段起手即是双手高举过顶大重击剪影！
      const s = snap;
      p.shiftZ = (-0.08 * wind + 0.26 * s) * rk;
      p.by = (0.06 * wind - 0.13 * s) * rk;
      p.rhx = lerp(0.22 * wind, -0.64, s) * rk; p.rk = lerp(0.20, 0.58, s);
      p.lhx = lerp(-0.22 * wind, 0.52, s) * rk; p.lk = 0.20;
      p.lean = lerp(-0.28 * wind, 0.42, s) * rk;
      p.tw = lerp(-0.42 * wind, 0.56, s) * rk;
      p.rsx = (s > 0 ? lerp(-2.56, -0.46, s) : lerp(-0.56, -2.56, wind)) * rk;
      p.rsz = lerp(0.22, 0.14, s); p.rex = -0.22;
      p.wx = lerp(0.18, 0.58, s); p.wy = 0.14; p.wz = 0.12;
      bindTwoHands(p, rk);
      p.mouth = 0.65 * s * rk;
      break;
    }
    case "swift_up": {
      const s = snap;
      p.shiftZ = 0.22 * s * rk; p.by = (-0.07 * wind + 0.07 * s) * rk;
      p.lhx = lerp(0.16, -0.52, s) * rk; p.lk = 0.42; p.rhx = lerp(-0.16, 0.40, s) * rk;
      p.tw = lerp(0.84 * wind, -0.96, s) * rk; p.lean = lerp(0.22 * wind, -0.14, s) * rk;
      p.rsx = lerp(-0.24, -2.14, s) * rk; p.rsy = lerp(0.56, -0.24, s) * rk; p.rsz = lerp(0.66, 0.18, s) * rk; p.rex = -0.20;
      p.wx = 0.34; p.wy = 0.18; p.wz = -0.92 * rk;
      p.lsx = -0.82 * rk; p.lsz = -0.42; p.lex = -0.76;
      break;
    }
    case "spin_cleave": {
      // 第 3 段：360° 贴身旋风平转狂扫！
      const spinK = ease(clamp01(a / 0.88));
      p.spinY = spinK * Math.PI * 2;
      p.by = -0.09 * bell; p.lean = 0.20 * bell;
      p.lhx = -0.38 * bell; p.lhz = -0.18 * bell; p.lk = 0.48 * bell;
      p.rhx = 0.32 * bell; p.rhz = 0.18 * bell; p.rk = 0.40 * bell;
      p.rsx = -1.42 * bell - 0.2; p.rsy = 0.32 * bell; p.rsz = 0.78 * bell + 0.2; p.rex = -0.14;
      p.wx = 0.44; p.wy = 0.16; p.wz = 1.44 * bell;
      p.lsx = -1.25 * bell; p.lsz = -0.68 * bell; p.lex = -0.45;
      break;
    }
    case "leap_execution": {
      // 第 4 段：腾空高跃双手劈山断岳斩！
      const jump = Math.sin(clamp01(a / 0.66) * Math.PI);
      const s = snap;
      p.by = jump * 0.52 - (a > 0.62 ? (1 - rk) * 0.08 : 0);
      p.shiftZ = 0.30 * s * rk;
      p.lhx = lerp(-0.68 * jump, -0.58, s) * rk; p.lk = lerp(0.92 * jump, 0.56, s);
      p.rhx = lerp(-0.42 * jump, 0.48, s) * rk; p.rk = lerp(0.76 * jump, 0.24, s);
      p.lean = (s > 0 ? lerp(-0.32, 0.48, s) : -0.32 * wind) * rk;
      p.rsx = (s > 0 ? lerp(-2.64, -0.54, s) : lerp(-0.5, -2.64, wind)) * rk;
      p.rsz = 0.18; p.rex = -0.18;
      p.wx = lerp(0.16, 0.62, s); p.wy = 0.14; p.wz = 0.06;
      bindTwoHands(p, rk);
      p.mouth = 0.88 * bell;
      break;
    }

    /* -------------------- 3. 纯法修：灵杖两段（连点射星 → 双手高擎过顶仰首引天阵） -------------------- */
    case "staff_point_volley": {
      const pulse3 = Math.sin(a * Math.PI * 3) * 0.16;
      const s = snap;
      p.shiftZ = 0.12 * s * rk;
      p.lhx = -0.36 * s * rk; p.lk = 0.34; p.rhx = 0.28 * s * rk; p.rk = 0.20;
      p.tw = 0.46 * s * rk; p.lean = 0.14 * s * rk;
      p.rsx = (-1.42 + pulse3) * rk; p.rsy = 0.12; p.rsz = 0.24; p.rex = -0.14;
      p.wx = 0.56; p.wy = 0.06; p.wz = 0;
      out.wPosZ = (0.14 - pulse3 * 0.35) * s * rk;
      p.lsx = -1.24 * s * rk; p.lsz = -0.22; p.lex = -0.48;
      break;
    }
    case "staff_sky_ritual": {
      // 双手高擎法杖过头顶，微悬离地、仰首引天象五行大阵！
      const k = Math.sin(clamp01(a / 0.82) * Math.PI * 0.85) * rk;
      p.by = 0.24 * k;
      p.lean = -0.22 * k; p.hx = -0.36 * k;
      p.lhx = -0.26 * k; p.lk = 0.48 * k; p.rhx = -0.12 * k; p.rk = 0.32 * k;
      p.rsx = lerp(-0.54, -2.52, k); p.rsz = 0.26; p.rex = -0.20;
      p.lsx = lerp(-0.58, -2.48, k); p.lsz = -0.26; p.lex = -0.22;
      p.wx = 0.24; p.wy = 0.08; p.wz = 1.38 * k; // 横擎于头顶正上方接引天雷五行
      p.mouth = 0.55 * k;
      break;
    }

    /* -------------------- 4. 太清拂尘四段（太极柔挥 → 圈云震风 → 360° 旋身洒尘 → 转身拂袖推掌） -------------------- */
    case "whisk_sweep": {
      const s = snap;
      p.lhx = -0.32 * s * rk; p.lk = 0.28; p.rhx = 0.26 * s * rk;
      p.tw = lerp(0.56 * wind, -0.68, s) * rk; p.brz = 0.08 * s * rk;
      p.rsx = lerp(-0.68, -1.42, s) * rk; p.rsy = lerp(0.45, -0.35, s) * rk; p.rsz = lerp(0.68, -0.22, s) * rk; p.rex = -0.22;
      p.wx = 0.38; p.wy = 0.16; p.wz = 1.15 * rk;
      p.lsx = -0.82 * rk; p.lsz = -0.38; p.lex = -0.96;
      break;
    }
    case "whisk_circle_wind": {
      const cir = a * Math.PI * 2;
      p.by = -0.06 * bell;
      p.lhx = -0.28 * bell; p.lhz = -0.16 * bell; p.lk = 0.36 * bell;
      p.rhx = -0.28 * bell; p.rhz = 0.16 * bell; p.rk = 0.36 * bell;
      p.tw = Math.sin(cir) * 0.46 * rk;
      p.rsx = (-1.45 - Math.sin(cir) * 0.62) * rk; p.rsz = (0.28 + Math.cos(cir) * 0.56) * rk; p.rex = -0.24;
      p.wx = 0.32; p.wy = Math.cos(cir) * 0.28; p.wz = Math.sin(cir) * 1.1;
      p.lsx = (-1.15 + Math.sin(cir) * 0.35) * rk; p.lsz = -0.36; p.lex = -0.58;
      break;
    }
    case "whisk_turn": {
      const spinK = ease(clamp01(a / 0.88));
      p.spinY = -spinK * Math.PI * 2;
      p.by = 0.14 * bell;
      p.rsx = -1.52 * bell - 0.3; p.rsy = 0.35 * bell; p.rsz = 0.76 * bell + 0.2; p.rex = -0.16;
      p.wx = 0.36; p.wy = 0.18; p.wz = 1.32 * bell;
      p.lsx = -1.38 * bell; p.lsz = -0.72 * bell; p.lex = -0.24;
      break;
    }
    case "whisk_palm_wave": {
      // 转身将拂尘潇洒扬至右后上方，左掌猛然向前推出太清灵波！
      const s = snap;
      p.shiftZ = -0.16 * s * rk; p.by = 0.08 * bell;
      p.lhx = -0.46 * s * rk; p.lk = 0.42; p.rhx = 0.38 * s * rk; p.rk = 0.20;
      p.tw = lerp(0.52 * wind, -0.78, s) * rk; p.lean = 0.22 * s * rk;
      p.rsx = lerp(-0.7, -1.96, s) * rk; p.rsy = 0.72 * s * rk; p.rsz = 0.74 * s * rk; p.rex = -0.26;
      p.wx = 0.32; p.wy = 0.22; p.wz = 0.65;
      p.lsx = lerp(-0.55, -1.58, s) * rk; p.lsz = lerp(0.22, -0.06, s) * rk; p.lex = lerp(-1.25, -0.04, s);
      break;
    }

    /* -------------------- 5. 养剑葫芦四段（右手潇洒负背：点剑指 → 挑剑指 → 360° 太极旋身画圆 → 凌空退步齐射） -------------------- */
    case "finger_point": {
      const s = snap;
      p.rsx = 0.64; p.rsz = 0.05; p.rex = -0.06; p.rez = -1.02;
      p.lhx = -0.40 * s * rk; p.lk = 0.36; p.rhx = 0.32 * s * rk;
      p.tw = lerp(0.28 * wind, -0.58, s) * rk; p.lean = 0.14 * s * rk;
      p.lsx = lerp(-0.68, -1.58, s) * rk; p.lsz = lerp(0.28, -0.18, s) * rk; p.lex = lerp(-1.2, -0.05, s);
      break;
    }
    case "finger_flick": {
      const s = snap;
      p.rsx = 0.64; p.rsz = 0.05; p.rex = -0.06; p.rez = -1.02;
      p.rhx = -0.34 * s * rk; p.rk = 0.30; p.lhx = 0.26 * s * rk;
      p.tw = lerp(-0.34 * wind, 0.46, s) * rk; p.lean = -0.12 * s * rk; p.hx = -0.16 * s * rk;
      p.lsx = lerp(-0.32, -2.28, s) * rk; p.lsz = lerp(-0.28, 0.26, s) * rk; p.lex = lerp(-0.75, -0.08, s);
      break;
    }
    case "finger_taiji": {
      const spinK = ease(clamp01(a / 0.88));
      const cir = a * Math.PI * 2;
      p.spinY = spinK * Math.PI * 2;
      p.by = 0.12 * bell;
      p.rsx = 0.64; p.rsz = 0.05; p.rex = -0.06; p.rez = -1.02;
      p.lsx = (-1.42 - Math.sin(cir) * 0.56) * rk; p.lsz = (0.06 + Math.cos(cir) * 0.54) * rk; p.lex = -0.14;
      break;
    }
    case "finger_volley_backstep": {
      const s = snap;
      p.by = Math.sin(clamp01(a / 0.76) * Math.PI) * 0.30;
      p.shiftZ = -0.22 * s * rk; p.lean = -0.18 * s * rk; p.hx = -0.12 * s * rk;
      p.lhx = -0.38 * bell; p.lk = 0.62 * bell; p.rhx = -0.16 * bell; p.rk = 0.42 * bell;
      p.lsx = lerp(-2.16, -1.52, s) * rk; p.lsz = -0.10; p.lex = -0.06;
      p.rsx = lerp(-1.85, -1.35, s) * rk; p.rsz = 0.28; p.rex = -0.35; // 终式双手共引万剑齐射
      break;
    }

    /* -------------------- 6. 体修五段（寸拳跨步 → 拧胯摆拳 → 八极铁山靠 → 360° 旋风鞭腿 → 跃空双拳崩山） -------------------- */
    case "jab_r": {
      const s = snap;
      p.shiftZ = 0.22 * s * rk; p.by = -0.05 * s * rk;
      p.rhx = -0.54 * s * rk; p.rk = 0.48; p.lhx = 0.44 * s * rk; p.lk = 0.18;
      p.tw = lerp(-0.35 * wind, 0.76, s) * rk; p.lean = 0.28 * s * rk;
      p.rsx = lerp(-0.35, -1.62, s) * rk; p.rex = lerp(-1.45, -0.04, s);
      p.lsx = -0.62; p.lsz = -0.24; p.lex = -1.36;
      break;
    }
    case "hook_l": {
      const s = snap;
      p.shiftZ = 0.20 * s * rk; p.by = -0.05 * s * rk;
      p.lhx = -0.54 * s * rk; p.lk = 0.48; p.rhx = 0.42 * s * rk; p.rk = 0.18;
      p.tw = lerp(0.42 * wind, -0.88, s) * rk; p.lean = 0.26 * s * rk;
      p.lsx = lerp(-0.5, -1.58, s) * rk; p.lsz = lerp(-0.48, 0.36, s) * rk; p.lex = lerp(-1.32, -0.22, s);
      p.rsx = -0.48; p.rsz = 0.24; p.rex = -1.42;
      break;
    }
    case "shoulder_ram": {
      // 八极铁山靠：沉马步猛冲，整副右肩与折叠重肘合身猛撞！
      const s = snap;
      p.shiftZ = (-0.10 * wind + 0.36 * s) * rk;
      p.by = (-0.06 * wind - 0.15 * s) * rk;
      p.rhx = -0.72 * s * rk; p.rhz = 0.18 * s * rk; p.rk = 0.66;
      p.lhx = 0.58 * s * rk; p.lhz = -0.16 * s * rk; p.lk = 0.22;
      p.tw = lerp(-0.62 * wind, 1.16, s) * rk;
      p.lean = lerp(-0.12 * wind, 0.46, s) * rk; p.brz = -0.24 * s * rk;
      p.rsx = lerp(-0.32, -1.22, s) * rk; p.rsz = lerp(0.36, -0.24, s) * rk; p.rex = -1.94;
      p.lsx = -0.58 * s * rk; p.lsz = -0.42; p.lex = -1.48;
      p.mouth = 0.68 * s * rk;
      break;
    }
    case "spin_kick": {
      // 360° 腾空旋风提膝横扫鞭腿！
      const spinK = ease(clamp01(a / 0.86));
      p.spinY = -spinK * Math.PI * 2;
      p.by = 0.20 * bell;
      p.lean = -0.26 * bell; p.brz = 0.18 * bell; p.tw = -0.48 * bell;
      p.rhx = -1.26 * bell; p.rhz = 0.68 * bell; p.rk = lerp(0.55, 0.12, bell);
      p.lhx = 0.16 * bell; p.lk = 0.22;
      p.lsx = -0.96 * bell; p.lsz = -0.58; p.lex = -0.42;
      p.rsx = -0.76 * bell; p.rsz = 0.62; p.rex = -0.48;
      break;
    }
    case "sky_double_slam": {
      const jump = Math.sin(clamp01(a / 0.64) * Math.PI);
      const s = snap;
      p.by = jump * 0.52 - (a > 0.6 ? 0.08 * rk : 0);
      p.shiftZ = 0.26 * s * rk;
      p.lhx = (-0.56 * jump - 0.25 * s) * rk; p.lk = 0.72 * bell;
      p.rhx = (-0.38 * jump + 0.25 * s) * rk; p.rk = 0.58 * bell;
      p.lsx = p.rsx = (s > 0 ? lerp(-2.74, -0.56, s) : lerp(-0.5, -2.74, wind)) * rk;
      p.lsz = -0.30; p.rsz = 0.30; p.lex = p.rex = -0.16;
      p.lean = (s > 0 ? lerp(-0.28, 0.58, s) : -0.26 * wind) * rk;
      p.mouth = 0.88 * bell;
      break;
    }

    /* -------------------- 7. 凶兵·黑鳞断岳刀两段（全程双手紧握长柄：沉膝拖刀掀天撩斩 → 跃空双手崩岳砸地硬直） -------------------- */
    case "duanyue_drag_up": {
      const s = snap;
      // 前摇深蹲拖刀擦地，爆发时全身由下往上仰转巨力掀飞！
      p.shiftZ = (-0.14 * wind + 0.38 * s) * rk;
      p.by = (-0.14 * wind + 0.14 * s) * rk;
      p.rhx = lerp(-0.52 * wind, -0.64, s) * rk; p.rk = lerp(0.62 * wind, 0.46, s);
      p.lhx = lerp(0.46 * wind, 0.54, s) * rk; p.lk = 0.24;
      p.lean = (s > 0 ? lerp(0.38, -0.26, s) : 0.38 * wind) * rk;
      p.tw = (s > 0 ? lerp(-0.92, 0.96, s) : -0.92 * wind) * rk;
      p.brz = (s > 0 ? lerp(-0.14, 0.16, s) : -0.14 * wind) * rk;
      p.rsx = (s > 0 ? lerp(0.22, -2.38, s) : lerp(-0.6, 0.22, wind)) * rk;
      p.rsy = (s > 0 ? lerp(1.52, -0.28, s) : lerp(0.2, 1.52, wind)) * rk;
      p.rsz = (s > 0 ? lerp(0.44, -0.12, s) : 0.44) * rk;
      p.rex = -0.20;
      p.wx = lerp(0.46, 0.22, s); p.wy = 0.14; p.wz = lerp(-0.32, -0.78, s) * rk;
      bindTwoHands(p, 1);
      p.mouth = 0.78 * s * rk;
      break;
    }
    case "duanyue_abyss_slam": {
      // 双手高举巨刀腾空跃至最高点 → 携千钧巨刃轰砸地面并维持霸气震地硬直！
      const jump = a < 0.56 ? Math.sin((a / 0.56) * Math.PI) : 0;
      const slamHold = a >= 0.48 ? rk : 0;
      const s = snap;
      p.by = jump * 0.58 - slamHold * 0.15;
      p.shiftZ = 0.32 * s * rk;
      p.lhx = (jump > 0 ? -0.66 * jump : -0.64 * slamHold); p.lk = jump > 0 ? 0.92 * jump : 0.74 * slamHold;
      p.rhx = (jump > 0 ? -0.44 * jump : 0.48 * slamHold); p.rk = jump > 0 ? 0.78 * jump : 0.38 * slamHold;
      p.lean = (s > 0 ? lerp(-0.36, 0.54, s) : -0.36 * wind) * rk;
      p.tw = 0.14 * s * rk;
      p.rsx = (s > 0 ? lerp(-2.68, -0.58, s) : lerp(-0.8, -2.68, wind)) * rk;
      p.rsy = 0; p.rsz = 0.16; p.rex = -0.18;
      p.wx = lerp(0.14, 0.68, s); p.wy = 0.12; p.wz = 0.05;
      bindTwoHands(p, 1);
      p.mouth = 0.95 * bell;
      break;
    }

    /* -------------------- 8. 神兵·青冥幽影剑五段（极速低刺 → 双剑交叉鬼割 → 瞬移凌空反身十字斩 → 360° 贴地剑环 → 后撤归鞘弹格引爆） -------------------- */
    case "qm_stab": {
      const s = snap;
      p.by = -0.14 * bell; p.lean = 0.44 * s * rk; p.shiftZ = 0.34 * s * rk;
      p.rhx = -0.78 * s * rk; p.rk = 0.72; p.lhx = 0.70 * s * rk; p.lk = 0.12;
      p.tw = 0.62 * s * rk;
      p.rsx = lerp(-0.4, -1.18, s) * rk; p.rsy = 0; p.rsz = 0.06; p.rex = -0.04;
      p.wx = 0.76 * s * rk; p.wy = 0; p.wz = 0;
      out.wPosZ = 0.22 * s * rk;
      p.lsx = 0.86 * s * rk; p.lsz = -0.48; p.lex = -0.24;
      break;
    }
    case "qm_cross": {
      // 双刀流十字鬼影剪：左右双剑胸前交叉蓄势 → 猛然向外撕裂分斩！
      const s = snap;
      p.by = -0.10 * bell; p.lean = 0.28 * bell; p.shiftZ = 0.18 * s * rk;
      p.lhx = -0.46 * bell; p.lk = 0.50; p.rhx = 0.36 * bell; p.rk = 0.34;
      p.rsx = -1.42 * rk; p.rsz = (s > 0 ? lerp(-0.42, 0.88, s) : -0.42 * wind) * rk; p.rex = -0.14;
      p.lsx = -1.42 * rk; p.lsz = (s > 0 ? lerp(0.42, -0.88, s) : 0.42 * wind) * rk; p.lex = -0.14;
      p.wx = 0.42; p.wy = 0.12; p.wz = 1.35 * rk;
      break;
    }
    case "qm_backstab_x": {
      // 瞬移敌背凌空 360° 旋降双剑十字背刺！
      const spinK = easeOut(clamp01(a / 0.72));
      const s = snap;
      p.spinY = -spinK * Math.PI * 2;
      p.by = Math.sin(clamp01(a / 0.68) * Math.PI) * 0.36 - 0.08 * s * rk;
      p.lean = 0.36 * s * rk;
      p.lhx = -0.52 * bell; p.lk = 0.68 * bell; p.rhx = 0.44 * bell; p.rk = 0.42 * bell;
      p.rsx = (s > 0 ? lerp(-2.35, -0.68, s) : -2.35 * wind) * rk; p.rsz = lerp(0.55, -0.22, s) * rk; p.rex = -0.16;
      p.lsx = (s > 0 ? lerp(-2.35, -0.68, s) : -2.35 * wind) * rk; p.lsz = lerp(-0.55, 0.22, s) * rk; p.lex = -0.16;
      p.wx = 0.48; p.wy = 0; p.wz = 0.35;
      break;
    }
    case "qm_spin_ring": {
      // 贴地极低蹲姿 360° 双剑风车环斩！
      const spinK = ease(clamp01(a / 0.88));
      p.spinY = spinK * Math.PI * 2;
      p.by = -0.16 * bell; p.lean = 0.32 * bell;
      p.lhx = -0.58 * bell; p.lk = 0.74 * bell; p.rhx = -0.44 * bell; p.rk = 0.64 * bell;
      p.rsx = -1.46 * bell; p.rsz = 0.92 * bell; p.rex = -0.08;
      p.lsx = -1.46 * bell; p.lsz = -0.92 * bell; p.lex = -0.08;
      p.wx = 0.42; p.wy = 0.14; p.wz = 1.48 * bell;
      break;
    }
    case "qm_sheath_detonate": {
      // 第 5 式标志性演出：后撤半步侧身，神剑铿然归入左胯剑鞘（actors.js 自动切 hilt 入鞘显示），右手握鞘柄、左手拇指弹格引爆全场冥蚀！
      const s = snap;
      const poseK = clamp01(wind * 0.75 + s * 0.25) * rk;
      p.shiftZ = -0.24 * s * rk; p.by = -0.05 * poseK;
      p.tw = 0.48 * poseK; p.lean = -0.08 * poseK; p.hz = 0.09 * poseK;
      p.lhx = -0.38 * poseK; p.lk = 0.36 * poseK; p.rhx = 0.40 * poseK; p.rk = 0.22 * poseK;
      // 右手跨腰按在左胯剑柄上，左手护于鞘口轻弹剑镡
      p.rsx = -0.22 * poseK; p.rsy = -0.35 * poseK; p.rsz = -0.62 * poseK; p.rex = -1.28 * poseK - 0.15; p.rez = -0.58 * poseK;
      p.wx = 0.52; p.wy = -0.35; p.wz = 0.20;
      p.lsx = 0.22 * poseK; p.lsz = -0.44 * poseK; p.lex = -1.58 * poseK - 0.12; p.lez = 0.52 * poseK;
      break;
    }

    /* -------------------- 9. 仙兵·碧海潮生剑四段（流波挽花 → 360° 柳步旋舞 → -360° 滑步潮涡 → 凌空双手分海斩） -------------------- */
    case "bh_wave_cut": {
      const s = snap;
      p.shiftZ = 0.18 * s * rk; p.brz = Math.sin(a * Math.PI * 2) * 0.11 * rk;
      p.rhx = -0.46 * s * rk; p.rk = 0.40; p.lhx = 0.36 * s * rk;
      p.tw = lerp(-0.52 * wind, 0.68, s) * rk;
      p.rsx = lerp(-1.95, -0.52, s) * rk; p.rsz = lerp(0.62, -0.18, s) * rk; p.rex = -0.18;
      p.wx = 0.42; p.wy = 0.16; p.wz = Math.sin(a * Math.PI * 2) * 0.72;
      p.lsx = -1.86 * bell; p.lsz = -0.52; p.lex = -0.28;
      break;
    }
    case "bh_willow_turn": {
      const spinK = ease(clamp01(a / 0.86));
      p.spinY = spinK * Math.PI * 2;
      p.by = 0.14 * bell; p.brz = 0.12 * bell;
      p.lhx = -0.34 * bell; p.lk = 0.48 * bell; p.rhx = 0.24 * bell; p.rk = 0.34 * bell;
      p.rsx = lerp(-0.5, -1.82, bell); p.rsz = 0.72 * bell; p.rex = -0.14;
      p.wx = 0.38; p.wy = 0.20; p.wz = -1.15 * bell;
      p.lsx = -1.65 * bell; p.lsz = -0.64 * bell; p.lex = -0.24;
      break;
    }
    case "bh_glide_spin": {
      const spinK = ease(clamp01(a / 0.88));
      p.spinY = -spinK * Math.PI * 2;
      p.by = 0.22 * bell; p.lean = -0.08 * bell;
      p.lhx = -0.42 * bell; p.lk = 0.66 * bell; p.rhx = -0.16 * bell; p.rk = 0.42 * bell;
      p.rsx = -1.48 * bell - 0.2; p.rsz = 0.86 * bell + 0.15; p.rex = -0.10;
      p.wx = 0.40; p.wy = 0.16; p.wz = 1.42 * bell;
      p.lsx = -1.56 * bell; p.lsz = -0.82 * bell; p.lex = -0.16;
      break;
    }
    case "bh_tsunami_cleave": {
      // 终式：凌空跃起，双手合握碧海仙剑自天际垂直劈开八米巨浪！
      const jump = Math.sin(clamp01(a / 0.66) * Math.PI);
      const s = snap;
      p.by = jump * 0.44; p.shiftZ = 0.24 * s * rk;
      p.lhx = -0.52 * bell; p.lk = 0.64 * bell; p.rhx = 0.36 * s * rk; p.rk = 0.28;
      p.lean = (s > 0 ? lerp(-0.28, 0.38, s) : -0.28 * wind) * rk;
      p.rsx = (s > 0 ? lerp(-2.56, -0.52, s) : lerp(-0.4, -2.56, wind)) * rk;
      p.rsz = 0.14; p.rex = -0.16;
      p.wx = lerp(0.18, 0.62, s); p.wy = 0.10; p.wz = 0;
      bindTwoHands(p, rk);
      break;
    }

    /* -------------------- 10. 奇兵·无涯三十六剑匣四段（双燕点指 → 六合画圆 → 双掌推剑墙 → 凌空展臂孔雀开屏！） -------------------- */
    case "wy_twin_swallow": {
      const s = snap;
      p.tw = 0.48 * s * rk; p.lean = 0.12 * s * rk;
      p.rhx = -0.34 * s * rk; p.rk = 0.30; p.lhx = 0.26 * s * rk;
      p.rsx = lerp(-0.64, -1.58, s) * rk; p.rsz = 0.18; p.rex = lerp(-1.2, -0.06, s);
      p.lsx = -0.72; p.lsz = 0.18; p.lex = -1.28; p.lez = 0.72;
      break;
    }
    case "wy_six_stream": {
      const cir = a * Math.PI * 2;
      p.by = -0.05 * bell; p.tw = Math.sin(cir) * 0.36 * rk;
      p.lsx = (-1.28 - Math.sin(cir) * 0.48) * rk; p.lsz = (-0.24 + Math.cos(cir) * 0.46) * rk; p.lex = -0.32;
      p.rsx = (-1.28 + Math.sin(cir) * 0.48) * rk; p.rsz = (0.24 + Math.cos(cir) * 0.46) * rk; p.rex = -0.32;
      break;
    }
    case "wy_palm_wall": {
      // 沉马步双掌齐推八剑墙！
      const s = snap;
      p.by = -0.10 * s * rk; p.shiftZ = (-0.08 * s + 0.04 * wind) * rk;
      p.lhx = -0.44 * s * rk; p.lhz = -0.18 * s * rk; p.lk = 0.52;
      p.rhx = -0.44 * s * rk; p.rhz = 0.18 * s * rk; p.rk = 0.52;
      p.lean = 0.28 * s * rk;
      p.lsx = p.rsx = lerp(-0.65, -1.56, s) * rk;
      p.lsz = -0.22; p.rsz = 0.22;
      p.lex = p.rex = lerp(-1.35, -0.08, s);
      break;
    }
    case "wy_levitate_peacock": {
      // 第 4 段标志性神迹：整个人凌空离地高浮 (by = 0.48 > 0.38)，双臂向两侧大张如仙人孔雀开屏，背后剑匣全敞万剑齐发！
      const k = Math.sin(clamp01(a / 0.86) * Math.PI) * rk;
      p.by = 0.48 * k;
      p.lean = -0.22 * k; p.hx = -0.28 * k;
      p.lhx = -0.38 * k; p.lk = 0.72 * k; p.rhx = -0.16 * k; p.rk = 0.46 * k;
      p.rsx = lerp(-0.64, -1.74, k); p.rsz = lerp(-0.14, 0.98, k); p.rex = lerp(-1.3, -0.12, k); p.rez = 0;
      p.lsx = lerp(-0.64, -1.74, k); p.lsz = lerp(0.14, -0.98, k); p.lex = lerp(-1.3, -0.12, k); p.lez = 0;
      p.mouth = 0.65 * k;
      break;
    }

    /* -------------------- 11. 奇兵·沧溟龙魂杖四段（单手挥杖唤双蛟 → 双手重顿水牢 → 离地旋杖雷链 → 凌空双手擎天唤真龙！） -------------------- */
    case "lh_twin_serpent": {
      const s = snap;
      p.lhx = -0.34 * s * rk; p.lk = 0.32; p.rhx = 0.28 * s * rk;
      p.tw = lerp(-0.42 * wind, 0.64, s) * rk; p.lean = 0.16 * s * rk;
      p.rsx = lerp(-0.6, -1.56, s) * rk; p.rsy = lerp(0.45, -0.25, s) * rk; p.rsz = lerp(0.62, -0.08, s) * rk; p.rex = -0.18;
      p.wx = 0.48; p.wy = 0.12; p.wz = 0.35;
      p.lsx = -1.12 * rk; p.lsz = -0.34; p.lex = -0.62;
      break;
    }
    case "lh_stomp_prison": {
      // 双手紧握龙魂杖正中竖直高提 → 沉马步重重垂直向下顿地（震出深海水牢）！
      const s = snap;
      p.by = (0.20 * wind - 0.12 * s) * rk;
      p.lhx = -0.46 * s * rk; p.lhz = -0.20 * s * rk; p.lk = 0.56;
      p.rhx = -0.46 * s * rk; p.rhz = 0.20 * s * rk; p.rk = 0.56;
      p.lean = (s > 0 ? 0.12 * s : -0.10 * wind) * rk;
      p.rsx = (s > 0 ? lerp(-1.62, -0.92, s) : lerp(-0.62, -1.62, wind)) * rk;
      p.rsz = 0.08; p.rex = -0.65;
      // rsx + rex = -1.57，wx = 0 使龙魂杖在身前 100% 笔直竖立如定海神柱顿向地面！
      p.wx = 0.0; p.wy = 0.0; p.wz = 0;
      p.lsx = p.rsx; p.lsz = -0.08; p.lex = -0.68; p.lez = 0.42 * rk; p.rez = -0.38 * rk;
      break;
    }
    case "lh_chain_hover": {
      // 离地半浮 360° 旋身盘杖引雷链！
      const spinK = ease(clamp01(a / 0.88));
      p.spinY = spinK * Math.PI * 2;
      p.by = 0.28 * bell;
      p.lhx = -0.32 * bell; p.lk = 0.56 * bell; p.rhx = -0.18 * bell; p.rk = 0.40 * bell;
      p.rsx = -1.42 * bell - 0.2; p.rsz = 0.64 * bell + 0.15; p.rex = -0.16;
      p.wx = 0.36; p.wy = 0.16; p.wz = 1.46 * bell;
      p.lsx = -1.38 * bell; p.lsz = -0.64 * bell; p.lex = -0.28;
      break;
    }
    case "lh_dragon_judgement": {
      // 凌空高跃，双手高举龙魂杖于头顶上方笔直擎天（龙珠直指苍穹 -1.57 rad）召唤紫霄真龙轰顶！
      const k = Math.sin(clamp01(a / 0.84) * Math.PI) * rk;
      p.by = 0.54 * k;
      p.lean = -0.18 * k; p.hx = -0.34 * k;
      p.lhx = -0.48 * k; p.lk = 0.78 * k; p.rhx = -0.24 * k; p.rk = 0.54 * k;
      p.rsx = lerp(-0.62, -2.14, k); p.rsz = 0.12; p.rex = -0.16;
      p.lsx = lerp(-0.66, -2.12, k); p.lsz = -0.12; p.lex = -0.18; p.lez = 0.32 * k; p.rez = -0.28 * k;
      // rsx + rex = -2.30，配合正手伸腕 wx = +0.73 → 合成俯仰 -1.57 rad（龙珠 100% 垂直朝天高耸过顶）！
      p.wx = 0.73 * k; p.wy = 0; p.wz = 0;
      p.mouth = 0.85 * k;
      break;
    }

    /* -------------------- 12. 奇兵·镇海玄武拳铠五段（重步冲拳 → 拧身重肘 → 双铠合盾铁壁靠 → 双拳砸地聚浪 → 腾空双锤崩海） -------------------- */
    case "zh_heavy_punch": {
      const s = snap;
      p.shiftZ = 0.24 * s * rk; p.by = -0.08 * bell;
      p.rhx = -0.60 * s * rk; p.rk = 0.56; p.lhx = 0.48 * s * rk; p.lk = 0.22;
      p.tw = lerp(-0.42 * wind, 0.84, s) * rk; p.lean = 0.30 * s * rk;
      p.rsx = lerp(-0.7, -1.60, s) * rk; p.rsz = 0.08; p.rex = lerp(-1.45, -0.05, s);
      p.lsx = -0.86; p.lsz = -0.28; p.lex = -1.44;
      break;
    }
    case "zh_elbow_crush": {
      const s = snap;
      p.shiftZ = 0.22 * s * rk; p.by = -0.08 * bell;
      p.lhx = -0.60 * s * rk; p.lk = 0.56; p.rhx = 0.46 * s * rk;
      p.tw = lerp(0.48 * wind, -0.98, s) * rk; p.lean = 0.32 * s * rk;
      p.lsx = lerp(-0.7, -1.46, s) * rk; p.lsz = lerp(-0.35, 0.36, s) * rk; p.lex = -1.72;
      p.rsx = -0.78; p.rsz = 0.28; p.rex = -1.48;
      break;
    }
    case "zh_iron_wall_guard": {
      // 第 3 段（玄武铁壁靠）：双臂玄武重水拳铠并拢合锁于胸前化作巨盾，沉马步霸体硬顶猛撞！
      const s = snap;
      p.shiftZ = (-0.10 * wind + 0.38 * s) * rk;
      p.by = -0.16 * bell; p.lean = 0.36 * s * rk;
      p.rhx = -0.68 * s * rk; p.rhz = 0.22; p.rk = 0.68;
      p.lhx = 0.54 * s * rk; p.lhz = -0.20; p.lk = 0.34;
      p.lsx = -1.26 * rk; p.lsz = 0.36 * rk; p.lex = -1.52; p.lez = 0.56 * rk;
      p.rsx = -1.26 * rk; p.rsz = -0.36 * rk; p.rex = -1.52; p.rez = -0.56 * rk;
      p.mouth = 0.72 * bell;
      break;
    }
    case "zh_quake_stomp": {
      // 第 4 段：矮跃下蹲，双臂玄武重拳铠垂直猛砸地面激起聚敌震波！
      const s = snap;
      p.by = (0.16 * wind - 0.22 * s) * rk;
      p.lhx = p.rhx = -0.68 * s * rk; p.lhz = -0.24; p.rhz = 0.24; p.lk = p.rk = 0.86 * s * rk;
      p.lean = (s > 0 ? 0.54 * s : -0.16 * wind) * rk;
      p.lsx = p.rsx = (s > 0 ? lerp(-2.15, -0.96, s) : lerp(-0.8, -2.15, wind)) * rk;
      p.lsz = -0.22; p.rsz = 0.22; p.lex = p.rex = -0.14;
      break;
    }
    case "zh_xuanwu_meteor": {
      // 第 5 段：腾空高跃，双拳铠合抱如千钧玄武战锤轰然崩海！
      const jump = Math.sin(clamp01(a / 0.64) * Math.PI);
      const s = snap;
      p.by = jump * 0.58 - (a > 0.6 ? 0.12 * rk : 0);
      p.shiftZ = 0.28 * s * rk;
      p.lhx = -0.62 * bell; p.lk = 0.82 * bell; p.rhx = -0.42 * bell; p.rk = 0.66 * bell;
      p.lean = (s > 0 ? lerp(-0.34, 0.58, s) : -0.34 * wind) * rk;
      p.lsx = p.rsx = (s > 0 ? lerp(-2.76, -0.62, s) : lerp(-0.8, -2.76, wind)) * rk;
      p.lsz = 0.18 * rk; p.rsz = -0.18 * rk; p.lex = p.rex = -0.18;
      p.mouth = 0.95 * bell;
      break;
    }

    /* -------------------- 13. 如意金箍棒分阶进化（1阶重铁杵 / 2阶盘龙游棍 / 3-4阶齐天大圣舞花·撑杆飞跃·擎天巨柱！） -------------------- */
    case "iron_heavy_sweep": {
      // 1阶：吃力沉马步双手大抡百斤乌铁定海杆
      const s = snap;
      p.by = -0.11 * bell; p.shiftZ = 0.22 * s * rk;
      p.lhx = -0.48 * bell; p.lhz = -0.18; p.lk = 0.52; p.rhx = 0.42 * bell; p.rhz = 0.18; p.rk = 0.38;
      p.tw = (s > 0 ? lerp(0.86, -0.98, s) : 0.86 * wind) * rk; p.lean = 0.24 * bell;
      p.rsx = -1.38 * rk; p.rsz = (s > 0 ? lerp(0.92, -0.06, s) : lerp(0.42, 0.92, wind)) * rk; p.rex = -0.18;
      p.wx = 0.12; p.wy = 0.10; p.wz = 1.44 * rk;
      bindTwoHands(p, rk);
      break;
    }
    case "iron_overhead_crush": {
      // 1阶：双手吃力高举百斤乌铁杆垫步闷头重捣
      const jump = Math.sin(clamp01(a / 0.62) * Math.PI);
      const s = snap;
      p.by = jump * 0.26 - (a > 0.58 ? 0.10 * rk : 0); p.shiftZ = 0.28 * s * rk;
      p.rhx = -0.62 * s * rk; p.rk = 0.58; p.lhx = 0.48 * s * rk; p.lk = 0.24;
      p.lean = (s > 0 ? lerp(-0.26, 0.44, s) : -0.26 * wind) * rk;
      p.rsx = (s > 0 ? lerp(-2.52, -0.68, s) : lerp(-0.46, -2.52, wind)) * rk;
      p.rsz = 0.34; p.rex = -0.18;
      p.wx = lerp(-0.08, 0.42, s); p.wy = 0.08; p.wz = 0;
      bindTwoHands(p, rk);
      p.mouth = 0.82 * bell;
      break;
    }
    case "rod_up": {
      const s = snap;
      p.shiftZ = 0.18 * s * rk; p.tw = lerp(0.58 * wind, -0.72, s) * rk;
      p.lhx = -0.44 * s * rk; p.lk = 0.38; p.rhx = 0.34 * s * rk;
      p.rsx = lerp(-0.45, -1.96, s) * rk; p.rsz = 0.44; p.rex = -0.18;
      p.wx = 0.12; p.wy = 0.12; p.wz = -0.65 * rk;
      bindTwoHands(p, 0.65 * rk);
      break;
    }
    case "rod_down": {
      const s = snap;
      p.shiftZ = 0.20 * s * rk; p.lean = lerp(-0.16 * wind, 0.30, s) * rk;
      p.rhx = -0.52 * s * rk; p.rk = 0.46; p.lhx = 0.42 * s * rk;
      p.rsx = (s > 0 ? lerp(-2.36, -0.72, s) : lerp(-0.5, -2.36, wind)) * rk; p.rsz = 0.36; p.rex = -0.16;
      p.wx = lerp(0.0, 0.38, s); p.wy = 0.10;
      bindTwoHands(p, 0.8 * rk);
      break;
    }
    case "rod_spin360": {
      // 2阶：360° 盘龙旋风转棍连扫
      const spinK = ease(clamp01(a / 0.88));
      p.spinY = -spinK * Math.PI * 2;
      p.by = 0.10 * bell; p.lean = 0.16 * bell;
      p.lhx = -0.36 * bell; p.lk = 0.44 * bell; p.rhx = 0.32 * bell; p.rk = 0.36 * bell;
      p.rsx = -1.44 * bell - 0.2; p.rsz = 0.68 * bell + 0.18; p.rex = -0.14;
      p.wx = 0.24; p.wy = 0.12; p.wz = 1.48 * bell;
      p.lsx = -1.28 * bell; p.lsz = -0.62 * bell; p.lex = -0.36;
      out.wScaleX = 1 + 0.12 * bell; out.wScaleZ = 1 + 0.34 * bell;
      out.wPosZ = (out.wScaleZ - 1) * 0.42;
      break;
    }
    case "rod_extend_thrust": {
      // 2阶终式：大弓步双手握柄向前瞬间伸长 2.05 倍直捅龙牙刺！
      const s = snap;
      const ext = Math.sin(clamp01(a / 0.78) * Math.PI) * rk;
      p.shiftZ = (-0.10 * wind + 0.32 * s) * rk; p.by = -0.13 * s * rk;
      p.rhx = -0.78 * s * rk; p.rk = 0.72; p.lhx = 0.68 * s * rk; p.lk = 0.10;
      p.lean = 0.36 * s * rk; p.tw = 0.46 * s * rk;
      p.rsx = -1.22 * rk; p.rsz = 0.14; p.rex = -0.05;
      p.wx = 0.78 * s * rk; p.wy = 0; p.wz = 0;
      bindTwoHands(p, 0.85 * rk);
      out.wScaleX = 1 + 0.18 * ext; out.wScaleZ = 1 + 1.05 * ext;
      out.wPosZ = (out.wScaleZ - 1) * 0.54;
      break;
    }
    case "ruyi_sweep": {
      const s = snap;
      const g = bell * rk;
      p.shiftZ = 0.22 * s * rk; p.tw = lerp(-0.68 * wind, 0.88, s) * rk; p.lean = 0.18 * s * rk;
      p.rhx = -0.50 * s * rk; p.rk = 0.44; p.lhx = 0.40 * s * rk;
      p.rsx = -1.42 * rk; p.rsz = (s > 0 ? lerp(0.88, -0.14, s) : 0.88 * wind) * rk; p.rex = -0.14;
      p.wx = 0.28; p.wy = 0.12; p.wz = 1.42 * rk;
      p.lsx = -0.96 * rk; p.lsz = -0.48; p.lex = -0.52;
      out.wScaleX = 1 + 0.16 * g; out.wScaleZ = 1 + 0.52 * g; out.wPosZ = (out.wScaleZ - 1) * 0.48;
      break;
    }
    case "ruyi_flurry": {
      // 3-4阶第 2 式：单手极速 720° 旋腕舞棍花连击（螺旋桨金棍轮）+ 左手大圣搭凉棚仙姿！
      p.shiftZ = 0.18 * bell; p.by = -0.04 * bell;
      p.lhx = -0.38 * bell; p.lk = 0.36; p.rhx = 0.32 * bell; p.rk = 0.24;
      p.tw = 0.34 * bell;
      p.rsx = -1.46 * rk - 0.15; p.rsz = 0.38; p.rex = -0.12;
      p.wx = 0.26; p.wy = 0.18; p.wz = a * Math.PI * 4.0; // 单手高速 720° 舞棍花！
      p.lsx = -1.92 * bell; p.lsz = 0.16; p.lex = -1.42; p.lez = 0.75; // 左手齐眉瞭望手势
      out.wScaleX = 1 + 0.12 * bell; out.wScaleZ = 1 + 0.32 * bell;
      break;
    }
    case "ruyi_vault": {
      // 3-4阶第 3 式：撑棒腾空翻身飞跃连环踢！
      const jump = Math.sin(clamp01(a / 0.78) * Math.PI);
      p.by = jump * 0.56; p.shiftZ = 0.34 * snap * rk;
      p.lean = lerp(0.24, -0.32, jump) * rk; p.tw = -0.38 * jump;
      // 双腿凌空前踹飞踢，右手向下撑住伸长的金箍棒
      p.rhx = -1.34 * jump; p.rk = 0.14;
      p.lhx = -0.76 * jump; p.lk = 0.92 * jump;
      p.rsx = lerp(-0.6, -1.08, jump) * rk; p.rsz = 0.36; p.rex = -0.12;
      p.wx = 0.64 * jump; p.wy = 0.10; p.wz = 0;
      p.lsx = -1.48 * jump; p.lsz = -0.62; p.lex = -0.32;
      out.wScaleX = 1 + 0.14 * jump; out.wScaleZ = 1 + 0.46 * jump; out.wPosZ = (out.wScaleZ - 1) * 0.35;
      break;
    }
    case "ruyi_spin360": {
      // 3-4阶第 4 式：整周 360° 腾跃大回旋横扫千军（棒长暴涨 1.88 倍）！
      const spinK = ease(clamp01(a / 0.88));
      p.spinY = spinK * Math.PI * 2;
      p.by = 0.22 * bell; p.lean = 0.18 * bell;
      p.lhx = -0.40 * bell; p.lk = 0.56 * bell; p.rhx = 0.28 * bell; p.rk = 0.38 * bell;
      p.rsx = -1.46 * bell - 0.2; p.rsz = 0.78 * bell + 0.2; p.rex = -0.10;
      p.wx = 0.32; p.wy = 0.12; p.wz = 1.46 * bell;
      p.lsx = -1.42 * bell; p.lsz = -0.76 * bell; p.lex = -0.22;
      out.wScaleX = 1 + 0.24 * bell; out.wScaleZ = 1 + 0.88 * bell; out.wPosZ = (out.wScaleZ - 1) * 0.48;
      break;
    }
    case "ruyi_pillar_smash": {
      // 3-4阶终式：高跃半空双手高擎 2.45 倍擎天黄金巨柱泰山压顶裂地重砸！
      const jump = Math.sin(clamp01(a / 0.66) * Math.PI);
      const s = snap;
      const g3 = (s > 0 ? Math.sin(clamp01(s * 0.92) * Math.PI * 0.68) : 0.26 * wind) * rk;
      const stg = L.rodStage || 1;
      const mul5 = stg >= 6 ? 1.26 : stg >= 5 ? 1.15 : 1.0;
      p.by = jump * (stg >= 6 ? 0.72 : 0.64) - (a > 0.64 ? 0.10 * rk : 0);
      p.shiftZ = 0.30 * s * rk;
      p.lhx = -0.62 * jump - 0.42 * (1 - jump) * s * rk; p.lk = 0.82 * bell;
      p.rhx = -0.38 * jump + 0.36 * (1 - jump) * s * rk; p.rk = 0.62 * bell;
      p.lean = (s > 0 ? lerp(-0.34, 0.42, s) : -0.34 * wind) * rk;
      p.rsx = (s > 0 ? lerp(-2.58, -0.68, s) : lerp(-0.45, -2.58, wind)) * rk;
      p.rsz = 0.36; p.rex = -0.16;
      p.wx = lerp(-0.10, 0.48, s); p.wy = 0.08; p.wz = 0;
      bindTwoHands(p, rk);
      p.mouth = 0.95 * bell;
      out.wScaleX = 1 + g3 * 0.62 * mul5; out.wScaleZ = 1 + g3 * 1.48 * mul5;
      out.wPosZ = (out.wScaleZ - 1) * 0.52;
      break;
    }

    /* -------------------- 14. 仙兵·破军庚金剑四式（锋矢斜裂 → 挑戈断甲 → 千军贯阵刺 → 360° 八方破军旋斩） -------------------- */
    case "pojun_slash": {
      const s = snap;
      p.shiftZ = 0.26 * s * rk; p.by = (-0.05 * wind - 0.08 * s) * rk;
      p.rhx = lerp(0.20, -0.64, s) * rk; p.rk = 0.56; p.lhx = lerp(-0.20, 0.52, s) * rk; p.lk = 0.18;
      p.tw = lerp(-0.76 * wind, 0.92, s) * rk; p.lean = lerp(-0.14 * wind, 0.32, s) * rk; p.brz = 0.12 * s * rk;
      p.rsx = (s > 0 ? lerp(-2.38, -0.46, s) : lerp(-0.5, -2.38, wind)) * rk;
      p.rsz = lerp(0.52, -0.10, s) * rk; p.rex = -0.16;
      p.wx = lerp(0.20, 0.58, s); p.wy = 0.14; p.wz = lerp(-0.22, 0.38, s);
      bindTwoHands(p, 0.85 * rk);
      break;
    }
    case "pojun_rise": {
      const s = snap;
      p.shiftZ = 0.22 * s * rk; p.by = (-0.10 * wind + 0.14 * s) * rk;
      p.lhx = lerp(0.18, -0.58, s) * rk; p.lk = 0.48; p.rhx = lerp(-0.18, 0.46, s) * rk;
      p.tw = lerp(0.78 * wind, -0.94, s) * rk; p.lean = lerp(0.22 * wind, -0.20, s) * rk;
      p.rsx = (s > 0 ? lerp(-0.24, -2.28, s) : lerp(-0.6, -0.24, wind)) * rk;
      p.rsz = lerp(0.58, 0.20, s) * rk; p.rex = -0.16;
      p.wx = 0.34; p.wy = 0.16; p.wz = -0.86 * rk;
      bindTwoHands(p, 0.78 * rk);
      break;
    }
    case "pojun_pierce": {
      // 千军贯阵刺：全身压成极低破甲锋矢大弓步，双手合握重剑柄极速贯空直刺！
      const s = snap;
      p.shiftZ = (-0.14 * wind + 0.44 * s) * rk; p.by = (-0.08 * wind - 0.16 * s) * rk;
      p.rhx = lerp(0.28 * wind, -0.88, s) * rk; p.rk = 0.80;
      p.lhx = lerp(-0.28 * wind, 0.78, s) * rk; p.lk = 0.08;
      p.tw = lerp(-0.48 * wind, 0.52, s) * rk; p.lean = lerp(-0.12 * wind, 0.44, s) * rk;
      p.rsx = lerp(-0.76, -1.26, s) * rk; p.rsz = 0.08; p.rex = -0.04;
      p.wx = 0.80 * s * rk; p.wy = 0; p.wz = 0;
      bindTwoHands(p, 0.88 * rk);
      out.wPosZ = 0.30 * s * rk;
      p.mouth = 0.68 * s * rk;
      break;
    }
    case "pojun_spin": {
      // 八方破军旋斩：腾空跃起 360° 疾旋一周迸发六道庚金剑芒！
      const spinK = ease(clamp01((a - 0.04) / 0.86));
      p.spinY = spinK * Math.PI * 2;
      p.by = Math.sin(clamp01(a / 0.82) * Math.PI) * 0.34;
      p.lhx = -0.42 * bell; p.lk = 0.62 * bell; p.rhx = 0.30 * bell; p.rk = 0.42 * bell;
      p.lean = 0.18 * bell; p.brz = 0.14 * bell;
      p.rsx = -1.48 * bell - 0.22; p.rsz = 0.86 * bell + 0.18; p.rex = -0.10;
      p.wx = 0.42; p.wy = 0.16; p.wz = 1.44 * bell;
      p.lsx = -1.56 * bell; p.lsz = -0.82 * bell; p.lex = -0.16;
      break;
    }

    /* -------------------- 15. 英魂·守门破阵枪四式（双手拦江大横扫 → 拿枪崩挑 → 弓步疾抖枪花百裂四刺 → 360° 回马挑月！） -------------------- */
    case "shoumen_sweep": {
      // 第 1 式：大跨步沉马，双手紧握百炼长枪从右后向正前左方 200° 拦江大横扫！
      const s = snap;
      p.by = -0.11 * bell; p.shiftZ = 0.24 * s * rk;
      p.lhx = -0.52 * bell; p.lhz = -0.20; p.lk = 0.56;
      p.rhx = 0.44 * bell; p.rhz = 0.20; p.rk = 0.38;
      p.tw = (s > 0 ? lerp(-0.96, 1.04, s) : -0.96 * wind) * rk;
      p.lean = 0.24 * bell;
      p.rsx = -1.36 * rk; p.rsz = (s > 0 ? lerp(0.94, -0.18, s) : lerp(0.36, 0.94, wind)) * rk; p.rex = -0.16;
      p.wx = 0.32; p.wy = -0.10; p.wz = 1.46 * rk;
      bindTwoHands(p, 0.95 * rk);
      out.wPosZ = 0.22 * bell;
      break;
    }
    case "shoumen_rise": {
      // 第 2 式：压膝沉枪拿拦，随即双手合力由下而上猛烈崩挑破甲！
      const s = snap;
      p.shiftZ = 0.22 * s * rk; p.by = (-0.12 * wind + 0.16 * s) * rk;
      p.rhx = -0.56 * s * rk; p.rk = 0.52; p.lhx = 0.46 * s * rk; p.lk = 0.22;
      p.lean = (s > 0 ? lerp(0.30, -0.22, s) : 0.30 * wind) * rk;
      p.tw = (s > 0 ? lerp(-0.56, 0.62, s) : -0.56 * wind) * rk;
      p.rsx = (s > 0 ? lerp(-0.26, -2.18, s) : lerp(-0.4, -0.26, wind)) * rk;
      p.rsz = 0.26; p.rex = -0.22;
      p.wx = lerp(0.56, 0.24, s); p.wy = -0.14; p.wz = -0.35 * rk;
      bindTwoHands(p, 0.95 * rk);
      out.wPosZ = 0.18 * s * rk;
      break;
    }
    case "shoumen_flurry": {
      // 第 3 式（龙牙百裂扎）：深弓步扎稳城门桩，双手疾抖枪花向前高频狂扎 4 枪！
      const jab = Math.sin(a * Math.PI * 8);
      const jabPos = 0.5 + 0.5 * Math.max(-0.4, jab);
      const env = Math.sin(clamp01(a / 0.94) * Math.PI);
      p.by = -0.14 * env; p.shiftZ = (0.14 + 0.10 * jabPos) * env;
      p.lhx = -0.78 * env; p.lk = 0.74 * env;
      p.rhx = 0.68 * env; p.rk = 0.16;
      p.lean = 0.34 * env; p.tw = (-0.24 + jab * 0.10) * env;
      p.rsx = (-1.18 - jab * 0.08) * env; p.rsz = 0.22; p.rex = -0.10;
      p.wx = 0.74 * env; p.wy = -0.12 + jab * 0.07; p.wz = jab * 0.28;
      bindTwoHands(p, 0.95 * env);
      out.wPosZ = (0.12 + 0.34 * jabPos) * env;
      p.mouth = 0.75 * env;
      break;
    }
    case "shoumen_return": {
      // 第 4 式（360° 回马挑月）：全身大步 360° 回旋蓄满沙场离心力，终段腾身双手大枪挑月掀飞群敌！
      const spinK = ease(clamp01(a / 0.76));
      p.spinY = -spinK * Math.PI * 2;
      const liftK = a > 0.36 ? Math.sin(clamp01((a - 0.36) / 0.56) * Math.PI) : 0;
      p.by = 0.28 * liftK - 0.06 * (1 - liftK) * bell;
      p.shiftZ = 0.34 * snap * rk;
      p.lhx = -0.58 * bell; p.lk = 0.64 * bell; p.rhx = 0.42 * bell; p.rk = 0.34 * bell;
      p.lean = lerp(0.20, -0.24, liftK) * rk;
      p.rsx = lerp(-1.32, -2.24, liftK) * rk; p.rsz = lerp(0.76, 0.24, liftK) * bell; p.rex = -0.16;
      p.wx = 0.34; p.wy = -0.10; p.wz = lerp(1.38, -0.42, liftK) * bell;
      bindTwoHands(p, 0.92 * bell);
      out.wPosZ = 0.28 * bell;
      p.mouth = 0.88 * bell;
      break;
    }

    /* -------------------- 16. 凶兵·血影焚沙双刃五式（双牙剪 → 交叉反撩 → 贴地陀螺双刃旋割 → 腾空X撕裂 → 焚沙鬼爪爆！） -------------------- */
    case "fensha_scissor": {
      // 第 1 式：猛扑垫步，左右双弯刀由外向内水平对向交叉剪斩！
      const s = snap;
      p.by = -0.10 * bell; p.lean = 0.30 * bell; p.shiftZ = 0.26 * s * rk;
      p.rhx = -0.58 * s * rk; p.rk = 0.56; p.lhx = 0.48 * s * rk; p.lk = 0.22;
      p.rsx = -1.42 * rk; p.rsz = (s > 0 ? lerp(0.92, -0.46, s) : 0.92 * wind) * rk; p.rex = -0.16;
      p.lsx = -1.42 * rk; p.lsz = (s > 0 ? lerp(-0.92, 0.46, s) : -0.92 * wind) * rk; p.lex = -0.16;
      p.wx = 0.42; p.wy = 0.10; p.wz = 1.38 * rk;
      break;
    }
    case "fensha_rise": {
      // 第 2 式：压膝拧腰，左右双弯刀贴地交叉后同时自下而上逆风反撩！
      const s = snap;
      p.by = (-0.12 * wind + 0.14 * s) * rk; p.shiftZ = 0.22 * s * rk;
      p.lhx = -0.56 * s * rk; p.lk = 0.50; p.rhx = 0.44 * s * rk; p.rk = 0.24;
      p.lean = (s > 0 ? lerp(0.28, -0.18, s) : 0.28 * wind) * rk;
      p.rsx = (s > 0 ? lerp(-0.22, -2.24, s) : -0.22 * wind) * rk; p.rsz = lerp(-0.26, 0.56, s) * rk; p.rex = -0.18;
      p.lsx = (s > 0 ? lerp(-0.22, -2.24, s) : -0.22 * wind) * rk; p.lsz = lerp(0.26, -0.56, s) * rk; p.lex = -0.18;
      p.wx = 0.36; p.wy = 0.14; p.wz = -0.82 * rk;
      break;
    }
    case "fensha_whirl": {
      // 第 3 式：极低身形双臂平展如赤金双刃飞轮，全身高速 720° 贴地陀螺狂旋三连割！
      const spinK = ease(clamp01(a / 0.92));
      p.spinY = spinK * Math.PI * 4;
      p.by = -0.15 * bell; p.lean = 0.32 * bell;
      p.lhx = -0.58 * bell; p.lhz = -0.20 * bell; p.lk = 0.74 * bell;
      p.rhx = -0.46 * bell; p.rhz = 0.20 * bell; p.rk = 0.66 * bell;
      p.rsx = -1.48 * bell; p.rsz = 0.96 * bell; p.rex = -0.08;
      p.lsx = -1.48 * bell; p.lsz = -0.96 * bell; p.lex = -0.08;
      p.wx = 0.40; p.wy = 0.14; p.wz = 1.48 * bell;
      break;
    }
    case "fensha_cross": {
      // 第 4 式：腾空高跃，双弯刀高举过顶交叉成 X 形向下猛力撕裂劈落！
      const jump = Math.sin(clamp01(a / 0.68) * Math.PI);
      const s = snap;
      p.by = jump * 0.48; p.shiftZ = 0.30 * s * rk;
      p.lhx = -0.58 * jump; p.lk = 0.80 * jump; p.rhx = -0.36 * jump; p.rk = 0.62 * jump;
      p.lean = (s > 0 ? lerp(-0.26, 0.44, s) : -0.26 * wind) * rk;
      p.rsx = (s > 0 ? lerp(-2.52, -0.54, s) : lerp(-0.6, -2.52, wind)) * rk; p.rsz = lerp(-0.34, 0.52, s) * rk; p.rex = -0.16;
      p.lsx = (s > 0 ? lerp(-2.52, -0.54, s) : lerp(-0.6, -2.52, wind)) * rk; p.lsz = lerp(0.34, -0.52, s) * rk; p.lex = -0.16;
      p.wx = 0.48; p.wy = 0.08; p.wz = 0.26;
      break;
    }
    case "fensha_burst": {
      // 第 5 式（焚沙鬼爪爆）：沉马步双刃胸前蓄压 → 向左右两侧猛然震臂怒吼引爆灼沙火暴！
      const s = snap;
      p.by = (-0.08 * wind - 0.14 * s) * rk; p.shiftZ = 0.14 * s * rk;
      p.lhx = p.rhx = -0.54 * bell; p.lhz = -0.24 * bell; p.rhz = 0.24 * bell; p.lk = p.rk = 0.64 * bell;
      p.lean = (s > 0 ? lerp(0.34, -0.16, s) : 0.34 * wind) * rk;
      p.rsx = (s > 0 ? lerp(-1.12, -1.64, s) : -1.12 * wind) * rk;
      p.rsz = (s > 0 ? lerp(-0.42, 1.04, s) : -0.42 * wind) * rk; p.rex = lerp(-0.95, -0.14, s);
      p.lsx = (s > 0 ? lerp(-1.12, -1.64, s) : -1.12 * wind) * rk;
      p.lsz = (s > 0 ? lerp(0.42, -1.04, s) : 0.42 * wind) * rk; p.lex = lerp(-0.95, -0.14, s);
      p.wx = 0.44; p.wy = 0.16; p.wz = 1.24 * s * rk;
      p.mouth = 0.92 * bell;
      break;
    }

    /* -------------------- 14. 通用敌人 / 切磋 NPC 兼容挥击兜底（当 st.attack 未携带主角专属 motion 时） -------------------- */
    default: {
      const idx = attack.i || 0;
      const pole = L.weapon === "spear" || L.weapon === "trident" || L.weapon === "staff" || L.weapon === "mage_staff" || L.weapon === "ruyi";
      const s = snap;
      p.lhx = -0.38 * s * rk; p.lk = 0.36; p.rhx = 0.32 * s * rk; p.rk = 0.22;
      if (idx === 0) {
        p.tw = lerp(-0.55 * wind, 0.68, s) * rk; p.lean = 0.20 * s * rk;
        p.rsx = (s > 0 ? lerp(-2.22, pole ? -0.82 : -0.38, s) : lerp(-0.35, -2.22, wind)) * rk;
        p.rsz = lerp(0.56, 0.14, s); p.rex = -0.18; p.wx = pole ? -0.12 : 0.38; p.wy = 0.18;
      } else if (idx === 1) {
        p.tw = lerp(0.68 * wind, -0.84, s) * rk; p.lean = 0.16 * bell;
        p.rsx = -1.44 * rk; p.rsz = (s > 0 ? lerp(0.92, -0.28, s) : 0.92 * wind) * rk; p.rex = -0.18;
        p.wx = 0.28; p.wy = 0.14; p.wz = 1.40 * rk;
      } else {
        const jump = Math.sin(clamp01(a / 0.62) * Math.PI);
        p.by = jump * 0.36; p.lean = lerp(-0.22 * wind, 0.36, s) * rk;
        p.rsx = (s > 0 ? lerp(-2.42, -0.58, s) : lerp(-0.4, -2.42, wind)) * rk;
        p.rsz = 0.32; p.rex = -0.18; p.wx = 0.36; p.wy = 0.16;
        p.lsx = p.rsx * 0.82; p.lsz = -0.28; p.lex = -0.34;
      }
      break;
    }
  }

  return out;
}
