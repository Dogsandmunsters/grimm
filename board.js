/* The board: terrain rules, path-finding, and the three.js stage it is all shown on. */

/* ------------------------------------------------ terrain and path-finding ------------------------------------------------ */
const Land = (() => {
  const seg = (px, pz, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / l)); return Math.hypot(px - a[0] - t * dx, pz - a[1] - t * dz); };
  const poly = (x, z, p) => { let m = 1e9; for (let i = 1; i < p.length; i++) m = Math.min(m, seg(x, z, p[i - 1], p[i])); return m; };
  const wob = (x, z) => Math.sin(x * .37 + z * .21) * 1.1 + Math.sin(x * .13 - z * .43) * 1.3;
  const sea = (x, z) => z < 5.5 + wob(x, 9) * .8;
  const river = (x, z) => poly(x, z, RIVER) + wob(z, x) * .15;
  const bridge = (x, z) => BRIDGES.some(b => Math.hypot(x - b[0], z - b[1]) < b[2]) && ROADS.some(r => poly(x, z, r) < 2);
  const inForest = (x, z) => { const a = (x - 62) / 20.5, b = (z - 28) / 19; return a * a + b * b + wob(x, z) * .035 < 1; };
  const fpath = (x, z) => Math.min(poly(x, z, FPATH), poly(x, z, GLADE));
  const clearing = (x, z) => Math.hypot(x - 47, z - 24) < 5 || Math.hypot(x - 58.5, z - 29) < 4.6 || Math.hypot(x - 65.5, z - 15.5) < 3.4;
  const road = (x, z) => { let m = 1e9; for (const r of ROADS) m = Math.min(m, poly(x, z, r)); return m; };
  const plain = (x, z) => x < 31 + wob(x, z) && z < 54 + wob(z, x) && z > 7;
  const park = (x, z) => x > PARK.x0 && x < PARK.x1 && z > PARK.z0 && z < PARK.z1;
  const demesne = (x, z) => Math.hypot(x - HOME.x, z - HOME.z) < HOME.reach;
  const swood = (x, z) => Math.hypot((x - 12) / 11, (z - 93) / 10) < 1;

  // land.block: 1 = impassable. wall[]/thorn[] hold 1 + index of whatever stands in the cell.
  const land = { W: MW, H: MH, block: new Uint8Array(MW * MH), wall: new Uint8Array(MW * MH), thorn: new Uint8Array(MW * MH), mwall: new Uint8Array(MW * MH) };
  for (let z = 0; z < MH; z++) for (let x = 0; x < MW; x++) {
    const X = x + .5, Z = z + .5, i = z * MW + x; let b = 0;
    if (sea(X, Z)) b = 1;
    if (river(X, Z) < 2.1 && !bridge(X, Z)) b = 1;
    if (inForest(X, Z) && fpath(X, Z) > 2 && !clearing(X, Z)) b = 1;
    if (x < 1 || z < 1 || x > MW - 2 || z > MH - 2) b = 1;
    land.block[i] = b;
    THORNS.forEach((t, k) => { if (Math.hypot(X - t[0], Z - t[1]) < 3.1 && !b) land.thorn[i] = k + 1; });
    const dm = Math.hypot(X - MAG.x, Z - MAG.z); if (dm > MAG.r - .8 && dm < MAG.r + .8 && Math.hypot(X - MAG.gate.x, Z - MAG.gate.z) > 1.8) land.mwall[i] = 1;
  }
  // the clanhouse wall: 20 lengths, the first of which is the gate
  const WN = 20;
  for (let z = 0; z < MH; z++) for (let x = 0; x < MW; x++) {
    const X = x + .5 - HOME.x, Z = z + .5 - HOME.z, d = Math.hypot(X, Z);
    if (d > HOME.r - .9 && d < HOME.r + .75) { let k = Math.round(Math.atan2(Z, X) / (2 * Math.PI) * WN); land.wall[z * MW + x] = ((k + WN) % WN) + 1; land.block[z * MW + x] = 0; }
  }

  // the Afterlife: causeways over black water
  const AW = 74, AH = 42;
  const AP = [[[5, 21], [16, 21], [24, 11], [36, 8], [45, 15], [54, 22], [69, 21]], [[16, 21], [22, 33], [36, 35], [46, 30], [54, 22]]];
  const after = { W: AW, H: AH, block: new Uint8Array(AW * AH), ferry: new Uint8Array(AW * AH) };
  for (let z = 0; z < AH; z++) for (let x = 0; x < AW; x++) {
    const X = x + .5, Z = z + .5, d = Math.min(poly(X, Z, AP[0]), poly(X, Z, AP[1]));
    const isl = Math.hypot(X - 5, Z - 21) < 4.2 || Math.hypot(X - 36, Z - 8) < 3.8 || Math.hypot(X - 36, Z - 35) < 3.8 || Math.hypot(X - 54, Z - 22) < 3.6 || Math.hypot(X - 68, Z - 21) < 4;
    after.block[z * AW + x] = d < 1.7 || isl ? 0 : 1;
    if (X > 58.5 && X < 62.5) { after.block[z * AW + x] = d < 1.7 ? 0 : 1; after.ferry[z * AW + x] = 1; }
  }

  /* cost of stepping into a cell: 0 = cannot */
  const S = { walls: null, thorns: null, ferry: false };
  function cost(w, i, mode) {
    const m = w === 'land' ? land : after; if (m.block[i]) return 0;
    if (w === 'land') {
      if (land.thorn[i] && S.thorns[land.thorn[i] - 1].up) return 0;
      if (land.mwall[i]) return 0;
      const k = land.wall[i];
      if (k) { const s = S.walls[k - 1]; if (mode === 'us') return k === 1 || s.hp <= 0 ? 1 : 0; return s.hp <= 0 ? 1 : 4 + s.hp / 5; }
    } else if (after.ferry[i] && !S.ferry) return 0;
    return 1;
  }
  const N = MW * MH, g = new Float32Array(N), from = new Int32Array(N), mark = new Int32Array(N), heap = new Int32Array(N * 4), key = new Float32Array(N * 4); let run = 0;
  function nearest(w, x, z, mode, max = 14) {
    const m = w === 'land' ? land : after; x |= 0; z |= 0;
    for (let r = 0; r <= max; r++) { let best = -1, bd = 1e9; for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) { if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue; const X = x + dx, Z = z + dz; if (X < 0 || Z < 0 || X >= m.W || Z >= m.H) continue; const i = Z * m.W + X; if (cost(w, i, mode) > 0) { const d = dx * dx + dz * dz; if (d < bd) { bd = d; best = i; } } } if (best >= 0) return best; }
    return -1;
  }
  function path(w, x0, z0, x1, z1, mode) {
    const m = w === 'land' ? land : after, W = m.W, H = m.H; const s = nearest(w, x0, z0, mode), e = nearest(w, x1, z1, mode); if (s < 0 || e < 0) return null;
    run++; let n = 0; const ex = e % W, ez = e / W | 0;
    const h = i => { const dx = Math.abs(i % W - ex), dz = Math.abs((i / W | 0) - ez); return dx + dz - .586 * Math.min(dx, dz); };
    const push = (i, k) => { let c = n++; while (c > 0) { const p = (c - 1) >> 1; if (key[p] <= k) break; heap[c] = heap[p]; key[c] = key[p]; c = p; } heap[c] = i; key[c] = k; };
    const pop = () => { const r = heap[0]; n--; const i = heap[n], k = key[n]; let c = 0; for (;;) { let q = 2 * c + 1; if (q >= n) break; if (q + 1 < n && key[q + 1] < key[q]) q++; if (key[q] >= k) break; heap[c] = heap[q]; key[c] = key[q]; c = q; } heap[c] = i; key[c] = k; return r; };
    g[s] = 0; mark[s] = run; from[s] = -1; push(s, h(s)); let best = s, bh = h(s), it = 0;
    while (n > 0 && it++ < 26000) {
      const i = pop(); if (i === e) { best = e; break; } const hi = h(i); if (hi < bh) { bh = hi; best = i; }
      const x = i % W, z = i / W | 0;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue; const X = x + dx, Z = z + dz; if (X < 0 || Z < 0 || X >= W || Z >= H) continue; const j = Z * W + X, c = cost(w, j, mode); if (!c) continue;
        if (dx && dz && (!cost(w, z * W + X, mode) || !cost(w, Z * W + x, mode))) continue;
        const ng = g[i] + c * (dx && dz ? 1.414 : 1); if (mark[j] !== run || ng < g[j] - 1e-4) { g[j] = ng; mark[j] = run; from[j] = i; if (n < N * 4 - 2) push(j, ng + h(j)); }
      }
    }
    const out = []; for (let i = best; i >= 0; i = from[i]) out.push([i % W + .5, (i / W | 0) + .5]); out.reverse();
    if (best === e && cost(w, (z1 | 0) * W + (x1 | 0), mode) > 0) out[out.length - 1] = [x1, z1];
    if (mode === 'us' || w === 'after') { // pull the string tight
      const o = [out[0]]; let a = 0; while (a < out.length - 1) { let b = Math.min(out.length - 1, a + 26); while (b > a + 1 && !clear(w, out[a], out[b], mode)) b--; o.push(out[b]); a = b; } o.shift(); o.full = best === e; return o;
    }
    out.shift(); out.full = best === e; return out;
  }
  function clear(w, a, b, mode) { const m = w === 'land' ? land : after, d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(d * 2.5); for (let i = 1; i <= n; i++) { const x = a[0] + (b[0] - a[0]) * i / n, z = a[1] + (b[1] - a[1]) * i / n; if (cost(w, (z | 0) * m.W + (x | 0), mode) !== 1) return false; if (cost(w, ((z + .35) | 0) * m.W + (x | 0), mode) !== 1 || cost(w, ((z - .35) | 0) * m.W + (x | 0), mode) !== 1) return false; } return true; }
  const height = (x, z) => { const d = Math.hypot(x - 38.5, z - 64.8); return d < 4.6 ? 1.9 : d < 6.2 ? 1.9 * (6.2 - d) / 1.6 : 0; }; // the motte
  const stand = (x, z, r) => { for (let b = z - r - 1 | 0; b <= z + r + 1; b++) for (let a = x - r - 1 | 0; a <= x + r + 1; a++) if (Math.hypot(a + .5 - x, b + .5 - z) < r) land.block[b * MW + a] = 1; };
  return { height, stand, land, after, AP, AW, AH, WN, S, cost, path, nearest, poly, sea, river, bridge, inForest, fpath, clearing, road, plain, park, demesne, swood, wob };
})();

/* ------------------------------------------------ the stage ------------------------------------------------ */
const Board = (() => {
  const AX = 400; // the Afterlife is laid out well off the edge of the table
  let R, scene, cam, sunL, amb, lamps = [], ground, shader, mask, maskD, maskT, trees = [], uMesh = new Map(), wallM = [], houses = {}, thornM = [], props = [], sunS, sunString, snow, motes = [], fxs = [], backdrop, rings = [], ov, ox, balloonM, afterG, flakes;
  const view = { x: HOME.x, z: HOME.z, dist: 80, az: .5, el: .74, tx: HOME.x, tz: HOME.z, td: 66, taz: .5, world: 'land', dark: 0, snow: 0, tdark: 0, tsnow: 0, shake: 0 };
  const V = new THREE.Vector3(), ray = new THREE.Raycaster();
  const C = { day: new THREE.Color('#a9d3df'), dusk: new THREE.Color('#1c2a4e'), after: new THREE.Color('#0c0b12') };

  function tex(c, o = {}) { const t = new THREE.CanvasTexture(c); t.anisotropy = 4; if (o.rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; } t.minFilter = o.mip === false ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter; return t; }
  const mats = {};
  function cutMat(key, mode) {
    const k = key + mode; if (mats[k]) return mats[k];
    const t = tex(Art.sprite(key)[mode], { mip: true }); t.generateMipmaps = true;
    const m = new THREE.MeshLambertMaterial({ map: t, alphaTest: .5, side: THREE.DoubleSide });
    m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace(/\( gl_FrontFacing \) \? (\w+) : \w+/g, '$1'); }; // a figure facing left is lit like one facing right
    m.depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: t, alphaTest: .5, side: THREE.DoubleSide });
    return mats[k] = m;
  }
  const cutGeo = (() => { const g = new THREE.PlaneGeometry(1, Art.FH / Art.FW); g.translate(0, Art.FH / Art.FW / 2 - .045, 0); const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); return g; })();

  /* -------- the printed ground, plain and coloured -------- */
  function drawGround(plain) {
    const K = 16, c = Art.mk(MW * K, MH * K), x = c.getContext('2d'); let s = 99; const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
    x.fillStyle = '#f7f4e8'; x.fillRect(0, 0, c.width, c.height); x.scale(K, K); const INK = Art.INK;
    const tint = (test, cols, step = 1.5, a = .5, rad = 1.7) => { for (let z = -1; z < MH + 1; z += step) for (let X = -1; X < MW + 1; X += step) { const px = X + r() * step, pz = z + r() * step, q = r(), q2 = r(); if (!test(px, pz) || plain) continue; x.globalAlpha = a; x.fillStyle = cols[q * cols.length | 0]; x.beginPath(); x.ellipse(px, pz, rad * (.8 + q2 * .7), rad * (.6 + q * .6), q2 * 3, 0, 7); x.fill(); } x.globalAlpha = 1; };
    const L = Land, any = (a, b) => !L.sea(a, b);
    if (!plain) { x.fillStyle = '#bfd07c'; x.fillRect(0, 0, MW, MH); }
    tint(any, ['#c6d687', '#b5cc74', '#cfdb92', '#a9c56c'], 1.7, .45);
    tint(L.plain, ['#cdb98f', '#bfae8a', '#d8c79d', '#b4a78c'], 1.3, .6);
    tint((a, b) => L.inForest(a, b), ['#5f9560', '#4f8655', '#6fa368'], 1.2, .6);
    tint((a, b) => L.fpath(a, b) < 2.1 || L.clearing(a, b), ['#b7bd78', '#c5c487'], .8, .6, 1.1);
    tint(L.swood, ['#86ad62', '#7aa35b'], 1.4, .5);
    tint(L.park, ['#93c983', '#a6d48f'], 1.1, .55);
    if (!plain) for (let z = PARK.z0; z < PARK.z1; z += 4) { x.globalAlpha = .28; x.fillStyle = '#4f9c62'; x.fillRect(PARK.x0, z, PARK.x1 - PARK.x0, 2); } x.globalAlpha = 1;
    // fields
    const FIELDS = [[29, 80, 11, 8, '#e9bf3a'], [42, 81, 10, 8, '#a8b84a'], [54, 74, 9, 7, '#e9bf3a'], [54, 50, 8, 7, '#a8b84a']];
    for (const [fx, fz, w, h, col] of FIELDS) { x.save(); x.translate(fx + w / 2, fz + h / 2); x.rotate(.06); if (!plain) { x.globalAlpha = .8; x.fillStyle = col; x.fillRect(-w / 2, -h / 2, w, h); x.globalAlpha = 1; } x.strokeStyle = INK; x.lineWidth = .07; for (let i = 0; i <= h; i += .8) { x.beginPath(); x.moveTo(-w / 2, -h / 2 + i); x.lineTo(w / 2, -h / 2 + i); x.stroke(); } x.lineWidth = .13; x.strokeRect(-w / 2, -h / 2, w, h); x.restore(); }
    // roads
    const line = (p, w, col, dash) => { x.strokeStyle = col; x.lineWidth = w; x.lineCap = x.lineJoin = 'round'; x.setLineDash(dash || []); x.beginPath(); x.moveTo(...p[0]); for (let i = 1; i < p.length - 1; i++) x.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2); x.lineTo(...p[p.length - 1]); x.stroke(); x.setLineDash([]); };
    for (const p of ROADS) { line(p, 2.5, INK); } for (const p of ROADS) line(p, 2.24, plain ? '#f7f4e8' : '#ecd9a4'); for (const p of ROADS) { line(p, .1, INK, [.5, .9]); }
    for (const p of [FPATH, GLADE]) line(p, .12, INK, [.3, .8]);
    // yard inside the walls, and the motte
    x.beginPath(); x.arc(HOME.x, HOME.z, HOME.r, 0, 7); x.fillStyle = plain ? '#f7f4e8' : '#e3cf9c'; x.fill(); x.lineWidth = .15; x.strokeStyle = INK; x.stroke();
    x.beginPath(); x.arc(MAG.x, MAG.z, MAG.r, 0, 7); x.fillStyle = plain ? '#f7f4e8' : '#cfd3cf'; x.fill(); x.stroke();
    // water
    const water = plain ? '#f7f4e8' : '#6db4cc';
    line(RIVER, 5.2, INK); line(RIVER, 4.9, water); line(RIVER, 3.4, INK); line(RIVER, 3.26, water); line(RIVER, 1.6, INK, [2, 1.4]); line(RIVER, 1.48, water);
    x.beginPath(); x.moveTo(-1, -1); for (let i = 0; i <= MW + 1; i++) { let z = 9; while (z > 0 && !L.sea(i, z)) z -= .1; x.lineTo(i, z); } x.lineTo(MW + 1, -1); x.closePath(); x.fillStyle = water; x.fill(); x.lineWidth = .16; x.strokeStyle = INK; x.stroke();
    x.lineWidth = .07; for (let z = .5; z < 6; z += .7) { for (let i = 0; i < MW; i += 3) { if (L.sea(i, z + .6)) { x.beginPath(); x.moveTo(i, z); x.quadraticCurveTo(i + .7, z - .35, i + 1.4, z); x.stroke(); } } }
    // bridges
    for (const [bx, bz] of BRIDGES) { const a = bx === 86 ? -.1 : -.75; x.save(); x.translate(bx, bz); x.rotate(a); x.fillStyle = plain ? '#f7f4e8' : '#c08a4c'; x.fillRect(-3.4, -1.5, 6.8, 3); x.strokeStyle = INK; x.lineWidth = .16; x.strokeRect(-3.4, -1.5, 6.8, 3); x.lineWidth = .08; for (let i = -3; i < 3.4; i += .6) { x.beginPath(); x.moveTo(i, -1.5); x.lineTo(i, 1.5); x.stroke(); } x.restore(); }
    // engraver's marks
    x.strokeStyle = INK; x.globalAlpha = .55;
    for (let i = 0; i < 6400; i++) {
      const a = r() * MW, b = r() * MH, q = r(); if (L.sea(a, b) || L.river(a, b) < 2.7 || L.road(a, b) < 1.5 || Math.hypot(a - HOME.x, b - HOME.z) < HOME.r + .5 || Math.hypot(a - MAG.x, b - MAG.z) < MAG.r) continue; if (FIELDS.some(f => a > f[0] - .5 && a < f[0] + f[2] + .5 && b > f[1] - .5 && b < f[1] + f[3] + .5)) continue;
      x.lineWidth = .06; x.beginPath();
      if (L.plain(a, b)) { if (q < .72) { x.moveTo(a, b); x.lineTo(a + .5 + q, b); } else if (q < .97) { x.moveTo(a, b); x.lineTo(a + .3, b - .2); x.lineTo(a + .6, b); } else { x.moveTo(a, b); x.lineTo(a + .9, b + .4); x.moveTo(a + .9, b); x.lineTo(a, b + .4); } }
      else if (L.park(a, b)) { x.moveTo(a, b); x.lineTo(a, b - .22); }
      else if (L.inForest(a, b)) { x.moveTo(a, b); x.quadraticCurveTo(a + .2, b - .35, a + .4, b); x.quadraticCurveTo(a + .6, b - .35, a + .8, b); }
      else { x.moveTo(a, b); x.lineTo(a - .14, b - .45); x.moveTo(a + .12, b); x.lineTo(a + .12, b - .55); x.moveTo(a + .24, b); x.lineTo(a + .4, b - .42); }
      x.stroke();
    }
    x.globalAlpha = 1;
    // park pale
    x.lineWidth = .16; x.setLineDash([.9, .35]); x.strokeRect(PARK.x0, PARK.z0, PARK.x1 - PARK.x0, PARK.z1 - PARK.z0); x.setLineDash([]); x.lineWidth = .06; x.strokeRect(PARK.x0 - .5, PARK.z0 - .5, PARK.x1 - PARK.x0 + 1, PARK.z1 - PARK.z0 + 1);
    // names, engraved on the board as on any map
    const name = (t, a, b, size, rot = 0, sp = .25) => { x.save(); x.translate(a, b); x.rotate(rot); x.font = `600 ${size}px "Vollkorn", Georgia, serif`; x.textAlign = 'center'; const w = [...t].map(ch => x.measureText(ch).width + sp); let q = -w.reduce((m, n) => m + n, 0) / 2; x.lineWidth = .5; x.strokeStyle = plain ? '#f7f4e8' : 'rgba(255,253,243,.75)'; x.lineJoin = 'round'; [...t].forEach((ch, i) => { const ph = q + w[i] / 2; x.strokeText(ch, ph, 0); q += w[i]; }); q = -w.reduce((m, n) => m + n, 0) / 2; x.fillStyle = INK; [...t].forEach((ch, i) => { x.fillText(ch, q + w[i] / 2, 0); q += w[i]; }); x.restore(); };
    name('The Haunted Plain', 15, 30, 2.1, -.06); name('Royal Park', 109, 97.5, 2.2); name('The Forest of Thorns', 62, 49.6, 1.7, 0); name('The Sea', 40, 3.4, 1.8, 0, .7); name('Graveyard', GRAVES.x, GRAVES.z + 5.6, 1.1); name('Southern Wood', 13, 101.4, 1.5); name('Magpie Hall', MAG.x, MAG.z + 12.2, 1.7); name('The King’s Court', 117, 66, 1.4); name('Hazel Clanhouse', HOME.x - 2, HOME.z + 28.5, 1.8);
    x.lineWidth = .5; x.strokeStyle = INK; x.strokeRect(.3, .3, MW - .6, MH - .6); x.lineWidth = .12; x.strokeRect(1, 1, MW - 2, MH - 2);
    return c;
  }
  function drawAfter() {
    const K = 14, c = Art.mk(Land.AW * K, Land.AH * K), x = c.getContext('2d'); x.scale(K, K); x.fillStyle = '#15131d'; x.fillRect(0, 0, 90, 60);
    x.strokeStyle = '#e9ecf2'; x.globalAlpha = .28; x.lineWidth = .06; for (let z = 0; z < Land.AH; z += .7) { x.beginPath(); for (let i = 0; i < Land.AW; i += 1) x.lineTo(i, z + Math.sin(i * .5 + z * 2) * .18); x.stroke(); } x.globalAlpha = 1;
    for (const pass of [0, 1]) for (let z = 0; z < Land.AH; z++) for (let X = 0; X < Land.AW; X++) { const i = z * Land.AW + X; if (Land.after.block[i]) continue; const f = Land.after.ferry[i]; x.fillStyle = pass ? (f ? '#15131d' : '#d9dbe2') : '#ffffff'; const g = pass ? 0 : .3; if (!f || pass) x.fillRect(X - g, z - g, 1.02 + 2 * g, 1.02 + 2 * g); }
    x.strokeStyle = '#1b1824'; x.lineWidth = .07; let s = 5; const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; for (let i = 0; i < 2600; i++) { const a = r() * Land.AW, b = r() * Land.AH, k = (b | 0) * Land.AW + (a | 0); if (Land.after.block[k] || Land.after.ferry[k]) continue; x.globalAlpha = .5; x.beginPath(); x.moveTo(a, b); x.lineTo(a + .5, b - .25); x.stroke(); } x.globalAlpha = 1;
    x.fillStyle = '#e9ecf2'; x.font = '600 2px "Vollkorn", Georgia, serif'; x.textAlign = 'center'; x.fillText('The Afterlife', 13, 38); x.font = '600 1.2px "Vollkorn", Georgia, serif'; x.fillText('Ferry', 60.5, 26.4);
    return c;
  }

  /* -------- buildings: plain solids with engraved faces and inked edges -------- */
  const ftex = {};
  function face(kind, col) {
    const k = kind + col; if (ftex[k]) return ftex[k]; const c = Art.mk(256, 256), x = c.getContext('2d'); x.fillStyle = col; x.fillRect(0, 0, 256, 256); x.strokeStyle = Art.INK; x.lineWidth = 2.4; x.lineCap = 'round';
    if (kind === 'stone') for (let r = 0; r < 8; r++) { const y = r * 32; x.beginPath(); x.moveTo(0, y); x.lineTo(256, y); x.stroke(); for (let i = 0; i < 5; i++) { const X = i * 64 + (r % 2 ? 32 : 0); x.beginPath(); x.moveTo(X, y); x.lineTo(X, y + 32); x.stroke(); if ((i * 7 + r * 3) % 5 < 2) { x.globalAlpha = .4; x.lineWidth = 1.2; for (let h = 4; h < 28; h += 5) { x.beginPath(); x.moveTo(X + 6, y + h + 3); x.lineTo(X + 30, y + h); x.stroke(); } x.globalAlpha = 1; x.lineWidth = 2.4; } } }
    if (kind === 'timber') { x.fillStyle = '#8b5a2b'; for (const [a, b, w, h] of [[0, 0, 256, 16], [0, 120, 256, 14], [0, 240, 256, 16], [0, 0, 14, 256], [121, 0, 14, 256], [242, 0, 14, 256]]) { x.fillRect(a, b, w, h); x.strokeRect(a, b, w, h); } x.lineWidth = 12; x.strokeStyle = Art.INK; const dg = () => { x.beginPath(); x.moveTo(16, 120); x.lineTo(120, 18); x.moveTo(136, 18); x.lineTo(240, 120); x.stroke(); }; dg(); x.lineWidth = 8; x.strokeStyle = '#8b5a2b'; dg(); x.fillStyle = '#ffe9a8'; x.strokeStyle = Art.INK; x.lineWidth = 3; for (const X of [44, 164]) { x.fillRect(X, 158, 46, 54); x.strokeRect(X, 158, 46, 54); x.beginPath(); x.moveTo(X + 23, 158); x.lineTo(X + 23, 212); x.moveTo(X, 185); x.lineTo(X + 46, 185); x.stroke(); } }
    if (kind === 'tile') { x.lineWidth = 2; for (let r = 0; r < 10; r++) for (let i = -1; i < 9; i++) { x.beginPath(); x.arc(i * 32 + (r % 2 ? 16 : 0) + 16, r * 26, 16, 0, Math.PI); x.stroke(); } }
    if (kind === 'plank') for (let i = 0; i < 9; i++) { x.beginPath(); x.moveTo(i * 32, 0); x.lineTo(i * 32, 256); x.stroke(); x.globalAlpha = .4; x.beginPath(); x.moveTo(i * 32 + 12, 20 + i * 9); x.lineTo(i * 32 + 14, 150 + i * 8); x.stroke(); x.globalAlpha = 1; }
    if (kind === 'glass') { x.fillStyle = '#7fc3e0'; for (const X of [40, 150]) { x.beginPath(); x.moveTo(X, 220); x.lineTo(X, 110); x.arc(X + 33, 110, 33, Math.PI, 0); x.lineTo(X + 66, 220); x.closePath(); x.fill(); x.lineWidth = 5; x.stroke(); x.lineWidth = 3; x.beginPath(); x.moveTo(X + 33, 78); x.lineTo(X + 33, 220); x.moveTo(X, 150); x.lineTo(X + 66, 150); x.stroke(); } }
    if (kind === 'grass') { x.lineWidth = 1.6; for (let i = 0; i < 90; i++) { const X = (i * 53) % 256, y = (i * 97) % 256; x.beginPath(); x.moveTo(X, y); x.lineTo(X - 3, y - 10); x.moveTo(X + 4, y); x.lineTo(X + 7, y - 9); x.stroke(); } }
    const t = tex(c, { rep: 1 }); return ftex[k] = t;
  }
  const mc = {}, lineM = new THREE.LineBasicMaterial({ color: Art.INK });
  function mat(kind, col, rx = 1, ry = 1) { const k = [kind, col, rx, ry].join(); if (mc[k]) return mc[k]; const t = kind ? face(kind, col).clone() : null; if (t) { t.needsUpdate = true; t.repeat.set(rx, ry); } return mc[k] = new THREE.MeshLambertMaterial(t ? { map: t } : { color: col }); }
  function solid(g, geo, m, x, y, z, ry = 0) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = o.receiveShadow = true; o.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 28), lineM)); g.add(o); return o; }
  const box = (w, h, d) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(0, h / 2, 0); return g; };
  const cyl = (a, b, h, n) => { const g = new THREE.CylinderGeometry(a, b, h, n); g.translate(0, h / 2, 0); return g; };
  function gable(w, h, d, over = .4) { const s = new THREE.Shape(); s.moveTo(-w / 2 - over, 0); s.lineTo(0, h); s.lineTo(w / 2 + over, 0); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: d + over * 2, bevelEnabled: false }); g.translate(0, 0, -d / 2 - over); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * .25, uv.getY(i) * .25); return g; }
  const flag = (g, x, y, z, col) => { solid(g, cyl(.06, .06, 2.4, 6), mat(null, '#8b5a2b'), x, y, z); const s = new THREE.Mesh(new THREE.PlaneGeometry(1.5, .8), new THREE.MeshLambertMaterial({ color: col, side: THREE.DoubleSide })); s.position.set(x + .78, y + 1.95, z); s.castShadow = true; s.userData.flag = 1; g.add(s); };

  function house(kind, lvl, mag) {
    const g = new THREE.Group(), st = mag ? '#c9ccd2' : '#d8d3c4', r = mag ? '#2c5f8a' : null;
    if (kind === 'lord') {
      const h = 2.6 + lvl * .7; solid(g, box(5.4, h, 4.4), mat('stone', st, 1.4, 1), 0, 0, 0); for (let i = -2; i <= 2; i++) { solid(g, box(.7, .6, .5), mat('stone', st), i * 1.16, h, 1.95); solid(g, box(.7, .6, .5), mat('stone', st), i * 1.16, h, -1.95); }
      solid(g, box(1.3, 1.9, .2), mat('plank', '#8b5a2b'), 0, 0, 2.25); if (lvl > 1) solid(g, cyl(1.2, 1.3, h + 2, 10), mat('stone', st, 2, 1), -2.7, 0, 2.2); if (lvl > 1) solid(g, new THREE.ConeGeometry(1.5, 1.8, 10).translate(0, .9, 0), mat('tile', r || '#c22433', 2, 1), -2.7, h + 2, 2.2); if (lvl > 2) { solid(g, cyl(1.2, 1.3, h + 2.6, 10), mat('stone', st, 2, 1), 2.7, 0, 2.2); solid(g, new THREE.ConeGeometry(1.5, 1.8, 10).translate(0, .9, 0), mat('tile', r || '#c22433', 2, 1), 2.7, h + 2.6, 2.2); }
      flag(g, 0, h, 0, r || '#c22433');
    } else if (kind === 'lady') {
      const w = 5 + lvl * .7, d = 4.6; solid(g, box(w, 3, d), mat('timber', '#f6efda', 1.4, 1), 0, 0, 0); solid(g, gable(d, 2.8, w), mat('tile', r || '#b5442e', 1, 1), 0, 3, 0, Math.PI / 2); solid(g, box(.8, 2.6, .8), mat('stone', st), w * .28, 4.2, .8);
      if (lvl > 1) { solid(g, box(3, 2.4, 3.2), mat('timber', '#f6efda'), -w * .3, 0, 3); solid(g, gable(3, 1.9, 3.2), mat('tile', r || '#b5442e'), -w * .3, 2.4, 3); } if (lvl > 2) { solid(g, box(2.4, 5.4, 2.4), mat('timber', '#f6efda'), w * .42, 0, 2.6); solid(g, new THREE.ConeGeometry(2, 2.4, 4).rotateY(Math.PI / 4).translate(0, 1.2, 0), mat('tile', r || '#b5442e'), w * .42, 5.4, 2.6); }
    } else if (kind === 'priest') {
      solid(g, box(3.6, 3, 5.6), mat('glass', '#eee8d8', 1, 1), 0, 0, 0); solid(g, gable(3.6, 2.4, 5.6, .3), mat('tile', r || '#7d8894'), 0, 3, 0); const th = 4.4 + lvl * 1.1; solid(g, box(2.2, th, 2.2), mat('stone', '#eee8d8', 1, 2), 0, 0, 3.4); solid(g, new THREE.ConeGeometry(1.8, 3.4 + lvl * .5, 4).rotateY(Math.PI / 4).translate(0, (3.4 + lvl * .5) / 2, 0), mat('tile', r || '#7d8894'), 0, th, 3.4); solid(g, box(.14, 1.1, .14), mat(null, '#f3c22c'), 0, th + 3.4 + lvl * .5 - .2, 3.4); solid(g, box(.7, .14, .14), mat(null, '#f3c22c'), 0, th + 3.4 + lvl * .5 + .35, 3.4);
    } else if (kind === 'wizard') {
      const h = 5 + lvl * 1.7; solid(g, cyl(1.5, 2, h, 9), mat('stone', mag ? '#b9bfcc' : '#cfd3e0', 3, 2), 0, 0, 0); solid(g, cyl(2.1, 1.6, 1.4, 9), mat('timber', '#f6efda', 3, 1), 0, h, 0); solid(g, new THREE.ConeGeometry(2.5, 3.4, 9).translate(0, 1.7, 0), mat('tile', '#24599a', 3, 1), 0, h + 1.4, 0); const orb = solid(g, new THREE.SphereGeometry(.4, 10, 8), mat(null, '#f3c22c'), 0, h + 5, 0); orb.userData.orb = 1; if (lvl > 1) { solid(g, cyl(.8, .9, h * .62, 7), mat('stone', '#cfd3e0', 2, 1), 2.2, 0, .8); solid(g, new THREE.ConeGeometry(1.1, 1.8, 7).translate(0, .9, 0), mat('tile', '#24599a', 2, 1), 2.2, h * .62, .8); }
    } else if (kind === 'watch') {
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) solid(g, box(.24, 6, .24), mat('plank', '#a8743a'), a, 0, b); solid(g, box(3, .3, 3), mat('plank', '#a8743a'), 0, 5.6, 0); solid(g, box(2.4, .2, 2.4), mat('plank', '#a8743a'), 0, 2.6, 0); solid(g, new THREE.ConeGeometry(2.2, 1.6, 4).rotateY(Math.PI / 4).translate(0, .8, 0), mat('tile', '#b5442e'), 0, 8, 0); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) solid(g, box(.16, 2.2, .16), mat('plank', '#a8743a'), a, 5.8, b);
    } else if (kind === 'naphtha') {
      solid(g, cyl(1.5, 1.8, 4.6, 8), mat('stone', st, 2, 1), 0, 0, 0); solid(g, cyl(1.9, 1.6, .7, 8), mat('stone', st, 2, 1), 0, 4.6, 0); const b = solid(g, cyl(.24, .42, 2.4, 8), mat(null, '#d99a10'), 0, 5.6, 0); b.rotation.z = -1.2;
    } else if (kind === 'bone') {
      for (let i = 0; i < lvl; i++) solid(g, cyl(2.1 - i * .3, 2.5 - i * .3, 2.4, 7), mat('stone', '#e8e6d0', 2, 1), 0, i * 2.4, 0, i * .4); if (lvl > 3) { solid(g, new THREE.ConeGeometry(2, 3, 7).translate(0, 1.5, 0), mat('tile', '#4b3d5e'), 0, lvl * 2.4, 0); }
    }
    return g;
  }
  const HOUSEAT = { lord: [45.6, 59.6, 2.6], lady: [38.5, 64.8, .25], priest: [33.6, 72.2, .9], wizard: [31.8, 60.4, .6], watch: [47.2, 72.6, .4], naphtha: [52.6, 70.6, 0] };
  const MAGAT = { lord: [114, 18.4, .5], lady: [111, 23, -.5], priest: [107.4, 27, .4], wizard: [107.6, 17, .3] };
  for (const [k, r] of [['lord', 2.9], ['lady', 2.9], ['priest', 2.9], ['wizard', 2.1]]) { Land.stand(HOUSEAT[k][0], HOUSEAT[k][1], r); Land.stand(MAGAT[k][0], MAGAT[k][1], r * .75); } Land.stand(BONETOWER.x, BONETOWER.z, 2.3);
  function setHouse(k, lvl) { if (houses[k]) scene.remove(houses[k]); houses[k] = null; if (!lvl) return; const g = house(k, lvl), a = k === 'bone' ? [BONETOWER.x, BONETOWER.z, 0] : HOUSEAT[k]; g.position.set(a[0], k === 'lady' ? 1.9 : 0, a[1]); g.rotation.y = a[2]; g.userData.t = 0; scene.add(g); houses[k] = g; }

  /* -------- set up -------- */
  function init(canvas, overlay) {
    ov = overlay; ox = ov.getContext('2d');
    R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); R.setPixelRatio(Math.min(2, devicePixelRatio || 1)); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap;
    scene = new THREE.Scene(); scene.background = C.day.clone(); cam = new THREE.PerspectiveCamera(26, 1, 5, 700);
    amb = new THREE.HemisphereLight('#ffffff', '#d9d2c0', .62); scene.add(amb);
    sunL = new THREE.DirectionalLight('#fff3d6', .62); sunL.castShadow = true; sunL.shadow.mapSize.set(2048, 2048); sunL.shadow.bias = -.0012; const sc = sunL.shadow.camera; sc.near = 10; sc.far = 260; scene.add(sunL, sunL.target);
    for (let i = 0; i < 4; i++) { const l = new THREE.PointLight('#ffc36a', 0, 26, 1.6); l.position.set(0, 4, 0); scene.add(l); lamps.push(l); }
    // ground
    maskD = new Uint8Array(MW * MH); maskT = new Uint8Array(MW * MH); mask = new THREE.DataTexture(maskD, MW, MH, THREE.LuminanceFormat); mask.magFilter = mask.minFilter = THREE.LinearFilter; mask.needsUpdate = true;
    const col = tex(drawGround(false)), pl = tex(drawGround(true)); const gm = new THREE.MeshPhongMaterial({ map: col, shininess: 0, specular: 0 });
    gm.onBeforeCompile = s => { s.uniforms.plainMap = { value: pl }; s.uniforms.maskMap = { value: mask }; s.uniforms.snow = { value: 0 }; shader = s; s.fragmentShader = 'uniform sampler2D plainMap,maskMap;uniform float snow;\n' + s.fragmentShader.replace('#include <map_fragment>', `vec4 a=texture2D(map,vUv),b=texture2D(plainMap,vUv);float n=fract(sin(dot(floor(vUv*vec2(512.,416.)),vec2(12.9,78.2)))*43758.5);float m=smoothstep(.25,.75,texture2D(maskMap,vec2(vUv.x,1.-vUv.y)).r+(n-.5)*.12);vec3 k=mix(b.rgb,a.rgb,m);float lum=dot(a.rgb,vec3(.33));k=mix(k,mix(vec3(.90,.94,1.),k*vec3(.9,.95,1.05),smoothstep(.75,.2,lum)),snow*(.62+.38*n)*m);diffuseColor*=vec4(k,1.);`); };
    ground = new THREE.Mesh(new THREE.PlaneGeometry(MW, MH).rotateX(-Math.PI / 2), gm); ground.position.set(MW / 2, 0, MH / 2); ground.receiveShadow = true; scene.add(ground);
    // the board's edge and the table
    const g = new THREE.Group(); solid(g, box(MW + 5, 2.6, MH + 5), mat(null, '#a81f2d'), MW / 2, -2.64, MH / 2); solid(g, box(MW + 8, 1.4, MH + 8), mat(null, '#f3c22c'), MW / 2, -4, MH / 2); scene.add(g);
    // backdrop
    const bc = Art.mk(2048, 420), b = bc.getContext('2d'); const sky = b.createLinearGradient(0, 0, 0, 420); sky.addColorStop(0, '#5fa9c9'); sky.addColorStop(.7, '#f4dfae'); b.fillStyle = sky; b.fillRect(0, 0, 2048, 420); b.strokeStyle = Art.INK; b.globalAlpha = .35; for (let y = 6; y < 300; y += 8) { b.lineWidth = 1.6 - y / 260; b.beginPath(); b.moveTo(0, y); b.lineTo(2048, y); b.stroke(); } b.globalAlpha = 1;
    const cloud = (x, y, s) => { b.fillStyle = '#fff'; b.lineWidth = 3; b.beginPath(); b.moveTo(x, y); b.bezierCurveTo(x - 10 * s, y - 40 * s, x + 50 * s, y - 60 * s, x + 70 * s, y - 30 * s); b.bezierCurveTo(x + 100 * s, y - 70 * s, x + 170 * s, y - 50 * s, x + 160 * s, y - 20 * s); b.bezierCurveTo(x + 200 * s, y - 20 * s, x + 200 * s, y, x + 180 * s, y); b.closePath(); b.fill(); b.stroke(); }; cloud(180, 120, 1.2); cloud(760, 90, 1); cloud(1320, 140, 1.4); cloud(1740, 90, .9);
    const hills = (y, a, col, s) => { b.fillStyle = col; b.beginPath(); b.moveTo(0, 420); let q = s; for (let x = 0; x <= 2048; x += 64) { q = (q * 16807) % 2147483647; b.lineTo(x, y - (q % 100) / 100 * a); } b.lineTo(2048, 420); b.closePath(); b.fill(); b.lineWidth = 3; b.stroke(); }; hills(290, 150, '#8fa9c4', 77); hills(330, 90, '#6f98a4', 21); hills(372, 40, '#5e9c94', 9); b.fillStyle = '#6db4cc'; b.fillRect(0, 372, 2048, 50); for (let y = 378; y < 420; y += 7) { b.lineWidth = 1.4; b.beginPath(); b.moveTo(0, y); b.lineTo(2048, y); b.stroke(); }
    backdrop = new THREE.Mesh(new THREE.PlaneGeometry(MW + 4, 27), new THREE.MeshLambertMaterial({ map: tex(bc), side: THREE.DoubleSide })); const bn = backdrop.geometry.attributes.normal; for (let i = 0; i < 4; i++) bn.setXYZ(i, 0, 1, 0); backdrop.position.set(MW / 2, 13, -1.4); scene.add(backdrop); for (const o of [solid(g, box(1.6, 30, 1.6), mat(null, '#a81f2d'), -1.6, -2, -1.6), solid(g, box(1.6, 30, 1.6), mat(null, '#a81f2d'), MW + 1.6, -2, -1.6), solid(g, box(MW + 6, 1.8, 1.8), mat(null, '#f3c22c'), MW / 2, 27, -1.6)]) o.castShadow = false;
    // the sun on its string
    sunS = new THREE.Mesh(new THREE.CircleGeometry(4.6, 40), new THREE.MeshBasicMaterial({ map: tex(Art.sun()), transparent: true, alphaTest: .1, side: THREE.DoubleSide })); sunS.position.set(92, 21, -.2); scene.add(sunS);
    sunString = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(92, 27, -.2), new THREE.Vector3(92, 25.2, -.2)]), lineM); scene.add(sunString);
    // motte
    const mo = solid(scene, cyl(4.6, 6.2, 1.9, 22), mat('grass', '#a5bd62', 6, 1), HOUSEAT.lady[0], 0, HOUSEAT.lady[1]); mo.receiveShadow = true;
    // walls
    for (let k = 0; k < Land.WN; k++) { const a = k / Land.WN * 2 * Math.PI, w = 2 * HOME.r * Math.tan(Math.PI / Land.WN) + .1, gr = new THREE.Group(); if (k === 0) { solid(gr, box(1.5, 4.4, 1.5), mat('stone', '#d8d3c4'), 0, 0, -1.9); solid(gr, box(1.5, 4.4, 1.5), mat('stone', '#d8d3c4'), 0, 0, 1.9); solid(gr, box(1.1, 1, 2.6), mat('stone', '#d8d3c4'), 0, 3.2, 0); flag(gr, 0, 4.2, 0, '#c22433'); } else { solid(gr, box(.8, 2.5, w), mat('stone', '#d8d3c4', 1, .7), 0, 0, 0); for (const q of [-.36, 0, .36]) solid(gr, box(.9, .5, .7), mat('stone', '#d8d3c4', .4, .3), 0, 2.5, q * w); } gr.position.set(HOME.x + Math.cos(a) * HOME.r, 0, HOME.z + Math.sin(a) * HOME.r); gr.rotation.y = -a; scene.add(gr); wallM.push(gr); }
    // the Magpies' hall
    const N = 16; for (let k = 0; k < N; k++) { const a = k / N * 2 * Math.PI + Math.PI, w = 2 * MAG.r * Math.tan(Math.PI / N) + .1; const gr = new THREE.Group(); if (k === 0) { solid(gr, box(1.3, 4, 1.3), mat('stone', '#aab0bd'), 0, 0, -1.9); solid(gr, box(1.3, 4, 1.3), mat('stone', '#aab0bd'), 0, 0, 1.9); flag(gr, 0, 4, 1.9, '#2c5f8a'); } else solid(gr, box(.8, 2.5, w), mat('stone', '#aab0bd', 1, .7), 0, 0, 0); gr.position.set(MAG.x + Math.cos(a) * MAG.r, 0, MAG.z + Math.sin(a) * MAG.r); gr.rotation.y = -a; scene.add(gr); }
    for (const k in MAGAT) { const h = house(k, 2, true), a = MAGAT[k]; h.scale.setScalar(.82); h.position.set(a[0], 0, a[1]); h.rotation.y = a[2]; scene.add(h); }
    plant();
    // the Afterlife's board
    afterG = new THREE.Group(); const am = new THREE.Mesh(new THREE.PlaneGeometry(Land.AW, Land.AH).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex(drawAfter()) })); am.position.set(AX + Land.AW / 2, 0, Land.AH / 2); afterG.add(am); solid(afterG, box(Land.AW + 3, 2, Land.AH + 3), mat(null, '#2b2735'), AX + Land.AW / 2, -2.05, Land.AH / 2); scene.add(afterG);
    // snow
    const fg = new THREE.BufferGeometry(), n = 1400, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p[i * 3] = Math.random() * 90; p[i * 3 + 1] = Math.random() * 34; p[i * 3 + 2] = Math.random() * 90; } fg.setAttribute('position', new THREE.BufferAttribute(p, 3)); flakes = new THREE.Points(fg, new THREE.PointsMaterial({ color: '#ffffff', size: .34, transparent: true, opacity: 0 })); flakes.frustumCulled = false; scene.add(flakes);
    for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(new THREE.RingGeometry(.82, 1.06, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#c22433', transparent: true, depthWrite: false })); m.position.y = .06; m.visible = false; scene.add(m); rings.push(m); }
    resize();
  }

  /* scenery cut-outs, two instanced sets each: plain where unexplored, coloured where known */
  function plant() {
    let s = 31; const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646, L = Land, set = {}; const add = (k, x, z, h) => (set[k] = set[k] || []).push({ x, z, h, f: r() < .5 ? -1 : 1 });
    const pts = []; const far = (x, z, d) => pts.every(p => Math.hypot(p[0] - x, p[1] - z) > d);
    for (let i = 0; i < 5200; i++) {
      const x = r() * MW, z = r() * MH, q = r(); if (L.sea(x, z) || L.river(x, z) < 3 || L.road(x, z) < 2.4 || Math.hypot(x - HOME.x, z - HOME.z) < HOME.r + 2 || Math.hypot(x - MAG.x, z - MAG.z) < MAG.r + 2) continue;
      if (L.inForest(x, z)) { if (L.fpath(x, z) < 2.6 || (Math.hypot(x - 47, z - 24) < 5.6) || Math.hypot(x - 58.5, z - 29) < 5.2 || Math.hypot(x - 65.5, z - 15.5) < 4 || !far(x, z, 2.1)) continue; add(q < .56 ? 'fir' : q < .8 ? 'oak' : q < .92 ? 'autumn' : 'thorn', x, z, 5.4 + r() * 2.4); pts.push([x, z]); }
      else if (L.swood(x, z)) { if (!far(x, z, 2.9) || Math.hypot(x - WELL.x, z - WELL.z) < 3.4) continue; add(q < .5 ? 'birch' : 'autumn', x, z, 5 + r() * 2); pts.push([x, z]); }
      else if (L.plain(x, z)) { if (q > .16 || !far(x, z, 4) || Math.hypot(x - BONETOWER.x, z - BONETOWER.z) < 5 || Math.hypot(x - GRAVES.x, z - GRAVES.z) < 5 || Math.hypot(x - BARROW.x, z - BARROW.z) < 5) continue; add('dead', x, z, 4 + r() * 1.6); pts.push([x, z]); }
      else if (L.park(x, z)) continue;
      else { if (q > .16 || !far(x, z, 4.4) || (L.demesne(x, z) && q > .05)) continue; add(q < .06 ? 'oak' : q < .1 ? 'birch' : 'fir', x, z, 4.8 + r() * 2); pts.push([x, z]); }
    }
    for (let x = PARK.x0 + 3; x < PARK.x1; x += 6) for (const z of [PARK.z0 + 2, PARK.z1 - 5]) add('topiary', x, z, 4.4); for (let z = PARK.z0 + 8; z < PARK.z1 - 7; z += 6) for (const x of [PARK.x0 + 2, PARK.x1 - 2]) add('topiary', x, z, 4.4);
    for (const [x, z, w, h] of [[29, 80, 11, 8], [54, 74, 9, 7]]) for (let a = 1; a < w; a += 2) for (let b = 1.4; b < h; b += 2.2) add('crop', x + a, z + b, 2.3);
    add('haystack', 44, 84, 3); add('haystack', 49, 86.5, 3.4); add('haystack', 56, 54, 3); add('seam', 21, 76, 5); add('seam', 18, 72, 4.4); add('seam', 24, 80, 4.2);
    for (let i = 0; i < 11; i++) add(i % 3 ? 'grave' : 'cross', GRAVES.x - 4 + (i % 4) * 2.7, GRAVES.z - 3 + (i / 4 | 0) * 2.6, 3); add('barrow', BARROW.x, BARROW.z - 2, 7); add('well', WELL.x, WELL.z, 4.4); add('folly', 108, 86, 7.5); add('pavilion', COURT.x, COURT.z - 1.5, 9); add('pavilion', COURT.x + 5, COURT.z + 1.5, 6); add('tent', 61.5, 26.6, 3.2); add('tent', 55, 31.8, 3);
    for (const k in set) { const o = { list: set[k] }; for (const mode of ['col', 'plain']) { const m = cutMat(k, mode), im = new THREE.InstancedMesh(cutGeo, m, set[k].length); im.customDepthMaterial = m.depth; im.castShadow = true; im.frustumCulled = false; scene.add(im); o[mode] = im; } trees.push(o); }
  }
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler(), SC = new THREE.Vector3(); let treeAz = 99, treeDirty = true;
  function lean(az) { EU.set(-.2, az, 0, 'YXZ'); return EU; }
  /* anything standing between the camera and someone who matters is folded down to a stump */
  let focus = []; const inWay = t => { const sx = Math.sin(view.az), sz = Math.cos(view.az); for (const f of focus) { const dx = t.x - f.x, dz = t.z - f.z, a = dx * sx + dz * sz; if (a > .4 && a < t.h * 1.15 + 1 && Math.abs(dx * sz - dz * sx) < t.h * .36 + 1) return true; } return false; };
  function placeTrees() { for (const o of trees) { o.list.forEach((t, i) => { const to = focus.length && inWay(t) ? .3 : 1; t.s = t.s === undefined ? 1 : Math.abs(to - t.s) < .02 ? to : t.s + (to - t.s) * .35; const known = maskD[(t.z | 0) * MW + (t.x | 0)] > 120, w = t.h * Art.FW / Art.FH * (.35 + .65 * t.s); Q.setFromEuler(lean(view.az)); for (const mode of ['col', 'plain']) { const on = known === (mode === 'col'); SC.set(on ? w * t.f : 0, on ? w : 0, on ? w : 0); V.set(t.x, 0, t.z); M4.compose(V, Q, SC); o[mode].setMatrixAt(i, M4); } }); o.col.instanceMatrix.needsUpdate = o.plain.instanceMatrix.needsUpdate = true; } treeAz = view.az; treeDirty = false; }

  /* -------- exploring -------- */
  function reveal(x, z, r) { const x0 = Math.max(0, x - r | 0), x1 = Math.min(MW - 1, x + r + 1 | 0), z0 = Math.max(0, z - r | 0), z1 = Math.min(MH - 1, z + r + 1 | 0); for (let b = z0; b <= z1; b++) for (let a = x0; a <= x1; a++) { const d = Math.hypot(a + .5 - x, b + .5 - z), v = Math.max(0, Math.min(255, (r - d) * 90)); const i = b * MW + a; if (v > maskT[i]) maskT[i] = v; } }
  const known = (x, z) => maskT[(z | 0) * MW + (x | 0)] > 100;
  function getMask() { let s = ''; for (let z = 0; z < MH; z += 2) for (let x = 0; x < MW; x += 2) s += maskT[z * MW + x] > 100 ? 1 : 0; return s; }
  function setMask(s) { maskT.fill(0); maskD.fill(0); if (s) for (let z = 0; z < MH; z++) for (let x = 0; x < MW; x++) if (s[(z >> 1) * (MW / 2) + (x >> 1)] === '1') maskT[z * MW + x] = maskD[z * MW + x] = 255; mask.needsUpdate = true; treeDirty = true; }

  /* -------- units and properties as cut-outs -------- */
  function cut(key, h, mode = 'col', base) { const m = cutMat(key, mode), o = new THREE.Mesh(cutGeo, m); o.customDepthMaterial = m.depth; o.castShadow = true; const w = h * Art.FW / Art.FH; o.scale.set(w, w, w); const g = new THREE.Group(); g.add(o); if (base) { const d = new THREE.Mesh(cyl(.62, .68, .16, 14), mat(null, base)); d.receiveShadow = true; d.scale.setScalar(h / 3.2); g.add(d); } g.userData = { key, mode, h, o }; if (key === 'trick' && base) { const s = new THREE.Mesh(cutGeo, new THREE.MeshBasicMaterial({ map: m.map, color: '#000000', alphaTest: .5, transparent: true, opacity: .55, side: THREE.DoubleSide, depthWrite: false })); s.rotation.set(-Math.PI / 2, 2.214, 0, 'YXZ'); s.position.y = .07; s.scale.set(w * .9, w * 1.15, w); g.add(s); g.userData.sh = s; } return g; }
  function skin(g, key, mode) { if (g.userData.key === key && g.userData.mode === mode) return; const m = cutMat(key, mode); g.userData.o.material = m; g.userData.o.customDepthMaterial = m.depth; g.userData.key = key; g.userData.mode = mode; }
  const BASE = { us: '#c22433', mag: '#2c5f8a', foe: '#3a3644', neutral: '#f3c22c', beast: '#2f8a5f', trick: '#f3c22c' };
  function sync(units, dt, time) {
    const seen = new Set();
    for (const u of units) {
      seen.add(u.id); let g = uMesh.get(u.id); if (!g) { g = cut(u.spr, u.h || 3.2, u.world === 'after' ? 'plain' : 'col', u.nobase ? null : BASE[u.base || u.side]); g.position.set(u.x, 0, u.z); g.userData.a = Math.random() * 9; g.userData.in = 0; uMesh.set(u.id, g); scene.add(g); }
      const mode = u.plain || (u.world === 'after' && u.kind !== 'mote' && u.kind !== 'door') ? 'plain' : 'col'; skin(g, u.spr, mode); const d = g.userData, X = u.x + (u.world === 'after' ? AX : 0);
      g.visible = u.vis !== false && u.world === view.world; const mx = X - d.px, mz = u.z - d.pz, moved = d.px !== undefined && Math.hypot(mx, mz) > .004; d.px = X; d.pz = u.z; if (!g.visible) continue;
      d.in = Math.min(1, d.in + dt * 3); d.a += dt * (moved ? 11 : 2.2); g.position.set(X, (u.fly || 0) + (u.world === 'land' ? Land.height(u.x, u.z) : 0), u.z); const o = d.o, w = d.h * Art.FW / Art.FH; o.rotation.copy(lean(view.az));
      let rz = moved ? Math.sin(d.a) * .1 : Math.sin(d.a) * .015, y = moved ? Math.abs(Math.sin(d.a)) * .22 : 0, sy = 1;
      if (u.work) { rz = Math.sin(time * 7 + u.id) * .11; } if (u.hit > 0) rz += Math.sin(u.hit * 40) * .16; if (u.lunge > 0) y += Math.sin(u.lunge * 12) * .3;
      if (u.down) { rz = 0; sy = .72; } if (u.asleep > 0) { rz = 1.35 * (u.face || 1); } if (u.rise > 0) sy = Math.max(.05, 1 - u.rise); if (u.fallen) { rz = 1.45 * (u.face || 1); }
      o.rotateZ(rz); o.position.y = y + (u.nobase ? 0 : .1); o.scale.set(w * (u.face || 1) * d.in, w * sy * d.in, w); o.castShadow = !u.noshadow; if (d.sh) d.sh.visible = !u.noshadow;
    }
    for (const [id, g] of uMesh) if (!seen.has(id)) { scene.remove(g); uMesh.delete(id); }
  }
  function prop(key, x, z, h, o = {}) { const g = cut(key, h, o.mode || 'col'); g.position.set(x + (o.after ? AX : 0), o.y || 0, z); g.userData.p = { x, z, hide: o.hide, spin: o.spin }; scene.add(g); props.push(g); return g; }
  function unprop(g) { scene.remove(g); const i = props.indexOf(g); if (i >= 0) props.splice(i, 1); }
  function clearProps() { while (props.length) scene.remove(props.pop()); for (const g of uMesh.values()) scene.remove(g); uMesh.clear(); for (const f of fxs) scene.remove(f.m); fxs = []; }
  function thorns(list) { for (const g of thornM) scene.remove(g); thornM = list.map(t => { const g = new THREE.Group(); for (const [a, b, h] of [[0, 0, 4.6], [-1.7, .5, 4], [1.7, -.4, 4.2], [.4, 1.5, 3.8], [-.6, -1.5, 4]]) { const c = cut('thorn', h); c.position.set(t.x + a, 0, t.z + b); g.add(c); } scene.add(g); return g; }); }

  /* -------- effects -------- */
  function puff(x, z, col, n = 10, o = {}) { const w = o.after ? AX : 0; const geo = o.star ? new THREE.TetrahedronGeometry(.22) : new THREE.SphereGeometry(.2, 6, 5); for (let i = 0; i < n; i++) { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col, transparent: true })); m.position.set(x + w, o.y ?? 1.2, z); const a = Math.random() * 6.3, s = (o.s || 3) * (.4 + Math.random()); fxs.push({ m, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: (o.up ?? 3) * (.5 + Math.random()), g: o.g ?? 7, t: 0, life: o.life || .8 }); scene.add(m); } }
  function shot(a, b, col, done, o = {}) { const w = o.after ? AX : 0, m = new THREE.Mesh(new THREE.SphereGeometry(o.r || .24, 8, 6), new THREE.MeshBasicMaterial({ color: col })); m.position.set(a.x + w, o.y0 || 2, a.z); scene.add(m); fxs.push({ m, shot: 1, a: { x: a.x + w, y: o.y0 || 2, z: a.z }, b, w, t: 0, life: Math.max(.16, Math.hypot(a.x - b.x, a.z - b.z) / (o.spd || 24)), done, col, trail: o.trail }); }
  function pulse(x, z, r, col, o = {}) { const m = new THREE.Mesh(new THREE.RingGeometry(.9, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: col, transparent: true, depthWrite: false })); m.position.set(x + (o.after ? AX : 0), .1, z); scene.add(m); fxs.push({ m, ring: r, t: 0, life: o.life || .7 }); }
  function effects(dt) { for (let i = fxs.length - 1; i >= 0; i--) { const f = fxs[i]; f.t += dt; const k = f.t / f.life; if (f.shot) { const q = Math.min(1, k); f.m.position.set(f.a.x + (f.b.x + f.w - f.a.x) * q, f.a.y + (1.3 - f.a.y) * q + Math.sin(q * Math.PI) * 1.2, f.a.z + (f.b.z - f.a.z) * q); if (f.trail && Math.random() < .7) puff(f.m.position.x - f.w, f.m.position.z, f.col, 1, { s: .5, up: .4, life: .4, y: f.m.position.y, after: f.w > 0 }); if (k >= 1 && f.done) f.done(); } else if (f.ring) { f.m.scale.setScalar(.2 + f.ring * Math.min(1, k * 1.15)); f.m.material.opacity = 1 - k; } else { f.m.position.x += f.vx * dt; f.m.position.z += f.vz * dt; f.vy -= f.g * dt; f.m.position.y = Math.max(.1, f.m.position.y + f.vy * dt); f.m.material.opacity = 1 - k; } if (k >= 1) { scene.remove(f.m); fxs.splice(i, 1); } } }

  let balloon = null;
  function launch(x, z, r, done) { const g = new THREE.Group(); solid(g, new THREE.SphereGeometry(1.5, 14, 10), mat('plank', '#c22433', 2, 1), 0, 3.2, 0); solid(g, box(.9, .7, .9), mat('plank', '#a8743a'), 0, 0, 0); scene.add(g); balloon = { g, x, z, t: 0, r, done }; }

  /* -------- frame -------- */
  function resize() { const w = innerWidth, h = innerHeight; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); const d = Math.min(2, devicePixelRatio || 1); ov.width = w * d; ov.height = h * d; ox.setTransform(d, 0, 0, d, 0, 0); }
  function placeCam() { const w = view.world === 'after' ? AX : 0, y = Math.sin(view.el) * view.dist, q = Math.cos(view.el) * view.dist; const sx = view.shake ? (Math.random() - .5) * view.shake : 0; cam.position.set(view.x + w + Math.sin(view.az) * q + sx, y, view.z + Math.cos(view.az) * q); cam.lookAt(view.x + w, view.ly || 0, view.z); cam.updateMatrixWorld(); }
  function frame(dt, time, G) {
    const e = 1 - Math.exp(-dt * 7); view.x += (view.tx - view.x) * e; view.z += (view.tz - view.z) * e; view.dist += (view.td - view.dist) * e; view.az += (view.taz - view.az) * e; view.shake = Math.max(0, view.shake - dt * 2); view.dark += (view.tdark - view.dark) * (1 - Math.exp(-dt * .9)); view.snow += (view.tsnow - view.snow) * (1 - Math.exp(-dt * .25)); placeCam();
    const dk = view.dark, af = view.world === 'after'; amb.intensity = af ? .95 : .62 - .2 * dk; amb.color.set('#ffffff').lerp(new THREE.Color('#7f9be0'), dk * (af ? 0 : 1)); sunL.intensity = af ? 0 : .62 - .4 * dk; sunL.color.set('#fff3d6').lerp(new THREE.Color('#9db8ff'), dk); scene.background.copy(af ? C.after : C.day).lerp(C.dusk, af ? 0 : dk);
    sunL.target.position.set(view.x, 0, view.z); sunL.position.set(view.x + 46, 74 - 14 * dk, view.z - 34 + 20 * dk); const s = Math.min(76, view.dist * .72), sc = sunL.shadow.camera; if (Math.abs(sc.right - s) > 3) { sc.left = sc.bottom = -s; sc.right = sc.top = s; sc.updateProjectionMatrix(); }
    if (shader) shader.uniforms.snow.value = view.snow; flakes.material.opacity = af ? 0 : view.snow * .9; if (view.snow > .02) { flakes.position.set(view.x - 45, 0, view.z - 45); const p = flakes.geometry.attributes.position; for (let i = 0; i < p.count; i++) { let y = p.getY(i) - dt * (3 + i % 3); if (y < 0) y += 34; p.setY(i, y); p.setX(i, (p.getX(i) + dt * (1 + i % 2) + 90) % 90); } p.needsUpdate = true; }
    let ch = false; for (let i = 0; i < maskD.length; i++) { const d = maskT[i] - maskD[i]; if (d) { maskD[i] += Math.sign(d) * Math.min(Math.abs(d), Math.ceil(dt * 420)); ch = true; } } if (ch) { mask.needsUpdate = true; treeDirty = true; }
    if (Math.abs(treeAz - view.az) > .002 || (G.frame % 4 === 0 && (treeDirty || focus.length || G.frame % 40 === 0))) placeTrees();
    for (const g of props) { const p = g.userData.p; g.userData.o.rotation.copy(lean(view.az)); if (p.spin) { g.position.y = 1 + Math.sin(time * 2) * .25; } g.visible = !p.hide || known(p.x, p.z); }
    for (const g of thornM) for (const c of g.children) c.userData.o.rotation.copy(lean(view.az));
    G.walls && wallM.forEach((g, k) => { const w = G.walls[k], t = k === 0 ? Math.max(.12, w.hp / 100) : Math.max(.1, w.hp / 100); g.scale.y += (t - g.scale.y) * Math.min(1, dt * 3); g.rotation.z = (1 - g.scale.y) * .12 * (k % 2 ? 1 : -1); });
    thornM.forEach((g, i) => { const t = Land.S.thorns[i], q = t.up ? .4 + .6 * t.hp / t.mhp : .04; g.scale.y += (q - g.scale.y) * Math.min(1, dt * 3); });
    for (const k in houses) if (houses[k]) { const h = houses[k]; h.userData.t = Math.min(1, h.userData.t + dt * 1.6); const t = h.userData.t; h.scale.y = t < 1 ? t * (1.25 - .25 * t) : 1; }
    scene.traverseVisible(o => { if (o.userData.flag) o.rotation.y = Math.sin(time * 3 + o.id) * .35; });
    sunS.rotation.y = Math.sin(time * .5) * .16; sunS.visible = sunString.visible = !G.sunGone; if (G.sunFx) { sunS.visible = true; sunS.position.set(...G.sunFx); } else sunS.position.set(92, 21, -.2);
    if (balloon) { const b = balloon; b.t += dt; const a = houses.watch ? houses.watch.position : { x: HOME.x, z: HOME.z }, k = Math.min(1, b.t / 5), q = k * k * (3 - 2 * k); b.g.position.set(a.x + (b.x - a.x) * q, 6 + q * 8 + Math.sin(time * 2) * .3, a.z + (b.z - a.z) * q); if (k > .3) reveal(b.g.position.x, b.g.position.z, 7); if (b.t > 5 && !b.hit) { b.hit = 1; reveal(b.x, b.z, b.r); b.done && b.done(); } if (b.t > 24) { scene.remove(b.g); balloon = null; } }
    effects(dt);
  }
  function lampsAt(list) { lamps.forEach((l, i) => { const p = list[i]; if (p) { l.position.set(p.x + (p.after ? AX : 0), p.y || 3.4, p.z); l.color.set(p.col || '#ffc36a'); l.intensity += ((p.i || 1) - l.intensity) * .1; l.distance = p.d || 24; } else l.intensity *= .9; }); }
  function render() { R.render(scene, cam); }

  function toScreen(x, y, z, w) { V.set(x + (w === 'after' ? AX : 0), y, z).project(cam); return [(V.x * .5 + .5) * innerWidth, (-V.y * .5 + .5) * innerHeight, V.z]; }
  function pick(px, py) { ray.setFromCamera({ x: px / innerWidth * 2 - 1, y: -(py / innerHeight) * 2 + 1 }, cam); const o = ray.ray.origin, d = ray.ray.direction, t = -o.y / d.y; return { x: o.x + d.x * t - (view.world === 'after' ? AX : 0), z: o.z + d.z * t }; }
  function ringsAt(list) { rings.forEach((m, i) => { const p = list[i]; m.visible = !!p; if (p) { m.position.set(p.x + (p.after ? AX : 0), .07 + (p.y || 0), p.z); m.scale.setScalar(p.r || 1); m.material.color.set(p.col || '#c22433'); } }); }
  const pxPer = () => innerHeight / (2 * Math.tan(13 * Math.PI / 180) * view.dist);
  return { init, view, frame, render, sync, reveal, known, getMask, setMask, setHouse, prop, unprop, clearProps, thorns, puff, shot, pulse, launch, resize, focusOn: l => { focus = l; }, toScreen, pick, ringsAt, lampsAt, pxPer, HOUSEAT, MAGAT, get ox() { return ox; }, get busy() { return !!balloon; }, maskD: () => maskD, skinOf: g => g.userData, get R() { return R; } };
})();
