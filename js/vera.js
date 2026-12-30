/* 薇拉：使用者提供的 3D 模型（薇拉.glb，資料在 vera_model.js），雙槍由程式產生。正面為 +z。要在 kit.js、glbchar.js、vera_model.js 之後、game.js 之前載入。 */
function makeVera(def, skinId) {
  const miko = skinId === 'miko';
  const K = modelKit(), { PI, bag, put, box, group, tm, cyl } = K;
  const R = K.rig(def, { scale: 1.05, hip: 1, torso: 1.16, head: .515, legX: .066, thigh: .39, armX: .128, armY: .298, upper: .22, spread: .3 });
  R.tails = [R.tail(R.head, 0, .1, -.1, .05, .8)]; // 只當動作來源，實際馬尾是模型的骨頭
  const C = glbChar(miko ? { bones: VERA_MODEL.bones, prims: [VERA_MIKO.prims[0], VERA_MODEL.prims[1]] } : VERA_MODEL, R, { scale: 1.09, legs: 1.07, line: .0021, line2: .0012, shape: figure({ waist: miko ? 1.175 : 1.16, waistK: miko ? .15 : .1, waistW: .085, bust: miko ? 1.302 : 1.3, bustZ: miko ? .052 : .034, bustX: .061, bustW: .064, bridge: .7, tuck: miko ? .008 : 0, hip: .98, hipK: miko ? .05 : 0, leg: [[.1, 1], [.2, .9], [.4, .98], [.5, .92], [.8, 1]], legX: [[.1, .1], [.8, .075]], legZ: [[.1, -.02], [.8, 0]], arm: [[.12, 1.38, 0], [.3, .98, .01]], armK: miko ? [[0, .84], [.35, .86], [.8, 1]] : [[0, .95], [1, .97]], shoulder: miko ? .012 : .004 }), mat: [{ color: miko ? 0xcac8d2 : 0xe0dee2 }, { color: 0xc6c0c6, kind: 'hair', hi: 0xffffff }] });
  /* ---------- 臉：原模型的寫實五官已在轉檔時拿掉，換成和其他角色同一套的動漫臉 ---------- */
  const HB = C.bones.Head, FK = .79; HB.scale.setScalar(1.02); let hy = 0; for (let b = HB; b && b.isBone; b = b.parent) hy += b.position.y;
  const face = K.faceMat({ skin: '#ffe3d8', iris: ['#1d2f74', '#2f62c4', '#5da8f2', '#b5ecff'], rim: '#1c2a5c', pupil: '#101b45', lash: '#2a2236', brow: '#8d8199', tilt: .04, browTilt: 5 });
  const skin = tm(0xe8c6b8, { kind: 'skin' }), headG = group(HB, 0, 1.575 + C.lift - hy + .038 * FK, .002); headG.scale.setScalar(FK); K.headMesh(bag(headG), face, skin, 1, false, .76);

  const mikoHair = []; // 綁在原本馬尾上的配件，換髮型時一起收起來
  if (miko) { // 巫女服配件：腰間紅結、馬尾上的紅白檀紙與金鈴
    const { strand } = K, red = tm(0xb4222e), white = tm(0xc9c7d0), gold = tm(0xd8a43c, { kind: 'metal' });
    C.dyeMats.cord = [red];
    const bow = (p, S, z) => { const b = bag(p); put(b, box(.034 * S, .036 * S, .02 * S, .008 * S), red, {}); for (const s of [-1, 1]) put(b, strand([[s * .008, 0, 0], [s * .05, .024, z], [s * .085, .002, z * .5], [s * .076, -.026, 0], [s * .036, -.014, z * .5], [s * .008, -.002, 0]].map(q => q.map(v => v * S)), t => (.009 + Math.sin(t * PI) * .009) * S, .004, [0, .2, z < 0 ? -1 : 1], 8, 18), red); };
    bow(group(C.bones.Hips, 0, .236, .112), 1, .012);
    for (const s of [-1, 1]) { const t = R.tail(C.bones.Hips, s * .012, .226, .116, -.13, .3); put(bag(t), strand([[0, 0, 0], [s * .022, -.12, .012], [s * .03, -.27, .03]], () => .014, .0035, [0, 0, 1], 6, 14), red); }
    const T = group(C.bones.TailRoot, 0, .012, -.012); mikoHair.push(T); const tb = bag(T); T.rotation.y = PI; bow(T, .95, .012);
    for (const s of [-1, 1]) { put(tb, strand([[s * .01, .004, -.006], [s * .055, .03, -.002], [s * .1, .0, .004], [s * .118, -.05, .004]], t => .011 + t * .006, .003, [0, -.3, 1], 6, 10), white); const u = R.tail(C.bones.TailRoot, s * .03, 0, -.03, .1, .6); mikoHair.push(u); put(bag(u), strand([[0, 0, 0], [s * .03, -.12, -.02], [s * .036, -.27, -.01]], () => .012, .003, [s * .6, 0, -.8], 6, 12), s > 0 ? red : white); }
    for (const s of [-1, 1]) put(tb, K.sph(.012, 12, 9), gold, { x: s * .014, y: -.026, z: .016 });
  }

  /* ---------- 雙槍：局部 +z 為槍口、+y 為上，握在手掌裡 ---------- */
  const guns = [], tips = [];
  [['R', -1], ['L', 1]].forEach(([k, s]) => {
    const W = group(C.bones['Hand.' + k], 0, 0, 0), G = 1.12; W.scale.setScalar(G);
    W.quaternion.setFromAxisAngle(new V3(0, 1, 0), -s * C.twist).multiply(new THREE.Quaternion().setFromAxisAngle(new V3(1, 0, 0), PI / 2));
    W.position.set(-s * .006, -.022, -.004).sub(new V3(0, -.02, -.012).multiplyScalar(G).applyQuaternion(W.quaternion));
    const t = new THREE.Object3D(); t.position.set(0, .03, .2); W.add(t); guns.push(W); tips.push(t);
  });
  C.grips = { rigid: true, L: { pos: new V3(-.006, -.022, -.004), q: guns[1].quaternion.clone() }, R: { pos: new V3(.006, -.022, -.004), q: guns[0].quaternion.clone() } };
  /* ---------- 零件：原本的側馬尾是模型的一部分（第二塊網格），其他髮型和凜共用 ---------- */
  const hairM = tm(0xffffff, { map: K.hairTex('#d6cde2', '#c3b8d4', '#a296bf', 'rgba(255,255,255,.2)'), kind: 'hair', hi: 0xffffff }); hairM.userData.line = 0x5f5478;
  const HK = modelKit(.0024), full = C.meshes[1].geometry, fullL = C.lines[1].geometry, tex = C.meshes[0].material.map, own = tex.image; let coat = null;
  // 模型的第二塊同時有頭髮和皮膚（脖子、耳朵）：拆開，皮膚改用皮膚材質。巫女服的脖子已經跟衣服做成一體，這裡只留耳朵
  const vc = full.attributes.color, vp = full.attributes.position, isSkin = i => vc.getX(i) - vc.getZ(i) > .1 && !(vp.getZ(i) < -.075 && vp.getY(i) > 1.58), isEar = i => Math.abs(vp.getX(i)) > .055 && vp.getY(i) > 1.5;
  const pick = (g, f) => { const ix = full.index.array, k = []; for (let i = 0; i < ix.length; i += 3) if (f(ix[i], ix[i + 1], ix[i + 2])) k.push(ix[i], ix[i + 1], ix[i + 2]); const n = g.clone(); n.setIndex(k); return n; };
  const skinT = (a, b, c) => isSkin(a) && isSkin(b) && isSkin(c), keep = miko ? (a, b, c) => skinT(a, b, c) && isEar(a) && isEar(b) && isEar(c) : skinT, skinG = pick(full, keep), skinL = pick(fullL, keep);
  { const c = skinG.attributes.color, n = skinG.attributes.normal; for (let i = 0; i < c.count; i++) if (isSkin(i) && !isEar(i)) { const y = vp.getY(i), low = Math.min(1, Math.max(0, (1.5 - y) / .05)), chin = Math.min(1, Math.max(0, (y - 1.5) / .05)), k = 1 - .16 * chin; c.setXYZ(i, c.getX(i) * k, c.getY(i) * k * (1 - .06 * low), c.getZ(i) * k * (1 - .06 * low)); const nx = n.getX(i), nz = n.getZ(i), l = Math.hypot(nx, nz) || 1; n.setXYZ(i, nx / l, 0, nz / l); } }
  const M1 = C.meshes[1], L1 = C.lines[1], extra = (g, m, line) => { const x = new THREE.SkinnedMesh(g, m); x.frustumCulled = false; C.root.add(x); x.bind(M1.skeleton, new THREE.Matrix4()); if (line) { x.userData.outline = true; C.lines.push(x); } else { x.castShadow = true; C.meshes.push(x); } return x; };
  const neckM = nprMat(0xe6d8da, { kind: 'skin', skinning: true, vertexColors: true, side: THREE.DoubleSide }); neckM.color.convertSRGBToLinear();
  extra(skinG, neckM); extra(skinL, L1.material, true); M1.geometry = pick(full, (a, b, c) => !skinT(a, b, c)); L1.geometry = pick(fullL, (a, b, c) => !skinT(a, b, c));
  const patch = () => { // 風衣貼圖上畫了一撮捲髮：用另一側的布料左右翻轉蓋掉
    const w = own.width, h = own.height, S = w / 1024, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = w; c.height = h; g.drawImage(own, 0, 0); const P = [[148, 104], [178, 99], [189, 122], [187, 152], [172, 166], [154, 160], [147, 130]], cx = 169, cy = 132;
    for (const [k, a] of [[1.1, .3], [1.05, .45], [1, .6], [.95, 1]]) { g.save(); g.beginPath(); P.forEach((p, i) => g[i ? 'lineTo' : 'moveTo']((cx + (p[0] - cx) * k) * S, (cy + (p[1] - cy) * k) * S)); g.clip(); g.globalAlpha = a; g.translate(2 * 201.7 * S, 0); g.scale(-1, 1); g.drawImage(own, 0, 0); g.restore(); } return c;
  };
  let ownHair = true; const showCoat = () => { if (miko || !own.width) return; const im = ownHair ? own : coat || (coat = patch()); if (tex.image !== im) { tex.image = im; tex.needsUpdate = true; } }, load = own.onload; own.onload = () => { load(); showCoat(); };
  const showOwn = on => { ownHair = on; M1.visible = on; L1.userData.off = !on; mikoHair.forEach(g => g.visible = on); showCoat(); };
  const hairG = group(headG, 0, .012, -.002); hairG.scale.set(.95, .91, .95);
  C.slot('hair', HK, id => id === 'base' ? { groups: [], on: () => showOwn(true) } : Object.assign(hairStyle(HK, R, hairG, id, hairM, miko ? 0xb4222e : 0x2f5fb0), { on: () => showOwn(false) }));
  C.slot('wpn', K, id => { if (isGear(id)) return gearWeapon(K, C, id, [.004, -.05, .01], .92); const p = guns.map((w, i) => veraGun(K, w, tips[i], id, def)); return { groups: p.map(x => x.g), on: () => p.forEach(x => x.on()) }; });
  C.setPart('hair', 'base'); C.setPart('wpn', 'base');
  return R.done({ tip: tips[1], base: guns[1], tips, snapshot: mat => C.snapshot(mat, [...guns, headG]), char: C, setDrawn: on => C.setDrawn(on, on => { C.gripTo = on ? 1 : 0; C.gripSide = null; guns.forEach(w => w.visible = on); }) });
}
