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
  addFx(m, life, f => { m.material.opacity = f * .5; m.scale.setScalar(1.15 - f * .15); });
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
const ROSTER = [
  { id: 'rin', name: '凜', title: '緋刃·突擊型', color: 0xff4060, css: '#ff4060', maxHp: 1400, speed: 7.8, skills: ['瞬影突刺', '迴旋斬', '破空斬'], ult: '千刃·緋櫻', desc: '高速連斬' },
  { id: 'vera', name: '薇拉', title: '蒼星·射擊型', color: 0x40b8ff, css: '#40b8ff', maxHp: 1100, speed: 7.6, skills: ['散射', '冰鎖彈', '穿甲狙擊'], ult: '軌道炮·極光', desc: '遠程雙槍、冰凍減速' },
  { id: 'gou', name: '鋼', title: '金壁·重裝型', color: 0xffc23d, css: '#ffc23d', maxHp: 2000, speed: 6.6, skills: ['震地', '堅壁', '重錘落'], ult: '不落堡壘', desc: '破防、護盾補血' },
  { id: 'ruby', name: '露比', title: '紅寶·荷官', color: 0xff5a86, css: '#ff5a86', maxHp: 1300, speed: 7.8, stand: 'vera' },
  { id: 'tang', name: '小棠', title: '翠葉·荷官', color: 0x58d8a4, css: '#58d8a4', maxHp: 1150, speed: 7.7, stand: 'rin' },
  { id: 'amber', name: '琥珀', title: '鎏金·荷官', color: 0xffb050, css: '#ffb050', maxHp: 1350, speed: 7.6, stand: 'vera' },
];
/* ---- 出戰隊伍：從 ROSTER 選三位，CHARS 就是目前這三位 ---- */
const CHARS = (() => { let t = (localStorage.getItem('echo-team') || '').split(','); if (new Set(t).size !== 3 || !t.every(x => ROSTER.some(c => c.id === x))) t = ['rin', 'vera', 'gou']; return t.map(x => ROSTER.find(c => c.id === x)); })();
/* ---- 扇子、弓的招式：裝上後取代角色原本的打法 ---- */
const KITS = { fan: { skills: ['飛燕扇', '旋風舞', '烈風破'], ult: '千華·狂嵐', desc: '扇舞、大範圍風刃' }, bow: { skills: ['散華矢', '縛影矢', '貫星箭'], ult: '天穹·箭雨', desc: '遠程弓箭、減速' } };
const kindOf = i => models[i].char.kind || CHARS[i].id, infoOf = i => Object.assign({}, CHARS[i], KITS[models[i].char.kind]);
/* ---- 卡通渲染材質、描邊、臉部貼圖 ---- */
const toonGrad = (() => { const d = new Uint8Array([70, 70, 70, 255, 150, 150, 150, 255, 215, 215, 215, 255]); const t = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; })();
const toon = (color, o = {}) => new THREE.MeshToonMaterial(Object.assign({ color, gradientMap: toonGrad }, o));
const glowMat = c => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
const OUTLINE = new THREE.MeshBasicMaterial({ color: 0x0b0c14, side: THREE.BackSide });
function rbox(w, h, d, r) {
  r = Math.min(r, w / 2 - .001, h / 2 - .001, d / 2 - .001);
  const g = new THREE.BoxGeometry(w, h, d, 4, 4, 4), p = g.attributes.position, v = new V3(), c = new V3(), ix = w / 2 - r, iy = h / 2 - r, iz = d / 2 - r;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); c.set(clamp(v.x, -ix, ix), clamp(v.y, -iy, iy), clamp(v.z, -iz, iz));
    v.sub(c); if (v.lengthSq() > 0) v.setLength(r); v.add(c); p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals(); return g;
}
/* ---- 角色模型在 js/rin.js、js/vera.js、js/gou.js，BOSS 在 js/bear.js ---- */
const makeChar = (def, skin) => ({ rin: makeRin, vera: makeVera, gou: makeGou, ruby: makeRuby, amber: makeRuby }[def.id] || makeDealer)(def, skin);
/* ---- 服裝：第一次換上時才建立模型，之後留著重複用；選擇記在瀏覽器裡 ---- */
const SKINS = { rin: [['base', '緋刃戰鬥服'], ['sailor', '水手服']], vera: [['base', '蒼星風衣'], ['miko', '巫女服']], gou: [['base', '重裝工作服']], ruby: [['base', '黑西裝 Luxe'], ['noir', '黑西裝 Noir']], tang: [['base', '立領背心']], amber: [['base', '鎏金織錦背心']] };
const skinOf = id => { const s = localStorage.getItem('echo-skin-' + id); return SKINS[id].some(x => x[0] === s) ? s : 'base'; };
const wardrobe = {};
// 貼圖是非同步解碼的：還沒好之前先不顯示，免得閃一下全黑
function texReady(m) {
  if (m.texOK) return true; let ok = true;
  m.g.traverse(o => { for (const t of [].concat(o.material || [])) if (t.map && !(t.map.image && (t.map.image.width || t.map.image.videoWidth))) ok = false; });
  return m.texOK = ok;
}
/* ---- 染色：每套衣服的分區 [代號, 名稱, 貼圖分區, 原色]；選好的顏色記在瀏覽器裡 ---- */
const DYES = {
  'rin/sailor': [['top', '上衣', 0, '#faf9fc'], ['collar', '領子袖口', 1, '#262c4e'], ['skirt', '裙子', 3, '#262c4e'], ['scarf', '領巾', null, '#d42c3c'], ['sock', '襪子', 2, '#2c2a34']],
  'vera/miko': [['kosode', '白衣', 0, '#faf9fc'], ['hakama', '袴裙', 1, '#b8202c'], ['cord', '結與繩飾', 2, '#d42c3c']]
};
let dyeSave = {}; try { dyeSave = JSON.parse(localStorage.getItem('echo-dye')) || {}; } catch (e) { dyeSave = {}; }
const dyeOf = (key, r) => { const h = dyeSave[key] && dyeSave[key][r]; return /^#[0-9a-f]{6}$/i.test(h || '') ? h : null; };
function applyDye(m, key) { for (const [r, , idx] of DYES[key] || []) m.char.dye(idx, r, dyeOf(key, r)); }
function setDye(key, r, hex) { const d = dyeSave[key] || (dyeSave[key] = {}); if (hex) d[r] = hex; else delete d[r]; localStorage.setItem('echo-dye', JSON.stringify(dyeSave)); if (wardrobe[key]) applyDye(wardrobe[key], key); }
/* ---- 髮型與武器：跟服裝分開選，換衣服時一起帶過去 ---- */
const PART = { hair: ['echo-hair-', HAIRS], wpn: ['echo-wpn-', WEAPONS] };
const partOf = (id, k) => { const v = localStorage.getItem(PART[k][0] + id), L = PART[k][1][id]; return L.some(x => x[0] === v) ? v : 'base'; };
function wearParts(m, id) { for (const k in PART) m.char.setPart(k, partOf(id, k)); }
function wear(def, skin) { // 換裝；這名角色若在隊伍裡，隊伍用的模型也一起換
  const key = def.id + '/' + skin, n = CHARS.indexOf(def), old = models && models[n]; localStorage.setItem('echo-skin-' + def.id, skin);
  const m = wardrobe[key] || (wardrobe[key] = makeChar(def, skin)); m.skin = skin; applyDye(m, key); wearParts(m, def.id); if (old && old !== m) hideModel(old); if (models && n >= 0) models[n] = m; return m;
}
const hideModel = m => { m.g.visible = false; m.trail.pts.length = 0; m.trail.mesh.visible = false; }, dress = (i, skin) => wear(CHARS[i], skin);

/* ---- 武器拖尾與殘影 ---- */
const TRAIL_N = 57; // 每幀 4 段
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
  const tr = m.trail; if (tr.act !== P.actN) { tr.act = P.actN; tr.pts.length = 0; } // 新的一刀不要接到上一刀
  if (active) { const a = new V3(), b = new V3(), o = m.char && m.char.trailO || m; o.tip.getWorldPosition(a); o.base.getWorldPosition(b);
    const p1 = tr.pts[0], p0 = tr.pts[4] || p1; if (p1) for (let i = 1; i < 4; i++) { const t = i / 4, t2 = t * t, t3 = t2 * t, h = (x0, x1, x2) => x1.clone().multiplyScalar(2 * t3 - 3 * t2 + 1).addScaledVector(x2, 3 * t2 - 2 * t3).addScaledVector(x2.clone().sub(x0).multiplyScalar(.5), t3 - 2 * t2 + t).addScaledVector(x2.clone().sub(x1), t3 - t2); tr.pts.unshift([h(p0[0], p1[0], a), h(p0[1], p1[1], b)]); } // 補中間點，快刀的刀光才是弧線
    tr.pts.unshift([a, b]); if (tr.pts.length > TRAIL_N) tr.pts.length = TRAIL_N; }
  else if (tr.pts.length) tr.pts.length = Math.max(0, tr.pts.length - 8);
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
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .45, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), c = m.snapshot ? m.snapshot(mat) : m.g.clone(true);
  if (!m.snapshot) c.traverse(o => { if (o.isMesh) { o.material = mat; o.castShadow = false; if (o.userData.outline) o.visible = false; } });
  c.visible = true; c.material = mat;
  addFx(c, .32, f => { mat.opacity = f * .45; });
}

/* ================= 狀態 ================= */
let MODE = 'title', DIFF = 'normal';
const ORB_MAX = 8, ORB_CLS = ['r', 'b', 'y'], ORB_HEX = [0xff3050, 0x2fa8ff, 0xffbf1f];
let G, P, B, CH, orbs, tells, projs, models, bossM;
models = CHARS.map((c, i) => dress(i, skinOf(c.id)));
bossM = makeBoss();

function reset() {
  for (const t of (tells || [])) removeTell(t);
  for (const p of (projs || [])) scene.remove(p.obj);
  for (const e of fx) scene.remove(e.obj); fx.length = 0;
  dnums.forEach(d => d.el.remove()); dnums.length = 0;
  tells = []; projs = []; orbs = [0, 1, 2]; if (CINE) endCineFx();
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
  setCoreColor(BEAR_AMBER);
  camera.position.set(0, 8, 20);
  camLook.set(0, 2, 0);
  $('bossphase').textContent = '第一階段';
  buildHud(); renderOrbs();
}
function setCoreColor(c) { bossM.trail.color.setHex(c); bossM.glow.color.setHex(c); bossM.glow.emissive.setHex(c); bossM.light.color.setHex(c); }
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
  const d = infoOf(P.ci), cols = ['#ff3050', '#2fa8ff', '#ffbf1f'];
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
  if (o.missile) { o.mis = makeBee(1.7); o.side = tells.length % 2 ? 1 : -1; bossM[o.side > 0 ? 'armR' : 'armL'].getWorldPosition(o.from = new V3()); o.from.y += .7; scene.add(o.mis); }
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
      if (o.mis) { // 機械蜜蜂：從肩砲飛出、繞高再俯衝
        const q = p * p * (3 - 2 * p), at = k => new V3(lerp(o.from.x, o.pos.x, k), lerp(o.from.y, .4, k * k) + Math.sin(k * Math.PI) * 4.5, lerp(o.from.z, o.pos.z, k)); o.mis.position.copy(at(q)); o.mis.lookAt(at(Math.min(1.02, q + .03))); o.mis.userData.flap(o.t);
      }
      if (p >= 1) strike(o);
    } else {
      o.post -= dt;
      o.grp.children.forEach(c => c.material.opacity = Math.max(0, o.post / .2) * .5);
      if (o.post <= 0) { removeTell(o); tells.splice(i, 1); }
    }
  }
}
function strike(o) {
  o.struck = true; o.post = .2;
  o.fill.material.color.setHex(0xff8a50); o.fill.material.opacity = .5;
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
      onStrike: o => { bossPoseSet('sweepHit'); G.shake = .35; sfx('heavy'); slashFx(o.pos, o.a, 8.5, 0x9a4a0a, 2.5, 1.6, .25); spark(o.pos.clone().addScaledVector(dirOf(o.a), 5).setY(1.2), 0xffb040, 14, 12, .6); } });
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
        onStrike: o => { beamFx(o.pos, o.a, o.len, 2.4, 0x7a3c04, .45, 2.2); beamFx(o.pos, o.a, o.len, .9, 0xb08030, .35, 2.2); for (let i = 1; i < 7; i++) spark(o.pos.clone().addScaledVector(dirOf(o.a), i * 4).setY(.6), 0xffb040, 4, 7, .6); bossM.mouth.getWorldPosition(V_); flash(V_, 0xc07820, 4, .3); G.shake = .4; sfx('boom'); } });
      B.moveEnd = tele + 1; break;
    }
    case 'missiles': {
      bossPoseSet('missile'); const n = B.phase === 2 ? 7 : 5;
      for (let i = 0; i < n; i++) at(.3 + i * .22 * sp, () => {
        const c = P.pos.clone(); if (i > 0) c.add(new V3(rand(-4, 4), 0, rand(-4, 4))); c.setLength(Math.min(c.length(), ARENA_R));
        addTell({ shape: 'circle', pos: c, r: 2.7, tele: 1 * sp, dmg: 140, kb: 5, missile: true,
          onStrike: o => { sfx('boom'); G.shake = Math.max(G.shake, .25); spark(o.pos.clone().setY(.6), 0xff8a30, 14, 10, .7); shock(o.pos, 3.4, 0xff7030, .35); } });
        flash(tells[tells.length - 1].from, 0xffb040, 2.5);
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
    // aR（+x 手）拿戰錘；w = 手腕（0 錘頭朝上，1.55 錘頭順著手臂）；fl = 推進器火焰
    idle: { twist: 0, aLx: -.1, aLz: -.3, aRx: -.3, aRz: .5, pitch: .03, y: 0, eL: -.45, eR: -1.15, w: -.65, jaw: 0, hx: 0, fl: .4 },
    sweepWind: { twist: 1.15, aLx: -.5, aLz: -.5, aRx: -.9, aRz: 1.3, pitch: -.05, y: -.1, eL: -.8, eR: -.4, w: 1.2, jaw: .15, hx: 0, fl: .6 },
    sweepHit: { twist: -1.25, aLx: .2, aLz: -.8, aRx: -1.25, aRz: .5, pitch: .18, y: -.15, eL: -.4, eR: -.1, w: 1.5, jaw: .35, hx: 0, fl: .6 },
    slamWind: { twist: 0, aLx: -2.6, aLz: .35, aRx: -2.8, aRz: -.1, pitch: -.25, y: 0, eL: -.5, eR: -.5, w: .5, jaw: .3, hx: -.1, fl: 2.4 },
    slamHit: { twist: -.15, aLx: -.7, aLz: .3, aRx: -.78, aRz: -.1, pitch: .5, y: -.45, eL: -.3, eR: -.05, w: 1.5, jaw: .3, hx: -.3, fl: .3 },
    laser: { twist: 0, aLx: .5, aLz: -.8, aRx: .1, aRz: .8, pitch: .12, y: -.25, eL: -.7, eR: -1.4, w: -.6, jaw: .62, hx: -.12, fl: .8 },
    missile: { twist: 0, aLx: -.5, aLz: -1.0, aRx: -.3, aRz: 1.0, pitch: .3, y: -.2, eL: -1.2, eR: -1.5, w: -.6, jaw: .1, hx: -.25, fl: .3 },
    nova: { twist: 0, aLx: -.8, aLz: -.5, aRx: -.8, aRz: .5, pitch: .35, y: -.6, eL: -1.4, eR: -1.3, w: .1, jaw: .4, hx: .1, fl: 2 },
    broken: { twist: .2, aLx: -.5, aLz: -.1, aRx: -.4, aRz: .2, pitch: .6, y: -1.0, eL: -.3, eR: -.2, w: 1.3, jaw: .2, hx: .35, fl: 0 },
    roar: { twist: 0, aLx: -1.1, aLz: -1.4, aRx: -1.0, aRz: 1.5, pitch: -.3, y: 0, eL: -.9, eR: -.9, w: .1, jaw: .7, hx: -.35, fl: 1.6 },
    stagger: { twist: -.15, aLx: -.2, aLz: -1.1, aRx: .1, aRz: 1.1, pitch: -.35, y: -.1, eL: -.6, eR: -.6, w: .4, jaw: .55, hx: -.3, fl: .1 },
    dead: { twist: .3, aLx: .3, aLz: -.5, aRx: .2, aRz: .6, pitch: 1.0, y: -1.2, eL: -.2, eR: -.2, w: 1.4, jaw: .3, hx: .3, fl: 0 },
  };
  B.poseName = name; B.poseTarget = P_[name];
}
function poseBoss(dt, rdt, walking, fast) { // 姿勢插值與機件動畫（大招演出時也會用到）
  const m = bossM, tgt = B.poseTarget || {}, k = 1 - Math.exp(-dt * (fast ? 16 : 7)), pz = m.pose, rage = B.phase === 2;
  for (const key in tgt) pz[key] = lerp(pz[key], tgt[key], k);
  B.walkT += walking ? dt * 5 : 0;
  const w = Math.sin(B.walkT), c = Math.cos(B.walkT), br = B.state === 'idle' ? Math.sin(G.t * 1.8) : 0, crouch = clamp(-pz.y, 0, 1.1);
  m.torso.rotation.set(pz.pitch + br * .015, pz.twist + (walking ? w * .08 : 0), walking ? w * .05 : 0);
  m.armL.rotation.set(pz.aLx + br * .05 + (walking ? w * .25 : 0), 0, pz.aLz); m.armR.rotation.set(pz.aRx + (walking ? -w * .12 : 0), 0, pz.aRz);
  m.elbowL.rotation.x = pz.eL; m.elbowR.rotation.x = pz.eR; m.wrist.rotation.x = pz.w;
  m.head.rotation.x = pz.hx + br * .03; m.jaw.rotation.x = pz.jaw; m.maw.scale.setScalar(Math.max(.01, pz.jaw > .5 ? pz.jaw * 1.5 : .01));
  m.body.position.y = pz.y + (walking ? Math.abs(w) * .12 : 0);
  const air = m.g.position.y > .5 && B.state !== 'intro' ? .5 : 0; // 腿：蹲下時彎膝
  m.legL.rotation.x = -crouch * .75 - air + (walking ? w * .5 : 0); m.legR.rotation.x = -crouch * .75 + air * .4 + (walking ? -w * .5 : 0);
  m.kneeL.rotation.x = crouch * 1.35 + air * 1.6 + (walking ? Math.max(0, c) * .6 : 0); m.kneeR.rotation.x = crouch * 1.35 + air + (walking ? Math.max(0, -c) * .6 : 0);
  m.cape.rotation.x = .04 + Math.sin(G.t * 3) * .03 + (walking ? .12 : 0) - Math.min(0, pz.pitch) * .5 + (m.g.position.y > .5 ? .5 : 0);
  m.flames.forEach((f, i) => { const l = pz.fl * (rage ? 1.5 : 1) * (.85 + Math.sin(G.t * 47 + i * 2) * .15); f.visible = l > .05; f.scale.set(.8 + l * .15, Math.max(.01, l), .8 + l * .15); });
  m.bees.forEach((b, i) => { b.visible = B.state !== 'dead' && i < (rage ? 6 : 3); const a = now2 * (1.1 + i * .13) + i * 2.1, r = 2.7 + Math.sin(now2 * 1.7 + i) * .35; b.position.set(Math.sin(a) * r, 4.2 + Math.sin(now2 * 2.3 + i * 1.7) * .9, Math.cos(a) * r); b.rotation.y = a + Math.PI / 2; b.userData.flap(now2 + i); });
  now2 += rdt;
  m.g.position.x = B.pos.x; m.g.position.z = B.pos.z; m.g.rotation.y = B.face;
  B.flash = Math.max(0, B.flash - rdt);
  const charge = B.state === 'attack' && /laser|nova|cross/.test(B.move) ? 2 + Math.sin(G.t * 30) : 0;
  m.glow.emissiveIntensity = (B.state === 'broken' ? .5 + Math.max(0, Math.sin(G.t * 20)) * 1.2 : B.state === 'dead' ? .2 : 1.1) + B.flash * 12 + charge * .6;
  m.light.intensity = .35 + B.flash * 6 + charge * .6;
  updateTrail(m, B.state === 'attack' && /sweepHit|slamHit/.test(B.poseName) && Math.abs(pz.twist - tgt.twist) + Math.abs(pz.aRx - tgt.aRx) > .12);
  if (B.state === 'broken' && Math.random() < rdt * 14) { m.head.getWorldPosition(V_); V_.x += rand(-1.2, 1.2); V_.z += rand(-1.2, 1.2); V_.y += rand(-2, .5); const sm = flash(V_, 0x8a7a70, 1.6, .8); }
}
let now2 = 0; const V_ = new V3();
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
      if (p >= 1 && !B.landed) { B.landed = true; G.shake = 1; sfx('boom'); shock(B.pos, 12, BEAR_AMBER, .7); spark(B.pos.clone().setY(.5), 0xffc060, 30, 16, .9, .6); toast('蝕核守衛 · 赫爾德', '#ff6070', '擊破它！'); bossPoseSet('roar'); }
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
  poseBoss(dt, rdt, walking, B.state === 'attack');
  if (B.state === 'dead') bossM.g.position.y = lerp(bossM.g.position.y, -.2, rdt * 2);
}
function hitBoss(dmg, brk, o = {}) {
  if (B.state === 'dead' || B.state === 'intro') return false;
  let mul = B.state === 'broken' ? 1.5 : 1;
  if (B.state === 'roar') mul = .1;
  const crit = Math.random() < (o.crit || .12);
  const d = Math.round(dmg * mul * (crit ? 1.6 : 1) * rand(.94, 1.06));
  B.hp -= d; G.stats.dmg += d;
  const hp = o.at ? o.at.clone().add(new V3(0, .6, 0)) : B.pos.clone().setY(2.5 + rand(0, 2) + bossM.g.position.y);
  dmgNum(hp, d, crit ? 'crit' : (B.state === 'broken' ? 'brk' : ''));
  const contact = o.at ? o.at.clone() : B.pos.clone().addScaledVector(new V3(P.pos.x - B.pos.x, 0, P.pos.z - B.pos.z).normalize(), 1.6).setY(2.2 + rand(0, 1.5));
  spark(contact, o.color || cur().def.color, o.heavy ? 18 : 8, o.heavy ? 14 : 9, o.heavy ? .8 : .5);
  flash(contact, 0xffffff, o.heavy ? 3 : 1.6, .1);
  B.flash = .06;
  G.hitstop = Math.max(G.hitstop, o.heavy ? .085 : (o.proj ? 0 : .035));
  G.shake = Math.max(G.shake, o.heavy ? .3 : .08);
  sfx(o.heavy ? 'heavy' : 'hit');
  cur().energy = Math.min(100, cur().energy + (o.en || 1));
  if (B.state !== 'broken' && B.state !== 'roar' && brk) B.brk -= brk;
  if (!CINE) bossCheck();
  return true;
}
function bossCheck() {
  if (B.state !== 'broken' && B.state !== 'roar') {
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
    bossPoseSet('roar'); setCoreColor(BEAR_RAGE); G.shake = 1;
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
}

/* ================= 玩家動作 ================= */
const MULT = [1, 2.2, 3.8];
const mh = (t, dmg, brk, ex = {}) => Object.assign({ t, dmg, brk, range: 3.1, arc: 2.4 }, ex);
function normalAtk(id, n) {
  if (id === 'fan') return [
    { dur: .36, cancel: .24, anim: 'slashR', lunge: [.02, .14, 1.2], hits: [mh(.12, 52, 2.4, { range: 3.9 })] },
    { dur: .36, cancel: .24, anim: 'slashL', lunge: [.02, .14, 1.2], hits: [mh(.12, 56, 2.4, { range: 3.9, orb: 1 })] },
    { dur: .5, cancel: .36, anim: 'spin', hits: [mh(.12, 42, 2, { range: 4.2, arc: TAU, fx: 'spin' }), mh(.28, 42, 2, { range: 4.2, arc: TAU, fx: 'spin' })] },
    { dur: .58, cancel: .42, anim: 'over', hits: [mh(.24, 70, 4, { range: 4, orb: 1 }), { t: .26, proj: { dmg: 60, brk: 3, speed: 30, size: 1.8 } }] },
  ][n % 4];
  if (id === 'bow') {
    const s = (orb, o) => ({ dur: .4, cancel: .27, anim: 'bow', hits: [{ t: .14, proj: Object.assign({ dmg: 62, brk: 2.2, orb, speed: 48 }, o) }] });
    return [s(0), s(1), s(0), { dur: .5, cancel: .36, anim: 'bow', hits: [-1, 0, 1].map(k => ({ t: .2, proj: { dmg: 46, brk: 2, speed: 46, spread: k * .1, orb: k === 0 } })) }][n % 4];
  }
  if (id === 'rin') return [
    { dur: .34, cancel: .22, anim: 'slashR', lunge: [.02, .14, 1.4], hits: [mh(.11, 55, 2.5)] },
    { dur: .34, cancel: .22, anim: 'slashL', lunge: [.02, .14, 1.4], hits: [mh(.11, 60, 2.5, { orb: 1 })] },
    { dur: .42, cancel: .3, anim: 'slashR', hits: [mh(.1, 40, 2), mh(.22, 48, 2)] },
    { dur: .6, cancel: .44, anim: 'over', lunge: [.08, .24, 2.6], hits: [mh(.25, 125, 7, { heavy: 1, orb: 1, range: 3.6 })] },
  ][n % 4];
  if (id === 'vera') {
    const shot = (orb, dmg = 36) => ({ dur: .24, cancel: .15, anim: 'shoot', hits: [{ t: .06, proj: { dmg, brk: 1.2, orb, speed: 42, gun: orb } }] });
    return [shot(0), shot(1), shot(0), shot(1), { dur: .42, cancel: .3, anim: 'shoot', hits: [{ t: .08, proj: { dmg: 50, brk: 2, speed: 42, gun: 0 } }, { t: .18, proj: { dmg: 50, brk: 2, speed: 42, gun: 1 } }] }][n % 5];
  }
  return [
    { dur: .55, cancel: .4, anim: 'slashR', hits: [mh(.25, 85, 4, { range: 3.4 })] },
    { dur: .55, cancel: .4, anim: 'slashL', hits: [mh(.25, 95, 4, { range: 3.4, orb: 1 })] },
    { dur: .8, cancel: .6, anim: 'over', lunge: [.1, .35, 1.6], hits: [mh(.4, 175, 10, { range: 3.8, heavy: 1, orb: 1 })], onHit: () => shock(P.pos.clone().addScaledVector(dirOf(P.face), 2), 3, 0xffc23d, .3) },
  ][n % 3];
}
function skillAct(id, color, lvl) {
  const m = MULT[lvl - 1], big = lvl === 3;
  if (id === 'fan') {
    if (color === 0) { const n = big ? 3 : 2; return { dur: .5, cancel: .38, anim: 'slashR', hits: Array.from({ length: n }, (_, i) => ({ t: .12 + i * .07, proj: { dmg: 270 / n * m, brk: 9 / n * m, speed: 32, spread: (i - (n - 1) / 2) * .22, size: 2.1 } })) }; }
    if (color === 1) return { dur: .66, cancel: .52, anim: 'spin', iframe: .3, hits: [.1, .24, .38, .52].map(t => mh(t, 48 * m, 2.4 * m, { range: 5, arc: TAU, fx: 'spin' })) };
    return { dur: .78, cancel: .62, anim: 'over', lunge: [.1, .3, 1.5], hits: [mh(.36, 170 * m, 11 * m, { range: 5, arc: 2.4, heavy: 1, fx: 'wave' }), { t: .38, proj: { dmg: 70 * m, brk: 3 * m, speed: 30, size: 2.6 } }] };
  }
  if (id === 'bow') {
    if (color === 0) { const n = big ? 7 : 5; return { dur: .5, cancel: .38, anim: 'bow', hits: Array.from({ length: n }, (_, i) => ({ t: .16, proj: { dmg: 56 * m, brk: 2 * m, speed: 42, spread: (i - (n - 1) / 2) * .12 } })) }; }
    if (color === 1) return { dur: .5, cancel: .38, anim: 'bow', hits: [{ t: .18, proj: { dmg: 125 * m, brk: 5 * m, speed: 40, size: 1.8, color: 0xb79bff, slow: 1.5 + lvl * 1.2 } }] };
    return { dur: .86, cancel: .72, anim: 'bow', hits: [{ t: .54, proj: { dmg: 285 * m, brk: 12 * m, speed: 80, size: 2, color: 0xffe080, heavy: 1 } }] };
  }
  if (id === 'rin') {
    if (color === 0) return { dur: .5, cancel: .38, anim: 'thrust', iframe: .3, lunge: [0, .2, 9], hits: [mh(.18, 130 * m, 6 * m, { range: 3.4, arc: 3, heavy: big })],
      start: () => { const p = P.pos.clone().setY(1); for (let i = 0; i < 6; i++) flash(p.clone().addScaledVector(dirOf(P.face), i * 1.4), 0xff4060, 1.4, .25); } };
    if (color === 1) return { dur: .62, cancel: .5, anim: 'spin', hits: [.12, .28, .44].map(t => mh(t, 62 * m, 3 * m, { range: 4.3, arc: TAU, fx: 'spin' })) };
    return { dur: .78, cancel: .62, anim: 'over', lunge: [.1, .3, 2], hits: [mh(.36, 240 * m, 14 * m, { range: 4.6, arc: 2.2, heavy: 1, fx: 'wave' })] };
  }
  if (id === 'vera') {
    if (color === 0) { const n = big ? 7 : 5; return { dur: .45, cancel: .34, anim: 'shoot', hits: Array.from({ length: n }, (_, i) => ({ t: .1, proj: { dmg: 55 * m, brk: 2 * m, speed: 38, spread: (i - (n - 1) / 2) * .13, size: 1.1, gun: i % 2 } })) }; }
    if (color === 1) return { dur: .45, cancel: .34, anim: 'shoot', hits: [{ t: .12, proj: { dmg: 120 * m, brk: 5 * m, speed: 34, size: 2, color: 0x9ff0ff, slow: 1.5 + lvl * 1.2, gun: 1 } }] };
    return { dur: .82, cancel: .7, anim: 'aim', hits: [{ t: .5, proj: { dmg: 280 * m, brk: 12 * m, speed: 75, size: 1.8, color: 0xffe080, heavy: 1, gun: 1 } }], start: () => { P.charge = .5; } };
  }
  if (color === 0) return { dur: .7, cancel: .55, anim: 'over', hits: [{ t: .34, aoe: 5.6, dmg: 130 * m, brk: 18 * m, heavy: 1, fx: 'quake' }] };
  if (color === 1) return { dur: .4, cancel: .3, anim: 'guard', hits: [{ t: .15, fn: () => {
    P.shield = Math.min(900, P.shield + 180 * m); const c = cur(), h = Math.round(c.def.maxHp * .04 * lvl);
    c.hp = Math.min(c.def.maxHp, c.hp + h); dmgNum(P.pos.clone().setY(2.4), '+' + h, 'heal'); shock(P.pos, 2.5, 0xffe27a, .4); flash(P.pos.clone().setY(1.2), 0xffe27a, 4, .35);
  } }] };
  return { dur: .9, cancel: .72, anim: 'over', lunge: [.15, .45, 3], hits: [mh(.5, 260 * m, 26 * m, { range: 4.2, arc: 2.2, heavy: 1, fx: 'quake' })] };
}
function entryAct(id) {
  if (id === 'fan') return { dur: .6, cancel: .46, anim: 'spin', iframe: .5, lunge: [.02, .3, 5], hits: [mh(.18, 110, 4, { range: 4.4, arc: TAU, fx: 'spin' }), mh(.36, 120, 5, { range: 4.4, arc: TAU, fx: 'spin', heavy: 1 })] };
  if (id === 'bow') return { dur: .55, cancel: .42, anim: 'bow', iframe: .5, hits: [-1, 0, 1].map(k => ({ t: .2, proj: { dmg: 75, brk: 3, speed: 48, spread: k * .08, size: 1.2 } })) };
  if (id === 'rin') return { dur: .45, cancel: .35, anim: 'thrust', iframe: .5, hits: [{ t: .02, fn: () => {
    const a = angTo(B.pos, P.pos) + rand(-.6, .6); P.pos.copy(B.pos).addScaledVector(dirOf(a), 3.4); P.face = angTo(P.pos, B.pos); flash(P.pos.clone().setY(1), 0xff4060, 3, .25);
  } }, mh(.18, 220, 8, { range: 3.6, arc: 3, heavy: 1 })] };
  if (id === 'vera') return { dur: .5, cancel: .38, anim: 'shoot', iframe: .5, hits: [0, .1, .2].map((t, i) => ({ t: .08 + t, proj: { dmg: 75, brk: 3, speed: 45, size: 1.2, gun: i % 2 } })) };
  return { dur: .75, cancel: .6, anim: 'over', iframe: .6, lunge: [.05, .4, 5], hits: [{ t: .42, aoe: 4.6, dmg: 240, brk: 18, heavy: 1, fx: 'quake' }] };
}
function startAct(a, lock = true) {
  P.act = Object.assign({ t: 0, fired: 0 }, a); P.actN = (P.actN || 0) % 9 + 1; P.act.hits = (a.hits || []).slice().sort((x, y) => x.t - y.t);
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
  const a = normalAtk(kindOf(P.ci), P.combo); a.normal = true;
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
  const d = infoOf(P.ci);
  orbFx(s, n, c, d.skills[c]);
  orbs.splice(s, n); renderOrbs();
  cur().energy = Math.min(100, cur().energy + [10, 22, 40][n - 1]);
  const a = skillAct(kindOf(P.ci), c, n);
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
  if (/intro|roar/.test(B.state)) return;
  c.energy = 0; startCine(kindOf(P.ci)); cutin(infoOf(P.ci).ult, c.def.css); sfx('ult');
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
  startAct(entryAct(kindOf(P.ci)));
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
  if (MODE === 'play' && CINE && ['r', 'enter', 'escape'].includes(k)) { skipCine(); return; }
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
const boltGeo = (() => { const g = new THREE.CylinderGeometry(.05, .02, 1.1, 8); g.rotateX(Math.PI / 2); return g; })(); // 能量彈：細長光束
function fireHit(h) {
  const a = P.act, id = cur().def.id, col = cur().def.color;
  if (h.fn) { h.fn(); return; }
  const fwd = dirOf(P.face);
  if (h.proj) {
    const pr = h.proj, ang = P.face + (pr.spread || 0) + (flat(P.pos, B.pos) < 30 ? 0 : 0);
    const color = pr.color || col, s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, blending: THREE.AdditiveBlending, depthWrite: false }));
    s.scale.setScalar(.6 * (pr.size || 1));
    const core = new THREE.Mesh(boltGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).lerp(new THREE.Color(0xffffff), .65), toneMapped: false })); core.scale.setScalar(pr.size || 1);
    const obj = new THREE.Group(), tl = models[P.ci].char.tipsO || (models[P.ci].char.kind ? null : models[P.ci].tips), tp = tl && tl[pr.gun || 0]; obj.add(s, core);
    if (tp) { tp.getWorldPosition(obj.position); obj.position.y = clamp(obj.position.y, 1.1, 1.8); } else obj.position.copy(P.pos).addScaledVector(fwd, .7).setY(1.35);
    obj.rotation.y = ang; scene.add(obj);
    projs.push({ obj, vel: dirOf(ang).multiplyScalar(pr.speed), life: 1.2, pr, color });
    flash(obj.position, 0xffffff, .35, .05); flash(obj.position, color, .85, .08); sfx(pr.heavy ? 'heavy' : 'shoot'); P.recoil = pr.heavy ? 1 : .55;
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
    p.obj.position.addScaledVector(p.vel, dt); p.obj.rotation.y = Math.atan2(p.vel.x, p.vel.z);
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
  m.g.position.set(P.pos.x, 0, P.pos.z); m.g.rotation.y = P.face; m.char.hip = null; m.char.flat = 0; m.legL.rotation.z = m.legR.rotation.z = 0;
  P.runT += moving ? dt * 13 : 0;
  const anim = P.hurtT > 0 ? 'hurt' : P.act ? P.act.anim : moving ? 'run' : 'idle';
  const p = P.act ? clamp(P.act.t / Math.max(.01, P.act.hits.length && P.act.hits[0].t ? P.act.hits[0].t * 1.6 : P.act.dur), 0, 1) : 0;
  const sw = Math.sin(P.runT), ease = 1 - Math.pow(1 - p, 3);
  let lx = 0, rx = 0, la = 0, ra = 0, raz = 0, laz = 0, tw = 0, lean = 0, spinY = 0, el = null, er = null, aimK = 0;
  const gou = c.def.id === 'gou'; P.recoil = Math.max(0, (P.recoil || 0) - dt * 6);
  if (anim === 'shoot' || anim === 'aim') { ra = la = -1.5 - P.recoil * .22; laz = .1; raz = -.1; tw = 0; lean = anim === 'aim' ? .12 : .05; lx = -.35; rx = .4; el = er = -.06; aimK = 1; if (anim === 'aim' && P.act.t < P.act.hits[0].t) { la = -1.35; laz = .55; el = -.5; if (Math.random() < dt * 25) { m.tips[1].getWorldPosition(V_); flash(V_, 0x9a7020, .4 + P.act.t * 1.6, .12); } } }
  else if (anim === 'bow') { tw = -.85; lx = -.35; rx = .4; lean = .02; }
  else if (anim === 'run') { lx = sw * .8; rx = -sw * .8; la = -sw * .7; ra = sw * .5 - .3; lean = .18; }
  else if (anim === 'idle') { ra = -.2 + Math.sin(G.t * 2) * .05; la = Math.sin(G.t * 2) * .05; }
  else if (anim === 'slashR') { ra = lerp(-1.6, -.6, ease); raz = lerp(1.4, -1.2, ease); tw = lerp(.7, -.6, ease); lx = .3; rx = -.3; }
  else if (anim === 'slashL') { ra = lerp(-1.6, -.6, ease); raz = lerp(-1.2, 1.2, ease); tw = lerp(-.6, .7, ease); lx = -.3; rx = .3; }
  else if (anim === 'over') { ra = lerp(-3, -.3, ease); la = lerp(-3, -.3, ease); lean = lerp(-.2, .35, ease); lx = .5; rx = -.4; }
  else if (anim === 'thrust') { ra = -1.57; lean = .5; lx = .7; rx = -.6; }
  else if (anim === 'spin') { ra = -1.5; raz = 1.3; spinY = P.act.t * 22; }
  else if (anim === 'guard') { ra = -1.2; la = -1.2; lean = -.1; }
  else if (anim === 'dodge') { lean = .7; lx = -.8; rx = .8; la = .6; ra = .6; }
  else if (anim === 'hurt') { lean = -.4; la = .4; ra = .4; }
  let bk = null; if (anim === 'idle' && P.drawT > 0) { const g = m.char.legs(.2, -.2, .06); lx = g[0][0]; rx = g[1][0]; bk = [g[0][1], g[1][1]]; }
  const k = Math.min(1, dt * 22);
  m.legL.rotation.x = lerp(m.legL.rotation.x, lx, k); m.legR.rotation.x = lerp(m.legR.rotation.x, rx, k);
  m.armL.rotation.x = lerp(m.armL.rotation.x, la, k); m.armR.rotation.x = lerp(m.armR.rotation.x, ra, k);
  m.armR.rotation.z = lerp(m.armR.rotation.z, raz, k); m.armL.rotation.z = lerp(m.armL.rotation.z, laz, k);
  if (gou && /slash|over|spin/.test(anim)) { laz = .55; la = anim === 'over' ? la : ra * .8; el = -.5; m.armL.rotation.z = lerp(m.armL.rotation.z, laz, k); } // 雙手握錘
  m.spL.rotation.z = lerp(m.spL.rotation.z, -m.spread * (1 - aimK), k); m.spR.rotation.z = lerp(m.spR.rotation.z, m.spread * (1 - aimK), k);
  if (!spinY) m.torso.rotation.y = ((m.torso.rotation.y + Math.PI) % TAU + TAU) % TAU - Math.PI; // 迴旋斬結束後不要倒轉好幾圈
  m.torso.rotation.y = lerp(m.torso.rotation.y, tw + spinY, spinY ? 1 : k); m.torso.rotation.x = lerp(m.torso.rotation.x, lean, k);
  {
    const c = Math.cos(P.runT), run = anim === 'run', bent = anim === 'idle' ? .04 : .35;
    m.kneeL.rotation.x = lerp(m.kneeL.rotation.x, bk ? bk[0] : run ? .2 + 1.2 * Math.max(0, -c) : lx > 0 ? bent : bent * 1.4, k); m.kneeR.rotation.x = lerp(m.kneeR.rotation.x, bk ? bk[1] : run ? .2 + 1.2 * Math.max(0, c) : rx > 0 ? bent : bent * 1.4, k);
    m.elbowL.rotation.x = lerp(m.elbowL.rotation.x, el !== null ? el : run ? -1.1 : anim === 'idle' ? -.15 : -.7, k); m.elbowR.rotation.x = lerp(m.elbowR.rotation.x, er !== null ? er : run ? -1.1 : anim === 'guard' ? -1 : -.18, k);
    P.drawT = P.act && !P.act.dodge ? 1.2 : (P.drawT || 0) - dt; m.setDrawn(P.drawT > 0 && (!run || P.drawT > .9)); // 打完一會兒收刀
  }
  { // 武器出鞘時由武器帶手；射擊、閃避、受擊維持原本的關節動作
    const kd = kindOf(P.ci), H = HOLD[kd], drawn = P.drawT > 0 && (anim !== 'run' || P.drawT > .9); let sp = null, rate = 26;
    m.char.draw = anim === 'bow' && P.act.t < P.act.hits[0].t ? 1 : 0; m.head.rotation.y = lerp(m.head.rotation.y, anim === 'bow' ? .85 : 0, k);
    if (drawn && anim === 'bow') { sp = H.fight; rate = 40; } else if (drawn && kd !== 'vera' && kd !== 'bow' && SWING[anim]) { sp = swingAt(anim, ease); if (kd === 'fan') delete sp.R; } else if (drawn && anim === 'idle') { sp = H.idle || H.fight; rate = 12; } else if (drawn && anim === 'run') { sp = H.run || null; rate = 14; }
    m.char.hold(sp, rate);
    const mo = motionFor(kd, anim, drawn, p, moving); if (mo) { if (mo.two && drawn) m.char.hold({ R: 'two' }, 40); else if (mo.up !== 0) m.char.hold(null, 40); m.char.play(mo); }
  }
  m.g.position.y = 0;
  m.g.visible = true;
  if (P.act && P.act.dodge && P.act.t > .12 && !P.act.ghost2) { P.act.ghost2 = true; ghost(m, 0x9fe7ff); }
  const sway = Math.sin(G.t * 7), spd = moving || (P.act && (P.act.dodge || P.act.lunge)) ? 1 : 0;
  m.tails.forEach((t, i) => { const q = t.userData.k || 1; t.rotation.x = lerp(t.rotation.x, t.userData.base + (spd * .55 + sway * (.06 + spd * .1) * (i % 2 ? 1 : -1)) * q, Math.min(1, dt * 8)); });
  m.head.rotation.x = anim === 'idle' ? Math.sin(G.t * 2) * .03 : 0;
  updateTrail(m, !!(P.act && !P.act.dodge && !/vera|bow/.test(kindOf(P.ci)) && /slash|over|spin|thrust/.test(P.act.anim) && P.act.t > (P.act.hits.length ? P.act.hits[0].t * .45 : 0)));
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
  if (SHOW.on) closeShow(); bossM.g.visible = true; DIFF = diff; reset(); MODE = 'play';
  $('title').classList.add('hidden'); $('end').classList.add('hidden'); $('pause').classList.add('hidden'); $('hud').classList.remove('hidden');
  G.hintStep = 0; sfx('switch');
  models.forEach((m, i) => { m.g.visible = i === 0; m.g.rotation.set(0, P.face, 0); });
  camera.fov = 55; camera.updateProjectionMatrix();
  $('touch').classList.toggle('hidden', !IS_TOUCH);
  if (IS_TOUCH && document.documentElement.requestFullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen().then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => { })).catch(() => { });
}
function toTitle() { MODE = 'title'; if (CINE) endCineFx(); $('touch').classList.add('hidden'); $('pause').classList.add('hidden'); $('end').classList.add('hidden'); $('hud').classList.add('hidden'); $('title').classList.remove('hidden'); $('matrix').classList.remove('on'); }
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
    if (G.hitstop > 0) { G.hitstop -= rdt; if (!CINE) rdt = 0; else rdt *= .25; }
    if (G.matrix > 0) { G.matrix -= rdt; if (G.matrix <= 0) G.matrix = 0; }
    $('matrix').classList.toggle('on', G.matrix > 0);
    if (!G.ended) G.t += rdt;
    if (CINE) updateCine(rdt);
    else {
    updatePlayer(rdt);
    updateBoss(rdt);
    updateTells(rdt * (G.matrix > 0 ? .08 : 1) * (B.slowT > 0 ? .7 : 1));
    updateProjs(rdt);
    }
    if (G.ended) { G.endT -= rdt; if (G.endT <= 0) showEnd(); }
    updateHud();
  }
  updateFx(MODE === 'pause' ? 0 : MODE === 'play' ? rdt : .016);
  updateDmgNums(MODE === 'pause' ? 0 : .016);
  // 漂浮粒子
  const da = dust.geometry.attributes.position.array; for (let i = 1; i < da.length; i += 3) { da[i] += .01; if (da[i] > 25) da[i] = 0; } dust.geometry.attributes.position.needsUpdate = true;
  if (MODE !== 'title') titleLight.intensity = 0;
  if (MODE === 'title') { titleShowcase(now); if (B) { B.poseTarget || bossPoseSet('idle'); poseBoss(.016, .016, false, false); bossM.g.position.set(0, 0, -6); } }
  else if (CINE) cineCamera(MODE === 'play' ? rdt : 0); else if (MODE !== 'pause') updateCamera(Math.max(rdt, .016));
  edge.material.color.setHSL(.55 + (B && B.phase === 2 ? .45 : 0), 1, .55 + Math.sin(now / 400) * .08);
  emblem.rotation.z = now / 9000; corona.material.color.setHSL(.97, 1, .6 + Math.sin(now / 700) * .06);
  render();
}

$('skip').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (MODE === 'play') skipCine(); });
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

/* ================= 動捕動作（資料在 motion.js） ================= */
// [動作, 起點, 命中瞬間, 終點]（秒）：把動作的命中瞬間對到遊戲的判定時間
const ATK = {
  rin: { slashR: ['sword-regular-a', .02, .23, .42], slashL: ['sword-regular-b', .06, .27, .5], over: ['sword-regular-c', .34, .63, 1.05], thrust: ['sword-dash-rm', .08, .32, .7], spin: ['sword-regular-a', .02, .2, .4] },
  fan: { slashR: ['sword-regular-a', .02, .23, .42], slashL: ['sword-regular-b', .06, .27, .5], over: ['sword-attack', .3, .55, .85], thrust: ['sword-dash-rm', .08, .32, .7], spin: ['one-hand-slash-combo', .1, .4, .8] },
  gou: { slashR: ['sword-regular-a', 0, .23, .42], slashL: ['sword-regular-b', .03, .27, .5], over: ['sword-attack', .25, .55, .95], spin: ['two-handed-horizontal-swing', .2, .6, .95], guard: ['sword-block', .1, .3, .7] }
};
const RUN = { rin: ['run-anime', 1], fan: ['run-female', 1.25], bow: ['run-female', 1.25], vera: ['run-female', 1.25], gou: ['sprint', 1] };
const standClip = (id, t) => { const clip = id === 'gou' ? 'idle-a' : 'idle-subtle'; return { clip, t: t % MOTION.clips[clip].d, fade: .3 }; };
function motionFor(kd, anim, drawn) {
  const loop = (clip, r = 1, o) => Object.assign({ clip, t: (G.t * r) % MOTION.clips[clip].d }, o), a = P.act, two = kd === 'rin' || kd === 'gou';
  if (anim === 'run') { const [c, r] = RUN[kd]; return loop(c, r, { fade: .14 }); }
  if (anim === 'hurt') return { clip: 'hit-chest', t: Math.max(0, .38 - P.hurtT), fade: .05 };
  if (anim === 'dodge') { let d = (a.dir === undefined ? 0 : a.dir) - P.face; d = Math.atan2(Math.sin(d), Math.cos(d)); const q = Math.abs(d) < .8 ? null : Math.abs(d) > 2.3 ? 'dodge-back' : d > 0 ? 'dodge-left' : 'dodge-right'; return q ? { clip: q, t: a.t / a.dur * .5, fade: .05 } : { clip: 'sprint', t: .1 + a.t * 1.2, fade: .05 }; }
  if (anim === 'idle') return drawn ? (kd === 'vera' || kd === 'bow' ? loop('pistol-idle-aim', 1, { up: 0, fade: .2 }) : kd === 'fan' ? loop('one-hand-weapon-idle', 1, { fade: .2 }) : loop('idle-sword', 1, { two, fade: .2 })) : loop(kd === 'gou' ? 'idle-a' : 'idle-subtle', 1, { fade: .25 });
  if (anim === 'shoot' || anim === 'aim' || anim === 'bow') return loop('pistol-idle-aim', 1, { up: 0, fade: .1 });
  const K = (ATK[kd] || {})[anim]; if (!K || !a) return null;
  const h = Math.max(.06, a.hits.length ? a.hits[0].t || .1 : .15), t = a.t < h ? K[1] + (K[2] - K[1]) * a.t / h : K[2] + (K[3] - K[2]) * Math.min(1, (a.t - h) / Math.max(.05, a.dur - h));
  return { clip: K[0], t, two, id: P.actN, fade: .07, yaw: anim === 'spin' ? a.t * TAU / a.dur * 2 : 0 };
}

/* ================= 標題畫面角色展示 ================= */
const SHOW_POS = [new V3(-.95, 0, 12.1), new V3(0, 0, 11.75), new V3(.98, 0, 12.1)], titleLight = new THREE.PointLight(0xfff0e6, 0, 9, 1.5);
titleLight.position.set(-.8, 2.1, 15.2); scene.add(titleLight);
/* ---- 角色造型：單獨看一名角色，可旋轉、縮放、換服裝與動作 ---- */
const SHOW = { on: false, tab: 'skin', i: 0, yaw: 0, vyaw: 0, zoom: 0, z: 0, pose: 0, k: 0, ptr: new Map(), pinch: 0, tap: 0 };
/* 握持姿勢：[位置, 方向, 上方]，原點在兩肩中點（公尺），+x 是持武器的那隻手、+z 是正前方；hip = [骨盆轉, 傾, 側移] */
const HOLD = {
  fan: { ready: { L: [[.09, -.34, .3], [-.3, .93, .2], [1, .2, .1]], hip: [.1, -.05, .012] }, fight: { L: [[.3, -.02, .3], [.42, .8, .3], [.85, -.45, -.1]], hip: [.3, 0, 0] }, run: { L: [[.26, -.34, .06], [.35, .1, -.9], [1, 0, .3]] } },
  bow: { ready: { L: [[.27, -.3, .24], [.12, .98, .12], [.35, -.1, .95]], hip: [-.1, .05, -.012] }, idle: { L: [[.27, -.24, .28], [.1, .98, .12], [.4, 0, .9]], hip: [-.2, 0, 0] }, fight: { L: [[.515, .0, .3], [.1, 1, 0], [.75, 0, .66]], R: [[.15, .035, .02], [.1, 1, 0], [.75, 0, .66]], hip: [-.35, 0, 0] }, run: { L: [[.3, -.36, .06], [.3, .2, .95], [.3, -1, .1]] } },
  rin: { ready: { L: [[.03, -.27, .28], [-.7, .5, .5]], R: 'two', hip: [.12, -.05, .012] }, fight: { L: [[.2, -.02, .2], [-.93, -.1, .34]], R: 'two', hip: [.35, 0, 0] }, run: { L: [[.24, -.4, .02], [.45, -.3, -.84]] } },
  vera: { ready: { R: [[-.16, .03, .21], [.03, .97, .22], [0, .2, -1]], L: [[.25, -.4, .14], [.28, -.8, .5], [.1, .5, .8]], hip: [-.1, .06, -.014] }, fight: { L: [[.1, -.03, .46], [-.06, .02, 1], [0, 1, 0]], R: [[-.14, -.12, .32], [-.12, .1, 1], [-.35, 1, 0]], hip: [.2, 0, 0] } },
  gou: { ready: { L: [[.17, -.24, .28], [.12, .52, -.85], [0, .7, .7]], hip: [0, -.03, .01] }, fight: { L: [[.1, -.23, .34], [.78, .46, .42]], R: 'two', hip: [.25, 0, 0] } }
};
// 揮砍：起手 → 中段 → 收尾，武器帶著雙手走
const SWING = {
  slashR: [[[.22, .02, .12], [.7, .55, -.45]], [[.08, -.12, .36], [.35, 0, .95]], [[-.12, -.26, .26], [-.85, -.35, .35]]],
  slashL: [[[-.1, -.02, .22], [-.75, .5, -.3]], [[.02, -.1, .36], [-.3, 0, .95]], [[.26, -.2, .24], [.9, -.2, .3]]],
  over: [[[.03, .2, .12], [0, .45, -.9]], [[.03, .05, .37], [0, .6, .8]], [[.03, -.36, .3], [0, -.35, .93]]],
  thrust: [[[.1, -.16, .2], [0, .02, 1]], [[.05, -.1, .4], [0, .02, 1]], [[.05, -.1, .43], [0, .02, 1]]],
  spin: [[[.28, -.12, .24], [.95, 0, .3]], [[.28, -.12, .24], [.95, 0, .3]], [[.28, -.12, .24], [.95, 0, .3]]],
  guard: [[[.07, -.3, .32], [-.2, .95, .1]], [[.07, -.3, .32], [-.2, .95, .1]], [[.07, -.3, .32], [-.2, .95, .1]]]
};
function swingAt(anim, t) { const K = SWING[anim]; if (!K) return null; const i = t < .5 ? 0 : 1, f = (t - i * .5) * 2, mix = (a, b) => a.map((v, n) => v + (b[n] - v) * f); return { L: [mix(K[i][0], K[i + 1][0]), mix(K[i][1], K[i + 1][1])], R: 'two' }; }
// legs = [左腳前後, 右腳前後, 重心下沉]；lz/rz 腿左右、tw 轉身、hz 歪頭
const SHOW_POSE = {
  fan: [{ legs: [.1, -.08, .015], lz: -.01, rz: .03, tw: .1, hz: -.05, ar: .1, er: -.5 }, { legs: [.24, -.24, .07], tw: -.2, lz: -.04, rz: .08, ar: .5, er: -.7 }],
  bow: [{ legs: [-.02, .1, .012], lz: .03, rz: -.02, tw: -.08, hz: .04 }, { legs: [.24, -.22, .05], lz: -.03, rz: .06, tw: -.85 }],
  rin: [{ legs: [.12, -.1, .02], lz: -.02, rz: .05, tw: .16, ar: -.4, er: -.6, al: -.4, el: -.6 }, { legs: [.25, -.27, .08], tw: .3, lz: -.05, rz: .1, lean: .1, ar: -.6, er: -.9, al: -.6, el: -.9 }],
  vera: [{ legs: [-.02, .09, .012], lz: .03, rz: -.02, tw: -.1, hz: .05 }, { legs: [.22, -.2, .06], lz: -.04, rz: .08, tw: .2, lean: .06 }],
  gou: [{ legs: [.05, -.05, .01], lz: -.1, rz: .1, al: .1, el: -.35 }, { legs: [.24, -.22, .08], tw: .25, lz: -.12, rz: .14, lean: .12 }]
};
const STAND = { // 站姿：重心放在一條腿上，另一腿微彎，不要像立正
  rin: { hip: [.06, -.055, .016], legs: [.1, -.01, .012], lz: .035, rz: -.045, ar: .06, er: -.22, al: .04, el: -.3, hz: -.04 },
  vera: { hip: [-.06, .055, -.016], legs: [-.01, .1, .012], lz: .04, rz: -.03, ar: -.02, er: -.3, al: .05, el: -.22, hz: .04 },
  gou: { hip: [0, 0, 0], legs: [.03, -.03, .004], lz: -.07, rz: .07, ar: .02, er: -.3, al: .02, el: -.3 }
};
function setTeam(n, def) { // 把第 n 位換成 def
  hideModel(models[n]); CHARS[n] = def; localStorage.setItem('echo-team', CHARS.map(c => c.id).join(',')); models[n] = wear(def, skinOf(def.id)); idleScene(); fillSquad();
}
function fillSquad() { $('squad').innerHTML = CHARS.map((c, i) => `<div style="--c:${c.css}"><b>${c.name}</b>${c.title.replace('·', ' · ')}<br>${infoOf(i).desc}</div>`).join(''); }
function idleScene() { reset(); B.state = 'idle'; bossM.g.position.y = 0; bossPoseSet('idle'); models[0].g.visible = false; }
function openShow() { SHOW.on = true; SHOW.dye = false; SHOW.yaw = SHOW.vyaw = SHOW.zoom = SHOW.z = 0; $('title').classList.add('hidden'); $('show').classList.remove('hidden'); fillShow(); }
function closeShow() { SHOW.on = false; Object.values(wardrobe).forEach(m => { hideModel(m); m.char.draw = 0; m.head.rotation.y = 0; m.char.hold(null, 60); m.char.hip = null; m.char.flat = 0; m.legL.rotation.z = m.legR.rotation.z = 0; m.head.rotation.z = 0; }); SHOW.ptr.clear(); bossM.g.visible = true; models.forEach(m => m.setDrawn(false)); $('show').classList.add('hidden'); $('title').classList.remove('hidden'); }
const DYE_PAL = ['#faf9fc', '#b9bcc8', '#5d606e', '#1f1f27', '#d42c3c', '#f08a9c', '#f2b8c6', '#e8762c', '#f0c040', '#f3e6c4', '#5fae5a', '#1f6b52', '#58c4c8', '#3a78d8', '#262c4e', '#7c4fc0'];
function fillShow() {
  const c = ROSTER[SHOW.i], cur = skinOf(c.id), vm = wear(c, cur), slot = CHARS.indexOf(c); $('show').style.setProperty('--c', c.css); $('showName').textContent = c.name; $('showTitle').textContent = c.title + (slot < 0 ? '' : '　出戰中');
  const list = (el, items, on, act) => { el.innerHTML = ''; items.forEach((t, k) => { const b = document.createElement('button'); b.textContent = t; b.className = on(k) ? 'on' : ''; b.onclick = () => { act(k); fillShow(); }; el.appendChild(b); }); };
  $('showTeam').classList.toggle('hidden', slot >= 0); if (slot < 0) list($('teamRow'), CHARS.map(x => x.name), () => false, k => setTeam(k, c));
  list($('showL'), ROSTER.map(x => x.name), k => k === SHOW.i, k => { if (k !== SHOW.i) { SHOW.i = k; SHOW.yaw = 0; } });
  const TABS = [['skin', '服裝', SKINS], ['hair', '髮型', HAIRS], ['wpn', '武器', WEAPONS]], tab = TABS.find(t => t[0] === SHOW.tab), L = tab[2][c.id];
  list($('showTabs'), TABS.map(t => t[1]), k => TABS[k] === tab, k => { SHOW.tab = TABS[k][0]; if (SHOW.tab === 'wpn' && !SHOW.pose) SHOW.pose = 1; });
  if (SHOW.tab === 'skin') list($('showSkins'), L.map(x => x[1]), k => L[k][0] === cur, k => { wear(c, L[k][0]); });
  else list($('showSkins'), L.map(x => x[1]), k => L[k][0] === partOf(c.id, SHOW.tab), k => { localStorage.setItem(PART[SHOW.tab][0] + c.id, L[k][0]); wearParts(vm, c.id); fillSquad(); });
  const key = c.id + '/' + cur, reg = DYES[key]; if (!reg) SHOW.dye = false;
  $('show').classList.toggle('dye', !!SHOW.dye); $('btnDye').classList.toggle('hidden', !reg || SHOW.tab !== 'skin'); $('showMain').classList.toggle('hidden', !!SHOW.dye); $('showDye').classList.toggle('hidden', !SHOW.dye);
  if (SHOW.dye) {
    if (!reg.some(r => r[0] === SHOW.reg)) SHOW.reg = reg[0][0]; const R = reg.find(r => r[0] === SHOW.reg), now = dyeOf(key, R[0]) || R[3], box = $('dyeRegs'), pal = $('dyePal'); box.innerHTML = pal.innerHTML = '';
    for (const r of reg) { const b = document.createElement('button'), i = document.createElement('i'); i.style.background = dyeOf(key, r[0]) || r[3]; b.append(i, r[1]); b.className = r === R ? 'on' : ''; b.onclick = () => { SHOW.reg = r[0]; fillShow(); }; box.appendChild(b); }
    for (const h of DYE_PAL) { const b = document.createElement('button'); b.style.background = h; b.title = h; b.setAttribute('aria-label', '顏色 ' + h); b.className = h === now ? 'on' : ''; b.onclick = () => { setDye(key, R[0], h); fillShow(); }; pal.appendChild(b); }
    $('dyePick').value = now; $('dyePick').oninput = e => { setDye(key, R[0], e.target.value); [...box.children][reg.indexOf(R)].firstChild.style.background = e.target.value; [...pal.children].forEach(b => b.className = ''); };
    $('dyeOne').onclick = () => { setDye(key, R[0], null); fillShow(); }; $('dyeAll').onclick = () => { reg.forEach(r => setDye(key, r[0], null)); fillShow(); };
  }
  $('btnDye').onclick = () => { SHOW.dye = true; fillShow(); }; $('dyeDone').onclick = () => { SHOW.dye = false; fillShow(); };
  [...$('showPose').children].forEach((b, k) => { b.className = k === SHOW.pose ? 'on' : ''; b.onclick = () => { SHOW.pose = k; fillShow(); }; });
}
{
  const el = $('show'), dist = () => { const [a, b] = [...SHOW.ptr.values()]; return Math.hypot(a.x - b.x, a.y - b.y); }, end = e => { SHOW.ptr.delete(e.pointerId); };
  el.addEventListener('pointerdown', e => { if (e.target.closest('button,input,label,#showR')) return; SHOW.ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { el.setPointerCapture(e.pointerId); } catch (_) {} if (SHOW.ptr.size === 2) SHOW.pinch = dist(); const t = performance.now(); if (SHOW.ptr.size === 1) { if (t - SHOW.tap < 300) { SHOW.yaw = SHOW.vyaw = SHOW.zoom = 0; } SHOW.tap = t; } });
  el.addEventListener('pointermove', e => { const p = SHOW.ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x; p.x = e.clientX; p.y = e.clientY; if (SHOW.ptr.size === 1) { SHOW.yaw += dx * .01; SHOW.vyaw = clamp(dx * .01, -.09, .09); if (Math.abs(dx) > 3) SHOW.tap = 0; } else if (SHOW.ptr.size === 2) { const d = dist(); SHOW.zoom = clamp(SHOW.zoom + (d - SHOW.pinch) * .005, 0, 1); SHOW.pinch = d; } });
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  el.addEventListener('wheel', e => { e.preventDefault(); SHOW.zoom = clamp(SHOW.zoom - Math.sign(e.deltaY) * .12, 0, 1); }, { passive: false });
  $('btnShow').onclick = openShow; $('showBack').onclick = closeShow;
}
function showFrame(now) {
  const t = now / 1000, def = ROSTER[SHOW.i], m = wardrobe[def.id + '/' + skinOf(def.id)] || wear(def, skinOf(def.id)), id = m.char.kind || def.id, sid = def.stand || def.id, q = SHOW.pose ? SHOW_POSE[id][SHOW.pose - 1] : STAND[sid], v = k => q[k] || 0, br = Math.sin(t * 2);
  if (!SHOW.ptr.size) { SHOW.yaw += SHOW.vyaw; SHOW.vyaw *= .93; } else SHOW.vyaw *= .6;
  m.char.hold(SHOW.pose ? HOLD[id][SHOW.pose === 1 ? 'ready' : 'fight'] : null); m.char.draw = SHOW.pose === 2 ? 1 : 0; m.char.hip = SHOW.pose ? null : STAND[sid].hip; m.char.flat = .9; if (q.legs) { const [a, b] = m.char.legs(...q.legs); q.lx = a[0]; q.kl = a[1]; q.rx = b[0]; q.kr = b[1]; }
  if (!SHOW.pose) m.char.play(standClip(def.id, t));
  SHOW.z += (SHOW.zoom - SHOW.z) * .15; titleLight.intensity = .3; bossM.g.visible = false;
  Object.values(wardrobe).forEach(x => { x.g.visible = x === m && texReady(m); }); m.g.position.set(0, 0, 12); m.g.rotation.set(0, SHOW.yaw, 0); m.setDrawn(SHOW.pose > 0);
  const e = (o, k, to) => { o[k] += (to - o[k]) * .18; };
  e(m.torso.rotation, 'x', v('lean') + .025 * br); e(m.torso.rotation, 'y', v('tw')); m.torso.rotation.z = 0; e(m.head.rotation, 'x', .03 * br - v('lean')); e(m.head.rotation, 'y', -v('tw')); e(m.head.rotation, 'z', v('hz'));
  e(m.armR.rotation, 'x', v('ar') + br * .02); e(m.armL.rotation, 'x', v('al') - br * .02); for (const a of [m.armL, m.armR]) { a.rotation.y = 0; e(a.rotation, 'z', 0); }
  e(m.elbowR.rotation, 'x', v('er') || -.1); e(m.elbowL.rotation, 'x', v('el') || -.1); e(m.legL.rotation, 'x', v('lx')); e(m.legR.rotation, 'x', v('rx')); e(m.kneeL.rotation, 'x', v('kl')); e(m.kneeR.rotation, 'x', v('kr')); e(m.legL.rotation, 'z', v('lz')); e(m.legR.rotation, 'z', v('rz'));
  m.spL.rotation.z = -m.spread; m.spR.rotation.z = m.spread; m.tails.forEach((tl, k) => tl.rotation.x = tl.userData.base + Math.sin(t * 2.2 + k) * .06 * (tl.userData.k || 1) - clamp(Math.abs(SHOW.vyaw) * 2, 0, .25) * (tl.userData.k || 1));
  const H = ({ vera: 1.92, gou: 2.06 }[def.id] || 1.87), z = SHOW.z, d = lerp(H * 2.15, 1.25, z), y = lerp(H * .5, H * .875, z);
  camera.position.set(0, y + lerp(.12, .02, z), 12 + d); camera.lookAt(0, y, 12); if (camera.fov !== 30) { camera.fov = 30; camera.updateProjectionMatrix(); }
}
function titleShowcase(now) {
  if (SHOW.on) { showFrame(now); return; }
  const t = now / 1000, aspect = innerWidth / innerHeight;
  const cx = 1.95 - Math.tan(25 * Math.PI / 180) * 3.4 * aspect, camP = new V3(cx + Math.sin(t * .3) * .08, 1.35, 15.4), look = new V3(cx, 1.16, 12); // 靠近一點，臉才看得清楚；人物固定在畫面右側
  titleLight.intensity = .4;
  camera.position.copy(camP); camera.lookAt(look);
  if (camera.fov !== 50) { camera.fov = 50; camera.updateProjectionMatrix(); }
  models.forEach((m, i) => {
    const p = SHOW_POS[i]; m.g.visible = true; m.g.position.set(p.x + .35, 0, p.z);
    m.g.rotation.set(0, angTo(m.g.position, camP) + (i - 1) * .25, 0);
    const br = Math.sin(t * 2 + i);
    m.torso.rotation.set(.03 * br, 0, 0); m.head.rotation.set(.04 * br, Math.sin(t * .7 + i) * .15, 0);
    const sd = STAND[CHARS[i].stand || CHARS[i].id], lg = m.char.legs(...sd.legs); m.char.hold(null); m.char.hip = sd.hip; m.char.flat = .9; m.char.play(standClip(CHARS[i].id, t + i * .8)); m.legL.rotation.set(lg[0][0], 0, sd.lz); m.legR.rotation.set(lg[1][0], 0, sd.rz);
    const pose = [[0, 0, 0], [0, 0, 0], [0, 0, 0]][i];
    m.armR.rotation.set(pose[0] + br * .03, 0, pose[2]); m.armL.rotation.set(pose[1] + br * .03, 0, 0);
    m.tails.forEach((tl, k) => tl.rotation.x = tl.userData.base + Math.sin(t * 2.5 + k) * .08 * (tl.userData.k || 1));
    m.spL.rotation.z = -m.spread; m.spR.rotation.z = m.spread; m.armL.rotation.z = 0; { m.setDrawn(false); m.kneeL.rotation.x = lg[0][1]; m.kneeR.rotation.x = lg[1][1]; m.elbowL.rotation.x = m.elbowR.rotation.x = -.12; }
  });
}

idleScene(); fillSquad();
requestAnimationFrame(loop);
window.ECHO = { sim(sec) { for (let i = 0; i < sec * 60; i++) frame(last + 1000 / 60); last = performance.now(); }, get G() { return G; }, get P() { return P; }, get B() { return B; }, get CH() { return CH; }, get orbs() { return orbs; }, get tells() { return tells; }, inTell, addOrb, hitBoss, startGame };
