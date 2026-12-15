// 输入：触屏虚拟摇杆 + 技能按钮；键盘（WASD / 方向键 + J K Q E R F 空格）。
export class Input {
  constructor() {
    this.mx = 0; this.mz = 0;                 // 摇杆向量（屏幕空间：x 右，y 下）
    this.keys = {}; this.pressed = {};        // pressed：本帧刚按下
    this.held = {};
    this.touchId = null; this.enabled = false;
    const pad = document.getElementById("pad"), stick = document.getElementById("stick"), knob = document.getElementById("knob");
    this.pad = pad; this.stick = stick; this.knob = knob;
    // 仅按下时测量。盘面完整落在安全区，方向始终从实际落指处算，贴边按下不会自行移动。
    let originX, originY, radius, travel;
    const place = (x, y) => {
      const r = pad.getBoundingClientRect();
      originX = x; originY = y;
      radius = Math.max(1, stick.offsetWidth / 2);
      travel = Math.max(0, radius - knob.offsetWidth / 2 - 2);
      const inset = radius + 4;
      const limit = (v, size) => Math.max(inset, Math.min(size - inset, v));
      stick.classList.add("active");
      stick.style.left = limit(x - r.left, r.width) + "px";
      stick.style.top = limit(y - r.top, r.height) + "px";
    };
    const move = (x, y) => {
      const dx = x - originX, dy = y - originY, d = Math.hypot(dx, dy);
      const dead = 0.16, m = Math.min(1, d / radius), scale = travel * m / (d || 1);
      knob.style.transform = `translate(${dx * scale}px,${dy * scale}px)`;
      const k = Math.max(0, m - dead) / (1 - dead) / (d || 1);
      this.mx = dx * k; this.mz = dy * k;
    };
    const end = () => {
      if (this.touchId != null && pad.hasPointerCapture(this.touchId)) pad.releasePointerCapture(this.touchId);
      this.touchId = null; this.mx = this.mz = 0;
      stick.classList.remove("active"); knob.style.transform = ""; stick.style.left = ""; stick.style.top = "";
    };
    addEventListener("resize", end);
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
      for (const b of document.querySelectorAll(".ab.down,#b-fly.down")) b.classList.remove("down");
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
