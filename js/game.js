'use strict';
/* 殘響行動 · 試玩版 — 原創 3D 動作 Boss 戰
   核心：普攻產生訊號球 → 消球放技能（同色相鄰越多越強）→ 能量放終結技
         完美閃避觸發子彈時間、三人切換登場攻擊、Boss 破防與二階段 */

const V3 = THREE.Vector3, TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const dirOf = a => new V3(Math.sin(a), 0, Math.cos(a));
const angTo = (f, t) => Math.atan2(t.x - f.x, t.z - f.z);
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const $ = id => document.getElementById(id);
const ARENA_R = 24;

/* ================= 音效（合成，不需要檔案） ================= */
const SND = { muted: localStorage.getItem('echo-mute') === '1', ctx: null, noise: null };
function sfx(type) {
  if (SND.muted) return;
  try {
    if (!SND.ctx) {
      SND.ctx = new (window.AudioContext || window.webkitAudioContext)();
      const b = SND.ctx.createBuffer(1, SND.ctx.sampleRate * .5, SND.ctx.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      SND.noise = b;
    }
    const c = SND.ctx, t = c.currentTime;
    const tone = (wave, f1, f2, dur, vol) => {
      const o = c.createOscillator(), g = c.createGain();
      o.type = wave; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
      o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur);
    };
    const noise = (dur, vol, freq) => {
      const s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter();
      s.buffer = SND.noise; f.type = 'lowpass'; f.frequency.value = freq;
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
      s.connect(f); f.connect(g); g.connect(c.destination); s.start(t); s.stop(t + dur);
    };
    switch (type) {
      case 'swing': noise(.09, .12, 3000); break;
      case 'hit': tone('square', 260, 90, .08, .07); noise(.06, .12, 1800); break;
      case 'heavy': tone('sawtooth', 160, 40, .2, .12); noise(.18, .25, 900); break;
      case 'shoot': tone('square', 900, 300, .07, .05); break;
      case 'orb': tone('sine', 900, 1400, .08, .06); break;
      case 'skill': tone('triangle', 500, 1200, .15, .1); noise(.1, .08, 4000); break;
      case 'dodge': noise(.12, .1, 5000); break;
      case 'perfect': tone('sine', 1500, 300, .6, .15); tone('triangle', 400, 1600, .3, .08); break;
      case 'hurt': tone('sawtooth', 200, 60, .25, .12); break;
      case 'boom': tone('sine', 120, 30, .4, .25); noise(.35, .3, 600); break;
      case 'tele': tone('square', 700, 700, .06, .03); break;
      case 'break': tone('sawtooth', 300, 50, .6, .15); noise(.5, .25, 2000); break;
      case 'ult': tone('sawtooth', 200, 800, .5, .1); tone('sine', 100, 400, .6, .15); break;
      case 'switch': tone('triangle', 600, 1000, .12, .08); break;
      case 'win': [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => sfxTone(f), i * 140)); break;
      case 'lose': tone('triangle', 400, 100, 1.2, .12); break;
    }
  } catch (e) { }
}
function sfxTone(f) { if (SND.muted || !SND.ctx) return; const c = SND.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(.12, t); g.gain.exponentialRampToValueAtTime(.001, t + .35); o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + .35); }

/* ================= 場景 ================= */
const IS_TOUCH = /[?&]touch=1/.test(location.search) || matchMedia('(pointer:coarse)').matches;
let HQ = localStorage.getItem('echo-q') ? localStorage.getItem('echo-q') === 'hi' : true;
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, IS_TOUCH ? 1.5 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
$('game').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x1a1830, 40, 120);
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, .1, 400);
camera.position.set(0, 7, 18);

scene.add(new THREE.HemisphereLight(0xa8c8ff, 0x251830, .6));
const sun = new THREE.DirectionalLight(0xffe6d0, 1.0);
sun.position.set(12, 26, 10); sun.castShadow = true;
sun.shadow.mapSize.set(IS_TOUCH ? 1024 : 2048, IS_TOUCH ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 70 });
sun.shadow.bias = -.0005;
scene.add(sun);
const rim = new THREE.DirectionalLight(0x6ab0ff, .9); rim.position.set(-15, 10, -22); scene.add(rim);
const rim2 = new THREE.DirectionalLight(0xff7aa0, .35); rim2.position.set(18, 6, -10); scene.add(rim2);

function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t; }
const glowTex = canvasTex(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.35, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
const floorTex = canvasTex(256, 256, g => {
  g.fillStyle = '#1a2133'; g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#1e263a'; g.fillRect(4, 4, 120, 120); g.fillRect(132, 132, 120, 120);
  g.strokeStyle = 'rgba(120,200,255,.25)'; g.lineWidth = 2; g.strokeRect(1, 1, 254, 254);
  g.strokeStyle = 'rgba(120,200,255,.1)'; g.lineWidth = 1; g.beginPath(); g.moveTo(128, 0); g.lineTo(128, 256); g.moveTo(0, 128); g.lineTo(256, 128); g.stroke();
  g.strokeStyle = 'rgba(120,220,255,.35)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(20, 60); g.lineTo(60, 60); g.lineTo(80, 80); g.lineTo(110, 80); g.moveTo(150, 200); g.lineTo(190, 200); g.lineTo(200, 190); g.lineTo(240, 190); g.stroke();
  g.fillStyle = 'rgba(140,220,255,.5)'; [[20, 60], [110, 80], [150, 200], [240, 190]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 2.5, 0, TAU); g.fill(); });
});
floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(13, 13); floorTex.anisotropy = 4;

// 天空（漸層＋紅色日蝕）
const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `varying vec3 vP; void main(){ float h = vP.y; vec3 top = vec3(.02,.03,.08), mid = vec3(.07,.09,.2), hor = vec3(.3,.18,.32);
    vec3 c = mix(hor, mid, smoothstep(-.05,.28,h)); c = mix(c, top, smoothstep(.28,.85,h));
    float s = max(dot(vP, normalize(vec3(.15,.32,-1.))), 0.); c += vec3(1.,.35,.45) * (pow(s,30.)*.55 + pow(s,6.)*.12);
    gl_FragColor = vec4(c,1.); }`
}));
sky.renderOrder = -1; scene.add(sky);
const eclipse = new THREE.Group(); eclipse.position.set(42, 92, -270); eclipse.lookAt(0, 0, 0); scene.add(eclipse);
eclipse.add(new THREE.Mesh(new THREE.CircleGeometry(22, 48), new THREE.MeshBasicMaterial({ color: 0x07060c, fog: false })));
const corona = new THREE.Mesh(new THREE.RingGeometry(22, 23.6, 64), new THREE.MeshBasicMaterial({ color: 0xff5a70, fog: false, toneMapped: false })); corona.position.z = -.1; eclipse.add(corona);
const coronaGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff4060, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: .8 })); coronaGlow.scale.setScalar(110); coronaGlow.position.z = -.5; eclipse.add(coronaGlow);
// 遠方廢墟城市
const winTex = canvasTex(64, 128, g => {
  g.fillStyle = '#0b0e1a'; g.fillRect(0, 0, 64, 128);
  for (let y = 4; y < 128; y += 8) for (let x = 4; x < 64; x += 8) if (Math.random() < .22) { g.fillStyle = Math.random() < .7 ? 'rgba(110,200,255,.9)' : 'rgba(255,170,90,.9)'; g.fillRect(x, y, 3, 4); }
});
winTex.wrapS = winTex.wrapT = THREE.RepeatWrapping;
{
  const N = 70, city = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ map: winTex, fog: false, color: 0xb0b8d0 }), N), M = new THREE.Matrix4(), q = new THREE.Quaternion();
  for (let i = 0; i < N; i++) {
    const a = rand(0, TAU), r = rand(110, 190), w = rand(8, 18), h = rand(18, 80);
    q.setFromAxisAngle(new V3(0, 1, 0), rand(0, TAU));
    M.compose(new V3(Math.sin(a) * r, h / 2 - 15 - rand(0, 10), Math.cos(a) * r), q, new V3(w, h, w * rand(.6, 1.2)));
    city.setMatrixAt(i, M);
  }
  scene.add(city);
}

// 平台
const floor = new THREE.Mesh(new THREE.CircleGeometry(ARENA_R + 2, 72), new THREE.MeshStandardMaterial({ map: floorTex, roughness: .65, metalness: .2 }));
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
const edge = new THREE.Mesh(new THREE.RingGeometry(ARENA_R + 1.5, ARENA_R + 2, 128), new THREE.MeshBasicMaterial({ color: 0x3ab8ff, toneMapped: false }));
edge.rotation.x = -Math.PI / 2; edge.position.y = .02; scene.add(edge);
const under = new THREE.Mesh(new THREE.CylinderGeometry(ARENA_R + 2, ARENA_R - 4, 4, 72, 1, true), new THREE.MeshStandardMaterial({ color: 0x141b28, metalness: .6, roughness: .5, side: THREE.DoubleSide }));
under.position.y = -2; scene.add(under);
const innerRing = new THREE.Mesh(new THREE.RingGeometry(7.8, 8, 96), new THREE.MeshBasicMaterial({ color: 0x3ab8ff, transparent: true, opacity: .3, toneMapped: false }));
innerRing.rotation.x = -Math.PI / 2; innerRing.position.y = .015; scene.add(innerRing);
// 中央徽紋（慢慢旋轉）
const emblemTex = canvasTex(512, 512, g => {
  g.translate(256, 256); g.strokeStyle = 'rgba(120,210,255,.9)'; g.fillStyle = 'rgba(120,210,255,.9)';
  g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 240, 0, TAU); g.stroke(); g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, 214, 0, TAU); g.stroke();
  for (let i = 0; i < 48; i++) { g.save(); g.rotate(i / 48 * TAU); g.fillRect(-2, -236, 4, i % 4 ? 10 : 20); g.restore(); }
  g.font = 'bold 15px monospace'; for (let i = 0; i < 24; i++) { g.save(); g.rotate(i / 24 * TAU); g.fillText('ECHO-' + (i * 37 % 100).toString(16).toUpperCase(), -24, -192); g.restore(); }
  for (let k = 0; k < 3; k++) { g.save(); g.rotate(k * TAU / 3); g.beginPath(); g.moveTo(0, -150); g.lineTo(26, -60); g.lineTo(-26, -60); g.closePath(); g.stroke(); g.restore(); }
  g.beginPath(); g.arc(0, 0, 60, 0, TAU); g.stroke();
});
const emblem = new THREE.Mesh(new THREE.PlaneGeometry(15, 15), new THREE.MeshBasicMaterial({ map: emblemTex, transparent: true, opacity: .35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
emblem.rotation.x = -Math.PI / 2; emblem.position.y = .02; scene.add(emblem);
// 柱子與殘骸
const pillarMat = new THREE.MeshStandardMaterial({ color: 0x232c3d, metalness: .7, roughness: .4 });
const stripMat = new THREE.MeshBasicMaterial({ color: 0x3ab8ff, toneMapped: false });
for (let i = 0; i < 14; i++) {
  const a = i / 14 * TAU, r = ARENA_R + 7 + (i % 2) * 3, h = rand(10, 22);
  const p = new THREE.Mesh(new THREE.BoxGeometry(2.2, h, 2.2), pillarMat);
  p.position.set(Math.sin(a) * r, h / 2 - 3, Math.cos(a) * r); p.rotation.y = a; p.castShadow = true; scene.add(p);
  const s = new THREE.Mesh(new THREE.BoxGeometry(.2, h * .7, 2.25), stripMat);
  s.position.copy(p.position); s.rotation.y = a; scene.add(s);
}
for (let i = 0; i < 26; i++) {
  const a = rand(0, TAU), r = rand(ARENA_R + 4, ARENA_R + 20), sz = rand(.8, 3);
  const d = new THREE.Mesh(new THREE.BoxGeometry(sz, sz * rand(.4, 1.2), sz * rand(.6, 1.4)), pillarMat);
  d.position.set(Math.sin(a) * r, rand(-4, 2), Math.cos(a) * r); d.rotation.set(rand(0, 1), rand(0, 3), rand(0, 1)); scene.add(d);
}
// 漂浮粒子
const dustGeo = new THREE.BufferGeometry(), dustArr = new Float32Array(400 * 3);
for (let i = 0; i < 400; i++) { dustArr[i * 3] = rand(-45, 45); dustArr[i * 3 + 1] = rand(0, 25); dustArr[i * 3 + 2] = rand(-45, 45); }
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustArr, 3));
const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0x8fd0ff, size: .12, transparent: true, opacity: .6, depthWrite: false }));
scene.add(dust);

/* ================= 泛光後處理（高畫質） ================= */
let post = null;
function buildPost() {
  if (post) { post.rt.dispose(); post.a.dispose(); post.b.dispose(); post = null; }
  if (!HQ) return;
  const pr = renderer.getPixelRatio(), W = Math.floor(innerWidth * pr), H = Math.floor(innerHeight * pr);
  const opts = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat };
  const gl2 = renderer.capabilities.isWebGL2;
  const rt = gl2 ? new THREE.WebGLMultisampleRenderTarget(W, H, opts) : new THREE.WebGLRenderTarget(W, H, opts);
  if (gl2) rt.samples = 4;
  rt.texture.encoding = THREE.sRGBEncoding;
  const bw = Math.max(1, W >> 2), bh = Math.max(1, H >> 2);
  const a = new THREE.WebGLRenderTarget(bw, bh, opts), b = new THREE.WebGLRenderTarget(bw, bh, opts);
  const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
  const mk = (fs, u) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: fs, depthTest: false, depthWrite: false });
  const bright = mk('uniform sampler2D t; varying vec2 vUv; void main(){ vec3 c = texture2D(t, vUv).rgb; float l = dot(c, vec3(.3, .59, .11)); float m = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(.84, 1., max(l, m * .92)), 1.); }', { t: { value: null } });
  const blur = mk('uniform sampler2D t; uniform vec2 d; varying vec2 vUv; void main(){ vec3 c = texture2D(t, vUv).rgb * .227; c += (texture2D(t, vUv + d * 1.385).rgb + texture2D(t, vUv - d * 1.385).rgb) * .316; c += (texture2D(t, vUv + d * 3.231).rgb + texture2D(t, vUv - d * 3.231).rgb) * .07; gl_FragColor = vec4(c, 1.); }', { t: { value: null }, d: { value: new THREE.Vector2() } });
  const comp = mk('uniform sampler2D s, bl; uniform float k; varying vec2 vUv; void main(){ vec3 c = texture2D(s, vUv).rgb + texture2D(bl, vUv).rgb * k; vec2 q = vUv - .5; c *= 1. - dot(q, q) * .55; gl_FragColor = vec4(c, 1.); }', { s: { value: rt.texture }, bl: { value: a.texture }, k: { value: .95 } });
  const qs = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), comp); quad.frustumCulled = false; qs.add(quad);
  post = { rt, a, b, bw, bh, bright, blur, comp, qs, quad, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1) };
}
function render() {
  sky.position.copy(camera.position);
  if (!post) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
  renderer.setRenderTarget(post.rt); renderer.render(scene, camera);
  const pass = (mat, src, dst) => { post.quad.material = mat; mat.uniforms.t.value = src; renderer.setRenderTarget(dst); renderer.render(post.qs, post.cam); };
  pass(post.bright, post.rt.texture, post.a);
  for (const s of [1, 2.2]) {
    post.blur.uniforms.d.value.set(s / post.bw, 0); pass(post.blur, post.a.texture, post.b);
    post.blur.uniforms.d.value.set(0, s / post.bh); pass(post.blur, post.b.texture, post.a);
  }
  post.quad.material = post.comp; renderer.setRenderTarget(null); renderer.render(post.qs, post.cam);
}
buildPost();

/* ================= 特效 ================= */
const fx = [];
function addFx(obj, life, upd) { scene.add(obj); fx.push({ obj, life, max: life, upd }); }
function spark(pos, color, n = 10, spd = 9, size = .5, life = .35) {
  for (let i = 0; i < n; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    s.position.copy(pos); const sc = size * rand(.6, 1.3); s.scale.set(sc, sc, sc);
    const v = new V3(rand(-1, 1), rand(-.3, 1), rand(-1, 1)).normalize().multiplyScalar(spd * rand(.4, 1));
    addFx(s, life * rand(.7, 1.2), (f, dt) => { s.position.addScaledVector(v, dt); v.y -= 14 * dt; v.multiplyScalar(1 - 3 * dt); s.material.opacity = f; s.scale.setScalar(sc * (.4 + f * .6)); });
  }
}
function flash(pos, color, size, life = .18) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  s.position.copy(pos); s.scale.setScalar(size);
  addFx(s, life, f => { s.material.opacity = f; s.scale.setScalar(size * (1.4 - f * .4)); });
}
function shock(pos, r, color, life = .4) {
  const m = new THREE.Mesh(new THREE.RingGeometry(.85, 1, 64), new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.copy(pos); m.position.y = .15;
  addFx(m, life, f => { const s = .5 + (1 - f) * r; m.scale.set(s, s, s); m.material.opacity = f; });
}
function slashFx(pos, a, r, color, arc = 2.4, y = 1.1, life = .16) {
  const g = new THREE.RingGeometry(r * .55, r, 32, 1, -Math.PI / 2 - arc / 2, arc); g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.position.copy(pos); m.position.y = y; m.rotation.y = a; m.rotation.z = rand(-.25, .25);
  addFx(m, life, f => { m.material.opacity = f; m.scale.setScalar(1.15 - f * .15); });
}
function beamFx(from, a, len, w, color, life = .35, y = 1.5) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, w * .7, len), new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.position.copy(from).addScaledVector(dirOf(a), len / 2); m.position.y = y; m.rotation.y = a;
  addFx(m, life, f => { m.material.opacity = f; m.scale.x = m.scale.y = .3 + f; });
}
function pillarFx(pos, r, color, life = .5) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 40, 24, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  m.position.set(pos.x, 20, pos.z);
  addFx(m, life, f => { m.material.opacity = f; m.scale.x = m.scale.z = .3 + f * .9; });
}
function updateFx(dt) {
  for (let i = fx.length - 1; i >= 0; i--) {
    const e = fx[i]; e.life -= dt;
    if (e.life <= 0) { scene.remove(e.obj); e.obj.geometry && e.obj.geometry.dispose(); e.obj.material && e.obj.material.dispose(); fx.splice(i, 1); continue; }
    e.upd && e.upd(e.life / e.max, dt);
  }
}

/* ================= 傷害數字 ================= */
const dnums = [];
function dmgNum(pos, text, cls) {
  const el = document.createElement('div'); el.className = 'dn ' + (cls || ''); el.textContent = text;
  $('dmg').appendChild(el);
  dnums.push({ el, pos: pos.clone().add(new V3(rand(-.7, .7), 0, rand(-.7, .7))), t: 0 });
}
function updateDmgNums(dt) {
  const W = innerWidth, H = innerHeight, v = new V3();
  for (let i = dnums.length - 1; i >= 0; i--) {
    const d = dnums[i]; d.t += dt;
    if (d.t > .85) { d.el.remove(); dnums.splice(i, 1); continue; }
    v.copy(d.pos); v.y += d.t * 1.6; v.project(camera);
    if (v.z > 1) { d.el.style.opacity = 0; continue; }
    const sc = d.t < .08 ? 1.6 - d.t * 7 : 1;
    d.el.style.transform = `translate(${(v.x + 1) / 2 * W}px,${(1 - v.y) / 2 * H}px) translate(-50%,-50%) scale(${sc})`;
    d.el.style.opacity = d.t > .6 ? (.85 - d.t) / .25 : 1;
  }
}

/* ================= 角色 ================= */
const CHARS = [
  { id: 'rin', name: '凜', title: '緋刃·突擊型', color: 0xff4060, css: '#ff4060', body: 0x262b38, hair: 0x1a1a26, dark: 0x16171f, armor: 0x8a1a2c, brow: '#1a1a26', weapon: 'sword', maxHp: 1400, speed: 7.8,
    skills: ['瞬影突刺', '迴旋斬', '破空斬'], ult: '千刃·緋櫻' },
  { id: 'vera', name: '薇拉', title: '霜刃·劍氣型', color: 0x35e0cc, css: '#35d8c6', weapon: 'katana', maxHp: 1100, speed: 7.6,
    skills: ['散華劍氣', '冰鎖斬', '貫空一閃'], ult: '居合·極光' },
  { id: 'gou', name: '鋼', title: '金壁·重裝型', color: 0xffc23d, css: '#ffc23d', body: 0x3d3428, hair: 0x6a3a1c, dark: 0x22201e, armor: 0x6b5a40, brow: '#3a2010', scale: 1.1, weapon: 'hammer', maxHp: 2000, speed: 6.6,
    skills: ['震地', '堅壁', '重錘落'], ult: '不落堡壘' },
];
/* ---- 卡通渲染材質、描邊、臉部貼圖 ---- */
const toonGrad = (() => { const d = new Uint8Array([70, 70, 70, 255, 150, 150, 150, 255, 215, 215, 215, 255]); const t = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; })();
const toon = (color, o = {}) => new THREE.MeshToonMaterial(Object.assign({ color, gradientMap: toonGrad }, o));
const glowMat = c => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
const OUTLINE = new THREE.MeshBasicMaterial({ color: 0x0b0c14, side: THREE.BackSide });
function addOutlines(root, th) {
  const list = []; root.traverse(o => { if (o.isMesh && !o.userData.noOutline && o.material !== OUTLINE && !o.material.transparent && !o.material.isMeshBasicMaterial) list.push(o); });
  const s = new V3(), c = new V3();
  for (const m of list) {
    const gb = m.geometry; if (!gb.boundingBox) gb.computeBoundingBox(); gb.boundingBox.getSize(s); gb.boundingBox.getCenter(c);
    if (Math.min(s.x, s.y, s.z) < .005) continue;
    const o = new THREE.Mesh(gb, OUTLINE); o.userData.outline = true;
    o.scale.set(1 + 2 * th / s.x, 1 + 2 * th / s.y, 1 + 2 * th / s.z);
    o.position.set(-c.x * (o.scale.x - 1), -c.y * (o.scale.y - 1), -c.z * (o.scale.z - 1));
    m.add(o);
  }
}
function faceTex(iris, brow, stern) {
  const t = canvasTex(512, 256, g => {
    g.fillStyle = '#ffe3d4'; g.fillRect(0, 0, 512, 256);
    const cy = 138, ry = stern ? 11 : 15;
    g.fillStyle = 'rgba(255,110,130,.25)';
    for (const s of [-1, 1]) { g.beginPath(); g.ellipse(128 + s * 37, cy + 25, 11, 5, 0, 0, TAU); g.fill(); }
    for (const s of [-1, 1]) {
      const cx = 128 + s * 25, inner = cx - s * 12, outer = cx + s * 13;
      g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(cx, cy, 12, ry, 0, 0, TAU); g.fill();
      const gr = g.createLinearGradient(0, cy - ry, 0, cy + ry); gr.addColorStop(0, '#160c1a'); gr.addColorStop(.5, iris); gr.addColorStop(1, '#ffffff');
      g.fillStyle = gr; g.beginPath(); g.ellipse(cx, cy + 1.5, 9, ry - 1, 0, 0, TAU); g.fill();
      g.fillStyle = '#120a14'; g.beginPath(); g.ellipse(cx, cy + 1, 4, ry * .45, 0, 0, TAU); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(cx - 3.5, cy - ry * .42, 3.6, 0, TAU); g.fill();
      g.beginPath(); g.arc(cx + 3, cy + ry * .42, 1.7, 0, TAU); g.fill();
      // 上睫毛
      g.strokeStyle = '#1b1219'; g.lineWidth = 4.5; g.lineCap = 'round';
      g.beginPath(); g.moveTo(inner, cy - ry * .45); g.quadraticCurveTo(cx, cy - ry - 4, outer, cy - ry * .55); g.lineTo(outer + s * 4, cy - ry * .8); g.stroke();
      g.lineWidth = 1.5; g.globalAlpha = .55; g.beginPath(); g.moveTo(cx - 6, cy + ry + 1.5); g.lineTo(cx + 6, cy + ry + 1.5); g.stroke(); g.globalAlpha = 1;
      // 眉毛
      g.strokeStyle = brow; g.lineWidth = stern ? 4 : 2.6;
      g.beginPath(); g.moveTo(inner, cy - ry - (stern ? 7 : 11)); g.quadraticCurveTo(cx, cy - ry - 15, outer + s * 2, cy - ry - (stern ? 13 : 10)); g.stroke();
    }
    g.fillStyle = '#e9b3a2'; g.beginPath(); g.arc(128, cy + 21, 1.6, 0, TAU); g.fill();
    g.strokeStyle = '#a04c58'; g.lineWidth = 2; g.beginPath();
    if (stern) { g.moveTo(122, cy + 34); g.lineTo(134, cy + 34); } else { g.moveTo(122, cy + 33); g.quadraticCurveTo(128, cy + 37, 134, cy + 33); }
    g.stroke();
  });
  t.anisotropy = 4; return t;
}

function rbox(w, h, d, r) {
  r = Math.min(r, w / 2 - .001, h / 2 - .001, d / 2 - .001);
  const g = new THREE.BoxGeometry(w, h, d, 4, 4, 4), p = g.attributes.position, v = new V3(), c = new V3(), ix = w / 2 - r, iy = h / 2 - r, iz = d / 2 - r;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); c.set(clamp(v.x, -ix, ix), clamp(v.y, -iy, iy), clamp(v.z, -iz, iz));
    v.sub(c); if (v.lengthSq() > 0) v.setLength(r); v.add(c); p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); return g;
}
/* ---- 角色模型 ---- */
function makeChar(def) {
  if (def.id === 'vera') return makeVera(def); // 模型在 js/vera.js
  const g = new THREE.Group(), id = def.id, S = def.scale || 1;
  const suit = toon(def.body), skin = toon(0xffe3d4), hair = toon(def.hair, { side: THREE.DoubleSide }), dark = toon(def.dark || 0x1d2029);
  const armor = toon(def.armor || 0x3a3f4d), acc = toon(def.color, { emissive: def.color, emissiveIntensity: .35 });
  const glow = glowMat(def.color), white = toon(0xdde3ee);
  const face = toon(0xffffff, { map: faceTex(def.css, def.brow || '#2a1a1a', id === 'gou') });
  const box = (w, h, d) => Math.min(w, h, d) < .04 ? new THREE.BoxGeometry(w, h, d) : rbox(w, h, d, Math.min(w, h, d) * .32), cyl = (a, b, h, s = 12) => new THREE.CylinderGeometry(a, b, h, s), sph = (r, a = 16, b = 12) => new THREE.SphereGeometry(r, a, b), cone = (r, h, s = 6) => new THREE.ConeGeometry(r, h, s);
  const add = (geo, mat, x, y, z, parent, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; parent.add(m); return m; };
  const pivot = (parent, x, y, z) => { const p = new THREE.Group(); p.position.set(x, y, z); parent.add(p); return p; };
  const tails = [];
  const root = pivot(g, 0, 0, 0); root.scale.setScalar(S);

  // ---- 腿 ----
  const hip = pivot(root, 0, .9, 0);
  const legL = pivot(hip, -.12, 0, 0), legR = pivot(hip, .12, 0, 0);
  for (const L of [legL, legR]) {
    add(cyl(.095, .08, .46), suit, 0, -.23, 0, L);
    add(sph(.08), armor, 0, -.46, .01, L);
    add(cyl(.08, .065, .38), dark, 0, -.66, 0, L);
    add(box(.13, .22, .15), armor, 0, -.62, .025, L);
    add(box(.012, .2, .012), glow, 0, -.64, .11, L).userData.noOutline = true;
    add(box(.14, .09, .27), dark, 0, -.86, .045, L);
    add(box(.15, .03, .1), acc, 0, -.83, .14, L);
  }
  // ---- 軀幹 ----
  const torso = pivot(root, 0, .9, 0);
  add(cyl(.15, .17, .2), dark, 0, .07, 0, torso);
  add(box(.34, .06, .25), acc, 0, 0, 0, torso);
  add(box(.06, .05, .03), glow, 0, 0, .13, torso).userData.noOutline = true;
  add(cyl(.22, .155, .4, 14), suit, 0, .36, 0, torso);
  add(box(.28, .15, .06), armor, 0, .42, .17, torso, -.15);
  add(box(.1, .025, .02), glow, 0, .44, .205, torso).userData.noOutline = true;
  add(box(.025, .34, .02), glow, 0, .34, -.2, torso).userData.noOutline = true; // 背部光條
  add(cyl(.06, .07, .1), skin, 0, .6, 0, torso);
  add(cyl(.11, .13, .06, 14), dark, 0, .56, 0, torso); // 衣領
  // ---- 頭 ----
  const head = pivot(torso, 0, .8, 0);
  const hd = add(sph(.19, 28, 20), face, 0, 0, 0, head, 0, 0, 0); hd.scale.set(1, 1.06, .98);
  add(new THREE.SphereGeometry(.205, 22, 14, 0, TAU, 0, 1.25), hair, 0, .03, -.005, head);
  add(new THREE.SphereGeometry(.2, 20, 14, Math.PI / 2 + .78, TAU - 1.56, 0, 2.3), hair, 0, -.005, -.01, head);
  for (let i = 0; i < 5; i++) { const x = (i - 2) * .055; add(cone(.05, .17, 5), hair, x, .1, .15, head, Math.PI - .3, 0, x * 1.6); }
  for (const s of [-1, 1]) add(cone(.045, .26, 5), hair, s * .165, -.06, .07, head, Math.PI, 0, -s * .12);
  // ---- 手臂 ----
  const sh = id === 'gou' ? .31 : .27;
  const armL = pivot(torso, -sh, .52, 0), armR = pivot(torso, sh, .52, 0);
  for (const [A, s] of [[armL, -1], [armR, 1]]) {
    add(sph(id === 'gou' ? .14 : .1), armor, 0, .02, 0, A);
    add(cyl(.06, .055, .28), suit, 0, -.15, 0, A);
    add(cyl(.055, .05, .26), dark, 0, -.42, 0, A);
    add(box(.11, .12, .12), armor, 0, -.44, 0, A);
    add(box(.13, .015, .015), glow, 0, -.44, .07, A).userData.noOutline = true;
    add(sph(.055), dark, 0, -.58, 0, A);
  }
  // ---- 角色專屬 ----
  if (id === 'rin') {
    // 高馬尾＋紅髮帶
    const pt = pivot(head, 0, .12, -.17); pt.userData.base = .35; tails.push(pt);
    add(box(.12, .05, .05), acc, 0, 0, .01, pt);
    [.075, .07, .062, .052, .04].forEach((r, i) => add(sph(r, 10, 8), hair, 0, -.07 - i * .085, -.02 - i * .012, pt).scale.set(1, 1.4, 1));
    // 圍巾
    add(new THREE.TorusGeometry(.12, .045, 8, 18), acc, 0, .58, 0, torso, Math.PI / 2);
    for (const s of [-1, 1]) { const sc = pivot(torso, s * .06, .56, -.12); sc.userData.base = .5; tails.push(sc); add(box(.08, .42, .02), acc, 0, -.2, 0, sc, 0, 0, s * .08); }
    // 短裙
    const sk = add(new THREE.CylinderGeometry(.19, .27, .2, 14, 1, true), toon(0x1d2029, { side: THREE.DoubleSide }), 0, -.08, 0, torso); sk.userData.noOutline = true;
    add(new THREE.TorusGeometry(.27, .012, 6, 28), glow, 0, -.18, 0, torso, Math.PI / 2).userData.noOutline = true;
  } else {
    // 刺蝟頭＋頭帶
    for (let i = 0; i < 7; i++) { const a = (i / 6 - .5) * 2.2; add(cone(.06, .2, 5), hair, Math.sin(a) * .13, .17, -.05 + Math.cos(a) * .03, head, -.6, 0, -a * .7); }
    add(new THREE.TorusGeometry(.197, .02, 6, 24), acc, 0, .09, 0, head, Math.PI / 2 - .1);
    // 肩甲、胸甲、背包推進器
    for (const s of [-1, 1]) { add(box(.26, .14, .3), armor, s * .33, .62, 0, torso, 0, 0, s * -.3); add(box(.24, .02, .02), glow, s * .33, .62, .155, torso, 0, 0, s * -.3).userData.noOutline = true; }
    add(box(.4, .28, .1), armor, 0, .4, .16, torso, -.12);
    add(box(.36, .36, .18), armor, 0, .38, -.24, torso);
    for (const s of [-1, 1]) { add(cyl(.06, .07, .22, 10), dark, s * .11, .3, -.35, torso); add(cyl(.045, .045, .02, 10), glow, s * .11, .18, -.35, torso).userData.noOutline = true; }
    for (const s of [-1, 1]) add(box(.16, .2, .05), armor, s * .13, -.1, .15, torso, -.15);
  }
  // ---- 武器 ----
  const wpn = pivot(armR, 0, -.6, .03); wpn.rotation.x = Math.PI / 2;
  const tip = new THREE.Object3D(), base = new THREE.Object3D(); wpn.add(tip, base);
  if (def.weapon === 'sword') {
    add(cyl(.025, .025, .22, 8), dark, 0, 0, -.02, wpn, Math.PI / 2);
    add(box(.2, .04, .05), acc, 0, 0, .1, wpn);
    add(box(.025, .09, 1.2), toon(0xe8edf5), 0, 0, .72, wpn);
    add(box(.012, .03, 1.15), glow, 0, -.05, .72, wpn).userData.noOutline = true;
    add(cone(.045, .14, 4), toon(0xe8edf5), 0, 0, 1.38, wpn, Math.PI / 2, 0, 0).scale.set(.55, 1, 1);
    tip.position.set(0, 0, 1.4); base.position.set(0, 0, .25);
  } else {
    add(cyl(.03, .03, 1.3, 8), dark, 0, 0, .45, wpn, Math.PI / 2);
    add(box(.34, .3, .42), armor, 0, 0, 1.05, wpn);
    add(box(.36, .06, .44), acc, 0, 0, 1.05, wpn);
    for (const s of [-1, 1]) add(cyl(.12, .14, .08, 12), glow, s * .2, 0, 1.05, wpn, 0, 0, Math.PI / 2).userData.noOutline = true;
    tip.position.set(0, 0, 1.25); base.position.set(0, 0, .85);
  }
  addOutlines(g, .016);
  // 腳下光圈
  const ring = new THREE.Mesh(new THREE.RingGeometry(.55, .62, 40), new THREE.MeshBasicMaterial({ color: def.color, transparent: true, opacity: .7, toneMapped: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = .03; g.add(ring);
  g.visible = false; scene.add(g);
  return { g, hip, legL, legR, torso, armL, armR, head, tails, tip, base, trail: makeTrail(def.color) };
}

/* ---- 武器拖尾與殘影 ---- */
const TRAIL_N = 14;
function makeTrail(color) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL_N * 6), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(TRAIL_N * 6), 3));
  const idx = []; for (let i = 0; i < TRAIL_N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh);
  return { mesh, pts: [], color: new THREE.Color(color) };
}
function updateTrail(m, active) {
  const tr = m.trail;
  if (active) { const a = new V3(), b = new V3(); m.tip.getWorldPosition(a); m.base.getWorldPosition(b); tr.pts.unshift([a, b]); if (tr.pts.length > TRAIL_N) tr.pts.length = TRAIL_N; }
  else if (tr.pts.length) tr.pts.length = Math.max(0, tr.pts.length - 2);
  const n = tr.pts.length; tr.mesh.visible = n > 1; if (n < 2) return;
  const P_ = tr.mesh.geometry.attributes.position.array, C = tr.mesh.geometry.attributes.color.array;
  for (let i = 0; i < TRAIL_N; i++) {
    const p = tr.pts[Math.min(i, n - 1)], f = i < n ? Math.pow(1 - i / n, 1.5) : 0;
    P_.set([p[0].x, p[0].y, p[0].z, p[1].x, p[1].y, p[1].z], i * 6);
    C.set([tr.color.r * f + f * .3, tr.color.g * f + f * .3, tr.color.b * f + f * .3, tr.color.r * f * .3, tr.color.g * f * .3, tr.color.b * f * .3], i * 6);
  }
  tr.mesh.geometry.attributes.position.needsUpdate = true; tr.mesh.geometry.attributes.color.needsUpdate = true;
}
function ghost(m, color) {
  const c = m.g.clone(true), mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .45, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  c.traverse(o => { if (o.isMesh) { o.material = mat; o.castShadow = false; if (o.userData.outline) o.visible = false; } });
  c.visible = true; c.material = mat;
  addFx(c, .32, f => { mat.opacity = f * .45; });
}

/* ================= Boss 模型 ================= */
function makeBoss() {
  const g = new THREE.Group();
  const armor = new THREE.MeshStandardMaterial({ color: 0x394150, metalness: .8, roughness: .35 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x6e788c, metalness: .7, roughness: .4 });
  const glow = new THREE.MeshStandardMaterial({ color: 0x40e0ff, emissive: 0x40e0ff, emissiveIntensity: 2 });
  const add = (geo, mat, x, y, z, parent) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m; };
  const body = new THREE.Group(); g.add(body);
  const legL = new THREE.Group(), legR = new THREE.Group(); legL.position.set(-1, 2.3, 0); legR.position.set(1, 2.3, 0); body.add(legL, legR);
  for (const l of [legL, legR]) { add(new THREE.BoxGeometry(.9, 1.3, 1), armor, 0, -.6, 0, l); add(new THREE.BoxGeometry(.75, 1.1, .85), trim, 0, -1.6, .1, l); add(new THREE.BoxGeometry(1.1, .35, 1.6), armor, 0, -2.1, .25, l); }
  const torso = new THREE.Group(); torso.position.y = 2.4; body.add(torso);
  add(new THREE.BoxGeometry(2.2, .7, 1.3), trim, 0, 0, 0, torso);
  add(new THREE.BoxGeometry(3.2, 2.1, 1.9), armor, 0, 1.4, 0, torso);
  add(new THREE.BoxGeometry(2.4, .8, .3), trim, 0, 2.1, .95, torso);
  const core = add(new THREE.SphereGeometry(.48, 20, 16), glow, 0, 1.3, .95, torso);
  add(new THREE.TorusGeometry(.62, .1, 8, 24), trim, 0, 1.3, .98, torso);
  const head = new THREE.Group(); head.position.set(0, 2.75, .25); torso.add(head);
  add(new THREE.BoxGeometry(1.05, .8, 1.05), armor, 0, 0, 0, head);
  add(new THREE.BoxGeometry(.85, .14, .1), glow, 0, .05, .53, head);
  const hornL = add(new THREE.BoxGeometry(.14, .9, .14), trim, -.45, .65, -.1, head); hornL.rotation.z = .4;
  const hornR = add(new THREE.BoxGeometry(.14, .9, .14), trim, .45, .65, -.1, head); hornR.rotation.z = -.4;
  // 背部飛彈艙
  for (const x of [-.8, .8]) { add(new THREE.BoxGeometry(.7, 1.2, .7), trim, x, 2.2, -1.1, torso); add(new THREE.BoxGeometry(.5, .12, .5), glow, x, 2.85, -1.1, torso); }
  const armL = new THREE.Group(), armR = new THREE.Group(); armL.position.set(-2.05, 2.1, 0); armR.position.set(2.05, 2.1, 0); torso.add(armL, armR);
  for (const a of [armL, armR]) { add(new THREE.SphereGeometry(.75, 14, 10), trim, 0, 0, 0, a); add(new THREE.BoxGeometry(.7, 1.6, .75), armor, 0, -1, 0, a); }
  // 左手：巨刃
  add(new THREE.BoxGeometry(.5, .5, .8), trim, 0, -2, 0, armL);
  const blade = add(new THREE.BoxGeometry(.18, 3.4, .9), armor, 0, -3.7, .1, armL);
  add(new THREE.BoxGeometry(.2, 3.3, .1), glow, 0, -3.7, .56, armL);
  // 右手：炮管
  add(new THREE.CylinderGeometry(.42, .5, 1.6, 12), trim, 0, -2.4, 0, armR);
  const muzzle = add(new THREE.CylinderGeometry(.3, .3, .2, 12), glow, 0, -3.25, 0, armR);
  const light = new THREE.PointLight(0x40e0ff, 2.2, 14); light.position.set(0, 1.3, 1.6); torso.add(light);
  const halo = new THREE.Group(); halo.position.set(0, 2.2, -1.25); torso.add(halo);
  halo.add(new THREE.Mesh(new THREE.TorusGeometry(1.7, .07, 8, 64), glow));
  for (let i = 0; i < 6; i++) { const f = new THREE.Mesh(new THREE.BoxGeometry(.12, .7, .12), glow); const a = i / 6 * TAU; f.position.set(Math.sin(a) * 1.95, Math.cos(a) * 1.95, 0); f.rotation.z = -a; halo.add(f); }
  addOutlines(g, .045);
  g.traverse(o => { if (o.isMesh) o.receiveShadow = true; });
  scene.add(g);
  return { g, body, torso, head, legL, legR, armL, armR, core, glow, light, muzzle, blade, halo,
    pose: { twist: 0, aLx: 0, aLz: 0, aRx: 0, aRz: 0, pitch: 0, y: 0 } };
}

/* ================= 狀態 ================= */
let MODE = 'title', DIFF = 'normal';
const ORB_MAX = 8, ORB_CLS = ['r', 'b', 'y'], ORB_HEX = [0xff3050, 0x2fa8ff, 0xffbf1f];
let G, P, B, CH, orbs, tells, projs, models, bossM;
models = CHARS.map(makeChar);
bossM = makeBoss();

function reset() {
  for (const t of (tells || [])) removeTell(t);
  for (const p of (projs || [])) scene.remove(p.obj);
  for (const e of fx) scene.remove(e.obj); fx.length = 0;
  dnums.forEach(d => d.el.remove()); dnums.length = 0;
  tells = []; projs = []; orbs = [0, 1, 2];
  const hard = DIFF === 'hard';
  G = { t: 0, hitstop: 0, shake: 0, matrix: 0, toastT: 0, hintT: 0, hard, dmgMul: hard ? 1.6 : 1, teleMul: hard ? .85 : 1,
    stats: { dmg: 0, taken: 0, perfect: 0, breaks: 0, switches: 0 }, endT: 0, ended: false, hintStep: 0, perfectCD: 0 };
  CH = CHARS.map(d => ({ def: d, hp: d.maxHp, energy: 0, alive: true }));
  P = { pos: new V3(0, 0, 9), face: Math.PI, ci: 0, act: null, combo: 0, comboT: 0, iframe: 0, dodgeT: 9, dodges: 3, dodgeRe: 0,
    hurtT: 0, kb: new V3(), buf: null, bufT: 0, switchCD: 0, shield: 0, downT: 0, runT: 0 };
  models.forEach((m, i) => { m.g.visible = i === 0; m.g.rotation.set(0, 0, 0); m.g.position.copy(P.pos); });
  const hp = hard ? 72000 : 60000;
  B = { pos: new V3(0, 0, -6), face: 0, hp, maxHp: hp, brk: 250, brkMax: 250, phase: 1, state: 'intro', stateT: 0, idleT: 1.2, move: null,
    tl: [], moveT: 0, moveEnd: 0, leap: null, slowT: 0, flash: 0, last: '', walkT: 0, brokenT: 0 };
  bossM.g.position.set(0, 25, -6); bossM.body.rotation.set(0, 0, 0); bossM.g.rotation.set(0, 0, 0);
  setCoreColor(0x40e0ff);
  camera.position.set(0, 8, 20);
  camLook.set(0, 2, 0);
  $('bossphase').textContent = '第一階段';
  buildHud(); renderOrbs();
}
function setCoreColor(c) { bossM.glow.color.setHex(c); bossM.glow.emissive.setHex(c); bossM.light.color.setHex(c); }
const cur = () => CH[P.ci];

/* ================= HUD ================= */
function buildHud() {
  $('team').innerHTML = CH.map((c, i) => `<div class="mem" id="mem${i}" style="--c:${c.def.css}"><div class="nm"><span>${c.def.name}</span><small>${c.def.title}</small></div>
    <div class="bar"><i class="sh" id="msh${i}" style="width:0"></i><i id="mhp${i}" style="width:100%"></i></div></div>`).join('');
  CH.forEach((c, i) => $('mem' + i).addEventListener('pointerdown', e => { e.preventDefault(); if (MODE === 'play') trySwitchTo(i); }));
  $('orbs').innerHTML = Array.from({ length: ORB_MAX }, (_, i) => `<div class="slot" data-i="${i}"></div>`).join('');
  $('orbs').querySelectorAll('.slot').forEach(s => s.addEventListener('pointerdown', e => { e.stopPropagation(); if (MODE === 'play') useOrbAt(+s.dataset.i); }));
  refreshSkills();
}
function refreshSkills() {
  const d = cur().def, cols = ['#ff3050', '#2fa8ff', '#ffbf1f'];
  $('skills').innerHTML = d.skills.map((s, i) => `<div class="sk" style="--c:${cols[i]}"><kbd>${i + 1}</kbd>${s}</div>`).join('') +
    `<div class="sk ult" id="ultBox"><kbd>R</kbd>${d.ult}<div class="fill" id="ultFill"></div></div>`;
}
function renderOrbs() {
  const slots = $('orbs').children;
  // 標出可組成 3 連的群
  const grp = new Array(orbs.length).fill(false);
  for (let i = 0; i + 2 < orbs.length; i++) if (orbs[i] === orbs[i + 1] && orbs[i] === orbs[i + 2]) grp[i] = grp[i + 1] = grp[i + 2] = true;
  const q = P && P.orbBuf;
  for (let i = 0; i < ORB_MAX; i++) slots[i].className = 'slot' + (i < orbs.length ? ' ' + ORB_CLS[orbs[i]] + (grp[i] ? ' grp' : '') + (q && i === q.i ? ' q' : '') : '');
}
function updateHud() {
  const m = Math.floor(G.t / 60), s = (G.t % 60).toFixed(1).padStart(4, '0');
  $('timer').firstChild.nodeValue = `${m}:${s}`;
  const hpPct = Math.max(0, B.hp / B.maxHp * 100) + '%';
  $('bosshp').style.width = hpPct; $('bosshpLag').style.width = hpPct;
  const bb = $('bossbrk');
  bb.firstChild.style.width = (B.state === 'broken' ? B.brokenT / 5 * 100 : B.brk / B.brkMax * 100) + '%';
  bb.classList.toggle('broken', B.state === 'broken');
  CH.forEach((c, i) => {
    const el = $('mem' + i); el.classList.toggle('on', i === P.ci); el.classList.toggle('dead', !c.alive);
    $('mhp' + i).style.width = c.hp / c.def.maxHp * 100 + '%';
    $('msh' + i).style.width = i === P.ci ? Math.min(100, P.shield / c.def.maxHp * 100) + '%' : '0';
  });
  const e = cur().energy;
  const uf = $('ultFill'); if (uf) uf.style.width = e + '%';
  const ub = $('ultBox'); if (ub) ub.classList.toggle('ready', e >= 100);
  if (IS_TOUCH) { const tu = $('tbUlt'); tu.style.setProperty('--e', e + '%'); tu.classList.toggle('ready', e >= 100); }
  const dp = $('dodges').children; for (let i = 0; i < 3; i++) dp[i].className = i < P.dodges ? 'on' : '';
  $('swcd').textContent = P.switchCD > 0 ? `換人 ${P.switchCD.toFixed(1)}s` : (IS_TOUCH ? '換人就緒' : '換人 Q/E 就緒');
}
let toastTimer = 0;
function toast(text, color = '#fff', sub = '', dur = 1.4) {
  const t = $('toast'); t.innerHTML = text + (sub ? `<small>${sub}</small>` : ''); t.style.color = color; t.classList.add('on'); toastTimer = dur;
}
function cutin(text, css) { const c = $('cutin'); c.textContent = text; c.style.setProperty('--c', css + 'cc'); c.classList.remove('go'); void c.offsetWidth; c.classList.add('go'); }
function hint(text) { $('hint').textContent = text; $('hint').style.opacity = text ? 1 : 0; }

/* ================= Boss 預警（地面紅區） ================= */
const tellMatA = () => new THREE.MeshBasicMaterial({ color: 0xc00820, transparent: true, opacity: .22, toneMapped: false, depthWrite: false, side: THREE.DoubleSide });
const tellMatB = () => new THREE.MeshBasicMaterial({ color: 0xe0102a, transparent: true, opacity: .42, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
function addTell(o) {
  o.t = 0; o.tele *= G.teleMul; o.struck = false; o.post = 0;
  let gA, gB;
  if (o.shape === 'circle') { gA = new THREE.CircleGeometry(o.r, 48); gB = new THREE.CircleGeometry(o.r, 48); }
  else if (o.shape === 'sector') { gA = new THREE.CircleGeometry(o.r, 40, -Math.PI / 2 - o.ang / 2, o.ang); gB = gA.clone(); }
  else { gA = new THREE.PlaneGeometry(o.w, o.len); gA.translate(0, -o.len / 2, 0); gB = gA.clone(); }
  gA.rotateX(-Math.PI / 2); gB.rotateX(-Math.PI / 2);
  const grp = new THREE.Group(), a = new THREE.Mesh(gA, tellMatA()), b = new THREE.Mesh(gB, tellMatB());
  grp.add(a, b); grp.position.set(o.pos.x, .04 + tells.length * .002, o.pos.z); grp.rotation.y = o.a || 0;
  if (o.shape === 'circle') { const r = new THREE.Mesh(new THREE.RingGeometry(o.r - .12, o.r, 64), new THREE.MeshBasicMaterial({ color: 0xff5566, transparent: true, depthWrite: false })); r.rotation.x = -Math.PI / 2; grp.add(r); o.edge = r; }
  o.grp = grp; o.fill = b; b.scale.set(.001, 1, .001);
  if (o.missile) { o.mis = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff7a30, blending: THREE.AdditiveBlending, depthWrite: false })); o.mis.scale.setScalar(1.6); scene.add(o.mis); }
  scene.add(grp); tells.push(o); sfx('tele');
  return o;
}
function removeTell(o) { scene.remove(o.grp); o.grp.traverse(x => { if (x.isMesh) { x.geometry.dispose(); x.material.dispose(); } }); if (o.mis) scene.remove(o.mis); }
function inTell(o, p, margin) {
  const dx = p.x - o.pos.x, dz = p.z - o.pos.z, d = Math.hypot(dx, dz);
  if (o.shape === 'circle') return d <= o.r + margin;
  if (o.shape === 'sector') return d <= o.r + margin && (d < 1.5 + margin || Math.abs(angDiff(o.a, Math.atan2(dx, dz))) <= o.ang / 2 + margin / Math.max(d, 1));
  const fx_ = Math.sin(o.a), fz = Math.cos(o.a), along = dx * fx_ + dz * fz, side = -dx * fz + dz * fx_;
  return along >= -margin && along <= o.len + margin && Math.abs(side) <= o.w / 2 + margin;
}
function updateTells(dt) {
  for (let i = tells.length - 1; i >= 0; i--) {
    const o = tells[i]; o.t += dt;
    if (!o.struck) {
      const p = clamp(o.t / o.tele, 0, 1);
      if (o.shape === 'rect') o.fill.scale.set(1, 1, p); else o.fill.scale.set(p, 1, p);
      o.fill.material.opacity = .3 + p * .35 + (p > .8 ? Math.sin(o.t * 50) * .15 : 0);
      if (o.mis) { o.mis.position.set(o.pos.x, lerp(28, .5, p * p), o.pos.z); }
      if (p >= 1) strike(o);
    } else {
      o.post -= dt;
      o.grp.children.forEach(c => c.material.opacity = Math.max(0, o.post / .2));
      if (o.post <= 0) { removeTell(o); tells.splice(i, 1); }
    }
  }
}
function strike(o) {
  o.struck = true; o.post = .2;
  o.fill.material.color.setHex(0xffffff);
  if (o.onStrike) o.onStrike(o);
  if (o.mis) { scene.remove(o.mis); o.mis = null; }
  if (MODE !== 'play' || P.downT > 0 || !cur().alive) return;
  const inside = inTell(o, P.pos, .45), near = inTell(o, P.pos, 2.6);
  if (P.dodgeT < .5 && near) { perfectDodge(); return; }
  if (!inside || P.iframe > 0) return;
  const away = new V3(P.pos.x - o.pos.x, 0, P.pos.z - o.pos.z);
  if (o.shape === 'rect') { const s = -away.x * Math.cos(o.a) + away.z * Math.sin(o.a); away.set(Math.cos(o.a) * -Math.sign(s || 1), 0, -Math.sin(o.a) * -Math.sign(s || 1)); }
  hurtPlayer(o.dmg * (B.phase === 2 ? 1.15 : 1) * G.dmgMul, away.normalize(), o.kb || 5);
}

/* ================= Boss 行為 ================= */
function bossMovePick() {
  const d = flat(B.pos, P.pos), ph2 = B.phase === 2, o = [];
  if (d < 9) o.push(['sweep', 4]);
  o.push(['slam', d > 7 ? 4 : 1.5]);
  if (d > 5) o.push(['laser', 2.5]);
  o.push(['missiles', 2]);
  if (ph2) { o.push(['combo', d < 10 ? 4 : 1.5]); o.push(['nova', d < 8 ? 3 : 1]); o.push(['cross', 2]); }
  o.forEach(x => { if (x[0] === B.last) x[1] *= .25; });
  let sum = o.reduce((s, x) => s + x[1], 0), r = Math.random() * sum;
  for (const x of o) { r -= x[1]; if (r <= 0) return x[0]; }
  return o[0][0];
}
function startMove(name) {
  B.state = 'attack'; B.move = name; G.stats.moves = (G.stats.moves || 0) + 1; B.last = name; B.moveT = 0; B.tl = [];
  const sp = B.phase === 2 ? .82 : 1, at = (t, fn) => B.tl.push({ t, fn });
  const aimSweep = (tele, dmg = 190) => {
    B.face = angTo(B.pos, P.pos); bossPoseSet('sweepWind');
    addTell({ shape: 'sector', pos: B.pos.clone(), a: B.face, r: 8.5, ang: 2.5, tele, dmg, kb: 7,
      onStrike: o => { bossPoseSet('sweepHit'); G.shake = .35; sfx('heavy'); slashFx(o.pos, o.a, 8.5, 0xff5060, 2.5, 1.6, .25); } });
  };
  const slamAt = (tele, dmg = 260) => {
    const to = P.pos.clone(); to.setLength(Math.min(to.length(), ARENA_R - 3));
    B.leap = { from: B.pos.clone(), to, t0: B.moveT + .15, t1: B.moveT + tele }; bossPoseSet('slamWind');
    addTell({ shape: 'circle', pos: to.clone(), r: 5, tele, dmg, kb: 9,
      onStrike: o => { bossPoseSet('slamHit'); G.shake = .7; sfx('boom'); shock(o.pos, 7, 0xff8040, .5); spark(o.pos.clone().setY(.5), 0xff9050, 24, 14, .8, .5); } });
  };
  switch (name) {
    case 'sweep': { const tele = .95 * sp; aimSweep(tele); B.moveEnd = tele + .9; break; }
    case 'slam': { const tele = 1.15 * sp; slamAt(tele); B.moveEnd = tele + 1.1; break; }
    case 'laser': {
      const tele = 1.25 * sp; B.face = angTo(B.pos, P.pos); bossPoseSet('laser');
      const from = B.pos.clone().addScaledVector(dirOf(B.face), 1.2);
      addTell({ shape: 'rect', pos: from, a: B.face, len: 34, w: 3.4, tele, dmg: 230, kb: 6,
        onStrike: o => { beamFx(o.pos, o.a, o.len, 2.4, 0xff6a3a, .45, 2.2); G.shake = .4; sfx('boom'); } });
      B.moveEnd = tele + 1; break;
    }
    case 'missiles': {
      bossPoseSet('missile'); const n = B.phase === 2 ? 7 : 5;
      for (let i = 0; i < n; i++) at(.3 + i * .22 * sp, () => {
        const c = P.pos.clone(); if (i > 0) c.add(new V3(rand(-4, 4), 0, rand(-4, 4))); c.setLength(Math.min(c.length(), ARENA_R));
        addTell({ shape: 'circle', pos: c, r: 2.7, tele: 1 * sp, dmg: 140, kb: 5, missile: true,
          onStrike: o => { sfx('boom'); G.shake = Math.max(G.shake, .25); spark(o.pos.clone().setY(.6), 0xff8a30, 14, 10, .7); shock(o.pos, 3.4, 0xff7030, .35); } });
        flash(B.pos.clone().setY(5.5), 0xff8a30, 2.5);
      });
      B.moveEnd = .3 + n * .22 * sp + 1.3; break;
    }
    case 'combo': {
      const t1 = .8 * sp; aimSweep(t1, 170);
      at(t1 + .25, () => aimSweep(.7 * sp, 170));
      at(t1 + .25 + .7 * sp + .35, () => slamAt(1 * sp, 240));
      B.moveEnd = t1 + .25 + .7 * sp + .35 + 1 * sp + 1.1; break;
    }
    case 'nova': {
      const tele = 1.5 * sp; bossPoseSet('nova');
      addTell({ shape: 'circle', pos: B.pos.clone(), r: 9.5, tele, dmg: 300, kb: 12,
        onStrike: o => { G.shake = .8; sfx('boom'); shock(o.pos, 11, 0xff3050, .6); flash(o.pos.clone().setY(3), 0xff3050, 12, .3); } });
      B.moveEnd = tele + 1.1; break;
    }
    case 'cross': { // 二階段：十字雷射
      const tele = 1.3 * sp; B.face = angTo(B.pos, P.pos); bossPoseSet('nova');
      for (let k = 0; k < 4; k++) {
        const a = B.face + k * Math.PI / 2 + Math.PI / 4;
        addTell({ shape: 'rect', pos: B.pos.clone(), a, len: 30, w: 2.8, tele, dmg: 200, kb: 6, onStrike: o => beamFx(o.pos, o.a, o.len, 2, 0xff4060, .4, 1.4) });
      }
      at(tele + .5, () => {
        const a2 = B.face;
        for (let k = 0; k < 4; k++) addTell({ shape: 'rect', pos: B.pos.clone(), a: a2 + k * Math.PI / 2, len: 30, w: 2.8, tele: .9 * sp, dmg: 200, kb: 6, onStrike: o => { beamFx(o.pos, o.a, o.len, 2, 0xff4060, .4, 1.4); G.shake = .3; } });
      });
      B.moveEnd = tele + .5 + .9 * sp + 1; break;
    }
  }
}
function bossPoseSet(name) {
  const P_ = {
    idle: { twist: 0, aLx: 0, aLz: .15, aRx: 0, aRz: -.15, pitch: 0, y: 0 },
    sweepWind: { twist: 1.1, aLx: -.3, aLz: 1.5, aRx: 0, aRz: -.3, pitch: 0, y: 0 },
    sweepHit: { twist: -1.2, aLx: -1.4, aLz: 1.3, aRx: 0, aRz: -.3, pitch: .1, y: 0 },
    slamWind: { twist: 0, aLx: -2.9, aLz: .2, aRx: -2.9, aRz: -.2, pitch: -.2, y: 0 },
    slamHit: { twist: 0, aLx: -.8, aLz: .2, aRx: -.8, aRz: -.2, pitch: .45, y: -.4 },
    laser: { twist: -.3, aLx: 0, aLz: .3, aRx: -1.57, aRz: 0, pitch: 0, y: 0 },
    missile: { twist: 0, aLx: -.4, aLz: .5, aRx: -.4, aRz: -.5, pitch: -.25, y: 0 },
    nova: { twist: 0, aLx: -.6, aLz: 1.2, aRx: -.6, aRz: -1.2, pitch: -.1, y: -.6 },
    broken: { twist: .2, aLx: .3, aLz: .4, aRx: .2, aRz: -.4, pitch: .55, y: -1.1 },
    roar: { twist: 0, aLx: -2.2, aLz: 1, aRx: -2.2, aRz: -1, pitch: -.35, y: 0 },
    dead: { twist: .4, aLx: .5, aLz: .6, aRx: .4, aRz: -.6, pitch: 1.1, y: -1.6 },
  };
  B.poseName = name; B.poseTarget = P_[name];
}
function updateBoss(rdt) {
  const ts = (G.matrix > 0 ? .08 : 1) * (B.slowT > 0 ? .7 : 1);
  const dt = rdt * ts;
  if (B.slowT > 0) B.slowT -= rdt;
  B.stateT += dt;
  const d = flat(B.pos, P.pos);
  let walking = false;
  switch (B.state) {
    case 'intro': {
      const p = clamp(B.stateT / 1.2, 0, 1);
      bossM.g.position.y = 25 * (1 - p * p);
      if (p >= 1 && !B.landed) { B.landed = true; G.shake = 1; sfx('boom'); shock(B.pos, 12, 0x40e0ff, .7); spark(B.pos.clone().setY(.5), 0x80e0ff, 30, 16, .9, .6); toast('蝕核守衛 · 赫爾德', '#ff6070', '擊破它！'); bossPoseSet('roar'); }
      if (B.stateT > 2.6) { B.state = 'idle'; B.idleT = .8; bossPoseSet('idle'); }
      break;
    }
    case 'idle': {
      const want = angTo(B.pos, P.pos); B.face += clamp(angDiff(B.face, want), -2.6 * dt, 2.6 * dt);
      if (d > 7) { const sp = (B.phase === 2 ? 4.4 : 3.3) * dt; B.pos.addScaledVector(dirOf(B.face), sp); walking = true; }
      B.idleT -= dt;
      if (B.idleT <= 0) startMove(bossMovePick());
      break;
    }
    case 'attack': {
      B.moveT += dt;
      for (const e of B.tl) if (!e.done && B.moveT >= e.t) { e.done = true; e.fn(); }
      if (B.leap) {
        const L = B.leap, p = clamp((B.moveT - L.t0) / (L.t1 - L.t0), 0, 1);
        B.pos.lerpVectors(L.from, L.to, p * p * (3 - 2 * p));
        bossM.g.position.y = Math.sin(p * Math.PI) * 7;
        if (p < 1) B.face = angTo(L.from, L.to);
        if (p >= 1) { B.leap = null; bossM.g.position.y = 0; }
      }
      if (B.moveT >= B.moveEnd) { B.state = 'idle'; B.idleT = ((B.phase === 2 ? .45 : .75) + rand(0, .4)) * (G.hard ? .7 : 1); bossPoseSet('idle'); }
      break;
    }
    case 'broken': {
      B.brokenT -= rdt * (G.matrix > 0 ? .5 : 1);
      if (B.brokenT <= 0) { B.state = 'idle'; B.idleT = .4; B.brk = B.brkMax; bossPoseSet('idle'); }
      break;
    }
    case 'roar': {
      if (B.stateT > 1.8) { B.state = 'idle'; B.idleT = .3; bossPoseSet('idle'); }
      break;
    }
    case 'dead': break;
  }
  // 姿勢插值
  const m = bossM, tgt = B.poseTarget || {}, k = 1 - Math.exp(-dt * (B.state === 'attack' ? 16 : 7)), pz = m.pose;
  for (const key in tgt) pz[key] = lerp(pz[key], tgt[key], k);
  B.walkT += walking ? dt * 6 : 0;
  m.torso.rotation.y = pz.twist; m.torso.rotation.x = pz.pitch;
  m.armL.rotation.x = pz.aLx + (B.state === 'idle' ? Math.sin(G.t * 1.5) * .06 : 0); m.armL.rotation.z = pz.aLz;
  m.armR.rotation.x = pz.aRx; m.armR.rotation.z = pz.aRz;
  m.body.position.y = pz.y + (walking ? Math.abs(Math.sin(B.walkT)) * .15 : 0);
  m.legL.rotation.x = walking ? Math.sin(B.walkT) * .45 : 0; m.legR.rotation.x = walking ? -Math.sin(B.walkT) * .45 : 0;
  m.g.position.x = B.pos.x; m.g.position.z = B.pos.z; m.g.rotation.y = B.face;
  m.halo.rotation.z += rdt * (B.phase === 2 ? 1.6 : .5);
  if (B.state === 'dead') m.g.position.y = lerp(m.g.position.y, -.2, rdt * 2);
  // 核心閃爍
  B.flash = Math.max(0, B.flash - rdt);
  const charge = (B.state === 'attack' && (B.move === 'laser' || B.move === 'nova')) ? 2 + Math.sin(G.t * 30) : 0;
  m.glow.emissiveIntensity = 2 + B.flash * 30 + charge + (B.state === 'broken' ? Math.sin(G.t * 20) * 1.5 : 0);
  m.light.intensity = 2.2 + B.flash * 20 + charge;
}
function hitBoss(dmg, brk, o = {}) {
  if (B.state === 'dead' || B.state === 'intro') return false;
  let mul = B.state === 'broken' ? 1.5 : 1;
  if (B.state === 'roar') mul = .1;
  const crit = Math.random() < (o.crit || .12);
  const d = Math.round(dmg * mul * (crit ? 1.6 : 1) * rand(.94, 1.06));
  B.hp -= d; G.stats.dmg += d;
  const hp = B.pos.clone().setY(2.5 + rand(0, 2) + bossM.g.position.y);
  dmgNum(hp, d, crit ? 'crit' : (B.state === 'broken' ? 'brk' : ''));
  const contact = B.pos.clone().addScaledVector(new V3(P.pos.x - B.pos.x, 0, P.pos.z - B.pos.z).normalize(), 1.6).setY(2.2 + rand(0, 1.5));
  spark(contact, o.color || cur().def.color, o.heavy ? 18 : 8, o.heavy ? 14 : 9, o.heavy ? .8 : .5);
  flash(contact, 0xffffff, o.heavy ? 3 : 1.6, .1);
  B.flash = .06;
  G.hitstop = Math.max(G.hitstop, o.heavy ? .085 : (o.proj ? 0 : .035));
  G.shake = Math.max(G.shake, o.heavy ? .3 : .08);
  sfx(o.heavy ? 'heavy' : 'hit');
  cur().energy = Math.min(100, cur().energy + (o.en || 1));
  if (B.state !== 'broken' && B.state !== 'roar' && brk) {
    B.brk -= brk;
    if (B.brk <= 0) {
      B.brk = 0; B.state = 'broken'; B.brokenT = 5; B.leap = null; bossM.g.position.y = 0; G.stats.breaks++;
      for (const t of tells) if (!t.struck) { removeTell(t); t.dead = true; } tells = tells.filter(t => !t.dead);
      bossPoseSet('broken'); toast('破防！', '#ffb14d', '受到傷害 ×1.5，持續 5 秒'); sfx('break'); G.shake = .6;
      shock(B.pos, 8, 0xffb14d, .5);
    }
  }
  if (B.phase === 1 && B.hp <= B.maxHp * .5) {
    B.phase = 2; B.state = 'roar'; B.stateT = 0; B.leap = null; bossM.g.position.y = 0; B.brk = B.brkMax;
    for (const t of tells) removeTell(t); tells = [];
    bossPoseSet('roar'); setCoreColor(0xff3050); G.shake = 1;
    toast('第二階段', '#ff3050', '蝕核暴走：攻擊更快、招式更多', 2);
    $('bossphase').textContent = '第二階段 · 暴走'; sfx('break');
    shock(B.pos, 14, 0xff3050, .8);
    const away = new V3(P.pos.x - B.pos.x, 0, P.pos.z - B.pos.z).normalize(); P.kb.addScaledVector(away, 14);
  }
  if (B.hp <= 0) {
    B.hp = 0; B.state = 'dead'; B.leap = null;
    for (const t of tells) removeTell(t); tells = [];
    bossPoseSet('dead'); setCoreColor(0x444444); G.shake = 1.2; G.matrix = 0;
    toast('目標擊破', '#7dffb0', '', 2.5); sfx('boom'); spark(B.pos.clone().setY(3), 0xffffff, 40, 18, 1, .8);
    G.ended = true; G.endT = 2.8; G.win = true;
  }
  return true;
}

/* ================= 玩家動作 ================= */
const MULT = [1, 2.2, 3.8];
const mh = (t, dmg, brk, ex = {}) => Object.assign({ t, dmg, brk, range: 3.1, arc: 2.4 }, ex);
function normalAtk(id, n) {
  if (id === 'rin') return [
    { dur: .34, cancel: .22, anim: 'slashR', lunge: [.02, .14, 1.4], hits: [mh(.11, 55, 2.5)] },
    { dur: .34, cancel: .22, anim: 'slashL', lunge: [.02, .14, 1.4], hits: [mh(.11, 60, 2.5, { orb: 1 })] },
    { dur: .42, cancel: .3, anim: 'slashR', hits: [mh(.1, 40, 2), mh(.22, 48, 2)] },
    { dur: .6, cancel: .44, anim: 'over', lunge: [.08, .24, 2.6], hits: [mh(.25, 125, 7, { heavy: 1, orb: 1, range: 3.6 })] },
  ][n % 4];
  if (id === 'vera') {
    const cutAt = (anim, orb, dmg = 36) => ({ dur: .28, cancel: .15, anim, hits: [{ t: .06, proj: { dmg, brk: 1.2, orb, speed: 42 } }] });
    return [cutAt('slashR', 0), cutAt('slashL', 1), cutAt('slashR', 0), cutAt('slashL', 1), { dur: .46, cancel: .3, anim: 'over', hits: [{ t: .08, proj: { dmg: 50, brk: 2, speed: 42, size: 1.2 } }, { t: .18, proj: { dmg: 50, brk: 2, speed: 42, size: 1.2, up: 1 } }] }][n % 5];
  }
  return [
    { dur: .55, cancel: .4, anim: 'slashR', hits: [mh(.25, 85, 4, { range: 3.4 })] },
    { dur: .55, cancel: .4, anim: 'slashL', hits: [mh(.25, 95, 4, { range: 3.4, orb: 1 })] },
    { dur: .8, cancel: .6, anim: 'over', lunge: [.1, .35, 1.6], hits: [mh(.4, 175, 10, { range: 3.8, heavy: 1, orb: 1 })], onHit: () => shock(P.pos.clone().addScaledVector(dirOf(P.face), 2), 3, 0xffc23d, .3) },
  ][n % 3];
}
function skillAct(id, color, lvl) {
  const m = MULT[lvl - 1], big = lvl === 3;
  if (id === 'rin') {
    if (color === 0) return { dur: .5, cancel: .38, anim: 'thrust', iframe: .3, lunge: [0, .2, 9], hits: [mh(.18, 130 * m, 6 * m, { range: 3.4, arc: 3, heavy: big })],
      start: () => { const p = P.pos.clone().setY(1); for (let i = 0; i < 6; i++) flash(p.clone().addScaledVector(dirOf(P.face), i * 1.4), 0xff4060, 1.4, .25); } };
    if (color === 1) return { dur: .62, cancel: .5, anim: 'spin', hits: [.12, .28, .44].map(t => mh(t, 62 * m, 3 * m, { range: 4.3, arc: TAU, fx: 'spin' })) };
    return { dur: .78, cancel: .62, anim: 'over', lunge: [.1, .3, 2], hits: [mh(.36, 240 * m, 14 * m, { range: 4.6, arc: 2.2, heavy: 1, fx: 'wave' })] };
  }
  if (id === 'vera') {
    if (color === 0) { const n = big ? 7 : 5; return { dur: .45, cancel: .34, anim: 'slashR', hits: Array.from({ length: n }, (_, i) => ({ t: .1, proj: { dmg: 55 * m, brk: 2 * m, speed: 38, spread: (i - (n - 1) / 2) * .13, size: 1.1 } })) }; }
    if (color === 1) return { dur: .45, cancel: .34, anim: 'slashL', hits: [{ t: .12, proj: { dmg: 120 * m, brk: 5 * m, speed: 34, size: 2, color: 0x9ff0ff, slow: 1.5 + lvl * 1.2 } }] };
    return { dur: .82, cancel: .7, anim: 'iai', hits: [{ t: .5, proj: { dmg: 280 * m, brk: 12 * m, speed: 75, size: 1.8, color: 0xffe080, heavy: 1, up: 1 } }], start: () => flash(P.pos.clone().setY(1.4), 0xffe080, 2, .5) };
  }
  if (color === 0) return { dur: .7, cancel: .55, anim: 'over', hits: [{ t: .34, aoe: 5.6, dmg: 130 * m, brk: 18 * m, heavy: 1, fx: 'quake' }] };
  if (color === 1) return { dur: .4, cancel: .3, anim: 'guard', hits: [{ t: .15, fn: () => {
    P.shield = Math.min(900, P.shield + 180 * m); const c = cur(), h = Math.round(c.def.maxHp * .04 * lvl);
    c.hp = Math.min(c.def.maxHp, c.hp + h); dmgNum(P.pos.clone().setY(2.4), '+' + h, 'heal'); shock(P.pos, 2.5, 0xffe27a, .4); flash(P.pos.clone().setY(1.2), 0xffe27a, 4, .35);
  } }] };
  return { dur: .9, cancel: .72, anim: 'over', lunge: [.15, .45, 3], hits: [mh(.5, 260 * m, 26 * m, { range: 4.2, arc: 2.2, heavy: 1, fx: 'quake' })] };
}
function ultAct(id) {
  if (id === 'rin') return { dur: 2.4, cancel: 2.4, anim: 'spin', iframe: 2.4, ult: 1,
    hits: [...Array.from({ length: 9 }, (_, i) => ({ t: .25 + i * .16, fn: () => {
      const a = rand(0, TAU), p = B.pos.clone().addScaledVector(dirOf(a), 3.2); P.pos.copy(p); P.face = angTo(p, B.pos);
      slashFx(B.pos, a + Math.PI, 4.5, 0xff4060, 2.2, rand(1, 3.5), .2); hitBoss(150, 3, { color: 0xff4060, en: 0 });
    } })), { t: 1.95, fn: () => { slashFx(B.pos, P.face, 7, 0xffffff, TAU, 2, .4); hitBoss(1100, 30, { heavy: 1, crit: .5, en: 0 }); shock(B.pos, 9, 0xff4060, .5); G.shake = .8; } }] };
  if (id === 'vera') return { dur: 2.2, cancel: 2.2, anim: 'iai', iframe: 2.2, ult: 1,
    hits: [{ t: .3, fn: () => pillarFx(B.pos, 3.5, 0x146a62, 1.8) }, ...Array.from({ length: 10 }, (_, i) => ({ t: .45 + i * .13, fn: () => {
      hitBoss(170, 3, { color: 0x9ffff0, en: 0, proj: 1 }); slashFx(B.pos, rand(0, TAU), rand(4, 6), i % 2 ? 0xffffff : 0x35e0cc, 2.4, rand(.8, 4.5), .22); spark(B.pos.clone().setY(rand(1, 5)), 0x9ffff0, 5, 12, .6);
    } })),
      { t: 1.9, fn: () => { hitBoss(650, 25, { heavy: 1, crit: .5, en: 0 }); slashFx(B.pos, P.face, 8, 0xffffff, TAU, 2, .4); shock(B.pos, 10, 0x35e0cc, .5); G.shake = .7; } }] };
  return { dur: 1.8, cancel: 1.8, anim: 'over', iframe: 1.8, ult: 1,
    hits: [{ t: .9, aoe: 8.5, dmg: 900, brk: 40, heavy: 1, fx: 'quake' }, { t: .95, fn: () => {
      P.shield = Math.min(900, P.shield + 400);
      CH.forEach(c => { if (c.alive) { const h = Math.round(c.def.maxHp * .15); c.hp = Math.min(c.def.maxHp, c.hp + h); } });
      dmgNum(P.pos.clone().setY(2.6), '全隊 +15%', 'heal'); pillarFx(P.pos, 2, 0xffe27a, 1);
    } }] };
}
function entryAct(id) {
  if (id === 'rin') return { dur: .45, cancel: .35, anim: 'thrust', iframe: .5, hits: [{ t: .02, fn: () => {
    const a = angTo(B.pos, P.pos) + rand(-.6, .6); P.pos.copy(B.pos).addScaledVector(dirOf(a), 3.4); P.face = angTo(P.pos, B.pos); flash(P.pos.clone().setY(1), 0xff4060, 3, .25);
  } }, mh(.18, 220, 8, { range: 3.6, arc: 3, heavy: 1 })] };
  if (id === 'vera') return { dur: .5, cancel: .38, anim: 'slashR', iframe: .5, hits: [0, .1, .2].map(t => ({ t: .08 + t, proj: { dmg: 75, brk: 3, speed: 45, size: 1.2 } })) };
  return { dur: .75, cancel: .6, anim: 'over', iframe: .6, lunge: [.05, .4, 5], hits: [{ t: .42, aoe: 4.6, dmg: 240, brk: 18, heavy: 1, fx: 'quake' }] };
}
function startAct(a, lock = true) {
  P.act = Object.assign({ t: 0, fired: 0 }, a); P.act.hits = (a.hits || []).slice().sort((x, y) => x.t - y.t);
  if (lock && flat(P.pos, B.pos) < 16 && B.state !== 'dead') P.face = angTo(P.pos, B.pos);
  if (a.iframe) P.iframe = Math.max(P.iframe, a.iframe);
  a.start && a.start();
}
function canCancel() { return !P.act || (!P.act.ult && P.act.t >= P.act.cancel) || P.act.dodge && P.act.t > .2; }
function alive() { return MODE === 'play' && !G.ended && P.downT <= 0 && cur().alive; }
function tryAttack() {
  if (!alive() || P.hurtT > 0) { return; }
  if (!canCancel()) { P.buf = 'atk'; P.bufT = .3; return; }
  if (P.act && !P.act.normal) P.combo = P.act.dodge ? P.combo : 0;
  const a = normalAtk(cur().def.id, P.combo); a.normal = true;
  startAct(a); P.combo++; sfx('swing');
}
function tryDodge() {
  if (!alive() || P.dodges <= 0 || (P.act && P.act.ult) || P.hurtT > .2) return;
  const mv = moveInput(), a = mv.lengthSq() > 0 ? Math.atan2(mv.x, mv.z) : P.face + Math.PI;
  P.dodges--; P.dodgeT = 0; P.hurtT = 0; P.iframe = .42;
  startAct({ dur: .3, cancel: .3, dodge: true, anim: 'dodge', dir: a, hits: [] }, false);
  if (mv.lengthSq() > 0) P.face = a;
  sfx('dodge'); flash(P.pos.clone().setY(1), 0x9fe7ff, 1.5, .2); ghost(models[P.ci], 0x9fe7ff);
}
function perfectDodge() {
  G.stats.perfect++;
  if (G.matrix <= 0) { G.matrix = 2.5; toast('完美閃避', '#9fe7ff', '子彈時間！Boss 幾乎靜止'); sfx('perfect'); }
  if (G.perfectCD <= 0) { addOrb(); addOrb(); G.perfectCD = 1; }
  P.dodges = Math.min(3, P.dodges + 1);
  cur().energy = Math.min(100, cur().energy + 8);
  flash(P.pos.clone().setY(1.2), 0x9fe7ff, 5, .35);
  if (G.hintStep < 3) G.hintStep = 3;
}
function addOrb(c) { if (orbs.length >= ORB_MAX) return; orbs.push(c === undefined ? Math.floor(Math.random() * 3) : c); renderOrbs(); sfx('orb'); }
function useOrbColor(c) {
  const i = orbs.indexOf(c); if (i < 0) { toast('', '#fff'); hint(`沒有${['紅', '藍', '黃'][c]}色訊號球 — 先用普攻打出訊號球`); G.hintT = 1.8; return; }
  // 優先找能湊 3 連的同色群
  let best = i, bestN = 0;
  for (let k = 0; k < orbs.length; k++) if (orbs[k] === c && (k === 0 || orbs[k - 1] !== c)) { let n = 0; while (orbs[k + n] === c) n++; if (Math.min(n, 3) > bestN) { bestN = Math.min(n, 3); best = k; } }
  useOrbAt(best);
}
const orbBlocked = () => P.hurtT > 0 || (P.act && P.act.ult);
function useOrbAt(i) {
  if (i >= orbs.length || MODE !== 'play' || G.ended) return;
  // 受擊硬直、終結技、倒地換人中：先記下來，一能動就自動放（以前會直接吃掉這次點擊）
  if (!alive() || orbBlocked()) {
    P.orbBuf = { i, c: orbs[i], t: 1.2 };
    renderOrbs(); sfxTone(380);
    return;
  }
  P.orbBuf = null;
  const c = orbs[i]; let s = i; while (s > 0 && orbs[s - 1] === c) s--;
  let n = 0; while (orbs[s + n] === c && n < 3) n++;
  if (i >= s + n) s = i - n + 1;
  const d = cur().def;
  orbFx(s, n, c, d.skills[c]);
  orbs.splice(s, n); renderOrbs();
  cur().energy = Math.min(100, cur().energy + [10, 22, 40][n - 1]);
  const a = skillAct(d.id, c, n);
  startAct(a); P.combo = 0;
  sfx('skill'); sfxTone(520 + n * 180); if (n === 3) setTimeout(() => sfxTone(1250), 70);
  if (navigator.vibrate) navigator.vibrate(n === 3 ? [25, 30, 45] : 18);
  if (n === 3) flash(P.pos.clone().setY(1.2), ORB_HEX[c], 5, .3);
  else flash(P.pos.clone().setY(1.2), ORB_HEX[c], 2.5 + n, .2);
  if (G.hintStep < 2) G.hintStep = 2;
}
// 消球回饋：被消掉的球飛起爆開、技能名稱跳出、畫面邊緣閃一下該顏色
function orbFx(s, n, c, name) {
  const slots = $('orbs').children, css = ['#ff3050', '#2fa8ff', '#ffbf1f'][c];
  for (let k = s; k < s + n; k++) {
    const r = slots[k].getBoundingClientRect(), f = document.createElement('div');
    f.className = 'orbfly ' + ORB_CLS[c]; f.style.left = r.left + 'px'; f.style.top = r.top + 'px'; f.style.width = r.width + 'px'; f.style.height = r.height + 'px';
    f.style.animationDelay = (k - s) * 40 + 'ms'; document.body.appendChild(f); setTimeout(() => f.remove(), 700);
  }
  const call = $('orbcall'); call.textContent = (n === 3 ? '三消！' : '') + name + (n === 2 ? ' ×2' : ''); call.style.setProperty('--c', css);
  call.classList.toggle('big', n === 3); call.classList.remove('go'); void call.offsetWidth; call.classList.add('go');
  const fl = $('skflash'); fl.style.setProperty('--c', css + (n === 3 ? 'aa' : '66')); fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go');
}
function tryUlt() {
  const c = cur(); if (!alive() || c.energy < 100 || (P.act && P.act.ult) || B.state === 'dead') return;
  c.energy = 0; startAct(ultAct(c.def.id)); cutin(c.def.ult, c.def.css); sfx('ult'); G.hitstop = .25; G.shake = .3;
}
function trySwitch(dir, forced) {
  if (!forced && (!alive() || P.switchCD > 0 || (P.act && P.act.ult))) return;
  let n = P.ci;
  for (let k = 0; k < 3; k++) { n = (n + dir + 3) % 3; if (CH[n].alive && n !== P.ci) break; }
  if (n === P.ci || !CH[n].alive) return;
  models[P.ci].g.visible = false; models[P.ci].trail.pts.length = 0; models[P.ci].trail.mesh.visible = false;
  flash(P.pos.clone().setY(1), cur().def.color, 3, .3);
  P.ci = n; P.switchCD = forced ? 0 : 4; P.shield = 0; P.act = null; P.hurtT = 0; P.combo = 0; P.downT = 0;
  const m = models[n]; m.g.visible = true; m.g.rotation.set(0, P.face, 0);
  refreshSkills(); sfx('switch'); G.stats.switches++;
  startAct(entryAct(cur().def.id));
  dmgNum(P.pos.clone().setY(2.8), cur().def.name + ' 登場', '');
  if (G.hintStep < 4 && G.hintStep >= 3) G.hintStep = 4;
}
function hurtPlayer(dmg, away, kb) {
  const c = cur(); let d = Math.round(dmg * rand(.95, 1.05));
  if (P.shield > 0) { const ab = Math.min(P.shield, d); P.shield -= ab; d -= ab; dmgNum(P.pos.clone().setY(2.5), '護盾 -' + ab, ''); }
  c.hp -= d; G.stats.taken += d;
  if (d > 0) dmgNum(P.pos.clone().setY(2.2), '-' + d, 'me');
  P.hurtT = .4; P.act = null; P.kb.addScaledVector(away, kb); G.hitstop = .07; G.shake = .45;
  $('hurt').style.transition = 'none'; $('hurt').style.opacity = 1; requestAnimationFrame(() => { $('hurt').style.transition = 'opacity .5s'; $('hurt').style.opacity = 0; });
  sfx('hurt'); spark(P.pos.clone().setY(1.2), 0xff3050, 10, 8, .5);
  if (c.hp <= 0) {
    c.hp = 0; c.alive = false; P.downT = 1.1; P.shield = 0;
    toast(`${c.def.name} 倒下`, '#ff5068', CH.some(x => x.alive) ? '自動切換隊友' : '');
  }
}

/* ================= 輸入 ================= */
const keys = {}; let mouseL = false, touchAtk = false; const joy = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
function moveInput() {
  const v = new V3((keys.d ? 1 : 0) - (keys.a ? 1 : 0), 0, (keys.s ? 1 : 0) - (keys.w ? 1 : 0));
  if (Math.hypot(joy.x, joy.y) > .18) { v.x += joy.x; v.z += joy.y; }
  if (v.lengthSq() === 0) return v;
  const f = new V3(); camera.getWorldDirection(f); f.y = 0; f.normalize();
  const r = new V3(-f.z, 0, f.x);
  return r.multiplyScalar(v.x).addScaledVector(f, -v.z).normalize();
}
addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if ([' ', 'tab'].includes(k)) e.preventDefault();
  if (e.repeat) return;
  keys[k] = true;
  if (k === 'm') { SND.muted = !SND.muted; localStorage.setItem('echo-mute', SND.muted ? '1' : '0'); }
  if (MODE === 'play') {
    if (k === 'j') tryAttack();
    else if (k === 'k' || k === ' ' || k === 'shift' || k === 'l') tryDodge();
    else if (k === '1' || k === 'u') useOrbColor(0);
    else if (k === '2' || k === 'i') useOrbColor(1);
    else if (k === '3' || k === 'o') useOrbColor(2);
    else if (k === 'r') tryUlt();
    else if (k === 'q') trySwitch(-1);
    else if (k === 'e') trySwitch(1);
    else if (k === 'p' || k === 'escape') setPause(true);
  } else if (MODE === 'pause' && (k === 'p' || k === 'escape')) setPause(false);
});
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
renderer.domElement.addEventListener('mousedown', e => {
  if (MODE !== 'play' || IS_TOUCH) return;
  if (e.button === 0) { mouseL = true; tryAttack(); } else if (e.button === 2) tryDodge();
});
addEventListener('mouseup', e => { if (e.button === 0) mouseL = false; });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouseL = false; if (MODE === 'play') setPause(true); });
// 手機轉向／全螢幕時 resize 事件常常比實際尺寸更新早觸發，所以每幀檢查一次尺寸
let viewW = innerWidth, viewH = innerHeight;
function fitView() {
  if (innerWidth === viewW && innerHeight === viewH) return;
  viewW = innerWidth; viewH = innerHeight;
  camera.aspect = viewW / viewH; camera.updateProjectionMatrix(); renderer.setSize(viewW, viewH); buildPost(); checkOrient();
}
const fitSoon = () => { viewW = -1; fitView(); [100, 300, 700].forEach(ms => setTimeout(() => { viewW = -1; fitView(); }, ms)); };
addEventListener('resize', fitSoon); addEventListener('orientationchange', fitSoon); document.addEventListener('fullscreenchange', fitSoon);

/* ================= 玩家更新 ================= */
// 劍氣：月牙形，凸面朝飛行方向
const waveGeo = (() => { const p = [], ix = [], n = 18; for (let i = 0; i <= n; i++) { const a = (i / n - .5) * 2.5, w = .3 * Math.cos(a / 2.5 * Math.PI), x = Math.sin(a) * .8, z = Math.cos(a) * .8 - .55; p.push(x, 0, z, x * (1 - w * .5), 0, z - w); if (i < n) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g; })();
function fireHit(h) {
  const a = P.act, id = cur().def.id, col = cur().def.color;
  if (h.fn) { h.fn(); return; }
  const fwd = dirOf(P.face);
  if (h.proj) {
    const pr = h.proj, ang = P.face + (pr.spread || 0) + (flat(P.pos, B.pos) < 30 ? 0 : 0);
    const color = pr.color || col, s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, blending: THREE.AdditiveBlending, depthWrite: false }));
    s.scale.setScalar(.9 * (pr.size || 1));
    const core = new THREE.Mesh(waveGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).lerp(new THREE.Color(0xffffff), .55), side: THREE.DoubleSide, transparent: true, opacity: .95, depthWrite: false, toneMapped: false })); core.scale.setScalar(pr.size || 1);
    core.rotation.z = pr.up ? Math.PI / 2 : a.anim === 'slashL' ? -.45 : .45; // 依揮刀方向傾斜
    const obj = new THREE.Group(); obj.add(s, core);
    obj.position.copy(P.pos).addScaledVector(fwd, .7).setY(1.35); obj.rotation.y = ang; scene.add(obj);
    projs.push({ obj, vel: dirOf(ang).multiplyScalar(pr.speed), life: 1.2, pr, color });
    flash(obj.position, color, 1.2, .08); sfx('swing');
    return;
  }
  let landed = false;
  if (h.aoe) {
    if (flat(P.pos, B.pos) - 1.9 <= h.aoe) landed = hitBoss(h.dmg, h.brk, { heavy: h.heavy, color: col });
    shock(P.pos, h.aoe, col, .4); spark(P.pos.clone().setY(.4), col, 16, 12, .6);
    G.shake = Math.max(G.shake, .3);
  } else {
    const d = flat(P.pos, B.pos) - 1.9, da = Math.abs(angDiff(P.face, angTo(P.pos, B.pos)));
    if (d <= h.range && (da <= h.arc / 2 || d < .6)) landed = hitBoss(h.dmg, h.brk, { heavy: h.heavy, color: col });
    const center = P.pos.clone();
    if (h.fx === 'spin') slashFx(center, P.face, h.range, col, TAU, 1.1, .2);
    else slashFx(center, P.face + (a.anim === 'slashL' ? .3 : -.3), h.range, col, h.arc, a.anim === 'over' ? 1.5 : 1.15);
    if (h.fx === 'wave') { const p2 = P.pos.clone().addScaledVector(fwd, 3); shock(p2, 3.5, col, .35); }
  }
  if (h.fx === 'quake') { const p2 = h.aoe ? P.pos : P.pos.clone().addScaledVector(fwd, 2.5); shock(p2, (h.aoe || 4) + 1, 0xffe27a, .45); }
  if (landed && h.orb) addOrb();
  if (landed && a.onHit) a.onHit();
}
function updateProjs(dt) {
  for (let i = projs.length - 1; i >= 0; i--) {
    const p = projs[i]; p.life -= dt;
    // 輕微追蹤
    if (B.state !== 'dead') { const want = new V3(B.pos.x - p.obj.position.x, 0, B.pos.z - p.obj.position.z).normalize().multiplyScalar(p.pr.speed); p.vel.lerp(want, Math.min(1, dt * 2.5)); }
    p.obj.position.addScaledVector(p.vel, dt);
    let rm = p.life <= 0 || p.obj.position.length() > 60;
    if (!rm && B.state !== 'dead' && flat(p.obj.position, B.pos) < 2 + (p.pr.size || 1) * .2) {
      const ok = hitBoss(p.pr.dmg, p.pr.brk, { heavy: p.pr.heavy, color: p.color, proj: !p.pr.heavy });
      if (ok && p.pr.orb) addOrb();
      if (ok && p.pr.slow) { B.slowT = p.pr.slow; dmgNum(B.pos.clone().setY(5), '減速', 'brk'); spark(p.obj.position, 0x9ff0ff, 18, 10, .7); }
      rm = true;
    }
    if (rm) { scene.remove(p.obj); p.obj.children[0].material.dispose(); p.obj.children[1].material.dispose(); projs.splice(i, 1); }
  }
}
function updatePlayer(dt) {
  const c = cur(), m = models[P.ci];
  P.iframe -= dt; P.dodgeT += dt; P.switchCD = Math.max(0, P.switchCD - dt); G.perfectCD -= dt;
  if (P.dodges < 3) { P.dodgeRe += dt; if (P.dodgeRe >= 2.2) { P.dodgeRe = 0; P.dodges++; } } else P.dodgeRe = 0;
  if (P.bufT > 0) P.bufT -= dt; else P.buf = null;
  if (P.orbBuf) {
    const ob = P.orbBuf; ob.t -= dt;
    if (ob.t <= 0) { P.orbBuf = null; renderOrbs(); }
    else if (alive() && !orbBlocked()) {
      const k = orbs[ob.i] === ob.c ? ob.i : orbs.indexOf(ob.c);
      P.orbBuf = null; if (k >= 0) useOrbAt(k); else renderOrbs();
    }
  }
  if (P.downT > 0) {
    P.downT -= dt; m.g.rotation.x = lerp(m.g.rotation.x, -Math.PI / 2, dt * 6); m.g.position.y = .25;
    if (P.downT <= 0) {
      m.g.rotation.x = 0; m.g.position.y = 0;
      if (CH.some(x => x.alive)) trySwitch(1, true); else { G.ended = true; G.win = false; G.endT = 1.2; }
    }
    return;
  }
  const mv = moveInput();
  let moving = false;
  if (P.hurtT > 0) { P.hurtT -= dt; }
  else if (P.act) {
    const a = P.act; a.t += dt;
    while (a.fired < a.hits.length && a.t >= a.hits[a.fired].t) fireHit(a.hits[a.fired++]);
    if (a.dodge) P.pos.addScaledVector(dirOf(a.dir), 19 * (1 - a.t / a.dur * .6) * dt);
    if (a.lunge && a.t >= a.lunge[0] && a.t <= a.lunge[1]) {
      const sp = a.lunge[2] / (a.lunge[1] - a.lunge[0]);
      if (flat(P.pos, B.pos) > 2.9 || a.iframe) P.pos.addScaledVector(dirOf(P.face), sp * dt);
    }
    if (a.t >= a.cancel && P.buf === 'atk') { P.buf = null; P.act = null; tryAttack(); }
    else if (a.t >= a.dur) { if (a.normal) P.comboT = .55; P.act = null; }
  }
  if (!P.act && P.hurtT <= 0) {
    if (P.comboT > 0) { P.comboT -= dt; if (P.comboT <= 0) P.combo = 0; }
    if (keys.j || mouseL || touchAtk) tryAttack();
    if (!P.act && mv.lengthSq() > 0) {
      moving = true;
      P.pos.addScaledVector(mv, c.def.speed * dt);
      P.face += angDiff(P.face, Math.atan2(mv.x, mv.z)) * Math.min(1, dt * 14);
    }
  }
  // 擊退
  P.pos.addScaledVector(P.kb, dt); P.kb.multiplyScalar(Math.max(0, 1 - dt * 6));
  // 碰撞
  const d = flat(P.pos, B.pos), minD = B.state === 'dead' ? 2.6 : 2.4;
  if (d < minD && bossM.g.position.y < 2) { const pushDir = new V3(P.pos.x - B.pos.x, 0, P.pos.z - B.pos.z); if (pushDir.lengthSq() < .001) pushDir.set(0, 0, 1); pushDir.setLength(minD); P.pos.set(B.pos.x + pushDir.x, 0, B.pos.z + pushDir.z); }
  const r = Math.hypot(P.pos.x, P.pos.z); if (r > ARENA_R) P.pos.multiplyScalar(ARENA_R / r);
  // 動畫
  m.g.position.set(P.pos.x, 0, P.pos.z); m.g.rotation.y = P.face;
  P.runT += moving ? dt * 13 : 0;
  const anim = P.hurtT > 0 ? 'hurt' : P.act ? P.act.anim : moving ? 'run' : 'idle';
  const p = P.act ? clamp(P.act.t / Math.max(.01, P.act.hits.length && P.act.hits[0].t ? P.act.hits[0].t * 1.6 : P.act.dur), 0, 1) : 0;
  const sw = Math.sin(P.runT), ease = 1 - Math.pow(1 - p, 3);
  let lx = 0, rx = 0, la = 0, ra = 0, raz = 0, tw = 0, lean = 0, spinY = 0;
  if (anim === 'run') { lx = sw * .8; rx = -sw * .8; la = -sw * .7; ra = sw * .5 - .3; lean = .18; }
  else if (anim === 'idle') { ra = -.2 + Math.sin(G.t * 2) * .05; la = Math.sin(G.t * 2) * .05; }
  else if (anim === 'slashR') { ra = lerp(-1.6, -.6, ease); raz = lerp(1.4, -1.2, ease); tw = lerp(.7, -.6, ease); lx = .3; rx = -.3; }
  else if (anim === 'slashL') { ra = lerp(-1.6, -.6, ease); raz = lerp(-1.2, 1.2, ease); tw = lerp(-.6, .7, ease); lx = -.3; rx = .3; }
  else if (anim === 'over') { ra = lerp(-3, -.3, ease); la = lerp(-3, -.3, ease); lean = lerp(-.2, .35, ease); lx = .5; rx = -.4; }
  else if (anim === 'thrust') { ra = -1.57; lean = .5; lx = .7; rx = -.6; }
  else if (anim === 'spin') { ra = -1.5; raz = 1.3; spinY = P.act.t * 22; }
  else if (anim === 'iai') { const h = P.act.hits[0].t, c = P.act.t < h ? 0 : clamp((P.act.t - h) / .12, 0, 1); ra = lerp(-.5, -1.6, c); raz = lerp(-1.1, 1.3, c); la = -.5; tw = lerp(-.8, .7, c); lean = lerp(.4, .15, c); lx = -.5; rx = .6; } // 居合：壓低蓄力後一閃
  else if (anim === 'guard') { ra = -1.2; la = -1.2; lean = -.1; }
  else if (anim === 'dodge') { lean = .7; lx = -.8; rx = .8; la = .6; ra = .6; }
  else if (anim === 'hurt') { lean = -.4; la = .4; ra = .4; }
  const k = Math.min(1, dt * 22);
  m.legL.rotation.x = lerp(m.legL.rotation.x, lx, k); m.legR.rotation.x = lerp(m.legR.rotation.x, rx, k);
  m.armL.rotation.x = lerp(m.armL.rotation.x, la, k); m.armR.rotation.x = lerp(m.armR.rotation.x, ra, k);
  m.armR.rotation.z = lerp(m.armR.rotation.z, raz, k);
  if (!spinY) m.torso.rotation.y = ((m.torso.rotation.y + Math.PI) % TAU + TAU) % TAU - Math.PI; // 迴旋斬結束後不要倒轉好幾圈
  m.torso.rotation.y = lerp(m.torso.rotation.y, tw + spinY, spinY ? 1 : k); m.torso.rotation.x = lerp(m.torso.rotation.x, lean, k);
  if (m.kneeL) { // 有膝蓋與手肘的模型
    const c = Math.cos(P.runT), run = anim === 'run', bent = anim === 'idle' ? .04 : .35;
    m.kneeL.rotation.x = lerp(m.kneeL.rotation.x, run ? .2 + 1.2 * Math.max(0, -c) : lx > 0 ? bent : bent * 1.4, k); m.kneeR.rotation.x = lerp(m.kneeR.rotation.x, run ? .2 + 1.2 * Math.max(0, c) : rx > 0 ? bent : bent * 1.4, k);
    m.elbowL.rotation.x = lerp(m.elbowL.rotation.x, run ? -1.1 : anim === 'idle' ? -.15 : -.7, k); m.elbowR.rotation.x = lerp(m.elbowR.rotation.x, run ? -1.1 : anim === 'guard' ? -1 : -.18, k);
    P.drawT = P.act && !P.act.dodge ? 1.2 : (P.drawT || 0) - dt; m.setDrawn(P.drawT > 0 && (!run || P.drawT > .9)); // 打完一會兒收刀
  }
  m.g.position.y = anim === 'run' ? Math.abs(sw) * .08 : 0;
  m.g.visible = true;
  if (P.act && P.act.dodge && P.act.t > .12 && !P.act.ghost2) { P.act.ghost2 = true; ghost(m, 0x9fe7ff); }
  const sway = Math.sin(G.t * 7), spd = moving || (P.act && (P.act.dodge || P.act.lunge)) ? 1 : 0;
  m.tails.forEach((t, i) => { const q = t.userData.k || 1; t.rotation.x = lerp(t.rotation.x, t.userData.base + (spd * .55 + sway * (.06 + spd * .1) * (i % 2 ? 1 : -1)) * q, Math.min(1, dt * 8)); });
  m.head.rotation.x = anim === 'idle' ? Math.sin(G.t * 2) * .03 : 0;
  updateTrail(m, !!(P.act && !P.act.dodge && /slash|over|spin|thrust|iai/.test(P.act.anim)));
}

/* ================= 鏡頭 ================= */
const camLook = new V3(0, 2, 0), camPos = new V3(0, 8, 20);
function updateCamera(dt) {
  let toB = new V3(B.pos.x - P.pos.x, 0, B.pos.z - P.pos.z);
  const d = toB.length(); if (d < .5) toB = dirOf(P.face); toB.normalize();
  const side = new V3(-toB.z, 0, toB.x);
  const dist = 8.6 + clamp(d * .12, 0, 2.5);
  const want = P.pos.clone().addScaledVector(toB, -dist).addScaledVector(side, 1.3); want.y = 5.2 + clamp(d * .05, 0, 1.5) + clamp((6 - d) * .2, 0, .8);
  camPos.lerp(want, Math.min(1, dt * 5));
  const look = P.pos.clone().lerp(B.pos, clamp(.35 - d * .005, .15, .4)); look.y = 2 + clamp((9 - d) * .14, 0, 1.1) + bossM.g.position.y * .25;
  camLook.lerp(look, Math.min(1, dt * 7));
  camera.position.copy(camPos);
  if (G.shake > 0) { camera.position.add(new V3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(G.shake * .35)); G.shake = Math.max(0, G.shake - dt * 2.2); }
  camera.lookAt(camLook);
  const tf = G.matrix > 0 ? 60 : 55; camera.fov = lerp(camera.fov, tf, dt * 6); camera.updateProjectionMatrix();
}

/* ================= 主迴圈 ================= */
function setPause(on) {
  if (on && MODE !== 'play') return;
  MODE = on ? 'pause' : 'play'; $('pause').classList.toggle('hidden', !on);
}
function startGame(diff) {
  DIFF = diff; reset(); MODE = 'play';
  $('title').classList.add('hidden'); $('end').classList.add('hidden'); $('pause').classList.add('hidden'); $('hud').classList.remove('hidden');
  G.hintStep = 0; sfx('switch');
  models.forEach((m, i) => { m.g.visible = i === 0; m.g.rotation.set(0, P.face, 0); });
  camera.fov = 55; camera.updateProjectionMatrix();
  $('touch').classList.toggle('hidden', !IS_TOUCH);
  if (IS_TOUCH && document.documentElement.requestFullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen().then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => { })).catch(() => { });
}
function toTitle() { MODE = 'title'; $('touch').classList.add('hidden'); $('pause').classList.add('hidden'); $('end').classList.add('hidden'); $('hud').classList.add('hidden'); $('title').classList.remove('hidden'); $('matrix').classList.remove('on'); }
function showEnd() {
  MODE = 'end'; $('hud').classList.add('hidden'); $('touch').classList.add('hidden'); touchAtk = false; $('matrix').classList.remove('on');
  const s = G.stats, t = G.t;
  let rank = 'C';
  if (G.win) { const score = (t < 100 ? 3 : t < 150 ? 2 : t < 210 ? 1 : 0) + (s.taken < 500 ? 3 : s.taken < 1200 ? 2 : s.taken < 2500 ? 1 : 0) + (s.perfect >= 5 ? 1 : 0) + (CH.every(c => c.alive) ? 1 : 0); rank = score >= 7 ? 'S' : score >= 5 ? 'A' : score >= 3 ? 'B' : 'C'; }
  $('endTitle').textContent = G.win ? `任務完成 · ${G.hard ? '困難' : '普通'}` : '任務失敗';
  const r = $('endRank'); r.textContent = G.win ? rank : '—'; r.style.color = { S: '#ffd84d', A: '#ff8fa0', B: '#7fc8ff', C: '#b0bccc' }[rank] || '#b0bccc';
  $('endStats').innerHTML = [['戰鬥時間', `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`], ['總輸出', s.dmg.toLocaleString()], ['承受傷害', s.taken.toLocaleString()],
    ['完美閃避', s.perfect + ' 次'], ['破防', s.breaks + ' 次'], ['存活隊員', CH.filter(c => c.alive).length + ' / 3'], ['Boss 剩餘', Math.round(B.hp / B.maxHp * 100) + '%']]
    .map(([a, b]) => `<span style="color:#8fa6c4">${a}</span><span>${b}</span>`).join('');
  $('end').classList.remove('hidden'); sfx(G.win ? 'win' : 'lose');
}
const HINTS = IS_TOUCH ? ['按住「攻」連段攻擊，打中會產生訊號球', '點下方的訊號球放技能 — 3 顆同色相連威力最大', '紅色預警填滿的瞬間按「閃」→ 觸發子彈時間', '按 ⇄ 或點左上隊員換人，登場會自動攻擊', ''] : ['按住 J 或滑鼠左鍵連段攻擊，打中會產生訊號球', '按 1 / 2 / 3 消耗對應顏色的球放技能 — 3 顆同色相連威力最大', '紅色預警填滿的瞬間按 K / 空白鍵閃避 → 觸發子彈時間', '按 Q / E 換隊友，登場時會自動發動登場攻擊', ''];
let last = performance.now();
function loop(now) { requestAnimationFrame(loop); frame(now); }
function frame(now) {
  fitView();
  let rdt = clamp((now - last) / 1000, 0, .05); last = now;
  if (MODE === 'play') {
    if (toastTimer > 0) { toastTimer -= rdt; if (toastTimer <= 0) $('toast').classList.remove('on'); }
    if (G.hintT > 0) { G.hintT -= rdt; if (G.hintT <= 0) hint(''); }
    else if (G.t > 2.5) hint(HINTS[Math.min(G.hintStep, 4)]);
    if (G.hintStep === 0 && orbs.length >= 5) G.hintStep = 1;
    if (G.hitstop > 0) { G.hitstop -= rdt; rdt = 0; }
    if (G.matrix > 0) { G.matrix -= rdt; if (G.matrix <= 0) G.matrix = 0; }
    $('matrix').classList.toggle('on', G.matrix > 0);
    if (!G.ended) G.t += rdt;
    updatePlayer(rdt);
    updateBoss(rdt);
    updateTells(rdt * (G.matrix > 0 ? .08 : 1) * (B.slowT > 0 ? .7 : 1));
    updateProjs(rdt);
    if (G.ended) { G.endT -= rdt; if (G.endT <= 0) showEnd(); }
    updateHud();
  }
  updateFx(MODE === 'pause' ? 0 : MODE === 'play' ? rdt : .016);
  updateDmgNums(MODE === 'pause' ? 0 : .016);
  // 漂浮粒子
  const da = dust.geometry.attributes.position.array; for (let i = 1; i < da.length; i += 3) { da[i] += .01; if (da[i] > 25) da[i] = 0; } dust.geometry.attributes.position.needsUpdate = true;
  if (MODE === 'title') { titleShowcase(now); if (B) bossM.g.position.set(0, 0, -6); }
  else if (MODE !== 'pause') updateCamera(Math.max(rdt, .016));
  edge.material.color.setHSL(.55 + (B && B.phase === 2 ? .45 : 0), 1, .55 + Math.sin(now / 400) * .08);
  emblem.rotation.z = now / 9000; corona.material.color.setHSL(.97, 1, .6 + Math.sin(now / 700) * .06);
  render();
}

$('btnNormal').onclick = () => startGame('normal');
$('btnHard').onclick = () => startGame('hard');
$('btnResume').onclick = () => setPause(false);
$('btnQuit').onclick = toTitle;
$('btnRetry').onclick = () => startGame(DIFF);
$('btnBack').onclick = toTitle;


/* ================= 觸控操作 ================= */
if (IS_TOUCH) document.body.classList.add('touch');
function trySwitchTo(i) { if (i === P.ci || !CH[i].alive) return; trySwitch((i - P.ci + 3) % 3 === 1 ? 1 : -1); }
{
  const zone = $('stickZone'), baseEl = $('stickBase'), knob = $('stickKnob');
  zone.addEventListener('pointerdown', e => {
    if (joy.id !== null) return; e.preventDefault(); joy.id = e.pointerId; joy.ox = e.clientX; joy.oy = e.clientY;
    baseEl.style.display = 'block'; baseEl.style.left = e.clientX + 'px'; baseEl.style.top = e.clientY + 'px';
  });
  addEventListener('pointermove', e => {
    if (e.pointerId !== joy.id) return;
    let dx = e.clientX - joy.ox, dy = e.clientY - joy.oy; const r = Math.hypot(dx, dy), R = 55;
    if (r > R) { dx *= R / r; dy *= R / r; }
    joy.x = dx / R; joy.y = dy / R; knob.style.transform = `translate(${dx}px,${dy}px)`;
  });
  const end = e => { if (e.pointerId !== joy.id) return; joy.id = null; joy.x = joy.y = 0; baseEl.style.display = 'none'; knob.style.transform = ''; };
  addEventListener('pointerup', end); addEventListener('pointercancel', end);
  const btn = (id, down, up) => {
    const el = $(id);
    el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); el.classList.add('on'); if (MODE === 'play' || id === 'tbMute') down(); });
    const off = () => { el.classList.remove('on'); up && up(); };
    el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('pointerleave', off);
  };
  btn('tbAtk', () => { touchAtk = true; tryAttack(); }, () => { touchAtk = false; });
  btn('tbDodge', tryDodge); btn('tbSw', () => trySwitch(1)); btn('tbUlt', tryUlt); btn('tbPause', () => setPause(true));
  btn('tbMute', () => { SND.muted = !SND.muted; localStorage.setItem('echo-mute', SND.muted ? '1' : '0'); $('tbMute').textContent = SND.muted ? '✕' : '♪'; });
  $('tbMute').textContent = SND.muted ? '✕' : '♪';
}
function checkOrient() {
  const bad = IS_TOUCH && innerHeight > innerWidth;
  $('rotate').classList.toggle('hidden', !bad);
  if (bad && MODE === 'play') setPause(true);
}
checkOrient();
function refreshQ() { $('btnQ').textContent = '畫質：' + (HQ ? '高（泛光特效）' : '省電'); }
$('btnQ').onclick = () => { HQ = !HQ; localStorage.setItem('echo-q', HQ ? 'hi' : 'lo'); buildPost(); refreshQ(); };
refreshQ();

/* ================= 標題畫面角色展示 ================= */
const SHOW_POS = [new V3(-1.25, 0, 12.2), new V3(0, 0, 11.6), new V3(1.3, 0, 12.3)];
function titleShowcase(now) {
  const t = now / 1000, aspect = innerWidth / innerHeight;
  const camP = new V3(-2.1 + Math.sin(t * .3) * .15, 1.3, 17.6), look = new V3(-2.1, 1.05, 11.5);
  camera.position.copy(camP); camera.lookAt(look);
  if (camera.fov !== 50) { camera.fov = 50; camera.updateProjectionMatrix(); }
  models.forEach((m, i) => {
    const p = SHOW_POS[i]; m.g.visible = true; m.g.position.set(p.x + (aspect < 1.5 ? .2 : .35), 0, p.z);
    m.g.rotation.set(0, angTo(m.g.position, camP) + (i - 1) * .25, 0);
    const br = Math.sin(t * 2 + i);
    m.torso.rotation.set(.03 * br, 0, 0); m.head.rotation.set(.04 * br, Math.sin(t * .7 + i) * .15, 0);
    m.legL.rotation.set(0, 0, 0); m.legR.rotation.set(0, 0, 0);
    const pose = [[-.25, .1, -.5], [0, 0, 0], [-.4, -.2, .2]][i];
    m.armR.rotation.set(pose[0] + br * .03, 0, pose[2]); m.armL.rotation.set(pose[1] + br * .03, 0, 0);
    m.tails.forEach((tl, k) => tl.rotation.x = tl.userData.base + Math.sin(t * 2.5 + k) * .08 * (tl.userData.k || 1));
    if (m.kneeL) { m.setDrawn(false); m.kneeL.rotation.x = m.kneeR.rotation.x = 0; m.elbowL.rotation.x = m.elbowR.rotation.x = -.12; }
  });
}

reset(); B.state = 'idle'; bossM.g.position.y = 0; bossPoseSet('idle'); models[0].g.visible = false;
requestAnimationFrame(loop);
window.ECHO = { sim(sec) { for (let i = 0; i < sec * 60; i++) frame(last + 1000 / 60); last = performance.now(); }, get G() { return G; }, get P() { return P; }, get B() { return B; }, get CH() { return CH; }, get orbs() { return orbs; }, get tells() { return tells; }, inTell, addOrb, hitBoss, startGame };
