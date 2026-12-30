// Full-screen mode: a slowly moving picture that reflects the sound and the
// ambience, gently pulsing with the music. Drawn at half resolution to save power.

const rnd = (a, b) => a + Math.random() * (b - a);

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const rgba = ([r, g, b], a) => `rgba(${r},${g},${b},${a})`;

export class Visuals {
  constructor(canvas) {
    this.c = canvas;
    this.g = canvas.getContext('2d');
    this.running = false;
    this.parts = [];
    this.drops = [];
    this.level = 0;
  }

  /** style: sound group; hue: sound colour; ambience: ambience id; analyser: for pulsing */
  start({ group, hue, ambience, analyser }) {
    this.set({ group, hue, ambience });
    this.analyser = analyser;
    this.buf = analyser ? new Float32Array(analyser.fftSize) : null;
    if (this.running) return;
    this.running = true;
    this.t0 = performance.now();
    this.last = 0;
    const loop = (now) => {
      if (!this.running) return;
      if (now - this.last > 33) { this.last = now; this.draw(now / 1000); } // ~30 fps
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  set({ group, hue, ambience }) {
    if (group) this.group = group;
    if (hue) this.rgb = hexToRgb(hue);
    if (ambience !== undefined) this.ambience = ambience;
    this.parts = [];
  }

  stop() { this.running = false; }

  /** Chord view: pitch classes of the chord now and the next one. */
  setChords(now, next) {
    const key = (a) => (a || []).join(',');
    if (key(now) !== key(this.now)) {
      this.prevNow = this.now;
      this.changeAt = performance.now() / 1000;
    }
    this.now = now;
    this.next = next;
  }

  // A circle of the 12 notes, in circle-of-fifths order (neighbours sound related).
  // The chord now: glowing points joined into a soft shape. Next chord: faint rings.
  chordWheel(t, w, h, c) {
    const g = this.g;
    const cx = w / 2, cy = h * 0.46;
    const R = Math.min(w, h) * 0.36;
    const pos = (pc) => {
      const a = (((pc * 7) % 12) / 12) * Math.PI * 2 - Math.PI / 2 + Math.sin(t * 0.05) * 0.05;
      return [cx + R * Math.cos(a), cy + R * Math.sin(a)];
    };
    const order = (pcs) => [...new Set(pcs)].sort((x, y) => ((x * 7) % 12) - ((y * 7) % 12));
    // Faint guide circle and twelve resting points.
    g.strokeStyle = rgba(c, 0.1);
    g.lineWidth = 1;
    g.beginPath(); g.arc(cx, cy, R, 0, 7); g.stroke();
    for (let pc = 0; pc < 12; pc++) {
      const [x, y] = pos(pc);
      g.fillStyle = rgba(c, 0.12);
      g.beginPath(); g.arc(x, y, 1.5, 0, 7); g.fill();
    }
    const fade = this.changeAt ? Math.min(1, (t - this.changeAt) / 1.6) : 1;
    const shape = (pcs, alpha, fill) => {
      const pts = order(pcs).map(pos);
      if (pts.length < 2) return;
      g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.closePath();
      if (fill) {
        const gr = g.createRadialGradient(cx, cy, 0, cx, cy, R);
        gr.addColorStop(0, rgba(c, 0.02 * alpha));
        gr.addColorStop(1, rgba(c, 0.14 * alpha));
        g.fillStyle = gr;
        g.fill();
      }
      g.strokeStyle = rgba(c, 0.35 * alpha);
      g.lineWidth = 1.2;
      g.stroke();
    };
    if (this.prevNow && fade < 1) shape(this.prevNow, 1 - fade, true);
    if (this.now) shape(this.now, fade, true);
    // Next chord: thin rings.
    for (const pc of new Set(this.next || [])) {
      const [x, y] = pos(pc);
      g.strokeStyle = rgba([235, 235, 245], 0.28);
      g.lineWidth = 1;
      g.beginPath(); g.arc(x, y, 7, 0, 7); g.stroke();
    }
    // Chord now: glowing, slowly breathing points.
    for (const pc of new Set(this.now || [])) {
      const [x, y] = pos(pc);
      const r = 5 + 1.5 * Math.sin(t * 1.1 + pc);
      const gr = g.createRadialGradient(x, y, 0, x, y, r * 4);
      gr.addColorStop(0, rgba([255, 245, 225], 0.9 * fade));
      gr.addColorStop(0.25, rgba(c, 0.5 * fade));
      gr.addColorStop(1, rgba(c, 0));
      g.fillStyle = gr;
      g.beginPath(); g.arc(x, y, r * 4, 0, 7); g.fill();
    }
  }

  resize() {
    const w = Math.max(1, Math.round(this.c.clientWidth / 2));
    const h = Math.max(1, Math.round(this.c.clientHeight / 2));
    if (this.c.width !== w || this.c.height !== h) { this.c.width = w; this.c.height = h; }
    return [w, h];
  }

  draw(t) {
    const [w, h] = this.resize();
    const g = this.g;
    // Loudness, smoothed: the picture breathes with the music.
    if (this.analyser) {
      this.analyser.getFloatTimeDomainData(this.buf);
      let s = 0;
      for (let i = 0; i < this.buf.length; i += 4) s += this.buf[i] * this.buf[i];
      const rms = Math.sqrt(s / (this.buf.length / 4));
      this.level += (Math.min(1, rms * 4) - this.level) * 0.08;
    }
    const L = this.level;
    const c = this.rgb || [212, 162, 90];
    // Background: deep night tinted by the sound's colour, laid over the last
    // frame slightly see-through so moving shapes leave soft trails.
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, 'rgba(13,8,18,0.12)');
    bg.addColorStop(1, rgba(c.map((x) => x * 0.16), 0.12));
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = this.chordMode ? 0.08 : 0.12; // the sound-family picture: only a faint hint behind
    ({
      'Synths': () => this.aurora(t, w, h, c, L),
      'Keys & organs': () => this.ripples(t, w, h, c, L),
      'Strings & winds': () => this.streams(t, w, h, c, L),
      'Voices': () => this.rays(t, w, h, c, L),
      'Organic': () => this.fireflies(t, w, h, c, L),
      'Bass': () => this.deep(t, w, h, c, L),
      'Crazy': () => this.embers(t, w, h, c, L)
    }[this.group] || (() => {}))();
    this.ambienceLayer(t, w, h, L);
    if (this.chordMode) {
      // Chord view: the swirl stays dim and slow so the chords are what you see.
      g.globalAlpha = 0.3;
      this.swirl(t * 0.6, w, h, c, L * 0.5);
      g.globalAlpha = 1;
      this.chordWheel(t, w, h, c);
    } else {
      g.globalAlpha = 1;
      this.swirl(t, w, h, c, L);
    }
    g.globalCompositeOperation = 'source-over';
    // Soft vignette.
    const v = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(0,0,0,0.35)');
    g.fillStyle = v;
    g.fillRect(0, 0, w, h);
  }

  // The main picture: points of light drifting along slowly changing invisible
  // currents, leaving soft trails, over clouds of colour wandering at random.
  // Every session gets its own random currents, so it never repeats.
  swirl(t, w, h, c, L) {
    const g = this.g;
    if (!this.flow || this.flow.w !== w || this.flow.h !== h) {
      const waves = Array.from({ length: 5 }, () => ({ kx: rnd(-1, 1) * 0.012, ky: rnd(-1, 1) * 0.012, kt: rnd(-1, 1) * 0.06, p: rnd(0, 6.28), a: rnd(0.5, 1) }));
      const parts = Array.from({ length: 420 }, () => ({ x: rnd(0, w), y: rnd(0, h), life: rnd(2, 9), age: rnd(0, 6), hue: Math.random() }));
      const clouds = Array.from({ length: 4 }, () => ({ x: rnd(0, w), y: rnd(0, h), vx: rnd(-6, 6), vy: rnd(-4, 4), r: rnd(0.35, 0.7) * Math.max(w, h), hue: Math.random() }));
      this.flow = { w, h, waves, parts, clouds, last: t };
    }
    const F = this.flow;
    const dt = Math.min(0.1, Math.max(0, t - F.last));
    F.last = t;
    const c2 = [c[2] * 0.9 + 40, c[0] * 0.7 + 30, c[1] * 0.9 + 50].map((x) => Math.min(255, x));
    const mix = (k) => c.map((v, i) => v * (1 - k) + c2[i] * k);
    // Clouds of colour wandering slowly and bouncing softly off the edges.
    for (const cl of F.clouds) {
      cl.x += cl.vx * dt; cl.y += cl.vy * dt;
      if (cl.x < -cl.r * 0.3 || cl.x > w + cl.r * 0.3) cl.vx *= -1;
      if (cl.y < -cl.r * 0.3 || cl.y > h + cl.r * 0.3) cl.vy *= -1;
      const gr = g.createRadialGradient(cl.x, cl.y, 0, cl.x, cl.y, cl.r);
      gr.addColorStop(0, rgba(mix(cl.hue), 0.03 + L * 0.03));
      gr.addColorStop(1, rgba(mix(cl.hue), 0));
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    }
    // The currents: an angle at every point, made of a few slow waves.
    const angle = (x, y) => {
      let a = 0;
      for (const v of F.waves) a += v.a * Math.sin(x * v.kx + y * v.ky + t * v.kt + v.p);
      return a * 1.6;
    };
    const speed = 14 + L * 30;
    g.lineWidth = 1.3;
    for (const p of F.parts) {
      p.age += dt;
      if (p.age > p.life || p.x < -5 || p.x > w + 5 || p.y < -5 || p.y > h + 5) {
        p.x = rnd(0, w); p.y = rnd(0, h); p.age = 0; p.life = rnd(3, 10);
      }
      const a = angle(p.x, p.y);
      const nx = p.x + Math.cos(a) * speed * dt, ny = p.y + Math.sin(a) * speed * dt;
      const fade = Math.sin(Math.PI * Math.min(1, p.age / p.life)); // fade in and out
      g.strokeStyle = rgba(mix(p.hue).map((v) => Math.min(255, v * 1.25 + 30)), (0.42 + L * 0.35) * fade);
      g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(nx, ny); g.stroke();
      p.x = nx; p.y = ny;
    }
  }

  aurora(t, w, h, c, L) {
    const g = this.g;
    for (let k = 0; k < 4; k++) {
      g.beginPath();
      const y0 = h * (0.25 + k * 0.12);
      g.moveTo(0, h);
      for (let x = 0; x <= w; x += 8) {
        const y = y0 + Math.sin(x * 0.012 + t * (0.2 + k * 0.07) + k) * h * 0.08 + Math.sin(x * 0.03 - t * 0.3) * h * 0.03;
        g.lineTo(x, y);
      }
      g.lineTo(w, h);
      g.closePath();
      const gr = g.createLinearGradient(0, y0 - h * 0.15, 0, y0 + h * 0.3);
      gr.addColorStop(0, rgba(c, 0));
      gr.addColorStop(0.3, rgba([c[0] * 0.6, c[1], c[2] * 1.1], 0.08 + L * 0.12));
      gr.addColorStop(1, rgba(c, 0));
      g.fillStyle = gr;
      g.fill();
    }
  }

  ripples(t, w, h, c, L) {
    const g = this.g;
    if (Math.random() < 0.03 + L * 0.05) this.parts.push({ x: rnd(0, w), y: rnd(0, h), r: 0, born: t });
    this.parts = this.parts.filter((p) => t - p.born < 9);
    for (const p of this.parts) {
      const age = (t - p.born) / 9;
      g.strokeStyle = rgba(c, (1 - age) * 0.25);
      g.lineWidth = 1.5;
      for (let k = 0; k < 3; k++) {
        g.beginPath();
        g.arc(p.x, p.y, (age * 0.5 + k * 0.06) * Math.max(w, h), 0, 7);
        g.stroke();
      }
    }
  }

  streams(t, w, h, c, L) {
    const g = this.g;
    g.lineWidth = 1;
    for (let k = 0; k < 18; k++) {
      const y = (h * (k + 0.5)) / 18;
      g.strokeStyle = rgba(c, 0.05 + 0.06 * Math.sin(t * 0.5 + k) ** 2 + L * 0.08);
      g.beginPath();
      for (let x = 0; x <= w; x += 10) {
        const yy = y + Math.sin(x * 0.02 + t * (0.6 + (k % 3) * 0.2) + k) * (6 + L * 14);
        x === 0 ? g.moveTo(x, yy) : g.lineTo(x, yy);
      }
      g.stroke();
    }
  }

  rays(t, w, h, c, L) {
    const g = this.g;
    for (let k = 0; k < 7; k++) {
      const x = w * (0.1 + 0.8 * ((k * 0.37 + t * 0.01) % 1));
      const spread = w * (0.08 + 0.05 * Math.sin(t * 0.3 + k));
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, rgba(c, 0.12 + L * 0.12));
      gr.addColorStop(1, rgba(c, 0));
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(x - 4, 0);
      g.lineTo(x + 4, 0);
      g.lineTo(x + spread, h);
      g.lineTo(x - spread, h);
      g.fill();
    }
    this.dust(t, w, h, c, 40, 0.3);
  }

  fireflies(t, w, h, c, L) {
    this.mist(t, w, h, c);
    this.dust(t, w, h, [200, 240, 120], 45, 0.6 + L);
  }

  deep(t, w, h, c, L) {
    const g = this.g;
    for (let k = 0; k < 5; k++) {
      const r = ((t * 0.08 + k / 5) % 1) * Math.max(w, h);
      g.strokeStyle = rgba(c, (1 - r / Math.max(w, h)) * (0.18 + L * 0.3));
      g.lineWidth = 6;
      g.beginPath();
      g.ellipse(w / 2, h * 1.05, r * 1.2, r * 0.6, 0, Math.PI, 2 * Math.PI);
      g.stroke();
    }
  }

  embers(t, w, h, c, L) {
    const g = this.g;
    while (this.parts.length < 70) this.parts.push({ x: rnd(0, w), y: rnd(h * 0.5, h), vy: rnd(10, 40), life: rnd(2, 6), born: t });
    this.parts = this.parts.filter((p) => t - p.born < p.life);
    for (const p of this.parts) {
      const a = 1 - (t - p.born) / p.life;
      p.y -= p.vy / 30;
      p.x += Math.sin(t * 3 + p.born * 10) * 0.6;
      g.fillStyle = rgba([255, 120 + 80 * Math.random(), 40], a * (0.5 + L));
      g.fillRect(p.x, p.y, 2, 2);
    }
  }

  mist(t, w, h, c) {
    const g = this.g;
    for (let k = 0; k < 3; k++) {
      const x = w * (0.5 + 0.4 * Math.sin(t * 0.05 + k * 2));
      const y = h * (0.6 + 0.2 * Math.cos(t * 0.04 + k));
      const gr = g.createRadialGradient(x, y, 0, x, y, w * 0.6);
      gr.addColorStop(0, rgba(c, 0.07));
      gr.addColorStop(1, rgba(c, 0));
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    }
  }

  dust(t, w, h, c, n, bright) {
    const g = this.g;
    if (!this.dustParts) this.dustParts = [];
    while (this.dustParts.length < n) this.dustParts.push({ x: rnd(0, w), y: rnd(0, h), p: rnd(0, 6), s: rnd(0.2, 1) });
    for (const d of this.dustParts) {
      d.x += Math.sin(t * 0.2 + d.p) * 0.2 * d.s;
      d.y -= 0.08 * d.s;
      if (d.y < 0) d.y = h;
      const a = (0.3 + 0.7 * Math.max(0, Math.sin(t * 0.8 + d.p))) * 0.35 * bright;
      g.fillStyle = rgba(c, Math.min(1, a));
      g.beginPath();
      g.arc(d.x, d.y, 1.2 + d.s, 0, 7);
      g.fill();
    }
  }

  // The ambience adds its own element: rain, stars, waves, fire glow, snow of static…
  ambienceLayer(t, w, h, L) {
    const g = this.g;
    const a = this.ambience;
    if (a === 'rain' || a === 'storm') {
      while (this.drops.length < 120) this.drops.push({ x: rnd(0, w), y: rnd(-h, h), v: rnd(5, 9) });
      g.strokeStyle = 'rgba(170,190,220,0.18)';
      g.lineWidth = 1;
      g.beginPath();
      for (const d of this.drops) {
        d.y += d.v; d.x -= 1;
        if (d.y > h) { d.y = rnd(-40, 0); d.x = rnd(0, w + 40); }
        g.moveTo(d.x, d.y); g.lineTo(d.x + 2, d.y - 10);
      }
      g.stroke();
      if (a === 'storm' && Math.random() < 0.004) { g.fillStyle = 'rgba(220,230,255,0.25)'; g.fillRect(0, 0, w, h); }
    } else if (a === 'night') {
      for (let k = 0; k < 60; k++) {
        const x = (k * 97.3) % w, y = (k * 53.1) % (h * 0.6);
        g.fillStyle = `rgba(255,255,240,${0.15 + 0.25 * Math.max(0, Math.sin(t * 1.3 + k))})`;
        g.fillRect(x, y, 1.5, 1.5);
      }
    } else if (a === 'ocean' || a === 'stream') {
      g.strokeStyle = 'rgba(150,200,220,0.12)';
      g.lineWidth = 2;
      for (let k = 0; k < 6; k++) {
        g.beginPath();
        const y = h * (0.7 + k * 0.05);
        for (let x = 0; x <= w; x += 10) {
          const yy = y + Math.sin(x * 0.02 + t * (a === 'ocean' ? 0.6 : 1.8) + k) * 5;
          x === 0 ? g.moveTo(x, yy) : g.lineTo(x, yy);
        }
        g.stroke();
      }
    } else if (a === 'campfire') {
      const gr = g.createRadialGradient(w / 2, h * 1.1, 0, w / 2, h * 1.1, h * 0.8);
      gr.addColorStop(0, `rgba(255,140,40,${0.25 + 0.1 * Math.sin(t * 7) * Math.sin(t * 3.1)})`);
      gr.addColorStop(1, 'rgba(255,100,20,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    } else if (a === 'numbers' || a === 'vinyl' || a === 'white' || a === 'pink' || a === 'brown') {
      for (let k = 0; k < 150; k++) {
        g.fillStyle = `rgba(200,220,200,${Math.random() * 0.08})`;
        g.fillRect(Math.random() * w, Math.random() * h, 1, 1);
      }
      if (a === 'numbers') { // a faint scanning line, like an old radio dial
        const y = ((t * 30) % h);
        g.fillStyle = 'rgba(120,255,160,0.05)';
        g.fillRect(0, y, w, 2);
      }
    } else if (a === 'wind') {
      g.strokeStyle = 'rgba(200,210,230,0.07)';
      for (let k = 0; k < 10; k++) {
        const y = (h * k) / 10 + Math.sin(t + k) * 10;
        const x = ((t * 80 + k * 137) % (w + 200)) - 100;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + 90, y - 6); g.stroke();
      }
    }
  }
}
