/* 鋼：身體由使用者的「HEAVY HAMMER WARRIOR」設定圖轉成 3D（gou_model.js，產生程式在 殘響行動_模型測試/sheet_model.py），
   臉、頭髮、重錘由程式產生。正面為 +z。要在 kit.js、glbchar.js、gou_model.js 之後、game.js 之前載入。 */
function makeGou(def) {
  const K = modelKit(.004), { PI, loft, strand, bag, put, box, group, tx, poly, tm, cyl } = K;
  const R = K.rig(def, { hip: .95, torso: 1.166, head: .59, legX: .117, thigh: .32, armX: .233, armY: .428, upper: .266, spread: .26 }), { tail } = R;
  const C = glbChar(GOU_MODEL, R, { scale: 1.06, line: .0032, mat: [{ color: 0xe6e2e0 }] });
  const hazT = tx(128, 64, g => { g.fillStyle = '#eaa925'; g.fillRect(0, 0, 128, 64); for (let i = 0; i < 4; i++) poly(g, '#cf3a2a', [[14 + i * 26, 48], [26 + i * 26, 48], [38 + i * 26, 16], [26 + i * 26, 16]]); g.strokeStyle = '#8a5f12'; g.lineWidth = 4; g.strokeRect(2, 2, 124, 60); });
  const haz = tm(0xe8e4de, { map: hazT, kind: 'gloss' }), yellow = tm(0xd89c22, { kind: 'gloss' }), brownD = tm(0x40332b), brown = tm(0x58473c), steel = tm(0x8b9099, { kind: 'metal' }), gun = tm(0x5b5f68, { kind: 'metal' }), red = tm(0xc32e36), glow = glowMat(def.color), skin = tm(0xdcae92, { kind: 'skin' });
  /* ---------- 會飄動的紅色織帶 ---------- */
  const strap = (p, x, y, z, len, base, k, w, side) => { const t = tail(p, x, y, z, base, k), b = bag(t); put(b, strand([[0, 0, 0], [side * len * .1, -len * .5, .008], [side * len * .16, -len, 0]], () => w, .0028, [side * .8, 0, z < 0 ? -.6 : .6], 6, 8), red); put(b, new THREE.TorusGeometry(w * .9, .003, 6, 10), steel, { x: side * len * .16, y: -len - .008 }); };
  for (const [k, s] of [['R', -1], ['L', 1]]) { strap(C.bones['UpperArm.' + k], s * .15, -.12, .01, .22, .02, .5, .011, s); strap(C.bones['UpperLeg.' + k], s * .125, -.13, .0, .2, .02, .35, .011, s); strap(C.bones.Chest, s * .108, .13, -.165, .5, .02, .4, .015, 0); }

  /* ---------- 頭：黑色凌亂短髮、琥珀挑染 ---------- */
  const face = K.faceMat({ skin: '#fbd9c2', shade: 'rgba(170,100,85,.45)', iris: ['#4a2408', '#8a4c10', '#d08a24', '#f5c766'], rim: '#4a2810', pupil: '#2c1406', lash: '#1b1518', brow: '#231c20', tilt: .07, browTilt: 12, browW: 8, male: true, sx: 1.0, sy: .8, under: 'rgba(120,65,50,.7)', mouth: '#8a4438', smile: 3, lip: 'rgba(190,100,85,.2)' });
  const FK = .82, headG = K.mountHead(C, FK, .145 * FK - .006, .03), hb = bag(headG); K.headMesh(hb, face, skin, 1.09);
  const hair = tm(0xffffff, { map: K.hairTex('#2c272b', '#231f23', '#3a3033', 'rgba(160,135,120,.12)'), kind: 'hair', hi: 0x8a6c48 });
  put(hb, loft([[-.07, .075, .07, 0, -.04], [-.03, .104, .104, 0, -.014], [.02, .11, .116, 0, -.007], [.062, .11, .116, 0, -.007]], { a0: 1.35, a1: TAU - 1.35, seg: 24 }), hair); put(hb, loft([[.055, .11, .116, 0, -.007], [.1, .104, .11, 0, -.008], [.14, .078, .084, 0, -.009], [.16, .046, .05, 0, -.01], [.168, .002, .002, 0, -.01]], { seg: 28 }), hair);
  const amber = tm(0xb98a3c);
  // 髮束的受光法線改用整顆頭的弧面，高光才會是一圈，不會每束各閃一塊
  const ball = { light: (x, y, z) => { const v = [x / .12, (y - .02) / .15 + .1, (z + .01) / .125], l = Math.hypot(...v) || 1; return v.map(q => q / l); } };
  for (let i = 0; i < 8; i++) { const a = (i - 3.5) * .27, r = .124, x = Math.sin(a), z = Math.cos(a), e = [-.03, -.045, -.01, -.035, -.012, -.04, -.03, -.045][i], dx = [.014, -.014, .018, -.016, .018, -.016, .016, -.012][i]; put(hb, strand([[x * .03 - .01, .165, z * .03], [x * .088, .145, z * .1], [x * r, .07, z * r * 1.04], [x * r + dx, e, z * r * 1.02]], t => t < .3 ? .014 + t * .05 : .029 * (1 - Math.pow((t - .3) / .7, 1.9) * .97), .009), hair, ball); }
  put(hb, strand([[.05, .15, .075], [.082, .11, .09], [.104, .04, .083], [.1, -.012, .092]], t => .009 * (1 - Math.pow(t, 3) * .95), .007), amber);
  for (let k = 0; k < 6; k++) for (let i = 0; i < 13; i++) {
    const a = .8 + (i + (k % 2) * .5) * (TAU - 1.6) / 12.5, x = Math.sin(a), z = Math.cos(a), y0 = [.16, .14, .11, .075, .035, -.01][k], r = [.03, .066, .092, .107, .112, .106][k], j = (i * 7 + k * 5) % 5, o = [.05, .056, .05, .038, .028, .012][k] + j * .008, L = [.075, .085, .09, .085, .078, .07][k] + j * .006;
    put(hb, strand([[x * r * .5, y0 + .022, z * r * .5 - .008], [x * (r + .008), y0 + .002, z * (r + .008) - .008], [x * (r + o * .55), y0 - L * .55, z * (r + o * .55) - .008], [x * (r + o), y0 - L, z * (r + o) - .008]], t => .03 * (1 - Math.pow(t, 2.4) * .97), .007, [x * .85, .35, z * .85], 6, 10), hair, ball);
  }
  put(hb, strand([[0, .155, .02], [.02, .2, .03], [.055, .205, .05]], t => .016 * (1 - t * .95), .008, [0, .3, 1], 6, 7), hair);

  /* ---------- 重錘：局部 +z 為錘頭方向 ---------- */
  const hammer = b => {
    put(b, cyl(.021, .021, 1.2, 12), steel, { z: .32, rx: PI / 2 }); put(b, cyl(.028, .028, .5, 12), brownD, { z: -.05, rx: PI / 2 }); for (let i = 0; i < 5; i++) put(b, new THREE.TorusGeometry(.029, .004, 5, 12), brown, { z: -.24 + i * .095, rx: .35, line: 0 });
    put(b, cyl(.031, .031, .03, 12), red, { z: .22, rx: PI / 2 }); put(b, cyl(.031, .031, .06, 8), yellow, { z: -.32, rx: PI / 2 }); put(b, new THREE.TorusGeometry(.035, .014, 6, 8), gun, { z: -.38, rx: PI / 2 });
    put(b, box(.08, .08, .15, .012), yellow, { z: .74 }); put(b, cyl(.034, .034, .06, 8), yellow, { z: .64, rx: PI / 2 }); put(b, strand([[.0, .05, .68], [.0, .12, .72], [.0, .13, .8], [.0, .12, .86]], () => .011, .011, [1, 0, 0], 8, 8), red);
    put(b, box(.23, .24, .23, .025), gun, { z: .92 }); for (const x of [-1, 1]) { put(b, box(.012, .1, .1, .004), steel, { x: x * .118, z: .92, line: 0 }); put(b, box(.014, .06, .022, .003), glow, { x: x * .12, y: .012, z: .905, rx: .5, line: 0 }); put(b, box(.014, .06, .022, .003), glow, { x: x * .12, y: -.012, z: .935, rx: .5, line: 0 }); }
    for (const y of [-1, 1]) { put(b, cyl(.07, .07, .05, 12), steel, { y: y * .14, z: .92 }); put(b, new THREE.BoxGeometry(.27, .16, .27), haz, { y: y * .235, z: .92 }); put(b, box(.25, .05, .25, .02), steel, { y: y * .335, z: .92 }); put(b, box(.276, .014, .276, .004), glow, { y: y * .152, z: .92, line: 0 }); }
  };
  const W = group(C.bones['Hand.L'], .006, -.085, .02); W.quaternion.setFromAxisAngle(new V3(0, 1, 0), -C.twist).multiply(new THREE.Quaternion().setFromAxisAngle(new V3(1, 0, 0), PI / 2 - .25)); W.scale.setScalar(1.15); hammer(bag(W));
  const carry = group(C.bones.Chest, .25, -.12, -.34); carry.quaternion.setFromUnitVectors(new V3(0, 0, 1), new V3(-.62, .78, 0).normalize()); hammer(bag(carry));
  const tip = new THREE.Object3D(), base = new THREE.Object3D(); tip.position.set(0, 0, 1.1); base.position.set(0, 0, .6); W.add(tip, base);
  C.grips = { L: { pos: W.position.clone(), q: W.quaternion.clone(), obj: W }, R: { pos: new V3(-.006, -.085, .02) }, two: -.26 };
  return R.done({ tip, base, char: C, snapshot: mat => C.snapshot(mat, [headG, W, carry]), setDrawn: on => { W.visible = on; carry.visible = !on; C.gripTo = on ? 1 : 0; C.gripSide = 'L'; } });
}
