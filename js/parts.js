/* 可更換的零件（紙娃娃）：武器與髮型。每個零件自成一組，換的時候只切換顯示，第一次選到才建立。
   髮型以頭部中心為原點，凜和薇拉共用同一套；武器各角色一套。要在 kit.js 之後、各角色檔之前載入。 */
const HAIRS = { rin: [['base', '黑長直'], ['pony', '高馬尾'], ['bob', '短髮'], ['twin', '雙馬尾']], vera: [['base', '側馬尾'], ['long', '長直髮'], ['pony', '高馬尾'], ['bob', '短髮'], ['twin', '雙馬尾']], gou: [['base', '凌亂短髮']],
  ruby: [['base', '黑長直'], ['pony', '高馬尾'], ['bun', '低髮髻'], ['lob', '及肩髮']], tang: [['base', '低髮髻'], ['lob', '及肩髮'], ['bob', '短髮'], ['pony', '高馬尾']], amber: [['base', '及肩髮'], ['long', '長直髮'], ['bun', '低髮髻'], ['pony', '高馬尾']] };
// 扇子（fan…）和弓（bow…）的做法在 gear.js，換上後打法也會跟著變
const WEAPONS = {
  rin: [['base', '緋刃太刀'], ['frost', '霜月'], ['plasma', '電漿直刀'], ['ody', '黑櫻大太刀'], ['fan', '朱櫻扇'], ['fan2', '墨影鐵扇'], ['bow', '赤漆長弓'], ['bow2', '流光機弓']],
  vera: [['base', '蒼星雙槍'], ['revolver', '銀獅左輪'], ['smg', '夜梟衝鋒槍'], ['beam', '極光光束槍'], ['bow', '赤漆長弓'], ['bow2', '流光機弓'], ['fan', '朱櫻扇'], ['fan2', '墨影鐵扇']],
  gou: [['base', '重裝工程錘'], ['rocket', '噴射錘'], ['crystal', '琥晶巨錘']],
  ruby: [['base', '朱櫻扇'], ['fan2', '墨影鐵扇'], ['fan3', '鎏金扇'], ['bow', '赤漆長弓'], ['bow2', '流光機弓']],
  tang: [['base', '赤漆長弓'], ['bow2', '流光機弓'], ['fan', '朱櫻扇'], ['fan2', '墨影鐵扇'], ['fan3', '鎏金扇']],
  amber: [['base', '鎏金扇'], ['fan', '朱櫻扇'], ['fan2', '墨影鐵扇'], ['bow', '赤漆長弓'], ['bow2', '流光機弓']]
};

/* ================= 髮型 ================= */
function hairStyle(K, R, headG, id, hairM, ribbonC) {
  const { PI, loft, strand, bag, put, group, tm } = K, H = group(headG, 0, 0, 0), hb = bag(H), ring = (r, t) => new THREE.TorusGeometry(r, t, 8, 18);
  const cap = [[.05, .112, .117, 0, -.007], [.085, .109, .115, 0, -.008], [.115, .098, .104, 0, -.009], [.14, .08, .086, 0, -.01], [.158, .055, .06, 0, -.01], [.169, .026, .03, 0, -.01], [.172, .002, .002, 0, -.01]];
  put(hb, loft(cap, { seg: 40 }), hairM); put(hb, loft([...(id === 'long' || id === 'bob' || id === 'lob' ? [[-.11, .096, .094, 0, -.02]] : [[-.098, .074, .078, 0, -.03], [-.075, .093, .096, 0, -.02]]), [-.04, .107, .11, 0, -.012], [.02, .112, .117, 0, -.008], [.055, .112, .117, 0, -.007]], { a0: 1.05, a1: TAU - 1.05, seg: 30 }), hairM);
  const swept = id === 'bob' || id === 'pony' || id === 'lob' || id === 'bun';
  // 瀏海：齊瀏海（黑長直、雙馬尾）或旁分（短髮、高馬尾）
  if (!swept) {
    for (let i = 0; i < 13; i++) {
      const u = (i - 6) / 6, a = u * 1.02, r = i % 2 ? .1175 : .1205, x = Math.sin(a), z = Math.cos(a), e = [-.05, -.03, -.004, .004, -.014, .008, -.006, .006, -.016, .002, -.008, -.026, -.052][i], dx = -u * .004 + (i % 3 - 1) * .006;
      put(hb, strand([[x * .012, .168, z * .012 - .008], [x * .07, .15, z * .078 - .006], [x * .107, .095, z * .114 - .004], [x * r, .045, z * r * 1.02 - .003], [x * r + dx, e, z * r * 1.035 - .003]], t => t < .3 ? .006 + t * .058 : t > .55 ? .0234 * (1 - Math.pow((t - .55) / .45, 1.7) * .95) : .0234, .0065, 0, 8, 20), hairM);
    }
    for (const [a0, a1, e, w] of [[-.16, -.4, .012, .013], [.1, .28, .004, .014], [.34, .62, -.004, .012], [-.42, -.74, -.006, .012]]) { const p = (a, r, y) => [Math.sin(a) * r, y, Math.cos(a) * r * 1.03 - .002]; put(hb, strand([[0, .172, 0], p(a0 * .7, .078, .152), p(a0, .115, .1), p((a0 + a1) / 2, .127, .052), p(a1, .127, e)], t => w * Math.min(1, .35 + t * 2) * (1 - Math.pow(t, 4) * .92), .006, 0, 8, 20), hairM); }
  } else {
    const part = .3, p = (a, r, y) => [Math.sin(a) * r, y, Math.cos(a) * r * 1.03 - .003]; // 分線在角色左前方，兩側往外掃
    for (let i = 0; i < 12; i++) { const a0 = part + (i - 8.5) * .075, a1 = [-1.12, -.96, -.8, -.64, -.48, -.33, -.19, -.05, .1, .62, .84, 1.06][i], e = [-.06, -.046, -.024, -.012, -.02, -.002, -.012, .004, .012, -.01, -.03, -.056][i], r = i % 2 ? .1185 : .1225;
      put(hb, strand([p(a0 * .6, .02, .17), p(a0 + (a1 - a0) * .1, .08, .152), p(a0 + (a1 - a0) * .42, .114, .1), p(a0 + (a1 - a0) * .8, r + .003, .045), p(a1, r, e)], t => t < .3 ? .007 + t * .06 : t > .5 ? .025 * (1 - Math.pow((t - .5) / .5, 1.8) * .95) : .025, .0068, 0, 8, 20), hairM); }
  }
  // 臉側短髮：每種髮型都有，遮住臉和頭髮的交界
  for (const s of [-1, 1]) {
    put(hb, strand([[s * .05, .15, .04], [s * .103, .085, .052], [s * .113, .01, .054], [s * .107, -.055, .06], [s * .092, -.1, .066]], t => .019 * (1 - Math.pow(t, 3.2) * .93), .009, 0, 8, 18), hairM);
    put(hb, strand([[s * .06, .14, .02], [s * .112, .07, .03], [s * .12, -.02, .03], [s * .122, -.085, .034]], t => .016 * (1 - Math.pow(t, 3) * .93), .008, 0, 8, 14), hairM);
  }
  if (id === 'long') {
    for (const s of [-1, 1]) {
      const lk = R.tail(H, s * .1, -.02, .02, 0, .2), lb = bag(lk);
      put(lb, strand([[s * .008, .07, .0], [s * .012, -.06, .012], [s * .006, -.17, .062], [-s * .008, -.3, .088], [-s * .014, -.4, .082]], t => .021 * (1 - Math.pow(t, 3.4) * .94), .009, [s * .5, 0, .87], 8, 22), hairM);
      put(lb, strand([[s * .016, .05, -.012], [s * .024, -.08, .0], [s * .024, -.19, .045], [s * .012, -.33, .07]], t => .014 * (1 - Math.pow(t, 3) * .94), .007, [s * .6, 0, .8], 8, 18), hairM);
    }
    // 背後長直髮：內外兩層，髮尾收尖
    const hp = R.tail(H, 0, 0, -.05, .05, .7), hbk = bag(hp);
    put(hbk, strand([[0, .06, -.07], [0, -.12, -.082], [0, -.3, -.088], [0, -.46, -.074]], t => .098 - Math.pow(t, 5) * .035, .02, [0, 0, -1], 14, 16), hairM);
    for (let i = 0; i < 15; i++) {
      const a = PI + (i - 7) * .235, x = Math.sin(a), z = Math.cos(a), k = i % 2, e = -.5 - (i * 5 % 4) * .022 + Math.abs(i - 7) * .012, o = k ? .006 : 0;
      put(hbk, strand([[x * .05, .148, z * .055 + .042], [x * (.106 + o), .08, z * (.112 + o) + .042], [x * (.116 + o), -.06, z * (.12 + o) + .04], [x * (.132 + o), -.2, z * (.118 + o) + .02], [x * (.142 + o), -.36, z * (.112 + o) + .006], [x * (.128 + o), e, z * (.098 + o) + .012]], t => (.021 + t * .014) * (1 - Math.pow(t, 5) * .96), .011, 0, 8, 26), hairM);
    }
  }
  if (id === 'bob') { // 及下巴短髮：外圈一整排往內彎，內層補滿
    for (let k = 0; k < 2; k++) for (let i = 0; i < 17; i++) {
      const a = 1.0 + (i + k * .5) * (TAU - 2.0) / 16.5, x = Math.sin(a), z = Math.cos(a), o = k ? -.004 : .005, back = -z * .5 + .5, e = -.15 + back * .02 - (i * 5 % 3) * .008 + k * .02;
      put(hb, strand([[x * .03, .166, z * .03 - .008], [x * .085, .14, z * .09 - .009], [x * (.115 + o), .07, z * (.12 + o) - .009], [x * (.128 + o), -.03, z * (.13 + o) - .01], [x * (.126 + o), -.095, z * (.127 + o) - .01], [x * (.114 + o), e, z * (.115 + o) - .008]], t => (.01 + Math.min(1, t * 2.2) * .02) * (1 - Math.pow(t, 5) * .95), .008, 0, 8, 22), hairM);
    }
  }
  if (id === 'lob') { // 及肩髮：順著臉側垂下，髮尾微微內彎
    for (let k = 0; k < 2; k++) for (let i = 0; i < 17; i++) {
      const a = .98 + (i + k * .5) * (TAU - 1.96) / 16.5, x = Math.sin(a), z = Math.cos(a), o = k ? -.004 : .006, e = -.265 - (i * 5 % 3) * .01 + k * .025 + Math.max(0, z) * .03;
      put(hb, strand([[x * .03, .166, z * .03 - .008], [x * .085, .14, z * .09 - .009], [x * (.115 + o), .07, z * (.12 + o) - .009], [x * (.128 + o), -.05, z * (.128 + o) - .012], [x * (.137 + o), -.16, z * (.126 + o) - .014], [x * (.133 + o), -.225, z * (.122 + o) - .012], [x * (.112 + o), e, z * (.104 + o) - .01]], t => (.01 + Math.min(1, t * 2.2) * .021) * (1 - Math.pow(t, 6) * .95), .009, 0, 8, 26), hairM);
    }
  }
  const ribbon = tm(ribbonC);
  // 把頭髮往綁點梳：從髮際線沿頭皮到綁點
  const comb = (tx_, ty, tz, a0, a1, n) => { for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * i / (n - 1), x = Math.sin(a), z = Math.cos(a), y0 = z > .2 ? .06 : -.1 + Math.abs(x) * .05, q = [x * (z > .2 ? .117 : .09), y0, z * (z > .2 ? .122 : .1) - .014], m = [(q[0] + tx_) / 2, (y0 + ty) / 2, (q[2] + tz) / 2], l = Math.hypot(m[0] / .121, (m[1] - .03) / .145, (m[2] + .009) / .126) || 1; put(hb, strand([q, [m[0] / l, (m[1] - .03) / l + .03, (m[2] + .009) / l - .009], [tx_, ty, tz]], t => Math.min(.026, .003 + t * .13) - t * .014, .006, 0, 8, 16), hairM); } };
  if (id === 'bun') { // 低髮髻：往後頸收，留兩撮鬢髮
    const T = [0, -.05, -.128]; comb(...T, 1.25, TAU - 1.25, 15); const b = bag(group(H, 0, -.055, -.145)); put(b, K.sph(.043, 18, 14), hairM, { sz: .8 });
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, q = []; for (let k = 0; k <= 6; k++) { const u = k / 6, r = .046 * Math.sin(u * PI * .5 + .25), t = a + u * 2.2; q.push([Math.sin(t) * r, Math.cos(t) * r, -.036 + u * .034]); } put(b, strand(q, t => .005 + Math.sin(t * PI) * .013, .011, [0, 0, -1], 8, 18), hairM); }
    put(b, ring(.046, .006), ribbon, { z: .012 });
    for (const s of [-1, 1]) put(hb, strand([[s * .052, .15, .062], [s * .1, .08, .074], [s * .112, -.02, .07], [s * .106, -.12, .072], [s * .092, -.19, .078]], t => .012 * (1 - Math.pow(t, 3) * .92), .007, 0, 8, 20), hairM);
  }
  if (id === 'pony') {
    const T = [0, .118, -.118]; comb(...T, 1.25, TAU - 1.25, 13);
    const b = bag(group(H, ...T)); put(b, ring(.024, .011), ribbon, { rx: -.6 }); for (const s of [-1, 1]) { put(b, strand([[0, .012, -.004], [s * .035, .04, -.006], [s * .07, .034, -.004], [s * .066, .004, -.004], [s * .02, .004, -.004]], t => .006 + Math.sin(t * PI) * .008, .003, [0, .3, 1], 8, 16), ribbon); }
    const tl = R.tail(H, T[0], T[1], T[2], .06, .75), tb = bag(tl);
    for (const s of [-1, 1]) put(tb, strand([[s * .008, 0, -.012], [s * .03, -.09, -.05], [s * .045, -.22, -.06]], () => .008, .0025, [s * .4, 0, -1], 6, 12), ribbon);
    put(tb, strand([[0, 0, 0], [0, .025, -.05], [0, -.08, -.096], [0, -.28, -.1], [0, -.46, -.07]], t => .02 + Math.sin(Math.min(1, t * 1.15) * PI) * .036, .024, [0, .4, -1], 10, 20), hairM);
    for (let i = 0; i < 11; i++) { const a = i / 11 * TAU, x = Math.sin(a), z = Math.cos(a), e = -.56 - (i * 7 % 5) * .02; put(tb, strand([[x * .012, .002, z * .01 - .008], [x * .034, .03 + z * -.008, z * .02 - .05], [x * .056, -.08, z * .03 - .1], [x * .06, -.28, z * .034 - .104], [x * .044, -.44, z * .026 - .08], [x * .016, e, z * .01 - .052]], t => (.012 + Math.sin(Math.min(1, t * 1.3) * PI * .8) * .015) * (1 - Math.pow(t, 6) * .95), .01, 0, 8, 26), hairM); }
  }
  if (id === 'twin') {
    comb(.108, .07, -.05, 1.3, PI + .05, 8); comb(-.108, .07, -.05, TAU - 1.3, PI - .05, 8);
    for (const s of [-1, 1]) {
      const T = [s * .112, .075, -.05], b = bag(group(H, ...T)); put(b, ring(.02, .01), ribbon, { rz: s * .5, ry: PI / 2 });
      for (const k of [-1, 1]) put(b, strand([[s * .006, .006, 0], [s * .012, .034, k * .03], [s * .014, .036, k * .062], [s * .014, .006, k * .058], [s * .008, 0, k * .014]], t => .006 + Math.sin(t * PI) * .008, .003, [s, .3, 0], 8, 16), ribbon);
      const tl = R.tail(H, ...T, .03, .7), tb = bag(tl);
      put(tb, strand([[0, 0, 0], [s * .05, .01, -.01], [s * .088, -.12, -.02], [s * .1, -.3, -.01], [s * .08, -.46, .005]], t => .016 + Math.sin(Math.min(1, t * 1.15) * PI) * .026, .02, [s, .3, 0], 10, 20), hairM);
      for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, x = Math.sin(a), z = Math.cos(a), e = -.56 - (i * 7 % 5) * .018; put(tb, strand([[x * .008, z * .008, z * .01], [s * .046 + x * .014, .014 + x * s * .012, z * .024 - .01], [s * .09 + x * .03, -.12, z * .038 - .02], [s * .104 + x * .032, -.3, z * .04 - .012], [s * .088 + x * .024, -.45, z * .03 + .002], [s * .066 + x * .008, e, z * .01 + .012]], t => (.01 + Math.sin(Math.min(1, t * 1.3) * PI * .8) * .013) * (1 - Math.pow(t, 6) * .95), .0085, [x + s * .3, 0, z], 8, 24), hairM); }
    }
  }
  put(hb, strand([[-.01, .166, -.01], [.02, .19, .005], [.055, .178, .03]], t => .005 * (1 - t * .9), .003, [0, .3, 1], 6, 8), hairM); // 頭頂一撮翹髮
  return { groups: [H] };
}

/* ================= 凜的刀：局部 +z 為刀尖。G = { wpn 手上, tilt 刀鞘, sheathed 鞘內刀柄, tip, base } ================= */
function rinWeapon(K, G, id, def) {
  const { PI, strand, bag, put, box, group, tx, poly, tm, cyl } = K, w = group(G.wpn, 0, 0, 0), s = group(G.tilt, 0, 0, 0), h = group(G.sheathed, 0, 0, 0);
  const S = {
    base: { wrap: ['#24252b', '#777c88'], fit: 0x9aa1ae, gem: 0x25a596, saya: 0x26252b, blade: 0xdfe6f0, glow: def.color, L: .84, sori: .062, W: 1 },
    frost: { wrap: ['#e6ebf4', '#5f86b8'], fit: 0xd2a94e, gem: 0x4f8fd0, saya: 0xdfe3ec, blade: 0xe6f2ff, glow: 0x7fd0ff, L: .86, sori: .1, W: .92 },
    plasma: { wrap: ['#17191f', '#2f8f9c'], fit: 0x4a4f5c, gem: 0x1fb8c4, saya: 0x3a3f4b, blade: 0x4a505e, glow: 0x35f0ff, L: .8, sori: 0, W: 1.15 },
    ody: { wrap: ['#3a0d16', '#c8a052'], fit: 0xb08a3e, gem: 0xa01830, saya: 0x3a0f18, blade: 0x34323c, glow: 0xff3050, L: 1.0, sori: .085, W: 1.4 }
  }[id], fit = tm(S.fit, { kind: 'metal' }), gem = tm(S.gem, { kind: 'gloss' }), saya = tm(S.saya, { kind: 'gloss' }), blade = tm(S.blade, { kind: 'metal' }), glow = glowMat(S.glow);
  const wrap = tm(0xffffff, { map: tx(32, 128, g => { g.fillStyle = S.wrap[0]; g.fillRect(0, 0, 32, 128); for (let i = 0; i < 8; i++) for (const x of [8, 24]) poly(g, S.wrap[1], [[x, i * 16 + 2], [x + 5, i * 16 + 8], [x, i * 16 + 14], [x - 5, i * 16 + 8]]); }) });
  const hilt = (b, z0) => { // 護手形狀每把不同：圓鍔、花形、方形、大型八角
    put(b, new THREE.CylinderGeometry(.0135, .0145, .25, 12), wrap, { z: z0 - .135, rx: PI / 2 }); put(b, new THREE.CylinderGeometry(.018, .018, .022, 10), fit, { z: z0 - .265, rx: PI / 2 });
    if (id === 'base') { put(b, cyl(.043, .043, .011, 20), fit, { z: z0, rx: PI / 2 }); put(b, cyl(.031, .031, .014, 20), gem, { z: z0, rx: PI / 2, line: 0 }); }
    if (id === 'frost') { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; put(b, cyl(.018, .018, .01, 14), fit, { x: Math.sin(a) * .03, y: Math.cos(a) * .03, z: z0, rx: PI / 2 }); } put(b, cyl(.024, .024, .014, 18), gem, { z: z0, rx: PI / 2, line: 0 }); }
    if (id === 'plasma') { put(b, box(.036, .1, .018, .004), fit, { z: z0 }); put(b, box(.038, .05, .008, .002), glow, { z: z0 + .002, line: 0 }); }
    if (id === 'ody') { put(b, cyl(.056, .056, .014, 8), fit, { z: z0, rx: PI / 2 }); put(b, cyl(.038, .038, .018, 8), gem, { z: z0, rx: PI / 2, line: 0 }); put(b, cyl(.021, .021, .02, 10), fit, { z: z0 - .13, rx: PI / 2 }); }
    put(b, box(.026, .036, .03), id === 'base' ? gem : fit, { z: z0 + .018, line: 0 });
    if (id === 'frost' || id === 'ody') { const cord = tm(id === 'frost' ? 0x4f8fd0 : 0xb82636); put(b, strand([[0, -.01, z0 - .27], [.012, -.05, z0 - .285], [.004, -.1, z0 - .28]], () => .0035, .0035, [1, 0, 0], 6, 10), cord); put(b, new THREE.CylinderGeometry(.006, .013, .06, 10), cord, { x: .004, y: -.128, z: z0 - .28 }); }
  };
  // 刀鞘（掛在腰後）
  const sb = bag(s), k = S.W, sl = id === 'ody' ? .8 : .7;
  put(sb, id === 'plasma' ? box(.036, .056, sl, .004) : box(.03 * Math.min(k, 1.2), .048 * Math.min(k, 1.25), sl, .01), saya, { z: .13 + (sl - .7) / 2 }); put(sb, box(.034 * Math.min(k, 1.2), .052 * Math.min(k, 1.25), .1), fit, { z: .46 + (sl - .7) }); put(sb, box(.036 * Math.min(k, 1.2), .056 * Math.min(k, 1.25), .05), fit, { z: -.1 }); put(sb, box(.038 * Math.min(k, 1.2), .06 * Math.min(k, 1.25), .03), fit, { z: -.02 }); put(sb, box(.034, .014, .07), id === 'plasma' ? glow : gem, { z: -.17, line: 0 });
  if (id === 'plasma') for (let i = 0; i < 4; i++) put(sb, box(.04, .006, .05, .002), glow, { z: .06 + i * .09, line: 0 });
  if (id === 'ody') for (let i = 0; i < 3; i++) put(sb, box(.04, .064, .012, .003), fit, { z: .1 + i * .12 });
  hilt(bag(h), -.235);
  const wb = bag(w), bl = []; hilt(wb, .09); for (let i = 0; i <= 10; i++) { const t = i / 10; bl.push([0, S.sori * t * t, .1 + t * S.L]); }
  const off = d => bl.map(p => [p[0], p[1] + d, p[2]]), X = [1, 0, 0];
  if (id === 'plasma') { // 直刀：深色刀身、斜切刀尖、整條發光刃
    put(wb, strand(off(.012), t => t > .93 ? .024 * (1 - (t - .93) / .07 * .9) : .024, .006, X, 6, 24), blade); put(wb, strand(off(-.014), t => t > .95 ? .001 : .0062, .0045, X, 6, 24), glow, { line: 0 }); put(wb, strand([[0, .014, .16], [0, .014, .62]], () => .0028, .0072, X, 6, 6), glow, { line: 0 });
    for (let i = 0; i < 3; i++) put(wb, box(.016, .012, .03, .003), fit, { y: .036, z: .16 + i * .05 });
  } else {
    put(wb, strand(off(.012 * k), t => (t > .9 ? .021 * (1 - t) / .1 + .001 : .021 - t * .003) * k, .0042 * k, X, 6, 14), blade);
    put(wb, strand(off(.0225 * k), t => t > .9 ? .0008 : .0042 * k, .0046 * k, X, 6, 14), fit, { line: 0 });
    put(wb, strand(off(-.0065 * k), t => t > .92 ? .0008 : .0048 * k, .0036 * k, X, 5, 14), glow, { line: 0 });
    if (id === 'frost') put(wb, strand(off(.006).slice(1, 9), t => .0018 * Math.sin(t * PI) + .0004, .0052, X, 5, 14), glow, { line: 0 });
    if (id === 'ody') for (let i = 0; i < 4; i++) put(wb, box(.0135, .008, .035, .002), glow, { y: .014 + S.sori * Math.pow(.12 + i * .09, 2), z: .22 + i * .09, line: 0 });
  }
  return { groups: [w, s, h], on() { G.tip.position.set(0, S.sori, .1 + S.L - .01); } };
}

/* ================= 薇拉的槍：局部 +z 為槍口、+y 為上。握把位置固定，手勢才對得上 ================= */
function veraGun(K, W, tip, id, def) {
  const { PI, bag, put, box, group, tm, cyl } = K, w = group(W, 0, 0, 0), b = bag(w), dark = tm(0x1d1e24, { kind: 'gloss' }), gunM = tm(0x7d838f, { kind: 'metal' }), glow = glowMat(def.color), R9 = { rx: PI / 2 }; let tz = .2, ty = .03;
  const grip = m => put(b, box(.034, .085, .042, .008), m, { y: -.02, z: -.012, rx: .2 }), guard = m => { put(b, box(.01, .006, .056, .002), m, { y: -.03, z: .046 }); put(b, box(.01, .03, .006, .002), m, { y: -.016, z: .074 }); };
  if (id === 'base') {
    const orange = glowMat(0xffa53a); grip(dark); put(b, box(.036, .042, .2, .008), gunM, { y: .04, z: .065 }); put(b, box(.034, .032, .15, .006), dark, { y: .008, z: .075 }); put(b, box(.012, .012, .05), dark, { y: -.018, z: .045, line: 0 });
    put(b, cyl(.028, .028, .03, 6), gunM, { y: .03, z: .172, rx: PI / 2 }); put(b, cyl(.015, .015, .034, 10), dark, { y: .03, z: .174, rx: PI / 2, line: 0 }); put(b, box(.008, .014, .014), dark, { y: .066, z: .155, line: 0 }); put(b, box(.02, .014, .02), dark, { y: .066, z: -.022, line: 0 });
    for (const x of [-1, 1]) { put(b, box(.003, .012, .022, .001), orange, { x: x * .0185, y: .04, z: .03, line: 0 }); for (const z of [.105, .12]) put(b, box(.003, .01, .006, .001), orange, { x: x * .0185, y: .012, z, rx: .5, line: 0 }); put(b, box(.003, .006, .07, .001), glow, { x: x * .0185, y: .025, z: .08, line: 0 }); }
  }
  if (id === 'revolver') { // 長管左輪：木握把、可見彈巢、金飾
    const silver = tm(0xc4cad6, { kind: 'metal' }), wood = tm(0x6a3522, { kind: 'gloss' }), gold = tm(0xd2a94e, { kind: 'metal' }); grip(wood); put(b, box(.036, .012, .046, .004), gold, { y: -.062, z: -.02, rx: .2 }); guard(gold);
    put(b, box(.026, .05, .09, .008), silver, { y: .03, z: .035 }); put(b, cyl(.029, .029, .062, 12), silver, { y: .034, z: .045, rx: PI / 2 }); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; put(b, cyl(.0065, .0065, .05, 8), dark, { x: Math.sin(a) * .025, y: .034 + Math.cos(a) * .025, z: .045, rx: PI / 2, line: 0 }); }
    put(b, cyl(.013, .013, .2, 14), silver, { y: .046, z: .18, rx: PI / 2 }); put(b, box(.014, .014, .19, .003), silver, { y: .064, z: .175 }); put(b, cyl(.009, .009, .13, 10), gold, { y: .024, z: .145, rx: PI / 2 }); put(b, cyl(.017, .017, .02, 14), gold, { y: .046, z: .272, rx: PI / 2 }); put(b, cyl(.009, .009, .024, 10), dark, { y: .046, z: .273, rx: PI / 2, line: 0 });
    put(b, box(.005, .014, .012, .002), glow, { y: .076, z: .262, line: 0 }); put(b, box(.01, .03, .012, .003), gold, { y: .066, z: -.018, rx: -.5 }); for (const x of [-1, 1]) put(b, box(.003, .005, .1, .001), glow, { x: x * .0075, y: .064, z: .18, line: 0 }); tz = .29; ty = .046;
  }
  if (id === 'smg') { // 方正短衝鋒槍：前置長彈匣、散熱孔、準星
    const mat = tm(0x34384a, { kind: 'gloss' }), violet = glowMat(0xb478ff); grip(dark); guard(dark); put(b, box(.042, .056, .22, .008), mat, { y: .036, z: .06 }); put(b, box(.03, .012, .2, .003), gunM, { y: .069, z: .06 }); put(b, box(.026, .12, .036, .005), dark, { y: -.045, z: .1, rx: -.12 }); put(b, box(.028, .012, .038, .003), violet, { y: -.09, z: .105, rx: -.12, line: 0 });
    put(b, cyl(.02, .02, .07, 12), gunM, { y: .036, z: .2, rx: PI / 2 }); put(b, cyl(.024, .024, .02, 12), dark, { y: .036, z: .235, rx: PI / 2 }); put(b, cyl(.012, .012, .025, 10), dark, { y: .036, z: .236, rx: PI / 2, line: 0 });
    for (const x of [-1, 1]) { for (let i = 0; i < 4; i++) put(b, box(.003, .022, .008, .001), i % 2 ? dark : violet, { x: x * .0215, y: .04, z: .09 + i * .02, rx: .35, line: 0 }); put(b, box(.003, .008, .05, .001), violet, { x: x * .0215, y: .05, z: .0, line: 0 }); }
    put(b, box(.024, .03, .05, .006), dark, { y: .09, z: .03 }); put(b, box(.014, .016, .004, .002), violet, { y: .092, z: .056, line: 0 }); tz = .25; ty = .036;
  }
  if (id === 'beam') { // 白色流線光束槍：上下雙軌，中間光芯
    const white = tm(0xdfe3ec, { kind: 'gloss' }), core = glowMat(0x7ff0ff), blue = tm(0x3a62a8, { kind: 'gloss' }); grip(white); guard(white); put(b, box(.042, .062, .09, .016), white, { y: .032, z: .01 }); put(b, box(.044, .022, .06, .006), blue, { y: .03, z: .0 });
    put(b, box(.028, .016, .22, .006), white, { y: .064, z: .13, rx: .03 }); put(b, box(.026, .015, .19, .006), white, { y: .006, z: .12, rx: -.05 }); put(b, cyl(.0095, .0095, .17, 12), core, { y: .036, z: .13, rx: PI / 2, line: 0 });
    for (let i = 0; i < 3; i++) put(b, new THREE.TorusGeometry(.0175, .0035, 6, 16), blue, { y: .036, z: .085 + i * .045 }); put(b, box(.012, .026, .07, .004), blue, { y: .082, z: .03, rx: -.25 }); for (const x of [-1, 1]) put(b, box(.003, .02, .02, .001), core, { x: x * .022, y: .034, z: .032, line: 0 }); tz = .245; ty = .036;
  }
  return { g: w, on() { tip.position.set(0, ty, tz); } };
}

/* ================= 鋼的錘：局部 +z 為錘頭方向，錘面在 ±y。握柄共用，錘頭各自不同 ================= */
function gouHammer(K, parent, id, def) {
  const { PI, strand, bag, put, box, group, tx, poly, tm, cyl } = K, w = group(parent, 0, 0, 0), b = bag(w), Z = .92;
  const yellow = tm(0xd89c22, { kind: 'gloss' }), brownD = tm(0x40332b), brown = tm(0x58473c), steel = tm(0x8b9099, { kind: 'metal' }), gun = tm(0x5b5f68, { kind: 'metal' }), red = tm(0xc32e36), glow = glowMat(def.color), trim = id === 'base' ? yellow : id === 'rocket' ? red : tm(0x8a5a2a, { kind: 'metal' });
  put(b, cyl(.021, .021, 1.2, 12), steel, { z: .32, rx: PI / 2 }); put(b, cyl(.028, .028, .5, 12), brownD, { z: -.05, rx: PI / 2 }); for (let i = 0; i < 5; i++) put(b, new THREE.TorusGeometry(.029, .004, 5, 12), brown, { z: -.24 + i * .095, rx: .35, line: 0 });
  put(b, cyl(.031, .031, .03, 12), red, { z: .22, rx: PI / 2 }); put(b, cyl(.031, .031, .06, 8), trim, { z: -.32, rx: PI / 2 }); put(b, new THREE.TorusGeometry(.035, .014, 6, 8), gun, { z: -.38, rx: PI / 2 });
  put(b, box(.08, .08, .15, .012), trim, { z: .74 }); put(b, cyl(.034, .034, .06, 8), trim, { z: .64, rx: PI / 2 });
  if (id === 'base') {
    const haz = tm(0xe8e4de, { map: tx(128, 64, g => { g.fillStyle = '#eaa925'; g.fillRect(0, 0, 128, 64); for (let i = 0; i < 4; i++) poly(g, '#cf3a2a', [[14 + i * 26, 48], [26 + i * 26, 48], [38 + i * 26, 16], [26 + i * 26, 16]]); g.strokeStyle = '#8a5f12'; g.lineWidth = 4; g.strokeRect(2, 2, 124, 60); }), kind: 'gloss' });
    put(b, strand([[.0, .05, .68], [.0, .12, .72], [.0, .13, .8], [.0, .12, .86]], () => .011, .011, [1, 0, 0], 8, 8), red);
    put(b, box(.23, .24, .23, .025), gun, { z: Z }); for (const x of [-1, 1]) { put(b, box(.012, .1, .1, .004), steel, { x: x * .118, z: Z, line: 0 }); put(b, box(.014, .06, .022, .003), glow, { x: x * .12, y: .012, z: .905, rx: .5, line: 0 }); put(b, box(.014, .06, .022, .003), glow, { x: x * .12, y: -.012, z: .935, rx: .5, line: 0 }); }
    for (const y of [-1, 1]) { put(b, cyl(.07, .07, .05, 12), steel, { y: y * .14, z: Z }); put(b, new THREE.BoxGeometry(.27, .16, .27), haz, { y: y * .235, z: Z }); put(b, box(.25, .05, .25, .02), steel, { y: y * .335, z: Z }); put(b, box(.276, .014, .276, .004), glow, { y: y * .152, z: Z, line: 0 }); }
  }
  if (id === 'rocket') { // 一面是撞擊錘頭，另一面是推進噴嘴
    const white = tm(0xd6d8de, { kind: 'gloss' }), fire = glowMat(0xff7a2a), hot = glowMat(0xffe08a); put(b, cyl(.13, .13, .32, 20), white, { y: .02, z: Z }); for (const y of [-.1, .12]) put(b, cyl(.138, .138, .03, 20), red, { y, z: Z });
    put(b, cyl(.15, .135, .1, 20), gun, { y: -.2, z: Z }); put(b, cyl(.158, .158, .07, 20), steel, { y: -.28, z: Z }); put(b, cyl(.11, .11, .012, 20), glow, { y: -.319, z: Z, line: 0 });
    put(b, cyl(.1, .1, .05, 16), gun, { y: .2, z: Z }); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + PI / 4, x = Math.sin(a) * .066, z = Z + Math.cos(a) * .066; put(b, cyl(.058, .034, .1, 14), gun, { x, y: .265, z }); put(b, cyl(.048, .048, .008, 14), fire, { x, y: .313, z, line: 0 }); put(b, cyl(.024, .024, .008, 12), hot, { x, y: .318, z, line: 0 }); }
    for (const x of [-1, 1]) { put(b, box(.02, .2, .09, .006), red, { x: x * .15, y: .1, z: Z }); put(b, box(.012, .05, .05, .004), glow, { x: x * .135, y: -.02, z: Z, line: 0 }); } put(b, box(.05, .16, .03, .008), gun, { z: Z + .13 });
  }
  if (id === 'crystal') { // 粗獷石錘，兩面長出琥珀色晶簇
    const rock = tm(0x4e4a52), amber = tm(0xe8962a, { kind: 'gloss' }), lit = glowMat(0xffc050), cone = (x, y, z, r, h, rx, rz, m, line) => put(b, new THREE.CylinderGeometry(r * .12, r, h, 6), m, { x, y, z, rx, rz, line });
    put(b, new THREE.DodecahedronGeometry(.17, 0), rock, { z: Z, sy: 1.25 }); for (const y of [-1, 1]) put(b, box(.25, .035, .25, .01), trim, { y: y * .13, z: Z }); put(b, box(.262, .02, .05, .004), lit, { z: Z, line: 0 });
    for (const y of [-1, 1]) { put(b, cyl(.12, .135, .07, 7), rock, { y: y * .175, z: Z, rx: y < 0 ? PI : 0 }); const f = y < 0 ? PI : 0; for (const [x, z, r, h, a, c] of [[0, 0, .066, .25, 0, 0], [.075, .02, .046, .18, 0, -.38], [-.075, -.01, .048, .19, 0, .36], [.01, .08, .042, .16, .4, 0], [-.01, -.08, .044, .17, -.4, 0]]) cone(x, y * (.2 + h * .42), Z + z, r, h, f + a * y, c, amber); for (const [x, z] of [[.045, .05], [-.05, .045], [-.04, -.05]]) cone(x, y * .25, Z + z, .02, .12, f, 0, lit, 0); }
  }
  return w;
}
