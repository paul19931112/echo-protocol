/* 三位荷官：露比、小棠、琥珀。身體共用一份網格（casino_model.js，產生程式在 殘響行動_模型測試/casino_model.py），臉、髮型、領結各自不同。
   要在 rin.js（figure）與 gear.js 之後、game.js 之前載入。 */
const DEALER = {
  ruby: { hair: 'long', wpn: 'fan', bust: .05, waist: .17, hairT: ['#2c2728', '#211d1f', '#302829'], hi: 0x9a8a88, line: 0x141013, ribbon: 0xb82636, face: { skin: '#ffe2d3', iris: ['#3a1c0c', '#7a4218', '#b87430', '#eec07a'], rim: '#3c2010', pupil: '#24120a', lash: '#1d1416', brow: '#3a2c2c', tilt: .03, browTilt: 2, smile: 9, lip: 'rgba(225,80,90,.55)' } },
  tang: { hair: 'bun', wpn: 'bow', bust: .034, waist: .15, hairT: ['#6a4c3a', '#573c2e', '#7a5844'], hi: 0xd8b090, line: 0x2c1c16, ribbon: 0x2a2628, face: { skin: '#ffe4d4', iris: ['#2c2224', '#5c4644', '#8c706a', '#d0b4a8'], rim: '#382828', pupil: '#201618', lash: '#2a1c1a', brow: '#5c4234', tilt: 0, browTilt: 0, smile: 5 } },
  amber: { hair: 'lob', wpn: 'fan3', bust: .045, waist: .17, hairT: ['#cda27c', '#b98c66', '#a67a56'], hi: 0xffe6c4, line: 0x5a3c28, ribbon: 0x2a2224, face: { skin: '#ffe4d6', iris: ['#10261f', '#234a3c', '#4a7c66', '#a4d0b4'], rim: '#17302a', pupil: '#0c1c18', lash: '#2c1c18', brow: '#a07a58', tilt: .02, browTilt: 1, smile: 10, lip: 'rgba(230,85,90,.5)' } }
};
function makeDealer(def) {
  const D = DEALER[def.id], K = modelKit(.0036), { PI, strand, bag, put, box, group, tm } = K;
  const R = K.rig(def, { hip: 1.016, torso: 1.136, head: .47, legX: .088, thigh: .41, armX: .172, armY: .336, upper: .237, spread: .26 });
  const C = glbChar({ bones: CASINO_MODEL.bones, prims: [Object.assign({}, CASINO_MODEL.prims[0], { map: CASINO_MODEL.maps[def.id] })] }, R, { line: .0024, shape: figure({ waist: 1.255, waistK: D.waist, waistW: .08, bust: 1.386, bustZ: D.bust, bustX: .058, bustW: .063, bridge: .74, tuck: .006, hip: 1.06, hipK: .05, leg: [[.1, .96], [.2, .76], [.32, .86], [.46, .92], [.6, .86], [.8, .95]], legX: [[.1, .1], [.6, .09], [.95, .088]], legZ: [[.2, -.045], [.45, -.045], [.62, -.006], [.9, .002]], arm: [[.1, 1.48, -.03], [.4, 1.03, -.03]], armK: [[0, 1], [1, 1]], shoulder: 0 }), mat: [{ color: 0xd8d2d6 }] });
  const FK = .86, headG = K.mountHead(C, FK, .135 * FK - .01, .014), skin = tm(0xe8c6b8, { kind: 'skin' }); K.headMesh(bag(headG), K.faceMat(D.face), skin);
  // 領結：小棠是蝴蝶結，琥珀是交叉緞帶
  if (def.id !== 'ruby') {
    const m = tm(0x2a2629), b = bag(group(C.bones.Chest, 0, def.id === 'tang' ? .262 : .25, def.id === 'tang' ? .088 : .1)); put(b, box(.02, .022, .016, .006), m, {});
    for (const s of [-1, 1]) def.id === 'tang' ? put(b, strand([[s * .006, 0, 0], [s * .026, .003, .006], [s * .05, 0, 0]], t => .007 + t * .013, .007, [0, 0, 1], 8, 12), m) : put(b, strand([[-s * .012, .012, .002], [s * .008, -.006, .006], [s * .036, -.03, .006]], t => .009 + t * .003, .003, [0, 0, 1], 6, 10), m);
  }
  if (def.id === 'ruby') for (const s of [-1, 1]) put(bag(headG), K.sph(.005), tm(0xe8c060, { kind: 'metal' }), { x: s * .1, y: -.066, z: -.004, line: 0 });
  const hairM = tm(0xffffff, { map: K.hairTex(...D.hairT, 'rgba(255,240,220,.12)'), kind: 'hair', hi: D.hi }); hairM.userData.line = D.line;
  C.slot('hair', K, id => hairStyle(K, R, headG, id === 'base' ? D.hair : id, hairM, D.ribbon));
  C.slot('wpn', K, id => gearWeapon(K, C, id === 'base' ? D.wpn : id));
  C.setPart('hair', 'base'); C.setPart('wpn', 'base'); const o = new THREE.Object3D();
  return R.done({ tip: o, base: o, char: C, snapshot: mat => C.snapshot(mat, [headG]), setDrawn: on => C.setDrawn(on) });
}
