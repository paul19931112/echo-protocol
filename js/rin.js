/* 凜：身體由使用者的角色設定圖轉成 3D（rin_model.js，產生程式在 殘響行動_模型測試/sheet_model.py），
   臉、頭髮、太刀由程式產生。正面為 +z。要在 kit.js、glbchar.js、rin_model.js 之後、game.js 之前載入。 */
// 身形曲線：g=以 c 為中心、寬 w 的鐘形；軀幹收腰、腿收膝與腳踝
const bell = (y, c, w) => Math.exp(-Math.pow((y - c) / w, 2));
const curve = (y, P) => { if (y <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (y <= P[i][0]) { const t = (y - P[i - 1][0]) / (P[i][0] - P[i - 1][0]), k = t * t * (3 - 2 * t); return P[i - 1][1] + (P[i][1] - P[i - 1][1]) * k; } return P[P.length - 1][1]; };
function figure(o) { // o: waist/bust/hip 高度、waistK 收腰、bustZ 前胸弧度、hipK、leg 曲線、legX、legZ、armK 手臂粗細
  return (v, w) => {
    const body = Math.max(0, 1 - w.arm - w.head), pure = Math.min(1, Math.max(0, (w.leg - .93) / .05));
    if (w.arm > .02) { const A = o.arm, t = Math.min(1, Math.max(0, (A[0][1] - v.y) / (A[0][1] - A[1][1]))), cx = v.x - w.sd * (A[0][0] + (A[1][0] - A[0][0]) * t), k = 1 + (curve(t, o.armK) - 1) * w.arm, cz = A[0][2]; if (k !== 1) { v.x -= cx * (1 - k) + w.sd * (o.shoulder || 0) * w.arm * (1 - t); v.z = cz + (v.z - cz) * k; } }
    if (pure > 0 && w.leg > .93) { const k = 1 + (curve(v.y, o.leg) - 1) * pure, cx = w.sd * curve(v.y, o.legX), cz = curve(v.y, o.legZ); v.x = cx + (v.x - cx) * k; v.z = cz + (v.z - cz) * k; }
    const b = body * (1 - pure); if (b > .02) {
      const wa = bell(v.y, o.waist, o.waistW || .085), z0 = v.z; v.x *= 1 + b * (-o.waistK * wa + o.hipK * bell(v.y, o.hip, .08)); v.z = -.0 + v.z * (1 - b * o.waistK * .55 * wa);
      if (z0 > 0) v.z += b * o.bustZ * bell(v.y, o.bust, .052) * (.35 + .65 * bell(Math.abs(v.x), .062, .045)) - b * o.bustZ * .45 * bell(v.y, o.bust - .1, .04);
    }
  };
}
function makeRin(def, skinId) {
  const sailor = skinId === 'sailor';
  const K = modelKit(.0036), { PI, loft, strand, bag, put, box, group, tx, poly, tm, cyl } = K;
  const R = K.rig(def, { hip: 1.016, torso: 1.136, head: .47, legX: .088, thigh: .41, armX: .172, armY: .336, upper: .237, spread: .3 });
  const C = glbChar(sailor ? RIN_SAILOR : RIN_MODEL, R, { line: .0026, shape: figure({ waist: 1.262, waistK: sailor ? .15 : .1, waistW: .075, bust: 1.392, bustZ: .015, hip: 1.07, hipK: sailor ? .03 : .02, leg: [[.1, 1], [.2, sailor ? .7 : .8], [.3, sailor ? .8 : .84], [.46, .93], [.6, .84], [.75, .91], [.95, .98]], legX: [[.1, .1], [.6, .09], [.95, .088]], legZ: [[.2, -.045], [.45, -.045], [.62, -.006], [.9, .002]], arm: [[.172, 1.472, -.032], [.4, 1.058, -.032]], armK: sailor ? [[0, .9], [.3, .78], [.7, .84], [.9, 1]] : [[0, .93], [.4, .95], [1, 1]], shoulder: .012 }), mat: [{ color: sailor ? 0xcac8d2 : 0xe0dce0 }] });
  const wrapT = tx(32, 128, g => { g.fillStyle = '#24252b'; g.fillRect(0, 0, 32, 128); for (let i = 0; i < 8; i++) for (const x of [8, 24]) poly(g, '#777c88', [[x, i * 16 + 2], [x + 5, i * 16 + 8], [x, i * 16 + 14], [x - 5, i * 16 + 8]]); });
  const teal = tm(0x25a596, { kind: 'gloss' }), black = tm(0x26252b, { kind: 'gloss' }), steel = tm(0x9aa1ae, { kind: 'metal' }), wrap = tm(0xffffff, { map: wrapT }), blade = tm(0xdfe6f0, { kind: 'metal' }), glow = glowMat(def.color);

  if (sailor) { // 水手服的紅領巾：立體蝴蝶結，垂帶會飄
    const red = tm(0xb82636), rb = bag(group(C.bones.Chest, 0, .138, .163));
    C.dyeMats.scarf = [red];
    put(rb, box(.022, .026, .02, .007), red, {});
    for (const s of [-1, 1]) {
      put(rb, strand([[s * .008, .002, .002], [s * .034, .014, .012], [s * .066, .012, .002], [s * .07, -.012, -.004], [s * .038, -.012, .006], [s * .008, -.004, .004]], t => .01 + Math.sin(t * PI) * .009, .0035, [0, .25, 1], 8, 20), red);
      const t = R.tail(C.bones.Chest, s * .012, .128, .165, .02, .35); put(bag(t), strand([[0, 0, 0], [s * .02, -.06, .008], [s * .034, -.14, .0]], v => .01 + v * .011, .004, [s * .2, 0, 1], 8, 12), red);
    }
  }

  /* ---------- 頭與頭髮 ---------- */
  const face = K.faceMat({ skin: '#ffe2d5', iris: ['#4a0614', '#930c22', '#d81f36', '#f58a80'], rim: '#5a0a18', pupil: '#3a0410', lash: '#1d1420', brow: '#3a3344', tilt: .05, browTilt: 4 });
  const FK = .86, headG = K.mountHead(C, FK, .135 * FK - .01, .014), hb = bag(headG), skin = tm(0xe8c6b8, { kind: 'skin' });
  K.headMesh(hb, face, skin);
  const hairM = tm(0xffffff, { map: K.hairTex('#26262f', '#1f1f27', '#2c2a38'), kind: 'hair', hi: 0x8088ac });
  const cap = [[.05, .112, .117, 0, -.007], [.085, .109, .115, 0, -.008], [.115, .098, .104, 0, -.009], [.14, .08, .086, 0, -.01], [.158, .055, .06, 0, -.01], [.169, .026, .03, 0, -.01], [.172, .002, .002, 0, -.01]];
  put(hb, loft(cap, { seg: 40 }), hairM); put(hb, loft([[-.11, .096, .094, 0, -.02], [-.04, .107, .11, 0, -.012], [.02, .112, .117, 0, -.008], [.055, .112, .117, 0, -.007]], { a0: 1.05, a1: TAU - 1.05, seg: 30 }), hairM);
  // 瀏海：底層齊瀏海，外層再疊幾束有方向的髮束
  for (let i = 0; i < 13; i++) {
    const u = (i - 6) / 6, a = u * 1.02, r = i % 2 ? .1175 : .1205, x = Math.sin(a), z = Math.cos(a), e = [-.05, -.03, -.004, .004, -.014, .008, -.006, .006, -.016, .002, -.008, -.026, -.052][i], dx = -u * .004 + (i % 3 - 1) * .006;
    put(hb, strand([[x * .012, .168, z * .012 - .008], [x * .07, .15, z * .078 - .006], [x * .107, .095, z * .114 - .004], [x * r, .045, z * r * 1.02 - .003], [x * r + dx, e, z * r * 1.035 - .003]], t => t < .3 ? .006 + t * .058 : t > .55 ? .0234 * (1 - Math.pow((t - .55) / .45, 1.7) * .95) : .0234, .0065, 0, 8, 20), hairM);
  }
  for (const [a0, a1, e, w] of [[-.16, -.4, .012, .013], [.1, .28, .004, .014], [.34, .62, -.004, .012], [-.42, -.74, -.006, .012]]) { const p = (a, r, y) => [Math.sin(a) * r, y, Math.cos(a) * r * 1.03 - .002]; put(hb, strand([[0, .172, 0], p(a0 * .7, .078, .152), p(a0, .115, .1), p((a0 + a1) / 2, .127, .052), p(a1, .127, e)], t => w * Math.min(1, .35 + t * 2) * (1 - Math.pow(t, 4) * .92), .006, 0, 8, 20), hairM); }
  // 臉側短髮、胸前長髮
  for (const s of [-1, 1]) {
    put(hb, strand([[s * .05, .15, .04], [s * .103, .085, .052], [s * .113, .01, .054], [s * .107, -.055, .06], [s * .092, -.1, .066]], t => .019 * (1 - Math.pow(t, 3.2) * .93), .009, 0, 8, 18), hairM);
    put(hb, strand([[s * .06, .14, .02], [s * .112, .07, .03], [s * .12, -.02, .03], [s * .122, -.085, .034]], t => .016 * (1 - Math.pow(t, 3) * .93), .008, 0, 8, 14), hairM);
    const lk = R.tail(headG, s * .1, -.02, .02, 0, .2), lb = bag(lk);
    put(lb, strand([[s * .008, .07, .0], [s * .012, -.06, .012], [s * .006, -.17, .062], [-s * .008, -.3, .088], [-s * .014, -.4, .082]], t => .021 * (1 - Math.pow(t, 3.4) * .94), .009, [s * .5, 0, .87], 8, 22), hairM);
    put(lb, strand([[s * .016, .05, -.012], [s * .024, -.08, .0], [s * .024, -.19, .045], [s * .012, -.33, .07]], t => .014 * (1 - Math.pow(t, 3) * .94), .007, [s * .6, 0, .8], 8, 18), hairM);
  }
  // 背後長直髮：內外兩層，髮尾收尖
  const hp = R.tail(headG, 0, 0, -.05, .05, .7), hbk = bag(hp);
  put(hbk, strand([[0, .06, -.07], [0, -.12, -.082], [0, -.3, -.088], [0, -.46, -.074]], t => .098 - Math.pow(t, 5) * .035, .02, [0, 0, -1], 14, 16), hairM);
  for (let i = 0; i < 15; i++) {
    const a = PI + (i - 7) * .235, x = Math.sin(a), z = Math.cos(a), k = i % 2, e = -.5 - (i * 5 % 4) * .022 + Math.abs(i - 7) * .012, o = k ? .006 : 0;
    put(hbk, strand([[x * .05, .148, z * .055 + .042], [x * (.106 + o), .08, z * (.112 + o) + .042], [x * (.116 + o), -.06, z * (.12 + o) + .04], [x * (.132 + o), -.2, z * (.118 + o) + .02], [x * (.142 + o), -.36, z * (.112 + o) + .006], [x * (.128 + o), e, z * (.098 + o) + .012]], t => (.021 + t * .014) * (1 - Math.pow(t, 5) * .96), .011, 0, 8, 26), hairM);
  }
  put(hb, strand([[-.01, .166, -.01], [.02, .19, .005], [.055, .178, .03]], t => .005 * (1 - t * .9), .003, [0, .3, 1], 6, 8), hairM); // 頭頂一撮翹髮

  /* ---------- 太刀：平時收在背後刀鞘，攻擊時拔出 ---------- */
  const hilt = (b, z0) => { // 沿 +z 為刀尖方向
    put(b, new THREE.CylinderGeometry(.0135, .0145, .25, 12), wrap, { z: z0 - .135, rx: PI / 2 }); put(b, new THREE.CylinderGeometry(.018, .018, .022, 10), steel, { z: z0 - .265, rx: PI / 2 });
    put(b, cyl(.043, .043, .011, 20), steel, { z: z0, rx: PI / 2 }); put(b, cyl(.031, .031, .014, 20), teal, { z: z0, rx: PI / 2, line: 0 }); put(b, box(.026, .036, .03), teal, { z: z0 + .018, line: 0 });
  };
  const back = group(C.bones.Hips, 0, -.05, -.2); back.rotation.set(0, PI / 2, 0); const tilt = group(back, 0, 0, 0); tilt.rotation.x = .4;
  const sb = bag(tilt); // 局部 +z = 世界 +x（刀尖往左後下方）
  put(sb, box(.03, .048, .7), black, { z: .13, r: .01 }); put(sb, box(.034, .052, .1), steel, { z: .46 }); put(sb, box(.036, .056, .05), steel, { z: -.1 }); put(sb, box(.038, .06, .03), steel, { z: -.02 }); put(sb, box(.034, .014, .07), teal, { z: -.17, line: 0 });
  const sheathed = group(tilt, 0, 0, 0); hilt(bag(sheathed), -.235);
  const wpn = group(C.bones['Hand.L'], .004, -.062, .012); wpn.quaternion.setFromAxisAngle(new V3(0, 1, 0), -C.twist).multiply(new THREE.Quaternion().setFromAxisAngle(new V3(1, 0, 0), PI / 2 - .55)); const wb = bag(wpn); hilt(wb, .09);
  const bl = []; for (let i = 0; i <= 10; i++) { const t = i / 10; bl.push([0, .062 * t * t, .1 + t * .84]); }
  put(wb, strand(bl.map(p => [p[0], p[1] + .012, p[2]]), t => t > .9 ? .021 * (1 - t) / .1 + .001 : .021 - t * .003, .0042, [1, 0, 0], 6, 14), blade);
  put(wb, strand(bl.map(p => [p[0], p[1] + .0225, p[2]]), t => t > .9 ? .0008 : .0042, .0046, [1, 0, 0], 6, 14), steel, { line: 0 });
  put(wb, strand(bl.map(p => [p[0], p[1] - .0065, p[2]]), t => t > .92 ? .0008 : .0048, .0036, [1, 0, 0], 5, 14), glow, { line: 0 });
  const tip = new THREE.Object3D(), base = new THREE.Object3D(); tip.position.set(0, .06, .93); base.position.set(0, 0, .2); wpn.add(tip, base);
  C.grips = { L: { pos: wpn.position.clone(), q: wpn.quaternion.clone(), obj: wpn }, R: { pos: new V3(-.004, -.062, .012) }, two: -.125 };
  return R.done({ tip, base, char: C, snapshot: mat => C.snapshot(mat, [headG, wpn, sheathed]), setDrawn: on => { wpn.visible = on; sheathed.visible = !on; C.gripTo = on ? 1 : 0; C.gripSide = 'L'; } });
}
