/* ================= NYXEN FX =================
   three.js galaxy portal, GSAP + ScrollTrigger, Lenis smooth scroll, custom cursor,
   magnetic buttons, 3D tilt + spotlight cards, text scramble. All loaded from CDN;
   if any of it fails the site keeps working without that effect. */
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(pointer: fine)').matches;
const small = innerWidth < 760;
const NYFX = (window.NYFX = window.NYFX || {});
const onReady = (fn) => (window.NYXEN_READY ? fn() : addEventListener('nyxen:ready', fn, { once: true }));

/* ---------- three.js hero: Elysian galaxy portal ---------- */
async function hero3d() {
  const cv = document.getElementById('heroGl');
  if (!cv) return;
  // phones & tablets: no WebGL galaxy at all (stars + orbit carry the hero), keeps scrolling smooth
  if (innerWidth < 980 || matchMedia('(pointer: coarse)').matches) { cv.remove(); return; }
  const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js');
  const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: false, alpha: true, powerPreference: 'high-performance' });
  const DPR = Math.min(1.25, devicePixelRatio || 1);
  renderer.setPixelRatio(DPR);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 100);
  camera.position.set(0, 2.6, 8.2);
  camera.lookAt(0, 0, 0);
  const world = new THREE.Group();
  scene.add(world);

  // galaxy
  const COUNT = 11000, ARMS = 4, R = 6.2;
  const pos = new Float32Array(COUNT * 3), col = new Float32Array(COUNT * 3), sc = new Float32Array(COUNT), rad = new Float32Array(COUNT);
  const cIn = new THREE.Color('#f5f0ff'), cMid = new THREE.Color('#a78bfa'), cOut = new THREE.Color('#5b21b6'), cGold = new THREE.Color('#f0abfc');
  for (let i = 0; i < COUNT; i++) {
    const r = Math.pow(Math.random(), 1.7) * R + 0.35;
    const arm = ((i % ARMS) / ARMS) * Math.PI * 2;
    const spin = r * 0.95;
    const rnd = (p) => Math.pow(Math.random(), 3) * (Math.random() < 0.5 ? 1 : -1) * p * (0.25 + r * 0.12);
    pos[i * 3] = Math.cos(arm + spin) * r + rnd(1);
    pos[i * 3 + 1] = rnd(0.45);
    pos[i * 3 + 2] = Math.sin(arm + spin) * r + rnd(1);
    const t = r / R;
    const c = t < 0.25 ? cIn.clone().lerp(cMid, t / 0.25) : cMid.clone().lerp(cOut, Math.min(1, (t - 0.25) / 0.6));
    if (Math.random() < 0.045) c.copy(cGold);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    sc[i] = Math.random() * 0.9 + 0.3;
    rad[i] = r;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aScale', new THREE.BufferAttribute(sc, 1));
  g.setAttribute('aRad', new THREE.BufferAttribute(rad, 1));
  const gm = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
    uniforms: { uTime: { value: 0 }, uSize: { value: (small ? 26 : 30) * DPR }, uPulse: { value: 0 } },
    vertexShader: `
      uniform float uTime; uniform float uSize; uniform float uPulse;
      attribute float aScale; attribute float aRad; varying vec3 vColor; varying float vA;
      void main(){
        vec3 p = position;
        float ang = atan(p.z, p.x);
        float d = length(p.xz);
        ang += uTime * (0.22 / (d * 0.55 + 0.4));
        p.x = cos(ang) * d; p.z = sin(ang) * d;
        p.y += sin(uTime * 1.3 + d * 2.0) * 0.04;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float tw = 0.75 + 0.25 * sin(uTime * 3.0 + aRad * 17.0);
        gl_PointSize = uSize * aScale * tw * (1.0 + uPulse * 0.6) / -mv.z;
        vColor = color; vA = smoothstep(6.5, 1.0, aRad) * 0.9 + 0.1;
      }`,
    fragmentShader: `
      varying vec3 vColor; varying float vA;
      void main(){
        float d = distance(gl_PointCoord, vec2(0.5));
        float s = pow(1.0 - smoothstep(0.0, 0.5, d), 2.2);
        gl_FragColor = vec4(vColor, s * vA);
      }`
  });
  const galaxy = new THREE.Points(g, gm);
  world.add(galaxy);

  // core: fresnel orb
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.62, 64, 64),
    new THREE.ShaderMaterial({
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
      uniforms: { uTime: { value: 0 } },
      vertexShader: `varying vec3 vN; varying vec3 vV; uniform float uTime;
        void main(){ vec3 p = position * (1.0 + sin(uTime*2.0 + position.y*6.0)*0.015);
          vec4 mv = modelViewMatrix*vec4(p,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `varying vec3 vN; varying vec3 vV; uniform float uTime;
        void main(){ float f = pow(1.0 - max(dot(vN, vV), 0.0), 2.2);
          vec3 a = vec3(0.50, 0.96, 0.84), b = vec3(0.55, 0.36, 0.96);
          vec3 c = mix(a, b, f) * (0.35 + f * 1.4);
          gl_FragColor = vec4(c, 0.35 + f * 0.65); }`
    })
  );
  world.add(core);
  // glow sprite
  const gc = document.createElement('canvas'); gc.width = gc.height = 128;
  const gx = gc.getContext('2d'); const rg = gx.createRadialGradient(64, 64, 0, 64, 64, 64);
  rg.addColorStop(0, 'rgba(233,220,255,.9)'); rg.addColorStop(0.25, 'rgba(167,139,250,.35)'); rg.addColorStop(0.6, 'rgba(139,92,246,.12)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
  gx.fillStyle = rg; gx.fillRect(0, 0, 128, 128);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(gc), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  glow.scale.set(5, 5, 1);
  world.add(glow);
  // halo rings
  const ringMat = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false });
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.008, 8, 220), ringMat('#a78bfa', 0.8));
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.005, 8, 220), ringMat('#f5d68a', 0.55));
  const ring3 = new THREE.Mesh(new THREE.TorusGeometry(2.9, 0.004, 8, 260), ringMat('#a78bfa', 0.4));
  ring1.rotation.x = Math.PI / 2.1; ring2.rotation.x = Math.PI / 1.8; ring2.rotation.y = 0.4; ring3.rotation.x = Math.PI / 2.4; ring3.rotation.z = 0.5;
  world.add(ring1, ring2, ring3);
  // the DOM orbit + emblem sits on top of the galaxy core now, so keep the 3D core quiet
  core.visible = false; ring1.visible = ring2.visible = ring3.visible = false; glow.scale.set(3.4, 3.4, 1);
  // dust far away
  const DN = small ? 300 : 900, dp = new Float32Array(DN * 3);
  for (let i = 0; i < DN; i++) { dp[i * 3] = (Math.random() - 0.5) * 40; dp[i * 3 + 1] = (Math.random() - 0.5) * 22; dp[i * 3 + 2] = -Math.random() * 25 - 3; }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: '#ddd6fe', size: 0.05, transparent: true, opacity: 0.55, depthWrite: false }));
  scene.add(dust);

  world.rotation.x = 0.28;

  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener('pointermove', (e) => { mouse.tx = (e.clientX / innerWidth - 0.5) * 2; mouse.ty = (e.clientY / innerHeight - 0.5) * 2; }, { passive: true });
  let pulse = 0;
  document.addEventListener('pointerdown', (e) => { if (e.target.closest && e.target.closest('.hero')) pulse = 1; });

  function resize() {
    const r = cv.getBoundingClientRect();
    renderer.setSize(r.width, r.height, false);
    camera.aspect = r.width / Math.max(1, r.height);
    camera.updateProjectionMatrix();
    const o = document.getElementById('orbit');
    if (o && r.width >= 980) { const ob = o.getBoundingClientRect(); const cx = (ob.left + ob.width / 2) / r.width - 0.5; world.position.x = cx * 9.5; } else world.position.x = 0;
    world.scale.setScalar(r.width < 760 ? 0.78 : 1);
  }
  resize(); addEventListener('resize', resize);

  let visible = true;
  new IntersectionObserver((es) => { visible = es[0].isIntersecting; }, { threshold: 0 }).observe(cv);
  const clock = new THREE.Clock();
  let t = 0;
  function frame() {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, clock.getDelta());
    if (!visible || document.hidden || innerWidth < 980 || document.body.getAttribute('data-view') !== 'home') return;
    t += reduce ? dt * 0.15 : dt;
    mouse.x += (mouse.tx - mouse.x) * 0.04; mouse.y += (mouse.ty - mouse.y) * 0.04;
    pulse *= 0.94;
    gm.uniforms.uTime.value = t; gm.uniforms.uPulse.value = pulse;
    core.material.uniforms.uTime.value = t;
    const sy = Math.min(1, scrollY / innerHeight);
    world.rotation.y = mouse.x * 0.25 + sy * 0.6;
    world.rotation.x = 0.28 + mouse.y * 0.12 + sy * 0.35;
    camera.position.z = 8.2 - sy * 2.2;
    camera.position.y = 2.6 - sy * 1.2;
    camera.lookAt(0, 0, 0);
    ring1.rotation.z = t * 0.25; ring2.rotation.z = -t * 0.16; ring3.rotation.z = 0.5 + t * 0.09;
    glow.material.opacity = 0.75 + Math.sin(t * 2) * 0.12 + pulse * 0.4;
    dust.rotation.y = t * 0.01;
    renderer.render(scene, camera);
  }
  frame();
  document.documentElement.classList.add('gl-on');
}

/* ---------- Lenis + GSAP ---------- */
async function motion() {
  let gsap = null, ST = null, Lenis = null;
  try {
    const [g, s] = await Promise.all([import('https://cdn.jsdelivr.net/npm/gsap@3.12.5/+esm'), import('https://cdn.jsdelivr.net/npm/gsap@3.12.5/ScrollTrigger/+esm')]);
    gsap = g.gsap || g.default; ST = s.ScrollTrigger || s.default; gsap.registerPlugin(ST);
  } catch (e) { console.warn('[nyxen] gsap off', e); }
  if (!reduce && fine) {
    try { Lenis = (await import('https://cdn.jsdelivr.net/npm/lenis@1.1.13/+esm')).default; } catch (e) { console.warn('[nyxen] lenis off', e); }
  }
  if (Lenis) {
    const lenis = new Lenis({ lerp: 0.12, smoothWheel: true, wheelMultiplier: 1, syncTouch: false, prevent: (n) => !!(n.closest && n.closest('[data-lenis-prevent],.drawer,.mpanel,.dm,.acct')) });
    NYFX.lenis = lenis;
    if (document.body.classList.contains('loading')) lenis.stop();
    onReady(() => { if (document.body.style.overflow !== 'hidden') lenis.start(); });
    if (gsap) { lenis.on('scroll', ST.update); gsap.ticker.add((t) => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0); }
    else { const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); }; requestAnimationFrame(raf); }
  }
  // scroll progress
  const bar = document.getElementById('sprog');
  const prog = () => { const h = document.documentElement.scrollHeight - innerHeight; bar.style.transform = 'scaleX(' + (h > 0 ? scrollY / h : 0) + ')'; };
  let pq = 0; addEventListener('scroll', () => { if (!pq) pq = requestAnimationFrame(() => { pq = 0; prog(); }); }, { passive: true }); prog();

  if (!gsap) return;
  NYFX.gsap = gsap;
  document.documentElement.classList.add('fx');
  addEventListener('nyxen:view', () => { ST.refresh(); });

  // hero headline: split into words + letters, then rise in
  const h = document.getElementById('heroH');
  if (h && !reduce) {
    const walk = (node) => {
      [...node.childNodes].forEach((c) => {
        if (c.nodeType === 3) {
          const frag = document.createDocumentFragment();
          c.textContent.split(/(\s+)/).forEach((w) => {
            if (!w) return;
            if (/^\s+$/.test(w)) { frag.appendChild(document.createTextNode(' ')); return; }
            const ws = document.createElement('span'); ws.className = 'w';
            [...w].forEach((ch) => { const s = document.createElement('span'); s.className = 'ch'; s.textContent = ch; ws.appendChild(s); });
            frag.appendChild(ws);
          });
          c.replaceWith(frag);
        } else if (c.nodeType === 1) walk(c);
      });
    };
    walk(h);
    // gradient text needs the gradient on each letter
    h.querySelectorAll('.gt .ch').forEach((s) => { s.classList.add('gt'); });
    gsap.set(h.querySelectorAll('.ch'), { yPercent: 115, rotate: 6 });
    onReady(() => gsap.to(h.querySelectorAll('.ch'), { yPercent: 0, rotate: 0, duration: 1.1, ease: 'expo.out', stagger: 0.024, delay: 0.1, clearProps: 'transform' }));
  }

  // how it works line + hops
  const line = document.getElementById('hopLine');
  if (line) gsap.to(line, { scaleX: 1, ease: 'none', scrollTrigger: { trigger: '#hops', start: 'top 80%', end: 'top 30%', scrub: true } });
  gsap.utils.toArray('.hop .moon').forEach((m) => {
    gsap.from(m, { scale: 0.2, rotate: -90, duration: 1, ease: 'back.out(2)', scrollTrigger: { trigger: m, start: 'top 85%' } });
  });
}

/* ---------- text scramble on section labels ---------- */
function scrambles() {
  if (reduce) return;
  const CH = '!<>-_\\/[]{}—=+*^?#ΞΛΣ01';
  document.addEventListener('nyxen:in', (e) => {
    e.target.querySelectorAll('[data-scramble]').forEach((el) => {
      if (el.__done) return; el.__done = 1;
      const to = el.textContent; let f = 0; const N = 26;
      const tick = () => {
        f++;
        el.textContent = [...to].map((c, i) => (i < (f / N) * to.length || c === ' ' ? c : CH[(Math.random() * CH.length) | 0])).join('');
        if (f < N) requestAnimationFrame(tick); else el.textContent = to;
      };
      tick();
    });
  });
}

/* ---------- cursor, magnetic buttons, tilt + spotlight ---------- */
function pointerFx() {
  if (!fine || reduce) {
    // spotlight still works on touch-less hover devices; tilt off
    document.addEventListener('pointermove', spot, { passive: true });
    return;
  }
  const dot = document.createElement('div'), ring = document.createElement('div');
  dot.className = 'cur-dot'; ring.className = 'cur-ring';
  document.body.append(dot, ring);
  document.documentElement.classList.add('has-cur');
  let x = -100, y = -100, rx = -100, ry = -100;
  addEventListener('pointermove', (e) => { x = e.clientX; y = e.clientY; }, { passive: true });
  document.addEventListener('pointerover', (e) => { ring.classList.toggle('big', !!(e.target.closest && e.target.closest('a,button,.tk,[data-addr],label,input[type=range]'))); });
  document.addEventListener('pointerleave', () => { x = y = -100; });
  (function loop() {
    rx += (x - rx) * 0.18; ry += (y - ry) * 0.18;
    dot.style.transform = `translate3d(${x}px,${y}px,0)`;
    ring.style.transform = `translate3d(${rx}px,${ry}px,0)`;
    requestAnimationFrame(loop);
  })();

  // magnetic
  document.addEventListener('pointermove', (e) => {
    const m = e.target.closest && e.target.closest('.mag');
    document.querySelectorAll('.mag.magon').forEach((el) => { if (el !== m) { el.classList.remove('magon'); el.style.transform = ''; } });
    if (!m) return;
    const r = m.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    m.classList.add('magon');
    m.style.transform = `translate(${dx * 0.22}px,${dy * 0.3}px)`;
  }, { passive: true });

  // tilt
  let cur = null;
  document.addEventListener('pointermove', (e) => {
    spot(e);
    const t = e.target.closest && e.target.closest('.tk,.hop,.passport');
    if (cur && cur !== t) { cur.style.transform = ''; cur = null; }
    if (!t) return;
    cur = t;
    const r = t.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
    const k = t.classList.contains('passport') ? 4 : 8;
    t.style.transform = `perspective(900px) rotateX(${(-py * k).toFixed(2)}deg) rotateY(${(px * k).toFixed(2)}deg) translateY(-3px)`;
  }, { passive: true });
  document.addEventListener('pointerleave', () => { if (cur) cur.style.transform = ''; cur = null; });
}
function spot(e) {
  const t = e.target.closest && e.target.closest('.tilt');
  if (!t) return;
  const r = t.getBoundingClientRect();
  t.style.setProperty('--mx', (e.clientX - r.left) + 'px');
  t.style.setProperty('--my', (e.clientY - r.top) + 'px');
}

scrambles();
pointerFx();
motion().catch((e) => console.warn('[nyxen] motion', e));
const startGl = () => hero3d().catch((e) => console.warn('[nyxen] three.js off', e));
if ('requestIdleCallback' in window) requestIdleCallback(startGl, { timeout: 1200 }); else setTimeout(startGl, 300);
