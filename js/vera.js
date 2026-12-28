/* 薇拉：使用者提供的 3D 模型（薇拉.glb，資料在 vera_model.js），雙槍由程式產生。正面為 +z。要在 kit.js、glbchar.js、vera_model.js 之後、game.js 之前載入。 */
function makeVera(def, skinId) {
  const miko = skinId === 'miko';
  const K = modelKit(), { PI, bag, put, box, group, tm, cyl } = K;
  const dark = tm(0x1d1e24, { kind: 'gloss' }), gunM = tm(0x7d838f, { kind: 'metal' }), orange = glowMat(0xffa53a), glow = glowMat(def.color);
  const R = K.rig(def, { scale: 1.05, hip: 1, torso: 1.16, head: .515, legX: .066, thigh: .39, armX: .128, armY: .298, upper: .22, spread: .3 });
  R.tails = [R.tail(R.head, 0, .1, -.1, .05, .8)]; // 只當動作來源，實際馬尾是模型的骨頭
  const C = glbChar(miko ? { bones: VERA_MODEL.bones, prims: [VERA_MIKO.prims[0], VERA_MODEL.prims[1]] } : VERA_MODEL, R, { scale: 1.12, line: .0021, line2: .0012, shape: figure({ waist: miko ? 1.175 : 1.16, waistK: miko ? .15 : .1, waistW: .085, bust: 1.3, bustZ: miko ? .022 : .012, hip: .98, hipK: miko ? .05 : 0, leg: [[.1, 1], [.2, .9], [.4, .98], [.5, .92], [.8, 1]], legX: [[.1, .1], [.8, .075]], legZ: [[.1, -.02], [.8, 0]], arm: [[.12, 1.38, 0], [.3, .98, .01]], armK: miko ? [[0, .84], [.35, .86], [.8, 1]] : [[0, .95], [1, .97]], shoulder: miko ? .012 : .004 }), mat: [{ color: miko ? 0xcac8d2 : 0xe0dee2 }, { color: 0xc6c0c6, kind: 'hair', hi: 0xffffff }] });
  /* ---------- 臉：原模型的寫實五官已在轉檔時拿掉，換成和其他角色同一套的動漫臉 ---------- */
  const HB = C.bones.Head, FK = .79; HB.scale.setScalar(1.1); let hy = 0; for (let b = HB; b && b.isBone; b = b.parent) hy += b.position.y;
  const face = K.faceMat({ skin: '#ffe3d8', iris: ['#1d2f74', '#2f62c4', '#5da8f2', '#b5ecff'], rim: '#1c2a5c', pupil: '#101b45', lash: '#2a2236', brow: '#8d8199', tilt: .04, browTilt: 5 });
  const skin = tm(0xe8c6b8, { kind: 'skin' }), headG = group(HB, 0, 1.575 - hy + .038 * FK, .002); headG.scale.setScalar(FK); K.headMesh(bag(headG), face, skin, 1, false, .76);

  if (miko) { // 巫女服配件：腰間紅結、馬尾上的紅白檀紙與金鈴
    const { strand } = K, red = tm(0xb4222e), white = tm(0xc9c7d0), gold = tm(0xd8a43c, { kind: 'metal' });
    C.dyeMats.cord = [red];
    const bow = (p, S, z) => { const b = bag(p); put(b, box(.034 * S, .036 * S, .02 * S, .008 * S), red, {}); for (const s of [-1, 1]) put(b, strand([[s * .008, 0, 0], [s * .05, .024, z], [s * .085, .002, z * .5], [s * .076, -.026, 0], [s * .036, -.014, z * .5], [s * .008, -.002, 0]].map(q => q.map(v => v * S)), t => (.009 + Math.sin(t * PI) * .009) * S, .004, [0, .2, z < 0 ? -1 : 1], 8, 18), red); };
    bow(group(C.bones.Hips, 0, .236, .112), 1, .012);
    for (const s of [-1, 1]) { const t = R.tail(C.bones.Hips, s * .012, .226, .116, -.13, .3); put(bag(t), strand([[0, 0, 0], [s * .022, -.12, .012], [s * .03, -.27, .03]], () => .014, .0035, [0, 0, 1], 6, 14), red); }
    const T = group(C.bones.TailRoot, 0, .012, -.012), tb = bag(T); T.rotation.y = PI; bow(T, .95, .012);
    for (const s of [-1, 1]) { put(tb, strand([[s * .01, .004, -.006], [s * .055, .03, -.002], [s * .1, .0, .004], [s * .118, -.05, .004]], t => .011 + t * .006, .003, [0, -.3, 1], 6, 10), white); const u = R.tail(C.bones.TailRoot, s * .03, 0, -.03, .1, .6); put(bag(u), strand([[0, 0, 0], [s * .03, -.12, -.02], [s * .036, -.27, -.01]], () => .012, .003, [s * .6, 0, -.8], 6, 12), s > 0 ? red : white); }
    for (const s of [-1, 1]) put(tb, K.sph(.012, 12, 9), gold, { x: s * .014, y: -.026, z: .016 });
  }

  /* ---------- 雙槍：局部 +z 為槍口、+y 為上，握在手掌裡 ---------- */
  const guns = [], tips = [];
  [['R', -1], ['L', 1]].forEach(([k, s]) => {
    const W = group(C.bones['Hand.' + k], 0, 0, 0), b = bag(W), G = 1.12; W.scale.setScalar(G);
    W.quaternion.setFromAxisAngle(new V3(0, 1, 0), -s * C.twist).multiply(new THREE.Quaternion().setFromAxisAngle(new V3(1, 0, 0), PI / 2));
    W.position.set(-s * .006, -.022, -.004).sub(new V3(0, -.02, -.012).multiplyScalar(G).applyQuaternion(W.quaternion));
    put(b, box(.034, .085, .042, .008), dark, { y: -.02, z: -.012, rx: .2 }); put(b, box(.036, .042, .2, .008), gunM, { y: .04, z: .065 }); put(b, box(.034, .032, .15, .006), dark, { y: .008, z: .075 }); put(b, box(.012, .012, .05), dark, { y: -.018, z: .045, line: 0 });
    put(b, cyl(.028, .028, .03, 6), gunM, { y: .03, z: .172, rx: PI / 2 }); put(b, cyl(.015, .015, .034, 10), dark, { y: .03, z: .174, rx: PI / 2, line: 0 }); put(b, box(.008, .014, .014), dark, { y: .066, z: .155, line: 0 }); put(b, box(.02, .014, .02), dark, { y: .066, z: -.022, line: 0 });
    for (const x of [-1, 1]) { put(b, box(.003, .012, .022, .001), orange, { x: x * .0185, y: .04, z: .03, line: 0 }); for (const z of [.105, .12]) put(b, box(.003, .01, .006, .001), orange, { x: x * .0185, y: .012, z, rx: .5, line: 0 }); put(b, box(.003, .006, .07, .001), glow, { x: x * .0185, y: .025, z: .08, line: 0 }); }
    const t = new THREE.Object3D(); t.position.set(0, .03, .2); W.add(t); guns.push(W); tips.push(t);
  });
  C.grips = { rigid: true, L: { pos: new V3(-.006, -.022, -.004), q: guns[1].quaternion.clone() }, R: { pos: new V3(.006, -.022, -.004), q: guns[0].quaternion.clone() } };
  return R.done({ tip: tips[1], base: guns[1], tips, snapshot: mat => C.snapshot(mat, [...guns, headG]), char: C, setDrawn: on => { C.gripTo = on ? 1 : 0; guns.forEach(w => w.visible = on); } });
}
