/* 大招演出：照使用者提供的三支影片當分鏡，用遊戲裡的角色、BOSS 與場景即時演出，每一擊都打在 BOSS 身上。
   演出中 BOSS 與預警暫停；傷害照時間點結算，按「跳過」會一次結清。要在 game.js 之前載入。 */
let CINE = null;
const cineEase = t => t * t * (3 - 2 * t), cineMix = (a, b, t) => a + (b - a) * t;

/* ---------- 特效材料 ---------- */
let cineKit = null;
function cineAssets() {
  if (cineKit) return cineKit;
  const crescent = (() => { // 單位半徑的月牙刀光
    const p = [], c = [], ix = [], n = 48, arc = 4.2; for (let i = 0; i <= n; i++) { const u = i / n, a = (u - .5) * arc, w = .2 * Math.sin(u * Math.PI), k = Math.pow(u, .7); p.push(Math.sin(a), 0, Math.cos(a), Math.sin(a) * (1 - w), 0, Math.cos(a) * (1 - w)); c.push(k, k, k, k * .5, k * .5, k * .5); if (i < n) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); return g;
  })();
  const petalT = canvasTex(64, 64, g => { g.translate(32, 32); g.rotate(.5); const q = g.createLinearGradient(0, -26, 0, 26); q.addColorStop(0, '#ffd0dc'); q.addColorStop(1, '#ff4a78'); g.fillStyle = q; g.beginPath(); g.moveTo(0, 26); g.bezierCurveTo(-26, 8, -18, -24, -5, -25); g.lineTo(0, -17); g.lineTo(5, -25); g.bezierCurveTo(18, -24, 26, 8, 0, 26); g.fill(); });
  const ringT = canvasTex(512, 512, g => { // 魔法陣
    g.translate(256, 256); g.strokeStyle = '#fff'; g.fillStyle = '#fff'; for (const [r, w] of [[246, 6], [226, 2], [170, 3], [160, 1.5], [96, 4]]) { g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); }
    g.lineWidth = 2.5; for (let k = 0; k < 2; k++) { g.beginPath(); for (let i = 0; i <= 3; i++) { const a = i * TAU / 3 + k * TAU / 6; g.lineTo(Math.sin(a) * 168, Math.cos(a) * 168); } g.stroke(); }
    for (let i = 0; i < 48; i++) { g.save(); g.rotate(i / 48 * TAU); g.fillRect(-1.5, -222, 3, i % 4 ? 12 : 26); g.restore(); } for (let i = 0; i < 12; i++) { g.save(); g.rotate(i / 12 * TAU); g.strokeRect(-9, -196, 18, 14); g.restore(); }
  });
  const hexT = canvasTex(256, 222, g => { g.strokeStyle = '#fff'; g.lineWidth = 5; const r = 42.7; for (let j = -1; j < 5; j++) for (let i = -1; i < 4; i++) { const x = i * r * 3 + (j % 2 ? r * 1.5 : 0), y = j * r * .866 * 1; for (const oy of [0]) { g.beginPath(); for (let k = 0; k <= 6; k++) g.lineTo(x + Math.cos(k * Math.PI / 3) * r, y * 1 + oy + Math.sin(k * Math.PI / 3) * r); g.stroke(); } } });
  hexT.wrapS = hexT.wrapT = THREE.RepeatWrapping; hexT.repeat.set(7, 3);
  const auroraT = canvasTex(512, 128, g => { for (let x = 0; x < 512; x += 2) { const h = 60 + Math.sin(x * .03) * 24 + Math.sin(x * .11) * 12, q = g.createLinearGradient(0, 128 - h * 1.4, 0, 128); q.addColorStop(0, 'rgba(60,120,255,0)'); q.addColorStop(.6, 'rgba(70,255,210,.55)'); q.addColorStop(1, 'rgba(60,255,180,0)'); g.globalAlpha = Math.sin(x / 512 * Math.PI) * (.6 + Math.sin(x * .4) * .25); g.fillStyle = q; g.fillRect(x, 0, 2, 128); } });
  const crackT = canvasTex(512, 512, g => { g.translate(256, 256); g.lineCap = 'round'; for (let i = 0; i < 15; i++) { let a = i / 15 * TAU, r = 14, x = Math.sin(a) * r, y = Math.cos(a) * r; for (let k = 0; k < 9; k++) { a += Math.sin(i * 7.3 + k * 3.1) * .32; const l = 22 + (i * k) % 9, nx = x + Math.sin(a) * l, ny = y + Math.cos(a) * l; g.strokeStyle = `rgba(255,${200 - k * 12},${90 - k * 8},${1 - k * .09})`; g.lineWidth = 9 - k * .9; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); x = nx; y = ny; } } });
  return cineKit = { crescent, petalT, ringT, hexT, auroraT, crackT, rock: new THREE.DodecahedronGeometry(.16, 0), rockM: toon(new THREE.Color(0x4a3f36).convertSRGBToLinear()) };
}
const addMat = (o) => new THREE.MeshBasicMaterial(Object.assign({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }, o));
function arcFx(pos, r, color, rot, life = .3, spin = 3) { // 立體刀光
  const m = new THREE.Mesh(cineAssets().crescent.clone(), addMat({ color, vertexColors: true })); m.position.copy(pos); m.rotation.set(rot[0], rot[1], rot[2]); m.scale.setScalar(r);
  addFx(m, life, (f, dt) => { m.material.opacity = Math.min(.8, f * 1.3); m.rotateY(dt * spin); m.scale.setScalar(r * (1.12 - f * .12)); });
}
function bladeLine(a, b, w, color, life) { // 貫穿 BOSS 的直線斬光
  const d = new V3().subVectors(b, a), m = new THREE.Mesh(new THREE.CylinderGeometry(w, w, d.length(), 8, 1), addMat({ color })); m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(new V3(0, 1, 0), d.clone().normalize());
  addFx(m, life, f => { m.material.opacity = f; m.scale.x = m.scale.z = .15 + f * .85; });
}
function burst(pos, r, color, life = .5) { // 爆炸球
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), addMat({ color, side: THREE.FrontSide })); m.position.copy(pos);
  addFx(m, life, f => { m.material.opacity = f * f * .4; m.scale.setScalar(r * (1 - f * f * .9)); });
}
function petals(pos, n, speed, life, up = 1) {
  const p = new Float32Array(n * 3), v = []; for (let i = 0; i < n; i++) { p.set([pos.x + rand(-.4, .4), pos.y + rand(-.4, .4), pos.z + rand(-.4, .4)], i * 3); v.push(new V3(rand(-1, 1), rand(-.4, 1) * up, rand(-1, 1)).normalize().multiplyScalar(speed * rand(.25, 1))); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const m = new THREE.Points(g, new THREE.PointsMaterial({ map: cineAssets().petalT, size: .34, transparent: true, depthWrite: false, alphaTest: .05, toneMapped: false })); m.frustumCulled = false;
  addFx(m, life, (f, dt) => { for (let i = 0; i < n; i++) { const q = v[i]; q.multiplyScalar(1 - 1.9 * dt); q.y -= .5 * dt; p[i * 3] += (q.x + Math.sin(i + f * 9) * .3) * dt; p[i * 3 + 1] = Math.max(.05, p[i * 3 + 1] + q.y * dt); p[i * 3 + 2] += (q.z + Math.cos(i * 2 + f * 8) * .3) * dt; } g.attributes.position.needsUpdate = true; m.material.opacity = Math.min(1, f * 3); });
}
function tintClone(m, color, life, op = .3) { // 定格殘影
  const mat = addMat({ color, opacity: op, side: THREE.FrontSide }), c = m.snapshot ? m.snapshot(mat) : m.g.clone(true); if (!m.snapshot) c.traverse(o => { if (o.isMesh) { o.material = mat; o.castShadow = false; if (o.userData.outline || o.userData.ring) o.visible = false; } }); c.visible = true; if (!m.snapshot) c.material = mat;
  addFx(c, life, f => { mat.opacity = Math.min(1, f * 1.5) * op; });
}

/* ---------- 共用流程 ---------- */
function startCine(id) {
  const m = models[P.ci]; m.char.hold(null, 60); m.char.hip = null; m.char.flat = 0; m.legL.rotation.z = m.legR.rotation.z = 0; cineAssets();
  for (const t of tells) removeTell(t); tells = []; for (const p of projs) scene.remove(p.obj); projs = [];
  B.leap = null; bossM.g.position.y = 0; G.matrix = 0; G.hitstop = 0;
  if (B.state !== 'broken') { B.state = 'idle'; B.idleT = .7; bossPoseSet('idle'); }
  // 留出演出空間：BOSS 不貼牆、角色站在 BOSS 前 7 公尺左右
  if (Math.hypot(B.pos.x, B.pos.z) > ARENA_R - 7.5) B.pos.setLength(ARENA_R - 7.5);
  let f = new V3(B.pos.x - P.pos.x, 0, B.pos.z - P.pos.z); if (f.lengthSq() < .01) f = dirOf(P.face); const dist = clamp(f.length(), 6.5, 8); f.normalize();
  P.pos.copy(B.pos).addScaledVector(f, -dist); if (P.pos.length() > ARENA_R - 1) { f = B.pos.clone().setY(0).normalize(); P.pos.copy(B.pos).addScaledVector(f, -dist); }
  const ang = Math.atan2(f.x, f.z), s = new V3(Math.cos(ang), 0, -Math.sin(ang)); P.face = ang; B.face = ang + Math.PI;
  P.act = { ult: 1, t: 0, dur: 99, cancel: 99, hits: [], fired: 0, anim: 'idle' }; P.hurtT = 0; P.kb.set(0, 0, 0); P.iframe = 9; m.trail.pts.length = 0;
  const at = (o, a, b, h) => o.clone().addScaledVector(f, a).addScaledVector(s, b).setY(h), P0 = P.pos.clone(), B0 = B.pos.clone();
  CINE = { id, t: 0, i: 0, ev: [], shots: [], objs: [], m, f, s, ang, P0, B0, dist, y: 0, pose: {}, L: (a, b, h) => at(P0, a, b, h), Q: (a, b, h) => at(B0, a, b, h) };
  const C = CINE; C.on = (t, fn, dmg) => C.ev.push({ t, fn, dmg }); C.shot = (t0, t1, a, b) => C.shots.push({ t0, t1, a, b: b || a }); C.keep = o => { scene.add(o); C.objs.push(o); return o; };
  ({ rin: cineRin, vera: cineVera, gou: cineGou, fan: cineFan, bow: cineBow })[id](C); C.ev.sort((a, b) => a.t - b.t);
  document.body.classList.add('cine');
}
function updateCine(dt) {
  const C = CINE; C.t += dt;
  while (C.i < C.ev.length && C.t >= C.ev[C.i].t) { const e = C.ev[C.i++]; e.fn && e.fn(); e.dmg && e.dmg(); if (CINE !== C) return; }
  C.upd(C.t, dt); applyCinePose(C, dt); poseBoss(dt, dt, false, true);
  if (C.t >= C.dur) endCine();
}
function applyCinePose(C, dt, snap) {
  const m = C.m, q = C.pose, k = snap ? 1 : Math.min(1, dt * (q.sp || 16)), L = (o, a, v) => { o.rotation[a] = lerp(o.rotation[a], v || 0, k); };
  m.g.position.set(P.pos.x, C.y, P.pos.z); m.g.rotation.set(0, P.face, 0); m.g.visible = !C.hide;
  L(m.legL, 'x', q.lx); L(m.legR, 'x', q.rx); L(m.kneeL, 'x', q.kl); L(m.kneeR, 'x', q.kr); L(m.armL, 'x', q.la); L(m.armR, 'x', q.ra); L(m.armL, 'z', q.laz); L(m.armR, 'z', q.raz); L(m.elbowL, 'x', q.el === undefined ? -.2 : q.el); L(m.elbowR, 'x', q.er === undefined ? -.2 : q.er);
  L(m.torso, 'x', q.lean); L(m.torso, 'y', q.tw); L(m.head, 'x', q.hx); L(m.head, 'y', q.hy); const sp = q.aim ? 0 : m.spread; L(m.spL, 'z', -sp); L(m.spR, 'z', sp);
  const w = q.wind || .2; m.tails.forEach((t, i) => { const g = t.userData.k || 1; t.rotation.x = lerp(t.rotation.x, t.userData.base + (w + Math.sin(C.t * 9 + i) * .12 * (1 + w)) * g, Math.min(1, dt * 8)); });
  updateTrail(m, !!q.trail);
}
function cineCamera(dt) {
  const C = CINE; let S = C.shots[0]; for (const x of C.shots) if (C.t >= x.t0) S = x;
  const k = cineEase(clamp((C.t - S.t0) / (S.t1 - S.t0), 0, 1)); camera.position.lerpVectors(S.a[0], S.b[0], k); const look = new V3().lerpVectors(S.a[1], S.b[1], k);
  if (G.shake > 0) { camera.position.add(new V3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(G.shake * .14)); G.shake = Math.max(0, G.shake - dt * 2.4); }
  camera.position.y = Math.max(.25, camera.position.y); camera.lookAt(look); camera.fov = cineMix(S.a[2], S.b[2], k) * (innerWidth / innerHeight < 1.5 ? 1.15 : 1); camera.updateProjectionMatrix();
}
function endCineFx() { const C = CINE; if (!C) return; C.objs.forEach(o => { scene.remove(o); o.traverse(x => { if (x.isMesh && x.material !== cineKit.rockM) x.material.dispose(); }); }); C.m.trail.pts.length = 0; C.m.trail.mesh.visible = false; document.body.classList.remove('cine'); CINE = null; }
function endCine() {
  const C = CINE; C.final && C.final(); C.m.g.visible = true; C.m.g.position.set(P.pos.x, 0, P.pos.z); if (P.pos.length() > ARENA_R) P.pos.setLength(ARENA_R); C.m.setDrawn(false);
  endCineFx(); P.act = null; P.iframe = .7; P.combo = 0; P.face = angTo(P.pos, B.pos); if (B.state !== 'broken') bossPoseSet('idle'); else bossPoseSet('broken');
  bossCheck(); updateCamera(1); camera.fov = 55; camera.updateProjectionMatrix(); G.hitstop = 0;
}
function skipCine() { const C = CINE; if (!C || C.t < .25) return; while (C.i < C.ev.length) { const e = C.ev[C.i++]; e.dmg && e.dmg(); } endCine(); }

/* ---------- 凜：千刃·緋櫻 ---------- 拔刀蓄力 → 分身圍斬 → 一刀貫穿 → 收刀後花瓣爆開 */
function cineRin(C) {
  const { m, f, s, L, Q, on, shot, B0 } = C, RED = 0xff4060, ctr = B0.clone().setY(2.9); C.dur = 4.2; m.setDrawn(false);
  shot(0, .8, [L(2.5, 2.1, .85), L(0, 0, 1.1), 40], [L(1.9, 1.5, 1.05), L(0, 0, 1.15), 36]);
  shot(.8, 2.3, [Q(-5, 6, 2.6), Q(0, 0, 2.5), 52], [Q(1.5, 7.2, 3.8), Q(0, 0, 2.6), 50]);
  shot(2.3, 3.05, [Q(-1.5, 8, 1.3), Q(-.6, 0, 2.2), 52], [Q(1.2, 7.4, 1.5), Q(1.2, 0, 2.1), 52]);
  shot(3.05, 4.2, [Q(8.2, .9, 1.2), Q(5.2, -.35, 1.45), 42], [Q(8.9, 1.3, 1.35), Q(5.2, -.6, 1.65), 46]);
  C.pose = { lx: -.85, rx: .55, kl: 1.0, kr: .5, lean: .5, tw: -.75, ra: -.55, raz: -.75, er: -.7, la: -.5, laz: .5, el: -1.1, hx: -.35, hy: .5, wind: .7 };
  on(0, () => { shock(P.pos, 4, RED, .7); petals(P.pos.clone().setY(.4), 70, 5, 1.6); });
  for (const t of [.12, .3, .48]) on(t, () => arcFx(P.pos.clone().setY(.3 + t), 1.5 + t, RED, [rand(-.2, .2), rand(0, TAU), rand(-.2, .2)], .4, 9));
  on(.72, () => { flash(P.pos.clone().setY(1.1), 0xffffff, 5, .2); sfx('perfect'); });
  on(.8, () => { m.setDrawn(true); tintClone(m, RED, .5); bladeLine(P.pos.clone().setY(1.2), Q(-2.2, 0, 1.6), .16, RED, .45); bossPoseSet('stagger'); sfx('dodge'); });
  const poses = [{ ra: -1.5, raz: 1.1, tw: .6, la: .5, lx: -.7, rx: .6, kl: .5, kr: .4, lean: .2 }, { ra: -2.7, raz: .1, tw: 0, la: -2.2, el: -.6, lx: -.4, rx: .7, kl: .8, kr: .9, lean: -.1 }, { ra: -1.3, raz: -1.2, tw: -.8, la: .7, lx: .6, rx: -.8, kl: .3, kr: .7, lean: .35 }, { ra: -1.57, raz: 0, tw: -.3, la: .9, lx: -1, rx: .7, kl: .9, kr: .2, lean: .5 }];
  for (let i = 0; i < 9; i++) { // 九個位置輪流出現並留下殘影，每刀砍在靠近她那一側的 BOSS 身上
    const a = C.ang + Math.PI + i * 2.45, h = [0, 1.3, .2, 2.3, .6, 1.8, 0, 2.6, 1][i], hitAt = B0.clone().addScaledVector(dirOf(a), 1.35).setY(1.5 + h * .75);
    on(.95 + i * .145, () => {
      if (i) tintClone(m, 0xd02848, .8, .34); P.pos.copy(B0).addScaledVector(dirOf(a), 2.9); C.y = h; P.face = angTo(P.pos, B0); C.pose = Object.assign({ wind: .9, sp: 60 }, poses[i % 4]); applyCinePose(C, .016, true);
      arcFx(ctr.clone().setY(hitAt.y), 2.9, i % 2 ? 0xff9ab0 : 0xe02040, [rand(-.7, .7), a + Math.PI / 2, rand(-.7, .7)], .34, i % 2 ? 8 : -8); bladeLine(hitAt.clone().add(new V3(rand(-1.4, 1.4), rand(.5, 1.2), rand(-1.4, 1.4))), hitAt.clone().add(new V3(rand(-1.4, 1.4), rand(-1.2, -.5), rand(-1.4, 1.4))), .07, 0xffe0e8, .22); petals(hitAt, 12, 5, 1.3);
    }, () => hitBoss(150, 3, { color: RED, en: 0, at: hitAt }));
  }
  on(2.3, () => { tintClone(m, RED, .6); P.pos.copy(Q(-6.4, 0, 0)); C.y = 0; P.face = C.ang; C.pose = { lx: -1, rx: .7, kl: 1.2, kr: .5, lean: .6, tw: .9, ra: -.9, raz: 1.2, la: .6, hx: -.4, wind: .3, sp: 40 }; bossPoseSet('idle'); });
  on(2.62, () => { // 一刀貫穿
    tintClone(m, RED, .5, .4); P.pos.copy(Q(5.2, 0, 0)); C.pose = { lx: .7, rx: -.9, kl: .4, kr: .9, lean: .45, tw: -.9, ra: -1.35, raz: -1.1, la: .8, wind: 1.3, sp: 60 };
    bladeLine(Q(-13, 0, 2.2), Q(13, 0, 2.5), .34, RED, .62); bladeLine(Q(-15, 0, 2.2), Q(15, 0, 2.5), .13, 0xffffff, .62); arcFx(Q(0, 0, 2.35), 5.2, 0xd01838, [0, C.ang, .1], .5, 5); for (let i = -2; i < 3; i++) spark(Q(i * .6, 1, 2.4), 0xffd0d8, 8, 12, .7); bossPoseSet('stagger'); G.shake = .7; G.hitstop = .3; sfx('heavy'); flash(Q(0, 1.5, 2.4), 0xff8098, 6, .14);
  });
  on(3.05, () => { C.pose = { lx: -.12, rx: .1, kl: .05, kr: .1, lean: .02, tw: -.35, ra: -.55, raz: -.7, er: -.8, la: -.35, laz: .5, el: -.9, hx: .12, hy: 0, wind: .25, sp: 9 }; });
  on(3.42, () => { m.setDrawn(false); C.pose.ra = -.25; C.pose.tw = 0; C.pose.raz = -.1; tone2(); });
  on(3.5, () => { burst(Q(0, 0, 2.6), 5.2, RED, .7);  petals(Q(0, 0, 2.6), 260, 15, 2.6); shock(B0, 10, RED, .6); for (let i = 0; i < 5; i++) arcFx(Q(0, 0, 2.6), 3.4, i % 2 ? 0xff9ab0 : 0xe02040, [rand(-1.2, 1.2), rand(0, TAU), rand(-1.2, 1.2)], .5, 4); bossPoseSet('broken'); C.pose.wind = 1.6; G.shake = .8; sfx('boom'); }, () => hitBoss(1100, 30, { heavy: 1, crit: .5, en: 0, color: RED, at: Q(1.2, 0, 2.6) }));
  C.upd = (t, dt) => { if (t > .8 && t < .95) P.pos.lerpVectors(C.P0, Q(-2.9, 0, 0), clamp((t - .8) / .12, 0, 1)); };
  C.final = () => { P.pos.copy(Q(5.2, 0, 0)); };
}
const tone2 = () => { sfxTone(1900); setTimeout(() => sfxTone(1200), 60); }; // 收刀聲

/* ---------- 薇拉：軌道炮·極光 ---------- 舉槍指天 → 瞄準特寫 → 光柱轟在 BOSS 身上 → 背對爆炸與極光 */
function cineVera(C) {
  const { m, L, Q, on, shot, B0, keep } = C, BL = 0x40b8ff, A = cineAssets(); C.dur = 4.3; m.setDrawn(true);
  shot(0, .8, [L(3.9, 1.1, .7), L(0, 0, 1.45), 44], [L(3.2, .6, .8), L(0, 0, 1.5), 42]);
  shot(.8, 1.3, [L(1.35, .28, 1.66), L(0, -.03, 1.66), 30], [L(1.15, .2, 1.67), L(0, -.03, 1.67), 27]);
  shot(1.3, 3.1, [L(-1.9, .95, 1.5), Q(0, -.3, 3.1), 54], [L(-2.6, 1.4, 1.4), Q(0, -.3, 4), 58]);
  shot(3.1, 4.3, [L(-3.1, .7, 1.3), L(0, -.75, 1.6), 46], [L(-2.6, .35, 1.4), L(0, -.8, 1.65), 46]);
  const floorRing = keep(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), addMat({ map: A.ringT, color: 0x3aa8e8 }))), sky = keep(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), addMat({ map: A.ringT, color: 0x4ab8ff }))), tgt = keep(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), addMat({ map: A.ringT, color: 0x3aa8e8 })));
  for (const r of [floorRing, sky, tgt]) r.rotation.x = -Math.PI / 2; floorRing.position.copy(C.P0).setY(.07); sky.position.copy(B0).setY(13); tgt.position.copy(B0).setY(.08); sky.visible = tgt.visible = false;
  const beamO = keep(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 30, 28, 1, true), addMat({ color: 0x072c5c }))), beamI = keep(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 30, 20, 1, true), addMat({ color: 0x1c5c98, side: THREE.BackSide }))); for (const b of [beamO, beamI]) { b.position.copy(B0).setY(15); b.visible = false; }
  const aur = [0, 1, 2].map(i => { const q = keep(new THREE.Mesh(new THREE.PlaneGeometry(60, 13), addMat({ map: A.auroraT, opacity: 0 }))); q.position.copy(Q(26 + i * 5, (i - 1) * 9, 11 + i * 2.5)); q.rotation.y = C.ang + Math.PI; return q; });
  const up = { ra: -3.0, raz: .12, er: 0, la: .1, laz: -.25, el: -.25, lx: -.1, rx: .1, lean: -.08, hx: -.25, aim: 1, wind: .5 }; C.pose = up;
  on(0, () => { shock(P.pos, 5, BL, .7); spark(P.pos.clone().setY(.3), BL, 26, 8, .5, .9); });
  for (const t of [.2, .4]) on(t, () => spark(P.pos.clone().setY(.3), 0x9fe0ff, 14, 7, .4, .8));
  on(.55, () => { m.tips[1].getWorldPosition(V_); flash(V_, 0x80d0ff, 1.8, .2); bladeLine(V_.clone(), V_.clone().setY(24), .05, 0x1a70c0, .5); sfx('shoot'); });
  on(.8, () => { C.pose = { ra: -.75, raz: .25, er: -2.05, la: -.2, laz: -.1, el: -.2, lean: 0, hx: .02, hy: -.08, aim: 1, wind: .3, sp: 60 }; sfxTone(1500); });
  on(1.3, () => { C.pose = { ra: -1.5, la: -1.5, raz: -.08, laz: .08, er: -.05, el: -.05, lx: -.45, rx: .5, kl: .3, kr: .15, lean: .06, aim: 1, wind: .6, sp: 30 }; sky.visible = tgt.visible = true; sfx('tele'); });
  on(1.45, () => m.tips.forEach(t => { t.getWorldPosition(V_); flash(V_, 0xffffff, 1.4, .12); bladeLine(V_.clone(), Q(-1.2, 0, 2.6), .05, BL, .25); }));
  on(1.6, () => { beamO.visible = beamI.visible = true; bossPoseSet('nova'); burst(Q(0, 0, 1), 5, BL, .5); shock(B0, 9, BL, .6); G.shake = .9; sfx('boom'); sfx('ult'); });
  for (let i = 0; i < 10; i++) { const a = C.ang + Math.PI + rand(-1.3, 1.3), p = B0.clone().addScaledVector(dirOf(a), 1.3).setY([4.6, 3.2, 2.2, 4, 1.6, 3.6, 2.7, 4.4, 2, 3.3][i]); on(1.66 + i * .13, () => { shock(B0, 4 + i * .5, BL, .35); spark(p, 0xd0f0ff, 9, 13, .6); G.shake = Math.max(G.shake, .45); if (i % 3 === 1) bossPoseSet(i % 2 ? 'stagger' : 'nova'); }, () => hitBoss(170, 3, { color: 0x9fe0ff, en: 0, proj: 1, at: p })); }
  on(3.02, () => { beamO.visible = beamI.visible = sky.visible = false; burst(Q(0, 0, 2.4), 7, BL, 1.1); flash(Q(0, 0, 3), 0x60b8ff, 11, .3); shock(B0, 13, BL, .8); spark(Q(0, 0, 2.5), 0x9fe0ff, 40, 20, .8, 1); bossPoseSet('broken'); G.shake = 1; G.hitstop = .12; sfx('boom'); }, () => hitBoss(650, 25, { heavy: 1, crit: .5, en: 0, color: BL, at: Q(-1.2, 0, 3) }));
  on(3.1, () => { P.face = C.ang + Math.PI; C.pose = { ra: -.15, la: -.1, raz: .12, laz: -.12, er: -.2, el: -.2, lx: -.06, rx: .08, lean: -.02, hx: .08, aim: 0, wind: -.9, sp: 60 }; m.trail.pts.length = 0; floorRing.visible = false; });
  for (const t of [3.3, 3.6, 3.9]) on(t, () => { burst(Q(rand(-1, 1), rand(-1.5, 1.5), rand(2, 4)), 2.6, BL, .5); spark(Q(0, 0, 3), 0xbfeaff, 16, 12, .5, .9); });
  C.upd = (t, dt) => {
    const g = cineEase(clamp(t / .4, 0, 1)); floorRing.scale.setScalar(4.4 * g); floorRing.rotation.z = t * 1.6; sky.rotation.z = -t * 1.2; tgt.rotation.z = t * 2; const q = cineEase(clamp((t - 1.3) / .28, 0, 1)); sky.scale.setScalar(15 * q + .01); tgt.scale.setScalar(cineMix(13, 7, q)); tgt.material.opacity = q * (t > 3 ? Math.max(0, 1 - (t - 3) * 3) : 1);
    if (beamO.visible) { const w = cineEase(clamp((t - 1.6) / .12, 0, 1)) * (t > 2.9 ? Math.max(.05, 1 - (t - 2.9) * 8) : 1), n = 1 + Math.sin(t * 70) * .07; beamO.scale.set(2.1 * w * n, 1, 2.1 * w * n); beamI.scale.set(1.15 * w / n, 1, 1.15 * w / n); if (Math.random() < dt * 40) spark(Q(rand(-1.5, 1.5), rand(-1.5, 1.5), .3), 0x9fe0ff, 2, 14, .5, .5); }
    aur.forEach((x, i) => { x.material.opacity = clamp((t - 3) * 2, 0, .85); x.position.y += Math.sin(t * 2 + i) * dt * .5; });
  };
}

/* ---------- 鋼：不落堡壘 ---------- 高舉巨錘蓄力 → 躍起重砸 BOSS → 光柱與六角護盾 */
function cineGou(C) {
  const { m, L, Q, on, shot, B0, keep } = C, GO = 0xffc23d, A = cineAssets(); C.dur = 4.2; m.setDrawn(true); const land = Q(-3.1, 0, 0), stand = Q(-4.8, .4, 0);
  shot(0, .85, [L(3.6, 1.5, .55), L(0, 0, 1.6), 46], [L(3.0, 1.1, .6), L(0, 0, 1.75), 44]);
  shot(.85, 1.28, [Q(-4.4, 4.6, .5), L(1.5, 0, 2.8), 60], [Q(-4.6, 5.2, .5), Q(-2.2, 0, 3.8), 56]);
  shot(1.28, 2.35, [Q(-5.5, 7, 1.7), Q(-1, 0, 2.1), 52], [Q(-6.4, 8, 2.3), Q(-1, 0, 2), 50]);
  shot(2.35, 4.2, [Q(-9.4, 1.5, .9), Q(-4.6, .1, 1.6), 46], [Q(-10.4, 2.0, 1.2), Q(-4.4, 0, 1.9), 48]);
  const rocks = []; for (let i = 0; i < 34; i++) { const r = keep(new THREE.Mesh(A.rock, A.rockM)); r.scale.setScalar(rand(.35, 1.1)); const a = rand(0, TAU), d = rand(.7, 2.1); r.position.copy(C.P0).add(new V3(Math.sin(a) * d, rand(-.5, 0), Math.cos(a) * d)); r.castShadow = true; rocks.push({ r, v: new V3(0, rand(.8, 2.2), 0), w: new V3(rand(-3, 3), rand(-3, 3), rand(-3, 3)) }); }
  const crack = keep(new THREE.Mesh(new THREE.PlaneGeometry(11, 11), addMat({ map: A.crackT, opacity: 0 }))); crack.rotation.x = -Math.PI / 2; crack.position.copy(Q(-1.2, 0, .06));
  const dome = keep(new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16, 0, TAU, 0, Math.PI / 2), addMat({ map: A.hexT, color: 0xd89020, opacity: 0 }))), shell = keep(new THREE.Mesh(dome.geometry, addMat({ color: 0x6a4208, opacity: 0, side: THREE.FrontSide }))); dome.position.copy(stand); shell.position.copy(stand);
  const pil = keep(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 26, 24, 1, true), addMat({ color: 0x5a3406, side: THREE.BackSide }))), pil2 = keep(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 26, 16, 1, true), addMat({ color: 0x8a5a14, side: THREE.BackSide }))); for (const p of [pil, pil2]) { p.position.copy(stand).setY(13); p.visible = false; }
  C.pose = { ra: -2.85, la: -2.6, raz: -.25, laz: .5, er: -.35, el: -.6, lx: -.25, rx: .25, kl: .25, kr: .2, lean: -.15, hx: -.1, wind: .5, sp: 9 };
  on(0, () => { shock(P.pos, 5, GO, .6); sfx('tele'); });
  for (let i = 0; i < 6; i++) on(.05 + i * .12, () => { arcFx(P.pos.clone().setY(.5 + i * .42), 1.5 - i * .1, i % 2 ? 0xb88838 : 0xa86c10, [rand(-.3, .3), i * 1.4, rand(-.3, .3)], .5, 8); spark(P.pos.clone().setY(2.9), 0xffd070, 7, 4, .4, .4); sfxTone(300 + i * 90); });
  on(.8, () => { m.tip.getWorldPosition(V_); flash(V_, 0xffb040, 3, .2); });
  on(.85, () => { shock(P.pos, 5, GO, .4); C.pose = { ra: -2.95, la: -2.7, raz: -.25, laz: .5, er: -.6, el: -.8, lx: -1.2, rx: .5, kl: 1.6, kr: 1.1, lean: -.4, hx: .25, wind: 1.4, trail: 1, sp: 20 }; sfx('dodge'); C.jump = 1; });
  on(1.17, () => { C.pose = { ra: -.95, la: -.9, raz: -.2, laz: .5, er: -.05, el: -.3, lx: -.9, rx: .6, kl: 1.1, kr: .7, lean: .7, hx: -.2, wind: 1.6, trail: 1, sp: 34 }; });
  on(1.28, () => { // 錘頭砸在 BOSS 頭上
    const h = Q(-1.1, 0, 4.2); burst(h, 4.6, GO, .6); flash(h, 0xffc060, 8, .2); for (const a of [-.5, .1, .7]) arcFx(h, 3.4, 0xc07818, [Math.PI / 2 + a, C.ang, a], .4, 5); spark(h, 0xffd070, 40, 20, .9, .8); shock(Q(-1, 0, 0), 12, GO, .7); shock(Q(-1, 0, 0), 7, 0xffffff, .4); C.boom = 1; bossPoseSet('slamHit'); G.shake = 1.4; G.hitstop = .4; sfx('boom'); sfx('break');
    rocks.forEach((k, i) => { const a = rand(0, TAU); k.r.position.copy(Q(-1.2, 0, .2)).addScaledVector(dirOf(a), rand(.8, 2.4)); k.v.copy(dirOf(a)).multiplyScalar(rand(3, 9)).setY(rand(5, 12)); });
  }, () => hitBoss(900, 40, { heavy: 1, crit: .12, en: 0, color: GO, at: Q(-1.1, 0, 4.3) }));
  on(1.5, () => bossPoseSet('broken'));
  on(1.75, () => { C.pose = { ra: -.8, la: -.7, raz: -.15, laz: .4, er: -.1, el: -.4, lx: -.8, rx: .4, kl: 1.2, kr: .9, lean: .55, hx: .1, wind: .2, sp: 12 }; });
  on(2.35, () => { P.pos.copy(stand); C.y = 0; P.face = C.ang + Math.PI; C.pose = { ra: -.12, raz: .42, er: -.1, la: .12, laz: -.12, el: -.35, lx: -.1, rx: .1, lean: -.04, hx: .05, wind: .9, sp: 60 }; pil.visible = pil2.visible = true; shock(stand, 6, GO, .6); burst(stand.clone().setY(1), 2.6, GO, .4); G.shake = .5; sfx('skill'); bossPoseSet('stagger'); },
    () => { P.shield = Math.min(900, P.shield + 400); CH.forEach(c => { if (c.alive) c.hp = Math.min(c.def.maxHp, c.hp + Math.round(c.def.maxHp * .15)); }); dmgNum(stand.clone().setY(2.9), '全隊 +15%', 'heal'); });
  on(2.7, () => { C.dome = 2.7; shock(stand, 5, 0xffe27a, .5); sfx('perfect'); });
  C.upd = (t, dt) => {
    if (C.jump && !C.boom) { const k = clamp((t - .85) / .43, 0, 1); P.pos.lerpVectors(C.P0, land, k); C.y = Math.sin(Math.min(1, k * .82) * Math.PI * .72) * 4.4; } else if (C.boom && t < 2.35) C.y = Math.max(0, C.y - dt * 11);
    for (const k of rocks) { if (C.boom) k.v.y -= 17 * dt; else if (k.r.position.y > 1.9) k.v.y *= .9; k.r.position.addScaledVector(k.v, dt); if (C.boom && k.r.position.y < .1) { k.r.position.y = .1; k.v.set(k.v.x * .5, 0, k.v.z * .5); } else { k.r.rotation.x += k.w.x * dt; k.r.rotation.y += k.w.y * dt; } }
    crack.material.opacity = C.boom ? clamp(1 - (t - 2.6) / 1.4, 0, 1) : 0;
    const w = t > 2.35 ? cineEase(clamp((t - 2.35) / .15, 0, 1)) * (t > 3.7 ? Math.max(.01, 1 - (t - 3.7) * 2) : 1) * (1 + Math.sin(t * 40) * .05) : .01; pil.scale.set(1.15 * w, 1, 1.15 * w); pil2.scale.set(.6 * w, 1, .6 * w); if (t > 2.35 && Math.random() < dt * 30) spark(stand.clone().add(new V3(rand(-.8, .8), .2, rand(-.8, .8))), 0xffd070, 2, 7, .35, .7);
    const q = C.dome ? cineEase(clamp((t - C.dome) / .45, 0, 1)) : 0; dome.scale.setScalar(.01 + 2.7 * q); shell.scale.setScalar(.01 + 2.68 * q); dome.material.opacity = q * (.62 + Math.sin(t * 8) * .12); shell.material.opacity = q * .3; dome.rotation.y = t * .25;
  };
  C.final = () => { P.pos.copy(stand); };
}

/* ---------- 扇子：千華·狂嵐 ---------- 展扇起風 → 連揮風刃 → 龍捲捲住 BOSS → 合扇引爆 */
function cineFan(C) {
  const { m, L, Q, on, shot, B0 } = C, col = CHARS[P.ci].color, light = 0xffe6d8; C.dur = 4.1; m.setDrawn(true);
  shot(0, .85, [L(2.6, 1.3, 1.2), L(0, 0, 1.25), 40], [L(2.1, .7, 1.35), L(0, 0, 1.3), 36]);
  shot(.85, 2.0, [L(-2.8, 1.7, 1.9), Q(-1, 0, 2.1), 52], [L(-2.2, 2.3, 2.1), Q(-1, 0, 2.3), 50]);
  shot(2.0, 3.05, [Q(-6.5, 5.5, 2.2), Q(0, 0, 2.7), 52], [Q(-3, 8, 3.6), Q(0, 0, 2.8), 52]);
  shot(3.05, 4.1, [L(3, 1.2, 1.3), L(0, .1, 1.35), 42], [L(3.6, 1.6, 1.35), L(0, .1, 1.45), 46]);
  C.pose = { lx: -.2, rx: .25, kl: .2, kr: .2, tw: .2, ra: .4, er: -.6, wind: .7 }; m.char.hold(HOLD.fan.ready, 12);
  on(0, () => { shock(P.pos, 4, col, .7); petals(P.pos.clone().setY(.5), 60, 5, 1.7); });
  for (const t of [.2, .4, .6]) on(t, () => arcFx(P.pos.clone().setY(.3 + t), 1.4 + t, col, [rand(-.2, .2), rand(0, TAU), rand(-.2, .2)], .4, 9));
  for (let i = 0; i < 5; i++) { // 每揮一次，風刃飛出去打在 BOSS 身上
    const at = Q(-1.3, (i % 2 ? .5 : -.5), 1.6 + i * .5), t0 = .95 + i * .2;
    on(t0, () => { const k = i % 2 ? 'slashL' : 'slashR'; m.char.hold({ L: swingAt(k, .9).L }, 34); C.pose = { lx: i % 2 ? -.45 : .3, rx: i % 2 ? .35 : -.45, kl: .3, kr: .3, tw: i % 2 ? .55 : -.55, ra: .5, er: -.6, wind: .9, sp: 34, trail: 1 }; bladeLine(P.pos.clone().setY(1.3), at, .06, col, .2); sfx('swing'); });
    on(t0 + .09, () => { arcFx(at, 2.4, i % 2 ? light : col, [rand(-.5, .5), C.ang + Math.PI, rand(-.9, .9)], .36, i % 2 ? 7 : -7); petals(at, 14, 5, 1.3); }, () => hitBoss(120, 3, { color: col, en: 0, at }));
  }
  on(2.0, () => { bossPoseSet('stagger'); shock(B0, 8, col, .6); sfx('ult'); });
  for (let i = 0; i < 12; i++) { const h = .5 + i * .42, at = B0.clone().addScaledVector(dirOf(C.ang + Math.PI + rand(-.9, .9)), 1.3).setY(1.4 + (i % 5) * .7); on(2.02 + i * .08, () => { for (const k of [0, 1]) arcFx(B0.clone().setY(h + k * .25), 2.7 + i * .2 + k * .5, (i + k) % 2 ? light : col, [rand(-.12, .12), i * 1.1 + k * 3, rand(-.12, .12)], .75, 14); if (i % 3 === 0) petals(B0.clone().setY(h), 26, 9, 1.6); G.shake = Math.max(G.shake, .25); }, i % 2 ? () => hitBoss(110, 2, { color: col, en: 0, at }) : null); }
  on(3.05, () => { P.pos.copy(C.P0); C.pose = { lx: -.1, rx: .12, kl: .05, kr: .1, tw: .1, ra: .1, er: -.4, hx: .08, wind: .3, sp: 40 }; m.char.hold(HOLD.fan.ready, 20); });
  on(3.4, () => { m.setDrawn(false); m.char.hold(null, 20); tone2(); });
  on(3.48, () => { burst(Q(0, 0, 2.6), 5, col, .7); petals(Q(0, 0, 2.6), 220, 14, 2.4); shock(B0, 10, col, .6); bossPoseSet('broken'); C.pose.wind = 1.5; G.shake = .8; sfx('boom'); }, () => hitBoss(1150, 28, { heavy: 1, crit: .5, en: 0, color: col, at: Q(-1.2, 0, 2.6) }));
  C.upd = () => {};
}

/* ---------- 弓：天穹·箭雨 ---------- 朝天一箭 → 箭雨落在 BOSS 身上 → 滿弓貫穿 */
function cineBow(C) {
  const { m, L, Q, on, shot, B0, keep } = C, col = CHARS[P.ci].color, A = cineAssets(), H = HOLD.bow.fight; C.dur = 4.2; m.setDrawn(true);
  shot(0, .95, [L(2.9, 1.5, .8), L(0, 0, 1.4), 44], [L(2.4, .9, .9), L(0, 0, 1.5), 40]);
  shot(.95, 2.45, [Q(-7, 4.5, 1.6), Q(0, 0, 3.6), 56], [Q(-6, 6, 3), Q(0, 0, 2.8), 54]);
  shot(2.45, 3.15, [L(1.7, 1.1, 1.5), L(0, .1, 1.45), 36], [L(1.4, .8, 1.52), L(0, .1, 1.47), 32]);
  shot(3.15, 4.2, [L(-2.6, 1.5, 1.9), Q(0, 0, 2.3), 50], [L(-3.2, 1.9, 2.1), Q(0, 0, 2.5), 52]);
  const sky = keep(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), addMat({ map: A.ringT, color: col }))); sky.rotation.x = -Math.PI / 2; sky.position.copy(B0).setY(11); sky.visible = false; let ringT = 0;
  const aimPose = lean => ({ lx: -.35, rx: .4, kl: .15, kr: .2, tw: -.85, lean, hy: .85, wind: .5, sp: 18 });
  C.pose = aimPose(-.45); m.char.hold(H, 14); m.char.draw = 1;
  on(0, () => { shock(P.pos, 4, col, .7); spark(P.pos.clone().setY(.3), col, 24, 8, .5, .9); });
  on(.75, () => { m.char.draw = 0; m.char.tipsO[0].getWorldPosition(V_); flash(V_, col, .9, .2); bladeLine(V_.clone(), Q(-1, 0, 11), .06, col, .5); sfx('shoot'); });
  on(.95, () => { sky.visible = true; shock(B0, 7, col, .6); sfx('tele'); });
  for (let i = 0; i < 26; i++) { const r = Math.sqrt(rand(0, 1)) * 3, a = rand(0, TAU), hit = i % 3 === 0, to = hit ? B0.clone().addScaledVector(dirOf(C.ang + Math.PI + rand(-1, 1)), 1.2).setY(rand(1.6, 4)) : B0.clone().add(new V3(Math.sin(a) * r, 0, Math.cos(a) * r)).setY(.1);
    on(1.1 + i * .05, () => { bladeLine(to.clone().add(new V3(rand(-.6, .6), 9 - to.y, rand(-.6, .6))), to, .045, i % 4 ? col : 0xffffff, .24); spark(to, col, 5, 7, .4); if (i % 4 === 0) { sfx('hit'); G.shake = Math.max(G.shake, .22); } if (i === 9) bossPoseSet('stagger'); }, hit ? () => hitBoss(135, 3, { color: col, en: 0, proj: 1, at: to }) : null); }
  on(2.45, () => { sky.visible = false; C.pose = aimPose(.02); m.char.draw = 1; sfxTone(1500); });
  for (const t of [2.6, 2.8, 3.0]) on(t, () => { m.char.tipsO[0].getWorldPosition(V_); flash(V_, col, .35 + (t - 2.6) * .5, .16); });
  on(3.2, () => { m.char.draw = 0; bladeLine(P.pos.clone().setY(1.45), Q(9, 0, 2.8), .24, col, .6); bladeLine(P.pos.clone().setY(1.45), Q(10, 0, 2.85), .09, 0xffffff, .6); burst(Q(0, 0, 2.5), 5, col, .8); shock(B0, 11, col, .7); spark(Q(0, 0, 2.5), 0xffffff, 34, 18, .8, 1); bossPoseSet('broken'); G.shake = .9; G.hitstop = .2; sfx('boom'); }, () => hitBoss(1250, 28, { heavy: 1, crit: .5, en: 0, color: col, at: Q(-1.2, 0, 2.5) }));
  on(3.75, () => { m.char.hold(HOLD.bow.ready, 10); C.pose = { lx: -.06, rx: .08, tw: 0, hy: 0, wind: .3, sp: 9 }; });
  C.upd = (t, dt) => { if (sky.visible) { ringT = Math.min(1, ringT + dt * 4); sky.scale.setScalar(10 * ringT); sky.rotation.z += dt * .8; } };
}
