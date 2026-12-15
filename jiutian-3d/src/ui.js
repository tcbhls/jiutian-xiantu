// 界面：状态栏、任务、世界标签与飘字、对话框、面板、标题。DOM 实现，像素字体。
import { sfx } from "./audio.js";

const $ = (s) => document.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

export class UI {
  constructor(gfx) {
    this.gfx = gfx; this.labels = []; this.v = { x: 0, y: 0, z: 0 };
    this.world = $("#world"); this.dlg = $("#dlg"); this.mask = $("#mask"); this.panel = $("#panel");
    this.dlgOpen = false; this.panelOpen = false; this._zoneT = null;
    this.rescale(); addEventListener("resize", () => this.rescale());
    this._initLandscape();
    this.dlg.addEventListener("click", (e) => { if (e.target.closest(".op")) return; this.advance(); e.preventDefault(); });
    // 对话头像：portraitFor(说话人) → 高清立绘 { sprite, img, ... } 或 3D 三帧 { idle, talk, blink }
    this.portraitFor = null; this._face = null; this._faceK = ""; this._heroFace = null;
    this.faceBox = this.dlg.querySelector(".face"); this.faceCv = this.faceBox.querySelector("canvas");
    setInterval(() => { if (!this.dlgOpen || !this._face || this._face.sprite || this._typing) return; if (this._faceK === "blink") this._drawFace("idle"); else if (Math.random() < 0.04) this._drawFace("blink"); }, 130);
  }
  _initLandscape() {
    try { window.JTNative?.setOrientation?.("landscape"); } catch (_) {}
    if (navigator.webdriver) return;
    const tip = $("#land-tip");
    if (!tip) return;
    let dismissed = false;
    const syncTip = () => {
      const show = !dismissed && !window.JTNative && innerHeight > innerWidth && matchMedia?.("(pointer:coarse)")?.matches;
      tip.classList.toggle("off", !show);
    };
    $("#land-go")?.addEventListener("click", (e) => { e.stopPropagation(); this.requestLandscape(true); });
    $("#land-x")?.addEventListener("click", (e) => { e.stopPropagation(); dismissed = true; syncTip(); });
    addEventListener("resize", syncTip);
    addEventListener("orientationchange", syncTip);
    syncTip();
  }
  async requestLandscape(toggleFs = false) {
    try { window.JTNative?.setOrientation?.("landscape"); } catch (_) {}
    const doc = document, root = doc.documentElement;
    try {
      if (toggleFs) {
        if (doc.fullscreenElement || doc.webkitFullscreenElement) {
          await (doc.exitFullscreen?.() || doc.webkitExitFullscreen?.());
          return false;
        }
        await (root.requestFullscreen?.({ navigationUI: "hide" }) || root.webkitRequestFullscreen?.());
      } else if (!doc.fullscreenElement && !doc.webkitFullscreenElement && !window.JTNative) {
        await (root.requestFullscreen?.({ navigationUI: "hide" }) || root.webkitRequestFullscreen?.());
      }
    } catch (_) {}
    try { await screen.orientation?.lock?.("landscape"); } catch (_) {}
    this.rescale();
    return !!(doc.fullscreenElement || doc.webkitFullscreenElement);
  }
  _drawFace(k) {
    const f = this._face;
    if (!f) { this.dlg.classList.remove("hd"); this.faceBox.classList.remove("speak"); return; }
    if (f.sprite) {
      if (f.failed) { this._face = f.fallback ? f.fallback() : null; this._faceK = ""; this._drawFace(k); return; }
      this.dlg.classList.add("hd");
      this.faceBox.classList.toggle("speak", k === "talk");
      if (!f.ready) {
        f.onReady(() => { if (this._face === f && this.dlgOpen) { this._faceK = ""; this._drawFace(this._typing ? "talk" : "idle"); } });
        return;
      }
      if (this._faceK === "sprite") return;
      this._faceK = "sprite";
      const c = this.faceCv;
      if (c.width !== 256 || c.height !== 256) { c.width = 256; c.height = 256; }
      const x = c.getContext("2d"); x.clearRect(0, 0, 256, 256); x.drawImage(f.img, 0, 0, 256, 256);
      return;
    }
    this.dlg.classList.remove("hd"); this.faceBox.classList.remove("speak");
    if (this._faceK === k) return; this._faceK = k;
    const src = f[k] || f.idle; if (!src) return;
    const c = this.faceCv;
    if (c.width !== src.width || c.height !== src.height) { c.width = src.width; c.height = src.height; }
    const x = c.getContext("2d"); x.clearRect(0, 0, c.width, c.height); x.drawImage(src, 0, 0);
  }
  /** 左上角状态栏头像（立绘裁切头部肩部特写以保证小框清晰） */
  setHeroFace(frames) {
    this._heroFace = frames;
    if (!frames) return;
    const host = $("#face");
    if (frames.sprite) {
      if (frames.failed) { this.setHeroFace(frames.fallback ? frames.fallback() : null); return; }
      if (!frames.ready) {
        frames.onReady(() => { if (this._heroFace === frames) this.setHeroFace(frames); });
        return;
      }
      host.classList.add("hd"); host.textContent = "";
      const c = document.createElement("canvas"); c.width = c.height = 128;
      // 紧裁头肩区域 (32, 6, 192×192) 填充状态栏小头像框
      c.getContext("2d").drawImage(frames.img, 32, 6, 192, 192, 0, 0, 128, 128);
      host.appendChild(c);
      return;
    }
    host.classList.remove("hd"); host.textContent = "";
    const c = document.createElement("canvas"); c.width = frames.idle.width; c.height = frames.idle.height; c.getContext("2d").drawImage(frames.idle, 0, 0); host.appendChild(c);
  }
  rescale() { const s = Math.min(innerWidth, innerHeight * 0.62); document.documentElement.style.setProperty("--u", Math.max(2, Math.round(s / 125)) + "px"); }
  show(sel, on = true) { $(sel).classList.toggle("hide", !on); }
  hud(on) { for (const s of ["#hud", "#top-r", "#quest", "#acts", "#pad"]) this.show(s, on); if (!on) this.show("#boss", false); }

  /* ---------- 世界标签 ---------- */
  label(cls, html, pos, dy = 0) {
    const e = el("div", "wl " + cls, html); this.world.appendChild(e);
    const L = { e, pos, dy, on: true }; this.labels.push(L); return L;
  }
  removeLabel(L) { if (!L) return; L.e.remove(); const i = this.labels.indexOf(L); if (i >= 0) this.labels.splice(i, 1); }
  float(text, pos, cls = "") {
    const e = el("div", "wl dmg " + cls, text); this.world.appendChild(e);
    const L = { e, pos: { x: pos.x + (Math.random() - 0.5) * 0.5, y: pos.y, z: pos.z }, dy: 0, on: true, once: 1 }; this.labels.push(L);
    setTimeout(() => this.removeLabel(L), 820);
  }
  updateLabels() {
    const g = this.gfx, v = this.v;
    for (const L of this.labels) {
      if (!L.on) { if (L.e.style.display !== "none") L.e.style.display = "none"; continue; }
      const p = L.pos; g.project({ x: p.x, y: (p.y || 0) + L.dy, z: p.z }, v);
      if (v.x < -80 || v.x > g.w + 80 || v.y < -60 || v.y > g.h + 60) { if (L.e.style.display !== "none") L.e.style.display = "none"; continue; }
      if (L.e.style.display === "none") L.e.style.display = "";
      L.e.style.transform = `translate(${Math.round(v.x)}px,${Math.round(v.y)}px) translate(-50%,-100%)`;
    }
  }

  /* ---------- 状态 ---------- */
  setBars(P, realm, need) {
    $("#h-hp").style.width = Math.max(0, P.hp / P.maxHp * 100) + "%"; $("#h-hpt").textContent = Math.ceil(P.hp) + "/" + P.maxHp;
    $("#h-mp").style.width = Math.max(0, P.mp / P.maxMp * 100) + "%";
    $("#h-xp").style.width = need ? Math.min(100, P.xp / need * 100) + "%" : "100%";
    $("#h-realm").textContent = realm; $("#h-name").textContent = P.name;
  }
  setCoin(n) { $("#h-coin").textContent = n; }
  setClock(text) { const c = $("#clock"); if (c._t !== text) { c._t = text; c.textContent = text; } }
  setPot(n) { $("#pot-n").textContent = "×" + n; $("#b-pot").classList.toggle("off", n <= 0); }
  setQuest(html) { const q = $("#quest"); q.innerHTML = html; q.style.visibility = html ? "" : "hidden"; }
  setCd(id, k) {
    const cache = this._cdNodes ||= Object.create(null);
    const c = cache[id] ||= $(id + " .cd");
    const pct = Number.isFinite(k) ? Math.round(Math.max(0, Math.min(1,k)) * 100) : 0;
    if (c && c._pct !== pct) { c._pct = pct; c.style.height = pct + "%"; }
  }
  setUse(text) {
    const b = $("#b-use");
    if (b._t === text) return;
    b._t = text; b.classList.toggle("hide", !text);
    if (text) b.innerHTML = `<small class="key">F</small>${text}`;
  }
  boss(name, k) {
    const visible = name != null;
    if (this._boss !== name) {
      this._boss = name;
      this.show("#boss", visible);
      $("#quest").style.opacity = visible ? "0" : "";
      $("#boss-n").textContent = name || "";
    }
    const pct = visible && Number.isFinite(k) ? Math.max(0,Math.min(100,k*100)) : 0;
    if (pct !== this._bossPct) { this._bossPct = pct; $("#boss-hp").style.width = pct+"%"; }
  }
  clearCombat() {
    this.boss(null); this.setUse(null);
    for (let i=this.labels.length-1; i>=0; i--) if (this.labels[i].once) this.removeLabel(this.labels[i]);
  }
  toast(text) { const t = el("div", "toast pn dark", text); $("#toasts").appendChild(t); setTimeout(() => t.remove(), 2600); while ($("#toasts").children.length > 4) $("#toasts").firstChild.remove(); }
  zone(name, sub) { const z = $("#zone"); z.innerHTML = name + (sub ? `<small>${sub}</small>` : ""); z.classList.add("on"); clearTimeout(this._zoneT); this._zoneT = setTimeout(() => z.classList.remove("on"), 2400); }
  fade(on) { $("#fade").classList.toggle("on", on); return new Promise((r) => setTimeout(r, 520)); }

  /* ---------- 对话 ---------- */
  talk(who, lines, ops, onEnd) {
    this.dlgOpen = true; this.dlg.classList.remove("hide");
    this.dlg.querySelector(".who").textContent = who;
    this._face = (this.portraitFor && this.portraitFor(who)) || null; this._faceK = ""; this.dlg.classList.toggle("f", !!this._face); this._drawFace("idle");
    this._lines = lines.slice(); this._ops = ops || null; this._end = onEnd || null; this._i = -1;
    this.advance(true);
  }
  advance(first) {
    if (!this.dlgOpen) return;
    const tx = this.dlg.querySelector(".tx"), more = this.dlg.querySelector(".more"), opsEl = this.dlg.querySelector(".ops");
    if (this._typing) { clearInterval(this._typing); this._typing = null; tx.textContent = this._full; this._drawFace("idle"); this._afterLine(); return; }
    if (opsEl.children.length) return;                    // 有选项时必须点选项
    this._i++;
    if (this._i >= this._lines.length) { this.closeTalk(); return; }
    if (!first) sfx.ui();
    const full = this._full = this._lines[this._i]; let n = 0; tx.textContent = ""; tx.scrollTop = 0; more.style.visibility = "hidden"; opsEl.innerHTML = "";
    const narr = /^（[^）]*）$/.test(full);            // 整句是动作描写时不动嘴
    this._typing = setInterval(() => { n += 2; tx.textContent = full.slice(0, n); if (n % 6 === 0) sfx.talk(); if (!narr) this._drawFace(Math.floor(n / 6) % 2 ? "talk" : "idle"); if (n >= full.length) { clearInterval(this._typing); this._typing = null; this._drawFace("idle"); this._afterLine(); } }, 28);
  }
  _afterLine() {
    const more = this.dlg.querySelector(".more"), opsEl = this.dlg.querySelector(".ops"), last = this._i >= this._lines.length - 1;
    if (last && this._ops && this._ops.length) {
      more.style.visibility = "hidden";
      // 长选项列表允许触控滚动，抬手确认点击后才执行，避免拖动时误选剧情。
      opsEl.scrollTop = 0;
      for (const [label, fn] of this._ops) {
        const b = el("button", "op", label);
        b.addEventListener("click", (e) => {
          if (!this.dlgOpen || !opsEl.contains(b)) return;
          e.preventDefault(); e.stopPropagation(); sfx.ui();
          const end = this._end;
          this._ops = null;
          this.closeTalk(true);
          if (fn) fn(); else end?.();
        });
        opsEl.appendChild(b);
      }
    } else more.style.visibility = "";
  }
  closeTalk(silent) {
    if (this._typing) { clearInterval(this._typing); this._typing = null; }
    this.dlgOpen = false; this.dlg.classList.add("hide"); this.dlg.querySelector(".ops").innerHTML = "";
    const end = this._end; this._end = null; if (!silent && end) end();
  }

  /* ---------- 面板 ---------- */
  /** acts：正文里 <button data-i="k"> 的回调表（列表里每行一个按钮时用） */
  openPanel(title, bodyHtml, buttons, tabs, acts) {
    this.panelOpen = true; this.mask.classList.remove("hide");
    const keep = this.panel.querySelector(".body"), y = this._panelKey === title && keep ? keep.scrollTop : 0; this._panelKey = title;
    this.panel.innerHTML = `<h2><span>${title}</span></h2>` + (tabs ? `<div class="tabs"></div>` : "") + `<div class="body">${bodyHtml}</div><div class="foot"></div>`;
    const add = (host, [label, fn, on]) => { const b = el("button", "op" + (on ? " on" : ""), label); b.addEventListener("click", () => { sfx.ui(); fn(); }); host.appendChild(b); };
    if (tabs) tabs.forEach((t) => add(this.panel.querySelector(".tabs"), t));
    (buttons || []).forEach((b) => add(this.panel.querySelector(".foot"), b));
    const body = this.panel.querySelector(".body");
    if (acts) body.querySelectorAll("[data-i]").forEach((b) => b.addEventListener("click", () => { if (b.classList.contains("dis")) return; sfx.ui(); acts[+b.dataset.i](); }));
    body.scrollTop = y;
    return body;
  }
  closePanel() { this.panelOpen = false; this.mask.classList.add("hide"); const t = $("#title"); if (t) t.style.visibility = ""; }
  title(ops) {
    const t = $("#title"); t.classList.remove("hide"); const host = t.querySelector(".ops"); host.innerHTML = "";
    for (const [label, fn] of ops) { const b = el("button", "op pn", label); b.addEventListener("click", () => fn()); host.appendChild(b); }
  }
  hideTitle() { $("#title").classList.add("hide"); }
}
