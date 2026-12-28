/* 機甲熊 BOSS：依使用者提供的「MECHA BEAR BOSS」設定圖製作（全程式產生，不讀圖檔）。正面為 +z。要在 kit.js 之後、game.js 之前載入。 */
const BEAR_AMBER = 0xff9a1e, BEAR_RAGE = 0xff4a14;
let beeParts = null;
function makeBee(scale = 1) { // 機械蜜蜂：肩砲發射的追蹤彈，也會在身邊飛
  if (!beeParts) {
    const t = canvasTex(64, 32, g => { g.fillStyle = '#f2b422'; g.fillRect(0, 0, 64, 32); g.fillStyle = '#2a1a10'; for (const y of [6, 15, 24]) g.fillRect(0, y, 64, 5); });
    beeParts = { body: new THREE.SphereGeometry(.2, 12, 10), head: new THREE.SphereGeometry(.13, 10, 8), sting: new THREE.ConeGeometry(.05, .16, 6), wing: new THREE.CircleGeometry(.19, 10), eye: new THREE.SphereGeometry(.035, 6, 5),
      mB: toon(0xffffff, { map: t }), mH: toon(0xc07a12), mD: toon(0x2a1a10), mW: new THREE.MeshBasicMaterial({ color: 0xffe9b0, transparent: true, opacity: .6, side: THREE.DoubleSide, depthWrite: false }), mE: glowMat(0xffd27a) };
  }
  const q = beeParts, g = new THREE.Group(), add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  const b = add(q.body, q.mB, 0, 0, 0); b.rotation.x = Math.PI / 2; b.scale.set(.85, 1.25, .85); const o = new THREE.Mesh(q.body, OUTLINE); o.scale.setScalar(1.12); b.add(o);
  add(q.head, q.mH, 0, .02, .27); for (const s of [-1, 1]) add(q.eye, q.mE, s * .06, .06, .37); add(q.sting, q.mD, 0, 0, -.32).rotation.x = -Math.PI / 2;
  const wings = [-1, 1].map(s => { const w = new THREE.Group(); w.position.set(s * .05, .15, 0); const m = new THREE.Mesh(q.wing, q.mW); m.position.x = s * .19; m.rotation.x = -Math.PI / 2; m.scale.set(1, .6, 1); w.add(m); g.add(w); return w; });
  g.userData.flap = t => { wings[0].rotation.z = -Math.sin(t * 60) * .7 - .3; wings[1].rotation.z = Math.sin(t * 60) * .7 + .3; };
  g.scale.setScalar(scale); return g;
}
function makeBoss() {
  const K = modelKit(.028), { PI, loft, strand, bag, put, box, group, tx, poly, path, tm, cyl, sph } = K;
  const hexes = (g, r, c, w) => { g.strokeStyle = c; g.lineWidth = w; for (let j = -1; j < 8; j++) for (let i = -1; i < 12; i++) { const x = i * r * 1.732 + (j % 2 ? r * .866 : 0), y = j * r * 1.5; g.beginPath(); for (let k = 0; k <= 6; k++) { const a = k * PI / 3 + PI / 6; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.stroke(); } };
  const rivets = (g, c, pts) => { g.fillStyle = c; for (const [x, y] of pts) { g.beginPath(); g.arc(x, y, 3, 0, TAU); g.fill(); } };
  const plateT = tx(256, 256, g => {
    g.fillStyle = '#8b5335'; g.fillRect(0, 0, 256, 256); g.fillStyle = 'rgba(255,200,150,.1)'; for (let i = 0; i < 26; i++) g.fillRect((i * 71) % 256, (i * 113) % 256, 26 + i % 4 * 9, 3);
    for (const x of [0, 64, 128, 192]) path(g, '#4a2818', 4, [[x, 0], [x + 10, 80], [x - 6, 170], [x, 256]]); for (const y of [62, 140, 206]) path(g, '#4a2818', 4, [[0, y], [60, y + 8], [130, y - 4], [256, y]]);
    for (const y of [67, 145, 211]) path(g, 'rgba(255,190,140,.35)', 2, [[0, y], [60, y + 8], [130, y - 4], [256, y]]); rivets(g, '#3c2014', [[20, 30], [90, 100], [150, 34], [220, 110], [36, 170], [170, 180], [104, 232], [236, 232]]);
  });
  const bodyT = tx(1024, 512, g => { // u=.5 為正前方
    g.fillStyle = '#8b5335'; g.fillRect(0, 0, 1024, 512); for (const x of [60, 190, 830, 960]) path(g, '#4a2818', 6, [[x, 0], [x + 14, 200], [x, 512]]); for (const y of [110, 250, 390]) path(g, '#4a2818', 6, [[0, y], [300, y + 12], [720, y + 12], [1024, y]]);
    g.save(); g.beginPath(); g.ellipse(512, 330, 235, 235, 0, 0, TAU); g.clip(); g.fillStyle = '#b89a68'; g.fillRect(0, 0, 1024, 512); hexes(g, 74, '#8f7247', 6); g.fillStyle = 'rgba(120,80,40,.18)'; g.fillRect(0, 430, 1024, 82); g.restore(); g.strokeStyle = '#4a2818'; g.lineWidth = 8; g.beginPath(); g.ellipse(512, 330, 235, 235, 0, 0, TAU); g.stroke();
    for (const s of [-1, 1]) { poly(g, '#7a452b', [[512 + s * 8, 120], [512 + s * 210, 60], [512 + s * 220, 170], [512 + s * 60, 205]]); path(g, '#4a2818', 6, [[512 + s * 8, 120], [512 + s * 210, 60], [512 + s * 220, 170], [512 + s * 60, 205], [512 + s * 8, 120]]); }
  });
  const woodT = tx(256, 128, g => { g.fillStyle = '#a0662f'; g.fillRect(0, 0, 256, 128); for (let i = 0; i < 12; i++) { g.fillStyle = '#5e3816'; g.fillRect(i * 21.3, 0, 3, 128); g.fillStyle = 'rgba(80,45,15,.35)'; g.fillRect(i * 21.3 + 9, (i * 37) % 70, 2, 50); } });
  const capeT = (c, d) => tx(128, 256, g => { g.fillStyle = c; g.fillRect(0, 0, 128, 256); g.fillStyle = d; for (const x of [24, 62, 100]) g.fillRect(x, 0, 7, 256); g.fillStyle = '#c79a3c'; g.fillRect(0, 236, 128, 5); g.fillRect(0, 225, 128, 3); });
  const honeyT = tx(64, 64, g => { const q = g.createLinearGradient(0, 0, 0, 64); q.addColorStop(0, '#ffd35a'); q.addColorStop(1, '#e07c0c'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); });

  const plate = tm(0xe8ddd8, { map: plateT }), bodyM = tm(0xe8ddd8, { map: bodyT }), brown = tm(0x80492e), brownD = tm(0x5a3220), tan = tm(0xa88a5c), gold = tm(0x927038, { kind: 'metal' }), steel = tm(0x6e7179, { kind: 'metal' }), gun = tm(0x3d3f46, { kind: 'metal' }), bone = tm(0xcdbf9e), leather = tm(0x5b3722), wood = tm(0xf0e6dc, { map: woodT }), black = tm(0x1c1a1c), redIn = tm(0x8a2a2a), claw = tm(0xa6aab2, { kind: 'metal' }), rope = tm(0x9a7746), cream = tm(0xcabf9f);
  const red = tm(0xe8e0dc, { map: capeT('#a8332a', '#8f2820'), side: THREE.DoubleSide }), green = tm(0xe8e0dc, { map: capeT('#4e7d3a', '#3e682e'), side: THREE.DoubleSide }), redP = tm(0xa8332a), greenP = tm(0x4e7d3a), honey = tm(0xffffff, { map: honeyT, emissive: 0x2a1200 }), core = tm(0xd07a10, { emissive: 0x5a2600 });
  const glow = new THREE.MeshStandardMaterial({ color: BEAR_AMBER, emissive: BEAR_AMBER, emissiveIntensity: 2 });
  const bolt = (b, o, r = .2) => { put(b, cyl(r, r, .16, 16), steel, o); const q = Object.assign({}, o); put(b, cyl(r * .7, r * .7, .2, 16), gun, Object.assign(q, { line: 0 })); };

  const g = new THREE.Group(), body = group(g, 0, 0, 0), torso = group(body, 0, 1.75, 0), head = group(torso, 0, 2.78, .28), legs = [], knees = [], arms = [], elbows = [];
  /* ---------- 腿 ---------- */
  for (const s of [-1, 1]) {
    const L = group(body, s * .82, 1.75, 0), Kn = group(L, 0, -.82, .06), up = bag(L), lo = bag(Kn); legs.push(L); knees.push(Kn);
    put(up, loft([[.25, .5, .55], [0, .62, .66], [-.3, .63, .66, 0, .03], [-.62, .53, .56, 0, .05], [-.75, .4, .42, 0, .06]], { p: 2.5 }), plate); bolt(up, { x: s * .6, y: -.05, rz: PI / 2 }, .26); put(up, loft([[-.7, .34, .36, 0, .06], [-.9, .32, .34, 0, .06]]), gun);
    put(lo, loft([[.1, .4, .42], [0, .5, .54], [-.3, .52, .56, 0, .02], [-.45, .46, .5, 0, .02]], { p: 2.8 }), plate); put(lo, box(.62, .42, .22, .08), brown, { y: -.02, z: .5, rx: -.1 }); bolt(lo, { x: s * .5, y: .0, rz: PI / 2 }, .2);
    put(lo, loft([[-.42, .36, .38, 0, .02], [-.56, .36, .38, 0, .04]]), gun);
    put(lo, loft([[-.5, .46, .5, 0, .06], [-.62, .56, .68, 0, .16], [-.82, .62, .8, 0, .22], [-.925, .62, .8, 0, .22], [-.93, .3, .4, 0, .2]], { p: 2.8 }), plate); put(lo, loft([[-.84, .64, .83, 0, .22], [-.93, .64, .83, 0, .22]], { p: 2.8 }), brownD);
    for (let i = 0; i < 4; i++) put(lo, new THREE.ConeGeometry(.085, .3, 8), claw, { x: (i - 1.5) * .27, y: -.83, z: 1.02 - Math.abs(i - 1.5) * .09, rx: PI / 2 + .25 });
  }
  /* ---------- 身體 ---------- */
  const tb = bag(torso), R_ = [[-.62, .55, .5], [-.45, 1, .9], [-.1, 1.3, 1.16, 0, .04], [.35, 1.42, 1.3, 0, .08], [.8, 1.4, 1.28, 0, .08], [1.25, 1.32, 1.12, 0, .03], [1.7, 1.28, .98], [2.1, 1.12, .84], [2.4, .8, .66, 0, .04], [2.55, .5, .46, 0, .08]];
  put(tb, loft(R_, { seg: 40 }), bodyM); put(tb, loft([[2.35, .55, .5, 0, .08], [2.75, .48, .46, 0, .14]]), gun);
  put(tb, sph(.3), brown, { y: -.2, z: -1.2 }); put(tb, cyl(.12, .16, .2, 12), gun, { y: -.22, z: -1.5, rx: PI / 2 }); // 尾巴
  const ringAt = (y, w, h, m, off) => { const q = (yy) => { for (let i = 0; i < R_.length - 1; i++) if (yy >= R_[i][0] && yy <= R_[i + 1][0]) { const t = (yy - R_[i][0]) / (R_[i + 1][0] - R_[i][0]); return [0, 1, 2, 3, 4].map(k => lerp(R_[i][k] || 0, R_[i + 1][k] || 0, t)); } return R_[2]; }, a = q(y - h / 2), b = q(y + h / 2); put(tb, loft([[y - h / 2 - .02, a[1], a[2], 0, a[4]], [y - h / 2, a[1] + off, a[2] + off, 0, a[4]], [y + h / 2, b[1] + off, b[2] + off, 0, b[4]], [y + h / 2 + .02, b[1], b[2], 0, b[4]]], { seg: 36 }), m); };
  ringAt(.12, 1, .24, leather, .07); put(tb, box(.5, .42, .12, .05), gold, { y: .12, z: 1.4 }); put(tb, box(.3, .22, .14, .04), leather, { y: .12, z: 1.42, line: 0 }); put(tb, box(.06, .24, .16, .02), gold, { y: .12, z: 1.44, line: 0 });
  put(tb, strand([[-1.0, 1.95, .62], [-.5, 1.6, 1.08], [.1, 1.15, 1.26], [.75, .72, 1.18], [1.28, .35, .72]], () => .12, .05, [0, .1, 1], 8, 16), leather); put(tb, box(.34, .34, .1, .04), gold, { x: .12, y: 1.15, z: 1.3, rz: -.6 }); put(tb, box(.18, .18, .12, .03), leather, { x: .12, y: 1.15, z: 1.32, rz: -.6, line: 0 });
  // 蜂蜜罐、腰包
  const jar = (x, y, z, r, m) => { put(tb, loft([[-.3 * r, .18 * r, .18 * r], [-.22 * r, .26 * r, .26 * r], [0, .3 * r, .3 * r], [.16 * r, .25 * r, .25 * r], [.22 * r, .2 * r, .2 * r]], { seg: 14 }), m, { x, y, z }); put(tb, cyl(.23 * r, .23 * r, .1 * r, 14), cream, { x, y: y + .26 * r, z }); put(tb, strand([[x, y + .3 * r, z], [x, y + .5 * r, z - .05]], () => .03, .03, [0, 0, 1], 5, 3), rope); };
  jar(-.55, -.14, 1.36, 1, honey); jar(-.98, -.1, 1.08, .9, tm(0x6a4028)); put(tb, sph(.1, 8, 6), honey, { x: -.48, y: .06, z: 1.6, sy: 1.6, line: 0 }); put(tb, box(.44, .46, .26, .07), leather, { x: 1.08, y: -.02, z: 1.0, ry: .8 }); put(tb, box(.47, .2, .29, .06), brownD, { x: 1.08, y: .13, z: 1.0, ry: .8 }); put(tb, cyl(.05, .05, .34, 8), gold, { x: 1.08, y: .04, z: 1.0, rx: PI / 2, rz: -.8, line: 0 });
  /* ---------- 圍巾與披風（-x 紅、+x 綠）---------- */
  const sc = (a0, a1, o) => loft([[1.86, 1.12 + o, .96 + o, 0, .06], [1.98, 1.2 + o, 1.04 + o, 0, .06], [2.2, 1.1 + o, .98 + o, 0, .06], [2.46, .82 + o, .78 + o, 0, .08], [2.6, .66 + o, .62 + o, 0, .1]], { a0, a1, seg: 26, mod: (a, v) => 1 + Math.sin(a * 9 + v * 7) * .018 });
  put(tb, sc(-PI, .62, .02), redP); put(tb, sc(.5, PI, .06), greenP); put(tb, strand([[-.75, 2.2, .75], [-.35, 1.9, 1.06], [.1, 1.66, 1.2], [.48, 1.75, 1.14]], t => .26 * Math.sin(Math.min(1, t + .3) * PI * .62) + .04, .07, [0, .2, 1], 8, 12), redP); put(tb, strand([[.62, 2.0, 1.0], [.66, 1.66, 1.16], [.6, 1.4, 1.2]], t => .17 * (1 - t * .8), .05, [0, 0, 1], 8, 8), greenP);
  put(tb, cyl(.2, .2, .1, 18), gold, { x: .6, y: 1.98, z: 1.12, rx: PI / 2 - .2, rz: -.35 }); put(tb, cyl(.12, .12, .14, 6), tm(0xd9b45a), { x: .6, y: 1.98, z: 1.13, rx: PI / 2 - .2, rz: -.35, line: 0 });
  const cape = group(torso, 0, 2.15, -.82), cb = bag(cape); for (const s of [-1, 1]) put(cb, strand([[s * .5, .1, .02], [s * .56, -.6, -.28], [s * .6, -1.4, -.5], [s * .62, -2.3, -.5]], t => .46 + t * .12, .03, [s * .25, 0, -1], 10, 12), s > 0 ? green : red);
  /* ---------- 木桶反應爐背包與推進器 ---------- */
  const bb = bag(torso), bx = -1.62, barrel = [[.55, .44, .44], [.8, .52, .52], [1.25, .57, .57], [1.7, .52, .52], [1.95, .44, .44]].map(r => [...r, 0, bx]); put(bb, loft([[.54, .01, .01, 0, bx], ...barrel, [1.96, .01, .01, 0, bx]], { seg: 22 }), wood);
  for (const [y, r] of [[.66, .5], [1.0, .575], [1.5, .575], [1.84, .5]]) put(bb, loft([[y - .07, r - .03, r - .03, 0, bx], [y - .06, r + .02, r + .02, 0, bx], [y + .06, r + .02, r + .02, 0, bx], [y + .07, r - .03, r - .03, 0, bx]], { seg: 22 }), steel);
  put(bb, cyl(.19, .19, .06, 6), glow, { y: 1.25, z: bx - .57, rx: PI / 2, line: 0 }); put(bb, new THREE.TorusGeometry(.2, .035, 6, 6), gold, { y: 1.25, z: bx - .58 }); put(bb, cyl(.3, .3, .06, 16), glow, { y: .53, z: bx, line: 0 }); put(bb, cyl(.28, .34, .2, 12), glow, { y: 2.0, z: bx, line: 0 }); put(bb, box(.9, .7, .3, .1), leather, { y: 1.3, z: -1.14 });
  const flames = [];
  for (const s of [-1, 1]) {
    put(bb, strand([[s * .2, 2.0, bx + .1], [s * .42, 2.26, bx + .1], [s * .7, 2.16, bx + .1], [s * .74, 1.8, bx + .1]], () => .09, .09, [0, 0, 1], 10, 14), steel); put(bb, cyl(.17, .17, .5, 14), gold, { x: s * .74, y: 1.6, z: bx + .1 }); put(bb, cyl(.175, .175, .1, 14), glow, { x: s * .74, y: 1.36, z: bx + .1, line: 0 }); put(bb, cyl(.2, .2, .4, 14), steel, { x: s * .74, y: 1.1, z: bx + .1 }); put(bb, cyl(.15, .28, .4, 14), gun, { x: s * .74, y: .74, z: bx + .1 });
    const f = group(torso, s * .74, .54, bx + .1), m = new THREE.Mesh(new THREE.ConeGeometry(.2, 1, 12, 1, true).translate(0, -.5, 0), new THREE.MeshBasicMaterial({ color: 0xffa030, transparent: true, opacity: .85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); m.rotation.z = PI; m.rotation.z = 0; m.scale.set(1, .5, 1); m.userData.noOutline = true; f.add(m); flames.push(m); m.geometry.scale(1, 1, 1);
    const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, -1 - p.getY(i)); // 尖端朝下
  }
  /* ---------- 頭 ---------- */
  const hb = bag(head);
  put(hb, loft([[-.62, .42, .4, 0, .05], [-.45, .66, .58, 0, .03], [-.15, .78, .7], [.2, .74, .7, 0, -.02], [.5, .56, .56, 0, -.04], [.68, .3, .3, 0, -.05], [.72, .01, .01, 0, -.05]], { seg: 30, p: 2.3 }), plate);
  for (const s of [-1, 1]) {
    put(hb, sph(.25, 16, 12), brown, { x: s * .62, y: .52, z: -.08, sz: .5 }); put(hb, sph(.17, 14, 10), tan, { x: s * .62, y: .52, z: .02, sz: .4, line: 0 }); bolt(hb, { x: s * .76, y: -.08, z: -.02, rz: PI / 2 }, .2);
    put(hb, box(.34, .46, .2, .06), brown, { x: s * .48, y: -.28, z: .5, ry: s * .6, rz: s * .12 }); put(hb, box(.42, .16, .2, .05), brownD, { x: s * .31, y: .25, z: .6, ry: s * .3, rz: s * .42 }); // 頰板、眉板
    put(hb, box(.3, .13, .1, .04), black, { x: s * .31, y: .08, z: .645, ry: s * .3, rz: s * .3, line: 0 }); put(hb, box(.24, .09, .12, .035), glow, { x: s * .31, y: .08, z: .66, ry: s * .3, rz: s * .3, line: 0 });
    put(hb, strand([[s * .48, .58, .1], [s * .68, .7, .12], [s * .74, .92, .1], [s * .64, 1.08, .08]], t => .1 * (1 - t * .93), .1, [0, 0, 1], 10, 10), bone); // 角
    for (let i = 0; i < 3; i++) put(hb, box(.02, .14, .06, .005), black, { x: s * .6, y: -.26, z: .42 - i * .09, ry: s * .6, line: 0 });
  }
  put(hb, sph(.4, 20, 14), tan, { y: -.16, z: .64, sy: .72, sz: .98 }); put(hb, box(.3, .18, .2, .07), black, { y: .05, z: 1.0 }); put(hb, box(.2, .5, .12, .05), brown, { y: .3, z: .66, rx: -.35 }); put(hb, box(.02, .16, .06, .005), brownD, { y: -.12, z: 1.02, line: 0 });
  for (const s of [-1, 1]) { put(hb, new THREE.ConeGeometry(.06, .22, 8), bone, { x: s * .2, y: -.42, z: .84, rx: PI }); for (const x of [.07, .31]) put(hb, new THREE.ConeGeometry(.035, .12, 6), bone, { x: s * x, y: -.4, z: x < .2 ? .92 : .72, rx: PI, line: 0 }); }
  // 頭盔
  put(hb, loft([[.4, .6, .6, 0, -.04], [.46, .62, .62, 0, -.04], [.62, .5, .5, 0, -.04], [.8, .3, .3, 0, -.04], [.88, .01, .01, 0, -.04]], { seg: 24 }), steel); put(hb, loft([[.36, .6, .6, 0, -.04], [.38, .66, .66, 0, -.04], [.5, .65, .65, 0, -.04], [.52, .58, .58, 0, -.04]], { seg: 24 }), gun); put(hb, strand([[0, .42, .62], [0, .66, .48], [0, .86, .12], [0, .9, -.1]], () => .07, .04, [0, .6, 1], 8, 10), gold); put(hb, new THREE.ConeGeometry(.1, .4, 8), bone, { y: 1.04, z: -.04 }); for (const a of [-.9, -.45, .45, .9]) put(hb, sph(.04, 8, 6), gold, { x: Math.sin(a) * .65, y: .44, z: Math.cos(a) * .65 - .04, line: 0 });
  // 下顎（張嘴噴蜂蜜光束）
  const jaw = group(head, 0, -.34, .3), j = bag(jaw); put(j, sph(.36, 18, 12), tan, { y: -.06, z: .28, sy: .46, sz: 1.02 }); put(j, sph(.28, 14, 10), redIn, { y: .02, z: .3, sy: .42, sz: 1, line: 0 }); for (const s of [-1, 1]) put(j, new THREE.ConeGeometry(.05, .18, 8), bone, { x: s * .19, y: .1, z: .5 });
  put(hb, sph(.3, 14, 10), black, { y: -.36, z: .5, sy: .4, line: 0 }); const mouth = new THREE.Object3D(); mouth.position.set(0, -.36, .95); head.add(mouth); const maw = new THREE.Mesh(sph(.2, 12, 8), glow); maw.position.set(0, -.36, .66); maw.scale.setScalar(.01); head.add(maw);
  /* ---------- 手臂 ---------- */
  for (const s of [-1, 1]) {
    const A = group(torso, s * 1.42, 1.95, 0), E = group(A, s * .1, -.98, 0), u = bag(A), l = bag(E); arms.push(A); elbows.push(E);
    put(u, loft([[.5, .02, .02, s * .05, 0], [.44, .34, .4, s * .05, 0], [.2, .6, .66, s * .08, 0], [-.12, .7, .74, s * .12, 0], [-.22, .68, .72, s * .12, 0], [-.23, .5, .55, s * .1, 0]], { seg: 22, p: 2.4 }), plate); put(u, loft([[-.1, .68, .72, s * .12, 0], [-.11, .75, .79, s * .12, 0], [-.24, .74, .78, s * .12, 0], [-.25, .64, .68, s * .12, 0]], { seg: 22, p: 2.4 }), gold); put(u, loft([[.2, .56, .62, s * .08, 0], [.21, .64, .7, s * .08, 0], [.12, .67, .72, s * .09, 0], [.11, .6, .66, s * .09, 0]], { seg: 22, p: 2.4 }), gold);
    put(u, cyl(.13, .17, .3, 12), steel, { x: s * .42, y: .48, z: .2, rz: -s * .6, rx: .2 }); put(u, cyl(.1, .1, .32, 12), black, { x: s * .43, y: .49, z: .2, rz: -s * .6, rx: .2, line: 0 }); bolt(u, { x: -s * .12, y: -.12, z: .72, rx: PI / 2 }, .2);
    put(u, loft([[-.2, .42, .46, s * .06, 0], [-.6, .4, .44, s * .08, 0], [-.82, .34, .36, s * .1, 0]], { p: 2.5 }), plate); put(u, loft([[-.78, .28, .3, s * .1, 0], [-1.1, .28, .3, s * .1, 0]]), gun); bolt(l, { x: s * .3, y: 0, rz: PI / 2 }, .17);
    put(l, loft([[-.1, .34, .36], [-.2, .46, .48], [-.5, .48, .5], [-.8, .4, .42], [-.86, .3, .32]], { p: 2.7 }), plate); for (const y of [-.2, -.76]) put(l, loft([[y + .06, .4, .42], [y + .05, y > -.5 ? .5 : .46, y > -.5 ? .52 : .48], [y - .05, y > -.5 ? .51 : .45, y > -.5 ? .53 : .47], [y - .06, .4, .42]], { p: 2.7 }), gold); put(l, box(.16, .42, .5, .05), brown, { x: s * .46, y: -.48 }); put(l, box(.1, .5, .12, .03), gold, { x: s * .52, y: -.48, line: 0 });
    put(l, box(.46, .34, .5, .1), gun, { y: -1.04 }); for (let i = 0; i < 4; i++) { const z = (i - 1.5) * .15; put(l, box(.16, .28, .13, .04), steel, { x: -s * .08, y: -1.28, z, rz: -s * .25 }); if (s < 0) put(l, new THREE.ConeGeometry(.055, .28, 8), claw, { x: .0, y: -1.52, z, rx: PI }); } put(l, box(.15, .28, .16, .04), steel, { x: -s * .2, y: -1.08, z: .3, rx: -.5 });
  }
  /* ---------- 蜂蜜戰錘：局部 +z 為錘頭方向（握在 +x 手）---------- */
  const wrist = group(elbows[1], 0, -1.2, 0), wb = bag(wrist);
  put(wb, cyl(.1, .1, 3.2, 12), tm(0x6a442a), { z: .9, rx: PI / 2 }); for (const z of [-.55, .45, 1.3]) put(wb, cyl(.14, .14, .14, 12), gold, { z, rx: PI / 2 }); put(wb, cyl(.15, .12, .24, 8), steel, { z: -.8, rx: PI / 2 }); put(wb, cyl(.2, .16, .5, 10), steel, { z: 1.75, rx: PI / 2 }); put(wb, cyl(.165, .165, .06, 10), glow, { z: 1.62, rx: PI / 2, line: 0 });
  put(wb, box(.86, .9, .86, .12), steel, { z: 2.4 }); for (const x of [-1, 1]) { put(wb, cyl(.28, .28, .08, 6), glow, { x: x * .43, z: 2.4, rz: PI / 2, line: 0 }); put(wb, new THREE.TorusGeometry(.3, .06, 6, 6), gun, { x: x * .45, z: 2.4, ry: PI / 2 }); put(wb, strand([[x * .18, 0, 1.6], [x * .4, .1, 1.72], [x * .46, .14, 1.95]], () => .045, .045, [0, 1, 0], 8, 8), gold); }
  for (const y of [-1, 1]) { put(wb, loft([[.4, .4, .4], [.46, .62, .62], [.86, .7, .7], [.9, .58, .58]].map(r => [r[0] * y, r[1], r[2]]), { seg: 8 }), gun, { z: 2.4, ry: PI / 8 }); put(wb, loft([[.86, .5, .5], [.94, .62, .62], [1.0, .5, .5], [1.02, .01, .01]].map(r => [r[0] * y, r[1], r[2]]), { seg: 16 }), core, { z: 2.4, line: 0 }); for (const a of [.4, 1.8, 3.3, 4.9]) put(wb, sph(.11, 8, 6), honey, { x: Math.sin(a) * .64, y: y * .78, z: 2.4 + Math.cos(a) * .64, sy: 1.9, line: 0 }); }
  K.finish();
  const tip = new THREE.Object3D(), base = new THREE.Object3D(); tip.position.set(0, 0, 3); base.position.set(0, 0, 1.6); wrist.add(tip, base);
  const light = new THREE.PointLight(BEAR_AMBER, .5, 12); light.position.set(0, .6, 4); torso.add(light);
  const bees = [0, 1, 2, 3, 4, 5].map(i => { const b = makeBee(1.1); b.visible = i < 3; g.add(b); return b; });
  g.traverse(o => { if (o.isMesh && !o.userData.outline) o.receiveShadow = true; }); scene.add(g);
  return { g, body, torso, head, jaw, maw, mouth, cape, legL: legs[0], legR: legs[1], kneeL: knees[0], kneeR: knees[1], armL: arms[0], armR: arms[1], elbowL: elbows[0], elbowR: elbows[1], wrist, tip, base, flames, bees, glow, light, trail: makeTrail(BEAR_AMBER),
    pose: { twist: 0, aLx: 0, aLz: 0, aRx: 0, aRz: 0, pitch: 0, y: 0, eL: 0, eR: 0, w: 0, jaw: 0, hx: 0, fl: .4 } };
}
