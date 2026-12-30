/* 外部 3D 模型（GLB 轉出的資料）接到遊戲：建立蒙皮網格，並把遊戲原本的關節動作（K.rig）轉到模型骨頭上。
   模型資料直接嵌在 js 裡，不另外抓檔，所以用檔案直接開（file://）也能玩。要在 kit.js 之後、各角色檔之前載入。 */
function glbChar(data, R, o = {}) {
  const Q = THREE.Quaternion, dec = (s, T) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return new T(a.buffer); };
  const root = new THREE.Group(); root.scale.setScalar(o.scale || 1); R.g.add(root);
  /* ---------- 腿長：o.legs 倍率，腳踝到髖部之間拉長，上半身整體往上移（骨頭與網格一起） ---------- */
  const BW = data.bones.map(b => [b[2], b[3], b[4]]); data.bones.forEach((b, i) => { if (b[1] >= 0) BW[i] = BW[i].map((v, k) => v + BW[b[1]][k]); });
  const LEG = o.legs || 1, by = n => BW[data.bones.findIndex(b => b[0] === n)][1], yA = by('Foot.L'), yH = by('UpperLeg.L'), LIFT = (LEG - 1) * (yH - yA), isArm = data.bones.map(b => /Arm|Hand|Finger|Thumb|Shoulder/.test(b[0])), up_ = (y, arm) => (LEG - 1) * (Math.max(yA, Math.min(yH, y)) - yA) * (1 - arm) + LIFT * arm;
  const newY = BW.map((p, i) => p[1] + up_(p[1], isArm[i] ? 1 : 0)), BONES = data.bones.map((b, i) => [b[0], b[1], b[2], newY[i] - (b[1] >= 0 ? newY[b[1]] : 0), b[4]]);
  /* ---------- 骨頭 ---------- */
  const B = {}, bones = BONES.map(b => { const x = new THREE.Bone(); x.name = b[0]; x.position.set(b[2], b[3], b[4]); B[b[0]] = x; return x; }), par = data.bones.map(b => b[1]), rest = [];
  bones.forEach((b, i) => { rest.push(b.position.clone()); if (par[i] >= 0) { bones[par[i]].add(b); rest[i].add(rest[par[i]]); } else root.add(b); });
  const skel = new THREE.Skeleton(bones, rest.map(p => new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z)));
  /* ---------- 網格 ---------- */
  const texs = [], meshes = [], lines = [], A = { lift: LIFT, root, bones: B, grip: 0, gripTo: 0, twist: .72, last: 0, dyeMats: {} };
  data.prims.forEach((p, n) => {
    const g = new THREE.BufferGeometry(), F = (a, k, norm) => new THREE.BufferAttribute(a, k, norm), pos = dec(p.p, Float32Array), n8 = dec(p.nr, Int8Array), nr = new Float32Array(n8.length);
    for (let i = 0; i < n8.length; i++) nr[i] = n8[i] / 127;
    g.setAttribute('position', F(pos, 3)); g.setAttribute('normal', F(nr, 3)); g.setAttribute('uv', F(dec(p.uv, Uint16Array), 2, true)); g.setAttribute('skinIndex', F(dec(p.j, Uint8Array), 4)); g.setAttribute('skinWeight', F(dec(p.w, Uint8Array), 4, true)); g.setIndex(F(dec(p.ix, Uint16Array), 1));
    if (p.c) { const c8 = dec(p.c, Uint8Array), c = new Float32Array(c8.length); for (let i = 0; i < c.length; i++) c[i] = Math.pow(c8[i] / 255, 2.2); g.setAttribute('color', F(c, 3)); }
    if (o.shape && !n) { // 身形微調：依骨頭權重分出軀幹、手臂、腿，各自收放（所有衣服共用同一套比例）
      const J = dec(p.j, Uint8Array), Wt = dec(p.w, Uint8Array), v = { x: 0, y: 0, z: 0 };
      for (let i = 0; i < pos.length / 3; i++) {
        let arm = 0, leg = 0, head = 0, sd = 0;
        for (let c = 0; c < 4; c++) { const w = Wt[i * 4 + c] / 255, nm = data.bones[J[i * 4 + c]][0]; if (/Arm|Hand|Finger|Thumb/.test(nm)) arm += w; else if (/Leg|Foot|Toes/.test(nm)) leg += w; else if (/Head|Neck|Tail/.test(nm)) head += w; }
        v.x = pos[i * 3]; v.y = pos[i * 3 + 1]; v.z = pos[i * 3 + 2]; sd = v.x < 0 ? -1 : 1; const wt = { arm, leg, head, sd }, x0 = v.x, y0 = v.y, z0 = v.z, E = .002, D = [];
        for (const [a, b, c] of [[E, 0, 0], [0, E, 0], [0, 0, E]]) { v.x = x0 + a; v.y = y0 + b; v.z = z0 + c; o.shape(v, wt); D.push([v.x, v.y, v.z]); v.x = x0 - a; v.y = y0 - b; v.z = z0 - c; o.shape(v, wt); const d = D[D.length - 1]; d[0] -= v.x; d[1] -= v.y; d[2] -= v.z; }
        v.x = x0; v.y = y0; v.z = z0; o.shape(v, wt); pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z;
        // 法線跟著變形走（餘因子矩陣），陰影才會落在新的身形上
        const [A1, B1, C1] = D, n0 = nr[i * 3], n1 = nr[i * 3 + 1], n2 = nr[i * 3 + 2], cr = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], a = cr(B1, C1), b = cr(C1, A1), c = cr(A1, B1), N = [0, 1, 2].map(k => a[k] * n0 + b[k] * n1 + c[k] * n2), l = Math.hypot(...N);
        if (l > 0) for (let k = 0; k < 3; k++) nr[i * 3 + k] = N[k] / l;
      }
    }
    if (LEG !== 1) { const J = dec(p.j, Uint8Array), Wt = dec(p.w, Uint8Array); for (let i = 0; i < pos.length / 3; i++) { let a = 0; for (let c = 0; c < 4; c++) if (isArm[J[i * 4 + c]]) a += Wt[i * 4 + c] / 255; pos[i * 3 + 1] += up_(pos[i * 3 + 1], a); } }
    const im = new Image(), share = p.mapOf !== undefined, t = share ? texs[p.mapOf] : new THREE.Texture(im); texs.push(t); t.flipY = false; t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; im.onload = () => { t.needsUpdate = true; }; if (!share) im.src = p.map;
    const dy = p.dye ? dyeKit(p.dye) : null; if (dy) A.dyeKit = dy;
    const mat = nprMat(0xffffff, Object.assign({ kind: 'sheet', dye: dy, map: t, skinning: true, vertexColors: !!p.c, side: THREE.DoubleSide }, o.mat && o.mat[n])); mat.color.convertSRGBToLinear();
    const add = (geo, m) => { const s = new THREE.SkinnedMesh(geo, m); s.frustumCulled = false; root.add(s); s.bind(skel, new THREE.Matrix4()); return s; };
    const m = add(g, mat); m.castShadow = true; meshes.push(m);
    if (o.line) { // 描邊：同一份資料，位置沿法線往外推
      const q = new Float32Array(pos.length); for (let i = 0; i < q.length; i++) q[i] = pos[i] + nr[i] * (n ? o.line2 || o.line : o.line);
      const l = g.clone(); l.setAttribute('position', F(q, 3)); l.deleteAttribute('color'); if (p.ln) l.setDrawRange(0, p.ln); const lm = new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color((o.lineC && o.lineC[n]) || 0x4c4450).convertSRGBToLinear(), side: THREE.BackSide, skinning: true }); if (dy) { lm.onBeforeCompile = dy.patch; lm.customProgramCacheKey = () => 'line-dye'; } const e = add(l, lm); e.userData.outline = true; lines.push(e);
    }
  });
  /* ---------- 動作轉換：模型骨頭靜止時都沒有旋轉，所以「世界旋轉 = 關節旋轉 × 對齊」 ---------- */
  const DOWN = new V3(0, -1, 0), Y = new V3(0, 1, 0), X = new V3(1, 0, 0), align = n => new Q().setFromUnitVectors(B[n].position.clone().normalize(), DOWN), ID = new Q(), W = bones.map(() => new Q()), last = bones.map(() => new Q()), t3 = new V3(), t1 = new Q(), t2 = new Q(), hair = [0, 0, 0];
  const S = [['R', -1], ['L', 1]].map(([k, s], n) => ({ k, s, n, up: align('LowerArm.' + k), lo: align('Hand.' + k), leg: align('LowerLeg.' + k), shin: align('Foot.' + k), curl: new V3(.66, 0, -s * .75), thigh: B['LowerLeg.' + k].position.length(), calf: B['Foot.' + k].position.length() }));
  const ix = {}; bones.forEach((b, i) => ix[b.name] = i); const set = (n, q) => W[ix[n]].copy(q);
  /* ---------- 握持：先決定武器在哪、朝哪，再用反向運動學讓手去握（不是武器黏在前臂上） ----------
     A.hold({ L:[位置,方向,上方], R:[…]|'two', hip:[轉,傾,側移] }, 速度)；座標以兩肩中點為原點、跟著胸口轉。傳 null 回到原本的關節動作。 */
  A.grips = null; A.spec = null; A.rate = 9; A.hold = (spec, rate = 9) => { A.spec = spec; A.rate = rate; A.req = null; };
  const st = { L: { w: 0, p: new V3(), d: new V3(0, 0, 1), u: new V3(0, 1, 0) }, R: { w: 0, p: new V3(), d: new V3(0, 0, 1), u: new V3(0, 1, 0) } }, hips = [0, 0, 0], pos = bones.map(() => new V3());
  const m4 = new THREE.Matrix4(), look = (d, u, q) => { const z = d.clone().normalize(), x = u.clone().cross(z); if (x.lengthSq() < 1e-4) x.set(1, 0, 0); x.normalize(); return q.setFromRotationMatrix(m4.makeBasis(x, z.clone().cross(x), z)); };
  const fk = i => { if (par[i] < 0) pos[i].copy(bones[i].position); else pos[i].copy(bones[i].position).applyQuaternion(W[par[i]]).add(pos[par[i]]); return pos[i]; };
  /* ---------- 動捕動作（motion.js）：A.play({ clip, t, yaw, up, lo })，up/lo = 上、下半身要不要用。每次呼叫 hold 會清掉，所以要在 hold 之後呼叫 ---------- */
  A.req = null; A.play = r => { A.req = r; };
  const clips = {}, MB = MOTION.bones, mi = MB.map(n => bones.findIndex(b => b.name === n)), low = MB.map(n => /Leg|Foot/.test(n)), fix = MB.map(n => {
    const r = MOTION.rest[n], q = new Q(); if (!r) return q; if (/Hand/.test(n)) { const f = new V3(r[0], r[1], r[2]), z = new V3(r[3], r[4], r[5]), m = new THREE.Matrix4(), t = new THREE.Matrix4().makeBasis(DOWN, new V3(0, 0, 1), new V3(-1, 0, 0)); return q.setFromRotationMatrix(m.makeBasis(f, z, f.clone().cross(z)).multiply(t.transpose())); }
    const c = { UpperArm: 'LowerArm', LowerArm: 'Hand', UpperLeg: 'LowerLeg', LowerLeg: 'Foot' }[n.slice(0, -2)] + n.slice(-2); return q.setFromUnitVectors(B[c].position.clone().normalize(), new V3(r[0], r[1], r[2]).normalize()); });
  const clipOf = n => clips[n] || (clips[n] = { q: dec(MOTION.clips[n].q, Int16Array), n: MOTION.clips[n].n, h: MOTION.clips[n].h }), legLen = B['LowerLeg.L'].position.length() + B['Foot.L'].position.length(), from = bones.map(() => new Q()), hipFrom = new V3(), hipAt = new V3(); let key = '', fade = 1, fadeT = .1, y0 = 0, yNow = 0;
  const qa = new Q(), qb = new Q(), qy = new Q(), cw = MB.map(() => new Q());
  function clipPose(r) { // 取樣 → 世界旋轉
    const c = clipOf(r.clip), f = Math.max(0, Math.min(c.n - 1.001, r.t * 30)), i = Math.floor(f), k = f - i, nb = MB.length; qy.setFromAxisAngle(Y, r.yaw || 0);
    for (let b = 0; b < nb; b++) { const o = (i * nb + b) * 4, p = o + nb * 4; qa.set(c.q[o], c.q[o + 1], c.q[o + 2], c.q[o + 3]).normalize(); qb.set(c.q[p], c.q[p + 1], c.q[p + 2], c.q[p + 3]).normalize(); cw[b].copy(qa.slerp(qb, k)).multiply(fix[b]).premultiply(qy); }
    hipAt.set(0, 0, 0); for (let a = 0; a < 3; a++) hipAt.setComponent(a, (c.h[i * 3 + a] * (1 - k) + c.h[i * 3 + 3 + a] * k) * legLen); hipAt.applyQuaternion(qy);
  }
  function ik(k, s, palm, d, u, w, gr, T) { // 一隻手去握 palm 點；回傳手掌旋轉
    const iu = ix['UpperArm.' + k], il = ix['LowerArm.' + k], ih = ix['Hand.' + k], S0 = fk(iu).clone(), a = bones[il].position.length(), b = bones[ih].position.length(); fk(il); const H0 = fk(ih).clone();
    const pole = new V3(s * .5, -.8, -.3).applyQuaternion(T), gl = new V3(-s * Math.sin(A.twist), 0, Math.cos(A.twist)), E = new V3(), hq = new Q(), tgt = new V3(), f = palm.clone().sub(S0).normalize(), dn = d.clone().normalize();
    for (let n = 0; n < 4; n++) {
      if (A.grips.rigid) look(d, u, hq).multiply(gr.q.clone().invert());
      else { const h = f.clone().addScaledVector(dn, -f.dot(dn)); if (h.lengthSq() < .02) h.addScaledVector(u, -.2); h.normalize(); const c = dn.clone().cross(h), c0 = gl.clone().cross(DOWN), A1 = new THREE.Matrix4().makeBasis(gl, DOWN, c0), A2 = new THREE.Matrix4().makeBasis(dn, h, c); hq.setFromRotationMatrix(A2.multiply(A1.transpose()));
        const ang = h.angleTo(f), ax = h.clone().cross(f); if (ax.lengthSq() > 1e-5) hq.premultiply(t2.setFromAxisAngle(ax.normalize(), Math.min(.6, ang * .5))); }
      hq.copy(W[ih].clone().slerp(hq, w)); tgt.copy(palm).sub(gr.pos.clone().applyQuaternion(hq)); tgt.lerpVectors(H0, tgt, w);
      const v = tgt.clone().sub(S0), L = Math.min(v.length(), (a + b) * .995); v.normalize(); tgt.copy(S0).addScaledVector(v, L);
      const x = (a * a - b * b + L * L) / (2 * L), r = Math.sqrt(Math.max(0, a * a - x * x)), pl = pole.clone().addScaledVector(v, -pole.dot(v)).normalize(); E.copy(S0).addScaledVector(v, x).addScaledVector(pl, r); f.copy(tgt).sub(E).normalize();
    }
    const turn = (i, c, dir) => { const now = bones[c].position.clone().normalize().applyQuaternion(W[i]); W[i].premultiply(t2.setFromUnitVectors(now, dir)); };
    turn(iu, il, E.clone().sub(S0).normalize()); turn(il, ih, f); W[ih].copy(hq); pos[ih].copy(tgt); return hq;
  }
  function holdPose(T, dt) {
    if (!A.grips) return; const sp = A.spec, k = 1 - Math.exp(-dt * A.rate), n = ['Hips', 'Spine', 'Chest', 'Shoulder.R', 'Shoulder.L', 'UpperArm.R', 'UpperArm.L']; n.forEach(x => fk(ix[x]));
    const C = pos[ix['UpperArm.R']].clone().add(pos[ix['UpperArm.L']]).multiplyScalar(.5), qw = new Q();
    for (const [h, s] of [['L', 1], ['R', -1]]) {
      const g = A.grips[h], z = st[h], t = sp && sp[h]; if (!g) continue;
      if (t && t !== 'two') { const kk = z.w < .02 ? 1 : k; z.p.lerp(new V3(...t[0]), kk); z.d.lerp(new V3(...t[1]).normalize(), kk); z.u.lerp(new V3(...(t[2] || [0, 1, .001])).normalize(), kk); }
      z.w += ((t ? 1 : 0) - z.w) * k; if (z.w < .01) { z.w = 0; if (g.obj) { if (A.req) g.obj.quaternion.slerp(qa.setFromAxisAngle(X, A.req.tilt || 0).premultiply(g.q), k); else g.obj.quaternion.copy(g.q); } continue; }
      let palm = z.p.clone().applyQuaternion(T).add(C), d = z.d.clone().applyQuaternion(T), u = z.u.clone().applyQuaternion(T), w = z.w;
      if (t === 'two' || (h === 'R' && A.grips.two && z.two)) { // 副手握在柄的後段
        const L = A.grips.L, hq = W[ix['Hand.L']]; qw.copy(hq).multiply(L.obj.quaternion); d.set(0, 0, 1).applyQuaternion(qw); palm.copy(L.pos).applyQuaternion(hq).add(pos[ix['Hand.L']]).addScaledVector(d, A.grips.two); u.set(0, 1, 0).applyQuaternion(qw);
        const far = palm.distanceTo(fk(ix['UpperArm.R'])) - bones[ix['LowerArm.R']].position.length() - bones[ix['Hand.R']].position.length() - .05; w *= Math.max(0, Math.min(1, 1 - far / .1));
      }
      z.two = t === 'two' || (!t && z.two); const hq = ik(h, s, palm, d, u, w, g, T);
      if (g.obj) { qw.copy(hq).multiply(g.q).slerp(look(d, u, new Q()), z.w); g.obj.quaternion.copy(hq).invert().multiply(qw); }
    }
  }
  // 收放武器：角色自己的做法 o.own；裝上扇子或弓時改由 A.drawn 處理
  A.setDrawn = (on, own) => { A.isDrawn = on; if (A.drawn) A.drawn(on); else if (own) own(on); };
  function pose() {
    for (const l of lines) l.visible = HQ && !l.userData.off; // 低畫質省略描邊，少畫約 5 萬面
    const now = performance.now(), dt = Math.max(0, Math.min(.05, (now - A.last) / 1000)); A.last = now; A.grip += (A.gripTo - A.grip) * Math.min(1, dt * 14);
    const T = R.torso.quaternion, hv = (A.spec && A.spec.hip) || A.hip || [0, 0, 0], HQ_ = new Q(); hips.forEach((v, i) => { hips[i] += (hv[i] - v) * Math.min(1, dt * 8); });
    HQ_.setFromEuler(new THREE.Euler(0, hips[0], hips[1])); B.Hips.position.x = rest[ix.Hips].x + hips[2]; set('Hips', HQ_); set('Spine', t1.copy(HQ_).slerp(T, .5)); set('Chest', T); t2.copy(T).multiply(R.head.quaternion); set('Neck', t1.copy(T).slerp(t2, .4)); set('Head', t2);
    for (const a of S) {
      const D = t1.copy(T).multiply(R.arms[a.n].quaternion).multiply(R.spreads[a.n].quaternion), gp = A.gripSide && A.gripSide !== a.k ? A.grip * .15 : A.grip, tw = a.s * A.twist * gp, q = new Q(); set('Shoulder.' + a.k, T); set('UpperArm.' + a.k, q.copy(D).multiply(a.up));
      D.multiply(R.elbows[a.n].quaternion); set('LowerArm.' + a.k, q.copy(D).multiply(t2.setFromAxisAngle(Y, tw * .4)).multiply(a.lo)); const H = W[ix['Hand.' + a.k]].copy(D).multiply(t2.setFromAxisAngle(Y, tw)), g = gp;
      a.g = g; }
    const rq = A.req, nk = rq ? rq.clip + (rq.id || '') : ''; if (nk !== key) { key = nk; fade = 0; fadeT = (rq && rq.fade) || .12; bones.forEach((b, i) => from[i].copy(last[i])); hipFrom.copy(B.Hips.position); y0 = yNow; } // 換動作時從目前姿勢平滑接過去
    B.Hips.position.y = rest[ix.Hips].y; B.Hips.position.z = rest[ix.Hips].z;
    if (rq) { clipPose(rq); if (rq.up !== 0) MB.forEach((n, b) => { if (!low[b]) W[mi[b]].copy(cw[b]); }); if (rq.up !== 0) for (const a of S) W[ix['Hand.' + a.k]].multiply(t2.setFromAxisAngle(Y, a.s * A.twist * a.g)); if (rq.up === 0) set('Hips', cw[0]); }
    holdPose(T, dt);
    for (const a of S) { const H = W[ix['Hand.' + a.k]], q = new Q(), g = Math.max(a.g, st[a.k].w * A.gripTo);
      const f1 = W[ix['Finger1.' + a.k]].copy(H).multiply(t2.setFromAxisAngle(a.curl, .22 + g * 1.2)); set('Finger2.' + a.k, q.copy(f1).multiply(t2.setFromAxisAngle(a.curl, .3 + g * 1.15))); set('Thumb.' + a.k, q.copy(H).multiply(t2.setFromAxisAngle(a.curl, .1 + g * .35)));
      const L = q.copy(R.legs[a.n].quaternion), K2 = new Q().copy(L).multiply(R.knees[a.n].quaternion); a.drop = new V3(0, -a.thigh, 0).applyQuaternion(L).y + new V3(0, -a.calf, 0).applyQuaternion(K2).y + a.thigh + a.calf + B['UpperLeg.' + a.k].position.clone().applyQuaternion(HQ_).y - B['UpperLeg.' + a.k].position.y;
      set('LowerLeg.' + a.k, K2); W[ix['LowerLeg.' + a.k]].multiply(a.shin); set('UpperLeg.' + a.k, L); W[ix['UpperLeg.' + a.k]].multiply(a.leg); K2.slerp(ID, A.flat || .55); set('Foot.' + a.k, K2); set('Toes.' + a.k, K2);
    }
    if (rq && rq.lo !== 0) { MB.forEach((n, b) => { if (low[b]) W[mi[b]].copy(cw[b]); }); for (const a of S) set('Toes.' + a.k, W[ix['Foot.' + a.k]]); B.Hips.position.copy(rest[ix.Hips]).add(hipAt); }
    root.position.y = rq && rq.lo !== 0 ? 0 : -Math.min(S[0].drop, S[1].drop) * root.scale.y; // 膝蓋彎曲時身體跟著下沉，腳才踩得到地
    if (R.tails && B.TailRoot) { // 馬尾：越尾端越慢跟上
      const a = R.tails[0] ? Math.max(-.3, R.tails[0].rotation.x) : 0; hair[0] += (a - hair[0]) * Math.min(1, dt * 14); hair[1] += (hair[0] - hair[1]) * Math.min(1, dt * 9); hair[2] += (hair[1] - hair[2]) * Math.min(1, dt * 7);
      const h = W[ix.TailRoot].copy(W[ix.Head]); h.slerp(ID, .25); ['TailUpper', 'TailMid', 'TailEnd'].forEach((n, i) => { t1.setFromAxisAngle(X, hair[i] * [.6, .95, 1.2][i]); W[ix[n]].copy(h).slerp(ID, .35 + i * .2).multiply(t1); });
    }
    if (R.tails && B.HairTop) { // 披在背後的長髮：上段跟著頭、下段貼著背，越尾端越慢跟上
      const a = R.tails[0] ? Math.max(-.12, Math.min(.5, R.tails[0].rotation.x)) : 0; hair[0] += (a - hair[0]) * Math.min(1, dt * 14); hair[1] += (hair[0] - hair[1]) * Math.min(1, dt * 9); hair[2] += (hair[1] - hair[2]) * Math.min(1, dt * 7);
      ['HairTop', 'HairMid', 'HairEnd'].forEach((n, i) => { t1.setFromAxisAngle(X, hair[i] * [.25, .5, .8][i]); W[ix[n]].copy(W[ix.Head]).slerp(W[ix.Chest], .35 + i * .3).multiply(t1); });
    }
    if (fade < 1) { fade = Math.min(1, fade + dt / fadeT); const e = fade * fade * (3 - 2 * fade); bones.forEach((b, i) => { t1.copy(from[i]).slerp(W[i], e); W[i].copy(t1); }); B.Hips.position.lerpVectors(hipFrom, t3.copy(B.Hips.position), e); root.position.y = y0 + (root.position.y - y0) * e; }
    bones.forEach((b, i) => last[i].copy(W[i])); yNow = root.position.y;
    if (A.tick) A.tick(dt);
    bones.forEach((b, i) => { if (par[i] < 0) b.quaternion.copy(W[i]); else b.quaternion.copy(t1.copy(W[par[i]]).invert()).multiply(W[i]); });
  }
  const up = R.g.updateMatrixWorld; R.g.updateMatrixWorld = function (f) { if (this.visible) pose(); up.call(this, f); };
  // 殘影：把當下姿勢凍結成一份獨立網格（extra = 手上的武器）
  A.snapshot = (mat, extra = []) => {
    const c = new THREE.Group(); mat.skinning = true; mat.side = THREE.FrontSide; mat.depthWrite = true; mat.color.multiplyScalar(.4); skel.update(); const sk = new THREE.Skeleton(bones, skel.boneInverses); sk.boneMatrices.set(skel.boneMatrices.subarray(0, sk.boneMatrices.length)); sk.update = () => {};
    for (const m of meshes) if (m.visible) { const s = new THREE.SkinnedMesh(m.geometry, mat); s.frustumCulled = false; s.bind(sk, new THREE.Matrix4()); c.add(s); }
    for (const w of extra.concat(A.extra || [])) if (w.visible) w.traverseVisible(x => { if (x.isMesh && !x.userData.outline) { const s = new THREE.Mesh(x.geometry, mat); s.matrixAutoUpdate = false; s.matrix.copy(x.matrixWorld); c.add(s); } });
    c.geometry = { dispose: () => sk.dispose() }; return c; // 特效結束時由 addFx 的清理一併釋放
  };
  // 腳要踩在哪：zL/zR 為兩腳前後位置、h 為重心下沉量，回傳各關節角度（腿長固定，兩腳都踩在地上）
  A.legs = (zL, zR, h) => S.map((a, i) => { const z = i ? zR : zL, H = a.thigh + a.calf - h, D = Math.min(Math.hypot(z, H), (a.thigh + a.calf) * .9995), al = Math.acos((a.thigh * a.thigh + D * D - a.calf * a.calf) / (2 * a.thigh * D)), be = Math.PI - Math.acos((a.thigh * a.thigh + a.calf * a.calf - D * D) / (2 * a.thigh * a.calf)); return [-(Math.atan2(z, H) + al), be]; });
  // 染色：idx = 貼圖分區（可為 null），key = 立體配件的材質群；hex 為 null 時還原
  A.dye = (idx, key, hex) => { if (A.dyeKit && idx !== null) A.dyeKit.set(idx, hex); for (const m of A.dyeMats[key] || []) { if (!m.userData.c0) m.userData.c0 = m.color.clone(); if (hex) m.color.set(hex).convertSRGBToLinear().multiplyScalar(.75); else m.color.copy(m.userData.c0); } };
  // 零件：slot 登記一個部位的做法，setPart 換上（第一次選到才建立，之後只切換顯示）
  const slots = {}; A.slot = (name, K, make) => { slots[name] = { K, make, made: {}, cur: null }; };
  A.setPart = (name, id) => { const s = slots[name]; if (!s || s.cur === id) return; if (!s.made[id]) { s.made[id] = s.make(id); s.K.finish(); } for (const k in s.made) s.made[k].groups.forEach(g => g.visible = k === id); if (name === 'wpn' && A.kind) { A.kind = A.tick = A.drawn = A.trailO = A.tipsO = A.extra = null; A.grips = A.grips0; } else if (name === 'wpn') A.grips0 = A.grips; if (s.made[id].on) s.made[id].on(); s.cur = id; if (name === 'wpn' && A.redraw) A.redraw(); };
  A.meshes = meshes; A.lines = lines; return A;
}
