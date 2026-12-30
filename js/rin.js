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
      if (z0 > 0 && o.bustZ) { // 上身：上緣緩、下緣收得快；兩側各一個柔和的面，中間由布料撐平，不做溝
        // 兩個橫向的橢圓弧面（頂部圓、邊緣緩），中間由布料撐平；不是往前拉一個尖
        const dy = v.y - o.bust, ry = dy > 0 ? o.bustUp || .092 : o.bustLo || .062, cx = o.bustX || .056, rx = o.bustW || .062, ax = Math.abs(v.x), cap = (dx, r) => Math.exp(-1.05 * Math.pow(Math.hypot(dx / r, dy / ry), 2.7));
        const front = Math.min(1, z0 / .05), m = Math.pow(Math.pow(cap(ax - cx, rx), 5) + Math.pow(cap(ax + cx, rx), 5) + Math.pow((o.bridge || .74) * cap(ax, cx), 5), .2);
        v.z += b * front * (o.bustZ * m - (o.tuck || 0) * bell(v.y, o.bust - .1, .05));
      }
    }
  };
}
function makeRin(def, skinId) {
  const sailor = skinId === 'sailor';
  const K = modelKit(.0036), { PI, strand, bag, put, box, group, tm } = K;
  const R = K.rig(def, { hip: 1.016, torso: 1.136, head: .47, legX: .088, thigh: .41, armX: .172, armY: .336, upper: .237, spread: .3 });
  const C = glbChar(sailor ? RIN_SAILOR : RIN_MODEL, R, { scale: .965, legs: 1.09, line: .0026, shape: figure({ waist: 1.262, waistK: sailor ? .2 : .1, waistW: .075, bust: 1.388, bustZ: sailor ? .03 : .016, tuck: sailor ? .006 : 0, hip: 1.07, hipK: sailor ? .03 : .02, leg: [[.1, 1], [.2, sailor ? .7 : .8], [.3, sailor ? .8 : .84], [.46, .93], [.6, .84], [.75, .91], [.95, .98]], legX: [[.1, .1], [.6, .09], [.95, .088]], legZ: [[.2, -.045], [.45, -.045], [.62, -.006], [.9, .002]], arm: [[.172, 1.472, -.032], [.4, 1.058, -.032]], armK: sailor ? [[0, .9], [.3, .78], [.7, .84], [.9, 1]] : [[0, .93], [.4, .95], [1, 1]], shoulder: .012 }), mat: [{ color: sailor ? 0xcac8d2 : 0xe0dce0 }] });

  if (sailor) { // 水手服的紅領巾：立體蝴蝶結，垂帶會飄
    const red = tm(0xb82636), bowG = group(C.bones.Chest, 0, .15, .196), rb = bag(bowG);
    bowG.scale.setScalar(.8); C.dyeMats.scarf = [red];
    put(rb, box(.022, .026, .02, .007), red, {});
    for (const s of [-1, 1]) {
      put(rb, strand([[s * .008, .002, .002], [s * .034, .014, .012], [s * .066, .012, .002], [s * .07, -.012, -.004], [s * .038, -.012, .006], [s * .008, -.004, .004]], t => .01 + Math.sin(t * PI) * .009, .0035, [0, .25, 1], 8, 20), red);
      const t = R.tail(C.bones.Chest, s * .01, .142, .193, .02, .35); put(bag(t), strand([[0, 0, 0], [s * .018, -.06, .01], [s * .03, -.135, .002]], v => .01 + v * .011, .004, [s * .2, 0, 1], 8, 12), red);
    }
  }

  /* ---------- 頭與頭髮 ---------- */
  const face = K.faceMat({ skin: '#ffe2d5', iris: ['#4a0614', '#930c22', '#d81f36', '#f58a80'], rim: '#5a0a18', pupil: '#3a0410', lash: '#1d1420', brow: '#3a3344', tilt: .05, browTilt: 4 });
  const FK = .8, headG = K.mountHead(C, FK, .135 * FK - .01, .014), hb = bag(headG), skin = tm(0xe8c6b8, { kind: 'skin' });
  K.headMesh(hb, face, skin);
  const hairM = tm(0xffffff, { map: K.hairTex('#26262f', '#1f1f27', '#2c2a38'), kind: 'hair', hi: 0x8088ac });
  C.slot('hair', K, id => hairStyle(K, R, headG, id === 'base' ? 'long' : id, hairM, 0xb82636));

  /* ---------- 太刀：平時收在背後刀鞘，攻擊時拔出 ---------- */
  const back = group(C.bones.Hips, 0, -.05, -.2); back.rotation.set(0, PI / 2, 0); const tilt = group(back, 0, 0, 0); tilt.rotation.x = .4;
  const sheathed = group(tilt, 0, 0, 0), wpn = group(C.bones['Hand.L'], .004, -.062, .012); wpn.quaternion.setFromAxisAngle(new V3(0, 1, 0), -C.twist).multiply(new THREE.Quaternion().setFromAxisAngle(new V3(1, 0, 0), PI / 2 - .55));
  const tip = new THREE.Object3D(), base = new THREE.Object3D(); tip.position.set(0, .06, .93); base.position.set(0, 0, .2); wpn.add(tip, base); const G = { wpn, tilt, sheathed, tip, base };
  C.slot('wpn', K, id => isGear(id) ? gearWeapon(K, C, id) : rinWeapon(K, G, id, def));
  C.grips = { L: { pos: wpn.position.clone(), q: wpn.quaternion.clone(), obj: wpn }, R: { pos: new V3(-.004, -.062, .012) }, two: -.125 };
  C.setPart('hair', 'base'); C.setPart('wpn', 'base');
  return R.done({ tip, base, char: C, snapshot: mat => C.snapshot(mat, [headG, wpn, sheathed]), setDrawn: on => C.setDrawn(on, on => { wpn.visible = on; sheathed.visible = !on; C.gripTo = on ? 1 : 0; C.gripSide = 'L'; }) });
}
