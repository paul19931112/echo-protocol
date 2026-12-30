/* 露比：使用者提供的 3D 模型（Ruby-Luxe.glb、Ruby-Noir.glb，資料在 ruby_luxe.js、ruby_noir.js），兩個模型就是兩套服裝。身形、臉、衣服都照原檔。
   要在 glbchar.js、parts.js、gear.js 之後、game.js 之前載入。轉檔程式在 殘響行動_模型測試/ruby_conv.py */
function makeRuby(def, skinId) {
  const K = modelKit(), { bag, put, box, group, tm, tx } = K, D = skinId === 'noir' ? RUBY_NOIR : RUBY_LUXE;
  const R = K.rig(def, { scale: 1.05, hip: 1, torso: 1.16, head: .515, legX: .066, thigh: .39, armX: .128, armY: .298, upper: .22, spread: .26 });
  R.tails = [R.tail(R.head, 0, .1, -.1, .05, .8)]; // 只當動作來源，實際長髮是模型的骨頭
  const C = glbChar(D, R, { scale: 1.12, line: .0017, line2: .001, mat: [{ color: 0xd4c8c6 }, { color: 0xdacecb, kind: 'face' }, { color: skinId === 'noir' ? 0xe0dce2 : 0xffffff, kind: 'hair', hi: 0x8a7c80 }] });
  // 名牌
  const at = n => { const p = new V3(); for (let b = C.bones[n]; b && b.isBone; b = b.parent) p.add(b.position); return p; }, [x, y, z, a, b, c] = D.tag, o = at('Chest'), N = new V3(a, b * .4, c).normalize(), T = group(C.bones.Chest, x - o.x + N.x * .002, y - o.y, z - o.z + N.z * .002);
  T.quaternion.setFromUnitVectors(new V3(0, 0, 1), N); put(bag(T), box(.052, .017, .004, .0015), tm(0xd8a94e, { kind: 'metal' }), {});
  const face = new THREE.Mesh(new THREE.PlaneGeometry(.049, .0145), tm(0xffffff, { map: tx(256, 76, g => { g.fillStyle = '#e8c06a'; g.fillRect(0, 0, 256, 76); g.fillStyle = '#2c1c14'; g.font = 'bold 56px Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('RUBY', 128, 41); }) })); face.position.z = .0026; T.add(face);
  // 髮型：原本的長髮是第三塊網格，其他髮型和大家共用
  const hd = at('Head'), headG = group(C.bones.Head, 0, 1.592 - hd.y, .004); headG.scale.set(.84, .8, .88);
  const hairM = tm(0xffffff, { map: K.hairTex('#2c2728', '#211d1f', '#302829', 'rgba(255,240,220,.12)'), kind: 'hair', hi: 0x9a8a88 }); hairM.userData.line = 0x141013;
  const own = on => { C.meshes[2].visible = on; C.lines[2].userData.off = !on; };
  const HK = modelKit(.0024); C.slot('hair', HK, id => id === 'base' ? { groups: [], on: () => own(true) } : Object.assign(hairStyle(HK, R, headG, id, hairM, 0xb82636), { on: () => own(false) }));
  C.slot('wpn', K, id => gearWeapon(K, C, id === 'base' ? 'fan' : id, [.004, -.05, .01], .92));
  C.setPart('hair', 'base'); C.setPart('wpn', 'base'); const e = new THREE.Object3D();
  return R.done({ tip: e, base: e, char: C, snapshot: mat => C.snapshot(mat, [headG]), setDrawn: on => C.setDrawn(on) });
}
