/* 薇拉：使用者提供的 3D 模型（薇拉.glb，資料在 vera_model.js），雙槍由程式產生。正面為 +z。要在 kit.js、glbchar.js、vera_model.js 之後、game.js 之前載入。 */
function makeVera(def) {
  const K = modelKit(), { PI, bag, put, box, group, tm, cyl } = K;
  const dark = tm(0x1d1e24), gunM = tm(0x7d838f), orange = glowMat(0xffa53a), glow = glowMat(def.color);
  const R = K.rig(def, { scale: 1.05, hip: 1, torso: 1.16, head: .515, legX: .066, thigh: .39, armX: .128, armY: .298, upper: .22, spread: .3 });
  R.tails = [R.tail(R.head, 0, .1, -.1, .05, .8)]; // 只當動作來源，實際馬尾是模型的骨頭
  const C = glbChar(VERA_MODEL, R, { scale: 1.12, line: .0022, mat: [{ color: 0xd2d2d8 }, { color: 0xbcb6ba }] });
  /* ---------- 臉：原模型的寫實五官已在轉檔時拿掉，換成和其他角色同一套的動漫臉 ---------- */
  const HB = C.bones.Head, FK = .79; HB.scale.setScalar(1.1); let hy = 0; for (let b = HB; b && b.isBone; b = b.parent) hy += b.position.y;
  const face = K.faceMat({ skin: '#ffe3d8', iris: ['#1d2f74', '#2f62c4', '#5da8f2', '#b5ecff'], rim: '#1c2a5c', pupil: '#101b45', lash: '#2a2236', brow: '#8d8199', tilt: .04, browTilt: 5 });
  const skin = tm(0xe2beaf), headG = group(HB, 0, 1.575 - hy + .038 * FK, .002); headG.scale.setScalar(FK); K.headMesh(bag(headG), face, skin, 1, false, .76);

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
  return R.done({ tip: tips[1], base: guns[1], tips, snapshot: mat => C.snapshot(mat, [...guns, headG]), char: C, setDrawn: on => { C.gripTo = on ? 1 : 0; guns.forEach(w => w.visible = on); } });
}
