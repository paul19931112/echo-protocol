/* 薇拉：依使用者提供的角色設定圖製作的 3D 模型（全程式產生，不讀圖檔）
   正面為 +z；設定圖正面圖的右側 = +x。要在 game.js 之前載入，函式在建立模型時才會用到 game.js 的共用工具。 */
function makeVera(def) {
  const PI = Math.PI;
  /* ---------- 幾何工具 ---------- */
  function build(rows, cols, at, uvAt) { // at(i,j) → [x,y,z]，i 繞一圈、j 往上
    const pos = [], uv = [], idx = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i <= cols; i++) { const p = at(i / cols, j); pos.push(p[0], p[1], p[2]); const t = uvAt(i / cols, j / (rows - 1), p); uv.push(t[0], t[1]); }
    const W = cols + 1;
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols; i++) { const a = j * W + i; idx.push(a, a + 1, a + W + 1, a, a + W + 1, a + W); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    g.computeVertexNormals(); smooth(g); return g;
  }
  function smooth(g) { // 同位置的頂點共用法線，接縫才不會裂開
    const p = g.attributes.position, n = g.attributes.normal, m = new Map(), key = i => Math.round(p.getX(i) * 5000) + ',' + Math.round(p.getY(i) * 5000) + ',' + Math.round(p.getZ(i) * 5000);
    for (let i = 0; i < p.count; i++) { const k = key(i), v = m.get(k) || [0, 0, 0]; v[0] += n.getX(i); v[1] += n.getY(i); v[2] += n.getZ(i); m.set(k, v); }
    for (let i = 0; i < p.count; i++) { const v = m.get(key(i)), l = Math.hypot(v[0], v[1], v[2]) || 1; n.setXYZ(i, v[0] / l, v[1] / l, v[2] / l); }
    return g;
  }
  // 斷面放樣：rings = [y, rx, rz, 中心x, 中心z]；a0~a1 為角度範圍（0 = 正前方，往 +x 轉）
  function loft(rings, o = {}) {
    const R = rings[0][0] > rings[rings.length - 1][0] ? rings.slice().reverse() : rings, a0 = o.a0 === undefined ? -PI : o.a0, a1 = o.a1 === undefined ? PI : o.a1, e = 2 / (o.p || 2);
    const pw = v => Math.sign(v) * Math.pow(Math.abs(v), e);
    return build(R.length, o.seg || 20, (u, j) => { const r = R[j], a = a0 + (a1 - a0) * u, k = o.mod ? o.mod(a, j / (R.length - 1)) : 1; return [(r[3] || 0) + pw(Math.sin(a)) * r[1] * k, r[0], (r[4] || 0) + pw(Math.cos(a)) * r[2] * k]; }, o.uv || ((u, v) => [u, v]));
  }
  // 髮束／緞帶：沿曲線掃出扁平斷面；w(t) 為半寬
  function strand(pts, w, th, out, seg = 8, rows = 12) {
    const c = new THREE.CatmullRomCurve3(pts.map(p => new V3(p[0], p[1], p[2]))), fr = [];
    for (let j = 0; j < rows; j++) {
      const t = j / (rows - 1), p = c.getPoint(t), tg = c.getTangent(t), o = out ? new V3(out[0], out[1], out[2]) : new V3(p.x, 0, p.z).normalize();
      const s = new V3().crossVectors(tg, o).normalize(); o.crossVectors(s, tg).normalize(); fr.push([p, s, o, w(t)]);
    }
    return build(rows, seg, (u, j) => { const f = fr[j], a = -PI + TAU * u, x = Math.sin(a) * f[3], z = Math.cos(a) * Math.min(th, f[3]); return [f[0].x + f[1].x * x + f[2].x * z, f[0].y + f[1].y * x + f[2].y * z, f[0].z + f[1].z * x + f[2].z * z]; }, (u, v) => [u, 1 - v]);
  }
  // 同一個關節、同一種材質合併成一個網格，描邊也合併，手機才跑得動
  const bags = [], TH = .0075;
  function bag(parent) { const b = { parent, m: new Map() }; bags.push(b); return b; }
  function put(b, g, mat, o = {}) {
    if (!g.attributes.normal) g.computeVertexNormals();
    const M = new THREE.Matrix4().compose(new V3(o.x || 0, o.y || 0, o.z || 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0)), new V3(o.sx || 1, o.sy || 1, o.sz || 1));
    g.applyMatrix4(M); if (!b.m.has(mat)) b.m.set(mat, []); b.m.get(mat).push({ g, line: o.line !== 0 });
  }
  function finish() {
    const join = (list, push) => {
      const P_ = [], N_ = [], U_ = [];
      for (const it of list) {
        const g = it.g.index ? it.g.toNonIndexed() : it.g, p = g.attributes.position, n = g.attributes.normal, t = g.attributes.uv;
        for (let i = 0; i < p.count; i++) { P_.push(p.getX(i) + n.getX(i) * push, p.getY(i) + n.getY(i) * push, p.getZ(i) + n.getZ(i) * push); N_.push(n.getX(i), n.getY(i), n.getZ(i)); U_.push(t.getX(i), t.getY(i)); }
      }
      const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.Float32BufferAttribute(P_, 3)); r.setAttribute('normal', new THREE.Float32BufferAttribute(N_, 3)); r.setAttribute('uv', new THREE.Float32BufferAttribute(U_, 2)); return r;
    };
    for (const b of bags) {
      const line = [];
      for (const [mat, list] of b.m) { const m = new THREE.Mesh(join(list, 0), mat); m.castShadow = true; b.parent.add(m); for (const it of list) if (it.line) line.push({ g: smooth(it.g.clone()) }); }
      if (line.length) { const o = new THREE.Mesh(join(line, TH), OUTLINE); o.userData.outline = true; b.parent.add(o); }
    }
  }
  const box = (w, h, d, r) => smooth(rbox(w, h, d, r || Math.min(w, h, d) * .25));
  const group = (parent, x, y, z) => { const p = new THREE.Group(); p.position.set(x, y, z); parent.add(p); return p; };

  /* ---------- 貼圖 ---------- */
  const SKIN = '#ffdccb', NAVY = '#292b38', RED = '#d23444', TEAL = '#2fbfae';
  const tx = (w, h, f) => { const t = canvasTex(w, h, f); t.anisotropy = 4; return t; };
  const poly = (g, c, pts) => { g.fillStyle = c; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill(); };
  const path = (g, c, w, pts) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); };
  // 臉：x ±.12、y -.14~.10
  const FX = x => (x / .24 + .5) * 512, FY = y => (1 - (y + .14) / .24) * 512;
  const faceT = tx(512, 512, g => {
    g.fillStyle = SKIN; g.fillRect(0, 0, 512, 512);
    const sh = g.createLinearGradient(0, FY(.03), 0, FY(-.02)); sh.addColorStop(0, 'rgba(190,120,125,.55)'); sh.addColorStop(1, 'rgba(230,160,150,0)'); g.fillStyle = sh; g.fillRect(0, 0, 512, FY(-.02)); // 瀏海陰影
    for (const s of [-1, 1]) {
      const cx = FX(s * .047), cy = FY(-.038), L = (x, y) => [cx + s * x, cy + y]; g.save(); g.translate(cx, cy); g.scale(1.13, 1.13); g.translate(-cx, -cy);
      g.fillStyle = 'rgba(255,120,120,.22)'; g.beginPath(); g.ellipse(cx + s * 14, cy + 62, 34, 13, 0, 0, TAU); g.fill();
      // 眼白
      g.save(); g.beginPath(); g.moveTo(...L(-46, 6)); g.quadraticCurveTo(...L(-22, -46), ...L(14, -44)); g.quadraticCurveTo(...L(44, -38), ...L(52, -14)); g.quadraticCurveTo(...L(46, 36), ...L(8, 43)); g.quadraticCurveTo(...L(-28, 42), ...L(-46, 6)); g.closePath(); g.fillStyle = '#fffafa'; g.fill(); g.clip();
      // 紅色虹膜
      const gr = g.createLinearGradient(0, cy - 44, 0, cy + 44); gr.addColorStop(0, '#4a0614'); gr.addColorStop(.4, '#930c22'); gr.addColorStop(.78, '#d81f36'); gr.addColorStop(1, '#f0686e');
      g.fillStyle = gr; g.beginPath(); g.ellipse(cx + s * 3, cy, 31, 43, 0, 0, TAU); g.fill();
      g.strokeStyle = '#5a0a18'; g.lineWidth = 4; g.stroke();
      g.fillStyle = '#3a0410'; g.beginPath(); g.ellipse(cx + s * 3, cy - 2, 11, 18, 0, 0, TAU); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(cx - 11, cy - 19, 9, 12, .3, 0, TAU); g.fill(); g.beginPath(); g.arc(cx + 15, cy + 19, 5, 0, TAU); g.fill();
      g.fillStyle = 'rgba(40,10,30,.35)'; g.fillRect(cx - 70, cy - 50, 140, 17);
      g.restore();
      // 睫毛（外側上揚）
      g.fillStyle = '#1d1420'; g.beginPath(); g.moveTo(...L(-50, 8)); g.quadraticCurveTo(...L(-24, -56), ...L(16, -54)); g.quadraticCurveTo(...L(46, -48), ...L(72, -30)); g.quadraticCurveTo(...L(60, -22), ...L(56, -6)); g.quadraticCurveTo(...L(44, -36), ...L(14, -39)); g.quadraticCurveTo(...L(-20, -40), ...L(-50, 8)); g.fill();
      g.strokeStyle = '#7a3a44'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(...L(-14, 45)); g.quadraticCurveTo(...L(22, 46), ...L(42, 24)); g.stroke();
      g.strokeStyle = '#3a3344'; g.lineWidth = 7; g.beginPath(); g.moveTo(...L(-38, -66)); g.quadraticCurveTo(...L(4, -84), ...L(50, -72)); g.stroke(); g.restore();
    }
    g.fillStyle = '#e2a392'; g.beginPath(); g.ellipse(256, FY(-.074), 4, 7, 0, 0, TAU); g.fill();
    g.strokeStyle = '#9c4a52'; g.lineWidth = 5; g.beginPath(); g.moveTo(236, FY(-.1)); g.quadraticCurveTo(256, FY(-.1) + 5, 276, FY(-.1)); g.stroke();
  });
  // 身體正面／背面：x ±.13、y -.06~.40
  const BX = x => (x / .26 + .5) * 512, BY = y => (1 - (y + .06) / .46) * 512;
  const bodyPaint = front => g => {
    g.fillStyle = SKIN; g.fillRect(0, 0, 512, 512);
    if (front) { path(g, '#eebfae', 4, [[256, BY(.1)], [256, BY(.045)]]); g.fillStyle = '#d99a8a'; g.beginPath(); g.ellipse(256, BY(.028), 3, 8, 0, 0, TAU); g.fill(); }
    for (const s of [-1, 1]) poly(g, '#3a2a28', [[BX(s * .046), BY(.12)], [BX(s * .06), BY(.12)], [BX(s * .06), BY(-.06)], [BX(s * .046), BY(-.06)]]);
    g.fillStyle = NAVY; g.fillRect(0, 0, 512, BY(.145));
    if (front) for (const s of [-1, 1]) { path(g, '#1d2033', 3, [[BX(s * .05), BY(.28)], [BX(s * .056), BY(.21)], [BX(s * .045), BY(.15)]]); }
    for (const y of [.15, .128]) { g.fillStyle = '#33272a'; g.fillRect(0, BY(y), 512, 18); g.fillStyle = '#15101a'; g.fillRect(0, BY(y) + 18, 512, 4); if (front) { g.fillStyle = '#a7adb8'; g.fillRect(236, BY(y) - 2, 40, 22); g.fillStyle = '#4a4f5c'; g.fillRect(246, BY(y) + 4, 20, 10); } }
    // 水手領＋兩條白線
    if (front) {
      poly(g, SKIN, [[BX(-.05), 0], [BX(.05), 0], [256, BY(.285)]]);
      for (const s of [-1, 1]) { poly(g, '#1f212c', [[BX(s * .04), 0], [BX(s * .13), 0], [BX(s * .115), BY(.33)], [BX(0), BY(.262)], [BX(0), BY(.285)]]); for (const d of [0, .011]) path(g, '#e8ecf4', 5, [[BX(s * (.125 - d)), 0], [BX(s * (.106 - d)), BY(.336)], [BX(s * .006), BY(.272 + d)]]); }
    } else { g.fillStyle = '#1f212c'; g.fillRect(0, 0, 512, BY(.27)); for (const y of [.283, .295]) { g.fillStyle = '#e8ecf4'; g.fillRect(0, BY(y), 512, 5); } }
  };
  const hairT = (band, w, hi) => tx(256, 256, g => { // 髮絲紋＋鋸齒狀高光
    const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#2d2d38'); gr.addColorStop(.6, '#23232c'); gr.addColorStop(1, '#2f2f3f'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 40; i++) { g.fillStyle = i % 2 ? 'rgba(10,10,20,.35)' : 'rgba(98,98,118,.16)'; g.fillRect((i * 37) % 256, 0, 2 + i % 3, 256); }
    g.fillStyle = hi; g.beginPath(); g.moveTo(0, band); for (let i = 0; i <= 16; i++) g.lineTo(i * 16, band - w * .5 - (i % 2 ? w * .5 : 0)); for (let i = 16; i >= 0; i--) g.lineTo(i * 16, band + w * .3 + (i % 2 ? w : 0)); g.fill();
  });
  const skirtT = tx(512, 128, g => {
    g.fillStyle = '#2a2d3d'; g.fillRect(0, 0, 512, 128); const n = 20, w = 512 / n;
    for (let i = 0; i < n; i++) { g.fillStyle = '#1a1c28'; g.fillRect(i * w, 0, w * .3, 128); g.fillStyle = '#383c50'; g.fillRect(i * w + w * .82, 0, w * .12, 128); }
    g.fillStyle = RED; g.fillRect(0, 111, 512, 5);
  });
  const stockT = tx(128, 128, g => { g.fillStyle = '#54403e'; g.fillRect(0, 0, 128, 128); g.fillStyle = 'rgba(150,108,100,.55)'; g.fillRect(52, 0, 24, 128); g.fillStyle = '#c23a48'; g.fillRect(93, 0, 5, 128); g.fillRect(29, 0, 5, 128); g.fillStyle = '#2d2022'; g.fillRect(0, 0, 128, 5); });
  const coatT = tx(512, 256, g => { // 外套：u 兩端是前襟，中央是背後
    g.fillStyle = '#f1f1f2'; g.fillRect(0, 0, 512, 256);
    for (const x of [130, 382]) { g.fillStyle = '#c9ccd3'; g.fillRect(x, 60, 3, 196); }
    for (const s of [0, 1]) { const X = v => s ? 512 - v : v; poly(g, '#b9bdc6', [[X(0), 0], [X(8), 0], [X(8), 256], [X(0), 256]]); poly(g, RED, [[X(14), 0], [X(60), 0], [X(34), 88], [X(14), 88]]); for (let i = 0; i < 6; i++) poly(g, RED, [[X(14), 104 + i * 18], [X(44), 96 + i * 18], [X(44), 105 + i * 18], [X(14), 113 + i * 18]]); path(g, '#fff', 4, [[X(26), 0], [X(22), 88]]); path(g, '#fff', 4, [[X(42), 0], [X(34), 60]]); }
    for (let i = 0; i < 3; i++) poly(g, '#b4b8c2', [[256, 100 + i * 40], [272, 120 + i * 40], [256, 140 + i * 40], [240, 120 + i * 40]]);
    g.fillStyle = '#c9ccd3'; g.fillRect(0, 238, 512, 4);
  });
  const tailT = tx(64, 256, g => { g.fillStyle = '#f1f1f2'; g.fillRect(0, 0, 64, 256); for (const o of [0, 32]) { g.fillStyle = RED; g.fillRect(o + 10, 20, 13, 236); g.fillStyle = TEAL; g.fillRect(o + 15, 30, 3, 226); } g.fillStyle = '#c9ccd3'; g.fillRect(0, 244, 64, 4); });
  const wrapT = tx(32, 128, g => { g.fillStyle = '#24252b'; g.fillRect(0, 0, 32, 128); for (let i = 0; i < 8; i++) for (const x of [8, 24]) poly(g, '#777c88', [[x, i * 16 + 2], [x + 5, i * 16 + 8], [x, i * 16 + 14], [x - 5, i * 16 + 8]]); });

  /* ---------- 材質 ---------- */
  const tm = (c, o) => { const m = toon(c, o); m.color.convertSRGBToLinear(); return m; }, DS = THREE.DoubleSide;
  const skin = tm(0xe2beaf, { emissive: 0x1c0d0a }), face = tm(0xe2dcdc, { map: faceT, emissive: 0x1c0d0a }), bodyF = tm(0xe2dcdc, { map: tx(512, 512, bodyPaint(true)) }), bodyB = tm(0xe2dcdc, { map: tx(512, 512, bodyPaint(false)) });
  const hairTop = tm(0xffffff, { map: hairT(118, 18, '#5d6074') }), hairLong = tm(0xffffff, { map: hairT(80, 6, '#3d3f50') });
  const navy = tm(0x292b38), skirtM = tm(0xffffff, { map: skirtT, side: DS }), stock = tm(0xffffff, { map: stockT });
  const coat = tm(0xd4d6dc, { map: coatT }), white = tm(0xcbcdd3), lining = tm(0xa9abb2, { side: THREE.BackSide }), tailM = tm(0xd4d6dc, { map: tailT });
  const red = tm(0xd23444), teal = tm(0x25a596, { emissive: 0x04201c }), black = tm(0x26252b), leather = tm(0x35282a), steel = tm(0x9aa1ae), pouch = tm(0xaab4c4), wrap = tm(0xffffff, { map: wrapT }), blade = tm(0xeef3fa, { emissive: 0x2a3038 });
  const grey = tm(0x77757c), glow = glowMat(def.color);

  /* ---------- 骨架 ---------- */
  const g = new THREE.Group(), root = group(g, 0, 0, 0); root.scale.setScalar(1.05); const tails = [];
  const tail = (p, x, y, z, base, k = 1) => { const t = group(p, x, y, z); t.userData.base = base; t.userData.k = k; tails.push(t); return t; };
  const hip = group(root, 0, 1, 0), torso = group(root, 0, 1.16, 0), head = group(torso, 0, .515, .004);

  /* ---------- 腿（-x 膚色＋短襪，+x 過膝絲襪）---------- */
  const legs = [], knees = [];
  for (const s of [-1, 1]) {
    const L = group(hip, s * .066, 0, 0), K = group(L, 0, -.39, .004), up = bag(L), lo = bag(K); legs.push(L); knees.push(K);
    const thigh = [[.06, .07, .074], [0, .08, .084], [-.1, .076, .08], [-.2, .068, .072], [-.3, .058, .061], [-.37, .051, .055], [-.41, .049, .054], [-.43, .02, .02]], shin = [[.02, .02, .02], [.01, .048, .052], [-.04, .049, .053, 0, -.003], [-.11, .051, .055, 0, -.008], [-.19, .045, .049, 0, -.007], [-.28, .035, .039, 0, -.003], [-.39, .031, .035]];
    if (s > 0) {
      put(up, loft(thigh.slice(0, 4)), skin); put(up, loft([[-.185, .074, .078], [-.2, .0705, .0745], ...thigh.slice(4)]), stock); put(lo, loft(shin), stock);
      put(up, loft([[-.16, .078, .082], [-.163, .082, .086], [-.205, .079, .083], [-.208, .074, .078]]), red); put(up, box(.036, .05, .012), steel, { x: .03, y: -.184, z: .081, ry: .35 }); put(up, box(.02, .032, .014), red, { x: .031, y: -.184, z: .083, ry: .35, line: 0 });
      put(up, box(.02, .16, .008), red, { x: .062, y: -.08, z: .062, ry: .8, rz: -.04 });
    } else {
      put(up, loft(thigh), skin); put(lo, loft(shin.slice(0, 4)), skin); put(lo, loft([[-.1, .052, .056, 0, -.007], [-.105, .054, .058, 0, -.008], [-.19, .048, .052, 0, -.007], [-.28, .038, .042, 0, -.003], [-.39, .034, .038]]), stock);
      put(up, loft([[-.168, .074, .078], [-.17, .0765, .0805], [-.19, .0755, .0795], [-.192, .072, .076]]), red); put(up, new THREE.SphereGeometry(.02, 10, 8), teal, { x: -.026, y: -.178, z: .078, sz: .5 }); put(up, box(.016, .15, .007), red, { x: -.03, y: -.09, z: .078 });
      put(lo, loft([[-.125, .056, .06, 0, -.008], [-.127, .058, .062, 0, -.008], [-.152, .057, .061, 0, -.008], [-.154, .054, .058, 0, -.008]]), red); put(lo, box(.03, .032, .01), steel, { x: -.012, y: -.14, z: .053 }); put(lo, box(.016, .018, .012), red, { x: -.012, y: -.14, z: .054, line: 0 });
    }
    // 靴子（地面在 y = -.61 - .004）
    const f = y => y - .61;
    put(lo, loft([[f(0), .001, .001, 0, .03], [f(.001), .054, .1, 0, .034], [f(.04), .054, .1, 0, .034], [f(.042), .04, .08, 0, .03]], { p: 2.9 }), red);
    put(lo, loft([[f(.036), .049, .092, 0, .032], [f(.06), .049, .09, 0, .03], [f(.085), .046, .076, 0, .018], [f(.11), .043, .058, 0, .004], [f(.15), .043, .05, 0, -.004], [f(.2), .049, .055, 0, -.005]], { p: 2.5 }), black);
    put(lo, loft([[f(.192), .05, .056, 0, -.005], [f(.194), .053, .059, 0, -.005], [f(.206), .054, .06, 0, -.005], [f(.208), .05, .056, 0, -.005]], { p: 2.5 }), red);
    put(lo, loft([[f(.2), .047, .052, 0, -.004], [f(.212), .05, .055, 0, -.004], [f(.232), .048, .053, 0, -.004], [f(.238), .036, .04, 0, -.003]]), white);
    put(lo, strand([[-.05, f(.1), -.01], [-.036, f(.118), .05], [0, f(.122), .064], [.036, f(.118), .05], [.05, f(.1), -.01]], () => .011, .005, [0, .55, .8]), teal); put(lo, new THREE.CylinderGeometry(.019, .019, .012, 12), teal, { x: s * .053, y: f(.1), z: -.006, rz: PI / 2 });
    put(lo, box(.012, .07, .016), red, { y: f(.15), z: -.058 });
  }

  /* ---------- 骨盆：百褶裙、腰帶、腰包 ---------- */
  const skirt = group(root, 0, 1.16, 0), sk = bag(skirt), saw = a => { const t = ((a / TAU * 20) % 1 + 1) % 1; return t < .8 ? t / .8 : (1 - t) / .2; };
  put(sk, loft([[.005, .088, .066], [-.05, .112, .088], [-.13, .15, .124], [-.2, .178, .15], [-.265, .2, .17]], { seg: 100, mod: (a, v) => 1 + (saw(a) - .5) * .12 * (1 - v) }), skirtM);
  put(sk, loft([[.012, .086, .065], [.008, .095, .074], [-.03, .101, .08], [-.034, .09, .07]]), leather);
  put(sk, box(.046, .036, .014), steel, { x: -.012, y: -.012, z: .082 }); put(sk, box(.03, .022, .016), red, { x: -.012, y: -.012, z: .084, line: 0 });
  for (const a of [.5, .82, 1.14]) put(sk, new THREE.TorusGeometry(.009, .003, 6, 12), steel, { x: Math.sin(a) * .1, y: -.012, z: Math.cos(a) * .08, ry: a, line: 0 });
  for (const [a, b] of [[.62, 0], [1.1, 1]]) { const x = Math.sin(a) * .135, z = Math.cos(a) * .115; put(sk, box(.045, .06, .026), pouch, { x, y: -.085, z, ry: a, rx: -.12 }); put(sk, box(.047, .02, .03), steel, { x, y: -.063, z, ry: a, line: 0 }); put(sk, box(.018, .02, .032), red, { x, y: -.1, z: z + .001, ry: a, line: 0 }); }
  put(sk, box(.05, .085, .034), steel, { x: -.105, y: -.075, z: .085, ry: -.75, rz: -.1 }); put(sk, box(.036, .02, .038), red, { x: -.106, y: -.05, z: .087, ry: -.75, rz: -.1, line: 0 }); for (const y of [-.085, -.1]) put(sk, box(.034, .007, .038), teal, { x: -.106, y, z: .088, ry: -.75, rz: -.1, line: 0 });
  put(sk, strand([[-.08, -.06, .122], [-.045, -.1, .132], [0, -.095, .132], [.035, -.04, .108]], () => .0035, .0035, [0, 0, 1], 5, 14), steel, { line: 0 });

  /* ---------- 軀幹 ---------- */
  const to = bag(torso), bodyRings = [[-.05, .088, .066], [-.01, .081, .06], [.04, .077, .057], [.09, .08, .06], [.118, .084, .064], [.135, .09, .069], [.17, .1, .084, 0, .006], [.205, .104, .096, 0, .011], [.24, .103, .09, 0, .01], [.28, .104, .07, 0, .003], [.315, .1, .056], [.34, .078, .046], [.356, .04, .036]];
  const planar = (u, v, p) => [p[0] / .26 + .5, (p[1] + .06) / .46];
  put(to, loft(bodyRings, { a0: -PI / 2, a1: PI / 2, uv: planar }), bodyF); put(to, loft(bodyRings, { a0: PI / 2, a1: PI * 1.5, uv: planar }), bodyB);
  put(to, loft([[.32, .038, .036], [.36, .031, .031], [.43, .031, .032, 0, .002]]), skin);
  put(to, loft([[.374, .031, .031], [.375, .035, .035], [.393, .035, .036], [.394, .031, .032]]), red); put(to, new THREE.OctahedronGeometry(.011), teal, { y: .356, z: .046, sy: 1.5, sz: .5 });
  // 紅領巾
  put(to, box(.032, .024, .018), red, { y: .262, z: .098 }); put(to, strand([[0, .256, .102], [0, .22, .116], [0, .175, .112]], t => t > .8 ? .022 * (1 - t) / .2 + .001 : .011 + t * .013, .005, [0, 0, 1]), red); put(to, box(.048, .01, .008), steel, { y: .232, z: .116, line: 0 });
  for (const s of [-1, 1]) put(to, strand([[s * .01, .264, .1], [s * .05, .292, .082], [s * .088, .33, .03]], t => .013 - t * .004, .005, [0, .3, 1]), red);

  /* ---------- 白色外套（敞開、立領）---------- */
  const co = bag(torso), cr = [[.085, .138, .112, 0, -.008], [.15, .14, .115, 0, -.008], [.22, .145, .116, 0, -.006], [.29, .146, .11, 0, -.004], [.335, .128, .1, 0, -.004], [.365, .112, .092, 0, -.004], [.395, .134, .108, 0, -.01], [.42, .162, .128, 0, -.014]];
  put(co, loft(cr, { a0: 1.08, a1: TAU - 1.08, seg: 40 }), coat); put(co, loft(cr, { a0: 1.08, a1: TAU - 1.08, seg: 40 }), lining, { line: 0 });
  for (const s of [-1, 1]) { // 前襟滾邊
    const a = s * 1.08, pt = r => [Math.sin(a) * r[1], r[0], Math.cos(a) * r[2] + r[4]]; put(co, strand(cr.slice().reverse().map(pt), () => .01, .006, [s * .6, 0, .8], 8, 16), white);
  }
  // 左後側長擺與紅色長帶
  const ct = tail(torso, .105, .09, -.07, .1, .5), cb = bag(ct);
  put(cb, strand([[0, .02, .01], [.018, -.2, -.02], [.04, -.45, -.03], [.055, -.72, -.02]], t => .05 + t * .018, .006, [.45, 0, -.9], 8, 14), tailM);
  const c2 = tail(torso, .15, .0, -.03, .06, .6), c2b = bag(c2); put(c2b, strand([[0, 0, 0], [.02, -.3, -.01], [.04, -.68, 0]], () => .016, .004, [1, 0, -.2]), red); put(c2b, new THREE.TorusGeometry(.015, .004, 6, 12), steel, { x: .041, y: -.695, ry: PI / 2 });
  const c3 = tail(torso, .03, .08, -.115, .09, .4); put(bag(c3), strand([[0, 0, 0], [.005, -.25, -.06], [.01, -.46, -.06]], () => .05, .004, [0, 0, -1]), grey);

  /* ---------- 手臂：寬鬆燈籠袖 ---------- */
  const arms = [], elbows = [], hands = [];
  for (const s of [-1, 1]) {
    const A = group(torso, s * .142, .3, -.004), T = group(A, 0, 0, 0); T.rotation.z = s * .3; const E = group(T, 0, -.22, 0), u = bag(T), l = bag(E), dk = s > 0; arms.push(A); elbows.push(E);
    put(u, loft([[.052, .004, .004], [.044, .034, .034], [.02, .056, .056], [-.03, .063, .064], [-.09, .064, .066], [-.14, .064, .066]]), dk ? navy : white);
    put(u, loft([[-.125, .05, .05], [-.14, .066, .068], [-.18, .076, .078], [-.22, .084, .086], [-.26, .08, .082], [-.28, .05, .05]]), white);
    if (dk) { for (const y of [-.095, -.118]) put(u, loft([[y, .0665, .0685], [y - .01, .067, .069]]), white, { line: 0 }); put(u, loft([[-.138, .066, .068], [-.14, .071, .073], [-.16, .073, .075], [-.162, .068, .07]]), teal); put(u, loft([[-.02, .0655, .0665], [-.045, .0665, .0675]]), red, { line: 0 }); put(u, new THREE.CylinderGeometry(.026, .026, .014, 14), teal, { x: .05, y: -.035, z: .045, rx: PI / 2, ry: 0, rz: -.85 }); }
    else { put(u, loft([[-.138, .066, .068], [-.14, .071, .073], [-.158, .073, .075], [-.16, .068, .07]]), pouch); put(u, box(.04, .055, .018), pouch, { x: -.045, y: -.06, z: .055, ry: -.7 }); put(u, box(.01, .045, .012), teal, { x: -.06, y: -.02, z: .05, ry: -.7 }); put(u, loft([[.01, .0605, .0605], [-.012, .0635, .0635]]), red, { line: 0 }); }
    put(l, loft([[.05, .04, .04], [.03, .08, .082], [-.03, .094, .096], [-.09, .095, .096], [-.135, .08, .08], [-.165, .052, .052], [-.178, .036, .036]]), white);
    put(l, loft([[-.168, .034, .034], [-.17, .04, .04], [-.205, .041, .041], [-.207, .03, .03]]), navy); put(l, loft([[-.184, .0425, .0425], [-.191, .0425, .0425]]), red, { line: 0 });
    put(l, loft([[-.2, .02, .022], [-.225, .017, .028], [-.255, .016, .031], [-.285, .014, .027], [-.305, .01, .018], [-.31, .002, .004]], { seg: 12 }), skin); put(l, strand([[0, -.222, .022], [-s * .004, -.245, .038], [-s * .006, -.27, .04]], t => .009 - t * .004, .008, [1, 0, 0], 6, 6), skin);
    hands.push(E);
    const rb = tail(E, s * .055, .09, .055, 0, .5); put(bag(rb), strand([[0, 0, .012], [s * .012, -.12, .03], [s * .016, dk ? -.23 : -.3, .022]], () => .014, .003, [s * .5, 0, 1]), red);
  }

  /* ---------- 頭與頭髮 ---------- */
  head.scale.setScalar(1.16); const hb = bag(head);
  const hr = [[-.135, .004, .004, 0, .064], [-.132, .018, .018, 0, .06], [-.12, .037, .039, 0, .05], [-.1, .058, .062, 0, .034], [-.075, .077, .084, 0, .017], [-.045, .089, .098, 0, .005], [-.01, .096, .104], [.04, .097, .106, 0, -.002], [.09, .085, .094, 0, -.004], [.13, .055, .062, 0, -.005], [.148, .002, .002, 0, -.005]];
  put(hb, loft(hr, { seg: 36, uv: (u, v, p) => [p[0] / .24 + .5, (p[1] + .14) / .24], mod: (a, v) => 1 + (Math.abs(a) < .12 && v > .28 && v < .42 ? .05 : 0) }), face);
  for (const s of [-1, 1]) put(hb, new THREE.SphereGeometry(.016, 10, 8), skin, { x: s * .098, y: -.035, z: -.005, sx: .5, sy: 1.5 });
  const cap = [[.06, .112, .118, 0, -.006], [.1, .104, .11, 0, -.007], [.135, .08, .086, 0, -.008], [.156, .05, .054, 0, -.008], [.166, .002, .002, 0, -.008]];
  put(hb, loft(cap, { seg: 32 }), hairTop); put(hb, loft([[-.11, .098, .098, 0, -.018], [-.04, .108, .112, 0, -.01], [.02, .112, .118, 0, -.006], [.062, .112, .118, 0, -.006]], { a0: 1.0, a1: TAU - 1.0, seg: 26 }), hairLong);
  // 瀏海：厚重齊瀏海，中央略分
  for (let i = 0; i < 9; i++) { const a = (i - 4) * .235, r = .123, e = [-.004, .002, -.012, -.004, -.016, -.006, -.014, .0, -.006][i] - Math.abs(i - 4) * .0035, x = Math.sin(a), z = Math.cos(a); put(hb, strand([[x * .02, .158, z * .03], [x * .085, .13, z * .094], [x * r * .97, .07, z * r], [x * r * 1.0, e, z * r * 1.02]], t => t < .25 ? .012 + t * .05 : t > .88 ? .022 - (t - .88) * .09 : .0245, .008), hairTop); }
  // 臉側短髮與胸前長髮
  for (const s of [-1, 1]) {
    put(hb, strand([[s * .06, .13, .05], [s * .11, .07, .04], [s * .114, -.02, .042], [s * .103, -.095, .052]], t => .017 * (1 - Math.pow(t, 4) * .9), .009), hairTop);
    const lk = tail(head, s * .104, -.02, .004, 0, .25); put(bag(lk), strand([[s * .004, .05, .004], [s * .012, -.08, .012], [s * .018, -.2, .058], [s * .008, -.33, .075], [-s * .002, -.4, .068]], t => .023 * (1 - Math.pow(t, 5) * .95), .01, [s * .55, 0, .85]), hairLong);
  }
  // 背後長直髮（兩層）
  const hp = tail(head, 0, 0, -.05, .04, .7), hbk = bag(hp);
  for (let i = 0; i < 11; i++) { const a = PI + (i - 5) * .31, x = Math.sin(a), z = Math.cos(a), e = -.47 - (i % 3) * .02 + Math.abs(i - 5) * .012; put(hbk, strand([[x * .06, .125, z * .066 + .043], [x * .108, .06, z * .114 + .043], [x * .119, -.06, z * .124 + .04], [x * .145, -.2, z * .12 + .008], [x * .15, -.35, z * .105 - .012], [x * .14, e, z * .1 - .004]], t => (.03 + t * .012) * (1 - Math.pow(t, 7) * .96), .013), hairLong); }
  put(hbk, strand([[0, .05, -.07], [0, -.1, -.085], [0, -.3, -.1], [0, -.43, -.09]], t => .1 - Math.pow(t, 6) * .03, .02, [0, 0, -1], 12), hairLong);

  /* ---------- 太刀：平時收在背後刀鞘，攻擊時拔出 ---------- */
  const hilt = (b, z0) => { // 沿 +z 為刀尖方向
    put(b, new THREE.CylinderGeometry(.0135, .0145, .21, 10), wrap, { z: z0 - .115, rx: PI / 2 }); put(b, new THREE.CylinderGeometry(.018, .018, .022, 10), steel, { z: z0 - .225, rx: PI / 2 });
    put(b, box(.075, .06, .012), steel, { z: z0 }); put(b, box(.026, .036, .03), teal, { z: z0 + .018, line: 0 });
  };
  const back = group(torso, 0, -.03, -.185); back.rotation.set(0, PI / 2, 0); const tilt = group(back, 0, 0, 0); tilt.rotation.x = .4;
  const sb = bag(tilt); // 局部 +z = 世界 +x（刀尖往左後下方）
  put(sb, box(.03, .048, .7), black, { z: .13, r: .01 }); put(sb, box(.034, .052, .1), steel, { z: .46 }); put(sb, box(.036, .056, .05), steel, { z: -.1 }); put(sb, box(.038, .06, .03), steel, { z: -.02 }); put(sb, box(.034, .014, .07), teal, { z: -.17, line: 0 });
  const sheathed = group(tilt, 0, 0, 0); hilt(bag(sheathed), -.235);
  const wpn = group(hands[1], 0, -.262, .012); wpn.rotation.x = PI / 2 - .55; const wb = bag(wpn); hilt(wb, .09);
  const bl = []; for (let i = 0; i <= 10; i++) { const t = i / 10; bl.push([0, -.05 * t * t + .0, .1 + t * .82]); }
  put(wb, strand(bl.map(p => [p[0], p[1] + .012, p[2]]), t => t > .9 ? .019 * (1 - t) / .1 + .001 : .019, .005, [1, 0, 0], 6, 14), blade);
  put(wb, strand(bl.map(p => [p[0], p[1] - .006, p[2]]), t => t > .88 ? .0005 : .0035, .0035, [1, 0, 0], 5, 14), glow, { line: 0 });
  const tip = new THREE.Object3D(), base = new THREE.Object3D(); tip.position.set(0, -.04, .92); base.position.set(0, 0, .2); wpn.add(tip, base);
  finish();

  const ring = new THREE.Mesh(new THREE.RingGeometry(.55, .62, 40), new THREE.MeshBasicMaterial({ color: def.color, transparent: true, opacity: .7, toneMapped: false }));
  ring.rotation.x = -PI / 2; ring.position.y = .03; g.add(ring);
  const setDrawn = on => { wpn.visible = on; sheathed.visible = !on; }; setDrawn(false);
  g.visible = false; scene.add(g);
  return { g, hip, legL: legs[0], legR: legs[1], torso, armL: arms[0], armR: arms[1], head, tails, tip, base, kneeL: knees[0], kneeR: knees[1], elbowL: elbows[0], elbowR: elbows[1], skirt, setDrawn, trail: makeTrail(def.color) };
}
