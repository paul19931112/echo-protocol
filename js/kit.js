/* 模型共用工具：斷面放樣、髮束、網格合併、描邊、臉部貼圖與人形骨架。要在各角色檔與 game.js 之前載入；
   函式在建立模型時才會用到 game.js 的共用工具（THREE、V3、TAU、toon、canvasTex…）。 */
function modelKit(TH = .0075) {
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
  const bags = [];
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


  const tx = (w, h, f) => { const t = canvasTex(w, h, f); t.anisotropy = 4; return t; };
  const poly = (g, c, pts) => { g.fillStyle = c; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill(); };
  const path = (g, c, w, pts) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); };
  const tm = (c, o) => { const m = toon(c, o); m.color.convertSRGBToLinear(); return m; };
  const cyl = (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n), sph = (r, a = 12, b = 9) => new THREE.SphereGeometry(r, a, b);

  /* 臉：x ±.12、y -.14~.10。o = { skin, shade, iris:[上,中,下,底], rim, pupil, lash, brow, browTilt, browW, mouth, sx, sy, male, stubble } */
  function faceTexture(o) {
    const FX = x => (x / .24 + .5) * 512, FY = y => (1 - (y + .14) / .24) * 512;
    return tx(512, 512, g => {
      g.fillStyle = o.skin; g.fillRect(0, 0, 512, 512);
      const sh = g.createLinearGradient(0, FY(.03), 0, FY(-.02)); sh.addColorStop(0, o.shade || 'rgba(190,120,125,.55)'); sh.addColorStop(1, 'rgba(230,160,150,0)'); g.fillStyle = sh; g.fillRect(0, 0, 512, FY(-.02)); // 瀏海陰影
      for (const s of [-1, 1]) {
        const cx = FX(s * .047), cy = FY(-.038), L = (x, y) => [cx + s * x, cy + y]; g.save(); g.translate(cx, cy); g.scale(o.sx || 1.13, o.sy || 1.13); g.translate(-cx, -cy);
        if (!o.male) { g.fillStyle = 'rgba(255,120,120,.22)'; g.beginPath(); g.ellipse(cx + s * 14, cy + 62, 34, 13, 0, 0, TAU); g.fill(); }
        g.save(); g.beginPath(); g.moveTo(...L(-46, 6)); g.quadraticCurveTo(...L(-22, -46), ...L(14, -44)); g.quadraticCurveTo(...L(44, -38), ...L(52, -14)); g.quadraticCurveTo(...L(46, 36), ...L(8, 43)); g.quadraticCurveTo(...L(-28, 42), ...L(-46, 6)); g.closePath(); g.fillStyle = '#fffafa'; g.fill(); g.clip();
        const gr = g.createLinearGradient(0, cy - 44, 0, cy + 44); gr.addColorStop(0, o.iris[0]); gr.addColorStop(.4, o.iris[1]); gr.addColorStop(.78, o.iris[2]); gr.addColorStop(1, o.iris[3]);
        g.fillStyle = gr; g.beginPath(); g.ellipse(cx + s * 3, cy, o.male ? 28 : 31, 43, 0, 0, TAU); g.fill(); g.strokeStyle = o.rim; g.lineWidth = 4; g.stroke();
        g.fillStyle = o.pupil; g.beginPath(); g.ellipse(cx + s * 3, cy - 2, 11, 18, 0, 0, TAU); g.fill();
        g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(cx - 11, cy - 19, 9, 12, .3, 0, TAU); g.fill(); g.beginPath(); g.arc(cx + 15, cy + 19, 5, 0, TAU); g.fill();
        g.fillStyle = 'rgba(40,10,30,.35)'; g.fillRect(cx - 70, cy - 50, 140, 17); g.restore();
        g.fillStyle = o.lash; g.beginPath(); g.moveTo(...L(-50, 8)); g.quadraticCurveTo(...L(-24, -56), ...L(16, -54)); g.quadraticCurveTo(...L(46, -48), ...L(o.male ? 62 : 72, -30)); g.quadraticCurveTo(...L(60, -22), ...L(56, -6)); g.quadraticCurveTo(...L(44, -36), ...L(14, -39)); g.quadraticCurveTo(...L(-20, -40), ...L(-50, 8)); g.fill();
        g.strokeStyle = o.under || '#7a3a44'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(...L(-14, 45)); g.quadraticCurveTo(...L(22, 46), ...L(42, 24)); g.stroke();
        const bt = o.browTilt || 0; g.strokeStyle = o.brow; g.lineWidth = o.browW || 7; g.beginPath(); g.moveTo(...L(-38, -66 + bt)); g.quadraticCurveTo(...L(4, -84), ...L(50, -72 - bt * .4)); g.stroke(); g.restore();
      }
      g.fillStyle = '#e2a392'; g.beginPath(); g.ellipse(256, FY(-.074), 4, 7, 0, 0, TAU); g.fill();
      const mw = o.male ? 24 : 20; g.strokeStyle = o.mouth || '#9c4a52'; g.lineWidth = 5; g.beginPath(); g.moveTo(256 - mw, FY(-.1)); g.quadraticCurveTo(256, FY(-.1) + (o.smile === undefined ? 5 : o.smile), 256 + mw, FY(-.1)); g.stroke();
    });
  }
  const HEAD = [[-.135, .004, .004, 0, .064], [-.132, .018, .018, 0, .06], [-.12, .037, .039, 0, .05], [-.1, .058, .062, 0, .034], [-.075, .077, .084, 0, .017], [-.045, .089, .098, 0, .005], [-.01, .096, .104], [.04, .097, .106, 0, -.002], [.09, .085, .094, 0, -.004], [.13, .055, .062, 0, -.005], [.148, .002, .002, 0, -.005]];
  function headMesh(b, face, skin, jaw = 1) {
    put(b, loft(HEAD.map(r => r[0] < -.04 ? [r[0], r[1] * jaw, r[2], r[3], r[4]] : r), { seg: 36, uv: (u, v, p) => [p[0] / .24 + .5, (p[1] + .14) / .24], mod: (a, v) => 1 + (Math.abs(a) < .12 && v > .28 && v < .42 ? .05 : 0) }), face);
    for (const s of [-1, 1]) put(b, sph(.016, 10, 8), skin, { x: s * .098, y: -.035, z: -.005, sx: .5, sy: 1.5 });
  }
  /* 人形骨架：腿（含膝）、軀幹、頭、手臂（含肘）。d 為各關節高度 */
  function rig(def, d) {
    const g = new THREE.Group(), root = group(g, 0, 0, 0), tails = []; root.scale.setScalar(d.scale || 1);
    const tail = (p, x, y, z, base, k = 1) => { const t = group(p, x, y, z); t.userData.base = base; t.userData.k = k; tails.push(t); return t; };
    const hip = group(root, 0, d.hip, 0), torso = group(root, 0, d.torso, 0), head = group(torso, 0, d.head, d.headZ || .004), legs = [], knees = [], arms = [], spreads = [], elbows = [];
    for (const s of [-1, 1]) {
      const L = group(hip, s * d.legX, 0, 0); legs.push(L); knees.push(group(L, 0, -d.thigh, .004));
      const A = group(torso, s * d.armX, d.armY, d.armZ || -.004), T = group(A, 0, 0, 0); T.rotation.z = s * d.spread; arms.push(A); spreads.push(T); elbows.push(group(T, 0, -d.upper, 0));
    }
    const done = extra => {
      finish();
      const ring = new THREE.Mesh(new THREE.RingGeometry(.55, .62, 40), new THREE.MeshBasicMaterial({ color: def.color, transparent: true, opacity: .7, toneMapped: false }));
      ring.rotation.x = -PI / 2; ring.position.y = .03; ring.userData.ring = true; g.add(ring); extra.setDrawn(false); g.visible = false; scene.add(g);
      return Object.assign({ g, ring, hip, torso, head, tails, legL: legs[0], legR: legs[1], kneeL: knees[0], kneeR: knees[1], armL: arms[0], armR: arms[1], spL: spreads[0], spR: spreads[1], spread: d.spread, elbowL: elbows[0], elbowR: elbows[1], trail: makeTrail(def.color) }, extra);
    };
    return { g, root, tail, hip, torso, head, legs, knees, arms, spreads, elbows, done };
  }
  return { PI, build, smooth, loft, strand, bag, put, finish, box, group, tx, poly, path, tm, cyl, sph, faceTexture, headMesh, rig };
}
