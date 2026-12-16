/* 外部 3D 模型（GLB 轉出的資料）接到遊戲：建立蒙皮網格，並把遊戲原本的關節動作（K.rig）轉到模型骨頭上。
   模型資料直接嵌在 js 裡，不另外抓檔，所以用檔案直接開（file://）也能玩。要在 kit.js 之後、各角色檔之前載入。 */
function glbChar(data, R, o = {}) {
  const Q = THREE.Quaternion, dec = (s, T) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return new T(a.buffer); };
  const root = new THREE.Group(); root.scale.setScalar(o.scale || 1); R.g.add(root);
  /* ---------- 骨頭 ---------- */
  const B = {}, bones = data.bones.map(b => { const x = new THREE.Bone(); x.name = b[0]; x.position.set(b[2], b[3], b[4]); B[b[0]] = x; return x; }), par = data.bones.map(b => b[1]), rest = [];
  bones.forEach((b, i) => { rest.push(b.position.clone()); if (par[i] >= 0) { bones[par[i]].add(b); rest[i].add(rest[par[i]]); } else root.add(b); });
  const skel = new THREE.Skeleton(bones, rest.map(p => new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z)));
  /* ---------- 網格 ---------- */
  const meshes = [], lines = [];
  data.prims.forEach((p, n) => {
    const g = new THREE.BufferGeometry(), F = (a, k, norm) => new THREE.BufferAttribute(a, k, norm), pos = dec(p.p, Float32Array), n8 = dec(p.nr, Int8Array), nr = new Float32Array(n8.length);
    for (let i = 0; i < n8.length; i++) nr[i] = n8[i] / 127;
    g.setAttribute('position', F(pos, 3)); g.setAttribute('normal', F(nr, 3)); g.setAttribute('uv', F(dec(p.uv, Uint16Array), 2, true)); g.setAttribute('skinIndex', F(dec(p.j, Uint8Array), 4)); g.setAttribute('skinWeight', F(dec(p.w, Uint8Array), 4, true)); g.setIndex(F(dec(p.ix, Uint16Array), 1));
    if (p.c) { const c8 = dec(p.c, Uint8Array), c = new Float32Array(c8.length); for (let i = 0; i < c.length; i++) c[i] = Math.pow(c8[i] / 255, 2.2); g.setAttribute('color', F(c, 3)); }
    const im = new Image(), t = new THREE.Texture(im); t.flipY = false; t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; im.onload = () => { t.needsUpdate = true; }; im.src = p.map;
    const mat = toon(0xffffff, Object.assign({ map: t, skinning: true, vertexColors: !!p.c, side: THREE.DoubleSide }, o.mat && o.mat[n])); mat.color.convertSRGBToLinear();
    const add = (geo, m) => { const s = new THREE.SkinnedMesh(geo, m); s.frustumCulled = false; root.add(s); s.bind(skel, new THREE.Matrix4()); return s; };
    const m = add(g, mat); m.castShadow = true; meshes.push(m);
    if (o.line) { // 描邊：同一份資料，位置沿法線往外推
      const q = new Float32Array(pos.length); for (let i = 0; i < q.length; i++) q[i] = pos[i] + nr[i] * o.line;
      const l = g.clone(); l.setAttribute('position', F(q, 3)); l.deleteAttribute('color'); const e = add(l, glbChar.line || (glbChar.line = new THREE.MeshBasicMaterial({ color: 0x15141d, side: THREE.BackSide, skinning: true }))); e.userData.outline = true; lines.push(e);
    }
  });
  /* ---------- 動作轉換：模型骨頭靜止時都沒有旋轉，所以「世界旋轉 = 關節旋轉 × 對齊」 ---------- */
  const DOWN = new V3(0, -1, 0), Y = new V3(0, 1, 0), X = new V3(1, 0, 0), align = n => new Q().setFromUnitVectors(B[n].position.clone().normalize(), DOWN), ID = new Q(), W = bones.map(() => new Q()), t1 = new Q(), t2 = new Q(), hair = [0, 0, 0];
  const S = [['R', -1], ['L', 1]].map(([k, s], n) => ({ k, s, n, up: align('LowerArm.' + k), lo: align('Hand.' + k), leg: align('LowerLeg.' + k), shin: align('Foot.' + k), curl: new V3(.66, 0, -s * .75), thigh: B['LowerLeg.' + k].position.length(), calf: B['Foot.' + k].position.length() }));
  const ix = {}; bones.forEach((b, i) => ix[b.name] = i); const set = (n, q) => W[ix[n]].copy(q);
  const A = { root, bones: B, grip: 0, gripTo: 0, twist: .72, last: 0 };
  function pose() {
    for (const l of lines) l.visible = HQ; // 低畫質省略描邊，少畫約 5 萬面
    const now = performance.now(), dt = Math.min(.05, (now - A.last) / 1000); A.last = now; A.grip += (A.gripTo - A.grip) * Math.min(1, dt * 14);
    const T = R.torso.quaternion; set('Hips', ID); set('Spine', t1.copy(ID).slerp(T, .5)); set('Chest', T); t2.copy(T).multiply(R.head.quaternion); set('Neck', t1.copy(T).slerp(t2, .4)); set('Head', t2);
    for (const a of S) {
      const D = t1.copy(T).multiply(R.arms[a.n].quaternion).multiply(R.spreads[a.n].quaternion), tw = a.s * A.twist * A.grip, q = new Q(); set('Shoulder.' + a.k, T); set('UpperArm.' + a.k, q.copy(D).multiply(a.up));
      D.multiply(R.elbows[a.n].quaternion); set('LowerArm.' + a.k, q.copy(D).multiply(t2.setFromAxisAngle(Y, tw * .4)).multiply(a.lo)); const H = W[ix['Hand.' + a.k]].copy(D).multiply(t2.setFromAxisAngle(Y, tw)), g = A.grip;
      const f1 = W[ix['Finger1.' + a.k]].copy(H).multiply(t2.setFromAxisAngle(a.curl, .22 + g * 1.2)); set('Finger2.' + a.k, q.copy(f1).multiply(t2.setFromAxisAngle(a.curl, .3 + g * 1.15))); set('Thumb.' + a.k, q.copy(H).multiply(t2.setFromAxisAngle(a.curl, .1 + g * .35)));
      const L = q.copy(R.legs[a.n].quaternion), K2 = new Q().copy(L).multiply(R.knees[a.n].quaternion); a.drop = new V3(0, -a.thigh, 0).applyQuaternion(L).y + new V3(0, -a.calf, 0).applyQuaternion(K2).y + a.thigh + a.calf;
      set('LowerLeg.' + a.k, K2); W[ix['LowerLeg.' + a.k]].multiply(a.shin); set('UpperLeg.' + a.k, L); W[ix['UpperLeg.' + a.k]].multiply(a.leg); K2.slerp(ID, .55); set('Foot.' + a.k, K2); set('Toes.' + a.k, K2);
    }
    root.position.y = -Math.min(S[0].drop, S[1].drop) * root.scale.y; // 膝蓋彎曲時身體跟著下沉，腳才踩得到地
    if (R.tails && B.TailRoot) { // 馬尾：越尾端越慢跟上
      const a = R.tails[0] ? Math.max(-.3, R.tails[0].rotation.x) : 0; hair[0] += (a - hair[0]) * Math.min(1, dt * 14); hair[1] += (hair[0] - hair[1]) * Math.min(1, dt * 9); hair[2] += (hair[1] - hair[2]) * Math.min(1, dt * 7);
      const h = W[ix.TailRoot].copy(W[ix.Head]); h.slerp(ID, .25); ['TailUpper', 'TailMid', 'TailEnd'].forEach((n, i) => { t1.setFromAxisAngle(X, hair[i] * [.6, .95, 1.2][i]); W[ix[n]].copy(h).slerp(ID, .35 + i * .2).multiply(t1); });
    }
    bones.forEach((b, i) => { if (par[i] < 0) b.quaternion.copy(W[i]); else b.quaternion.copy(t1.copy(W[par[i]]).invert()).multiply(W[i]); });
  }
  const up = R.g.updateMatrixWorld; R.g.updateMatrixWorld = function (f) { if (this.visible) pose(); up.call(this, f); };
  // 殘影：把當下姿勢凍結成一份獨立網格（extra = 手上的武器）
  A.snapshot = (mat, extra = []) => {
    const c = new THREE.Group(); mat.skinning = true; mat.side = THREE.FrontSide; mat.depthWrite = true; mat.color.multiplyScalar(.4); skel.update(); const sk = new THREE.Skeleton(bones, skel.boneInverses); sk.boneMatrices.set(skel.boneMatrices.subarray(0, sk.boneMatrices.length)); sk.update = () => {};
    for (const m of meshes) { const s = new THREE.SkinnedMesh(m.geometry, mat); s.frustumCulled = false; s.bind(sk, new THREE.Matrix4()); c.add(s); }
    for (const w of extra) if (w.visible) w.traverse(x => { if (x.isMesh && !x.userData.outline) { const s = new THREE.Mesh(x.geometry, mat); s.matrixAutoUpdate = false; s.matrix.copy(x.matrixWorld); c.add(s); } });
    c.geometry = { dispose: () => sk.dispose() }; return c; // 特效結束時由 addFx 的清理一併釋放
  };
  A.meshes = meshes; A.lines = lines; return A;
}
