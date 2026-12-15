/* 薇拉：依使用者提供的「DUAL-GUN GUNSLINGER」設定圖製作（全程式產生，不讀圖檔）。正面為 +z。要在 kit.js 之後、game.js 之前載入。 */
function makeVera(def) {
  const K = modelKit(), { PI, build, loft, strand, bag, put, box, group, tx, poly, path, tm, cyl } = K, DS = THREE.DoubleSide;
  const SKIN = '#ffdfd0', WH = '#eef0f4', LN = '#c3c8d2', BK = '#2b2c33';
  /* ---------- 貼圖 ---------- */
  const faceT = K.faceTexture({ skin: SKIN, shade: 'rgba(170,140,170,.5)', iris: ['#3b3560', '#6a62a8', '#a9a0e0', '#e4dcff'], rim: '#3c3760', pupil: '#2a2548', lash: '#3a3848', brow: '#8f92a6', browTilt: 13, under: '#8a6a78', smile: 1 });
  const BX = x => (x / .28 + .5) * 512, BY = y => (1 - (y + .06) / .46) * 512, planar = (u, v, p) => [p[0] / .28 + .5, (p[1] + .06) / .46];
  const bodyT = front => tx(512, 512, g => {
    g.fillStyle = WH; g.fillRect(0, 0, 512, 512);
    for (const s of [-1, 1]) {
      path(g, LN, 4, [[BX(s * .06), BY(.17)], [BX(s * .05), BY(.08)], [BX(s * .06), BY(-.06)]]);
      if (front) { path(g, BK, 9, [[BX(s * .068), BY(.075)], [BX(s * .058), BY(.01)]]); path(g, LN, 4, [[BX(s * .1), BY(.3)], [BX(s * .075), BY(.2)]]); }
      poly(g, BK, [[BX(s * .062), 0], [BX(s * .084), 0], [BX(s * .1), BY(.2)], [BX(s * .078), BY(.2)]]); poly(g, '#8d929e', [[BX(s * .066), BY(.3)], [BX(s * .09), BY(.3)], [BX(s * .092), BY(.285)], [BX(s * .068), BY(.285)]]);
    }
    if (front) { g.fillStyle = BK; g.fillRect(BX(-.08), BY(.285), BX(.08) - BX(-.08), 13); path(g, LN, 4, [[256, BY(.16)], [256, BY(-.06)]]); g.fillStyle = '#9ba0ac'; for (const y of [.11, .07, .03]) g.fillRect(250, BY(y), 12, 8); }
    else { path(g, LN, 5, [[BX(-.12), BY(.3)], [BX(0), BY(.265)], [BX(.12), BY(.3)]]); path(g, LN, 4, [[256, BY(.15)], [256, BY(-.06)]]); }
    g.fillStyle = BK; g.fillRect(0, BY(.168), 512, 24); g.fillStyle = '#16171c'; g.fillRect(0, BY(.168) + 20, 512, 4);
  });
  const hairT = (band, w) => tx(256, 256, g => {
    const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#d3d5df'); gr.addColorStop(.55, '#c3c5d2'); gr.addColorStop(1, '#d9dbe6'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 40; i++) { g.fillStyle = i % 2 ? 'rgba(120,122,145,.28)' : 'rgba(255,255,255,.22)'; g.fillRect((i * 37) % 256, 0, 2 + i % 3, 256); }
    g.fillStyle = '#f7f8ff'; g.beginPath(); g.moveTo(0, band); for (let i = 0; i <= 16; i++) g.lineTo(i * 16, band - w * .5 - (i % 2 ? w * .5 : 0)); for (let i = 16; i >= 0; i--) g.lineTo(i * 16, band + w * .3 + (i % 2 ? w : 0)); g.fill();
  });
  const skirtT = tx(512, 128, g => {
    g.fillStyle = WH; g.fillRect(0, 0, 512, 128); const n = 20, w = 512 / n;
    for (let i = 0; i < n; i++) { g.fillStyle = '#b4b9c6'; g.fillRect(i * w, 0, w * .26, 128); g.fillStyle = '#ffffff'; g.fillRect(i * w + w * .8, 0, w * .12, 128); }
    g.fillStyle = '#6d727e'; g.fillRect(0, 106, 512, 4);
  });
  /* ---------- 材質 ---------- */
  const skin = tm(0xe4c4b7, { emissive: 0x1c0d0a }), face = tm(0xe4dedf, { map: faceT, emissive: 0x1c0d0a }), bodyF = tm(0xd0d2d8, { map: bodyT(true) }), bodyB = tm(0xd0d2d8, { map: bodyT(false) });
  const hairTop = tm(0xe6e6ea, { map: hairT(112, 16) }), hairLong = tm(0xe6e6ea, { map: hairT(70, 8) }), skirtM = tm(0xd0d2d8, { map: skirtT, side: DS });
  const white = tm(0xc6c9d0), whiteD = tm(0xa7abb6), black = tm(0x2a2b32), dark = tm(0x1d1e24), steel = tm(0x8d93a0), gunM = tm(0x7d838f), orange = glowMat(0xffa53a), glow = glowMat(def.color);
  /* ---------- 骨架 ---------- */
  const R = K.rig(def, { scale: 1.05, hip: 1, torso: 1.16, head: .515, legX: .066, thigh: .39, armX: .128, armY: .298, upper: .22, spread: .3 }), { tail, hip, torso, head } = R;

  /* ---------- 腿：及膝襪、槍套、白靴 ---------- */
  const holsters = [];
  [-1, 1].forEach((s, n) => {
    const up = bag(R.legs[n]), lo = bag(R.knees[n]);
    put(up, loft([[.06, .07, .074], [0, .08, .084], [-.1, .076, .08], [-.2, .068, .072], [-.3, .058, .061], [-.37, .051, .055], [-.41, .049, .054], [-.43, .02, .02]]), skin); put(up, loft([[.02, .07, .08], [-.06, .085, .09], [-.11, .08, .0845]]), dark, { line: 0 });
    put(lo, loft([[.02, .02, .02], [.01, .048, .052], [-.04, .049, .053, 0, -.003], [-.075, .05, .054, 0, -.005]]), skin);
    put(lo, loft([[-.055, .05, .054, 0, -.004], [-.06, .0545, .0585, 0, -.005], [-.12, .055, .059, 0, -.008], [-.19, .048, .052, 0, -.007], [-.28, .038, .042, 0, -.003], [-.4, .034, .038]]), white);
    put(lo, loft([[-.062, .0555, .0595, 0, -.005], [-.07, .0557, .0597, 0, -.005]]), whiteD, { line: 0 }); put(lo, box(.008, .055, .016), black, { x: s * .055, y: -.11, z: .008, line: 0 });
    // 大腿槍套
    put(up, loft([[-.168, .0725, .0765], [-.17, .0765, .0805], [-.196, .0745, .0785], [-.198, .07, .074]]), black); put(up, box(.034, .032, .012), steel, { x: -s * .012, y: -.182, z: .078 }); put(up, box(.018, .14, .008), black, { x: s * .066, y: -.1, z: .035, rz: s * .12 });
    put(up, box(.036, .19, .085, .012), black, { x: s * .098, y: -.2, z: .004 }); put(up, box(.04, .03, .09), dark, { x: s * .098, y: -.16, z: .004 }); put(up, box(.03, .05, .06, .01), dark, { x: s * .096, y: -.3, z: .004 });
    const H = group(R.legs[n], s * .1, -.1, 0), hb = bag(H); put(hb, box(.028, .05, .075), gunM, { y: .02, z: .0 }); put(hb, box(.026, .035, .1), dark, { y: .045, z: -.045, rx: .35 }); holsters.push(H);
    // 靴子
    const f = y => y - .61;
    put(lo, loft([[f(0), .001, .001, 0, .03], [f(.001), .053, .098, 0, .033], [f(.032), .053, .098, 0, .033], [f(.034), .04, .08, 0, .03]], { p: 2.9 }), dark);
    put(lo, loft([[f(.028), .049, .092, 0, .032], [f(.055), .049, .09, 0, .03], [f(.085), .046, .075, 0, .017], [f(.11), .043, .058, 0, .004], [f(.15), .043, .05, 0, -.004], [f(.2), .048, .054, 0, -.005]], { p: 2.5 }), white);
    put(lo, loft([[f(.19), .05, .056, 0, -.005], [f(.192), .054, .06, 0, -.005], [f(.226), .055, .061, 0, -.005], [f(.228), .04, .045, 0, -.005]], { p: 2.5 }), white); put(lo, loft([[f(.198), .0555, .0615, 0, -.005], [f(.206), .0558, .0618, 0, -.005]], { p: 2.5 }), black, { line: 0 });
    put(lo, strand([[-.05, f(.085), -.005], [-.037, f(.1), .058], [0, f(.103), .074], [.037, f(.1), .058], [.05, f(.085), -.005]], () => .011, .005, [0, .55, .8]), black); put(lo, box(.028, .024, .01), steel, { x: s * .03, y: f(.107), z: .064, rx: -.6 });
    put(lo, strand([[-.022, f(.13), .046], [.022, f(.17), .046]], () => .003, .003, [0, 0, 1], 5, 4), whiteD, { line: 0 }); put(lo, strand([[.022, f(.13), .046], [-.022, f(.17), .046]], () => .003, .003, [0, 0, 1], 5, 4), whiteD, { line: 0 });
  });

  /* ---------- 安全褲、百褶裙、腰包、外套下擺 ---------- */
  put(bag(hip), loft([[.1, .085, .064], [.02, .13, .092], [-.05, .136, .096], [-.09, .13, .088]], { p: 2.6 }), dark, { line: 0 });
  const skirt = group(R.root, 0, 1.16, 0), sk = bag(skirt), saw = a => { const t = ((a / TAU * 20) % 1 + 1) % 1; return t < .8 ? t / .8 : (1 - t) / .2; };
  put(sk, loft([[.005, .088, .066], [-.05, .114, .09], [-.13, .154, .128], [-.2, .184, .156], [-.262, .208, .178]], { seg: 100, mod: (a, v) => 1 + (saw(a) - .5) * .12 * (1 - v) }), skirtM);
  for (const s of [-1, 1]) { put(sk, box(.05, .075, .05, .012), black, { x: s * .142, y: -.085, z: .03, ry: s * 1.2, rz: s * .1 }); put(sk, box(.054, .028, .054), dark, { x: s * .14, y: -.06, z: .03, ry: s * 1.2, rz: s * .1, line: 0 }); put(sk, box(.05, .07, .04, .012), black, { x: s * .12, y: -.085, z: -.075, ry: s * 2.2 }); }
  put(sk, loft([[-.04, .112, .09], [-.042, .119, .097], [-.066, .131, .108], [-.068, .12, .1]]), black);
  // 尖角下擺：前面兩個尖角、後面兩個尖角
  const hem = a => { const d = Math.abs(a); return d < .75 ? -.085 - .075 * (1 - Math.abs(d - .3) / .45 * (d < .3 ? .9 : 1)) : d > 2.5 ? -.095 - .05 * (1 - Math.abs(d - 2.8) / .34) : -.085; };
  put(sk, build(5, 60, (u, j) => { const a = -PI + TAU * u, k = 1 - j / 4, y = .02 + (hem(a) - .02) * k, w = .087 + .062 * Math.pow(Math.max(0, .02 - y) / .17, .9); return [Math.sin(a) * w, y, Math.cos(a) * (w - .021)]; }, (u, v) => [u, v]), tm(0xc6c9d0, { side: DS }));

  /* ---------- 軀幹：白色戰術外套、黑色背帶、領帶 ---------- */
  const to = bag(torso), br = [[-.05, .09, .068], [-.01, .083, .062], [.04, .08, .06], [.09, .084, .064], [.13, .093, .072], [.17, .102, .084, 0, .005], [.205, .107, .094, 0, .009], [.24, .107, .088, 0, .008], [.28, .108, .072, 0, .002], [.315, .104, .058], [.34, .08, .048], [.356, .044, .04]];
  put(to, loft(br, { a0: -PI / 2, a1: PI / 2, uv: planar }), bodyF); put(to, loft(br, { a0: PI / 2, a1: PI * 1.5, uv: planar }), bodyB);
  put(to, loft([[.33, .036, .035], [.43, .031, .032, 0, .002]]), skin); put(to, loft([[.36, .036, .036], [.362, .039, .039], [.385, .037, .038], [.387, .032, .033]]), dark);
  for (const s of [-1, 1]) put(to, strand([[s * .004, .345, .058], [s * .03, .362, .05], [s * .05, .375, .012], [s * .044, .38, -.03]], t => .02 - t * .003, .005, [s * .35, .25, .9]), white); // 襯衫領
  put(to, loft([[.35, .046, .044, 0, -.004], [.378, .05, .048, 0, -.006]], { a0: 1.2, a1: TAU - 1.2 }), white);
  put(to, box(.03, .03, .018), dark, { y: .332, z: .062 }); put(to, strand([[0, .325, .064], [0, .28, .082], [0, .235, .102], [0, .215, .105]], t => t > .82 ? .022 * (1 - t) / .18 + .001 : .011 + t * .014, .005, [0, 0, 1]), black); // 領帶
  put(to, box(.04, .03, .014), steel, { y: .157, z: .084, rx: .25 });
  for (const s of [-1, 1]) { put(to, box(.032, .034, .012), dark, { x: s * .052, y: .16, z: .074, ry: s * .5 }); put(to, box(.055, .012, .045), whiteD, { x: s * .105, y: .328, z: 0, rz: -s * .35 }); put(to, box(.026, .03, .012), steel, { x: s * .082, y: .292, z: .06, ry: s * .5, line: 0 }); }
  put(to, box(.016, .016, .006), glow, { x: .085, y: .255, z: .077, ry: .6, line: 0 });

  /* ---------- 手臂：長袖、臂帶、反摺袖口、露指手套、雙槍 ---------- */
  const guns = [], tips = [];
  [-1, 1].forEach((s, n) => {
    const u = bag(R.spreads[n]), E = R.elbows[n], l = bag(E);
    put(u, loft([[.046, .004, .004], [.038, .03, .032], [.015, .047, .048], [-.03, .05, .051], [-.12, .044, .046], [-.2, .041, .043], [-.235, .02, .02]]), white);
    put(u, loft([[-.1, .046, .048], [-.102, .0505, .0525], [-.124, .0495, .0515], [-.126, .044, .046]]), black); put(u, box(.022, .05, .05), white, { x: s * .05, y: -.085, z: .005 }); put(u, box(.026, .012, .054), whiteD, { x: s * .05, y: -.073, z: .005, line: 0 });
    put(u, cyl(.016, .016, .004, 3), black, { x: s * .05, y: -.02, z: .004, rz: PI / 2, line: 0 });
    put(l, loft([[.02, .02, .02], [.012, .04, .042], [-.06, .039, .041], [-.14, .036, .038], [-.16, .034, .036]]), white);
    put(l, loft([[-.135, .037, .039], [-.137, .045, .047], [-.185, .05, .052], [-.187, .036, .038]]), white); put(l, loft([[-.168, .0497, .0517], [-.176, .0503, .0523]]), black, { line: 0 }); put(l, box(.016, .05, .02), black, { x: s * .046, y: -.16, z: .014, line: 0 });
    put(l, loft([[-.18, .024, .026], [-.2, .022, .026], [-.225, .0185, .03], [-.258, .0175, .033], [-.262, .014, .028]], { seg: 12 }), black); put(l, loft([[-.255, .014, .029], [-.285, .0135, .026], [-.303, .01, .018], [-.308, .002, .004]], { seg: 12 }), skin); put(l, strand([[0, -.222, .022], [-s * .004, -.245, .038], [-s * .006, -.268, .04]], t => .009 - t * .003, .008, [1, 0, 0], 6, 6), skin);
    // 槍：局部 +z 為槍口、+y 為上
    const W = group(E, 0, -.262, .016), b = bag(W); W.rotation.x = PI / 2; W.scale.setScalar(1.25);
    put(b, box(.034, .085, .042, .008), dark, { y: -.02, z: -.012, rx: .2 }); put(b, box(.036, .042, .2, .008), gunM, { y: .04, z: .065 }); put(b, box(.034, .032, .15, .006), dark, { y: .008, z: .075 }); put(b, box(.012, .012, .05), dark, { y: -.018, z: .045, line: 0 });
    put(b, cyl(.028, .028, .03, 6), gunM, { y: .03, z: .172, rx: PI / 2 }); put(b, cyl(.015, .015, .034, 10), dark, { y: .03, z: .174, rx: PI / 2, line: 0 }); put(b, box(.008, .014, .014), dark, { y: .066, z: .155, line: 0 }); put(b, box(.02, .014, .02), dark, { y: .066, z: -.022, line: 0 });
    for (const x of [-1, 1]) { put(b, box(.003, .012, .022, .001), orange, { x: x * .0185, y: .04, z: .03, line: 0 }); for (const z of [.105, .12]) put(b, box(.003, .01, .006, .001), orange, { x: x * .0185, y: .012, z, rx: .5, line: 0 }); put(b, box(.003, .006, .07, .001), glow, { x: x * .0185, y: .025, z: .08, line: 0 }); }
    const t = new THREE.Object3D(); t.position.set(0, .03, .2); W.add(t); guns.push(W); tips.push(t);
  });

  /* ---------- 頭髮：銀白雙馬尾 ---------- */
  head.scale.setScalar(1.16); const hb = bag(head); K.headMesh(hb, face, skin);
  put(hb, loft([[.06, .111, .117, 0, -.006], [.1, .104, .11, 0, -.007], [.135, .08, .086, 0, -.008], [.156, .05, .054, 0, -.008], [.166, .002, .002, 0, -.008]], { seg: 32 }), hairTop);
  put(hb, loft([[-.095, .05, .05, 0, -.052], [-.07, .085, .08, 0, -.03], [-.03, .106, .108, 0, -.012], [.02, .111, .117, 0, -.006], [.062, .111, .117, 0, -.006]], { a0: 1.15, a1: TAU - 1.15, seg: 26 }), hairLong);
  for (let i = 0; i < 9; i++) { // 參差瀏海
    const a = (i - 4) * .25, r = .123, e = [-.02, -.035, .0, -.04, -.052, -.03, .004, -.03, -.015][i], x = Math.sin(a), z = Math.cos(a), dx = [-.01, .012, -.014, .01, .012, -.014, .012, -.014, .01][i];
    put(hb, strand([[x * .02 + .01, .16, z * .03], [x * .085, .132, z * .095], [x * r, .065, z * r * 1.01], [x * r + dx, e, z * r * 1.03]], t => t < .25 ? .012 + t * .06 : .027 * (1 - Math.pow((t - .25) / .75, 2.4) * .96), .008), hairTop);
  }
  for (const s of [-1, 1]) {
    put(hb, strand([[s * .06, .13, .05], [s * .111, .07, .045], [s * .117, -.03, .05], [s * .1, -.13, .062], [s * .088, -.175, .066]], t => .019 * (1 - Math.pow(t, 3) * .95), .009), hairTop);
    put(hb, strand([[s * .1, .08, .01], [s * .12, -.02, .02], [s * .118, -.1, .03]], t => .015 * (1 - t * t * .9), .008), hairTop);
    // 髮飾
    put(hb, box(.03, .07, .05, .008), white, { x: s * .112, y: .105, z: -.02, rz: -s * .35 }); put(hb, box(.034, .02, .02), dark, { x: s * .116, y: .1, z: -.005, rz: -s * .35, line: 0 }); put(hb, box(.012, .085, .02), white, { x: s * .122, y: .16, z: .0, rz: s * .25 }); put(hb, cyl(.034, .034, .022, 14), dark, { x: s * .13, y: .1, z: -.045, rz: PI / 2 - s * .4 });
    // 上翹髮束
    for (let i = 0; i < 6; i++) { const a = -.75 + i * .32, l = .13 + (i % 2) * .05; put(hb, strand([[s * .125, .1, -.045], [s * (.135 + Math.sin(a) * l * .5), .12 + Math.cos(a) * l * .55, -.05 - (i % 3) * .012], [s * (.135 + Math.sin(a) * l), .115 + Math.cos(a) * l * 1.05, -.055 - (i % 2) * .03]], t => .03 * Math.sin(Math.min(1, t * 2.4 + .35) * PI / 2) * (1 - Math.pow(t, 2.2) * .97), .012, [0, .1, 1]), hairTop); }
    // 長馬尾
    const tl = tail(head, s * .135, .09, -.05, .06, .8), tb = bag(tl);
    const ends = [[.1, -.5, -.02], [.17, -.43, .0], [.06, -.56, -.05], [.2, -.31, -.03], [.02, -.42, .03], [.12, -.37, -.08]];
    ends.forEach((e, i) => put(tb, strand([[0, .01, 0], [s * (.05 + e[0] * .25), -.04, .005 * (i - 2)], [s * (.06 + e[0] * .6), -.18, e[2] * .6], [s * (.04 + e[0] * .75), e[1] * .7, e[2]], [s * e[0] * 1.15, e[1], e[2] * 1.2]], t => (.022 + Math.sin(Math.min(1, t * 1.6) * PI) * .026) * (1 - Math.pow(t, 3) * .96), .016, [s * .3, 0, 1]), hairLong));
  }
  return R.done({ tip: tips[1], base: guns[1], tips, skirt, setDrawn: on => { guns.forEach(w => w.visible = on); holsters.forEach(h => h.visible = !on); } });
}
