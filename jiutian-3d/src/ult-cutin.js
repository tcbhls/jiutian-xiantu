// 所有必杀共用演出时钟，不向战斗定时器注入延时；取消、切图和后台切换即时复位。
import { ZIWEI_LINES } from "./ziwei-lines.js";
import { portraitUrl } from "./portrait.js";
import { createArcHud } from "./combat-hud.js";
import { createFoliage } from "./world-foliage.js";
import { getGfxStyle, setGfxStyle } from "./gfx.js";

// assets/cutin/ 构建期内联登记可用短片；优先匹配精确片名，再按招牌必杀别名与道侣通用合击背景回退。
const CLIPS = typeof __CUTIN_CLIPS__ === "undefined" ? {} : __CUTIN_CLIPS__;
const CLIP_ALIAS = {
  w_ruyi_6: "ruyi_6",
  w_wuya_box: "wuya_e",
  w_bihai: "bihai_e",
  w_longhun_staff: "longhun_e",
  w_xuelian: "xuelian_e"
};
const MODE = "jt3d.cutin.mode";
const SOULS = { ay: "阿萤", ycs: "云裳", gqh: "顾青禾", lsn: "柳三娘", jsh: "纪霜", jxm: "季小满", zfy: "祝绯烟" };
const GATES = { "金丹": "jindan", "元婴": "yuanying", "化神": "huashen" };
const BOSS_LOOK = { boss: "boss", shenmo: "sm", hanchong_boss: "hc", syq_boss: "syq", lpp_boss: "lpp", licang: "licang", blood_lord: "blood_lord" };
const OPTIONS = { full: "完整演出", simple: "精简闪切", off: "关闭" };

// 不同必杀类别与招牌神兵的国风专属色调方案（强调高对比墨底 + 鎏金锋刃 + 不刺眼暗雅氛围）
const KIND_THEME = {
  bond:   { accent: "#9bf7e4", glow: "#ffe09a", deep: "#10282c", mid: "#1c4347", glyph: "同" },
  weapon: { accent: "#ffd478", glow: "#ffae54", deep: "#17141e", mid: "#2e2438", glyph: "奥" },
  gate:   { accent: "#d8b2ff", glow: "#ffe89e", deep: "#171228", mid: "#332252", glyph: "劫" },
  boss:   { accent: "#ff7258", glow: "#ffb46a", deep: "#1b0d12", mid: "#3e161d", glyph: "煞" }
};
const KEY_THEME = {
  w_ruyi_6:        { accent: "#ffdf78", glow: "#c98eff", deep: "#180f26", mid: "#3b1f5c", glyph: "镇" },
  w_ruyi_5:        { accent: "#ffb860", glow: "#ff6e3a", deep: "#1d100c", mid: "#472114", glyph: "齐" },
  w_wuya_box:      { accent: "#ffe086", glow: "#80d6ff", deep: "#101624", mid: "#243452", glyph: "墟" },
  w_bihai:         { accent: "#74f2ff", glow: "#e6faff", deep: "#0a1c28", mid: "#14425c", glyph: "月" },
  w_longhun_staff: { accent: "#c8a4ff", glow: "#7ee0ff", deep: "#111229", mid: "#2b2458", glyph: "龙" },
  w_xuelian:       { accent: "#ff6688", glow: "#ffce7a", deep: "#200b14", mid: "#4e1428", glyph: "莲" },
  w_qingming:      { accent: "#6cf4be", glow: "#b8ffee", deep: "#0c1e1d", mid: "#153d3b", glyph: "冥" },
  w_likun_saber:   { accent: "#ff7b54", glow: "#ffd278", deep: "#1d0f12", mid: "#441c1d", glyph: "岳" }
};

const CSS = `
#jt-cut{position:absolute;inset:0;z-index:58;pointer-events:none;overflow:hidden;isolation:isolate;
  display:flex;align-items:center;justify-content:center;
  background:radial-gradient(ellipse at 50% 50%,rgba(6,8,14,.18),rgba(4,6,12,.58) 82%);
  animation:jt-mist var(--life) linear both}
#jt-cut .slash-flash{position:absolute;left:-10%;width:120%;height:1.1vmin;top:50%;transform:rotate(-5.2deg);
  background:linear-gradient(90deg,transparent,var(--accent) 26%,#fffef2 50%,var(--glow) 76%,transparent);
  box-shadow:0 0 2.6vmin var(--accent),0 0 5vmin var(--glow);
  animation:jt-cutflash var(--life) cubic-bezier(.16,.84,.22,1) both}
#jt-cut .blade{position:relative;width:110%;flex-shrink:0;height:44vmin;transform:rotate(-5.2deg);
  background:linear-gradient(108deg,#5e3a19,var(--accent) 24%,#fff8d4 46%,var(--glow) 64%,var(--accent) 84%,#5e3a19);
  clip-path:polygon(0 6%,18% 2%,11% 4.5%,48% 0,98% 2.5%,82% 4.5%,100% 3%,100% 90%,58% 99%,81% 94%,24% 99.5%,0 96.5%);
  box-shadow:0 0 4.5vmin rgba(0,0,0,.78);
  animation:jt-slash var(--life) cubic-bezier(.18,.84,.28,1) both}
#jt-cut .ink{position:absolute;inset:1.15vmin 0 1.85vmin;overflow:hidden;
  background:
    radial-gradient(ellipse at 26% 48%,color-mix(in srgb,var(--mid) 88%,transparent),transparent 58%),
    radial-gradient(ellipse at 74% 52%,color-mix(in srgb,var(--accent) 22%,transparent),transparent 60%),
    linear-gradient(96deg,var(--deep),var(--mid) 46%,#090c14);
  box-shadow:inset 0 .45vmin 0 rgba(255,246,204,.55),inset 0 -.45vmin 0 rgba(255,220,140,.4),inset 0 0 6vmin rgba(0,0,0,.68)}
#jt-cut .ink:before{content:"";position:absolute;inset:-8% -20%;
  background:
    repeating-linear-gradient(112deg,transparent 0 12%,rgba(255,244,196,.09) 13%,transparent 14.2% 24%),
    repeating-linear-gradient(112deg,transparent 0 27%,color-mix(in srgb,var(--accent) 16%,transparent) 28%,transparent 29.5% 44%);
  animation:jt-sweep var(--life) ease-out both;z-index:2}
#jt-cut .ink:after{content:"";position:absolute;inset:0;z-index:2;
  background:linear-gradient(90deg,rgba(8,10,16,.72) 0%,rgba(8,10,16,.12) 26%,rgba(8,10,16,.08) 58%,rgba(8,10,16,.84) 90%);
  pointer-events:none}
#jt-cut video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:1;
  opacity:.86;filter:contrast(1.1) saturate(1.14) brightness(.94);
  -webkit-mask-image:linear-gradient(90deg,rgba(0,0,0,.35) 0%,#000 18%,#000 72%,rgba(0,0,0,.42) 100%);
  mask-image:linear-gradient(90deg,rgba(0,0,0,.35) 0%,#000 18%,#000 72%,rgba(0,0,0,.42) 100%)}
#jt-cut .moon{position:absolute;left:10%;top:-7vmin;width:52vmin;height:52vmin;border-radius:50%;z-index:2;
  border:.48vmin solid color-mix(in srgb,var(--accent) 78%,transparent);
  box-shadow:0 0 0 1.4vmin rgba(255,236,166,.12),inset 0 0 7vmin color-mix(in srgb,var(--accent) 24%,transparent);
  opacity:.64;animation:jt-spin 9s linear infinite}
#jt-cut .moon:before{content:"";position:absolute;inset:2.2vmin;border-radius:50%;
  border:.25vmin dashed color-mix(in srgb,var(--glow) 68%,transparent)}
#jt-cut .moon:after{content:"";position:absolute;inset:6.4vmin;border-radius:50%;
  border:.2vmin solid rgba(255,246,204,.28)}
#jt-cut .seals{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;
  font:900 26vmin KaiTi,STKaiti,"Kaiti SC",serif;color:var(--accent);opacity:.26;
  text-shadow:0 0 3vmin var(--accent);transform:rotate(6deg)}
#jt-cut .figure{position:absolute;left:5.5%;top:-8.5vmin;height:78vmin;width:41%;z-index:4;
  object-fit:contain;object-position:50% 0;image-rendering:pixelated;
  filter:drop-shadow(.65vmin .45vmin 0 rgba(10,8,12,.85)) drop-shadow(-0.4vmin 0 1.6vmin color-mix(in srgb,var(--accent) 48%,transparent));
  animation:jt-figure var(--life) cubic-bezier(.16,.88,.22,1) both}
#jt-cut .figure.ghost{z-index:3;opacity:.42;
  filter:brightness(1.35) sepia(.45) drop-shadow(0 0 2.2vmin var(--accent));
  animation:jt-ghost var(--life) cubic-bezier(.16,.88,.22,1) both}
#jt-cut .eye{position:absolute;left:13.5%;top:40%;width:25%;height:.58vmin;z-index:5;
  box-shadow:0 0 1.8vmin var(--accent),0 0 3.2vmin #ffffff;
  background:linear-gradient(90deg,transparent,var(--accent) 26%,#ffffff 50%,var(--accent) 74%,transparent);
  animation:jt-eye var(--life) ease-out both}
#jt-cut .eye:before,#jt-cut .eye:after{content:"";position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);
  background:linear-gradient(180deg,transparent,#ffffff 50%,transparent);box-shadow:0 0 1.4vmin var(--accent)}
#jt-cut .eye:before{width:.45vmin;height:7.2vmin}
#jt-cut .eye:after{width:2.6vmin;height:2.6vmin;border-radius:50%;
  background:radial-gradient(circle,#ffffff 0%,var(--accent) 48%,transparent 76%)}
#jt-cut .script{position:absolute;right:7.5%;top:50%;z-index:6;text-align:right;line-height:1.18;max-width:56%;
  animation:jt-script var(--life) cubic-bezier(.14,.88,.2,1) both}
#jt-cut .subrow{display:flex;align-items:center;justify-content:flex-end;gap:1.1vmin;margin-bottom:.75vmin}
#jt-cut .subrow:before{content:"";width:7.5vmin;height:1px;background:linear-gradient(90deg,transparent,var(--accent))}
#jt-cut small{display:block;font:2.95vmin "Fusion Pixel",serif;color:var(--accent);letter-spacing:.26em;
  text-shadow:0 2px 6px rgba(6,8,14,.92)}
#jt-cut .title-row{display:inline-flex;align-items:center;justify-content:flex-end;gap:1.45vmin}
#jt-cut .seal{display:inline-flex;align-items:center;justify-content:center;writing-mode:vertical-rl;
  letter-spacing:.14em;padding:.45em .26em;border-radius:2px;flex:none;
  background:linear-gradient(165deg,#b82c22,#861c16);color:#ffebd0;
  border:1.5px solid #f0a489;outline:1px solid #59110d;outline-offset:-3.5px;
  font:700 2.05vmin KaiTi,STKaiti,"Kaiti SC",serif;
  box-shadow:0 .35vmin 1.2vmin rgba(0,0,0,.62),inset 0 0 .8vmin rgba(255,214,158,.24)}
#jt-cut strong{font:italic 900 min(9.8vmin,var(--font)) KaiTi,STKaiti,"Kaiti SC",serif;
  color:#fff5d6;letter-spacing:-.04em;
  text-shadow:.42vmin .48vmin 0 #4d1f14,.72vmin .82vmin 0 rgba(8,6,8,.88),0 0 2.4vmin color-mix(in srgb,var(--accent) 55%,transparent)}
#jt-cut .rule{height:2px;margin:.85vmin 0 .8vmin auto;width:88%;
  background:linear-gradient(90deg,transparent,var(--accent) 45%,#fff8d4 85%,var(--glow))}
#jt-cut .verse{display:block;font:italic 3.45vmin KaiTi,STKaiti,"Kaiti SC",serif;color:#fff0cc;
  letter-spacing:.14em;text-shadow:0 2px 6px rgba(6,6,10,.96),0 0 1.4vmin rgba(0,0,0,.8)}
#jt-cut .verse:empty{display:none}
#jt-cut .glints{position:absolute;inset:0;z-index:5;animation:jt-sweep var(--life) ease-out both}
#jt-cut .glints i{position:absolute;height:.28vmin;width:8.5%;
  background:linear-gradient(90deg,transparent,var(--accent) 82%,#ffffff);
  box-shadow:0 0 .8vmin var(--accent)}
#jt-cut .glints i.spark{width:.95vmin;height:.95vmin;transform:rotate(45deg);
  background:radial-gradient(circle,#ffffff,var(--glow) 65%,transparent)}
@media (orientation:portrait) {
  #jt-cut .blade{height:48vmin}
  #jt-cut .figure{left:-8%;width:58%;top:-3vmin}
  #jt-cut .moon{left:-4%}
  #jt-cut .eye{left:4%;width:30%}
  #jt-cut .script{right:5.5%;max-width:64%}
}
@keyframes jt-mist{0%,100%{opacity:0}6%,84%{opacity:1}}
@keyframes jt-cutflash{0%{opacity:0;transform:rotate(-5.2deg) scaleX(.05)}7%{opacity:1;transform:rotate(-5.2deg) scaleX(1.04)}
  20%{opacity:0;transform:rotate(-5.2deg) scaleX(1.12)}100%{opacity:0}}
@keyframes jt-slash{0%{transform:rotate(-5.2deg) scaleY(.02) translateX(-100%)}9%{transform:rotate(-5.2deg) scaleY(.045) translateX(0)}
  24%,80%{transform:rotate(-5.2deg) scaleY(1) translateX(0)}100%{transform:rotate(-5.2deg) scaleY(.04) translateX(72%)}}
@keyframes jt-figure{0%,6%{transform:translateX(-88%) scale(1.06);opacity:0}23%{transform:translateX(-1%) scale(1);opacity:1}
  84%{transform:translateX(4%) scale(1);opacity:1}100%{transform:translateX(10%) scale(1.02);opacity:0}}
@keyframes jt-ghost{0%,9%{transform:translateX(-110%) scale(1.08);opacity:0}27%{transform:translateX(-6%) scale(1.02);opacity:.44}
  58%,100%{transform:translateX(12%) scale(1.04);opacity:0}}
@keyframes jt-script{0%,8%{transform:translate(68%,-50%) skewX(-8deg);opacity:0}23%,84%{transform:translate(0,-50%) skewX(0deg);opacity:1}
  100%{transform:translate(-9%,-50%);opacity:0}}
@keyframes jt-eye{0%,19%,54%,100%{opacity:0;transform:scaleX(.08)}30%{opacity:1;transform:scaleX(1.48)}39%{opacity:.78;transform:scaleX(.92)}}
@keyframes jt-sweep{from{transform:translateX(-58%)}to{transform:translateX(52%)}}
@keyframes jt-spin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}
@media(prefers-reduced-motion:reduce){#jt-cut .glints,#jt-cut .eye,#jt-cut .slash-flash,#jt-cut .figure.ghost{display:none}
 #jt-cut .blade,#jt-cut .figure,#jt-cut .script,#jt-cut .ink:before,#jt-cut .moon{animation:none}#jt-cut .script{transform:translateY(-50%)}}
`;

// 题词与台词可独立润色，招式实名始终取自本次实际施放的技能。
function inscription(kind, key) {
  const lines = ZIWEI_LINES.cutinTitles;
  if (kind === "bond") return lines?.companions?.[key.slice(5)];
  if (kind === "gate") return lines?.tribulation?.[key.slice(5)];
  if (kind === "boss") return lines?.bosses?.[key.slice(5)];
  if (key.startsWith("w_ruyi_")) return lines?.ruyi?.["stage" + key.slice(7)];
  return lines?.weapons?.[key];
}

// 解析该招式对应的包内 Veo 动态短片（仅返回打包时已确认存在的片源）
function resolveClip(kind, key) {
  if (CLIPS[key]) return CLIPS[key];
  const alias = CLIP_ALIAS[key];
  if (alias && CLIPS[alias]) return CLIPS[alias];
  if (kind === "bond" && CLIPS.bond_joint) return CLIPS.bond_joint;
  return null;
}

function makeBanner(kind, key, title, subtitle, look, life, words) {
  const theme = KEY_THEME[key] || KIND_THEME[kind] || KIND_THEME.weapon;
  const e = document.createElement("div");
  e.id = "jt-cut";
  e.setAttribute("aria-hidden", "true");
  e.style.setProperty("--accent", theme.accent);
  e.style.setProperty("--glow", theme.glow);
  e.style.setProperty("--deep", theme.deep);
  e.style.setProperty("--mid", theme.mid);
  e.style.setProperty("--life", life + "s");
  e.style.setProperty("--font", Math.min(9.8, 48 / Math.max(1, title.length)) + "vw");
  e.innerHTML =
    '<div class="slash-flash"></div>' +
    '<div class="blade"><div class="ink">' +
      '<div class="moon"><div class="seals"></div></div>' +
      '<div class="glints"></div>' +
      '<div class="script">' +
        '<div class="subrow"><small></small></div>' +
        '<div class="title-row"><span class="seal"></span><strong></strong></div>' +
        '<div class="rule"></div>' +
        '<span class="verse"></span>' +
      '</div>' +
    '</div></div>';

  const ink = e.querySelector(".ink"), glints = ink.querySelector(".glints");
  const sealDefault = { bond: "同心", weapon: "奥义", gate: "破境", boss: "魔变" }[kind];
  ink.querySelector(".seal").textContent = words?.seal || sealDefault;
  ink.querySelector(".verse").textContent = words?.line || "";
  ink.querySelector("strong").textContent = title;
  ink.querySelector("small").textContent = subtitle;
  ink.querySelector(".seals").textContent = theme.glyph;

  const url = portraitUrl(look);
  if (url) {
    const ghost = new Image(), fig = new Image(), eye = document.createElement("span");
    ghost.className = "figure ghost"; ghost.src = url; ghost.alt = "";
    fig.className = "figure"; fig.src = url; fig.alt = "";
    eye.className = "eye";
    glints.before(ghost, fig, eye);
  }
  for (let n = 0; n < 24; n++) {
    const spark = document.createElement("i");
    if (n % 4 === 0) spark.className = "spark";
    spark.style.cssText =
      "left:" + ((n * 37) % 113 - 7) + "%;top:" + ((n * 67) % 94 + 3) + "%;opacity:" + ((n % 4) + 1) * 0.22;
    glints.append(spark);
  }
  return e;
}

export function createCutin(G) {
  let mode = "simple", active = null, rendering = true, lastKey = "";
  try {
    const m = localStorage.getItem(MODE);
    if (Object.hasOwn(OPTIONS, m)) mode = m;
  } catch {}
  const sheet = document.createElement("style");
  sheet.textContent = CSS;
  document.head.append(sheet);
  const arc = createArcHud(G), field = createFoliage(G);
  const skip = () => stop();

  function stop() {
    if (!active) return;
    const { el, video } = active;
    active = null;
    window.removeEventListener("pointerdown", skip, true);
    if (video) {
      video.onerror = null;
      video.pause();
      video.removeAttribute("src");
      video.load();
    }
    el.remove();
    G.gfx.setFocus(1);
  }
  function reset() { stop(); arc.reset(); lastKey = ""; }
  document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); });
  window.addEventListener("pagehide", stop);

  function setMode(next) {
    if (!Object.hasOwn(OPTIONS, next)) return;
    stop();
    mode = next;
    try { localStorage.setItem(MODE, mode); } catch {}
  }

  // 画面风格切换：即时重建分辨率与主角模型；地图 NPC 在下次进图时按新风格生成
  function switchStyle(next) {
    if (getGfxStyle() === next) return;
    setGfxStyle(next);
    G.gfx.resize();
    G.refreshHeroLook?.();
    G.ui.toast(next === "hd" ? "已切换为高清 3D 画面" : "已切换为复古像素画面");
  }
  function settings(acts, reopen) {
    const select = (text, selected, fn, tip = "") => {
      const n = acts.push(() => { fn(); reopen(); }) - 1;
      return '<button class="op' + (selected ? ' on' : '') + '" data-i="' + n + '"' +
        (tip ? ' title="' + tip + '"' : '') + ' aria-pressed="' + selected + '">' + text + '</button>';
    };
    const choices = Object.entries(OPTIONS).map(([k, n]) => select(n, mode === k, () => setMode(k)));
    const fm = field.mode(), gs = getGfxStyle();
    return '<p><b>必杀特写</b> · 点击画面可跳过</p><div class="row">' + choices.join("") + '</div>' +
      '<div class="li"><div><b>地被画质</b><br><small>精致 1200 株 · 流畅 400 株 · 关闭</small></div><div>' +
      select("精致", fm === "high", () => field.quality("high"), "精致 (1200株)") +
      select("流畅", fm === "low", () => field.quality("low"), "流畅 (400株)") +
      select("关闭", fm === "off", () => field.quality("off"), "关闭风吹草海") +
      '</div></div>' +
      '<div class="li"><div><b>画面风格</b><br><small>高清 3D 骨骼换装 · 复古像素精灵</small></div><div>' +
      select("高清3D", gs === "hd", () => switchStyle("hd"), "类王者荣耀高清 3D 卡通渲染（默认）") +
      select("复古像素", gs === "pixel", () => switchStyle("pixel"), "低分辨率像素描边 + 2.5D 像素精灵") +
      '</div></div>';
  }

  function show(kind, key, title, subtitle, look, manual = false) {
    lastKey = key;
    if (mode === "off" || !G.isPlay() || G.P.dead || (!manual && document.hidden)) return false;
    // 无渲染模拟和自动化回归仍经过同一触发点，但不参与时间缩放。
    if (!manual && (!rendering || window.__jt?.paused || navigator.webdriver || /HeadlessChrome/.test(navigator.userAgent))) return false;
    if (!manual && (G.ui.dlgOpen || G.ui.panelOpen)) return false;
    // 连续触发不叠时停；同帧的首领觉醒不盖住玩家刚释放的必杀。
    if (active && kind === "boss" && active.t < 0.56) return false;
    const frozen = active && active.t < 0.45;
    stop();
    const clip = mode === "full" ? resolveClip(kind, key) : null;
    const life = clip ? 1.68 : mode === "full" ? 1.12 : 0.84;
    const el = makeBanner(kind, key, title, subtitle, look, life, inscription(kind, key));
    el.dataset.key = key;
    const shot = active = { el, life, t: 0, freeze: frozen ? 0 : 0.14, video: null };
    document.getElementById("ui").append(el);
    window.addEventListener("pointerdown", skip, true);
    if (clip) {
      const video = shot.video = document.createElement("video");
      video.muted = true;
      video.playsInline = true;
      video.preload = "auto";
      video.setAttribute("muted", "");
      video.setAttribute("playsinline", "");
      const fallback = () => {
        if (active !== shot) return;
        video.onerror = null;
        video.remove();
        shot.life = 1.12;
        el.style.setProperty("--life", "1.12s");
      };
      video.onerror = fallback;
      el.querySelector(".ink").prepend(video);
      video.src = clip;
      try { video.play()?.catch(fallback); } catch { fallback(); }
    }
    return true;
  }

  function frame(dt, draw) {
    rendering = !!draw;
    if (!active) return dt;
    if (!draw || G.ui.dlgOpen || G.ui.panelOpen || G.P.dead || !G.isPlay()) { stop(); return dt; }
    const s = active;
    s.t += dt;
    if (s.t >= s.life) { stop(); return dt; }
    const p = s.t / s.life;
    G.gfx.setFocus(1 + 0.092 * Math.min(1, p / 0.19) * Math.pow(1 - p, 1.45));
    const frozen = Math.min(s.freeze, dt);
    s.freeze -= frozen;
    // 保留极小正步长，避免角色速度按帧时长求商时出现无穷值。
    return dt - frozen * 0.991;
  }

  function draw(dt, visible) {
    if (!visible) return;
    field.update(dt);
    arc.draw(dt);
  }

  const hero = () => G.S?.sect?.joined ? "hero_sect" : "hero";
  function weapon(title) {
    const s = G.S, rod = s.eq.w === "w_ruyi";
    if (rod && s.ruyi < 5) return false;
    return show("weapon", rod ? "w_ruyi_" + s.ruyi : s.eq.w, title, "神兵器灵", hero());
  }

  return {
    frame, draw, reset, settings, weapon, skip,
    bond: (id, title) => show("bond", "bond_" + id, title, (SOULS[id] || "道侣") + " · 同心合击", id),
    boss: f => f.d.boss && !f.duel && show("boss", "boss_" + f.kind, f.d.n, "煞气觉醒", BOSS_LOOK[f.kind]),
    tribulation: gate => show("gate", "gate_" + GATES[gate], gate + "已成", "雷劫 · 破境", hero()),
    preview: (kind = "weapon", key = "w_ruyi_6", name = "九转定海·万钧神珍") =>
      show(kind, key, name, kind === "bond" ? (SOULS[key.slice(5)] || "道侣") + " · 同心合击" : kind === "gate" ? "雷劫 · 破境" : kind === "boss" ? "煞气觉醒" : "神兵器灵",
        kind === "bond" ? key.slice(5) : hero(), true),
    state: () => ({ mode, lastKey, active: !!active, high: field.high(), foliageMode: field.mode() })
  };
}
