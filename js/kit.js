/* 模型共用工具：斷面放樣、髮束、網格合併、描邊、臉部貼圖與人形骨架。要在各角色檔與 game.js 之前載入；
   函式在建立模型時才會用到 game.js 的共用工具（THREE、V3、TAU、toon、canvasTex…）。 */
/* 角色專用動漫材質：柔邊兩階明暗＋彩色陰影、邊緣光、頭髮環狀高光、金屬反光、布料皺褶、絲襪透光。
   以 MeshToonMaterial 為底改寫，所以蒙皮、霧、遊戲原本的燈光都照常有效。kind：sheet/cloth/skin/face/hair/metal/gloss/stock */
const NPR_KIND = { plain: 0, cloth: 1, skin: 2, hair: 3, metal: 4, gloss: 5, stock: 6, sheet: 7, face: 8 };
const NPR_SHADE = { plain: [.44, .42, .56], cloth: [.42, .41, .57], skin: [.86, .6, .57], hair: [.4, .38, .58], metal: [.42, .43, .56], gloss: [.36, .36, .5], stock: [.55, .45, .52], sheet: [.5, .48, .64], face: [.9, .68, .66] };
/* 染色：mask 的 R/G/B 各是一個染色區（mag 時 R+B 為第四區）。只換底色，保留原貼圖的皺褶明暗與白線。 */
function dyeKit(d) {
  const lin = v => Math.pow(v / 255, 2.2), im = new Image(), t = new THREE.Texture(im); t.flipY = false; t.anisotropy = 4; im.onload = () => { t.needsUpdate = true; }; im.src = d.map;
  const u = { uDyeMap: { value: t }, uDyeMag: { value: d.mag ? 1 : 0 }, uDyeC: { value: [0, 1, 2, 3].map(() => new V3()) }, uDyeB: { value: [0, 1, 2, 3].map(i => { const b = d.base[i] || [255, 255, 255]; return .2126 * lin(b[0]) + .7152 * lin(b[1]) + .0722 * lin(b[2]); }) }, uDyeOn: { value: [0, 0, 0, 0] } };
  const patch = s => { Object.assign(s.uniforms, u); s.fragmentShader = s.fragmentShader.replace('#include <map_pars_fragment>', `#include <map_pars_fragment>
      uniform sampler2D uDyeMap; uniform float uDyeMag; uniform vec3 uDyeC[4]; uniform float uDyeB[4]; uniform float uDyeOn[4]; float gDye = 0.;
      vec3 dyeOne(vec3 c, float l, float m, vec3 d, float b, float on) { return mix(c, d * min(1.3, pow(l / b, .8)), m * on); }`)
    .replace('#include <map_fragment>', `vec4 texelColor = mapTexelToLinear(texture2D(map, vUv)); { vec3 k = texture2D(uDyeMap, vUv).rgb, c = texelColor.rgb; float q = min(k.r, k.b) * uDyeMag, l = dot(c, vec3(.2126, .7152, .0722)); k.r -= q; k.b -= q; gDye = clamp(k.r + k.g + k.b + q, 0., 1.);
      c = dyeOne(c, l, k.r, uDyeC[0], uDyeB[0], uDyeOn[0]); c = dyeOne(c, l, k.g, uDyeC[1], uDyeB[1], uDyeOn[1]); c = dyeOne(c, l, k.b, uDyeC[2], uDyeB[2], uDyeOn[2]); c = dyeOne(c, l, q, uDyeC[3], uDyeB[3], uDyeOn[3]); texelColor.rgb = c; } diffuseColor *= texelColor;`); };
  return { patch, set(i, hex) { u.uDyeOn.value[i] = hex ? 1 : 0; if (hex) { const c = new THREE.Color(hex).convertSRGBToLinear(); u.uDyeC.value[i].set(c.r * .97 + .016, c.g * .97 + .016, c.b * .97 + .018); } } };
}
function nprMat(color, o = {}) {
  o = Object.assign({}, o); const kind = o.kind || 'plain', hi = new THREE.Color(o.hi === undefined ? 0x8f9cc8 : o.hi).convertSRGBToLinear(), sh = NPR_SHADE[kind], dye = o.dye; delete o.dye; delete o.kind; delete o.hi;
  const m = toon(color, o); m.extensions = { derivatives: true }; m.userData.kind = kind;
  m.onBeforeCompile = s => {
    if (dye) dye.patch(s);
    s.uniforms.uSh = { value: new V3(sh[0], sh[1], sh[2]) }; s.uniforms.uHi = { value: hi };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <gradientmap_pars_fragment>', `varying vec3 vObj; uniform vec3 uSh, uHi; vec3 gSh;
        vec3 getGradientIrradiance(vec3 n, vec3 l) { float d = dot(n, l) * .5 + .5, t = smoothstep(${kind === 'face' ? '.3, .62' : kind === 'skin' ? '.42, .58' : '.45, .56'}, d); vec3 c = mix(gSh, vec3(1.), t); return (c + vec3(.12, .015, .0) * t * (1. - t) * 4. * step(gSh.b, gSh.r)) * ${kind === 'face' || kind === 'skin' ? '.66' : kind === 'sheet' ? '.62' : '.74'}; }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        ${kind === 'cloth' || kind === 'gloss' ? `{ vec3 p = vObj * 26.; float h = sin(p.y * 1.1 + sin(p.x * 1.3 + p.z) * 1.6) * .5 + sin(p.y * 2.3 + p.x * 1.7 - p.z * 1.1 + 1.3) * .3; h *= ${kind === 'gloss' ? '.0009' : '.0022'};
          vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition), r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1); normal = normalize(abs(det) * normal - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2)); }` : ''}`)
      .replace('#include <lights_toon_fragment>', `#include <lights_toon_fragment>
        gSh = uSh; ${kind === 'sheet' ? 'float skn = smoothstep(.1, .26, diffuseColor.r - diffuseColor.b) * smoothstep(.45, .62, diffuseColor.r) * smoothstep(.28, .42, diffuseColor.g) * smoothstep(.2, .34, diffuseColor.b); gSh = mix(uSh, vec3(.86, .6, .57), skn' + (dye ? ' * (1. - gDye)' : '') + ');' : ''}`)
      .replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );', `{
        vec3 V = normalize(vViewPosition), N = normalize(normal), U = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz); float nv = clamp(dot(N, V), 0., 1.);
        ${kind === 'stock' ? 'float s = pow(nv, 1.4); outgoingLight = mix(outgoingLight * .38, outgoingLight * 1.1 + vec3(.1, .045, .035), s);' : ''}
        ${kind === 'metal' ? 'vec3 R = reflect(-V, N); float ry = dot(R, U), rx = R.x; float b = smoothstep(-.1, .12, ry) * .36 + smoothstep(.42, .5, ry + rx * .25) * .34 - smoothstep(-.45, -.2, ry) * (1. - smoothstep(-.18, -.05, ry)) * .25; outgoingLight = outgoingLight * (.55 + b) + vec3(.7, .8, 1.) * smoothstep(.72, .82, ry + rx * .2) * .16;' : ''}
        ${kind === 'gloss' ? 'vec3 H = normalize(V + normalize(U + vec3(.45, 0., .5))); float g = pow(clamp(dot(N, H), 0., 1.), 46.); outgoingLight += vec3(.75, .8, .95) * smoothstep(.25, .6, g) * .22;' : ''}
        ${kind === 'hair' ? `vec3 T = normalize(U - N * dot(U, N) + 1e-4), H = normalize(V + U * .62 + vec3(.18, 0., 0.)); float j = sin(vUv.x * 40.) * .018 + sin(vUv.x * 97. + 1.) * .012;
          float th = dot(T, H) + j - .1, a = pow(clamp(1. - th * th, 0., 1.), 60.), k = smoothstep(.0, .6, nv); outgoingLight += uHi * smoothstep(.3, .9, a) * k * .3 + uHi * a * k * .1;` : ''}
        ${kind === 'sheet' || kind === 'cloth' ? 'if (!gl_FrontFacing) outgoingLight *= .5;' : ''}
        float rim = smoothstep(.62, .8, 1. - nv) * smoothstep(-.25, .55, dot(N, normalize(U * .8 - vec3(.55, 0., 0.)))); outgoingLight += (diffuseColor.rgb * .8 + .06) * vec3(.62, .82, 1.15) * rim * ${{ face: '.0', skin: '.3', hair: '.5' }[kind] || '.6'};
        gl_FragColor = vec4( outgoingLight, diffuseColor.a ); }`);
  };
  m.customProgramCacheKey = () => 'npr-' + kind + (dye ? '-dye' : ''); return m;
}
let lineMat = null; const LINE_MAT = () => lineMat || (lineMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }));
function modelKit(TH = .005) {
  const PI = Math.PI;
  /* ---------- 幾何工具 ---------- */
  function build(rows, cols, at, uvAt) { // at(i,j) → [x,y,z]，i 繞一圈、j 往上
    const pos = [], uv = [], idx = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i <= cols; i++) { const p = at(i / cols, j); pos.push(p[0], p[1], p[2]); const t = uvAt(i / cols, j / (rows - 1), p); uv.push(t[0], t[1]); }
    const W = cols + 1;
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols; i++) { const a = j * W + i; idx.push(a, a + 1, a + W + 1, a, a + W + 1, a + W); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    g.computeVertexNormals(); smooth(g); return g;
  }
  function smooth(g) { // 同位置的頂點共用法線，接縫才不會裂開
    const p = g.attributes.position, n = g.attributes.normal, m = new Map(), key = i => Math.round(p.getX(i) * 5000) + ',' + Math.round(p.getY(i) * 5000) + ',' + Math.round(p.getZ(i) * 5000);
    for (let i = 0; i < p.count; i++) { const k = key(i), v = m.get(k) || [0, 0, 0]; v[0] += n.getX(i); v[1] += n.getY(i); v[2] += n.getZ(i); m.set(k, v); }
    for (let i = 0; i < p.count; i++) { const v = m.get(key(i)), l = Math.hypot(v[0], v[1], v[2]) || 1; n.setXYZ(i, v[0] / l, v[1] / l, v[2] / l); }
    return g;
  }
  // 斷面放樣：rings = [y, rx, rz, 中心x, 中心z]；a0~a1 為角度範圍（0 = 正前方，往 +x 轉）
  function loft(rings, o = {}) {
    const R = rings[0][0] > rings[rings.length - 1][0] ? rings.slice().reverse() : rings, a0 = o.a0 === undefined ? -PI : o.a0, a1 = o.a1 === undefined ? PI : o.a1, e = 2 / (o.p || 2);
    const pw = v => Math.sign(v) * Math.pow(Math.abs(v), e);
    return build(R.length, o.seg || 20, (u, j) => { const r = R[j], a = a0 + (a1 - a0) * u, k = o.mod ? o.mod(a, j / (R.length - 1)) : 1; return [(r[3] || 0) + pw(Math.sin(a)) * r[1] * k, r[0], (r[4] || 0) + pw(Math.cos(a)) * r[2] * k]; }, o.uv || ((u, v) => [u, v]));
  }
  // 髮束／緞帶：沿曲線掃出扁平斷面；w(t) 為半寬
  function strand(pts, w, th, out, seg = 8, rows = 12) {
    const c = new THREE.CatmullRomCurve3(pts.map(p => new V3(p[0], p[1], p[2]))), fr = [];
    for (let j = 0; j < rows; j++) {
      const t = j / (rows - 1), p = c.getPoint(t), tg = c.getTangent(t), o = out ? new V3(out[0], out[1], out[2]) : new V3(p.x, 0, p.z).normalize();
      const s = new V3().crossVectors(tg, o).normalize(); o.crossVectors(s, tg).normalize(); fr.push([p, s, o, w(t)]);
    }
    return build(rows, seg, (u, j) => { const f = fr[j], a = -PI + TAU * u, x = Math.sin(a) * f[3], z = Math.cos(a) * Math.min(th, f[3]); return [f[0].x + f[1].x * x + f[2].x * z, f[0].y + f[1].y * x + f[2].y * z, f[0].z + f[1].z * x + f[2].z * z]; }, (u, v) => [u, 1 - v]);
  }
  // 同一個關節、同一種材質合併成一個網格，描邊也合併，手機才跑得動
  const bags = [];
  function bag(parent) { const b = { parent, m: new Map() }; bags.push(b); return b; }
  function put(b, g, mat, o = {}) {
    if (!g.attributes.normal) g.computeVertexNormals();
    const M = new THREE.Matrix4().compose(new V3(o.x || 0, o.y || 0, o.z || 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0)), new V3(o.sx || 1, o.sy || 1, o.sz || 1));
    g.applyMatrix4(M); if (!b.m.has(mat)) b.m.set(mat, []); b.m.get(mat).push({ g, line: o.line !== 0, w: o.lineW, light: o.light });
  }
  const lineCol = m => { const c = new THREE.Color(m.map && m.userData.line === undefined ? 0x2a2630 : m.color.clone().convertLinearToSRGB()); if (m.userData.line !== undefined) c.set(m.userData.line); else c.multiplyScalar(m.map ? 1 : .32); return c.convertSRGBToLinear(); };
  function finish() {
    const join = (list, push0) => {
      const P_ = [], N_ = [], U_ = [], C_ = [];
      for (const it of list) {
        const push = push0 && it.w ? it.w : push0, g = it.g.index ? it.g.toNonIndexed() : it.g, p = g.attributes.position, n = g.attributes.normal, t = g.attributes.uv;
        for (let i = 0; i < p.count; i++) { P_.push(p.getX(i) + n.getX(i) * push, p.getY(i) + n.getY(i) * push, p.getZ(i) + n.getZ(i) * push); if (it.light && !push) N_.push(...it.light(p.getX(i), p.getY(i), p.getZ(i))); else N_.push(n.getX(i), n.getY(i), n.getZ(i)); U_.push(t.getX(i), t.getY(i)); if (push) C_.push(it.c.r, it.c.g, it.c.b); }
      }
      const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.Float32BufferAttribute(P_, 3)); r.setAttribute('normal', new THREE.Float32BufferAttribute(N_, 3)); r.setAttribute('uv', new THREE.Float32BufferAttribute(U_, 2)); if (push0) r.setAttribute('color', new THREE.Float32BufferAttribute(C_, 3)); return r;
    };
    for (const b of bags) {
      const line = [];
      for (const [mat, list] of b.m) { const m = new THREE.Mesh(join(list, 0), mat); m.castShadow = true; b.parent.add(m); for (const it of list) if (it.line) line.push({ g: smooth(it.g.clone()), c: lineCol(mat), w: it.w }); }
      if (line.length) { const o = new THREE.Mesh(join(line, TH), LINE_MAT()); o.userData.outline = true; b.parent.add(o); }
    }
    bags.length = 0; // 之後再加的零件另外收尾
  }
  const box = (w, h, d, r) => smooth(rbox(w, h, d, r || Math.min(w, h, d) * .25));
  const group = (parent, x, y, z) => { const p = new THREE.Group(); p.position.set(x, y, z); parent.add(p); return p; };


  const tx = (w, h, f) => { const t = canvasTex(w, h, f); t.anisotropy = 4; return t; };
  const poly = (g, c, pts) => { g.fillStyle = c; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill(); };
  const path = (g, c, w, pts) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); };
  const tm = (c, o) => { const m = nprMat(c, o); m.color.convertSRGBToLinear(); return m; };
  const cyl = (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n), sph = (r, a = 12, b = 9) => new THREE.SphereGeometry(r, a, b);

  /* 臉：x ±.12、y -.14~.10。五官座標照設定圖量（1 單位 = .00056），眼睛局部座標 +x 為外眼角、+y 往下。
     o = { skin, blush, iris:[上,中,下,底], rim, pupil, lash, brow, crease, mouth, sx, sy, tilt, browTilt, browW, male } */
  function faceTexture(o) {
    const S = 1024, U = .00056 / .24 * S, FX = x => (x / .24 + .5) * S, FY = y => (1 - (y + .14) / .24) * S;
    return tx(S, S, g => {
      g.fillStyle = o.skin; g.fillRect(0, 0, S, S); g.lineCap = g.lineJoin = 'round';
      const sh = g.createLinearGradient(0, FY(.012), 0, FY(-.026)); sh.addColorStop(0, o.shade || 'rgba(205,130,135,.5)'); sh.addColorStop(1, 'rgba(225,150,150,0)'); g.fillStyle = sh; g.fillRect(0, 0, S, FY(-.026)); // 瀏海落在額頭的影子
      for (const s of [-1, 1]) {
        const at = (x, y) => { g.setTransform(s * U, 0, 0, U, FX(s * x), FY(y)); };
        if (!o.male) { at(.05, -.068); g.scale(1, .5); const r = g.createRadialGradient(0, 0, 0, 0, 0, 42); r.addColorStop(0, o.blush || 'rgba(255,120,120,.3)'); r.addColorStop(1, 'rgba(255,120,120,0)'); g.fillStyle = r; g.fillRect(-50, -50, 100, 100); }
        at(o.ex || .0415, -.0395); g.rotate(-(o.tilt || 0)); g.scale((o.sx || 1.13) * .97, (o.sy || 1.2) * .93);
        // 眼白
        const white = () => { g.beginPath(); g.moveTo(-39, 11); g.bezierCurveTo(-34, -12, -14, -29, 6, -28); g.bezierCurveTo(28, -27, 43, -14, 46, -5); g.bezierCurveTo(42, 14, 28, 27, 4, 28); g.bezierCurveTo(-14, 28, -30, 22, -39, 11); g.closePath(); };
        g.save(); white(); g.fillStyle = '#fbf7f8'; g.fill(); g.clip();
        // 虹膜：上深下亮、外圈深色、底部月牙反光
        const gr = g.createLinearGradient(0, -32, 0, 32); gr.addColorStop(0, o.iris[0]); gr.addColorStop(.42, o.iris[1]); gr.addColorStop(.75, o.iris[2]); gr.addColorStop(1, o.iris[3]);
        g.fillStyle = gr; g.beginPath(); g.ellipse(1, 0, 25, 32, 0, 0, TAU); g.fill(); g.strokeStyle = o.rim; g.lineWidth = 3.4; g.stroke();
        for (let i = 0; i < 44; i++) { const a = i / 44 * TAU + (i % 3) * .03, r0 = 11 + (i % 4) * 2, r1 = 22 + (i % 3) * 3; g.strokeStyle = i % 2 ? 'rgba(255,255,255,.2)' : 'rgba(20,0,20,.2)'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(1 + Math.cos(a) * r0 * .8, Math.sin(a) * r0); g.lineTo(1 + Math.cos(a) * r1 * .8, Math.sin(a) * r1); g.stroke(); }
        g.fillStyle = o.iris[3]; g.globalAlpha = .8; g.beginPath(); g.ellipse(1, 17, 16, 10, 0, 0, TAU); g.fill(); g.globalAlpha = 1;
        g.fillStyle = o.pupil; g.beginPath(); g.ellipse(1, -2, 9, 13, 0, 0, TAU); g.fill();
        const top = g.createLinearGradient(0, -30, 0, -8); top.addColorStop(0, 'rgba(40,15,45,.6)'); top.addColorStop(1, 'rgba(40,15,45,0)'); g.fillStyle = top; g.fillRect(-50, -34, 110, 28); g.restore();
        // 高光固定在同一側，兩眼才像同一個光源
        g.fillStyle = '#fff'; g.beginPath(); g.ellipse(1 - s * 10, -12, 6.5, 8, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(1 + s * 11, 13, 3.8, 4.6, 0, 0, TAU); g.fill(); g.globalAlpha = .75; g.beginPath(); g.ellipse(1 + s * 7, -17, 2.4, 3, 0, 0, TAU); g.fill(); g.globalAlpha = 1;
        // 上睫毛：內細外粗，外眼角往上翹
        g.fillStyle = o.lash; g.beginPath(); g.moveTo(-45, 15); g.bezierCurveTo(-39, -14, -18, -37, 6, -37); g.bezierCurveTo(30, -37, 44, -28, o.male ? 56 : 64, o.male ? -20 : -27); g.bezierCurveTo(57, -17, 53, -10, 48, 3); g.bezierCurveTo(42, -12, 26, -24, 6, -25); g.bezierCurveTo(-14, -25, -31, -10, -45, 15); g.fill();
        if (!o.male) { g.beginPath(); g.moveTo(47, -12); g.quadraticCurveTo(58, -11, 66, -15); g.quadraticCurveTo(60, -4, 48, -1); g.fill(); }
        g.strokeStyle = o.crease || 'rgba(150,80,85,.75)'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(-26, -37); g.quadraticCurveTo(4, -52, 42, -39); g.stroke();
        g.strokeStyle = o.under || 'rgba(110,50,60,.8)'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(6, 30); g.quadraticCurveTo(30, 28, 44, 6); g.stroke();
        if (!o.male) for (const [x, y] of [[20, 29], [30, 25], [38, 18]]) { g.lineWidth = 1.8; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 5, y + 6); g.stroke(); }
        // 眉毛：兩端收尖
        const bt = o.browTilt || 0, bw = o.browW || 4; g.fillStyle = o.brow; g.beginPath(); g.moveTo(-36, -60 + bt); g.quadraticCurveTo(6, -74 - bw + bt * .2, 52, -62 - bt * .5); g.quadraticCurveTo(6, -70 + bw + bt * .2, -36, -60 + bt); g.fill();
      }
      { g.setTransform(U, 0, 0, U, FX(0), FY(-.06)); const n = g.createLinearGradient(2, 0, 17, 0); n.addColorStop(0, 'rgba(215,130,120,.3)'); n.addColorStop(1, 'rgba(215,130,120,0)'); g.fillStyle = n; g.beginPath(); g.moveTo(3, -40); g.quadraticCurveTo(9, 0, 5, 26); g.lineTo(18, 24); g.quadraticCurveTo(15, -10, 3, -40); g.fill(); }
      g.setTransform(U, 0, 0, U, FX(0), FY(-.1)); { const l = g.createRadialGradient(0, 2, 0, 0, 2, 17); l.addColorStop(0, o.lip || 'rgba(225,85,95,.62)'); l.addColorStop(1, 'rgba(225,95,100,0)'); g.fillStyle = l; g.beginPath(); g.ellipse(0, 3, 17, 9, 0, 0, TAU); g.fill(); }
      g.setTransform(U, 0, 0, U, FX(0), FY(-.074)); g.fillStyle = 'rgba(205,120,110,.6)'; g.beginPath(); g.moveTo(-1, -9); g.quadraticCurveTo(6, 0, 1, 8); g.quadraticCurveTo(-3, 3, -1, -9); g.fill();
      g.setTransform(U, 0, 0, U, FX(0), FY(-.098)); const w = o.male ? 22 : 16, sm = o.smile === undefined ? 4 : o.smile; g.strokeStyle = o.mouth || '#a3505a'; g.lineWidth = 2.8; g.beginPath(); g.moveTo(-w, 0); g.quadraticCurveTo(-w * .4, sm, 0, sm * .6); g.quadraticCurveTo(w * .4, sm, w, 0); g.stroke();
      g.strokeStyle = 'rgba(205,120,110,.45)'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(-6, 11); g.lineTo(6, 11); g.stroke();
    });
  }
  // 臉專用材質：兩階柔和明暗，不要像衣服那樣切出硬邊
  function faceMat(o) {
return tm(0xd8cbc7, { map: faceTexture(o), kind: 'face' });
  }
  // 頭型各高度：[y, 半寬, 前緣 z, 後緣 z]，下巴收尖、臉頰圓、眼窩略凹
  const HEAD = [[-.131, .003, .077, .062], [-.1275, .0145, .0835, .042], [-.119, .029, .088, .014], [-.107, .0435, .092, -.012], [-.091, .058, .095, -.038], [-.073, .0705, .0975, -.067], [-.055, .0795, .099, -.085], [-.035, .0865, .099, -.097], [-.012, .0915, .101, -.104], [.015, .0965, .104, -.107], [.045, .0965, .1035, -.108], [.075, .09, .096, -.102], [.105, .075, .078, -.085], [.13, .052, .054, -.062], [.143, .026, .024, -.035], [.148, .002, -.003, -.007]];
  function headMesh(b, face, skin, jaw = 1, ears = true, top = 1) { // top < 1：頭頂壓低，塞進既有的頭髮裡
    const N = 34, c = new THREE.CatmullRomCurve3(HEAD.map(r => new V3(r[0], r[1], r[2]))), c2 = new THREE.CatmullRomCurve3(HEAD.map(r => new V3(r[0], r[3], 0)));
    const R = []; for (let j = 0; j < N; j++) { const p = c.getPoint(j / (N - 1)), q = c2.getPoint(j / (N - 1)); R.push([p.x * (p.x > 0 ? top : 1), p.y * (p.x > .03 ? 1 - (1 - top) * .35 : 1) * (p.x < -.04 ? 1 + (jaw - 1) * Math.min(1, (-.04 - p.x) / .04) : 1), p.z, q.y]); }
    const g = build(N, 44, (u, j) => {
      const r = R[j], a = -PI + TAU * u, m = (r[2] + r[3]) / 2, h = (r[2] - r[3]) / 2, k = Math.cos(a), x = Math.sin(a) * r[1];
      const nose = .011 * Math.exp(-Math.pow(x / .0085, 2) - Math.pow((r[0] + .071) / (r[0] > -.071 ? .016 : .007), 2));
      return [x, r[0], m + Math.sign(k) * Math.pow(Math.abs(k), k > 0 ? .88 : 1) * h + (k > 0 ? nose : 0)];
    }, (u, v, p) => [p[0] / .24 + .5, (p[1] + .14) / .24]);
    // 臉的受光法線改用平滑的蛋形，避免鼻子嘴巴附近出現破碎陰影（描邊仍用真正的法線）
    put(b, g, face, { light: (x, y, z) => { const l = Math.hypot(x / .097, .35, (z + .02) / .12); return [x / .097 / l, .35 / l, (z + .02) / .12 / l]; }, lineW: .0021 });
    if (ears) for (const s of [-1, 1]) put(b, sph(.016, 12, 9), skin, { x: s * .09, y: -.042, z: -.008, sx: .5, sy: 1.5 });
  }
  const hairTex = (a, b, c, streak = 'rgba(150,155,190,.13)') => tx(256, 256, g => { const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, a); gr.addColorStop(.55, b); gr.addColorStop(1, c); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 64; i++) { g.fillStyle = i % 2 ? 'rgba(6,6,16,.22)' : streak; g.fillRect((i * 67) % 256, 0, 1 + i % 3, 256); } });
  // 動漫頭掛到模型的頭骨上；dy/dz 為頭骨原點到頭部中心的距離
  const mountHead = (C, FK, dy, dz) => { const h = group(C.bones.Head, 0, dy, dz); h.scale.setScalar(FK); return h; };
  /* 人形骨架：腿（含膝）、軀幹、頭、手臂（含肘）。d 為各關節高度 */
  function rig(def, d) {
    const g = new THREE.Group(), root = group(g, 0, 0, 0), tails = []; root.scale.setScalar(d.scale || 1);
    const tail = (p, x, y, z, base, k = 1) => { const t = group(p, x, y, z); t.userData.base = base; t.userData.k = k; tails.push(t); return t; };
    const hip = group(root, 0, d.hip, 0), torso = group(root, 0, d.torso, 0), head = group(torso, 0, d.head, d.headZ || .004), legs = [], knees = [], arms = [], spreads = [], elbows = [];
    for (const s of [-1, 1]) {
      const L = group(hip, s * d.legX, 0, 0); legs.push(L); knees.push(group(L, 0, -d.thigh, .004));
      const A = group(torso, s * d.armX, d.armY, d.armZ || -.004), T = group(A, 0, 0, 0); T.rotation.z = s * d.spread; arms.push(A); spreads.push(T); elbows.push(group(T, 0, -d.upper, 0));
    }
    const done = extra => {
      finish();
      const ring = new THREE.Mesh(new THREE.RingGeometry(.55, .62, 40), new THREE.MeshBasicMaterial({ color: def.color, transparent: true, opacity: .7, toneMapped: false }));
      ring.rotation.x = -PI / 2; ring.position.y = .03; ring.userData.ring = true; g.add(ring); extra.setDrawn(false); g.visible = false; scene.add(g);
      return Object.assign({ g, ring, hip, torso, head, tails, legL: legs[0], legR: legs[1], kneeL: knees[0], kneeR: knees[1], armL: arms[0], armR: arms[1], spL: spreads[0], spR: spreads[1], spread: d.spread, elbowL: elbows[0], elbowR: elbows[1], trail: makeTrail(def.color) }, extra);
    };
    return { g, root, tail, hip, torso, head, legs, knees, arms, spreads, elbows, done };
  }
  return { PI, build, smooth, loft, strand, bag, put, finish, box, group, tx, poly, path, tm, cyl, sph, faceTexture, faceMat, headMesh, hairTex, mountHead, rig };
}
