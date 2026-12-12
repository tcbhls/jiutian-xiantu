// 输入：触屏虚拟摇杆 + 技能按钮；键盘（WASD / 方向键 + J K Q E R F 空格）。
export class Input {
  constructor() {
    this.mx = 0; this.mz = 0;                 // 摇杆向量（屏幕空间：x 右，y 下）
    this.keys = {}; this.pressed = {};        // pressed：本帧刚按下
    this.held = {};
    this.touchId = null; this.enabled = false;
    const pad = document.getElementById("pad"), stick = document.getElementById("stick"), knob = document.getElementById("knob");
    this.pad = pad; this.stick = stick; this.knob = knob;
    const R = () => Math.max(1, stick.offsetWidth / 2);
    const place = (x, y) => { const r = pad.getBoundingClientRect(); stick.style.left = (x - r.left) + "px"; stick.style.top = (y - r.top) + "px"; };
    const move = (x, y) => {
      const r = stick.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, rad = R();
      let dx = x - cx, dy = y - cy; const d = Math.hypot(dx, dy);
      if (d > rad) { dx *= rad / d; dy *= rad / d; }
      knob.style.transform = `translate(${dx}px,${dy}px)`;
      const dead = 0.16, m = Math.min(1, d / rad);
      if (m < dead) { this.mx = this.mz = 0; } else { const k = (m - dead) / (1 - dead); this.mx = dx / (d || 1) * k; this.mz = dy / (d || 1) * k; }
    };
    const end = () => { this.touchId = null; this.mx = this.mz = 0; knob.style.transform = ""; stick.style.left = ""; stick.style.top = ""; };
    pad.addEventListener("pointerdown", (e) => { if (this.touchId != null) return; this.touchId = e.pointerId; try { pad.setPointerCapture(e.pointerId); } catch (_) {} place(e.clientX, e.clientY); move(e.clientX, e.clientY); e.preventDefault(); });
    pad.addEventListener("pointermove", (e) => { if (e.pointerId === this.touchId) { move(e.clientX, e.clientY); e.preventDefault(); } });
    for (const ev of ["pointerup", "pointercancel", "lostpointercapture"]) pad.addEventListener(ev, (e) => { if (e.pointerId === this.touchId) end(); });

    const bind = (id, name) => {
      const el = document.getElementById(id); if (!el) return;
      el.addEventListener("pointerdown", (e) => { this.pressed[name] = true; this.held[name] = true; el.classList.add("down"); e.preventDefault(); e.stopPropagation(); });
      for (const ev of ["pointerup", "pointercancel", "pointerleave"]) el.addEventListener(ev, () => { this.held[name] = false; el.classList.remove("down"); });
    };
    bind("b-atk", "atk"); bind("b-dash", "dash"); bind("b-s1", "s1"); bind("b-s2", "s2"); bind("b-s3", "s3"); bind("b-pot", "pot"); bind("b-use", "use"); bind("b-fly", "fly");

    const KM = { KeyJ: "atk", KeyK: "dash", Space: "dash", KeyQ: "s1", KeyE: "s2", KeyU: "s3", KeyV: "fly", KeyR: "pot", KeyF: "use", Enter: "use", Escape: "menu", KeyM: "menu" };
    addEventListener("keydown", (e) => { if (e.repeat || e.target?.matches?.("textarea,input,[contenteditable]")) return; this.keys[e.code] = true; const n = KM[e.code]; if (n) { this.pressed[n] = true; this.held[n] = true; } if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault(); });
    addEventListener("keyup", (e) => { this.keys[e.code] = false; const n = KM[e.code]; if (n) this.held[n] = false; });
    this.reset = () => {
      this.keys = {}; this.held = {}; this.pressed = {}; end();
      for (const b of document.querySelectorAll(".ab.down")) b.classList.remove("down");
    };
    addEventListener("blur", this.reset);
    addEventListener("contextmenu", (e) => e.preventDefault());
  }
  /** 返回屏幕空间的移动向量（x 右, y 下），长度 ≤ 1 */
  axis() {
    let x = this.mx, y = this.mz;
    const k = this.keys;
    const kx = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0), ky = (k.KeyS || k.ArrowDown ? 1 : 0) - (k.KeyW || k.ArrowUp ? 1 : 0);
    if (kx || ky) { const d = Math.hypot(kx, ky); x = kx / d; y = ky / d; }
    return [x, y];
  }
  take(name) { const v = !!this.pressed[name]; this.pressed[name] = false; return v; }
  endFrame() { for (const key in this.pressed) this.pressed[key] = false; }
}
