/* 扇子與弓：任何一位角色都能拿的武器。裝上後 char.kind 變成 'fan'／'bow'，握法、招式、大招都跟著換。
   要在 kit.js、glbchar.js、parts.js 之後、各角色檔之前載入。 */
const FANS = {
  fan: { leaf: ['#7a1224', '#c8283c', '#f0b45a'], rib: 0x2a2024, trim: 0xd8a94e, glow: 0xff6a5a, art: 'sakura' },
  fan2: { leaf: ['#17181e', '#343946', '#8a93a6'], rib: 0x50565f, trim: 0xb8c0cc, glow: 0x7fd8ff, art: 'steel', blade: 1 },
  fan3: { leaf: ['#5a3c14', '#a87a34', '#f4e2b0'], rib: 0x2c2422, trim: 0xe2b65a, glow: 0xffc860, art: 'vine' }
};
const BOWS = { bow: { limb: 0x8e2230, wrap: 0x2a2024, trim: 0xd8a94e, glow: 0xff9a7a }, bow2: { limb: 0x3b4150, wrap: 0x1b1d24, trim: 0xa9b2c2, glow: 0x4fe6ff, tech: 1 } };
const isGear = id => !!(FANS[id] || BOWS[id]);
function gearWeapon(K, C, id, off = [.004, -.062, .012], S = 1) {
  const { PI, strand, bag, put, box, group, tx, poly, tm, cyl, build } = K, hand = group(C.bones['Hand.L'], ...off), w = group(hand, 0, 0, 0), stow = group(C.bones[FANS[id] ? 'Hips' : 'Chest'], 0, 0, 0), st = group(stow, 0, 0, 0), b = bag(w), sb = bag(st), X = [1, 0, 0];
  hand.scale.setScalar(S); hand.quaternion.setFromAxisAngle(new V3(0, 1, 0), -C.twist).multiply(new THREE.Quaternion().setFromAxisAngle(new V3(1, 0, 0), PI / 2 - .3)); // 局部 +z：扇面中線／弓的上臂；+y：扇緣／射擊方向
  const gripL = { pos: hand.position.clone(), q: hand.quaternion.clone(), obj: hand }, o3 = (x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); w.add(o); return o; }, res = { groups: [hand, stow] };
  if (FANS[id]) {
    const F = FANS[id], A = 1.12, N = 13, R0 = .14, R1 = .4, z0 = -.045, rib = tm(F.rib, { kind: 'gloss' }), trim = tm(F.trim, { kind: 'metal' });
    const map = tx(512, 256, g => { // 左右＝扇面角度，上＝外緣
      const gr = g.createLinearGradient(0, 256, 0, 0); gr.addColorStop(0, F.leaf[0]); gr.addColorStop(.7, F.leaf[1]); gr.addColorStop(1, F.leaf[1]); g.fillStyle = gr; g.fillRect(0, 0, 512, 256); g.fillStyle = F.leaf[2]; g.fillRect(0, 0, 512, 15); g.fillRect(0, 24, 512, 4); g.fillRect(0, 243, 512, 5);
      g.strokeStyle = g.fillStyle = F.leaf[2]; g.lineCap = 'round';
      if (F.art === 'sakura') { // 落日、枝條與白櫻
        g.globalAlpha = .9; g.beginPath(); g.arc(350, 120, 52, 0, TAU); g.fill(); g.globalAlpha = 1; g.strokeStyle = '#3a1216'; g.lineWidth = 8; g.beginPath(); g.moveTo(0, 176); g.quadraticCurveTo(110, 170, 190, 112); g.quadraticCurveTo(250, 74, 330, 92); g.stroke(); g.lineWidth = 5; g.beginPath(); g.moveTo(120, 154); g.quadraticCurveTo(180, 176, 236, 160); g.stroke();
        for (const [x, y, r] of [[60, 158, 25], [130, 128, 30], [196, 92, 24], [232, 162, 26], [296, 84, 28], [432, 170, 22], [458, 84, 18], [30, 88, 16]]) { g.fillStyle = '#fff1f2'; for (let k = 0; k < 5; k++) { const a = k * TAU / 5 + x; g.beginPath(); g.ellipse(x + Math.cos(a) * r * .55, y + Math.sin(a) * r * .55, r * .52, r * .4, a, 0, TAU); g.fill(); } g.fillStyle = '#e2566e'; g.beginPath(); g.arc(x, y, r * .2, 0, TAU); g.fill(); }
      } else if (F.art === 'vine') { g.lineWidth = 4; for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { g.beginPath(); for (let t = 0; t < 20; t++) { const a = t * .42, r = 34 * (1 - t / 22); g.lineTo(30 + i * 56 + s * Math.cos(a) * r, 135 + s * 32 + s * Math.sin(a) * r); } g.stroke(); } }
      else { g.lineWidth = 3; for (let i = 0; i < 13; i++) { g.globalAlpha = .7; g.beginPath(); g.moveTo(i * 42, 236); g.lineTo(i * 42 + 18, 60); g.stroke(); } g.globalAlpha = 1; }
    });
    const leaf = build(5, 96, (u, j) => { const f = u < .5, q = f ? u * 2 : 2 - u * 2, a = -A + 2 * A * q, r = R0 + (R1 - R0) * j / 4, zig = Math.abs((q * (N - 1)) % 1 - .5) * .02 * (r / R1); return [(f ? .0016 : -.0016) + zig - .005, Math.sin(a) * r, z0 + Math.cos(a) * r]; }, (u, v) => [u < .5 ? u * 2 : 2 - u * 2, v]);
    put(b, leaf, tm(0xe6e0e2, { map, side: THREE.DoubleSide }));
    for (let i = 0; i < N; i++) { const a = -A + 2 * A * i / (N - 1), e = i === 0 || i === N - 1, L = e || F.blade ? R1 + (F.blade ? .035 : .004) : R0 + .03; put(b, strand([[.001, Math.sin(a) * .0, z0], [.001, Math.sin(a) * L * .5, z0 + Math.cos(a) * L * .5], [.001, Math.sin(a) * L, z0 + Math.cos(a) * L]], t => (e ? .009 : .0055) * (F.blade && t > .93 ? (1 - t) / .07 + .05 : 1), e ? .006 : .0035, X, 6, 14), e || !F.blade ? rib : trim, { line: e ? 1 : 0 }); }
    put(b, cyl(.012, .012, .02, 12), trim, { z: z0, rz: PI / 2 }); const cord = tm(id === 'fan2' ? 0x3a5a7a : 0xb82636); put(b, strand([[0, 0, z0], [.004, -.02, z0 - .05], [0, -.01, z0 - .11]], () => .0035, .0035, X, 6, 10), cord); put(b, cyl(.005, .013, .06, 10), cord, { y: -.01, z: z0 - .135, rx: -PI / 2 });
    stow.position.set(.15, .1, .02); st.rotation.set(.35, 0, -.12); put(sb, box(.026, .3, .036, .006), rib, { y: -.02 }); put(sb, box(.03, .02, .04, .004), trim, { y: .12 }); put(sb, box(.03, .012, .04, .004), trim, { y: -.15 });
    const tr = { tip: o3(0, 0, z0 + R1), base: o3(0, 0, z0 + R0) }; Object.assign(res, { on() { C.kind = 'fan'; C.trailO = tr; } });
  } else {
    const W = BOWS[id], limb = tm(W.limb, { kind: 'gloss' }), wrap = tm(W.wrap), trim = tm(W.trim, { kind: 'metal' }), glow = glowMat(W.glow), P = W.tech ? [[.012, .05], [.055, .14], [.035, .32], [-.05, .5], [-.075, .6]] : [[.0, .05], [.028, .16], [.022, .34], [-.05, .54], [-.09, .66], [-.07, .74]], ty = P[P.length - 1][0] - .004, tz = P[P.length - 1][1] - .02;
    const bowOf = (B_, full) => {
      put(B_, cyl(.0145, .0145, .13, 12), wrap, { rx: PI / 2 }); for (const z of [-.068, .068]) put(B_, cyl(.019, .019, .012, 12), trim, { z, rx: PI / 2 });
      for (const s of [-1, 1]) {
        put(B_, strand(P.map(p => [0, p[0], s * p[1]]), t => (W.tech ? .024 : .0165) * (1 - t * .55), W.tech ? .009 : .0105, X, 8, 26), limb);
        if (W.tech) { put(B_, strand(P.slice(0, 4).map(p => [0, p[0] + .003, s * p[1]]), () => .0045, .0105, X, 6, 20), glow, { line: 0 }); put(B_, box(.026, .03, .05, .005), trim, { y: .04, z: s * .12, rx: s * -.4 }); put(B_, cyl(.026, .026, .012, 16), trim, { y: P[4][0], z: s * P[4][1], rz: PI / 2 }); }
        else { for (const k of [.24, .44]) put(B_, box(.026, .034, .014, .003), trim, { y: k < .3 ? .028 : -.012, z: s * k }); put(B_, K.sph(.012), trim, { y: P[5][0], z: s * P[5][1] }); }
      }
      if (!full) for (const s of [-1, 1]) put(B_, strand([[0, ty, s * tz], [0, ty, 0]], () => .0016, .0016, X, 5, 3), glow, { line: 0 });
    };
    bowOf(b, true); stow.position.set(-.02, .04, -.175); st.rotation.set(0, 0, .55); const lay = group(st, 0, 0, 0); lay.rotation.set(PI / 2, 0, PI / 2); lay.scale.setScalar(.92); bowOf(bag(lay), false);
    // 弦與箭：每幀跟著右手拉開
    const line = () => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.0018, .0018, 1, 5), glow); w.add(m); return m; }, s1 = line(), s2 = line(), arrow = group(w, 0, 0, 0), ab = bag(arrow), U = new V3(0, 1, 0);
    put(ab, cyl(.0045, .0045, .74, 8), wrap, { y: .37 }); put(ab, new THREE.CylinderGeometry(.0004, .013, .06, 6), glow, { y: .76, line: 0 }); for (let i = 0; i < 3; i++) put(ab, box(.002, .08, .026, .0008), i ? trim : limb, { x: Math.sin(i * TAU / 3) * .012, z: Math.cos(i * TAU / 3) * .012, y: .06, ry: i * TAU / 3, line: 0 });
    let k = 0; const nock = new V3(), end = new V3(), tip = o3(0, .35, 0);
    const tick = dt => { k += ((C.draw || 0) - k) * Math.min(1, dt * (C.draw ? 16 : 60)); nock.set(0, ty - .385 * k, 0); for (const [m, s] of [[s1, 1], [s2, -1]]) { end.set(0, ty, s * tz); const L = end.distanceTo(nock); m.position.copy(end).add(nock).multiplyScalar(.5); m.scale.set(1, L, 1); m.quaternion.setFromUnitVectors(U, end.sub(nock).divideScalar(L)); } arrow.visible = k > .12; arrow.position.copy(nock); };
    tick(1); Object.assign(res, { on() { C.kind = 'bow'; C.tick = tick; C.tipsO = [tip, tip]; } });
  }
  const on = res.on; res.on = () => { on(); C.grips = { L: gripL, R: { pos: new V3(-off[0], off[1], off[2]) } }; C.extra = [w, st]; C.drawn = v => { w.visible = v; st.visible = !v; C.gripTo = v ? 1 : 0; C.gripSide = 'L'; }; C.drawn(C.isDrawn || false); };
  return res;
}
