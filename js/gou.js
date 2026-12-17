/* 鋼：依使用者提供的「HEAVY HAMMER WARRIOR」設定圖製作（全程式產生，不讀圖檔）。正面為 +z。要在 kit.js 之後、game.js 之前載入。 */
function makeGou(def) {
  const K = modelKit(.0055), { PI, loft, strand, bag, put, box, group, tx, poly, path, tm, cyl } = K;
  /* ---------- 貼圖 ---------- */
  const YE = '#eeb02c';
  const face = K.faceMat({ skin: '#f9d3ba', shade: 'rgba(170,100,85,.45)', iris: ['#4a2408', '#8a4c10', '#d08a24', '#f5c766'], rim: '#4a2810', pupil: '#2c1406', lash: '#1b1518', brow: '#231c20', tilt: .07, browTilt: 12, browW: 8, male: true, sx: 1.04, sy: .84, under: 'rgba(120,65,50,.7)', mouth: '#8a4438', smile: 3 });
  const shirtT = tx(512, 256, g => {
    g.fillStyle = '#26272c'; g.fillRect(0, 0, 512, 256); g.fillStyle = 'rgba(80,84,96,.35)'; for (let i = 0; i < 22; i++) g.fillRect(i * 24, 0, 2, 256);
    for (const s of [-1, 1]) { path(g, '#3a3d46', 5, [[256 + s * 4, 60], [256 + s * 50, 92], [256 + s * 74, 60]]); path(g, '#3a3d46', 4, [[256 + s * 40, 130], [256 + s * 30, 240]]); } path(g, '#3a3d46', 4, [[256, 60], [256, 240]]); for (const y of [140, 175, 208]) path(g, '#34363e', 4, [[222, y], [290, y]]);
  });
  const jackT = tx(512, 256, g => { // u 兩端為前襟、中央為背
    g.fillStyle = YE; g.fillRect(0, 0, 512, 256);
    for (const s of [0, 1]) { const X = v => s ? 512 - v : v; g.fillStyle = '#2d2d32'; g.fillRect(X(s ? 9 : 2), 0, 7, 256); path(g, '#b97f16', 4, [[X(26), 0], [X(26), 256]]); path(g, '#cfd2d8', 7, [[X(46), 150], [X(80), 205]]); path(g, '#b97f16', 3, [[X(26), 88], [X(120), 88]]); g.fillStyle = '#cfd2d8'; g.fillRect(s ? 450 : 44, 96, 18, 40); g.fillStyle = '#8a8f9a'; g.fillRect(s ? 456 : 50, 100, 6, 32); }
    poly(g, '#e9ebef', [[216, 112], [296, 112], [256, 178]]); path(g, '#b97f16', 4, [[170, 60], [170, 230]]); path(g, '#b97f16', 4, [[342, 60], [342, 230]]);
    g.fillStyle = '#dfe1e6'; g.fillRect(0, 226, 512, 30); g.fillStyle = '#a9adb8'; g.fillRect(0, 226, 512, 3);
  });
  const sleeveT = tx(128, 128, g => { g.fillStyle = YE; g.fillRect(0, 0, 128, 128); g.fillStyle = '#e9ebef'; g.fillRect(86, 0, 20, 128); g.fillStyle = '#2d2d32'; g.fillRect(83, 0, 3, 128); g.fillRect(106, 0, 3, 128); });
  const pantT = tx(128, 128, g => { g.fillStyle = '#34353a'; g.fillRect(0, 0, 128, 128); g.fillStyle = YE; g.fillRect(93, 0, 7, 128); g.fillStyle = '#26272b'; g.fillRect(20, 0, 3, 128); g.fillRect(62, 0, 3, 128); });
  const hairT = tx(256, 256, g => {
    const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#2c272b'); gr.addColorStop(.6, '#231f23'); gr.addColorStop(1, '#3a3033'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 34; i++) { g.fillStyle = i % 2 ? 'rgba(10,8,10,.4)' : 'rgba(120,100,95,.12)'; g.fillRect((i * 41) % 256, 0, 2 + i % 3, 256); }
g.fillStyle = '#574a46'; for (let i = 0; i < 8; i++) { const x = i * 32, h = 7 + i * 5 % 4 * 2; g.beginPath(); g.moveTo(x, 94); g.lineTo(x + 8, 94 - h); g.lineTo(x + 15, 92); g.lineTo(x + 23, 94 - h * .7); g.lineTo(x + 30, 94); g.lineTo(x + 22, 94 + h); g.lineTo(x + 14, 98); g.lineTo(x + 7, 94 + h * 1.3); g.fill(); }
  });
  const hazT = tx(128, 64, g => { g.fillStyle = '#eaa925'; g.fillRect(0, 0, 128, 64); for (let i = 0; i < 4; i++) poly(g, '#cf3a2a', [[14 + i * 26, 48], [26 + i * 26, 48], [38 + i * 26, 16], [26 + i * 26, 16]]); g.strokeStyle = '#8a5f12'; g.lineWidth = 4; g.strokeRect(2, 2, 124, 60); });
  /* ---------- 材質 ---------- */
  const skin = tm(0xdcae92, { emissive: 0x1a0c06 }), shirt = tm(0xf0f0f0, { map: shirtT }), jack = tm(0xe4e0da, { map: jackT }), slv = tm(0xe4e0da, { map: sleeveT }), pant = tm(0xffffff, { map: pantT }), hair = tm(0xffffff, { map: hairT }), haz = tm(0xe8e4de, { map: hazT });
  const yellow = tm(0xd89c22), yelD = tm(0xb37a14), black = tm(0x27282d), cloth = tm(0x34353a), brown = tm(0x58473c), brownD = tm(0x40332b), steel = tm(0x8b9099), gun = tm(0x5b5f68), grey = tm(0xb4b7be), lin = tm(0x9c9ea6, { side: THREE.DoubleSide }), red = tm(0xc32e36), teal = tm(0x1fa79c), sock = tm(0x3a2a2a), glow = glowMat(def.color);
  /* ---------- 骨架 ---------- */
  const R = K.rig(def, { scale: 1.06, hip: 1.04, torso: 1.16, head: .6, legX: .095, thigh: .43, armX: .192, armY: .37, upper: .25, spread: .24 }), { tail, torso, head } = R;
  const strap = (p, x, y, z, len, base = .04, k = .5, w = .014) => { const t = tail(p, x, y, z, base, k), b = bag(t); put(b, strand([[0, 0, 0], [0, -len * .5, .006], [0, -len, 0]], () => w, .0035, [x * .4, 0, z < 0 ? -1 : 1], 6, 6), red); put(b, new THREE.TorusGeometry(.013, .0035, 6, 10), steel, { y: -len - .01 }); };

  /* ---------- 腿：工裝褲、護膝、腿包、黃靴 ---------- */
  [-1, 1].forEach((s, n) => {
    const L = R.legs[n], up = bag(L), lo = bag(R.knees[n]), uv = (u, v) => [s > 0 ? u : 1 - u, v];
    put(up, loft([[.06, .09, .1], [0, .105, .112], [-.1, .104, .11], [-.22, .096, .102], [-.34, .088, .094], [-.43, .084, .09], [-.47, .05, .05]], { uv }), pant);
    put(lo, loft([[.05, .05, .05], [.02, .083, .09], [-.06, .085, .092, 0, -.004], [-.14, .092, .098, 0, -.006], [-.2, .09, .096, 0, -.006], [-.235, .07, .076, 0, -.004]], { uv }), pant);
    put(lo, loft([[-.225, .06, .066, 0, -.003], [-.23, .066, .072, 0, -.003], [-.285, .06, .065], [-.29, .05, .055]]), black); put(lo, loft([[-.28, .046, .05], [-.4, .044, .048]]), sock);
    put(lo, box(.11, .13, .04, .018), gun, { z: .088 }); put(lo, box(.07, .08, .02, .01), steel, { z: .11, line: 0 }); put(lo, loft([[-.045, .087, .095], [-.047, .091, .099, 0, -.002], [-.068, .092, .1, 0, -.003], [-.07, .087, .095]]), red);
    put(up, box(.05, .17, .11, .014), black, { x: s * .118, y: -.2 }); put(up, box(.056, .05, .116, .012), cloth, { x: s * .118, y: -.14 }); put(up, box(.058, .05, .028), red, { x: s * .12, y: -.18, line: 0 }); put(up, loft([[-.2, .1, .106], [-.202, .104, .11], [-.226, .103, .109], [-.228, .098, .104]]), brownD); if (s < 0) put(up, box(.05, .034, .014), steel, { y: -.214, z: .11 });
    strap(L, s * .15, -.25, 0, .16, 0, .3);
    put(lo, strand([[s * .07, -.25, 0], [s * .11, -.262, .0], [s * .135, -.25, 0]], () => .013, .004, [0, .3, 1], 6, 5), red);
    const f = y => y - .61;
    put(lo, loft([[f(0), .001, .001, 0, .035], [f(.001), .07, .128, 0, .04], [f(.035), .07, .128, 0, .04], [f(.037), .05, .1, 0, .035]], { p: 2.8 }), black);
    put(lo, loft([[f(.03), .065, .122, 0, .04], [f(.07), .066, .118, 0, .037], [f(.105), .06, .095, 0, .02], [f(.135), .057, .074, 0, .004], [f(.19), .057, .064, 0, -.004], [f(.255), .066, .072, 0, -.005]], { p: 2.5 }), yellow); put(lo, loft([[f(.03), .0665, .1235, 0, .04], [f(.05), .0675, .1225, 0, .039]], { p: 2.5 }), yelD, { line: 0 });
    put(lo, loft([[f(.245), .064, .07, 0, -.005], [f(.247), .07, .076, 0, -.005], [f(.27), .071, .077, 0, -.005], [f(.272), .05, .055, 0, -.005]], { p: 2.5 }), yellow);
    for (const [y, z] of [[.115, .07], [.21, .055]]) put(lo, strand([[-.064, f(y - .012), -.01], [-.046, f(y + .006), z * .85], [0, f(y + .01), z + .018], [.046, f(y + .006), z * .85], [.064, f(y - .012), -.01]], () => .012, .006, [0, .5, .85]), brownD);
    put(lo, box(.03, .028, .012), steel, { x: s * .035, y: f(.222), z: .052, ry: s * .5 }); put(lo, box(.018, .13, .012), red, { y: f(.19), z: -.074 });
  });

  /* ---------- 腰：腰帶、工具包、登山扣 ---------- */
  const pelvis = group(R.root, 0, 1.16, 0), pb = bag(pelvis);
  put(pb, loft([[.03, .125, .09], [-.02, .14, .1], [-.09, .172, .118], [-.16, .18, .122], [-.2, .12, .09]], { p: 2.4 }), cloth);
  put(pb, loft([[.005, .13, .095], [.003, .144, .108], [-.04, .154, .116], [-.042, .14, .1]]), brown); put(pb, box(.07, .046, .02), steel, { y: -.018, z: .112 }); put(pb, box(.04, .02, .024), gun, { y: -.018, z: .114, line: 0 });
  put(pb, strand([[.15, -.05, .05], [.06, -.085, .122], [-.06, -.125, .126], [-.165, -.15, .05]], () => .016, .006, [0, .1, 1], 8, 12), brownD);
  put(pb, box(.075, .1, .05, .012), brown, { x: -.148, y: -.07, z: .05, ry: -1 }); put(pb, box(.08, .036, .056, .012), brownD, { x: -.148, y: -.035, z: .05, ry: -1 }); put(pb, box(.02, .03, .06), red, { x: -.15, y: -.07, z: .051, ry: -1, line: 0 });
  for (const [a, x] of [[.75, .112], [1.3, .165]]) { const z = Math.cos(a) * .13; put(pb, box(.058, .09, .045, .01), gun, { x, y: -.07, z, ry: a }); put(pb, box(.062, .03, .05), steel, { x, y: -.042, z, ry: a, line: 0 }); put(pb, box(.018, .026, .05), red, { x, y: -.078, z: z + .002, ry: a, line: 0 }); }
  for (const s of [-1, 1]) { put(pb, box(.08, .11, .055, .014), brown, { x: s * .13, y: -.075, z: -.095, ry: s * 2.4 }); put(pb, box(.084, .04, .06, .014), brownD, { x: s * .13, y: -.04, z: -.096, ry: s * 2.4 }); }
  put(pb, new THREE.TorusGeometry(.026, .006, 6, 14), steel, { x: -.045, y: -.135, z: .135, sy: 1.5 }); put(pb, box(.014, .06, .01), steel, { x: -.045, y: -.07, z: .124 });
  strap(pelvis, .09, -.12, .14, .22, .02, .35, .017);

  /* ---------- 軀幹 ---------- */
  const to = bag(torso), rr = [[-.03, .125, .09], [.02, .127, .09], [.08, .132, .094], [.15, .145, .102], [.22, .16, .112, 0, .004], [.29, .168, .115, 0, .006], [.35, .165, .098], [.395, .13, .076], [.425, .07, .058]];
  put(to, loft(rr, { seg: 28 }), shirt); put(to, loft([[.4, .06, .058], [.43, .052, .052], [.475, .05, .051, 0, .003], [.478, .04, .04]]), black); put(to, loft([[.46, .046, .047], [.52, .043, .045, 0, .003]]), skin);
  for (const [y, r] of [[.3, .121], [.17, .11]]) { put(to, loft([[y + .014, .16, r - .006, 0, .003], [y + .012, .165, r, 0, .004], [y - .012, .163, r, 0, .004], [y - .014, .158, r - .006, 0, .003]], { a0: -1.2, a1: 1.2 }), gun); put(to, box(.06, .036, .02), steel, { y, z: r + .008 }); put(to, box(.03, .016, .024), gun, { y, z: r + .009, line: 0 }); }
  for (const s of [-1, 1]) put(to, box(.016, .12, .008), brownD, { x: s * .075, y: .045, z: .083, rz: s * .05 });
  // 外套（敞開）、連帽
  const jb = bag(torso), jr = [[.055, .178, .128, 0, -.006], [.085, .186, .134, 0, -.006], [.15, .196, .14, 0, -.006], [.24, .202, .142, 0, -.004], [.32, .2, .134, 0, -.004], [.375, .178, .118, 0, -.006], [.41, .13, .1, 0, -.012], [.425, .105, .09, 0, -.016]], jo = { a0: .72, a1: TAU - .72, seg: 40, p: 2.2 };
  put(jb, loft(jr, jo), jack); put(jb, loft(jr.map(r => [r[0], r[1] - .006, r[2] - .006, r[3], r[4]]), jo), lin, { line: 0 });
  for (const s of [-1, 1]) {
    put(jb, strand([[s * .06, .4, .088], [s * .098, .44, .05], [s * .112, .475, -.01], [s * .085, .485, -.07], [0, .48, -.1]], t => .042 + t * .012, .014, [s * .5, .55, .5], 8, 12), yellow); put(jb, strand([[s * .055, .41, .082], [s * .088, .452, .044], [s * .098, .488, -.01], [s * .075, .5, -.064], [0, .496, -.09]], t => .032 + t * .012, .008, [-s * .5, .5, -.3], 8, 12), grey, { line: 0 });
    put(jb, strand([[s * .128, .375, .084], [s * .13, .3, .128], [s * .128, .2, .13]], () => .016, .006, [s * .3, .2, 1]), brownD); put(jb, box(.036, .05, .016), gun, { x: s * .13, y: .24, z: .132, ry: s * .3 }); put(jb, box(.018, .09, .012), red, { x: s * .126, y: .34, z: .118, rx: -.35, line: 0 });
    strap(torso, s * .055, .24, -.17, .5, .03, .5, .017);
  }
  put(jb, cyl(.024, .024, .012, 16), teal, { x: .098, y: .315, z: .14, rx: PI / 2, rz: -.3 }); put(jb, new THREE.TorusGeometry(.012, .003, 6, 14), glow, { x: .098, y: .315, z: .148, ry: .25, line: 0 });
  // 帽子（垂在背後）、背部金屬架
  put(jb, loft([[.5, .1, .05, 0, -.09], [.46, .125, .075, 0, -.115], [.39, .12, .075, 0, -.13], [.32, .085, .05, 0, -.14], [.28, .03, .02, 0, -.145]], { p: 2.2 }), yellow); put(jb, strand([[0, .505, -.12], [0, .45, -.196], [0, .37, -.21], [0, .29, -.17]], () => .03, .006, [0, 0, -1]), grey);
  put(jb, box(.2, .09, .03, .012), gun, { y: .235, z: -.162 }); put(jb, box(.11, .05, .02, .008), steel, { y: .235, z: -.178 }); for (const s of [-1, 1]) { put(jb, box(.014, .04, .01), red, { x: s * .075, y: .24, z: -.179, line: 0 }); put(jb, strand([[s * .09, .25, -.16], [s * .15, .33, -.125], [s * .155, .39, -.04]], () => .018, .006, [s * .3, .2, -1]), brownD); }

  /* ---------- 手臂：蓬鬆外套袖、臂包、露指手套 ---------- */
  [-1, 1].forEach((s, n) => {
    const T = R.spreads[n], E = R.elbows[n], u = bag(T), l = bag(E), uv = (a, v) => [s > 0 ? a : 1 - a, v];
    put(u, loft([[.062, .005, .005], [.052, .045, .05], [.022, .076, .08], [-.04, .084, .088], [-.12, .08, .084], [-.2, .084, .088], [-.26, .082, .086], [-.29, .05, .05]], { uv }), slv);
    put(u, loft([[-.1, .08, .084], [-.102, .0865, .0905], [-.13, .0865, .0905], [-.132, .08, .084]]), brownD); put(u, box(.04, .09, .07, .012), s > 0 ? gun : grey, { x: s * .088, y: -.08, z: .02 }); put(u, box(.044, .035, .075, .01), s > 0 ? black : grey, { x: s * .088, y: -.045, z: .02 }); put(u, box(.046, .02, .02), s > 0 ? yellow : red, { x: s * .088, y: -.085, z: .025, line: 0 });
    put(l, loft([[.05, .05, .05], [.03, .082, .086], [-.04, .088, .092], [-.11, .084, .088], [-.15, .066, .07], [-.165, .05, .054]], { uv }), slv); put(l, loft([[-.155, .048, .052], [-.157, .054, .058], [-.19, .052, .056], [-.192, .04, .044]]), yelD);
    put(l, loft([[-.185, .034, .038], [-.205, .035, .04], [-.23, .027, .043], [-.268, .026, .046], [-.275, .02, .038]], { seg: 14 }), black); put(l, box(.05, .022, .08), gun, { y: -.212, line: 0 }); put(l, loft([[-.265, .021, .041], [-.295, .02, .037], [-.315, .015, .026], [-.32, .003, .005]], { seg: 14 }), skin); put(l, strand([[0, -.232, .032], [-s * .006, -.256, .053], [-s * .008, -.285, .055]], t => .013 - t * .004, .011, [1, 0, 0], 6, 6), skin);
    strap(T, s * .1, -.12, .05, .24, .02, .5, .012);
  });

  /* ---------- 頭：黑色凌亂短髮、琥珀挑染 ---------- */
  head.scale.setScalar(1.17); const hb = bag(head); K.headMesh(hb, face, skin, 1.09);
  put(hb, loft([[-.07, .075, .07, 0, -.04], [-.03, .104, .104, 0, -.014], [.02, .11, .116, 0, -.007], [.062, .11, .116, 0, -.007]], { a0: 1.35, a1: TAU - 1.35, seg: 24 }), hair); put(hb, loft([[.055, .11, .116, 0, -.007], [.1, .104, .11, 0, -.008], [.14, .078, .084, 0, -.009], [.16, .046, .05, 0, -.01], [.168, .002, .002, 0, -.01]], { seg: 28 }), hair);
  const amber = tm(0xd89a2e);
  for (let i = 0; i < 8; i++) { const a = (i - 3.5) * .27, r = .124, x = Math.sin(a), z = Math.cos(a), e = [-.03, -.045, -.01, -.035, -.012, -.04, -.03, -.045][i], dx = [.014, -.014, .018, -.016, .018, -.016, .016, -.012][i]; put(hb, strand([[x * .03 - .01, .165, z * .03], [x * .088, .145, z * .1], [x * r, .07, z * r * 1.04], [x * r + dx, e, z * r * 1.02]], t => t < .3 ? .014 + t * .05 : .029 * (1 - Math.pow((t - .3) / .7, 1.9) * .97), .01), hair); }
  put(hb, strand([[.05, .15, .075], [.082, .11, .09], [.104, .04, .083], [.1, -.012, .092]], t => .009 * (1 - Math.pow(t, 3) * .95), .007), amber);
  for (let k = 0; k < 3; k++) for (let i = 0; i < 9; i++) { // 往外翹的髮束
    const a = .95 + (i + (k % 2) * .5) * (TAU - 1.9) / 8.5, x = Math.sin(a), z = Math.cos(a), y0 = [.14, .1, .04][k], r = [.07, .105, .112][k], o = [.06, .055, .035][k] + (i % 2) * .018, dy = [.035, -.03, -.085][k];
    put(hb, strand([[x * r * .75, y0 + .015, z * r * .75 - .008], [x * (r + o * .45), y0 + .008, z * (r + o * .45) - .008], [x * (r + o), y0 + dy, z * (r + o) - .008]], t => .03 * (1 - Math.pow(t, 1.7) * .97), .012, [x * .6, .7, z * .6], 6, 7), hair);
  }
  put(hb, strand([[0, .155, .02], [.02, .2, .03], [.055, .205, .05]], t => .016 * (1 - t * .95), .008, [0, .3, 1], 6, 7), hair);

  /* ---------- 重錘：局部 +z 為錘頭方向 ---------- */
  const hammer = b => {
    put(b, cyl(.021, .021, 1.2, 12), steel, { z: .32, rx: PI / 2 }); put(b, cyl(.028, .028, .5, 12), brownD, { z: -.05, rx: PI / 2 }); for (let i = 0; i < 5; i++) put(b, new THREE.TorusGeometry(.029, .004, 5, 12), brown, { z: -.24 + i * .095, rx: .35, line: 0 });
    put(b, cyl(.031, .031, .03, 12), red, { z: .22, rx: PI / 2 }); put(b, cyl(.031, .031, .06, 8), yellow, { z: -.32, rx: PI / 2 }); put(b, new THREE.TorusGeometry(.035, .014, 6, 8), gun, { z: -.38, rx: PI / 2 });
    put(b, box(.08, .08, .15, .012), yellow, { z: .74 }); put(b, cyl(.034, .034, .06, 8), yellow, { z: .64, rx: PI / 2 }); put(b, strand([[.0, .05, .68], [.0, .12, .72], [.0, .13, .8], [.0, .12, .86]], () => .011, .011, [1, 0, 0], 8, 8), red);
    put(b, box(.23, .24, .23, .025), gun, { z: .92 }); for (const x of [-1, 1]) { put(b, box(.012, .1, .1, .004), steel, { x: x * .118, z: .92, line: 0 }); put(b, box(.014, .06, .022, .003), glow, { x: x * .12, y: .012, z: .905, rx: .5, line: 0 }); put(b, box(.014, .06, .022, .003), glow, { x: x * .12, y: -.012, z: .935, rx: .5, line: 0 }); }
    for (const y of [-1, 1]) { put(b, cyl(.07, .07, .05, 12), steel, { y: y * .14, z: .92 }); put(b, new THREE.BoxGeometry(.27, .16, .27), haz, { y: y * .235, z: .92 }); put(b, box(.25, .05, .25, .02), steel, { y: y * .335, z: .92 }); put(b, box(.276, .014, .276, .004), glow, { y: y * .152, z: .92, line: 0 }); }
  };
  const W = group(R.elbows[1], 0, -.275, .016); W.rotation.x = PI / 2 - .25; W.scale.setScalar(1.15); hammer(bag(W));
  const carry = group(torso, .25, -.13, -.28); carry.quaternion.setFromUnitVectors(new V3(0, 0, 1), new V3(-.62, .78, 0).normalize()); hammer(bag(carry));
  const tip = new THREE.Object3D(), base = new THREE.Object3D(); tip.position.set(0, 0, 1.1); base.position.set(0, 0, .6); W.add(tip, base);
  return R.done({ tip, base, skirt: pelvis, setDrawn: on => { W.visible = on; carry.visible = !on; } });
}
