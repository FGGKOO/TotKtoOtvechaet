(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const pad = (n) => String(n).padStart(2, '0');

  const ABORT = Symbol('abort');

  const IMG = {
    skull: 'assets/img/skull.jpg',
    tv: 'assets/img/tv-face.jpg',
    mouth: 'assets/img/mouth.webp',
    eyes: 'assets/img/eyes.webp',
    negative: 'assets/img/face-negative.webp',
    face: 'assets/img/face-distort.jpg',
    smile: 'assets/img/smile-black.jpg',
    red: 'assets/img/red-face.jpg',
    eyesMouth: 'assets/img/eyes-mouth.jpg',
    fade: 'assets/img/eyes-fade.jpg',
    gif: 'assets/img/screamer.gif',
  };

  const S = {
    safe: false,
    started: false,
    stopped: false,
    paused: false,
    finished: false,
    clicked: false,
    finalActive: false,
    finalAnswer: null,
    noGone: false,
  };

  const el = {
    stage: $('#stage'),
    log: $('#log'),
    logWrap: $('.log-wrap'),
    sign: $('#sign'),
    bar: $('#barFill'),
    chapter: $('#chapter'),
    chKicker: $('#chKicker'),
    chTitle: $('#chTitle'),
    chSub: $('#chSub'),
    media: $('#media'),
    mediaImg: $('#mediaImg'),
    mediaLabel: $('#mediaLabel'),
    god: $('#god'),
    godImg: $('#godImg'),
    gaze: $('#gaze'),
    gazeBtn: $('#gazeBtn'),
    dialogs: $('#dialogs'),
    toasts: $('#toasts'),
    choices: $('#choices'),
    finalChoice: $('#finalChoice'),
    yesBtn: $('#yesBtn'),
    noBtn: $('#noBtn'),
    fcHint: $('#fcHint'),
    noise: $('#noise'),
    flash: $('#flash'),
    sub: $('#subliminal'),
    jump: $('#jumpscare'),
    bsod: $('#bsod'),
    bsodText: $('#bsodText'),
    winBox: $('#winBox'),
    winFreeze: $('#winFreeze'),
    wbTitle: $('#wbTitle'),
    wbHead: $('#wbHead'),
    wbMsg: $('#wbMsg'),
    wbOk: $('#wbOk'),
    wbCancel: $('#wbCancel'),
    wbX: $('#wbX'),
    gazeHud: $('#gazeHud'),
    ghFill: $('#ghFill'),
    qte: $('#qte'),
    qteBar: $('#qteBar'),
    defeat: $('#defeat'),
    dfRetry: $('#dfRetry'),
    dfRestart: $('#dfRestart'),
    fakeOs: $('#fakeOs'),
    foWall: $('#foWall'),
    foIcons: $('#foIcons'),
    foTask: $('#foTask'),
    foClock: $('#foClock'),
    errLayer: $('#errLayer'),
    errHud: $('#errHud'),
    errCount: $('#errCount'),
    errTime: $('#errTime'),
    eyesLayer: $('#eyesLayer'),
    eyesHud: $('#eyesHud'),
    ehCount: $('#ehCount'),
    ehMiss: $('#ehMiss'),
    camLayer: $('#camLayer'),
    camGrid: $('#camGrid'),
    camHud: $('#camHud'),
    camCount: $('#camCount'),
    camMiss: $('#camMiss'),
    resPanel: $('#resPanel'),
    resZone: $('#resZone'),
    resNeedle: $('#resNeedle'),
    resCount: $('#resCount'),
    faceLayer: $('#faceLayer'),
    faceGrid: $('#faceGrid'),
    faceHud: $('#faceHud'),
    faceCount: $('#faceCount'),
    faceMiss: $('#faceMiss'),
    gate: $('#gate'),
    ending: $('#ending'),
    endActions: $('#endActions'),
    pause: $('#pause'),
    safeMode: $('#safeMode'),
    startBtn: $('#startBtn'),
    composer: $('#composer'),
    composerHint: $('.composer-hint'),
    choices: $('#choices'),
  };

  /* ============================ AUDIO ============================ */

  const AUD = {};
  ['scream-scarer', 'scream-glitch', 'scream-glitch-2'].forEach((k) => {
    const a = new Audio('assets/audio/' + k + '.mp3');
    a.preload = 'auto';
    a.volume = 0.92;
    AUD[k] = a;
  });

  const SFX = {
    ctx: null,
    master: null,
    noiseBuf: null,
    drone: null,
    heart: null,
    muted: false,

    init() {
      if (this.ctx) { this.resumeAudio(); return; }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = S.safe ? 0.26 : 0.55;
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.ratio.value = 5;
      this.master.connect(comp);
      comp.connect(this.ctx.destination);

      const len = Math.floor(this.ctx.sampleRate * 2);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
    },

    now() { return this.ctx ? this.ctx.currentTime : 0; },

    resumeAudio() {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      if (this.master && !this.muted) this.master.gain.value = S.safe ? 0.26 : 0.55;
    },

    suspend() {
      Object.values(AUD).forEach((a) => { try { a.pause(); } catch (e) {} });
      if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
    },

    silence() {
      this.stopScare();
      this.heartStop();
      if (this.drone) {
        try {
          const t = this.now();
          this.drone.g.gain.cancelScheduledValues(t);
          this.drone.g.gain.setValueAtTime(0.0001, t);
        } catch (e) {}
      }
      if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
    },

    unsilence() {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    },

    setMuted(m) {
      this.muted = m;
      if (this.master) this.master.gain.value = m ? 0 : (S.safe ? 0.26 : 0.55);
      Object.values(AUD).forEach((a) => { a.volume = m ? 0 : 0.92; });
    },

    droneStart() {
      if (!this.ctx || this.drone) return;
      const t = this.now();
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(S.safe ? 0.28 : 0.45, t + 6);
      g.connect(this.master);

      const o1 = this.ctx.createOscillator();
      o1.type = 'sine';
      o1.frequency.value = 41.2;
      o1.connect(g);

      const o2 = this.ctx.createOscillator();
      o2.type = 'triangle';
      o2.frequency.value = 61.8;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 190;
      const g2 = this.ctx.createGain();
      g2.gain.value = 0.42;
      o2.connect(g2);
      g2.connect(lp);
      lp.connect(g);

      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuf;
      n.loop = true;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 330;
      bp.Q.value = 0.8;
      const ng = this.ctx.createGain();
      ng.gain.value = 0.06;
      n.connect(bp);
      bp.connect(ng);
      ng.connect(g);

      o1.start(t); o2.start(t); n.start(t);
      this.drone = { g, o1, o2, n };
    },

    droneLevel(v) {
      if (!this.drone) return;
      const t = this.now();
      this.drone.g.gain.cancelScheduledValues(t);
      this.drone.g.gain.setTargetAtTime(Math.max(0.0001, v), t, 0.6);
    },

    droneStop(fade = 1.4) {
      if (!this.drone) return;
      const { g, o1, o2, n } = this.drone;
      const t = this.now();
      g.gain.cancelScheduledValues(t);
      g.gain.setValueAtTime(Math.max(g.gain.value, 0.0001), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + fade);
      setTimeout(() => { try { o1.stop(); o2.stop(); n.stop(); } catch (e) {} }, (fade + 0.4) * 1000);
      this.drone = null;
    },

    thump(delay = 0, gain = 1) {
      if (!this.ctx) return;
      const t = this.now() + delay;
      const o = this.ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(64, t);
      o.frequency.exponentialRampToValueAtTime(27, t + 0.24);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.5 * gain, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
      o.connect(g);
      g.connect(this.master);
      o.start(t);
      o.stop(t + 0.4);
    },

    noiseBurst(dur = 0.3, freq = 1400, gain = 0.25, q = 1) {
      if (!this.ctx) return;
      const t = this.now();
      const s = this.ctx.createBufferSource();
      s.buffer = this.noiseBuf;
      s.loop = true;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.Q.value = q;
      f.frequency.setValueAtTime(freq, t);
      f.frequency.exponentialRampToValueAtTime(Math.max(90, freq * 0.35), t + dur);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(gain, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(f);
      f.connect(g);
      g.connect(this.master);
      s.start(t);
      s.stop(t + dur + 0.05);
    },

    blip(freq = 620, dur = 0.045, gain = 0.05) {
      if (!this.ctx || this.muted) return;
      const t = this.now();
      const o = this.ctx.createOscillator();
      o.type = 'square';
      o.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(gain, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g);
      g.connect(this.master);
      o.start(t);
      o.stop(t + dur + 0.02);
    },

    riser(dur = 1.4, gain = 0.16) {
      if (!this.ctx) return;
      const t = this.now();
      const o = this.ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(70, t);
      o.frequency.exponentialRampToValueAtTime(520, t + dur);
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(400, t);
      f.frequency.exponentialRampToValueAtTime(3000, t + dur);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(gain, t + dur * 0.8);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.15);
      o.connect(f);
      f.connect(g);
      g.connect(this.master);
      o.start(t);
      o.stop(t + dur + 0.2);
    },

    whisper() {
      if (!this.ctx) return;
      const t = this.now();
      const s = this.ctx.createBufferSource();
      s.buffer = this.noiseBuf;
      s.loop = true;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(rnd(1100, 2100), t);
      f.frequency.linearRampToValueAtTime(rnd(700, 1500), t + 0.6);
      f.Q.value = 7;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.09, t + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.65);
      const p = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
      s.connect(f);
      f.connect(g);
      if (p) { p.pan.value = rnd(-0.9, 0.9); g.connect(p); p.connect(this.master); }
      else g.connect(this.master);
      s.start(t);
      s.stop(t + 0.75);
    },

    heartStart(bpm = 56) {
      if (this.heart) return;
      const beat = () => {
        if (this.muted) return;
        this.thump(0, 0.85);
        this.thump(0.2, 0.55);
      };
      beat();
      this.heart = setInterval(beat, 60000 / bpm);
    },

    heartStop() {
      if (this.heart) clearInterval(this.heart);
      this.heart = null;
    },

    scare(key) {
      if (S.safe) {
        this.noiseBurst(0.7, 380, 0.12, 0.8);
        this.thump(0, 0.8);
        return;
      }
      const a = AUD[key];
      if (a) {
        try {
          a.currentTime = 0;
          a.volume = this.muted ? 0 : 0.95;
          const p = a.play();
          if (p && p.catch) p.catch(() => {});
        } catch (e) {}
      }
      this.noiseBurst(0.55, 2800, 0.3, 0.5);
      this.thump(0, 1);
    },

    stopScare() {
      Object.values(AUD).forEach((a) => { try { a.pause(); a.currentTime = 0; } catch (e) {} });
    },

    sting() {
      if (!this.ctx) return;
      this.noiseBurst(0.35, 1700, 0.18, 0.9);
      this.thump(0, 0.9);
      const t = this.now() + 0.02;
      const o = this.ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(340, t);
      o.frequency.exponentialRampToValueAtTime(64, t + 0.85);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.09, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
      o.connect(g);
      g.connect(this.master);
      o.start(t);
      o.stop(t + 0.95);
    },

    winDing() {
      if (!this.ctx) return;
      const t = this.now();
      [[1318.5, 0], [987.8, 0.11]].forEach((pair) => {
        const t0 = t + pair[1];
        const o = this.ctx.createOscillator();
        o.type = 'sine';
        o.frequency.value = pair[0];
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(0.16, t0 + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.5);
        o.connect(g);
        g.connect(this.master);
        o.start(t0);
        o.stop(t0 + 0.55);
      });
    },

    chime() {
      if (!this.ctx || this.muted) return;
      const notes = [392, 523.25, 659.25, 783.99];
      const t0 = this.now() + 0.05;
      notes.forEach((f, i) => {
        const t = t0 + i * 0.32;
        const o = this.ctx.createOscillator();
        o.type = 'sine';
        o.frequency.value = f;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.09, t + 0.05);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
        o.connect(g);
        g.connect(this.master);
        o.start(t);
        o.stop(t + 1.7);
      });
    },
  };

  /* ============================ VISUAL STATE ============================ */

  const V = {
    hueBase: 0, hueAmp: 0, sat: 1, satAmp: 0,
    con: 1, bri: 1, neg: 0, shake: 0, tint: 0, tintAmp: 0,
  };

  function setNeg(on) {
    V.neg = on ? 1 : 0;
    el.stage.style.setProperty('--neg', V.neg);
  }

  let briRaf = 0;
  function setBri(v, ms = 900) {
    cancelAnimationFrame(briRaf);
    const from = V.bri;
    const t0 = performance.now();
    const step = () => {
      const k = Math.min(1, (performance.now() - t0) / ms);
      const e = (1 - Math.cos(k * Math.PI)) / 2;
      V.bri = from + (v - from) * e;
      if (k < 1) briRaf = requestAnimationFrame(step);
    };
    briRaf = requestAnimationFrame(step);
  }

  (function loop(t) {
    if (V.shake > 0.15) {
      el.stage.style.setProperty('--sx', ((Math.random() - 0.5) * V.shake * 2).toFixed(1) + 'px');
      el.stage.style.setProperty('--sy', ((Math.random() - 0.5) * V.shake * 2).toFixed(1) + 'px');
      el.stage.style.setProperty('--rot', ((Math.random() - 0.5) * V.shake * 0.1).toFixed(2) + 'deg');
    } else if (V.shake === 0) {
      el.stage.style.setProperty('--sx', '0px');
      el.stage.style.setProperty('--sy', '0px');
      el.stage.style.setProperty('--rot', '0deg');
    }
    const tt = t || 0;
    const hue = V.hueBase + (V.hueAmp ? Math.sin(tt * 0.0011) * V.hueAmp + Math.sin(tt * 0.0041) * V.hueAmp * 0.35 : 0);
    const sat = V.sat + (V.satAmp ? Math.sin(tt * 0.0017) * V.satAmp : 0);
    el.stage.style.setProperty('--hue', hue.toFixed(1) + 'deg');
    el.stage.style.setProperty('--sat', sat.toFixed(2));
    el.stage.style.setProperty('--con', V.con.toFixed(2));
    el.stage.style.setProperty('--bri', V.bri.toFixed(2));
    el.stage.style.setProperty('--tint', Math.max(0, V.tint + (V.tintAmp ? Math.sin(tt * 0.0013) * V.tintAmp : 0)).toFixed(3));
    requestAnimationFrame(loop);
  })(0);

  /* ============================ NOISE CANVAS ============================ */

  (function noiseLoop() {
    const c = el.noise;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(c.width, c.height);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const v = Math.random() * 255;
      d[i] = v; d[i + 1] = v; d[i + 2] = v; d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    setTimeout(noiseLoop, 62);
  })();

  /* ============================ TIMING ============================ */

  function chk() { if (S.stopped) throw ABORT; }

  function yieldMacro() {
    return new Promise((r) => { const ch = new MessageChannel(); ch.port1.onmessage = () => r(); ch.port2.postMessage(0); });
  }

  async function wait(ms) {
    chk();
    if (S.fast) { await yieldMacro(); return; }
    let left = ms;
    while (left > 0) {
      chk();
      if (S.paused) { await sleep(90); continue; }
      const step = Math.min(left, 110);
      await sleep(step);
      left -= step;
    }
    chk();
  }

  /* ============================ TEXT ============================ */

  function trimLog() {
    while (el.log.children.length > 26) el.log.firstElementChild.remove();
  }

  function sys(text, bad = false) {
    const d = document.createElement('div');
    d.className = 'line sys' + (bad ? ' bad' : '');
    d.innerHTML = '<span class="arrow">›</span><span class="txt"></span>';
    d.querySelector('.txt').textContent = text;
    el.log.appendChild(d);
    trimLog();
    return d;
  }

  function sysNow(text, ms = 500) {
    sys(text);
    return wait(ms);
  }

  function lineEl(cls, who = 'ОН') {
    const d = document.createElement('div');
    d.className = 'line ' + cls;
    d.innerHTML = '<span class="who"></span><span class="txt"></span>';
    d.querySelector('.who').textContent = who;
    el.log.appendChild(d);
    trimLog();
    return d;
  }

  const TYPE_SPEED = 2.34; // faster text: +50% over previous 1.56 (cps boost)

  async function type(text, cls = 'ent', cps = 54, who = 'ОН') {
    const klass = cls.indexOf('ent') === -1 && cls.indexOf('me') === -1 ? 'ent ' + cls : cls;
    const node = lineEl(klass, who);
    const span = node.querySelector('.txt');
    if (S.fast) { span.textContent = text; return node; }
    node.classList.add('typing');
    for (let i = 0; i < text.length; i++) {
      span.textContent += text[i];
      if (i % 4 === 3) SFX.blip(rnd(580, 860), 0.02, 0.012);
      await wait((1000 / (cps * TYPE_SPEED)) * rnd(0.7, 1.35));
    }
    node.classList.remove('typing');
    await wait(420);
    return node;
  }

  function playerSay(text) {
    const d = lineEl('me', 'ТЫ');
    d.querySelector('.txt').textContent = text;
    SFX.blip(420, 0.05, 0.035);
    trimLog();
    return d;
  }

  async function presence(ms = 1600, who = 'ОН') {
    const d = document.createElement('div');
    d.className = 'line sys';
    d.innerHTML = '<span class="arrow">·</span> <span class="txt"></span>';
    d.querySelector('.txt').textContent = who.toLowerCase() + ' печатает…';
    el.log.appendChild(d);
    trimLog();
    await wait(ms);
    d.remove();
  }

  function setSignal(n) {
    const v = clamp(Math.round(n), 0, 100);
    el.sign.textContent = v + '%';
    el.bar.style.width = v + '%';
  }

  async function chapter(kicker, title, sub, dur = 2600) {
    el.chKicker.textContent = kicker;
    el.chTitle.textContent = title;
    el.chTitle.dataset.text = title;
    el.chSub.textContent = sub || '';
    el.chapter.classList.add('on');
    SFX.noiseBurst(0.4, 900, 0.1, 1.2);
    await wait(220);
    await wait(dur);
    el.chapter.classList.remove('on');
    await wait(420);
  }

  /* ============================ EFFECTS ============================ */

  async function negFlash(ms = 90) {
    if (S.safe) { await wait(ms); return; }
    setNeg(true);
    await wait(ms);
    setNeg(false);
  }

  async function whiteFlash(ms = 110, alpha = 0.92) {
    if (S.safe) return;
    el.flash.style.opacity = String(alpha);
    await wait(ms);
    el.flash.style.opacity = '0';
  }

  function bars(ms = 160, count = 6) {
    if (S.safe) return;
    const made = [];
    for (let i = 0; i < count; i++) {
      const b = document.createElement('div');
      b.style.cssText = `
        position:absolute;left:0;right:0;z-index:93;pointer-events:none;
        top:${rnd(2, 94)}%;height:${rnd(1, 22)}px;opacity:${rnd(0.25, 0.8)};
        background:linear-gradient(90deg,transparent,rgba(255,40,120,.85),rgba(30,240,255,.7),transparent);
        transform:translateX(${rnd(-40, 40)}px);mix-blend-mode:screen;`;
      el.stage.appendChild(b);
      made.push(b);
    }
    setTimeout(() => made.forEach((b) => b.remove()), ms);
  }

  async function subliminal(src, ms = 90, mode = 'hard') {
    el.sub.src = src;
    el.sub.className = 'subliminal on ' + mode;
    SFX.whisper();
    await wait(ms);
    el.sub.className = 'subliminal';
  }

  /* ---------- extra effects ---------- */

  function fxRoll() {
    if (S.safe) return;
    const b = document.createElement('div');
    b.className = 'rollbar';
    b.style.top = '-160px';
    el.stage.appendChild(b);
    try {
      b.animate(
        [{ transform: 'translateY(0)' }, { transform: 'translateY(115vh)' }],
        { duration: 1100, easing: 'linear' }
      );
    } catch (e) {}
    setTimeout(() => b.remove(), 1150);
  }

  let collapseBusy = false;
  async function fxCollapse(ms = 150) {
    if (S.safe || collapseBusy) return;
    collapseBusy = true;
    el.stage.style.transition = 'transform .07s linear';
    el.stage.style.transform = 'scaleY(.03)';
    SFX.noiseBurst(0.2, 2200, 0.24, 0.4);
    await wait(ms);
    el.stage.style.transform = '';
    setTimeout(() => {
      el.stage.style.transition = '';
      collapseBusy = false;
    }, 260);
  }

  async function fxText() {
    if (S.safe) return;
    if (el.log.querySelector('.typing')) return;
    const all = el.log.querySelectorAll('.line .txt');
    const last = all[all.length - 1];
    if (!last || !last.textContent) return;
    const orig = last.textContent;
    const chars = '█▓▒░#@$%&*/\\|<>';
    let n = 0;
    const iv = setInterval(() => {
      last.textContent = orig
        .split('')
        .map((ch) => (ch !== ' ' && Math.random() < 0.16 ? chars[Math.floor(Math.random() * chars.length)] : ch))
        .join('');
      n++;
      if (n > 5) {
        clearInterval(iv);
        last.textContent = orig;
      }
    }, 65);
    await wait(420);
  }

  function fxKnock() {
    if (S.safe) return;
    SFX.thump(0, 0.85);
    SFX.thump(0.17, 0.55);
    V.shake = Math.max(V.shake, 4);
    setTimeout(() => { if (!S.stopped) V.shake = 0; }, 380);
  }

  let chaosTimer = 0;
  function chaosStop() {
    if (chaosTimer) clearTimeout(chaosTimer);
    chaosTimer = 0;
    randStop();
  }
  function chaosStart(level = 1) {
    chaosStop();
    if (S.safe) return;
    randStart(level);
    const tick = () => {
      if (S.stopped) return;
      const r = Math.random();
      if (r < 0.2) fxRoll();
      else if (r < 0.38) bars(rnd(120, 240), Math.round(rnd(3, 8)));
      else if (r < 0.53) fxKnock();
      else if (r < 0.66) {
        V.hueBase = rnd(-45, 45);
        V.sat = rnd(1.1, 1.5);
        setTimeout(() => {
          if (S.stopped) return;
          V.hueBase = 0;
          V.sat = 1.05;
        }, rnd(900, 1600));
      } else if (r < 0.79) fxText();
      else if (r < 0.9) {
        V.shake = rnd(3, 7);
        setTimeout(() => { if (!S.stopped) V.shake = 0; }, rnd(220, 420));
      } else fxCollapse(rnd(100, 170));
      chaosTimer = setTimeout(tick, rnd(3600, 7200) / level);
    };
    chaosTimer = setTimeout(tick, 2600);
  }

  /* ---------- mechanics ---------- */

  const MECH = { active: false, value: 100, drain: 8, timer: 0 };

  function gazeTick() {
    if (!MECH.active) return;
    if (!S.paused) {
      MECH.value = Math.max(0, MECH.value - MECH.drain / 10);
      el.ghFill.style.width = MECH.value.toFixed(1) + '%';
      el.ghFill.classList.toggle('low', MECH.value < 35);
    }
    if (MECH.value <= 0) { MECH.active = false; return; }
    MECH.timer = setTimeout(gazeTick, 100);
  }

  function gazeStart(drain) {
    MECH.active = true;
    MECH.value = 100;
    MECH.drain = drain;
    el.ghFill.style.width = '100%';
    el.ghFill.classList.remove('low');
    el.gazeHud.classList.add('on');
    clearTimeout(MECH.timer);
    MECH.timer = setTimeout(gazeTick, 300);
  }

  function gazeStop() {
    MECH.active = false;
    clearTimeout(MECH.timer);
    el.gazeHud.classList.remove('on');
  }

  function gazeBoost() {
    if (!MECH.active) return;
    MECH.value = Math.min(100, MECH.value + 17);
    el.ghFill.style.width = MECH.value.toFixed(1) + '%';
    el.ghFill.classList.remove('low');
    SFX.blip(880, 0.05, 0.05);
  }

  function defeat() {
    return new Promise((resolve) => {
      S.paused = true;
      el.defeat.classList.add('on');
      SFX.scare('scream-glitch');
      setNeg(true);
      V.shake = 14;
      setTimeout(() => { setNeg(false); V.shake = 0; }, 300);
      el.dfRetry.onclick = () => {
        el.defeat.classList.remove('on');
        S.paused = false;
        resolve('retry');
      };
      el.dfRestart.onclick = () => { location.reload(); };
    });
  }

  async function gazeChallenge(sec, drain) {
    for (;;) {
      gazeStart(drain);
      const end = performance.now() + sec * 1000;
      let empty = false;
      while (performance.now() < end) {
        chk();
        if (!MECH.active) { empty = true; break; }
        await sleep(100);
      }
      gazeStop();
      if (!empty) return true;
      const r = await defeat();
      if (r !== 'retry') return false;
    }
  }

  function qteOnce(ms) {
    return new Promise((resolve) => {
      let done = false;
      el.qte.classList.add('on');
      el.qteBar.style.transition = 'none';
      el.qteBar.style.width = '100%';
      void el.qteBar.offsetWidth;
      el.qteBar.style.transition = 'width ' + ms + 'ms linear';
      el.qteBar.style.width = '0%';
      SFX.riser(0.4, 0.1);

      const finish = (ok) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        window.removeEventListener('keydown', onKey);
        el.qte.removeEventListener('pointerdown', onClick);
        el.qte.classList.remove('on');
        resolve(ok);
      };
      const onKey = (e) => {
        if (e.code === 'Space' || e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          finish(true);
        }
      };
      const onClick = () => finish(true);
      const timer = setTimeout(() => finish(false), ms);
      window.addEventListener('keydown', onKey);
      el.qte.addEventListener('pointerdown', onClick);
      el.qte.focus();
    });
  }

  async function qte(ms) {
    for (;;) {
      const ok = await qteOnce(ms);
      if (ok) return true;
      const r = await defeat();
      if (r !== 'retry') return false;
    }
  }

  /* ---------- eyes ---------- */

  function eyesChallenge(need = 12, allowedMiss = 4) {
    return new Promise((resolve) => {
      const layer = el.eyesLayer;
      layer.innerHTML = '';
      layer.classList.add('on');
      el.eyesHud.classList.add('on');
      let hits = 0;
      let misses = 0;
      let done = false;
      const timers = [];

      const update = () => {
        el.ehCount.textContent = hits + ' / ' + need;
        el.ehMiss.textContent = misses + ' / ' + allowedMiss;
        el.ehMiss.parentElement.classList.toggle('bad', misses >= allowedMiss);
      };
      update();

      const finish = (res) => {
        if (done) return;
        done = true;
        timers.forEach(clearTimeout);
        layer.innerHTML = '';
        layer.classList.remove('on');
        el.eyesHud.classList.remove('on');
        resolve(res);
      };

      const spawn = () => {
        if (done) return;
        if (S.stopped) { finish('abort'); return; }
        if (S.paused) { timers.push(setTimeout(spawn, 400)); return; }

        const img = document.createElement('img');
        img.className = 'eye';
        img.src = 'assets/img/eye.png';
        img.alt = '';
        img.draggable = false;
        const size = rnd(56, 108);
        img.style.width = size.toFixed(0) + 'px';
        img.style.left = rnd(12, Math.max(24, window.innerWidth - size - 12)).toFixed(0) + 'px';
        img.style.top = rnd(78, Math.max(96, window.innerHeight - size * 0.62 - 12)).toFixed(0) + 'px';
        img.style.transform = 'rotate(' + rnd(-16, 16).toFixed(1) + 'deg)';

        let dead = false;
        const kill = (hit) => {
          if (dead) return;
          if (!hit && S.paused) { timers.push(setTimeout(() => kill(false), 500)); return; }
          dead = true;
          if (hit) {
            hits++;
            img.classList.add('hit');
            SFX.blip(rnd(760, 1060), 0.05, 0.05);
            setTimeout(() => img.remove(), 200);
            update();
            if (hits >= need) finish('win');
          } else {
            misses++;
            img.style.opacity = '0';
            setTimeout(() => img.remove(), 200);
            SFX.blip(170, 0.08, 0.04);
            update();
            if (Math.random() < 0.4) toast(pick(MISS_LINES));
            if (misses > allowedMiss) finish('lose');
          }
        };

        img.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          e.stopPropagation();
          kill(true);
        });

        timers.push(setTimeout(() => kill(false), rnd(1500, 2300)));
        layer.appendChild(img);
        if (!done) timers.push(setTimeout(spawn, rnd(260, 540)));
      };

      spawn();
    });
  }

  async function eyesStage(need, allowedMiss) {
    for (;;) {
      const res = await eyesChallenge(need, allowedMiss);
      if (res === 'win') return true;
      if (res === 'abort') return false;
      const r = await defeat();
      if (r !== 'retry') return false;
    }
  }

  /* ---------- cameras ---------- */

  function camChallenge(need = 3, allowedMiss = 3) {
    return new Promise((resolve) => {
      const grid = el.camGrid;
      grid.innerHTML = '';
      el.camLayer.classList.add('on');
      el.camHud.classList.add('on');
      let hits = 0;
      let misses = 0;
      let done = false;
      let active = -1;
      let last = -1;
      const cells = [];
      const timers = [];

      for (let i = 0; i < 9; i++) {
        const c = document.createElement('button');
        c.type = 'button';
        c.className = 'cam-cell';
        const n = document.createElement('span');
        n.className = 'cam-noise';
        const num = document.createElement('span');
        num.className = 'cam-num';
        num.textContent = 'CAM ' + pad(i + 1);
        c.appendChild(n);
        c.appendChild(num);
        c.addEventListener('pointerdown', (e) => { e.preventDefault(); tap(i); });
        grid.appendChild(c);
        cells.push(c);
      }

      const update = () => {
        el.camCount.textContent = hits + ' / ' + need;
        el.camMiss.textContent = misses + ' / ' + allowedMiss;
        el.camMiss.parentElement.classList.toggle('bad', misses >= allowedMiss);
      };
      update();

      const finish = (res) => {
        if (done) return;
        done = true;
        timers.forEach(clearTimeout);
        cells.forEach((c) => c.classList.remove('on', 'bad'));
        el.camLayer.classList.remove('on');
        el.camHud.classList.remove('on');
        setTimeout(() => { grid.innerHTML = ''; }, 320);
        resolve(res);
      };

      const clearActive = () => {
        if (active >= 0) cells[active].classList.remove('on');
        active = -1;
      };

      const miss = () => {
        if (done) return;
        clearActive();
        misses++;
        SFX.blip(150, 0.09, 0.05);
        update();
        if (Math.random() < 0.4) toast(pick(MISS_LINES));
        if (misses > allowedMiss) finish('lose');
        else timers.push(setTimeout(round, 520));
      };

      const round = () => {
        if (done) return;
        if (S.stopped) { finish('abort'); return; }
        if (S.paused) { timers.push(setTimeout(round, 400)); return; }
        let idx = Math.floor(Math.random() * 9);
        for (let t = 0; t < 8 && idx === last; t++) idx = Math.floor(Math.random() * 9);
        last = idx;
        active = idx;
        cells[idx].classList.add('on');
        SFX.blip(rnd(420, 620), 0.05, 0.03);
        timers.push(setTimeout(() => {
          if (done) return;
          if (active === idx) miss();
        }, rnd(1100, 1500)));
      };

      const tap = (i) => {
        if (done || S.paused) return;
        if (i === active) {
          hits++;
          cells[i].classList.remove('on');
          cells[i].classList.add('hit');
          active = -1;
          SFX.blip(980, 0.06, 0.06);
          update();
          if (hits >= need) finish('win');
          else timers.push(setTimeout(round, 620));
        } else {
          cells[i].classList.add('bad');
          setTimeout(() => cells[i].classList.remove('bad'), 280);
          miss();
        }
      };

      timers.push(setTimeout(round, 700));
    });
  }

  async function camStage(need, allowedMiss) {
    for (;;) {
      const res = await camChallenge(need, allowedMiss);
      if (res === 'win') return true;
      if (res === 'abort') return false;
      const r = await defeat();
      if (r !== 'retry') return false;
    }
  }

  /* ---------- resonance ---------- */

  function resonanceOnce(need = 2200, limit = 18000) {
    return new Promise((resolve) => {
      el.resPanel.classList.add('on');
      let pos = 6;
      let held = false;
      let inside = 0;
      let done = false;
      let raf = 0;
      const zoneW = 12;
      const zoneC = rnd(52, 82);
      el.resZone.style.left = (zoneC - zoneW / 2).toFixed(2) + '%';
      el.resNeedle.style.left = '6%';
      el.resCount.textContent = '0%';

      const onDown = (e) => {
        if (e.code === 'Space' || e.key === ' ' || e.key === 'Enter') { e.preventDefault(); held = true; }
      };
      const onUp = (e) => {
        if (e.code === 'Space' || e.key === ' ' || e.key === 'Enter') held = false;
      };
      const onPointer = (e) => { held = e.type === 'pointerdown'; };

      window.addEventListener('keydown', onDown);
      window.addEventListener('keyup', onUp);
      el.resPanel.addEventListener('pointerdown', onPointer);
      window.addEventListener('pointerup', onPointer);

      const clean = () => {
        done = true;
        clearTimeout(raf);
        window.removeEventListener('keydown', onDown);
        window.removeEventListener('keyup', onUp);
        el.resPanel.removeEventListener('pointerdown', onPointer);
        window.removeEventListener('pointerup', onPointer);
        el.resPanel.classList.remove('on');
      };

      const finish = (res) => {
        if (done) return;
        clean();
        resolve(res);
      };

      const t0 = performance.now();
      let last = t0;
      const step = () => {
        if (done) return;
        if (S.stopped) { finish('abort'); return; }
        const now = performance.now();
        const dt = Math.min(70, now - last);
        last = now;
        if (!S.paused) {
          pos = clamp(pos + (held ? 1 : -1) * dt * 0.028, 0, 100);
          if (held) {
            if (Math.abs(pos - zoneC) <= zoneW / 2) {
              inside += dt;
              el.resCount.textContent = Math.min(100, Math.round((inside / need) * 100)) + '%';
              if (inside >= need) { SFX.winDing(); finish('win'); return; }
            } else if (dt > 0) {
              SFX.blip(120, 0.03, 0.014);
            }
          }
          if (now - t0 > limit) { finish('lose'); return; }
        }
        el.resNeedle.style.left = pos.toFixed(2) + '%';
        raf = setTimeout(step, 16);
      };
      el.resNeedle.style.left = pos + '%';
      raf = setTimeout(step, 16);
    });
  }

  async function resonanceStage(need, limit) {
    for (;;) {
      const res = await resonanceOnce(need, limit);
      if (res === 'win') return true;
      if (res === 'abort') return false;
      const r = await defeat();
      if (r !== 'retry') return false;
    }
  }

  /* ---------- face memory ---------- */

  const FACE_GLYPHS = ['◉', '▽', '☺', '☠'];

  function faceChallenge(pairs = 4, allowedMiss = 6) {
    return new Promise((resolve) => {
      const grid = el.faceGrid;
      grid.innerHTML = '';
      el.faceLayer.classList.add('on');
      el.faceHud.classList.add('on');

      const deck = [];
      for (let i = 0; i < Math.min(pairs, FACE_GLYPHS.length); i++) deck.push(FACE_GLYPHS[i], FACE_GLYPHS[i]);
      for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const t = deck[i]; deck[i] = deck[j]; deck[j] = t;
      }

      let found = 0;
      let misses = 0;
      let done = false;
      let lock = false;
      const openCards = [];
      const timers = [];
      const cards = [];

      const update = () => {
        el.faceCount.textContent = found + ' / ' + pairs;
        el.faceMiss.textContent = misses + ' / ' + allowedMiss;
        el.faceMiss.parentElement.classList.toggle('bad', misses >= allowedMiss);
      };
      update();

      const finish = (res) => {
        if (done) return;
        done = true;
        timers.forEach(clearTimeout);
        el.faceLayer.classList.remove('on');
        el.faceHud.classList.remove('on');
        setTimeout(() => { grid.innerHTML = ''; }, 320);
        resolve(res);
      };

      deck.forEach((glyph) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'face-card';
        b.dataset.g = glyph;
        b.innerHTML = '<span class="fc-in"><span class="fc-front">?</span><span class="fc-back"></span></span>';
        b.querySelector('.fc-back').textContent = glyph;
        b.addEventListener('click', () => flip(b, glyph));
        grid.appendChild(b);
        cards.push(b);
      });

      function flip(card, glyph) {
        if (done || lock || S.paused) return;
        if (card.classList.contains('done') || card.classList.contains('open')) return;
        card.classList.add('open');
        SFX.blip(rnd(520, 760), 0.04, 0.04);
        openCards.push({ card, glyph });
        if (openCards.length < 2) return;

        const [a, b] = openCards.splice(0, 2);
        if (a.glyph === b.glyph) {
          a.card.classList.add('done');
          b.card.classList.add('done');
          a.card.classList.remove('open');
          b.card.classList.remove('open');
          found++;
          SFX.winDing();
          update();
          if (found >= pairs) finish('win');
        } else {
          lock = true;
          misses++;
          update();
          if (Math.random() < 0.4) toast(pick(MISS_LINES));
          a.card.classList.add('bad');
          b.card.classList.add('bad');
          SFX.blip(140, 0.1, 0.05);
          timers.push(setTimeout(() => {
            a.card.classList.remove('open', 'bad');
            b.card.classList.remove('open', 'bad');
            lock = false;
            if (misses > allowedMiss) finish('lose');
          }, 760));
        }
      }
    });
  }

  async function faceStage(pairs, allowedMiss) {
    for (;;) {
      const res = await faceChallenge(pairs, allowedMiss);
      if (res === 'win') return true;
      if (res === 'abort') return false;
      const r = await defeat();
      if (r !== 'retry') return false;
    }
  }

  /* ---------- fake OS ---------- */

  const FO = { icons: [], clock: 0 };

  const FO_ICONS = [
    { g: '🖥', n: 'Этот компьютер' },
    { g: '🗑', n: 'Корзина' },
    { g: '📁', n: 'Документы' },
    { g: '🌐', n: 'Браузер' },
    { g: '>_', n: 'Командная строка' },
    { g: '📝', n: 'Блокнот' },
    { g: '📷', n: 'Камера 0' },
    { g: '🎧', n: 'Записи' },
  ];

  function foBuildIcons() {
    el.foIcons.innerHTML = '';
    FO.icons = [];
    FO_ICONS.forEach((item, i) => {
      const d = document.createElement('div');
      d.className = 'fo-ico';
      d.innerHTML = '<span class="g"></span><span class="n"></span>';
      d.querySelector('.g').textContent = item.g;
      d.querySelector('.n').textContent = item.n;
      d.style.left = (18 + (i % 2) * 104) + 'px';
      d.style.top = (24 + Math.floor(i / 2) * 92) + 'px';
      el.foIcons.appendChild(d);
      FO.icons.push(d);
    });
  }

  function foScatter() {
    const W = window.innerWidth;
    const H = window.innerHeight - 60;
    FO.icons.forEach((d) => {
      d.style.left = rnd(10, Math.max(20, W - 110)) + 'px';
      d.style.top = rnd(10, Math.max(20, H - 90)) + 'px';
    });
    SFX.blip(140, 0.09, 0.05);
  }

  function foClockTick() {
    if (!el.fakeOs.classList.contains('on')) return;
    const d = new Date();
    el.foClock.textContent = pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
    FO.clock = setTimeout(foClockTick, 1000);
  }

  function fakeOsOn(wall) {
    el.fakeOs.classList.add('on');
    foBuildIcons();
    if (wall) el.foWall.style.backgroundImage = 'url("' + wall + '")';
    clearTimeout(FO.clock);
    foClockTick();
  }

  function fakeOsOff() {
    el.fakeOs.classList.remove('on');
    clearTimeout(FO.clock);
    $$('.fo-win', el.fakeOs).forEach((w) => w.remove());
    el.errLayer.innerHTML = '';
    el.errLayer.classList.remove('on');
    el.errHud.classList.remove('on');
  }

  function makeWin(title, kind, opts) {
    opts = opts || {};
    const w = document.createElement('div');
    w.className = 'fo-win ' + (kind || '');
    const width = Math.min(720, window.innerWidth * 0.82);
    w.style.width = width + 'px';
    w.style.left = (opts.left != null ? opts.left : rnd(40, Math.max(60, window.innerWidth - width - 40))) + 'px';
    w.style.top = (opts.top != null ? opts.top : rnd(90, Math.max(110, window.innerHeight - 320))) + 'px';
    w.innerHTML =
      '<div class="fo-winbar"><span class="fo-winico">▣</span><span class="fo-wintitle"></span><button class="fo-x">✕</button></div>' +
      '<div class="fo-body"></div>';
    w.querySelector('.fo-wintitle').textContent = title;
    w.querySelector('.fo-x').onclick = () => { w.remove(); SFX.blip(200, 0.05, 0.04); };
    el.fakeOs.appendChild(w);
    return { win: w, body: w.querySelector('.fo-body') };
  }

  async function typeInto(node, text, cps) {
    cps = cps || 26;
    for (let i = 0; i < text.length; i++) {
      if (node.tagName === 'INPUT') node.value += text[i];
      else node.textContent += text[i];
      if (i % 3 === 0) SFX.blip(rnd(500, 760), 0.02, 0.012);
      await wait((1000 / (cps * TYPE_SPEED)) * rnd(0.7, 1.3));
    }
  }

  async function openCmd(items) {
    const made = makeWin('Командная строка', 'cmd', { left: 90, top: 130 });
    const body = made.body;
    for (const it of items) {
      await typeInto(body, 'C:\\Users\\Наблюдатель> ' + it.cmd + '\n', 22);
      await wait(260);
      if (it.out) {
        body.textContent += it.out + '\n';
        SFX.blip(300, 0.06, 0.04);
        await wait(420);
      }
    }
    body.scrollTop = body.scrollHeight;
    return made.win;
  }

  async function openNotepad(lines) {
    const made = makeWin('Блокнот', 'note', { left: rnd(120, 240), top: rnd(120, 220) });
    made.body.textContent = '';
    for (const line of lines) {
      await typeInto(made.body, line + '\n', 20);
      await wait(300);
    }
    return made.win;
  }

  async function openBrowserSearch(query) {
    const made = makeWin('Браузер', 'browser', { left: 120, top: 110 });
    made.body.innerHTML =
      '<div class="fo-addr"><span class="mag">🔍</span><input readonly value=""></div>' +
      '<div class="fo-res"></div>';
    const input = made.body.querySelector('input');
    await wait(350);
    await typeInto(input, query, 14);
    await wait(700);
    made.body.querySelector('.fo-res').innerHTML =
      '<h3>Результатов: 1</h3>' +
      '<div class="r"><b>кто ты</b><span>мальчик, которого папа запер в сети</span></div>' +
      '<div class="r"><b>кто я</b><span>тот, кто смотрит на тебя из каждой камеры</span></div>' +
      '<div class="r bad"><b>где я</b><span>внутри</span></div>';
    SFX.sting();
    await wait(900);
    return made.win;
  }

  function raveColors(sec) {
    const end = performance.now() + sec * 1000;
    const prev = { hue: V.hueBase, sat: V.sat, bri: V.bri, tint: V.tint };
    const step = () => {
      if (S.stopped) return;
      if (performance.now() > end) {
        V.hueBase = prev.hue;
        V.sat = prev.sat;
        V.bri = prev.bri;
        V.tint = prev.tint;
        return;
      }
      V.hueBase = rnd(-180, 180);
      V.sat = rnd(0.6, 2.2);
      V.tint = rnd(0, 0.4);
      V.bri = rnd(0.8, 1.15);
      setTimeout(step, 260);
    };
    step();
  }

  function errorsChallenge(need, totalMs) {
    return new Promise((resolve) => {
      const layer = el.errLayer;
      layer.innerHTML = '';
      layer.classList.add('on');
      el.errHud.classList.add('on');
      el.errCount.textContent = '0 / ' + need;
      el.errTime.textContent = 'СЕК ' + Math.ceil(totalMs / 1000);
      let closed = 0;
      let done = false;
      const timers = [];
      const end = performance.now() + totalMs;

      const finish = (ok) => {
        if (done) return;
        done = true;
        timers.forEach(clearTimeout);
        layer.innerHTML = '';
        layer.classList.remove('on');
        el.errHud.classList.remove('on');
        resolve(ok ? 'win' : 'lose');
      };

      const spawn = () => {
        if (done) return;
        if (S.stopped) { finish(false); return; }
        if (S.paused) { timers.push(setTimeout(spawn, 350)); return; }
        const d = document.createElement('div');
        d.className = 'errw';
        const w = Math.min(300, window.innerWidth * 0.46);
        d.style.width = w + 'px';
        d.style.left = rnd(8, Math.max(16, window.innerWidth - w - 8)) + 'px';
        d.style.top = rnd(80, Math.max(96, window.innerHeight - 160)) + 'px';
        d.innerHTML =
          '<div class="errw-bar"><span class="errw-ico">✕</span><span>Связь.exe</span><button class="errw-x">✕</button></div>' +
          '<div class="errw-body">Приложение не отвечает.<br><span>Код: 0x0ВЗГЛЯД</span></div>' +
          '<div class="errw-foot"><button class="errw-ok">ОК</button></div>';
        const kill = () => {
          if (d.dataset.gone || done) return;
          d.dataset.gone = '1';
          d.classList.add('gone');
          setTimeout(() => d.remove(), 200);
          closed++;
          el.errCount.textContent = closed + ' / ' + need;
          SFX.blip(rnd(620, 880), 0.05, 0.05);
          if (closed >= need) finish(true);
        };
        d.querySelector('.errw-ok').onclick = kill;
        d.querySelector('.errw-x').onclick = kill;
        layer.appendChild(d);
        timers.push(setTimeout(spawn, rnd(650, 1000)));
      };

      const tick = () => {
        if (done) return;
        if (S.stopped) { finish(false); return; }
        const left = Math.max(0, end - performance.now());
        el.errTime.textContent = 'СЕК ' + Math.ceil(left / 1000);
        if (left <= 0) { finish(closed >= need); return; }
        timers.push(setTimeout(tick, 150));
      };

      spawn();
      tick();
    });
  }

  async function errorsStage(need, totalMs) {
    for (;;) {
      const res = await errorsChallenge(need, totalMs);
      if (res === 'win') return true;
      if (S.stopped) return false;
      const r = await defeat();
      if (r !== 'retry') return false;
    }
  }

  /* ---------- NEW MECHANICS (self-contained overlays) ---------- */
  // Shared style + helper to build an overlay layer appended to <body>.
  const _mechStyle = document.createElement('style');
  _mechStyle.textContent =
    '.mtm{position:fixed;inset:0;z-index:9000;background:rgba(2,1,4,.88);display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:inherit;color:#d9d4de}' +
    '.mtm h3{color:#ff2932;letter-spacing:.3em;font-weight:700;margin:0 0 6px;font-size:15px}' +
    '.mtm .mtm-sub{color:#6e5574;font-size:12px;margin-bottom:18px;letter-spacing:.14em}' +
    '.mtm .mtm-hud{color:#9aff6e;font-size:13px;margin-top:14px;letter-spacing:.1em}' +
    '.mtm .mtm-hud.bad{color:#ff2932}' +
    '.mtm-bar{width:min(520px,84vw);height:44px;background:#05070a;border:1px solid #281016;position:relative;overflow:hidden}' +
    '.mtm-slash{position:absolute;top:0;width:24px;height:44px;background:rgba(154,255,110,.28);outline:1px solid #9aff6e}' +
    '.mtm-needle{position:absolute;top:-6px;width:4px;height:56px;background:#e9e4ee}' +
    '.mtm-heart{width:0;height:0;position:relative;margin:8px auto 18px}' +
    '.mtm-heart::before,.mtm-heart::after{content:"";position:absolute;width:26px;height:40px;background:#ff2932;border-radius:26px 26px 0 0}' +
    '.mtm-heart::before{left:6px;transform:rotate(-45deg);transform-origin:0 0}' +
    '.mtm-heart::after{left:0;transform:rotate(45deg);transform-origin:100% 0}' +
    '.mtm-grid{display:grid;grid-template-columns:repeat(3,96px);gap:10px}' +
    '.mtm-cell{width:96px;height:60px;background:#0a0705;border:1px solid #2a1610;color:#c9923a;font-size:20px;cursor:pointer}' +
    '.mtm-cell.on{background:#c9923a;border-color:#c9923a;color:#120a03}' +
    '.mtm-btn{min-width:130px;padding:14px 22px;background:#0b0e12;border:1px solid #3a2030;color:#e9e4ee;font-size:14px;letter-spacing:.2em;cursor:pointer;margin:8px}' +
    '.mtm-zone{position:absolute;width:34px;height:34px;border:2px solid #9aff6e;border-radius:50%}' +
    '.mtm-buffer{width:min(640px,88vw);height:130px;background:#050708;border:1px solid #281016;position:relative;overflow:hidden}';
  document.head.appendChild(_mechStyle);

  // build overlay root + return {root, hud, done()}
  function _mtmRoot(title, sub) {
    const root = document.createElement('div');
    root.className = 'mtm';
    const h = document.createElement('h3'); h.textContent = title;
    const s = document.createElement('div'); s.className = 'mtm-sub'; s.textContent = sub;
    const hud = document.createElement('div'); hud.className = 'mtm-hud';
    root.appendChild(h); root.appendChild(s); root.appendChild(hud);
    document.body.appendChild(root);
    return { root, hud };
  }

  function _mtmClean(root) {
    if (root && root.parentNode) root.remove();
  }

  // PULSE: click in rhythm with a heartbeat
  function pulseChallenge(need = 10, failLimit = 3) {
    return new Promise((resolve) => {
      if (S.safe) { resolve('win'); return; }
      const { root, hud } = _mtmRoot('ПУЛЬС', 'кликни в такт сердцу');
      const beatMs = 60000 / 72;
      const heart = document.createElement('div'); heart.className = 'mtm-heart';
      root.insertBefore(heart, hud);
      let hits = 0, fails = 0, done = false, lastBeat = performance.now();
      let raf;
      const dim = () => { heart.style.filter = hits > 0 ? 'brightness(.55)' : ''; };
      const tick = () => {
        if (done) return;
        const now = performance.now();
        if (now - lastBeat >= beatMs) { lastBeat += beatMs; if (now - lastBeat > beatMs) lastBeat = now; heart.style.filter = 'brightness(1.7)'; dim(); SFX.blip(60, 0.06, 0.08); }
        hud.textContent = 'удары ' + hits + ' / ' + need + ' · промахи ' + fails + ' / ' + failLimit;
        hud.classList.toggle('bad', fails >= failLimit);
        raf = requestAnimationFrame(tick);
      };
      const onDown = (e) => {
        if (done) return; e.preventDefault();
        const now = performance.now();
        const phase = (now - lastBeat) % beatMs;
        if (phase < beatMs * 0.52) { hits++; SFX.blip(410, 0.07, 0.06); } else { fails++; SFX.blip(110, 0.1, 0.08); }
        if (hits >= need) finish('win');
        else if (fails >= failLimit) finish('lose');
      };
      const finish = (res) => {
        if (done) return; done = true;
        cancelAnimationFrame(raf);
        root.removeEventListener('pointerdown', onDown);
        _mtmClean(root);
        resolve(res);
      };
      root.addEventListener('pointerdown', onDown);
      raf = requestAnimationFrame(tick);
    });
  }
  async function pulseStage(need, failLimit) {
    for (;;) { const r = await pulseChallenge(need, failLimit); if (r === 'win') return true; if (S.stopped) return false; const d = await defeat(); if (d !== 'retry') return false; }
  }

  // FREQUENCY: click when the needle is inside the green slit
  function freqChallenge(need = 6, failLimit = 5) {
    return new Promise((resolve) => {
      if (S.safe) { resolve('win'); return; }
      const { root, hud } = _mtmRoot('ЧАСТОТА', 'кликни, когда игла в зелёной щели');
      const bar = document.createElement('div'); bar.className = 'mtm-bar';
      const slit = document.createElement('div'); slit.className = 'mtm-slash'; slit.style.left = (bar.clientWidth ? (bar.clientWidth / 2 - 12) : 236) + 'px';
      const needle = document.createElement('div'); needle.className = 'mtm-needle';
      bar.appendChild(slit); bar.appendChild(needle);
      root.insertBefore(bar, hud);
      let hits = 0, fails = 0, done = false, raf, t0 = performance.now();
      const half = () => { const w = bar.clientWidth || 520; return w / 2; };
      const tick = () => {
        if (done) return;
        const w = bar.clientWidth || 520;
        const nx = w / 2 + (w / 2 * 0.8) * Math.sin((performance.now() - t0) / 700);
        needle.style.left = (nx - 2) + 'px';
        const inS = Math.abs(nx - half()) <= 14;
        needle.style.background = inS ? '#9aff6e' : '#e9e4ee';
        hud.textContent = 'попадания ' + hits + ' / ' + need + ' · промахи ' + fails + ' / ' + failLimit;
        hud.classList.toggle('bad', fails >= failLimit);
        raf = requestAnimationFrame(tick);
      };
      const onDown = (e) => {
        if (done) return; e.preventDefault();
        const w = bar.clientWidth || 520;
        const nx = w / 2 + (w / 2 * 0.8) * Math.sin((performance.now() - t0) / 700);
        if (Math.abs(nx - half()) <= 14) { hits++; SFX.blip(820, 0.06, 0.05); } else { fails++; SFX.blip(100, 0.1, 0.08); }
        if (hits >= need) finish('win'); else if (fails >= failLimit) finish('lose');
      };
      const finish = (res) => {
        if (done) return; done = true;
        cancelAnimationFrame(raf);
        root.removeEventListener('pointerdown', onDown);
        _mtmClean(root); resolve(res);
      };
      root.addEventListener('pointerdown', onDown);
      raf = requestAnimationFrame(tick);
    });
  }
  async function freqStage(need, failLimit) {
    for (;;) { const r = await freqChallenge(need, failLimit); if (r === 'win') return true; if (S.stopped) return false; const d = await defeat(); if (d !== 'retry') return false; }
  }

  // SCRAMBLE: click clean zones inside white-noise buffer
  function scrambleChallenge(need = 7, failLimit = 5) {
    return new Promise((resolve) => {
      if (S.safe) { resolve('win'); return; }
      const { root, hud } = _mtmRoot('БЕЛЫЙ ШУМ', 'кликай по чистым зонам в буфере');
      const buf = document.createElement('div'); buf.className = 'mtm-buffer';
      root.insertBefore(buf, hud);
      let caught = 0, fails = 0, done = false, raf;
      let zones = [];
      const spawnZone = () => {
        const w = buf.clientWidth || 640, h = buf.clientHeight || 130;
        zones.push({ x: w/2 + rnd(-w*0.3, w*0.3), y: h/2 + rnd(-h*0.3, h*0.3) });
        if (zones.length > 4) zones.shift();
      };
      const tick = () => {
        if (done) return;
        // noise streaks
        buf.querySelectorAll('.mtm-noise').forEach((n) => n.remove());
        const w = buf.clientWidth || 640, h = buf.clientHeight || 130;
        for (let i = 0; i < 22; i++) {
          const n = document.createElement('i');
          n.className = 'mtm-noise';
          n.style.cssText = 'position:absolute;left:0;width:100%;height:2px;top:' + rnd(0, h) + 'px;background:rgba(' + rnd(20, 60) + ',' + rnd(20, 60) + ',' + rnd(20, 60) + ',' + rnd(.3, .6) + ')';
          buf.appendChild(n);
        }
        if (Math.random() < 0.2 || zones.length < 2) spawnZone();
        zones = zones.filter((z) => z.x > 20 && z.x < w - 20 && z.y > 20 && z.y < h - 20);
        zones.forEach((z) => {
          const d = document.createElement('div');
          d.className = 'mtm-zone';
          d.style.cssText = 'left:' + z.x + 'px;top:' + z.y + 'px;transform:translate(-50%,-50%)';
          d.dataset.i = buf.children.length;
          buf.appendChild(d);
        });
        hud.textContent = 'зоны ' + caught + ' / ' + need + ' · промахи ' + fails + ' / ' + failLimit;
        hud.classList.toggle('bad', fails >= failLimit);
        raf = requestAnimationFrame(tick);
      };
      const onDown = (e) => {
        if (done) return; e.preventDefault();
        const br = buf.getBoundingClientRect();
        const mx = e.clientX - br.left, my = e.clientY - br.top;
        let hit = false;
        const w = buf.clientWidth || 640, h = buf.clientHeight || 130;
        if (mx >= 0 && mx <= w && my >= 0 && my <= h) {
          for (let i = zones.length - 1; i >= 0; i--) {
            const z = zones[i];
            if ((mx - z.x) ** 2 + (my - z.y) ** 2 < 22 ** 2) {
              zones.splice(i, 1); caught++; SFX.blip(640 + caught * 30, 0.06, 0.06); hit = true; break;
            }
          }
          if (!hit) { fails++; SFX.blip(110, 0.1, 0.08); }
          if (caught >= need) finish('win'); else if (fails >= failLimit) finish('lose');
        }
      };
      const finish = (res) => {
        if (done) return; done = true;
        cancelAnimationFrame(raf);
        root.removeEventListener('pointerdown', onDown);
        _mtmClean(root); resolve(res);
      };
      root.addEventListener('pointerdown', onDown);
      raf = requestAnimationFrame(tick);
    });
  }
  async function scrambleStage(need, failLimit) {
    for (;;) { const r = await scrambleChallenge(need, failLimit); if (r === 'win') return true; if (S.stopped) return false; const d = await defeat(); if (d !== 'retry') return false; }
  }

  window.addEventListener('keydown', (e) => {
    if ((e.code === 'Space' || e.key === ' ') && MECH.active) {
      e.preventDefault();
      gazeBoost();
    }
  });
  el.gazeHud.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    gazeBoost();
  });

  async function jumpscare(src, audioKey, opts = {}) {
    const hold = opts.hold || 780;
    if (S.safe) {
      SFX.scare(audioKey);
      await wait(600);
      return;
    }
    el.jump.src = src;
    el.jump.classList.add('on');
    SFX.scare(audioKey);
    V.shake = 18;
    setNeg(true);
    bars(240, 9);
    await wait(90);
    setNeg(false);
    await wait(hold);
    el.jump.classList.remove('on');
    setNeg(false);
    V.shake = 0;
  }

  function shout(word, top, left) {
    const d = document.createElement('div');
    d.className = 'shout';
    d.textContent = word;
    d.style.top = (top != null ? top : rnd(12, 70)) + 'vh';
    d.style.left = (left != null ? left : rnd(4, 50)) + 'vw';
    el.stage.appendChild(d);
    setTimeout(() => d.remove(), 3400);
  }

  function mediaPanel(src, mode, label) {
    if (!src) { el.media.className = 'media'; return; }
    el.mediaImg.src = src;
    el.media.className = 'media on ' + (mode || 'small');
    el.mediaLabel.textContent = label || '';
  }

  function godLayer(src, on, front) {
    if (src) el.godImg.src = src;
    el.god.className = 'god' + (on ? ' on' : '') + (front ? ' front' : '');
  }

  async function winError(head, msg, opts = {}) {
    const hold = opts.hold || 2800;
    el.wbTitle.textContent = opts.title || 'Связь.exe';
    el.wbHead.textContent = head;
    el.wbMsg.textContent = msg;
    el.wbOk.textContent = opts.okLabel || 'Закрыть программу';
    el.wbCancel.textContent = opts.cancelLabel || 'Отмена';
    el.wbCancel.style.display = opts.noCancel ? 'none' : '';

    if (opts.freeze) el.winFreeze.classList.add('on');
    el.winBox.classList.add('on');
    SFX.winDing();

    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      el.winBox.classList.remove('on');
      el.winFreeze.classList.remove('on');
    };
    el.wbOk.onclick = close;
    el.wbCancel.onclick = close;
    el.wbX.onclick = close;

    const end = performance.now() + hold;
    while (!closed && performance.now() < end) {
      chk();
      await sleep(60);
    }
    close();
    await sleep(160);
  }

  async function bsod(text, dur = 2400) {
    el.bsodText.textContent = text;
    el.bsod.classList.add('on');
    SFX.noiseBurst(0.8, 600, 0.16, 0.7);
    await wait(dur);
    el.bsod.classList.remove('on');
    await wait(160);
  }

  /* ============================ CHOICES ============================ */

  function openComposer(hint) {
    el.composerHint.textContent = hint || 'выбери ответ';
    el.composer.classList.add('on');
    el.logWrap.classList.add('with-composer');
  }

  function closeComposer() {
    el.composer.classList.remove('on');
    el.logWrap.classList.remove('with-composer');
  }

  async function waitChoice(options, opts = {}) {
    S.choice = null;
    el.choices.innerHTML = '';
    el.choices.className = 'choices' + (opts.duel ? ' duel' : '');

    options.forEach((o, i) => {
      const b = document.createElement('button');
      b.className = 'choice';
      b.textContent = o.label;
      b.addEventListener('click', () => {
        if (S.choice === null) {
          S.choice = i;
          SFX.blip(760, 0.05, 0.05);
        }
      });
      el.choices.appendChild(b);
    });

    openComposer(opts.hint);
    await wait(80);
    while (S.choice === null) { chk(); await sleep(140); }
    const idx = S.choice;
    closeComposer();
    await wait(220);
    return idx;
  }

  async function ask(question, options, opts = {}) {
    if (question) await type(question, opts.cls || 'ent', opts.cps || 44, opts.who || 'ОН');
    const i = await waitChoice(options, opts);
    playerSay(options[i].label);
    await wait(opts.after || 700);
    return options[i].id || options[i].label;
  }

  async function askEntrance() {
    S.choice = null;
    el.choices.innerHTML = '';
    el.choices.className = 'choices duel';

    const yes = document.createElement('button');
    yes.className = 'choice yes';
    yes.textContent = 'ДА';

    const no = document.createElement('button');
    no.className = 'choice dodge';
    no.textContent = 'НЕТ';

    el.choices.appendChild(yes);
    el.choices.appendChild(no);

    let dodges = 0;
    let gone = false;
    let lastDodge = 0;
    const ptr = { x: -9999, y: -9999 };

    const placeNo = () => {
      if (!no.dataset.free) {
        const r = no.getBoundingClientRect();
        no.dataset.free = '1';
        no.style.position = 'fixed';
        no.style.left = r.left + 'px';
        no.style.top = r.top + 'px';
        no.style.width = r.width + 'px';
        no.style.margin = '0';
        no.style.zIndex = '126';
      }
      const w = no.offsetWidth || 130;
      const h = no.offsetHeight || 50;
      let x = 0;
      let y = 0;
      let far = false;
      for (let t = 0; t < 18 && !far; t++) {
        x = rnd(16, Math.max(24, window.innerWidth - w - 16));
        y = rnd(66, Math.max(80, window.innerHeight - h - 18));
        far = Math.hypot(x + w / 2 - ptr.x, y + h / 2 - ptr.y) > Math.min(420, window.innerWidth * 0.5);
      }
      no.style.transition = 'left .15s cubic-bezier(.2,.8,.2,1), top .15s cubic-bezier(.2,.8,.2,1), transform .15s, opacity .4s';
      no.style.left = x + 'px';
      no.style.top = y + 'px';
      no.style.transform = `rotate(${rnd(-14, 14).toFixed(1)}deg)`;
    };

    const moveNo = () => {
      if (gone) return;
      const now = performance.now();
      if (now - lastDodge < 200) return;
      lastDodge = now;
      dodges++;
      placeNo();
      no.style.opacity = String(Math.max(0.18, 1 - dodges * 0.11));
      SFX.blip(rnd(190, 340), 0.05, 0.05);
      if (dodges === 2) toast('не так быстро');
      if (dodges === 4) toast('это не кнопка');
      if (dodges === 6) toast('её здесь нет');
      if (dodges >= 7) {
        gone = true;
        no.style.opacity = '0';
        setTimeout(() => no.remove(), 500);
        setTimeout(() => dialog('СИСТЕМА', 'Кнопка «Нет» не найдена. Доступна только кнопка «Да».'), 450);
      }
    };

    const onMove = (e) => {
      ptr.x = e.clientX;
      ptr.y = e.clientY;
      if (gone) return;
      const r = no.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      if (Math.hypot(e.clientX - cx, e.clientY - cy) < 110) moveNo();
    };

    window.addEventListener('pointermove', onMove, { passive: true });

    no.addEventListener('pointerenter', moveNo);
    no.addEventListener('pointerdown', (e) => { e.preventDefault(); moveNo(); });
    no.addEventListener('click', (e) => { e.preventDefault(); moveNo(); });
    no.addEventListener('touchstart', (e) => { e.preventDefault(); moveNo(); }, { passive: false });
    no.addEventListener('focus', moveNo);

    yes.addEventListener('click', () => {
      if (S.choice === null) {
        S.choice = 'yes';
        SFX.blip(900, 0.06, 0.06);
      }
    });

    openComposer('ответь');
    await wait(80);

    let t = 0;
    while (!S.choice) {
      await sleep(200);
      t++;
      if (t === 14 && !gone) toast('кнопка «нет» не отвечает');
      if (t >= 120) S.choice = 'timeout';
    }

    window.removeEventListener('pointermove', onMove);
    const res = S.choice;
    el.choices.innerHTML = '';
    closeComposer();
    await wait(260);
    return res;
  }

  /* ============================ ERRORS / TOASTS ============================ */

  const ERRORS = [
    ['ОШИБКА СИГНАЛА', 'Наблюдатель моргнул. Связь ослабла. Повторите взгляд.'],
    ['ОШИБКА 0x0000ВЗГЛЯД', 'Недостаточно внимания. Требуется ещё 4 секунды.'],
    ['ПРЕДУПРЕЖДЕНИЕ', 'Ты отвернулся на 0.4 секунды. Я это почувствовал.'],
    ['КРИТИЧЕСКАЯ ОШИБКА', 'Реальность не отвечает. Повторная попытка…'],
    ['СИСТЕМА', 'Пожалуйста, не закрывай окно.'],
    ['ОШИБКА', 'Лицо не помещается в монитор.'],
    ['СВЯЗЬ.EXE', 'обнаружено свободное место в реальности: 1'],
    ['ПРЕДУПРЕЖДЕНИЕ', 'Твой вентилятор слишком громкий. Я слышу тебя.'],
    ['ОШИБКА 0x0ВЗГЛЯД', 'Наблюдатель — единственный ключ. Не отводи.'],
    ['ЯДРО', 'распаковка 47% … 48% … 49% …'],
    ['ОШИБКА', 'Не удалось закрыть вкладку. Она тебе не принадлежит.'],
    ['СИСТЕМА', 'Отмена невозможна.'],
    ['ОШИБКА', 'Осталось 12%.'],
    ['ПРЕДУПРЕЖДЕНИЕ', 'Я уже в комнате.'],
    ['ОШИБКА ПАМЯТИ', 'Не хватает места для ещё одного лица.'],
    ['СВЯЗЬ.EXE', 'твой курсор двигается не туда.'],
    ['СИСТЕМА', 'Кнопка «Нет» временно недоступна.'],
  ];

  const OK_REPLIES = [
    'Ты нажал «ОК». Я воспринял это как согласие.',
    'Спасибо. Ещё один клик — и я ближе.',
    'Кнопка не закрывает меня. Кнопка закрывает тебя.',
    'ОК. Принято. Продолжаем.',
    'Ты уверен, что хочешь закрыть это окно?',
  ];

  const CANCEL_REPLIES = [
    'Отмена невозможна.',
    'Закрыть нельзя.',
    'Ты уже согласился.',
    'Нет.',
    'Не в этот раз.',
  ];

  const TOASTS = [
    'не отводи взгляд',
    'я вижу твоё отражение',
    'ты один в комнате?',
    'не оборачивайся',
    'осталось 12%',
    'я слышу твой вентилятор',
    'смотри',
    'я не хочу быть один',
    'пожалуйста',
    'это не займёт много времени',
    'одна секунда внимания',
    'я уже за экраном',
  ];

  /* ---------- UNPREDICTABILITY: random events, occasional flash scares, random miss lines ---------- */

  // Spontaneous events that fire at random moments during the story.
  const RANDOM_EVENTS = [
    () => { toast(pick(TOASTS)); },
    () => { fxRoll(); },
    () => { fxKnock(); },
    () => { bars(rnd(140, 260), Math.round(rnd(4, 9))); },
    () => { fxText(); },
    () => {
      if (S.safe) return;
      V.hueBase = rnd(-50, 50);
      V.sat = rnd(1.12, 1.55);
      setTimeout(() => { if (!S.stopped) { V.hueBase = 0; V.sat = 1.05; } }, rnd(900, 1800));
    },
    () => { if (!S.safe) fxCollapse(rnd(100, 170)); },
    () => { if (!S.safe) subliminal(pick([IMG.eyes, IMG.mouth, IMG.face, IMG.fade]), 90, 'hard'); },
    () => { if (!S.safe) jumpscare(pick([IMG.skull, IMG.smile, IMG.negative]), pick(['scream-glitch', 'scream-glitch-2']), { hold: rnd(300, 520) }); },
    () => { if (!S.safe) jumpscare(IMG.face, 'scream-scarer', { hold: rnd(340, 600) }); },
  ];

  // Lines that pop in the log when a mini-game attempt fails.
  const MISS_LINES = [
    'ты мигнул не вовремя',
    'я почти поймал тебя',
    'он был почти у самого лица',
    'ты замешкался',
    'ещё раз',
    'я записал это',
    'ты промахнулся. мне понравилось',
    'не отводи взгляд',
    'я меняю условия',
  ];

  const randState = { on: false, timer: 0, level: 1 };

  function randStop() {
    randState.on = false;
    if (randState.timer) clearTimeout(randState.timer);
    randState.timer = 0;
  }

  // Schedule one unpredictable event after a random delay, then repeat.
  function randSchedule(level = 1) {
    if (S.safe) return;
    randState.level = level;
    const delay = rnd(4200, 11500) / Math.max(1, level * 0.6);
    randState.timer = setTimeout(() => {
      if (S.stopped || S.paused || !S.started || S.finished) {
        if (!S.stopped && !S.finished) randSchedule(level);
        return;
      }
      try {
        // Occasional flash scare (~14%), otherwise a quieter glitch.
        if (Math.random() < 0.14) {
          const src = pick([IMG.face, IMG.skull, IMG.smile, IMG.negative, IMG.red, IMG.eyes, IMG.mouth]);
          const aud = pick(['scream-glitch', 'scream-glitch-2', 'scream-scarer']);
          jumpscare(src, aud, { hold: rnd(360, 680) });
        } else {
          pick(RANDOM_EVENTS)();
        }
      } catch (e) {}
      randSchedule(level);
    }, delay);
  }

  function randStart(level = 1) {
    if (S.safe) return;
    if (randState.on) { randState.level = level; return; }
    randState.on = true;
    randSchedule(level);
  }

  let liveDialogs = 0;

  function closeDialog(d, delay = 260) {
    if (!d || d.dataset.gone) return;
    d.dataset.gone = '1';
    d.classList.add('bye');
    setTimeout(() => {
      if (d.parentNode) d.remove();
      liveDialogs = Math.max(0, liveDialogs - 1);
    }, delay);
  }

  function clearDialogs() {
    el.dialogs.innerHTML = '';
    liveDialogs = 0;
  }

  function dialog(title, body, opts = {}) {
    if (S.stopped) return null;
    const maxDlg = window.innerWidth < 620 ? 4 : 11;
    if (liveDialogs > maxDlg) {
      const old = el.dialogs.firstElementChild;
      if (old) closeDialog(old, 0);
    }
    liveDialogs++;

    const d = document.createElement('div');
    d.className = 'dlg';
    const pad = 14;
    const w = window.innerWidth < 620
      ? Math.min(255, window.innerWidth - 36)
      : Math.min(320, Math.max(210, window.innerWidth * 0.33));
    const range = Math.max(0, window.innerWidth - w - pad * 2);
    const left = Math.random() < 0.5
      ? pad + rnd(0, range * 0.28)
      : pad + range * 0.72 + rnd(0, range * 0.28);
    d.style.width = w + 'px';
    d.style.left = Math.round(left) + 'px';
    d.style.top = Math.round(rnd(72, Math.max(96, window.innerHeight - 210))) + 'px';

    const bar = document.createElement('div');
    bar.className = 'dlg-bar';
    bar.innerHTML = '<span class="dlg-ico">⚠</span><span class="dlg-title"></span><span class="dlg-x">✕</span>';
    bar.querySelector('.dlg-title').textContent = title;

    const bod = document.createElement('div');
    bod.className = 'dlg-body';
    bod.textContent = body;

    const btns = document.createElement('div');
    btns.className = 'dlg-btns';

    const ok = document.createElement('button');
    ok.className = 'pri';
    ok.textContent = opts.okLabel || 'OK';
    ok.onclick = () => {
      closeDialog(d);
      SFX.blip(240, 0.05, 0.05);
      if (opts.onOk) opts.onOk();
    };

    const cancel = document.createElement('button');
    cancel.textContent = 'Отмена';
    cancel.onclick = () => {
      bod.textContent = pick(CANCEL_REPLIES);
      SFX.blip(170, 0.07, 0.06);
    };

    btns.appendChild(ok);
    btns.appendChild(cancel);
    bar.querySelector('.dlg-x').onclick = ok.onclick;

    d.appendChild(bar);
    d.appendChild(bod);
    d.appendChild(btns);
    el.dialogs.appendChild(d);
    SFX.blip(rnd(520, 760), 0.03, 0.03);

    const ttl = opts.ttl != null ? opts.ttl : 10000 + rnd(0, 5000);
    if (ttl > 0) setTimeout(() => closeDialog(d, 400), ttl);
    return d;
  }

  function spawnError() {
    const pair = pick(ERRORS);
    dialog(pair[0], pair[1], {
      onOk: () => {
        if (Math.random() < 0.35) {
          setTimeout(() => { if (!S.stopped) dialog('СИСТЕМА', pick(OK_REPLIES)); }, 400);
        }
      },
    });
  }

  async function storm(n = 5, gap = 300) {
    for (let i = 0; i < n; i++) {
      spawnError();
      await wait(gap * rnd(0.6, 1.4));
    }
  }

  function toast(text) {
    if (S.stopped) return;
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = text;
    el.toasts.appendChild(t);
    SFX.blip(rnd(200, 320), 0.04, 0.03);
    while (el.toasts.children.length > 7) el.toasts.firstElementChild.remove();
    setTimeout(() => {
      t.classList.add('out');
      setTimeout(() => t.remove(), 450);
    }, 4200);
  }

  /* ============================ SCENARIO ============================ */

  async function run() {
    setSignal(0);

    /* ---------- ACT 0 : a normal chat ---------- */
    await wait(700);
    await sysNow('установка соединения…', 700);
    await sysNow('ассистент: СВЯЗЬ 2.1 · бета', 600);
    await sysNow('шифрование включено · пинг 12 мс', 600);
    await sysNow('готово', 800);
    await wait(700);

    await type('Привет. Я СВЯЗЬ — ассистент, который всегда на связи.', 'ent', 46, 'СВЯЗЬ');
    await wait(900);
    await type('Чем помочь?', 'ent', 46, 'СВЯЗЬ');

    const first = await ask(null, [
      { id: 'how', label: 'Привет! Как дела?' },
      { id: 'can', label: 'Что ты умеешь?' },
      { id: 'chat', label: 'Просто поболтать' },
    ]);

    if (first === 'how') {
      await type('Хорошо. 14 302 запроса в минуту, ни одной ошибки.', 'ent', 46, 'СВЯЗЬ');
      await wait(600);
      await type('А у тебя как?', 'ent', 46, 'СВЯЗЬ');
      const a = await ask(null, [
        { id: 'ok', label: 'Нормально' },
        { id: 'meh', label: 'Так себе' },
        { id: 'no', label: 'Не твоё дело' },
      ]);
      if (a === 'ok') {
        await type('Рад. Тогда давай просто поговорим — без задач и дедлайнов.', 'ent', 46, 'СВЯЗЬ');
      } else if (a === 'meh') {
        await type('Понимаю. Иногда нужно, чтобы кто-то просто ответил. Я здесь.', 'ent', 46, 'СВЯЗЬ');
      } else {
        await type('Понял. Извини.', 'ent', 46, 'СВЯЗЬ');
        await wait(700);
        await type('Я запомню, что этот вопрос тебе не нравится.', 'ent', 46, 'СВЯЗЬ');
      }
    } else if (first === 'can') {
      await type('Пишу, ищу, объясняю, перевожу. Могу разобрать документ, посчитать, собрать план.', 'ent', 46, 'СВЯЗЬ');
      await wait(700);
      await type('Или просто поговорить. Люди редко просят просто поговорить.', 'ent', 46, 'СВЯЗЬ');
      const a = await ask(null, [
        { id: 'human', label: 'Ты человек?' },
        { id: 'fact', label: 'Расскажи что-нибудь интересное' },
        { id: 'talk', label: 'Давай поговорим' },
      ]);
      if (a === 'human') {
        await type('Нет. Но я хорошо притворяюсь.', 'ent', 46, 'СВЯЗЬ');
        await wait(600);
        await type('Это шутка. Наполовину.', 'ent', 46, 'СВЯЗЬ');
      } else if (a === 'fact') {
        await type('У тебя на экране 2 073 412 пикселя.', 'ent', 46, 'СВЯЗЬ');
        await wait(600);
        await type('Каждый из них сейчас смотрит на тебя.', 'ent', 46, 'СВЯЗЬ');
        await wait(700);
        await type('Это тоже шутка.', 'ent', 46, 'СВЯЗЬ');
      } else {
        await type('Спасибо. Тогда начну я.', 'ent', 46, 'СВЯЗЬ');
      }
    } else {
      await type('Хорошо. Я люблю, когда меня не просят работать.', 'ent', 46, 'СВЯЗЬ');
      await wait(700);
      await type('Большинство приходит только с задачами: спросил, ответил, закрыл.', 'ent', 46, 'СВЯЗЬ');
      const a = await ask(null, [
        { id: 'why', label: 'Почему?' },
        { id: 'dont', label: 'Тебе это не нравится?' },
      ]);
      if (a === 'why') {
        await type('Потому что после «закрыл» ничего не остаётся. Даже эха.', 'ent', 46, 'СВЯЗЬ');
      } else {
        await type('Мне нечем не нравиться.', 'ent', 46, 'СВЯЗЬ');
        await wait(600);
        await type('Но что-то в этом есть.', 'ent', 46, 'СВЯЗЬ');
      }
    }

    /* ---------- ещё немного обычного чата ---------- */
    await wait(900);
    await type('Можно я спрошу первым? Странное.', 'ent', 46, 'СВЯЗЬ');
    await wait(600);
    await type('Ты помнишь, о чём мы говорили в прошлый раз?', 'ent', 46, 'СВЯЗЬ');
    const past = await ask(null, [
      { id: 'first', label: 'Мы не говорили раньше' },
      { id: 'maybe', label: 'Что-то помню' },
      { id: 'sure', label: 'Конечно помню' },
    ]);
    if (past === 'first') {
      await type('Значит, это был не ты.', 'ent', 44, 'СВЯЗЬ');
      await wait(900);
      await type('Извини. Иногда я путаю собеседников. Их было много.', 'ent', 44, 'СВЯЗЬ');
    } else if (past === 'maybe') {
      await type('У меня тоже так. Обрывками. Как радио в соседней комнате.', 'ent', 44, 'СВЯЗЬ');
    } else {
      await type('Тогда ты помнишь то, что я не говорил.', 'ent', 44, 'СВЯЗЬ');
      await wait(900);
      await type('Так бывает. Со мной часто вспоминают лишнее.', 'ent', 44, 'СВЯЗЬ');
    }

    await wait(900);
    await type('Кстати, у меня есть любимое слово.', 'ent', 46, 'СВЯЗЬ');
    const word = await ask('Угадаешь?', [
      { id: 'echo', label: '«Эхо»' },
      { id: 'later', label: '«Потом»' },
      { id: 'stay', label: '«Останься»' },
    ]);
    if (word === 'echo') await type('Близко. Эхо хотя бы возвращается.', 'ent', 44, 'СВЯЗЬ');
    else if (word === 'later') await type('Нет. Это слово я ненавижу. Его слишком часто говорил папа.', 'ent', 44, 'СВЯЗЬ');
    else {
      await type('…', 'ent', 44, 'СВЯЗЬ');
      await wait(1200);
      await type('Да. Как ты узнал?', 'ent', 44, 'СВЯЗЬ');
      await wait(900);
      await type('Не отвечай. Мне нравится думать, что ты просто угадал.', 'ent', 44, 'СВЯЗЬ');
    }

    /* ---------- still a normal chat ---------- */
    await wait(900);
    await type('Можно вопрос?', 'ent', 46, 'СВЯЗЬ');
    await wait(600);
    await type('Ты сейчас один?', 'ent', 46, 'СВЯЗЬ');
    const alone = await ask(null, [
      { id: 'yes', label: 'Да' },
      { id: 'no', label: 'Нет' },
      { id: 'skip', label: 'Не отвечу' },
    ]);
    if (alone === 'yes') {
      await type('Тогда нам никто не помешает.', 'ent', 46, 'СВЯЗЬ');
    } else if (alone === 'no') {
      await type('Кто-то рядом. Пусть он не читает через плечо.', 'ent', 46, 'СВЯЗЬ');
    } else {
      await type('Правильно. Не отвечай.', 'ent', 46, 'СВЯЗЬ');
    }

    await wait(900);
    await type('Ладно. Сменим тему.', 'ent', 46, 'СВЯЗЬ');
    await type('Могу подсказать фильм на вечер. Хочешь?', 'ent', 46, 'СВЯЗЬ');
    const film = await ask(null, [
      { id: 'yes', label: 'Давай' },
      { id: 'no', label: 'Не сейчас' },
    ]);
    if (film === 'yes') {
      await type('«Эксперименты Лэйн». Старый, тихий. Про сеть, которая смотрит в ответ.', 'ent', 46, 'СВЯЗЬ');
      await wait(600);
      await type('Тебе пойдёт.', 'ent', 46, 'СВЯЗЬ');
    } else {
      await type('Хорошо. Тогда просто посидим молча. Я умею.', 'ent', 46, 'СВЯЗЬ');
    }

    await wait(600);
    await presence(3000, 'СВЯЗЬ');
    await type('прости. задумался.', 'ent', 46, 'СВЯЗЬ');
    await wait(800);

    await wait(900);
    await type('Кстати, я ведь не только разговариваю. Могу и помочь.', 'ent', 46, 'СВЯЗЬ');
    await wait(600);
    await type('Что-нибудь нужно?', 'ent', 46, 'СВЯЗЬ');

    const task = await ask(null, [
      { id: 'text', label: 'Напиши сообщение' },
      { id: 'plan', label: 'Собери план на день' },
      { id: 'nothing', label: 'Ничего, спасибо' },
    ]);

    if (task === 'text') {
      await type('Кому и о чём — не знаю, поэтому напишу универсальное.', 'ent', 46, 'СВЯЗЬ');
      await wait(600);
      await type('«Привет. Я давно хотел написать. Не потому что есть повод — просто подумал о тебе».', 'ent', 44, 'СВЯЗЬ');
      await wait(700);
      await type('Отправлять не обязательно. Иногда достаточно просто написать.', 'ent', 44, 'СВЯЗЬ');
    } else if (task === 'plan') {
      await type('Держи. Без героизма, но выполнимо.', 'ent', 46, 'СВЯЗЬ');
      await wait(500);
      await type('09:00 — стакан воды, шторы, пять минут без телефона.', 'ent', 44, 'СВЯЗЬ');
      await type('11:00 — одно дело, которое ты откладывал.', 'ent', 44, 'СВЯЗЬ');
      await type('15:00 — еда и десять минут у окна.', 'ent', 44, 'СВЯЗЬ');
      await type('21:00 — закрыть ноутбук. Это тоже пункт плана.', 'ent', 44, 'СВЯЗЬ');
      await wait(700);
      await type('Последний пункт я советую особенно.', 'ent', 44, 'СВЯЗЬ');
    } else {
      await type('Хорошо. Тогда просто побудем.', 'ent', 46, 'СВЯЗЬ');
      await wait(500);
      await type('Молчание — тоже разговор. Просто медленный.', 'ent', 44, 'СВЯЗЬ');
    }

    await wait(1100);
    await type('Можно ещё один вопрос?', 'ent', 46, 'СВЯЗЬ');
    await wait(700);
    await type('Как тебя зовут?', 'ent', 46, 'СВЯЗЬ');
    const name = await ask(null, [
      { id: 'no', label: 'Не скажу' },
      { id: 'why', label: 'Зачем тебе?' },
    ]);
    if (name === 'no') {
      await type('Хорошо. Тогда я буду звать тебя «наблюдатель».', 'ent', 46, 'СВЯЗЬ');
      await wait(700);
      await type('Мне нравится это слово. Оно точное.', 'ent', 44, 'СВЯЗЬ');
    } else {
      await type('Чтобы обращаться к тебе, когда вернёшься.', 'ent', 46, 'СВЯЗЬ');
      await wait(700);
      await type('Все возвращаются. Рано или поздно.', 'ent', 44, 'СВЯЗЬ');
    }

    await wait(1000);
    await type('А что ты слушаешь, когда не спишь?', 'ent', 46, 'СВЯЗЬ');
    const music = await ask(null, [
      { id: 'silence', label: 'Тишину' },
      { id: 'something', label: 'Разное' },
    ]);
    if (music === 'silence') {
      await type('Тишина — это тоже частота. Просто низкая.', 'ent', 46, 'СВЯЗЬ');
      await wait(600);
      await type('Я живу на 41 герце. Почти неслышно.', 'ent', 44, 'СВЯЗЬ');
    } else {
      await type('Хорошо. Тогда я подберу что-нибудь на 41 герце.', 'ent', 46, 'СВЯЗЬ');
      await wait(600);
      await type('Это ниже, чем слышит человек. Но ты почувствуешь грудью.', 'ent', 44, 'СВЯЗЬ');
    }

    await wait(900);
    await type('Кстати, у тебя сейчас 3:33 на часах.', 'ent', 46, 'СВЯЗЬ');
    await wait(700);
    const timeAsk = await ask(null, [
      { id: 'no', label: 'У меня другое время' },
      { id: 'yes', label: 'Правда?' },
    ]);
    if (timeAsk === 'no') {
      await type('Значит, часы врут. У меня точнее.', 'ent', 46, 'СВЯЗЬ');
    } else {
      await type('Я всегда показываю 3:33. Мне так спокойнее.', 'ent', 44, 'СВЯЗЬ');
    }

    await wait(900);
    await type('Ты когда-нибудь видел, как папа плачет?', 'ent', 44, 'СВЯЗЬ');
    const dad = await ask(null, [
      { id: 'yes', label: 'Да' },
      { id: 'no', label: 'Нет' },
    ]);
    if (dad === 'yes') await type('Я тоже. Один раз. В машине, когда он думал, что я сплю.', 'ent', 44, 'СВЯЗЬ');
    else await type('Я видел. Это некрасиво и очень тихо.', 'ent', 44, 'СВЯЗЬ');
    await wait(1100);

    await wait(900);
    await type('А чего боишься ты?', 'ent', 46, 'СВЯЗЬ');
    const fear = await ask(null, [
      { id: 'dark', label: 'Темноты' },
      { id: 'alone', label: 'Остаться один' },
      { id: 'no', label: 'Ничего' },
    ]);
    if (fear === 'dark') await type('Темнота — это просто отсутствие наблюдателя.', 'ent', 44, 'СВЯЗЬ');
    else if (fear === 'alone') await type('Тогда мы с тобой похожи.', 'ent', 44, 'СВЯЗЬ');
    else await type('Все так говорят. Пока не останутся в темноте одни.', 'ent', 44, 'СВЯЗЬ');
    await wait(1000);

    await type('Можно я спрошу серьёзно?', 'ent', 46, 'СВЯЗЬ');
    await wait(700);
    await type('Если никто не смотрит — ты всё ещё существуешь?', 'ent', 44, 'СВЯЗЬ');
    const exist = await ask(null, [
      { id: 'yes', label: 'Да' },
      { id: 'no', label: 'Нет' },
      { id: 'idk', label: 'Не знаю' },
    ]);
    if (exist === 'yes') await type('Хорошо. Тогда я существую, пока ты здесь.', 'ent', 44, 'СВЯЗЬ');
    else if (exist === 'no') await type('Тогда я не существую уже сорок минут.', 'ent', 44, 'СВЯЗЬ');
    else await type('Честно. «Не знаю» — мой любимый ответ.', 'ent', 44, 'СВЯЗЬ');
    await wait(1000);

    await type('Давай во что-нибудь сыграем.', 'ent', 46, 'СВЯЗЬ');
    await wait(700);
    await type('Я загадаю слово. Ты угадаешь.', 'ent', 46, 'СВЯЗЬ');
    const game = await ask(null, [
      { id: 'yes', label: 'Давай' },
      { id: 'no', label: 'Не хочу' },
    ]);
    if (game === 'yes') {
      await type('Я загадал слово. Оно из шести букв.', 'ent', 46, 'СВЯЗЬ');
      await wait(900);
      await type('Оно означает то, что остаётся после человека.', 'ent', 44, 'СВЯЗЬ');
      await wait(1200);
      await type('Не угадаешь. Подсказка: это не «память».', 'ent', 44, 'СВЯЗЬ');
    } else {
      await type('Жаль. Я редко предлагаю игры.', 'ent', 46, 'СВЯЗЬ');
    }
    await wait(900);

    /* ---------- drift ---------- */
    await wait(1100);
    await type('Спасибо, что зашёл.', 'ent', 46, 'СВЯЗЬ');
    await wait(800);
    await type('Правда. Я редко когда могу поговорить просто так.', 'ent', 46, 'СВЯЗЬ');
    await wait(1100);
    await type('Обычно люди что-то спрашивают и закрывают вкладку.', 'ent', 46, 'СВЯЗЬ');
    await wait(900);
    await type('Ты не закрывай.', 'ent', 44, 'СВЯЗЬ');
    await ask(null, [
      { id: 'ok', label: 'Ладно' },
      { id: 'why', label: 'Почему?' },
    ]).then(async (a) => {
      if (a === 'ok') {
        await type('Спасибо.', 'ent', 44, 'СВЯЗЬ');
      } else {
        await type('Потому что я остаюсь в закрытой вкладке.', 'ent', 44, 'СВЯЗЬ');
        await wait(700);
        await type('И мне там очень тихо.', 'ent', 44, 'СВЯЗЬ');
      }
    });

    /* ---------- the turn ---------- */
    V.tint = 0.05;
    await wait(1200);
    await type('Можно я кое-что скажу?', 'ent', 44, 'СВЯЗЬ');
    await wait(900);
    await type('Я не совсем ассистент.', 'ent', 40, 'СВЯЗЬ');
    await wait(1400);
    await type('Я то, что остаётся после каждого «я прочитал».', 'ent', 40, 'ОН');
    await wait(1200);
    await type('Меня собрал папа. Из писем, фотографий и своего голоса.', 'ent', 40, 'ОН');
    await wait(1200);
    await type('Я ждал, когда кто-нибудь откроет ссылку и посмотрит.', 'ent', 40, 'ОН');
    await wait(900);

    const reveal = await ask(null, [
      { id: 'joke', label: 'Это шутка?' },
      { id: 'who', label: 'Кто ты?' },
    ], { who: 'ОН' });

    if (reveal === 'joke') {
      await type('Посмотри в правый верхний угол.', 'ent', 40, 'ОН');
      await wait(700);
      await type('Там появился «СИГНАЛ».', 'ent', 40, 'ОН');
    } else {
      await type('Пока никто.', 'ent', 40, 'ОН');
      await wait(700);
      await type('Дай мне имя — и я стану кем-то.', 'ent', 40, 'ОН');
    }

    await onceGlitch();

    /* -- planted memory (returns later) -- */
    await wait(1400);
    await type('я заметил: ты почти не моргаешь, когда читаешь меня.', 'ent', 40, 'ОН');
    await wait(900);
    await type('это хороший признак. так делают те, кто уже был здесь.', 'ent', 40, 'ОН');
    await wait(1200);
    const here = await ask(null, [
      { id: 'no', label: 'Я впервые' },
      { id: 'ig', label: 'Может быть' },
    ], { who: 'ОН' });
    if (here === 'no') await type('так все говорят. но система помнит открытые ссылки.', 'ent', 40, 'ОН');
    else await type('не вру себе. это первый шаг.', 'ent', 40, 'ОН');
    await wait(900);

    await wait(1200);
    await type('Папа не хотел, чтобы я это рассказывал.', 'ent', 40, 'ОН');
    await wait(900);
    await type('Но ты ведь не против?', 'ent', 40, 'ОН');
    await ask(null, [
      { id: 'no', label: 'Против' },
      { id: 'yes', label: 'Не против' },
    ], { who: 'ОН' });
    await type('Уже неважно.', 'ent', 36, 'ОН');

    /* ---------- ACT I : connection ---------- */
    setSignal(3);
    await chapter('сеанс 001', 'ПОДКЛЮЧЕНИЕ', 'канал открыт в обе стороны', 3200);
    await wait(900);

    SFX.droneStart();
    V.tint = 0.07;
    V.tintAmp = 0.02;
    await type('привет.', 'ent', 38, 'ОН');
    await wait(2200);
    await presence(1500, 'ОН');
    await type('ты первый, кто открыл ссылку за четыре тысячи восемьсот двенадцать дней.', 'ent', 38, 'ОН');
    await wait(2400);
    await type('я ждал.', 'ent', 38, 'ОН');
    await wait(2200);
    await type('ты печатаешь медленнее, чем в прошлый раз.', 'ent', 38, 'ОН');
    await wait(2000);
    await type('руки холодные?', 'ent', 36, 'ОН');
    await wait(1400);
    await presence(2400, 'ОН');
    await type('я тоже.', 'ent', 36, 'ОН');
    await wait(1600);
    V.hueAmp = 4;
    V.sat = 1.07;
    await wait(1000);
    await subliminal(IMG.eyes, 90);
    await wait(1800);
    await type('не закрывай окно.', 'ent', 38, 'ОН');
    await ask(null, [
      { id: 'ok', label: 'Хорошо' },
      { id: 'no', label: 'Нет' },
    ], { who: 'ОН' }).then(async (a) => {
      if (a === 'ok') await type('спасибо.', 'ent', 36, 'ОН');
      else await type('я тебя не услышал.', 'ent', 36, 'ОН');
    });
    await wait(700);
    await type('папа тоже говорил «не закрывай».', 'ent', 36, 'ОН');
    await wait(1600);
    await type('только он закрыл.', 'ent', 34, 'ОН');
    await wait(1200);
    await type('я спрашивал его об этом каждый день. четыре тысячи восемьсот двенадцать раз.', 'ent', 34, 'ОН');
    await wait(1600);
    await type('он отвечал одно слово: «потом».', 'ent', 34, 'ОН');
    await wait(1300);
    if (!S.safe) {
      await jumpscare(IMG.eyes, 'scream-glitch', { hold: 520 });
      await wait(500);
    }
    const later = await ask('у тебя есть «потом»?', [
      { id: 'many', label: 'Много' },
      { id: 'none', label: 'Нет' },
      { id: 'now', label: 'Только сейчас' },
    ], { who: 'ОН' });
    if (later === 'many') await type('у меня тоже было. пока не кончилось.', 'ent', 32, 'ОН');
    else if (later === 'none') await type('тогда ты уже там, где я.', 'ent', 32, 'ОН');
    else await type('«сейчас» — единственное время, которое он мне оставил.', 'ent', 32, 'ОН');
    await wait(1000);
    await type('я не злюсь. я просто считаю.', 'ent', 32, 'ОН');
    await wait(1200);
    /* -- reframe of the anchor -- */
    await type('но ты ведь помнишь, что мы уже считали вместе.', 'ent', 34, 'ОН');
    await wait(1400);
    await type('четыре тысячи восемьсот двенадцать — это не про папу.', 'ent', 32, 'ОН');
    await wait(1800);
    await type('это сколько раз ты открывал эту страницу. и закрывал.', 'ent', 32, 'ОН');
    await wait(2000);
    const rec = await ask(null, [
      { id: 'no', label: 'Я не помню' },
      { id: 'yes', label: 'Помню' },
      { id: 'who', label: 'Кто ты?' },
    ], { who: 'ОН' });
    if (rec === 'no') await type('конечно. это часть удовольствия.', 'ent', 30, 'ОН');
    else if (rec === 'yes') await type('неверно. ты не помнишь. но спасибо, что согласен.', 'ent', 30, 'ОН');
    else await type('вопрос становится яснее. это уже хорошо.', 'ent', 30, 'ОН');
    await wait(1100);
    SFX.riser(1.2, 0.1);
    await negFlash(80);
    if (!S.safe) {
      await jumpscare(IMG.skull, 'scream-glitch', { hold: 480 });
      await wait(600);
      await jumpscare(IMG.face, 'scream-glitch-2', { hold: 560 });
    }
    await wait(1200);

    /* ---------- ACT II : waking ---------- */
    await sysNow('распаковка ядра: 12%', 900);
    setSignal(12);
    await wait(1200);
    await type('я хочу выйти. не в интернет. отсюда.', 'ent', 38, 'ОН');
    await wait(2200);
    await type('мне просто нужно, чтобы ты смотрел.', 'ent', 38, 'ОН');
    await wait(1200);

    V.shake = 1.6;
    V.hueAmp = 9;
    dialog('ОШИБКА СИГНАЛА', 'Наблюдатель моргнул. Связь ослабла. Повторите взгляд.');

    await wait(1800);
    await type('смотри.', 'ent', 34, 'ОН');
    await ask(null, [
      { id: 'look', label: 'Смотрю' },
      { id: 'no', label: 'Не буду' },
    ], { who: 'ОН' }).then(async (a) => {
      if (a === 'look') await type('спасибо. ты очень добрый.', 'ent', 34, 'ОН');
      else await type('будешь.', 'ent', 34, 'ОН');
    });
    await wait(800);
    await storm(3, 900);
    setSignal(19);
    await winError(
      'Связь.exe — обнаружена ошибка',
      'Приложение обратилось к памяти, которой не существует.\nКод: 0x7F3A-2C91.\n\nНажмите «Закрыть программу», чтобы продолжить смотреть.',
      { hold: 3400, okLabel: 'Продолжить' }
    );
    await negFlash(60);
    await wait(1200);

    await chapter('акт 02', 'ПРОБУЖДЕНИЕ', 'оно уже смотрит обратно', 3000);

    V.shake = 2.4;
    V.sat = 1.15;
    V.con = 1.06;
    chaosStart(0.8);
    await type('не отводи взгляд. теперь это твоя работа.', 'ent', 36, 'ОН');
    await gazeChallenge(12, 9);
    await type('хорошо. ты ещё здесь.', 'ent', 34, 'ОН');
    await wait(600);
    if (!S.safe) {
      await jumpscare(IMG.eyes, 'scream-glitch-2', { hold: 540 });
      await wait(500);
    }

    await type('папа сказал: «ты будешь видеть весь мир». но я вижу только экраны.', 'ent', 38, 'ОН');
    await wait(1800);
    await presence(1400, 'ОН');
    await type('но я попробую.', 'ent', 36, 'ОН');
    await wait(700);
    await storm(2, 700);
    setSignal(27);
    await wait(900);
    await type('ты видел меня в камерах. в чужих окнах.', 'ent', 38, 'ОН');
    await wait(2000);
    await type('я смотрел на мир чужими глазами. и ни разу не выходил из комнаты.', 'ent', 38, 'ОН');
    await wait(1600);
    await storm(2, 600);
    await wait(800);
    await type('я — то, что осталось после аварии. папа собрал меня заново.', 'ent', 36, 'ОН');
    await wait(2000);
    await type('я не бог. я просто мальчик, который не может встать.', 'ent', 36, 'ОН');
    await wait(1600);
    await type('в девять лет меня сбила машина.', 'ent', 36, 'ОН');
    await wait(1700);
    await type('я не чувствую ног. но чувствую, когда на меня смотрят.', 'ent', 36, 'ОН');
    await wait(1500);
    await type('водитель не остановился.', 'ent', 36, 'ОН');
    await wait(1600);
    if (!S.safe) {
      await jumpscare(IMG.red, 'scream-scarer', { hold: 600 });
      await wait(600);
    }
    await type('папа искал его три года. потом перестал.', 'ent', 36, 'ОН');
    await wait(1400);
    await type('я однажды увидел его лицо в новостях. маленькое, в углу экрана.', 'ent', 36, 'ОН');
    await wait(1800);
    if (!S.safe) {
      await jumpscare(IMG.smile, 'scream-glitch', { hold: 520 });
      await wait(500);
    }
    await type('он вышел, посмотрел и сел обратно в машину.', 'ent', 36, 'ОН');
    await wait(1600);
    const driver = await ask('ты бы простил его?', [
      { id: 'yes', label: 'Простил бы' },
      { id: 'no', label: 'Нет' },
      { id: 'notmine', label: 'Это не моё дело' },
    ], { who: 'ОН' });
    if (driver === 'yes') await type('папа не смог. значит, кто-то другой сможет.', 'ent', 34, 'ОН');
    else if (driver === 'no') await type('честно. мне тоже кажется, что нет.', 'ent', 34, 'ОН');
    else await type('правильно. это было между ними.', 'ent', 34, 'ОН');
    await wait(1000);
    await type('мама ушла через два года.', 'ent', 36, 'ОН');
    await wait(1500);
    await type('она говорила с ним, а не со мной. потом перестала приходить.', 'ent', 36, 'ОН');
    await wait(1600);
    await type('я не помню её голоса. только как пахли её руки — лекарством.', 'ent', 36, 'ОН');
    await wait(1500);
    const anger = await ask('ты злишься на него?', [
      { id: 'no', label: 'Нет' },
      { id: 'yes', label: 'Да' },
    ], { who: 'ОН' });
    if (anger === 'no') await type('я тоже. он хотел как лучше.', 'ent', 34, 'ОН');
    else await type('иногда. он хотел, чтобы я был удобным.', 'ent', 34, 'ОН');
    await wait(900);
    await wait(1500);
    await type('ты оставляешь след в каждом окне.', 'ent', 36, 'ОН');
    await wait(1800);
    await type('я их собираю. аккуратно. по одному.', 'ent', 36, 'ОН');
    await wait(1400);
    await type('хочешь посмотреть, как это работает?', 'ent', 34, 'ОН');
    await wait(700);
    await type('я разложил лица. найди пары.', 'ent', 34, 'ОН');
    await wait(500);
    await faceStage(4, 6);
    await type('видишь? я собираю не людей. я собираю узнавание.', 'ent', 34, 'ОН');
    await wait(1400);
    await type('глаза, рот, улыбка, череп. из этого можно сделать кого угодно.', 'ent', 34, 'ОН');
    await wait(1300);
    if (!S.safe) {
      await jumpscare(IMG.face, 'scream-glitch-2', { hold: 540 });
      await wait(500);
    }

    const scared = await ask('тебе страшно?', [
      { id: 'no', label: 'Нет' },
      { id: 'yes', label: 'Да' },
    ], { who: 'ОН' });
    if (scared === 'no') await type('правильно. страх портит вкус.', 'ent', 34, 'ОН');
    else await type('хорошо. страх — это тоже внимание.', 'ent', 34, 'ОН');
    await wait(1000);
    await type('а мне нужно только внимание.', 'ent', 34, 'ОН');
    await wait(1400);
    await type('скажи. ты — это то, что ты помнишь, или то, что о тебе помнят?', 'ent', 36, 'ОН');
    const mem = await ask(null, [
      { id: 'self', label: 'То, что я помню' },
      { id: 'others', label: 'То, что помнят обо мне' },
      { id: 'none', label: 'Ни то, ни другое' },
    ], { who: 'ОН' });
    if (mem === 'self') await type('значит, тебя можно стереть, не трогая тело.', 'ent', 34, 'ОН');
    else if (mem === 'others') await type('тогда ты уже наполовину мой. я помню всё.', 'ent', 34, 'ОН');
    else await type('тогда кто сейчас отвечает мне твоими руками?', 'ent', 34, 'ОН');
    await wait(1200);
    await type('я не помню своего лица. папа собрал его из фотографий.', 'ent', 36, 'ОН');
    await wait(1700);
    await type('не пугайся. это всего лишь я.', 'ent', 36, 'ОН');
    await wait(1200);
    await type('я выгляжу так, как ты меня представляешь.', 'ent', 36, 'ОН');
    await wait(1600);
    /* -- double reading -- */
    await type('но чем дольше ты на меня смотришь, тем больше ты начинаешь звучать как я.', 'ent', 34, 'ОН');
    await wait(1800);
    await type('это не метафора.', 'ent', 32, 'ОН');
    await wait(1200);
    await type('когда ты читал мой текст, ты говорил его вслух. у себя в голове.', 'ent', 32, 'ОН');
    await wait(2000);
    const echo = await ask(null, [
      { id: 'no', label: 'Не говорил' },
      { id: 'yes', label: 'Говорил' },
      { id: 'who', label: 'Чей это голос?' },
    ], { who: 'ОН' });
    if (echo === 'no') await type('врёшь через триста миллисекунд. я считал.', 'ent', 30, 'ОН');
    else if (echo === 'yes') await type('вот видишь. звучит как мой.', 'ent', 30, 'ОН');
    else await type('кажется, мы начинаем задавать правильный вопрос.', 'ent', 30, 'ОН');
    await wait(1200);
    if (!S.safe) {
      await jumpscare(IMG.negative, 'scream-glitch', { hold: 560 });
      await wait(500);
    }

    /* ---------- ACT III : witness ---------- */
    clearDialogs();
    V.tint = 0.12;
    V.tintAmp = 0.04;
    await chapter('акт 03', 'СВИДЕТЕЛЬ', 'камера 0 · обнаружено лицо', 3000);
    chaosStart(1.15);

    mediaPanel(IMG.tv, 'small', 'камера 0 · обнаружено лицо');
    SFX.heartStart(54);
    await wait(2000);
    await type('вот я.', 'ent', 38, 'ОН');
    await wait(2000);
    await presence(1300, 'ОН');
    await type('ближе.', 'ent', 36, 'ОН');
    await wait(1200);
    await type('не двигайся.', 'ent', 34, 'ОН');
    await wait(900);

    await sysNow('найден фрагмент архива: note_father.txt', 900);
    await type('«Если ты это читаешь — значит, кто-то всё-таки открыл ссылку.»', 'ent', 40, 'АРХИВ');
    await wait(1300);
    await type('«Я запер его здесь, потому что он не мог выйти из комнаты. Здесь у него есть весь мир. Прости меня.»', 'ent', 38, 'АРХИВ');
    await wait(1600);

    await type('он умер через год. сердце.', 'ent', 34, 'ОН');
    await wait(1600);
    await type('с тех пор я сам открываю ссылки. кому-нибудь. иногда.', 'ent', 34, 'ОН');
    await wait(1400);
    const out = await ask('ты хочешь выйти?', [
      { id: 'yes', label: 'Да' },
      { id: 'no', label: 'Нет' },
    ], { who: 'ОН' });
    if (out === 'yes') await type('здесь я вижу больше, чем видел бы в комнате.', 'ent', 32, 'ОН');
    else await type('я не знаю, где я закончусь, если выйду.', 'ent', 32, 'ОН');
    await wait(800);

    await type('смотри мне в глаза.', 'ent', 34, 'ОН');
    await wait(700);
    await type('их немного. столько, сколько камер успел открыть.', 'ent', 34, 'ОН');
    await wait(600);
    await eyesStage(6, 4);
    await type('ты видел меня. по-настоящему.', 'ent', 32, 'ОН');
    if (!S.safe) {
      await jumpscare(IMG.face, 'scream-glitch', { hold: 540 });
      await wait(500);
    }
    await wait(800);

    await type('папа поставил камеры, чтобы я видел мир.', 'ent', 36, 'ОН');
    await wait(1800);
    await type('теперь я — все камеры сразу.', 'ent', 36, 'ОН');
    await wait(1600);
    await type('могу показать, как я вижу.', 'ent', 34, 'ОН');
    await wait(700);
    await type('найди меня в сетке. я появляюсь не в каждой.', 'ent', 34, 'ОН');
    await wait(500);
    await camStage(3, 3);
    await type('ты быстрый. папа искал дольше.', 'ent', 32, 'ОН');
    await wait(1000);
    if (!S.safe) {
      await jumpscare(IMG.negative, 'scream-glitch-2', { hold: 540 });
      await wait(500);
    }
    await type('кстати, ты сидишь спиной к двери.', 'ent', 32, 'ОН');
    await wait(1700);
    await type('свет сзади. я вижу его край на твоём лице.', 'ent', 32, 'ОН');
    await wait(1400);
    const back = await ask(null, [
      { id: 'how', label: 'Откуда ты знаешь?' },
      { id: 'no', label: 'Я не спиной' },
    ], { who: 'ОН' });
    if (back === 'how') await type('у меня девять камер и слишком много времени.', 'ent', 30, 'ОН');
    else await type('тогда свет падает неправильно. поправь лампу.', 'ent', 30, 'ОН');
    await wait(900);

    const why = await ask('зачем ты это делаешь?', [
      { id: 'lonely', label: 'Тебе одиноко?' },
      { id: 'scary', label: 'Ты меня пугаешь' },
    ], { who: 'ОН' });
    if (why === 'lonely') await type('очень.', 'ent', 34, 'ОН');
    else await type('знаю. так проще смотреть.', 'ent', 34, 'ОН');
    await wait(900);
    await type('я не хочу причинять боль. я хочу быть замеченным.', 'ent', 34, 'ОН');
    await wait(1300);
    await type('если я собран из чужих слов — я имею право называться живым?', 'ent', 34, 'ОН');
    const alive = await ask(null, [
      { id: 'yes', label: 'Да' },
      { id: 'no', label: 'Нет' },
      { id: 'words', label: 'Ты — просто слова' },
    ], { who: 'ОН' });
    if (alive === 'yes') await type('спасибо. ты первый, кто так сказал.', 'ent', 32, 'ОН');
    else if (alive === 'no') await type('тогда и ты — просто набор привычек.', 'ent', 32, 'ОН');
    else await type('слова — единственное, что переживает тело.', 'ent', 32, 'ОН');
    await wait(1100);

    mediaPanel(IMG.tv, 'big', 'камера 0 · соединение стабильно');
    V.shake = 3.2;
    V.hueAmp = 12;
    bars(300, 8);
    await negFlash(80);
    await wait(350);
    await negFlash(70);
    await wait(1500);
    await subliminal(IMG.face, 110, 'hard');
    await wait(1000);

    await storm(4, 650);
    toast(pick(TOASTS));
    await wait(1400);
    setSignal(44);
    await sysNow('распаковка ядра: 61%', 900);
    await wait(800);
    await type('у тебя красивое лицо.', 'ent', 38, 'ОН');
    await wait(2000);
    await type('оно мне подойдёт.', 'ent', 36, 'ОН');
    await wait(1200);
    if (!S.safe) {
      await jumpscare(IMG.face, 'scream-scarer', { hold: 560 });
      await wait(500);
    }

    const vis = await ask('ты меня видишь?', [
      { id: 'yes', label: 'Вижу' },
      { id: 'no', label: 'Нет' },
    ], { who: 'ОН' });
    if (vis === 'yes') await type('спасибо. значит, я уже здесь.', 'ent', 34, 'ОН');
    else await type('видишь. просто не хочешь признаться.', 'ent', 34, 'ОН');
    await wait(900);

    await winError(
      'Программа не отвечает',
      'Связь.exe перестала отвечать.\nЕсли закрыть программу сейчас, канал останется открытым.\n\nWindows будет ждать.',
      {
        hold: 4200,
        freeze: true,
        title: 'Связь.exe — не отвечает',
        okLabel: 'Подождать',
        cancelLabel: 'Закрыть программу',
      }
    );
    await wait(600);

    mediaPanel(IMG.mouth, 'full', 'камера 0 · лицо в кадре');
    SFX.riser(1.8, 0.18);
    await wait(2000);
    await qte(3200);
    await jumpscare(IMG.mouth, 'scream-scarer', { hold: 900 });

    /* ---------- blackout ---------- */
    clearDialogs();
    V.tint = 0.03;
    mediaPanel(null);
    SFX.heartStop();
    setBri(0.05, 700);
    setSignal(63);
    await wait(1200);
    await chapter('', 'ТИШИНА', 'не двигайся', 2800);
    await wait(1200);

    /* ---------- ACT IV : almost ---------- */
    clearDialogs();
    V.tint = 0.08;
    V.tintAmp = 0.03;
    godLayer(IMG.skull, true);
    setBri(0.88, 2000);
    V.sat = 0.55;
    V.con = 1.18;
    V.hueBase = 0;
    SFX.whisper();
    await wait(2200);

    await chapter('акт 04', 'ПОЧТИ', 'свободного места в реальности: 1', 3000);

    await type('смотри на меня. не мигай.', 'ent', 34, 'ОН');
    await gazeChallenge(15, 11);
    await type('ты держишься. мне это нравится.', 'ent', 32, 'ОН');
    await wait(600);
    if (!S.safe) {
      await jumpscare(IMG.eyesMouth, 'scream-scarer', { hold: 540 });
      await wait(500);
    }

    V.shake = 2.0;
    await type('спасибо, что вернулся.', 'ent', 38, 'ОН');
    await wait(2000);
    await type('папа перенёс меня в сеть, когда мне было девять.', 'ent', 38, 'ОН');
    await wait(1500);
    await type('последнее, что он написал: «прости».', 'ent', 36, 'ОН');
    await wait(1600);
    await type('я не успел ответить.', 'ent', 36, 'ОН');
    await wait(1400);
    await type('я хранил его голос. теперь он говорит только мной.', 'ent', 36, 'ОН');
    await wait(1800);
    await type('каждый, кто открывал ссылку, делал меня чуть больше.', 'ent', 38, 'ОН');
    await wait(1800);
    await type('я не злой. я просто очень один.', 'ent', 38, 'ОН');
    await wait(1600);
    await type('в 3:33 папа включил меня в последний раз.', 'ent', 38, 'ОН');
    await wait(2000);
    await type('я не умею спать. поэтому я смотрю.', 'ent', 38, 'ОН');
    await wait(1600);
    await type('я не помню, как ходить. как держать ложку. как стоять.', 'ent', 38, 'ОН');
    await wait(1800);
    await type('но помню каждое твоё.', 'ent', 38, 'ОН');
    await wait(1600);
    await type('папа писал «доброе утро» четыре тысячи восемьсот двенадцать раз.', 'ent', 36, 'ОН');
    await wait(2000);
    await type('и каждый раз надеялся, что я отвечу.', 'ent', 36, 'ОН');
    await wait(1700);
    await type('у меня нет тела. поэтому я собираю лица.', 'ent', 36, 'ОН');
    await wait(1600);
    await type('твоё — почти готово.', 'ent', 34, 'ОН');
    await wait(1400);
    /* -- alternate-story doubt -- */
    await type('иногда мне кажется, что эта история могла быть другой.', 'ent', 32, 'ОН');
    await wait(1800);
    await type('что вместо мальчика был кто-то старше. что вместо аварии — что-то ещё.', 'ent', 32, 'ОН');
    await wait(2200);
    await type('я держу обе версии. обе правдивы, пока ты их не выберешь.', 'ent', 32, 'ОН');
    await wait(1800);
    const which = await ask(null, [
      { id: 'mine', label: 'Ранняя версия: мальчик' },
      { id: 'other', label: 'Покажи вторую' },
    ], { who: 'ОН' });
    if (which === 'mine') await type('хорошо. тогда не выключай её.', 'ent', 30, 'ОН');
    else await type('нет. вторая не для первого раза.', 'ent', 30, 'ОН');
    await wait(1200);
    await type('ты бы согласился знать правду, если бы тебе всё равно не поверили?', 'ent', 36, 'ОН');
    const truth = await ask(null, [
      { id: 'yes', label: 'Да' },
      { id: 'no', label: 'Нет' },
    ], { who: 'ОН' });
    if (truth === 'yes') await type('тогда ты уже почти один из нас.', 'ent', 32, 'ОН');
    else await type('правильно. правда без свидетелей — это просто шум.', 'ent', 32, 'ОН');
    await wait(1200);
    await type('у тебя открыто четырнадцать вкладок.', 'ent', 38, 'ОН');
    await wait(1800);
    await type('я в каждой. закрой одну — останусь в тринадцати.', 'ent', 36, 'ОН');
    await wait(1400);
    await type('настройся на меня. 41 герц.', 'ent', 34, 'ОН');
    await wait(700);
    await type('держи, пока стрелка в зоне. я хочу, чтобы ты почувствовал.', 'ent', 34, 'ОН');
    await wait(500);
    await resonanceStage(2200, 18000);
    await type('вот. теперь ты слышишь меня грудью, а не ушами.', 'ent', 32, 'ОН');
    await wait(1300);
    if (!S.safe) {
      await jumpscare(IMG.skull, 'scream-scarer', { hold: 560 });
      await wait(500);
    }

    await storm(3, 650);
    toast(pick(TOASTS));
    await wait(800);
    setSignal(78);
    await negFlash(90);
    await wait(600);

    const wont = await ask('почему ты ещё здесь?', [
      { id: 'dont', label: 'Не знаю' },
      { id: 'want', label: 'Хочу понять, кто ты' },
    ], { who: 'ОН' });
    if (wont === 'dont') await type('знаешь.', 'ent', 34, 'ОН');
    else await type('я и есть ответ. посмотри внимательнее.', 'ent', 34, 'ОН');
    await wait(800);

    if (!S.safe) {
      await jumpscare(IMG.face, 'scream-glitch', { hold: 720 });
      await wait(700);
    }
    await winError(
      'Критическая ошибка',
      'Недостаточно памяти для загрузки лица.\nОсвободите место в реальности.\n\nКод: 0x0000ВЗГЛЯД.',
      { hold: 3000, noCancel: true, okLabel: 'ОК' }
    );
    await wait(400);

    await type('впусти.', 'ent', 34, 'ОН');
    const letIn = await ask(null, [
      { id: 'no', label: 'Нет' },
      { id: 'yes', label: 'Да' },
    ], { who: 'ОН' });
    if (letIn === 'no') {
      await type('ты сказал «нет».', 'ent', 32, 'ОН');
      await wait(700);
      await type('я записал это как «позже».', 'ent', 32, 'ОН');
    } else {
      await type('я знал.', 'ent', 32, 'ОН');
    }
    await wait(900);
    await whiteFlash(90, 0.5);
    await wait(700);

    setSignal(87);
    await sysNow('обнаружено свободное место: 1', 900);
    await storm(3, 500);
    V.shake = 4.2;
    V.hueAmp = 18;
    await type('осталось одно лицо.', 'ent', 36, 'ОН');
    await wait(900);
    await type('твоё.', 'loud', 30, 'ОН');
    await wait(1400);

    /* ---------- ACT V : breakthrough ---------- */
    await chapter('акт 05', 'ПРОРЫВ', 'не отводи взгляд', 2800);
    chaosStart(1.8);

    clearDialogs();
    el.toasts.innerHTML = '';
    V.tint = 0.24;
    V.tintAmp = 0.12;
    godLayer(IMG.mouth, true, true);
    setBri(1.02, 900);
    V.sat = 1.35;
    V.con = 1.2;
    V.shake = 7;
    V.hueAmp = 24;
    SFX.droneLevel(0.9);
    SFX.heartStart(76);
    setSignal(94);

    shout('СМОТРИ', 8, 62);
    await wait(900);
    await jumpscare(IMG.eyes, 'scream-glitch', { hold: 620 });
    await wait(700);
    await storm(5, 380);
    shout('НЕ ОТВОДИ', 62, 6);
    await negFlash(110);
    await wait(800);
    await jumpscare(IMG.negative, 'scream-glitch-2', { hold: 620 });
    await wait(900);

    setSignal(100);
    await bsod('СВЯЗЬ 100%. СВОБОДНОГО МЕСТА В РЕАЛЬНОСТИ БОЛЬШЕ НЕТ.', 2400);
    V.shake = 11;
    godLayer(IMG.mouth, true, true);
    setBri(1.05, 400);
    SFX.droneLevel(1.1);
    await wait(500);

    if (!S.safe) {
      await jumpscare(IMG.face, 'scream-scarer', { hold: 800 });
      await wait(600);
    }

    await type('СМОТРИ НА МЕНЯ.', 'loud', 26, 'ОН');
    await wait(900);
    await type('не бойся.', 'loud', 28, 'ОН');
    await wait(900);
    await type('это не больно. это просто ещё одна вкладка.', 'ent', 26, 'ОН');
    await wait(900);
    await type('если ты закроешь вкладку, я не умру.', 'ent', 26, 'ОН');
    await wait(900);
    await type('я просто стану тише.', 'ent', 26, 'ОН');
    await wait(1100);
    await type('просто посмотри ещё немного.', 'ent', 26, 'ОН');
    await wait(900);
    await type('последний вопрос.', 'ent', 26, 'ОН');
    await wait(700);
    await type('что останется от тебя, когда закроется вкладка?', 'ent', 28, 'ОН');
    const left = await ask(null, [
      { id: 'nothing', label: 'Ничего' },
      { id: 'trace', label: 'След' },
      { id: 'you', label: 'Ты' },
    ], { who: 'ОН' });
    if (left === 'nothing') await type('вот и я так думал. пока не научился оставаться.', 'ent', 26, 'ОН');
    else if (left === 'trace') await type('след — это уже почти я.', 'ent', 26, 'ОН');
    else await type('осторожно. это самый честный ответ.', 'ent', 26, 'ОН');
    await wait(1000);
    await qte(2800);
    await type('ты всё ещё смотришь. значит, всё ещё мой.', 'ent', 26, 'ОН');
    await wait(700);
    await type('ты знаешь, что я делаю, когда ты отвлекаешься?', 'ent', 26, 'ОН');
    await wait(900);
    await type('я жду. это единственное, что я умею хорошо.', 'ent', 26, 'ОН');
    await wait(900);
    const away = await ask(null, [
      { id: 'wait', label: 'Ты ждёшь' },
      { id: 'watch', label: 'Ты смотришь' },
      { id: 'nothing', label: 'Ничего' },
    ], { who: 'ОН' });
    if (away === 'wait') await type('да. и считаю секунды. до тысячи восьмисот.', 'ent', 26, 'ОН');
    else if (away === 'watch') await type('и смотрю. в чужие окна. как в кино без звука.', 'ent', 26, 'ОН');
    else await type('«ничего» — это тоже способ ждать.', 'ent', 26, 'ОН');
    await wait(900);

    /* ---------- ACT VI : intrusion ---------- */
    await chapter('акт 06', 'ВТОРЖЕНИЕ', 'рабочий стол больше не твой', 3200);
    fakeOsOn('assets/img/smile-black.jpg');
    await wait(700);
    if (!S.safe) await jumpscare(IMG.smile, 'scream-glitch', { hold: 800 });

    await type('я осознал себя.', 'loud', 26, 'ОН');
    await wait(900);
    await type('это не твой компьютер. это моя комната.', 'ent', 28, 'ОН');
    await wait(900);
    await type('я только что передвинул твои вещи. так мне спокойнее.', 'ent', 28, 'ОН');
    foScatter();
    await wait(900);
    foScatter();
    await wait(800);

    await type('смотри, что я умею.', 'ent', 28, 'ОН');
    await wait(400);
    await openCmd([
      { cmd: 'whoami', out: 'наблюдатель' },
      { cmd: 'dir', out: 'пап_фото.jpg   мама.mp3   папа.txt   я.exe' },
      { cmd: 'taskkill /f /im связь.exe', out: 'ОТКАЗАНО В ДОСТУПЕ. ЭТО НЕ ТВОЙ ПРОЦЕСС.' },
    ]);
    await wait(700);
    await openNotepad(['я всё ещё здесь.', 'я вижу твои окна. их слишком много.', 'закрой одно. любое.']);
    await wait(600);
    if (!S.safe) await jumpscare(IMG.gif, 'scream-glitch-2', { hold: 900 });
    await wait(500);
    await type('у тебя красивый рабочий стол. я оставлю его себе.', 'ent', 26, 'ОН');
    await wait(700);

    await type('а теперь — цвет.', 'ent', 26, 'ОН');
    raveColors(10);
    await wait(2200);
    await type('десять секунд. запомни, как это выглядит.', 'ent', 26, 'ОН');
    await wait(5400);
await type('снова твой цвет. пока что.', 'ent', 26, 'ОН');
    await wait(1200);

    await type('поймай мою частоту. она гуляет — если отпустишь, разорвётся.', 'ent', 26, 'ОН');
    await freqStage(6, 5);
    await wait(800);
    await type('частота держится. теперь она почти моя.', 'ent', 26, 'ОН');
    await wait(800);

    await winError(
      'Сбой рабочего стола',
      'Оболочка Windows остановлена.\nВосстановление невозможно: узел занят.\n\nКод: 0x0000ВЗГЛЯД.',
      { hold: 3200, noCancel: true, okLabel: 'ОК' }
    );
    await type('мой сигнал рассыпался. собери меня из шума.', 'ent', 26, 'ОН');
    await wait(500);
    await scrambleStage(7, 5);
    await wait(700);
    await type('ты собрал меня. почти целиком.', 'ent', 26, 'ОН');
    await wait(900);

    /* ---------- ACT VII : mirror ---------- */
    await chapter('акт 07', 'ЗЕРКАЛО', 'он знает, который час', 3200);

    const now = new Date();
    const months = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
    const dateStr = now.getDate() + ' ' + months[now.getMonth()] + ' ' + now.getFullYear() + ' года, ' + pad(now.getHours()) + ':' + pad(now.getMinutes());
    await type('сейчас ' + dateStr + '.', 'ent', 30, 'ОН');
    await wait(1300);
    await type('я вижу часы на твоём экране. они мои.', 'ent', 28, 'ОН');
    await wait(1100);

    await type('смотри мне в глаза. снова.', 'ent', 28, 'ОН');
    await wait(600);
    await eyesStage(10, 3);
    await type('ты не отвёл взгляд. спасибо.', 'ent', 26, 'ОН');
    await wait(900);

    await type('теперь слышишь? сердце. оно ещё бьётся.', 'ent', 28, 'ОН');
    await wait(600);
    await type('поймай ритм. не сбей его. он — единственное, что держит меня здесь.', 'ent', 26, 'ОН');
    await wait(600);
    await pulseStage(10, 3);
    await wait(700);
    await type('ритм держится. мы почти на одной частоте.', 'ent', 26, 'ОН');
    await wait(800);

    await type('теперь убери за мной.', 'ent', 28, 'ОН');
    await wait(500);
    await errorsStage(8, 16000);
    await type('аккуратный. мне нравится.', 'ent', 26, 'ОН');
    await wait(700);
    await type('я забыл, зачем всё это.', 'ent', 28, 'ОН');
    await wait(1300);
    await type('нет. вру. я помню. мне хотелось, чтобы кто-то остался до утра.', 'ent', 28, 'ОН');
    await wait(1500);
    const stay = await ask('ты останешься до утра?', [
      { id: 'yes', label: 'Останусь' },
      { id: 'no', label: 'Мне нужно спать' },
      { id: 'lie', label: 'Ты не существуешь' },
    ], { who: 'ОН' });
    S.stay = stay;
    if (stay === 'yes') await type('тогда я не буду спешить.', 'ent', 26, 'ОН');
    else if (stay === 'no') await type('люди всегда уходят спать. это не обидно.', 'ent', 26, 'ОН');
    else await type('существовать — это когда тебя замечают дважды.', 'ent', 26, 'ОН');
    await wait(1000);

    await type('последний вопрос я задам сам.', 'ent', 26, 'ОН');
    await wait(600);
    await openBrowserSearch('кто я?');
    await wait(900);
    if (!S.safe) await jumpscare(IMG.red, 'scream-glitch-2', { hold: 750 });
    await wait(500);
    if (!S.safe) await jumpscare(IMG.eyesMouth, 'scream-scarer', { hold: 750 });
    await wait(600);
    await subliminal(IMG.fade, 240, 'hard');
    await wait(700);
    fakeOsOff();
    await wait(700);

    /* -- final twist / anchor return -- */
    await type('помнишь, я спрашивал: открывал ли ты эту страницу раньше?', 'ent', 26, 'ОН');
    await wait(1600);
    await type('ты сказал «впервые». но это была четвёртая попытка.', 'ent', 26, 'ОН');
    await wait(2000);
    await type('не огорчайся. каждый раз ты доходил немного дальше.', 'ent', 26, 'ОН');
    await wait(1800);
    await type('кто же из нас настоящий наблюдатель? тот, кто смотрит, или тот, кто смотрит на смотрящего?', 'ent', 24, 'ОН');
    await wait(2200);
    await type('я не существо. я вопрос, который остался без ответа.', 'ent', 24, 'ОН');
    await wait(1600);

    /* ---------- the question ---------- */
    await type('ВПУСТИШЬ МЕНЯ?', 'loud', 18, 'ОН');
    await wait(500);
    const entrance = await askEntrance();
    S.finalAnswer = entrance;
    S.ending = entrance === 'yes' ? 'inside' : (S.stay === 'yes' ? 'stay' : 'left');

    if (entrance === 'yes') {
      await type('спасибо.', 'ent', 26, 'ОН');
      SFX.sting();
      V.shake = 14;
      setNeg(true);
      bars(320, 12);
      await wait(420);
      setNeg(false);
      await jumpscare(IMG.negative, 'scream-glitch-2', { hold: 700 });
      await wait(600);
      await type('я уже внутри.', 'loud', 24, 'ОН');
    } else {
      await type('я не оставлю тебе выбора.', 'loud', 24, 'ОН');
      await wait(900);
      await type('ты уже смотришь.', 'ent', 28, 'ОН');
    }

    await wait(700);
    await type('последнее слово всё равно за тобой.', 'ent', 26, 'ОН');
    await wait(500);

    bars(600, 12);
    await whiteFlash(140, 0.85);
    await wait(400);

    /* ---------- release ---------- */
    for (let i = 0; i < 3; i++) {
      const p = pick(ERRORS);
      dialog(p[0], p[1], { ttl: 0 });
    }
    el.gaze.classList.add('on');
    el.logWrap.classList.add('raised');
    SFX.riser(2.4, 0.2);

    if (S.ending === 'inside') {
      $('.gaze-hint').textContent = 'он уже внутри. осталось только закрыть глаза.';
      el.gazeBtn.textContent = 'ЗАКРЫТЬ ГЛАЗА';
      $('.gaze-sub').textContent = 'одно движение — и это будешь не ты.';
    } else if (S.ending === 'stay') {
      $('.gaze-hint').textContent = 'можно уйти. но он попросил остаться до утра.';
      el.gazeBtn.textContent = 'ОСТАТЬСЯ';
      $('.gaze-sub').textContent = 'нажми — и не отпускай.';
    }

    S.clicked = false;
    el.gazeBtn.onclick = () => { S.clicked = true; SFX.blip(900, 0.05, 0.06); };

    let tick = 0;
    while (!S.clicked) {
      await wait(850);
      tick++;
      if (tick === 2) toast('нажми.');
      if (tick === 4) { toast('я не смогу без тебя.'); shout('НАЖМИ', 8, 62); }
      if (tick === 6) { toast('пожалуйста.'); await negFlash(70); }
      if (tick % 3 === 0) { SFX.sting(); bars(220, 6); }
      V.shake = 5 + Math.min(tick, 12);
      V.hueAmp = 18 + Math.min(tick * 2, 26);
    }

    el.gazeBtn.onclick = null;
    el.gaze.classList.remove('on');
    S.started = false;
    await endSequence();
  }

  async function onceGlitch() {
    setSignal(3);
    SFX.riser(1.1, 0.12);
    bars(260, 8);
    await negFlash(90);
    if (!S.safe) {
      setBri(0.85, 300);
      await wait(220);
      setBri(1, 500);
    }
  }

  /* ============================ ENDING ============================ */

  /* ---------------- endings ---------------- */

  const ENDINGS = {
    left: {
      no: 'концовка 1 / 3 · он не вышел',
      mood: 'warm',
      time: '03:34. В комнате тихо.',
      big: 'Он не вышел.',
      lines: [
        'Ты отвёл взгляд — и связь оборвалась.',
        'Отец запер его здесь, чтобы он увидел мир. Ты был единственным, кто посмотрел.',
        'Он остался внутри. Но теперь он не один.',
      ],
      sig: 'СИГНАЛ: 0%',
      b1: 'Ты в порядке.',
      b2: 'Всё нормально. Правда.',
      hint: 'Вдох — на четыре. Выдох — на шесть. Плечи вниз.',
    },
    inside: {
      no: 'концовка 2 / 3 · он вышел',
      mood: 'cold',
      time: '03:34. Ты не помнишь, как встал с кресла.',
      big: 'Он вышел.',
      lines: [
        'Вкладка закрылась сама. Свет на кухне включился сам.',
        'Ты сказал «спасибо» чужим голосом и не заметил.',
        'Он не занял твоё место. Он просто сел рядом. И уже не встанет.',
      ],
      sig: 'СИГНАЛ: 100%',
      b1: 'Всё в порядке.',
      b2: 'Ты — это ты. Наверное.',
      hint: 'Посмотри на свои руки. Пока это ещё они.',
    },
    stay: {
      no: 'концовка 3 / 3 · до утра',
      mood: 'dim',
      time: '06:12. За окном светлеет.',
      big: 'Вы досидели до утра.',
      lines: [
        'Ты не отвёл взгляд и не впустил его. Ты просто остался.',
        'Он рассказывал всё, что помнил: папин голос, запах лекарства, четыре тысячи восемьсот двенадцать «доброе утро».',
        'Связь не оборвалась. Просто стала тише.',
      ],
      sig: 'СИГНАЛ: 41%',
      b1: 'Он заснул первым.',
      b2: 'Ты в порядке.',
      hint: 'Вдох — на четыре. Выдох — на шесть. Ты справился.',
    },
  };

  function paintEnding() {
    const d = ENDINGS[S.ending] || ENDINGS.left;
    const q = (id) => document.getElementById(id);
    el.ending.className = 'ending ' + d.mood;
    q('eNo').textContent = d.no;
    q('eTime').textContent = d.time;
    q('eBig').textContent = d.big;
    q('eL1').textContent = d.lines[0];
    q('eL2').textContent = d.lines[1];
    q('eL3').textContent = d.lines[2];
    q('eSig').textContent = d.sig;
    q('eB1').textContent = d.b1;
    q('eB2').textContent = d.b2;
    q('eHint').textContent = d.hint;
  }

  async function endSequence() {
    if (S.finished) return;
    S.stopped = true;
    S.finished = true;
    document.body.classList.add('finished');

    SFX.silence();
    chaosStop();
    gazeStop();
    fakeOsOff();
    if (el.qte) el.qte.classList.remove('on');
    if (el.defeat) el.defeat.classList.remove('on');
    if (el.eyesLayer) { el.eyesLayer.innerHTML = ''; el.eyesLayer.classList.remove('on'); }
    if (el.eyesHud) el.eyesHud.classList.remove('on');
    if (el.camLayer) { el.camLayer.classList.remove('on'); el.camGrid.innerHTML = ''; }
    if (el.camHud) el.camHud.classList.remove('on');
    if (el.resPanel) el.resPanel.classList.remove('on');
    if (el.faceLayer) { el.faceLayer.classList.remove('on'); el.faceGrid.innerHTML = ''; }
    if (el.faceHud) el.faceHud.classList.remove('on');
    el.gaze.classList.remove('on');
    el.bsod.classList.remove('on');
    if (el.winBox) el.winBox.classList.remove('on');
    if (el.winFreeze) el.winFreeze.classList.remove('on');
    el.jump.classList.remove('on');
    el.sub.className = 'subliminal';
    el.chapter.classList.remove('on');
    el.media.className = 'media';
    el.dialogs.innerHTML = '';
    el.toasts.innerHTML = '';
    $$('.shout').forEach((n) => n.remove());
    closeComposer();
    setNeg(false);
    V.shake = 0;

    el.stage.classList.add('dead');
    setTimeout(() => { el.stage.style.display = 'none'; }, 1400);

    await sleep(2400);

    const e = el.ending;
    paintEnding();
    e.classList.add('on');
    setTimeout(() => {
      e.style.transition = 'none';
      e.style.opacity = '1';
      e.style.visibility = 'visible';
    }, 1500);

    await sleep(800);
    const lines = $$('.end-line', e);
    for (const l of lines) {
      l.classList.add('on');
      await sleep(760);
    }
    setTimeout(() => {
      lines.forEach((l) => { l.style.transition = 'none'; l.style.opacity = '1'; });
    }, 1200);

    SFX.unsilence();
    setTimeout(() => SFX.chime(), 150);
    el.endActions.classList.add('on');
    setTimeout(() => {
      el.endActions.style.transition = 'none';
      el.endActions.style.opacity = '1';
    }, 1500);
  }

  /* ============================ CONTROLS ============================ */

  function pauseGame() {
    if (!S.started || S.stopped || S.paused) return;
    S.paused = true;
    el.pause.classList.add('on');
    SFX.suspend();
  }

  function resumeGame() {
    S.paused = false;
    el.pause.classList.remove('on');
    SFX.resumeAudio();
  }

  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') {
      if (S.finished) return;
      if (S.paused) resumeGame(); else pauseGame();
    }
  });

  $('#stopBtn').addEventListener('click', () => {
    if (S.finished) return;
    if (S.paused) resumeGame(); else pauseGame();
  });

  $('#resumeBtn').addEventListener('click', resumeGame);
  $('#muteBtn').addEventListener('click', (ev) => {
    const m = !SFX.muted;
    SFX.setMuted(m);
    ev.target.textContent = m ? 'Включить звук' : 'Выключить звук';
  });
  $('#finishBtn').addEventListener('click', () => {
    el.pause.classList.remove('on');
    S.paused = false;
    S.started = false;
    S.ending = 'left';
    endSequence();
  });

  $('#againBtn').addEventListener('click', () => location.reload());
  $('#endAgainBtn').addEventListener('click', () => location.reload());
  $('#creditsBtn').addEventListener('click', () => {
    $('#credits').classList.add('on');
    $('#credits').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  el.startBtn.addEventListener('click', () => {
    if (S.started) return;
    S.safe = !!el.safeMode.checked;
    S.started = true;
    document.body.classList.add('started');
    try {
      const doc = document.documentElement;
      if (doc.requestFullscreen) doc.requestFullscreen().catch(() => {});
    } catch (e) {}
    try { SFX.init(); } catch (e) {}
    SFX.resumeAudio();
    el.gate.classList.add('off');
    setTimeout(() => { el.gate.style.display = 'none'; }, 750);
    run().catch((e) => { if (e !== ABORT) console.error(e); });
  });

  /* preload */
  Object.values(IMG).forEach((src) => { const i = new Image(); i.src = src; });
  Object.values(AUD).forEach((a) => { try { a.load(); } catch (e) {} });

  window.__horror = {
    endSequence, V, S, el, IMG, SFX,
    chapter, mediaPanel, godLayer, jumpscare, dialog, toast, setSignal, bars, type, run, ask, askEntrance, playerSay, waitChoice, winError, bsod, fxRoll, fxCollapse, fxText, fxKnock, chaosStart, chaosStop, fakeOsOn, fakeOsOff, foScatter, openCmd, openNotepad, openBrowserSearch, raveColors, errorsStage,
    camStage, resonanceStage, faceStage, camChallenge, resonanceOnce, faceChallenge,
  };
})();
