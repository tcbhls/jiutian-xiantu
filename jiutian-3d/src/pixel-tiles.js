// 元气骑士风 2.5D 手绘像素纹理与材质库（全 10 张地图共享，零网络依赖、零内存泄漏）
// 包含：1) 8 类手绘地形地砖图集；2) 6 类三平面建筑/屋瓦/木石肌理；3) 4 类圆润像素树冠 + 柔和树荫 + 灯笼暖晕；4) 动态像素水波。
import { THREE, gradTex, LAYER_FX, CAM_YAW, registerPixelHooks } from "./gfx.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/* ---------- 可复现整数哈希（确保每次运行像素笔触完全一致） ---------- */
function phash(x, y, s = 0) {
  let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041);
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function makePixelCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

function toNearestTex(canvas, repeat = false) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/* ============================================================================
 * 1. 全图手绘像素地形地砖图集（256×128 = 4×2 格 64×64）
 *    - mulCanvas：乘法明暗肌理（白色=原色，灰暗=砖缝/凹痕/草影）
 *    - accCanvas：高饱和像素点缀（alpha>0 叠加青苔/野花/白玉云纹/熔岩缝/血符）
 * ========================================================================== */
function buildTerrainAtlas() {
  const W = 256, H = 128, S = 64;
  const [mulC, mctx] = makePixelCanvas(W, H);
  const [accC, actx] = makePixelCanvas(W, H);

  // 基础乘法底填充略高于 0.96，避免把原本鲜亮的地形压灰
  mctx.fillStyle = "#f8f8f8";
  mctx.fillRect(0, 0, W, H);
  actx.clearRect(0, 0, W, H);

  const mp = (tx, ty, x, y, w, h, col) => {
    mctx.fillStyle = col;
    mctx.fillRect(tx * S + ((x % S) + S) % S, ty * S + ((y % S) + S) % S, w, h);
  };
  const ap = (tx, ty, x, y, w, h, col) => {
    actx.fillStyle = col;
    actx.fillRect(tx * S + ((x % S) + S) % S, ty * S + ((y % S) + S) % S, w, h);
  };

  // --- Tile (0,0)：青石板工字方砖 + 亮边高光 + 缝间青苔 ---
  {
    const tx = 0, ty = 0;
    const rows = [0, 16, 32, 48];
    for (let r = 0; r < rows.length; r++) {
      const y0 = rows[r], off = (r & 1) ? 16 : 0;
      for (let b = 0; b < 2; b++) {
        const x0 = (off + b * 32) % S;
        const tone = phash(b, r, 11);
        const base = tone < 0.33 ? "#ecebe8" : tone < 0.66 ? "#f6f5f2" : "#fcfbf8";
        // 逐像素铺砖面（处理回绕）
        for (let dy = 0; dy < 16; dy++) {
          for (let dx = 0; dx < 32; dx++) {
            const px = (x0 + dx) % S, py = y0 + dy;
            if (dy === 0 || dx === 0) {
              mp(tx, ty, px, py, 1, 1, "#848088");               // 深色砖缝
            } else if (dy === 1 || dx === 1) {
              mp(tx, ty, px, py, 1, 1, "#ffffff");               // 左上受光亮边
            } else if (dy === 15 || dx === 31) {
              mp(tx, ty, px, py, 1, 1, "#c8c5c2");               // 右下轻微倒角暗边
            } else {
              const n = phash(px, py, 13);
              mp(tx, ty, px, py, 1, 1, n < 0.08 ? "#dad7d2" : n > 0.94 ? "#ffffff" : base);
            }
          }
        }
      }
    }
    // 砖缝角落点缀少量手绘翠绿青苔像素
    for (const [mx, my] of [[1, 15], [32, 16], [16, 32], [48, 47], [2, 48]]) {
      ap(tx, ty, mx, my, 2, 2, "rgba(104,176,78,0.85)");
      ap(tx, ty, mx + 2, my + 1, 2, 1, "rgba(142,208,96,0.78)");
      ap(tx, ty, mx - 1, my + 1, 1, 2, "rgba(74,132,64,0.8)");
    }
  }

  // --- Tile (1,0)：元气骑士风繁花嫩草地 ---
  {
    const tx = 1, ty = 0;
    for (let y = 0; y < S; y += 2) {
      for (let x = 0; x < S; x += 2) {
        const n = phash(x, y, 21);
        const col = n < 0.16 ? "#dbe4d6" : n < 0.72 ? "#f4f7f0" : "#ffffff";
        mp(tx, ty, x, y, 2, 2, col);
      }
    }
    // 手绘 V 字形小草簇（暗根 + 嫩黄绿亮尖）
    for (let i = 0; i < 18; i++) {
      const gx = Math.floor(phash(i, 1, 23) * 58) + 2;
      const gy = Math.floor(phash(i, 2, 23) * 58) + 2;
      mp(tx, ty, gx, gy + 2, 3, 1, "#b8c8b4");
      ap(tx, ty, gx, gy, 1, 2, "rgba(170,224,104,0.68)");
      ap(tx, ty, gx + 2, gy + 1, 1, 2, "rgba(150,210,92,0.62)");
      ap(tx, ty, gx + 1, gy + 2, 1, 1, "rgba(72,130,68,0.58)");
    }
    // 零星 2×2 像素粉/金/白可爱小花朵
    const flowers = [
      [10, 12, "rgba(255,232,126,0.92)", "rgba(255,156,74,0.95)"],
      [44, 18, "rgba(255,184,212,0.92)", "rgba(255,245,182,0.95)"],
      [26, 46, "rgba(255,252,240,0.92)", "rgba(255,214,96,0.95)"],
      [52, 50, "rgba(255,228,118,0.88)", "rgba(255,146,72,0.92)"]
    ];
    for (const [fx, fy, petal, core] of flowers) {
      ap(tx, ty, fx - 1, fy, 1, 1, petal);
      ap(tx, ty, fx + 1, fy, 1, 1, petal);
      ap(tx, ty, fx, fy - 1, 1, 1, petal);
      ap(tx, ty, fx, fy + 1, 1, 1, petal);
      ap(tx, ty, fx, fy, 1, 1, core);
    }
  }

  // --- Tile (2,0)：暖黄乡间夯土路 + 碎鹅卵石 ---
  {
    const tx = 2, ty = 0;
    for (let y = 0; y < S; y += 2) {
      for (let x = 0; x < S; x += 2) {
        const n = phash(x, y, 31);
        const col = n < 0.14 ? "#d4cab8" : n < 0.42 ? "#e8e0d2" : n < 0.84 ? "#f6f2ea" : "#ffffff";
        mp(tx, ty, x, y, 2, 2, col);
      }
    }
    // 圆润小鹅卵石点缀
    for (let i = 0; i < 12; i++) {
      const rx = Math.floor(phash(i, 3, 33) * 56) + 3;
      const ry = Math.floor(phash(i, 4, 33) * 56) + 3;
      const w = i % 3 === 0 ? 4 : 3, h = 2;
      mp(tx, ty, rx, ry + 1, w, h, "#a69884");
      mp(tx, ty, rx, ry, w, h - 1, "#ffffff");
      ap(tx, ty, rx + 1, ry, Math.max(1, w - 2), 1, "rgba(232,216,184,0.45)");
    }
  }

  // --- Tile (3,0)：沙滩/黄沙风蚀波纹 + 碎贝砾 ---
  {
    const tx = 3, ty = 0;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const wave = Math.sin((y + Math.sin(x * Math.PI * 2 / S) * 4.0) * Math.PI * 4 / S);
        const grain = phash(x >> 1, y >> 1, 41);
        let col = "#f5f1e6";
        if (wave > 0.62) col = "#ffffff";
        else if (wave < -0.58) col = "#cfc2a8";
        else if (grain < 0.12) col = "#e2d8c4";
        mp(tx, ty, x, y, 1, 1, col);
      }
    }
    for (const [bx, by] of [[12, 18], [46, 36], [28, 54], [54, 10]]) {
      ap(tx, ty, bx, by, 2, 1, "rgba(255,248,224,0.82)");
      mp(tx, ty, bx, by + 1, 2, 1, "#b4a488");
    }
  }

  // --- Tile (0,1)：青崖山岩层理 + 石缝苔藓 ---
  {
    const tx = 0, ty = 1;
    const strata = [0, 12, 26, 40, 52];
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const jitter = Math.floor(Math.sin(x * Math.PI * 2 / S) * 2.2);
        const yy = ((y + jitter) % S + S) % S;
        const seam = strata.includes(yy) || ((x + (yy >> 3) * 19) % 32 === 0);
        const hi = strata.includes((yy - 1 + S) % S);
        const n = phash(x >> 1, y >> 1, 51);
        mp(tx, ty, x, y, 1, 1, seam ? "#767a84" : hi ? "#f6f8fa" : n < 0.25 ? "#ced2d8" : "#e6e8ec");
      }
    }
    for (const [mx, my] of [[6, 12], [28, 26], [46, 40], [16, 52]]) {
      ap(tx, ty, mx, my, 4, 2, "rgba(96,158,86,0.72)");
    }
  }

  // --- Tile (1,1)：蓬莱 / 天机 白玉云纹仙砖 ---
  {
    const tx = 1, ty = 1;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const bx = x % 32, by = y % 32;
        if (bx === 0 || by === 0) mp(tx, ty, x, y, 1, 1, "#a6b4bc");
        else if (bx === 1 || by === 1) mp(tx, ty, x, y, 1, 1, "#ffffff");
        else if (bx === 31 || by === 31) mp(tx, ty, x, y, 1, 1, "#d8e0e4");
        else mp(tx, ty, x, y, 1, 1, phash(x >> 2, y >> 2, 61) < 0.25 ? "#eff4f6" : "#fafcfa");
      }
    }
    // 每块玉砖内角回字冰青仙纹
    for (const ox of [0, 32]) for (const oy of [0, 32]) {
      ap(tx, ty, ox + 4, oy + 4, 6, 1, "rgba(130,214,226,0.52)");
      ap(tx, ty, ox + 4, oy + 4, 1, 6, "rgba(130,214,226,0.52)");
      ap(tx, ty, ox + 22, oy + 27, 6, 1, "rgba(130,214,226,0.52)");
      ap(tx, ty, ox + 27, oy + 22, 1, 6, "rgba(130,214,226,0.52)");
      ap(tx, ty, ox + 15, oy + 15, 2, 2, "rgba(255,232,162,0.55)");
    }
  }

  // --- Tile (2,1)：天工黑铁铆钉熔岩砖 / 剑冢古玄砖 ---
  {
    const tx = 2, ty = 1;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const bx = x % 32, by = y % 32;
        if (bx === 0 || by === 0) mp(tx, ty, x, y, 1, 1, "#625e66");
        else if (bx === 1 || by === 1) mp(tx, ty, x, y, 1, 1, "#dcd8dc");
        else if (bx === 31 || by === 31) mp(tx, ty, x, y, 1, 1, "#908c96");
        else mp(tx, ty, x, y, 1, 1, phash(x >> 1, y >> 1, 71) < 0.2 ? "#c2bec8" : "#dad6e0");
      }
    }
    // 四角精钢小铆钉 + 细微熔铜暗线
    for (const ox of [0, 32]) for (const oy of [0, 32]) {
      for (const [rx, ry] of [[4, 4], [26, 4], [4, 26], [26, 26]]) {
        ap(tx, ty, ox + rx, oy + ry, 2, 2, "rgba(216,184,132,0.58)");
      }
      ap(tx, ty, ox + 10, oy + 16, 12, 1, "rgba(255,118,54,0.28)");
    }
  }

  // --- Tile (3,1)：血煞魔渊血符裂纹黑曜砖 ---
  {
    const tx = 3, ty = 1;
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const bx = x % 32, by = y % 32;
        const diag = Math.abs(bx - by) <= 1 && bx > 6 && bx < 24;
        if (bx === 0 || by === 0) mp(tx, ty, x, y, 1, 1, "#58445c");
        else if (diag) mp(tx, ty, x, y, 1, 1, "#6e4e68");
        else mp(tx, ty, x, y, 1, 1, phash(x >> 1, y >> 1, 81) < 0.25 ? "#b4a6be" : "#d6cae0");
      }
    }
    // 裂隙深处古拙错落断续血符刻痕（避免机械对称点阵感）
    ap(tx, ty, 14, 16, 5, 1, "rgba(218,46,82,0.58)");
    ap(tx, ty, 16, 14, 1, 5, "rgba(218,46,82,0.58)");
    ap(tx, ty, 45, 44, 4, 1, "rgba(202,42,76,0.48)");
    ap(tx, ty, 47, 42, 1, 4, "rgba(202,42,76,0.48)");
    ap(tx, ty, 16, 16, 1, 1, "rgba(255,168,118,0.68)");
  }

  const mulTex = toNearestTex(mulC, false);
  const accTex = toNearestTex(accC, false);
  return { mulTex, accTex };
}

/* ============================================================================
 * 2. 建筑与物件三平面像素肌理图集（256×128 = 4×2 格 64×64）
 *    0,0 瓦楞屋顶  | 1,0 灰泥白墙 | 2,0 木纹/树皮 | 3,0 砌石城墙
 *    0,1 织布货摊  | 1,1 金属铆钉
 * ========================================================================== */
function buildPropAtlas() {
  const W = 256, H = 128, S = 64;
  const [c, ctx] = makePixelCanvas(W, H);
  ctx.fillStyle = "#f4f4f4";
  ctx.fillRect(0, 0, W, H);

  const px = (tx, ty, x, y, w, h, col) => {
    ctx.fillStyle = col;
    ctx.fillRect(tx * S + ((x % S) + S) % S, ty * S + ((y % S) + S) % S, w, h);
  };

  // (0,0) 中式圆筒瓦楞：竖向弧瓦沟槽 + 横向瓦片叠搭暗线
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const rib = x % 8;
      const tier = y % 16;
      let col = "#e6e6e8";
      if (rib === 0 || tier === 0) col = "#80828a";          // 瓦缝/叠檐深影
      else if (rib === 1) col = "#b6b8c0";
      else if (rib === 3 || rib === 4) col = "#ffffff";      // 瓦脊受光高光
      else if (tier === 1) col = "#ffffff";
      else if (tier === 15) col = "#b4b6be";
      px(0, 0, x, y, 1, 1, col);
    }
  }

  // (1,0) 暖白夯土灰泥墙：细腻轻颗粒 + 横向隐约抹灰笔触
  for (let y = 0; y < S; y += 2) {
    for (let x = 0; x < S; x += 2) {
      const n = phash(x, y, 91);
      const col = n < 0.14 ? "#dedad0" : n < 0.36 ? "#eae6dc" : n < 0.85 ? "#f6f4ee" : "#ffffff";
      px(1, 0, x, y, 2, 2, col);
    }
  }
  for (let i = 0; i < 6; i++) {
    const wx = Math.floor(phash(i, 5, 93) * 52) + 2;
    const wy = Math.floor(phash(i, 6, 93) * 56) + 2;
    px(1, 0, wx, wy, 8, 1, "#d4cec2");
  }

  // (2,0) 手绘竖向原木木纹 & 斑驳树皮
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const grain = x % 8;
      const knot = phash(x >> 2, y >> 3, 101);
      let col = "#ece6de";
      if (grain === 0) col = "#a69c92";
      else if (grain === 3) col = "#ffffff";
      else if (knot < 0.16) col = "#c6bcb2";
      px(2, 0, x, y, 1, 1, col);
    }
  }

  // (3,0) 错缝条石砌墙
  for (let y = 0; y < S; y++) {
    const row = y >> 4, by = y & 15, off = (row & 1) ? 16 : 0;
    for (let x = 0; x < S; x++) {
      const bx = (x + off) & 31;
      let col = "#ededec";
      if (by === 0 || bx === 0) col = "#848288";
      else if (by === 1 || bx === 1) col = "#ffffff";
      else if (by === 15 || bx === 31) col = "#c4c2c6";
      else if (phash(x >> 1, y >> 1, 111) < 0.12) col = "#dad8d6";
      px(3, 0, x, y, 1, 1, col);
    }
  }

  // (0,1) 织布货摊与旌旗经纬纹
  for (let y = 0; y < S; y += 2) {
    for (let x = 0; x < S; x += 2) {
      const checker = ((x >> 1) + (y >> 1)) & 1;
      const stripe = (x % 16) < 2;
      px(0, 1, x, y, 2, 2, stripe ? "#ffffff" : checker ? "#f4f2ee" : "#e2ded8");
    }
  }

  // (1,1) 冷铁铆钉与锻纹
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const bx = x & 31, by = y & 31;
      let col = "#e4e6ec";
      if (bx === 0 || by === 0) col = "#8a8e98";
      else if (bx === 1 || by === 1) col = "#ffffff";
      else if ((bx === 4 || bx === 27) && (by === 4 || by === 27)) col = "#ffffff";
      else if ((bx === 5 || bx === 28) && (by === 5 || by === 28)) col = "#7a7e88";
      px(1, 1, x, y, 1, 1, col);
    }
  }

  return toNearestTex(c, false);
}

/* ============================================================================
 * 3. 手绘元气骑士风圆润层叠像素树冠图集（256×64 = 4 格 64×64）
 *    0: 翠绿阔叶冠 | 1: 粉樱桃花冠 | 2: 苍松层叠冠 | 3: 翠竹清叶簇
 *    带 1~2px #18141c 深墨黑像素外轮廓，彻底告别棱锥与宝石多面体！
 * ========================================================================== */
function buildTreeCrownAtlas() {
  const S = 64;
  const [c, ctx] = makePixelCanvas(S * 4, S);
  const img = ctx.createImageData(S * 4, S);
  const data = img.data;

  const setPx = (slot, x, y, r, g, b, a = 255) => {
    if (x < 0 || x >= S || y < 0 || y >= S) return;
    const idx = (y * S * 4 + (slot * S + x)) * 4;
    data[idx] = r; data[idx + 1] = g; data[idx + 2] = b; data[idx + 3] = a;
  };
  const getA = (slot, x, y) => {
    if (x < 0 || x >= S || y < 0 || y >= S) return 0;
    return data[(y * S * 4 + (slot * S + x)) * 4 + 3];
  };

  /** 用一组重叠圆润像素叶团画出高精手绘树冠 + 4 阶受光色阶 + 深墨黑描边 */
  function paintCanopy(slot, puffs, palette, accentSpec) {
    // 0=空 1=深影 2=暗叶 3=主色 4=亮叶 5=顶光点缀
    const mask = new Uint8Array(S * S);
    const shade = new Uint8Array(S * S);

    for (const [cx, cy, rad, bias] of puffs) {
      for (let y = Math.max(2, Math.floor(cy - rad - 2)); y <= Math.min(S - 3, Math.ceil(cy + rad + 2)); y++) {
        for (let x = Math.max(2, Math.floor(cx - rad - 2)); x <= Math.min(S - 3, Math.ceil(cx + rad + 2)); x++) {
          const dx = x - cx, dy = y - cy;
          const ang = Math.atan2(dy, dx);
          // 轻微手工叶缘凹凸，摆脱机械纯圆，更有手绘像素树冠味道
          const wobble = Math.sin(ang * 5 + cx * 0.4) * 1.1 + Math.cos(ang * 7 - cy * 0.3) * 0.8;
          const dist = Math.hypot(dx, dy);
          if (dist <= rad + wobble) {
            const idx = y * S + x;
            mask[idx] = 1;
            // 左上方暖阳受光，右下方冷色暗影
            const lit = (-dx * 0.36 - dy * 0.78) / Math.max(1, rad) + bias + (phash(x >> 1, y >> 1, slot * 19 + 7) - 0.5) * 0.28;
            let lv = lit > 0.48 ? 4 : lit > 0.02 ? 3 : lit > -0.45 ? 2 : 1;
            if (lv > shade[idx]) shade[idx] = lv;
          }
        }
      }
    }

    // 填色（保留清晰叶团内部簇感）
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const idx = y * S + x;
        if (!mask[idx]) continue;
        const lv = Math.max(1, Math.min(4, shade[idx]));
        const col = palette[lv - 1];
        setPx(slot, x, y, col[0], col[1], col[2], 255);
      }
    }

    // 点缀亮叶芽 / 桃花瓣高光
    if (accentSpec) {
      const [ar, ag, ab, count, seed] = accentSpec;
      for (let i = 0; i < count; i++) {
        const ax = Math.floor(phash(i, 1, seed) * 44) + 10;
        const ay = Math.floor(phash(i, 2, seed) * 38) + 8;
        if (mask[ay * S + ax] && shade[ay * S + ax] >= 3) {
          setPx(slot, ax, ay, ar, ag, ab, 255);
          if (ax + 1 < S - 2 && mask[ay * S + ax + 1]) setPx(slot, ax + 1, ay, ar, ag, ab, 255);
        }
      }
    }

    // 外部 1px 协调深墨色轮廓（与后处理深墨 depthEdge 融合，内部叶团层次丝滑无黑锯齿）
    const outline = [];
    for (let y = 1; y < S - 1; y++) {
      for (let x = 1; x < S - 1; x++) {
        if (mask[y * S + x]) continue;
        const n4 = mask[(y - 1) * S + x] || mask[(y + 1) * S + x] || mask[y * S + x - 1] || mask[y * S + x + 1];
        if (n4) outline.push([x, y]);
      }
    }
    const oc = palette[4] || [26, 22, 34];
    for (const [ox, oy] of outline) setPx(slot, ox, oy, oc[0], oc[1], oc[2], 255);
  }

  // Slot 0：翠绿圆润阔叶像素树冠
  paintCanopy(0, [
    [32, 36, 17, -0.22],
    [19, 36, 12, -0.15],
    [45, 36, 12, -0.28],
    [24, 24, 13, 0.25],
    [40, 25, 13, 0.14],
    [32, 18, 12, 0.42]
  ], [
    [34, 78, 62],      // 冷青暗影
    [54, 124, 68],     // 暗叶绿
    [88, 178, 76],     // 主色元气绿
    [148, 224, 96],    // 暖阳亮嫩绿
    [22, 46, 40]       // 深青墨外框
  ], [214, 248, 142, 22, 201]);

  // Slot 1：青云镇招牌粉樱桃花树冠（蓬松圆润樱瓣团，彻底取代切面宝石！）
  paintCanopy(1, [
    [32, 37, 17, -0.22],
    [18, 35, 13, -0.10],
    [46, 35, 13, -0.25],
    [23, 23, 14, 0.28],
    [41, 24, 13, 0.18],
    [32, 17, 12, 0.45]
  ], [
    [146, 62, 108],    // 暗紫粉影
    [214, 104, 152],   // 暖绯粉
    [248, 158, 194],   // 主色樱粉
    [255, 214, 232],   // 亮瓣粉白
    [82, 32, 62]       // 深莓紫墨外框
  ], [255, 248, 252, 28, 303]);

  // Slot 2：苍松三阶伞形像素树冠（彻底告别六棱锥！）
  paintCanopy(2, [
    [32, 43, 15, -0.25],
    [18, 44, 11, -0.20],
    [46, 44, 11, -0.30],
    [23, 31, 12, 0.08],
    [41, 31, 12, 0.02],
    [32, 29, 13, 0.15],
    [27, 19, 9, 0.32],
    [37, 20, 9, 0.26],
    [32, 14, 8, 0.46]
  ], [
    [26, 62, 54],      // 冷松深影
    [44, 104, 72],     // 古松青
    [68, 148, 86],     // 松针主绿
    [118, 194, 102],   // 顶部苍玉亮针
    [18, 40, 36]       // 深松黛墨外框
  ], [174, 232, 138, 16, 405]);

  // Slot 3：翠竹飘逸像素竹叶簇
  paintCanopy(3, [
    [32, 32, 13, 0.05],
    [20, 36, 10, -0.10],
    [44, 34, 10, -0.12],
    [25, 22, 10, 0.30],
    [39, 22, 10, 0.24],
    [32, 16, 8, 0.42]
  ], [
    [42, 96, 56],
    [70, 148, 68],
    [110, 194, 82],
    [168, 234, 112],
    [24, 54, 36]
  ], [220, 250, 154, 18, 507]);

  ctx.putImageData(img, 0, 0);
  return toNearestTex(c, false);
}

/** 柔和像素风椭圆树荫纹理 */
function buildShadowTex() {
  const S = 32;
  const [c, ctx] = makePixelCanvas(S, S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const dx = (x - S / 2 + 0.5) / (S / 2);
      const dy = (y - S / 2 + 0.5) / (S / 2);
      const d = Math.hypot(dx, dy);
      if (d < 0.62) {
        ctx.fillStyle = "rgba(18,34,36,0.92)";
        ctx.fillRect(x, y, 1, 1);
      } else if (d < 0.94) {
        ctx.fillStyle = "rgba(22,42,46,0.48)";
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
  return toNearestTex(c, false);
}

/** 灯笼/仙灯暖光晕纹理 */
function buildHaloTex() {
  const S = 32;
  const [c, ctx] = makePixelCanvas(S, S);
  const g = ctx.createRadialGradient(S / 2, S / 2, 1, S / 2, S / 2, S / 2);
  g.addColorStop(0.0, "rgba(255,244,200,0.85)");
  g.addColorStop(0.35, "rgba(255,178,76,0.48)");
  g.addColorStop(0.75, "rgba(255,132,38,0.14)");
  g.addColorStop(1.0, "rgba(255,110,20,0.0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  return toNearestTex(c, false);
}

/* ============================================================================
 * 4. 共享材质单例（带 sharedMat = true，确保切图零泄漏）
 * ========================================================================== */
let _terrainMat = null, _propMat = null, _crownMat = null, _shadowMat = null, _haloMat = null;

export function getTerrainPixelMat() {
  if (_terrainMat) return _terrainMat;
  const { mulTex, accTex } = buildTerrainAtlas();
  const mat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: gradTex });
  mat.userData.sharedMat = true;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTileMul = { value: mulTex };
    shader.uniforms.uTileAcc = { value: accTex };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWPos;\nvarying vec3 vWNorm;")
      .replace("#include <worldpos_vertex>", `
        #include <worldpos_vertex>
        vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vWNorm = normalize(mat3(modelMatrix) * objectNormal);
      `);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `
        #include <common>
        uniform sampler2D uTileMul;
        uniform sampler2D uTileAcc;
        varying vec3 vWPos;
        varying vec3 vWNorm;
      `)
      .replace("#include <color_fragment>", `
        #include <color_fragment>
        {
          vec3 c = diffuseColor.rgb;
          float cMax = max(c.r, max(c.g, c.b));
          float cMin = min(c.r, min(c.g, c.b));
          float sat = cMax - cMin;
          float lum = dot(c, vec3(0.299, 0.587, 0.114));
          // 按顶点色特征与坡度自动路由 8 类手绘像素地砖（零侵入全 10 张地图！）
          vec2 tile = vec2(0.0, 0.0); // 默认 (0,0) 青石板方砖
          if (abs(vWNorm.y) < 0.72) {
            tile = vec2(0.0, 1.0);    // 陡坡青崖山岩
          } else if (c.g > c.r * 1.05 && c.g > c.b * 1.05 && lum > 0.14) {
            tile = vec2(1.0, 0.0);    // 繁花嫩草地
          } else if (c.r > 0.45 && c.g > 0.30 && c.b < c.g * 0.85 && lum > 0.34) {
            tile = vec2(3.0, 0.0);    // 沙滩 / 黄沙风蚀砖
          } else if (c.r > c.g * 1.16 && c.b >= c.g * 0.78 && lum < 0.22) {
            tile = vec2(3.0, 1.0);    // 血煞魔渊血符暗砖（暗紫红：蓝通道接近或高于绿通道）
          } else if (c.r > c.g * 1.04 && c.g > c.b * 1.12 && sat > 0.05 && lum <= 0.36) {
            tile = vec2(2.0, 0.0);    // 乡间夯土路 / 黄沙城夯土与碎石（暖褐：蓝通道远低于绿通道）
          } else if (lum > 0.48 && sat < 0.12) {
            tile = vec2(1.0, 1.0);    // 蓬莱 / 天机 白玉云纹仙砖
          } else if (lum < 0.17) {
            tile = vec2(2.0, 1.0);    // 天工黑铁铆钉砖 / 剑冢玄砖
          }
          // 像素格对齐 + 0.5 纹素保护，100% 杜绝图集接缝渗色
          vec2 uvPlane = abs(vWNorm.y) < 0.72
            ? (abs(vWNorm.x) > abs(vWNorm.z) ? vWPos.zy : vWPos.xy) * 0.42
            : vWPos.xz * 0.46;
          vec2 luv = fract(uvPlane);
          luv = (floor(luv * 64.0) + 0.5) / 64.0;
          // Canvas Y 轴向下而 WebGL UV Y 轴向上，翻转行号以准确对应图集
          vec2 atlasUv = vec2((tile.x + luv.x) * 0.25, ((1.0 - tile.y) + luv.y) * 0.5);
          vec3 mulCol = texture2D(uTileMul, atlasUv).rgb;
          vec4 accCol = texture2D(uTileAcc, atlasUv);
          diffuseColor.rgb *= mix(vec3(1.0), mulCol * 1.06, 0.88);
          diffuseColor.rgb = mix(diffuseColor.rgb, accCol.rgb, accCol.a * 0.72);
        }
      `);
  };
  mat.customProgramCacheKey = () => "jt_terrain_pixel_v12";
  _terrainMat = mat;
  return mat;
}

export function getPropPixelMat() {
  if (_propMat) return _propMat;
  const propTex = buildPropAtlas();
  const mat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: gradTex });
  mat.userData.sharedMat = true;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uPropTex = { value: propTex };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWPos;\nvarying vec3 vWNorm;")
      .replace("#include <worldpos_vertex>", `
        #include <worldpos_vertex>
        vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vWNorm = normalize(mat3(modelMatrix) * objectNormal);
      `);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `
        #include <common>
        uniform sampler2D uPropTex;
        varying vec3 vWPos;
        varying vec3 vWNorm;
      `)
      .replace("#include <color_fragment>", `
        #include <color_fragment>
        {
          vec3 c = diffuseColor.rgb;
          float cMax = max(c.r, max(c.g, c.b));
          float cMin = min(c.r, min(c.g, c.b));
          float sat = cMax - cMin;
          float lum = dot(c, vec3(0.299, 0.587, 0.114));
          vec3 an = abs(vWNorm);
          bool isTop = an.y > 0.48;

          // 按颜色与朝向自动择取手绘像素建筑肌理
          vec2 tile = vec2(3.0, 0.0); // 默认 (3,0) 条石砌墙
          float scale = 0.58;
          float strength = 0.72;

          if (isTop && (c.b > c.r * 1.02 && lum < 0.24 || (c.r > c.g * 1.35 && lum < 0.25))) {
            tile = vec2(0.0, 0.0); scale = 0.72; strength = 0.88; // 中式青黑/朱红瓦楞屋檐
          } else if (lum > 0.50 && sat < 0.18) {
            tile = vec2(1.0, 0.0); scale = 0.45; strength = 0.55; // 暖白夯土灰泥墙
          } else if (c.r > c.g * 1.10 && c.g > c.b * 1.08 && lum < 0.35) {
            tile = vec2(2.0, 0.0); scale = 0.65; strength = 0.76; // 原木木纹与树皮
          } else if (sat > 0.22 && lum > 0.15) {
            tile = vec2(0.0, 1.0); scale = 0.78; strength = 0.62; // 货摊织布与旌旗
          } else if (lum < 0.14) {
            tile = vec2(1.0, 1.0); scale = 0.72; strength = 0.74; // 冷铁铆钉与重器
          }

          vec2 pUv = isTop ? vWPos.xz : (an.x > an.z ? vWPos.zy : vWPos.xy);
          vec2 luv = fract(pUv * scale);
          luv = (floor(luv * 64.0) + 0.5) / 64.0;
          vec2 atlasUv = vec2((tile.x + luv.x) * 0.25, ((1.0 - tile.y) + luv.y) * 0.5);
          vec3 detail = texture2D(uPropTex, atlasUv).rgb;
          diffuseColor.rgb *= mix(vec3(1.0), detail * 1.06, strength);
        }
      `);
  };
  mat.customProgramCacheKey = () => "jt_prop_pixel_v12";
  _propMat = mat;
  return mat;
}

export function getTreeCrownMat() {
  if (_crownMat) return _crownMat;
  const tex = buildTreeCrownAtlas();
  // alphaTest: 0.5 + depthWrite: true：真实写入深度缓冲，保证主角藏身树后 100% 触发遮挡剪影！
  const mat = new THREE.MeshToonMaterial({
    map: tex,
    vertexColors: true,
    gradientMap: gradTex,
    alphaTest: 0.5,
    transparent: false,
    depthWrite: true,
    side: THREE.DoubleSide
  });
  mat.userData.sharedMat = true;
  _crownMat = mat;
  return mat;
}

function getTreeShadowMat() {
  if (_shadowMat) return _shadowMat;
  const tex = buildShadowTex();
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    vertexColors: true,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  });
  mat.userData.sharedMat = true;
  _shadowMat = mat;
  return mat;
}

function getLanternHaloMat() {
  if (_haloMat) return _haloMat;
  const tex = buildHaloTex();
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    vertexColors: true,
    transparent: true,
    opacity: 0.62,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  mat.userData.sharedMat = true;
  _haloMat = mat;
  return mat;
}

/* ============================================================================
 * 5. VB.extras 合批构建器：树冠 + 地面柔和树荫 + 灯笼暖光晕（每类仅 1 DrawCall）
 * ========================================================================== */
const CROWN_SLOT = { broad: 0, peach: 1, pine: 2, bamboo: 3 };
const _cTmp = new THREE.Color(), _mTmp = new THREE.Matrix4(), _qTmp = new THREE.Quaternion(), _eTmp = new THREE.Euler();
const _pTmp = new THREE.Vector3(), _sTmp = new THREE.Vector3();

function attachVBExtras(parentMesh, extras, castShadow) {
  const crowns = [], shadows = [], halos = [];
  for (const ex of extras) {
    if (ex.type === "crown") crowns.push(ex);
    else if (ex.type === "shadow") shadows.push(ex);
    else if (ex.type === "halo") halos.push(ex);
  }

  // 1) 合并所有手绘圆润像素树冠（14 边紧贴圆盘，面向正交镜头略微仰倾，无透明方框伪影）
  if (crowns.length) {
    const geos = [];
    for (const cr of crowns) {
      const slot = CROWN_SLOT[cr.kind] ?? 0;
      const g = new THREE.CircleGeometry(cr.r, 14);
      // 映射 UV 到图集 4 格中的对应格子，并留 0.5px 内边距防边缘渗色
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        let u = uv.getX(i), v = uv.getY(i);
        if (cr.flip) u = 1 - u;
        u = 0.015 + u * 0.97;
        v = 0.015 + v * 0.97;
        uv.setXY(i, (slot + u) * 0.25, v);
      }
      _eTmp.set(-0.34, CAM_YAW, 0, "YXZ");
      _qTmp.setFromEuler(_eTmp);
      _mTmp.compose(_pTmp.set(cr.x, cr.y, cr.z), _qTmp, _sTmp.set(1, cr.sy || 0.92, 1));
      g.applyMatrix4(_mTmp);
      const nonIdx = g.index ? g.toNonIndexed() : g;
      if (nonIdx !== g) g.dispose();
      const n = nonIdx.attributes.position.count;
      const cols = new Float32Array(n * 3);
      _cTmp.set(cr.tint || 0xffffff);
      for (let i = 0; i < n; i++) { cols[i * 3] = _cTmp.r; cols[i * 3 + 1] = _cTmp.g; cols[i * 3 + 2] = _cTmp.b; }
      nonIdx.setAttribute("color", new THREE.BufferAttribute(cols, 3));
      geos.push(nonIdx);
    }
    const merged = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    const cm = new THREE.Mesh(merged, getTreeCrownMat());
    cm.castShadow = !!castShadow;
    cm.receiveShadow = true;
    parentMesh.add(cm);
  }

  // 2) 合并所有柔和地面椭圆树荫（挂 LAYER_FX，贴地不触发描边）
  if (shadows.length) {
    const geos = [];
    for (const sh of shadows) {
      const g = new THREE.PlaneGeometry(sh.rx * 2, sh.rz * 2);
      g.rotateX(-Math.PI / 2);
      g.translate(sh.x, sh.y, sh.z);
      const nonIdx = g.index ? g.toNonIndexed() : g;
      if (nonIdx !== g) g.dispose();
      const n = nonIdx.attributes.position.count;
      const cols = new Float32Array(n * 3);
      const k = Math.min(1, Math.max(0.25, (sh.opacity || 0.36) * 2.2));
      for (let i = 0; i < n; i++) { cols[i * 3] = k; cols[i * 3 + 1] = k; cols[i * 3 + 2] = k; }
      nonIdx.setAttribute("color", new THREE.BufferAttribute(cols, 3));
      geos.push(nonIdx);
    }
    const merged = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    const sm = new THREE.Mesh(merged, getTreeShadowMat());
    sm.layers.set(LAYER_FX);
    parentMesh.add(sm);
  }

  // 3) 合并灯笼暖光晕（面向相机，挂 LAYER_FX）
  if (halos.length) {
    const geos = [];
    for (const hl of halos) {
      const g = new THREE.PlaneGeometry(hl.r * 2, hl.r * 2);
      _eTmp.set(-0.68, CAM_YAW, 0, "YXZ");
      _qTmp.setFromEuler(_eTmp);
      _mTmp.compose(_pTmp.set(hl.x, hl.y, hl.z), _qTmp, _sTmp.set(1, 1, 1));
      g.applyMatrix4(_mTmp);
      const nonIdx = g.index ? g.toNonIndexed() : g;
      if (nonIdx !== g) g.dispose();
      const n = nonIdx.attributes.position.count;
      const cols = new Float32Array(n * 3);
      _cTmp.set(hl.color || 0xffaa44);
      for (let i = 0; i < n; i++) { cols[i * 3] = _cTmp.r; cols[i * 3 + 1] = _cTmp.g; cols[i * 3 + 2] = _cTmp.b; }
      nonIdx.setAttribute("color", new THREE.BufferAttribute(cols, 3));
      geos.push(nonIdx);
    }
    const merged = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    const hm = new THREE.Mesh(merged, getLanternHaloMat());
    hm.layers.set(LAYER_FX);
    parentMesh.add(hm);
  }
}

/* ============================================================================
 * 6. 动态滚动手绘像素水波材质（溪流 / 东海蓬莱 / 天机玉渠）
 * ========================================================================== */
const WATER_PRESETS = {
  stream: { deep: [0.16, 0.56, 0.68], mid: [0.24, 0.72, 0.80], foam: [0.88, 0.99, 1.0], alpha: 0.88, speed: 1.65, scale: 3.4 },
  sea:    { deep: [0.14, 0.48, 0.66], mid: [0.22, 0.66, 0.78], foam: [0.86, 0.98, 1.0], alpha: 0.90, speed: 0.75, scale: 2.2 },
  pool:   { deep: [0.18, 0.62, 0.76], mid: [0.34, 0.82, 0.90], foam: [0.92, 1.00, 1.0], alpha: 0.76, speed: 0.55, scale: 3.0 }
};

export function createPixelWaterMat(kind = "stream") {
  const p = WATER_PRESETS[kind] || WATER_PRESETS.stream;
  return new THREE.ShaderMaterial({
    uniforms: {
      t: { value: 0 },
      uDeep: { value: new THREE.Vector3(...p.deep) },
      uMid: { value: new THREE.Vector3(...p.mid) },
      uFoam: { value: new THREE.Vector3(...p.foam) },
      uAlpha: { value: p.alpha },
      uSpeed: { value: p.speed },
      uScale: { value: p.scale }
    },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec3 wp;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        wp = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: `
      uniform float t, uAlpha, uSpeed, uScale;
      uniform vec3 uDeep, uMid, uFoam;
      varying vec3 wp;
      float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        // 像素网格锁定的手绘双层交错碧波纹 + 碎亮白浪花点
        vec2 g1 = floor(vec2(wp.x * uScale - t * uSpeed * 1.4, wp.z * uScale + sin(wp.x * 0.5 + t * 0.9) * 0.65));
        vec2 g2 = floor(vec2(wp.x * uScale * 0.65 + t * uSpeed * 0.45, wp.z * uScale * 1.25 - t * uSpeed * 0.35));
        float waveBand = sin(g1.x * 0.42 + g1.y * 0.65) * 0.5 + 0.5;
        float n1 = hash2(g1);
        float n2 = hash2(g2);
        vec3 col = mix(uDeep, uMid, step(0.46, waveBand * 0.68 + n1 * 0.32));
        // 手绘白色横向细浪条与闪烁高光像素
        float crest = step(0.86, sin(g1.x * 0.25 + g1.y * 1.15) * 0.5 + 0.5) * step(0.62, n2);
        float sparkle = step(0.955, hash2(floor(vec2(wp.x * 3.0 - t * uSpeed * 2.1, wp.z * 4.5 + floor(t * 2.0)))));
        col = mix(col, uFoam, clamp(crest * 0.65 + sparkle, 0.0, 1.0));
        gl_FragColor = vec4(col, uAlpha);
      }
    `
  });
}

// 立即把建筑像素材质与树冠/树荫/光晕合批钩子注册到 gfx.js 的 VB.mesh()
registerPixelHooks({
  propMat: getPropPixelMat(),
  attachExtras: attachVBExtras
});
