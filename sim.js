/* The clan and everything that happens to it. No drawing here beyond asking the Board for effects. */
let G = null, units = [], things = [], uid = 0;
const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pickOne = a => a[Math.random() * a.length | 0];
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const alive = u => u.hp > 0 && !u.gone;

/* ---------------------------------------------- the clan's book-keeping ---------------------------------------------- */
function newGame() {
  G = {
    chapter: 1, t: 0, frame: 0, gold: 60, favour: 1, renown: 0, att: 0, allied: false, war: false, notice: 0, paused: false,
    dom: {}, heroes: {}, elders: [], fallen: 0, clanN: 4, clanMax: 6, born: 0, upg: {}, items: [], carry: {}, seen: [], company: [], quarter: 'ransom',
    walls: [], sights: [], task: {}, flags: {}, research: 0, resN: 0, loose: 0, mask: '', beast: null, clues: {}, stats: { slain: 0, spared: 0, ransom: 0, breaches: 0, died: 0 }
  };
  for (const d of DOM) { G.dom[d] = { c: 80, lvl: 1, prog: 0 }; G.heroes[d] = { xp: 0, lvl: 1, dead: false }; }
  for (let i = 0; i < 4; i++) addElder();
  for (let i = 0; i < Land.WN; i++) G.walls.push({ hp: 80 });
}
function addElder(name, g, post = null) {
  if (G.elders.filter(e => !e.dead).length >= 12) return null;
  const used = G.elders.map(e => e.name), n = name ? [name, g] : ELDERS.find(e => !used.includes(e[0])) || ['Another', 'm'];
  const e = { id: 'e' + G.elders.length, name: n[0], g: n[1], post, school: null, xp: 0, lvl: 1, dead: false }; G.elders.push(e); return e;
}
const elder = id => G.elders.find(e => e.id === id);
const livingElders = () => G.elders.filter(e => !e.dead);
function swear(e, post, school) { e.post = post; e.school = post === 'wizard' ? school || e.school || freeSchool() : null; const u = charUnit(e.id); if (u) dress(u); }
function freeSchool() { const have = livingElders().map(e => e.school); return Object.keys(SCHOOLS).find(s => !have.includes(s)) || 'elementalist'; }
function info(id) {
  if (HERO[id]) { const h = HERO[id], s = G.heroes[id]; return { id, hero: true, name: h.name, title: h.name, dom: id, lvl: s.lvl, xp: s.xp, rec: s, ab: KIT[id], pw: 1 + .12 * (s.lvl - 1), spr: id, dead: s.dead }; }
  const e = elder(id); if (!e) return null; const t = !e.post ? 'Elder' : e.post === 'wizard' ? SCHOOLS[e.school].name : HERO[e.post].lt;
  const ab = !e.post ? [] : e.post === 'wizard' ? [SCHOOLS[e.school].ab] : e.post === 'lady' ? ['farsight', 'words'] : KIT[e.post];
  return { id, hero: false, name: e.name, title: t, dom: e.post, lvl: e.lvl, xp: e.xp, rec: e, ab, pw: (e.post === 'wizard' ? 1 : T.share) * (1 + .12 * (e.lvl - 1)), spr: (e.post ? t.toLowerCase() : 'elder') + '_' + e.g, dead: e.dead };
}
/* the outline's rule: Clansmen follow the shape of the council. Six Elders of twelve with the Lady, half the Clansmen on trade and harvest. */
function shares() { const s = {}, n = livingElders().filter(e => e.post).length; for (const d of DOM) s[d] = n ? livingElders().filter(e => e.post === d).length / n : .25; return s; }
function allot(n) { const s = shares(), o = {}, r = []; let left = n; for (const d of DOM) { o[d] = Math.floor(s[d] * n + 1e-6); left -= o[d]; r.push([s[d] * n - o[d], d]); } r.sort((a, b) => b[0] - a[0]); for (let i = 0; i < left; i++) o[r[i % 4][1]]++; return o; }

function unit(o) { const u = Object.assign({ id: ++uid, x: 0, z: 0, world: 'land', side: 'foe', kind: 'x', spr: 'skel', hp: 50, dmg: 5, rng: 1.7, rate: 1.15, spd: 3.4, cd: rand(1), path: null, order: null, face: 1, aggro: 9, power: 0, fx: {}, calm: 0, asleep: 0 }, o); u.mhp = o.mhp || u.hp; if (u.side !== 'us' && u.world === 'land' && !u.always) u.vis = false; units.push(u); return u; }
const charUnit = id => units.find(u => u.ch === id && !u.gone);
const items = u => (u.ch && G.carry[u.ch]) || [];
const has = (u, k) => items(u).includes(k);
const inCo = id => G.company.includes(id);
const co = () => G.company.map(charUnit).filter(Boolean);
const homeU = u => u && u.world === 'land' && Land.demesne(u.x, u.z);
const heroHome = d => { const u = charUnit(d); return !!u && !G.heroes[d].dead && homeU(u); };
const pious = () => co().some(u => u.world === 'land' && info(u.ch).dom === 'priest');

function dress(u) { // set a character's figures from the books
  const i = info(u.ch), h = HERO[i.dom], keep = u.mhp ? u.hp / u.mhp : 1, L = 1 + .1 * (i.lvl - 1) + (i.dom ? .08 * (G.dom[i.dom].lvl - 1) : 0);
  if (i.hero) { u.mhp = h.hp * L; u.dmg = h.dmg * L; u.rng = h.rng; u.spd = h.spd; }
  else { u.mhp = 58 * L; u.dmg = 5 * L; u.rng = 1.8; u.spd = 3.3; if (i.dom === 'lord') { u.mhp += 130 * T.share * .7; u.dmg += 14 * T.share * .8; } if (i.dom === 'wizard') { u.rng = 8; u.dmg = 7 * L; } }
  if (i.dom === 'lord' && G.upg.steel) u.dmg *= 1.33;
  u.hp = u.mhp * keep; u.spr = i.spr; u.name = i.hero ? i.name : i.title === 'Elder' ? 'Elder ' + i.name : i.name + ' the ' + i.title; u.mpower = i.dom ? 40 + 20 * G.dom[i.dom].lvl : 0; u.power = Math.min(u.power || u.mpower, u.mpower); u.h = i.hero ? 3.7 : 3.25;
}
const broadcast = d => (.4 + .5 * G.dom[d].lvl) * (G.upg[GAUGE[d]] ? 1.5 : 1) * (.45 + .55 * G.dom[d].c / 100);
const names = l => { const s = l.map(u => u.name.replace(/^The /, 'the ')).join(', ').replace(/, ([^,]*)$/, ' and $1'); return s[0].toUpperCase() + s.slice(1); };
function gainXp(u, n) { if (!u || !u.ch) return; const r = info(u.ch).rec; r.xp += n; while (r.xp >= 45 * r.lvl * (r.lvl + 1) / 2 && r.lvl < 8) { r.lvl++; dress(u); u.hp = Math.min(u.mhp, u.hp + 25); say(`${u.name} is the wiser for it, and the stronger.`, 'good'); Board.pulse(u.x, u.z, 4, '#f3c22c', { after: u.world === 'after' }); Snd.fx('level'); } }
function coXp(n) { for (const u of co()) gainXp(u, n); }
function earn(n, x, z) { G.gold += n; if (x !== undefined) float(x, z, `+${Math.round(n)} gold`, '#d99a10'); }
function found(k, how) { if (G.seen.includes(k)) return false; G.seen.push(k); G.items.push(k); say(`${how || 'Found'}: ${ITEMS[k].name}. ${ITEMS[k].tip}`, 'item'); Snd.fx('item'); return true; }
function owned(k) { return G.items.includes(k) || Object.values(G.carry).some(a => a.includes(k)); }
function drop(k) { let i = G.items.indexOf(k); if (i >= 0) { G.items.splice(i, 1); return; } for (const a of Object.values(G.carry)) { i = a.indexOf(k); if (i >= 0) { a.splice(i, 1); return; } } }
function breach(why) { G.stats.breaches++; G.favour -= 3; const fine = Math.round(G.gold * .25); G.gold -= fine; say(`${why} The King has heard of it. Favour falls, and he has helped himself to ${fine} gold.`, 'bad'); Snd.fx('bad'); }

const hush = {}; function saySeldom(k, secs, t, cls) { if (G.t - (hush[k] ?? -1e9) < secs && G.t >= (hush[k] ?? 0)) return; hush[k] = G.t; say(t, cls); }
const floats = [];
function float(x, z, t, col = '#1b1824', w = 'land') { floats.push({ x, z, t, col, a: 0, w }); }

/* ---------------------------------------------- who fights whom ---------------------------------------------- */
const alone = u => !units.some(o => o !== u && o.side === 'us' && o.kind !== 'clan' && o.world === u.world && alive(o) && dist(o, u) < 9);
function hostile(a, b) {
  if (!alive(b) || a === b || a.world !== b.world || b.down || b.fallen || b.untouch || b.side === 'neutral' || a.calm > 0) return false;
  if (a.side === b.side) return false;
  if (b.side === 'beast') return !!a.hunter; if (a.side === 'beast') return false;
  if (a.side === 'foe' || b.side === 'foe') return b.calm <= 0 || a.side === 'foe';
  if ((a.side === 'mag' && b.side === 'us') || (a.side === 'us' && b.side === 'mag')) {
    if (a.side === 'mag' && b.ch === 'lady' && alone(b)) return false; // the fourth law
    if (b.kind === 'mlady' && alone2(b)) return false;
    return !!(a.hot || b.hot || G.war);
  }
  return false;
}
const alone2 = u => !units.some(o => o !== u && o.side === u.side && alive(o) && dist(o, u) < 9);
function acquire(u, r) {
  let best = null, bd = 1e9; for (const o of units) { if (!hostile(u, o)) continue; let d = dist(u, o), R = r; if (o.ch && has(o, 'cap') && !(o.fx.struck > 0)) R *= .35; if (u.side === 'us' && o.vis === false) continue; if (o.kind === 'mirage') d *= .4; if (o.kind === 'clan') d *= 1.25; if (d < R && d < bd) { bd = d; best = o; } } return best;
}
function hurt(t, amt, src, o = {}) {
  if (!alive(t) || t.down) return; const L = t.ch ? 1 : 1; amt *= L;
  if (t.ch) { if (has(t, 'cloak')) amt *= .67; if (t.fx.rage > 0) amt *= .5; if (has(t, 'spindle') && src && src.side !== 'us' && !(t.fx.spin > 0) && src.rng < 3) { t.fx.spin = 16; src.asleep = 9; float(src.x, src.z, 'asleep', '#24599a', src.world); } }
  if (t.side === 'us') amt *= src && src.side !== 'us' ? T.foes : 1;
  t.hp -= amt; t.hit = .3; t.fx.struck = 5; if (src && t.side !== 'us' && !t.target && hostile(t, src)) t.target = src; if (src && t.side === 'beast') t.scare = 4; if (t.asleep > 0) t.asleep = 0;
  if (t.kind === 'mknight' || t.kind === 'mlord') t.hot = true;
  if (t.yields && !t.yielded && t.hp <= t.mhp * .25 && src && src.side === 'us') { t.yielded = true; if (t.notable || Math.random() < .65) { t.hp = Math.max(1, t.hp); return yieldUp(t); } }
  if (t.hp <= 0) die(t, src, o);
}
function yieldUp(t) {
  t.down = true; t.target = t.order = null; Snd.fx('yield'); float(t.x, t.z, 'Quarter!', '#c22433');
  if (t.notable) return Quest.yielded(t);
  t.verdict = 1.6;
}
function verdict(t, how) { // what becomes of an enemy who has surrendered
  const x = t.x, z = t.z; if (how === 'none' && pious()) how = 'ransom';
  if (how === 'ransom') { const n = t.ransom || 12; earn(n, x, z); G.stats.ransom++; if (t.side === 'mag') G.att -= 6; else G.loose++; leave(t); }
  else if (how === 'free') { G.stats.spared++; G.renown++; float(x, z, 'spared', '#2f8a5f'); if (t.side === 'mag') G.att += 12; else if (Math.random() < .4 && G.clanN < 24) { G.clanN++; G.clanMax = Math.min(24, G.clanMax + 1); spawnClan(x, z); t.gone = true; say('A bandit, let go, asks if there is work to be had. There is always work.', 'good'); return; } leave(t); }
  else { G.stats.slain++; earn(5, x, z); if (t.side === 'mag') G.att -= 25; t.down = false; t.hp = 0; t.gone = true; Board.puff(x, z, '#c22433', 8); }
  coXp(4);
}
function leave(t) { t.down = false; t.untouch = true; t.ai = 'leave'; t.order = null; t.target = null; }
function die(t, src, o = {}) {
  t.hp = 0; t.order = null; t.target = null;
  if (t.kind === 'skel' && !o.final) {
    const holy = units.some(u => u.ch && alive(u) && dist(u, t) < 15 && info(u.ch).dom === 'priest'), sea = src && src.ch && has(src, 'sword');
    if (!holy && !sea && !o.fire && (t.rose || 0) < 3) { t.fallen = 9; t.hp = .1; t.rose = (t.rose || 0) + 1; Board.puff(t.x, t.z, '#eef0dc', 8); Snd.fx('bones'); if (!G.flags.toldRise) { G.flags.toldRise = 1; say('The bones are knitting together again. They need the last words said over them: a Priest or an Acolyte.', 'warn'); } return; }
  }
  t.gone = true; const w = t.world === 'after'; Board.puff(t.x, t.z, t.side === 'us' ? '#c22433' : '#6b6675', 12, { after: w }); Snd.fx(t.kind === 'skel' ? 'bones' : 'die');
  if (t.ch) {
    const i = info(t.ch); G.company = G.company.filter(c => c !== t.ch); G.stats.died++; for (const k of items(t).slice()) { if (k === 'penny') { G.flags.penny = 1; drop('penny'); } }
    if (t.sun) { t.sun = false; Quest.dropSun(t.x, t.z); }
    if (i.hero) { i.rec.dead = true; G.items.push(...items(t)); G.carry[t.ch] = []; Snd.fx('bell'); After.enter(t.ch); if (DOM.every(d => G.heroes[d].dead)) return Quest.lost(); }
    else { i.rec.dead = true; G.items.push(...items(t)); G.carry[t.ch] = []; G.fallen++; say(`${t.name} is dead. A Clansman may be promoted to the empty place.`, 'bad'); }
    UI.dirty = true; return;
  }
  if (t.kind === 'clan') { G.clanN--; saySeldom('dead', 20, 'One of the Clansmen has been killed.', 'bad'); return; }
  if (src && src.side === 'us') { coXp(t.xp || 6); if (t.gold) earn(t.gold, t.x, t.z); }
  if (t.side === 'mag') G.att -= 25;
  Quest.died(t, src);
}

/* ---------------------------------------------- moving about ---------------------------------------------- */
function speed(u) { let s = u.spd; if (u.ch) { if (has(u, 'boots')) s *= 1.5; if (u.sun) s *= .72; } if (u.side === 'foe' && u.undead && u.fx.flute > 0) s *= .5; if (u.kind === 'beast') s *= .6 + .4 * u.hp / u.mhp; return s; }
function go(u, x, z, dt, stop = .3) {
  const d = Math.hypot(x - u.x, z - u.z); if (d <= stop) { u.path = null; return true; }
  const mode = u.side === 'us' ? 'us' : u.side === 'neutral' ? 'us' : 'foe'; u.rep = (u.rep || 0) - dt;
  if (!u.path || (u.rep <= 0 && Math.hypot((u.gx || 0) - x, (u.gz || 0) - z) > 1.1)) { u.path = Land.path(u.world, u.x, u.z, x, z, mode) || []; u.gx = x; u.gz = z; u.rep = .5 + rand(.4); u.full = u.path.full; }
  if (!u.path.length) { if (u.rep <= 0) u.path = null; return u.full ? d < stop + .6 : 'near'; }
  const p = u.path[0], dx = p[0] - u.x, dz = p[1] - u.z, l = Math.hypot(dx, dz) || 1;
  if (u.world === 'land' && mode === 'foe') { const k = Land.land.wall[(p[1] | 0) * MW + (p[0] | 0)]; if (k && G.walls[k - 1].hp > 0) { if (u.cd <= 0) { u.cd = u.rate; u.lunge = .3; const w = G.walls[k - 1]; w.hp = Math.max(0, w.hp - u.dmg * 1.5 * T.foes); Board.puff(p[0], p[1], '#d8d3c4', 4, { s: 2 }); Snd.fx('hack'); if (w.hp <= 0) saySeldom('hole' + (k === 1), 40, k === 1 ? 'The gate is down.' : 'They have made a hole in the wall.', 'bad'); } return false; } }
  if (Land.cost(u.world, (p[1] | 0) * (u.world === 'land' ? MW : Land.AW) + (p[0] | 0), mode) === 0) { u.path = null; return false; }
  const s = speed(u) * dt; if (Math.abs(dx) + Math.abs(dz) > .05) { const sx = dx * Math.cos(Board.view.az) - dz * Math.sin(Board.view.az); if (Math.abs(sx) > .12 * l) u.face = sx > 0 ? 1 : -1; }
  if (l <= s + .12) { u.x = p[0]; u.z = p[1]; u.path.shift(); } else { u.x += dx / l * s; u.z += dz / l * s; }
  return false;
}
function strike(u, t) {
  u.cd = u.rate; u.lunge = .3; const sx = (t.x - u.x) * Math.cos(Board.view.az) - (t.z - u.z) * Math.sin(Board.view.az); u.face = sx > 0 ? 1 : -1; let d = u.dmg * rand(.8, 1.2); if (u.ch) { if (u.fx.rage > 0) d *= 1 + u.fx.ragePw; if (has(u, 'sword')) d *= 2.2; u.fx.struck = 5; }
  if (u.rng > 3) { const col = u.side === 'us' ? '#7fd0e8' : '#9fb06a'; Board.shot(u, t, col, () => hurt(t, d, u), {}); Snd.fx('zap'); } else { hurt(t, d, u); Snd.fx(t.undead ? 'crack' : 'clash'); Board.puff((u.x + t.x) / 2, (u.z + t.z) / 2, '#fff', 2, { s: 2, life: .3, y: 1.8 }); }
}
function fight(u, t, dt) { if (!hostile(u, t) && !(u.order && u.order.k === 'attack' && alive(t) && !t.down && !t.fallen)) return false; const d = dist(u, t); if (d <= u.rng + .3) { u.path = null; if (u.cd <= 0) strike(u, t); return true; } go(u, t.x, t.z, dt, u.rng); return true; }

/* ---------------------------------------------- one unit, one tick ---------------------------------------------- */
function tickUnit(u, dt) {
  u.cd -= dt; if (u.hit > 0) u.hit -= dt; if (u.lunge > 0) u.lunge -= dt; if (u.calm > 0) u.calm -= dt; if (u.rise > 0) u.rise -= dt * 1.4; for (const k in u.fx) if (typeof u.fx[k] === 'number' && u.fx[k] > 0) u.fx[k] -= dt;
  u.work = false; if (u.life !== undefined && (u.life -= dt) <= 0) { u.gone = true; Board.puff(u.x, u.z, '#e6d7f0', 8); return; }
  if (u.fallen) { u.fallen -= dt; if (u.fallen <= 0) { u.fallen = 0; u.hp = u.mhp * .6; u.rise = 1; } else if (units.some(p => p.ch && alive(p) && dist(p, u) < 9 && info(p.ch).dom === 'priest')) { u.fallen = 0; die(u, co()[0], { final: 1 }); } return; }
  if (u.down) { if (u.verdict !== undefined && (u.verdict -= dt) <= 0) { delete u.verdict; verdict(u, G.quarter); } return; }
  if (u.asleep > 0) { u.asleep -= dt; return; }
  if (u.ch) return tickChar(u, dt);
  const f = AI[u.ai || u.kind]; if (f) f(u, dt);
}
function tickChar(u, dt) {
  const i = info(u.ch); if (i.dom && u.world === 'land') u.power = Math.min(u.mpower, u.power + broadcast(i.dom) * dt * (i.hero ? 1 : .8));
  if (u.world === 'after') return After.hero(u, dt);
  if (homeU(u)) u.hp = Math.min(u.mhp, u.hp + dt * (G.upg.infirmary ? 4.5 : 1.5) * (.3 + .7 * G.dom.priest.c / 100));
  if (has(u, 'goose') && !homeU(u)) { u.fx.goose = u.fx.goose || 6; if (u.fx.goose < .1) { u.fx.goose = 6; earn(1, u.x, u.z); } }
  if (has(u, 'cudgel') && !(u.fx.cud > 0)) { const f = units.find(o => hostile(u, o) && dist(o, u) < 3); if (f) { u.fx.cud = 1.8; hurt(f, 9, u); Snd.fx('thud'); float(f.x, f.z, 'thwack', '#7a4320'); } }
  if (has(u, 'flute')) for (const o of units) if (o.undead && dist(o, u) < 9) o.fx.flute = .5;
  const o = u.order;
  if (o) {
    if (o.k === 'move') { const r = go(u, o.x, o.z, dt); if (r) { u.order = null; } return; }
    if (o.k === 'attack') { if (!alive(o.t) || o.t.down || o.t.untouch) { u.order = null; return; } if (o.t.fallen) return; if ((o.t.side === 'beast' || o.t.side === 'mag') && !o.lawless && Land.park(o.t.x, o.t.z)) { u.order = null; saySeldom('pale', 8, `${o.t.side === 'beast' ? 'The beast' : o.t.name} is inside the park pale, where the law begins again. The company holds off.`, 'warn'); return; } if (o.t.side === 'trick') { if (go(u, o.t.x, o.t.z, dt, u.rng) === true) { u.order = null; Quest.accuse(o.t, u); } return; } fight(u, o.t, dt); return; }
    if (o.k === 'hack') { const t = Land.S.thorns[o.i]; if (!t.up) { u.order = null; return; } if (dist(u, t) < 4.2) { u.path = null; u.work = true; if (u.cd <= 0) { u.cd = u.rate; hackThorn(t, u.rng > 3 ? u.dmg * 1.6 : u.dmg, u); } } else if (go(u, t.x, t.z, dt, 4) === 'near') { if (dist(u, t) > 6.5) u.order = null; } return; }
    if (o.k === 'cast') { const A = RANGE[o.ab] || 14; if (Math.hypot(u.x - o.x, u.z - o.z) <= A) { u.order = null; cast(u, o.ab, o.x, o.z); } else if (go(u, o.x, o.z, dt, A - .5) === 'near') u.order = null; return; }
    if (o.k === 'use') return useStep(u, o, dt);
  }
  const task = G.task && G.task[u.ch]; if (task) { if (!homeU(u)) { delete G.task[u.ch]; u.prog = 0; } else { u.work = true; task.t += dt; u.prog = task.t / task.need; if (task.t >= task.need) { delete G.task[u.ch]; u.prog = 0; task.done(); } } }
  // idle: look for trouble, otherwise keep the company together or stroll
  const f = acquire(u, homeU(u) && !inCo(u.ch) ? 9 : 8); if (f) { u.idle = 0; fight(u, f, dt); return; }
  const al = G.alarm; if (al && !inCo(u.ch) && homeU(u) && !task && u.hp > u.mhp * .3) { const d = Math.hypot(al.x - HOME.x, al.z - HOME.z); if (d < (i.dom === 'lord' ? 21 : 15) && i.dom) { fight(u, al, dt); return; } } // those at home turn out to meet a raid
  u.idle = (u.idle || 0) + dt; if (!inCo(u.ch) && u.idle > 5 && homeU(u) && !task) { if (!u.st || rand() < dt * .12) { const h = Board.HOUSEAT[i.dom || 'lady'], a = rand(6.3); u.st = { x: clamp(h[0] + Math.cos(a) * 4.2, HOME.x - 9, HOME.x + 9), z: clamp(h[1] + Math.sin(a) * 4.2, HOME.z - 9, HOME.z + 9) }; } go(u, u.st.x, u.st.z, dt * .55, .6); }
  if (has(u, 'cloth') && !(u.fx.struck > 0)) for (const c of co()) if (dist(c, u) < 9) c.hp = Math.min(c.mhp, c.hp + dt * 2.2);
}
function useStep(u, o, dt) { // walk to a thing, then spend whatever time it asks
  const t = o.th; if (t.gone) { u.order = null; return; } const R = t.r || 2.2;
  if (dist(u, t) > R) { if (go(u, t.x, t.z, dt, R - .2) === 'near' && dist(u, t) > R + 1.5) { u.order = null; say(`${u.name} can’t find a way through.`, 'warn'); } return; }
  u.path = null; if (t.ok) { const why = t.ok(u); if (why) { u.order = null; say(why, 'warn'); return; } }
  const need = t.time ? t.time(u) : 0; o.t = (o.t || 0) + dt; u.work = need > 0; u.prog = need ? o.t / need : 0; if (o.t >= need) { u.order = null; u.prog = 0; t.done(u); }
}
function hackThorn(t, dmg, u, fire) { if (!t.up) return; t.hp -= dmg; Snd.fx(fire ? 'burn' : 'hack'); Board.puff(t.x + rand(-1.5, 1.5), t.z + rand(-1.5, 1.5), fire ? '#f0862a' : '#6b7f3a', 5); if (u && !fire && u.rng < 3) { u.hp = Math.max(1, u.hp - 1.2); u.hit = .2; } if (t.hp <= 0) openThorn(t, t.blessed ? 1e9 : 55); }
function openThorn(t, secs) { if (t.up) { t.up = false; Board.puff(t.x, t.z, '#c22433', 14); } t.shut = Math.max(t.shut || 0, secs); }

const RANGE = { farsight: 34, mirage: 16, servant: 9, bolt: 13 };
const undead = u => u.undead, folk = u => (u.side === 'foe' || u.side === 'mag' || u.side === 'beast') && !u.undead && u.kind !== 'trick';
function cast(u, ab, x, z) {
  const A = ABIL[ab], i = info(u.ch), p = i.pw; if (u.world !== 'land') return; if (u.power < A.cost) { say(`${u.name} is spent. The ${HERO[i.dom].house} must catch up.`, 'warn'); Snd.fx('no'); return; }
  u.power -= A.cost; u.lunge = .35; Snd.fx(ab);
  if (ab === 'challenge') { const r = 4 + 4 * p; Board.pulse(u.x, u.z, r, '#c22433'); u.fx.rage = 2 + 5 * p; u.fx.ragePw = Math.min(1.4, p); for (const f of units) if (hostile(f, u) && dist(f, u) < r) { f.target = u; f.lock = u.fx.rage; } }
  if (ab === 'farsight') { const r = 7 + 9 * p; Board.pulse(x, z, r, '#2f8a5f', { life: 1.2 }); Board.reveal(x, z, r); G.sights.push({ x, z, r, t: 6 + 8 * p }); const near = Land.S.thorns.filter(t => t.up && Math.hypot(t.x - x, t.z - z) < r * .7).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)); near.slice(0, p >= .9 ? 3 : 1).forEach(t => openThorn(t, 15 + 25 * p)); if (near.length) say('There was a way through the thorns after all, for those who know how to look. It will not stay.', 'good'); Quest.sees(x, z, r); }
  if (ab === 'words') { const r = 4 + 4 * p, d = 4 + 8 * p; Board.pulse(u.x, u.z, r, '#f3c22c'); for (const f of units) if (folk(f) && dist(f, u) < r) { f.calm = d; f.target = null; f.charmed = u; float(f.x, f.z, f.side === 'beast' ? '…' : 'listens', '#2f8a5f'); } }
  if (ab === 'blessing') { Board.pulse(u.x, u.z, 8, '#f3c22c'); for (const f of units) { if (f.world !== 'land' || dist(f, u) > 8) continue; if (f.side === 'us' && f.kind !== 'mirage') { f.hp = Math.min(f.mhp, f.hp + 14 + 34 * p); Board.puff(f.x, f.z, '#f3c22c', 5, { star: 1, up: 4, s: 1 }); } else if (f.undead) hurt(f, 12 + 34 * p, u); } Quest.blessed(u, p); }
  if (ab === 'mirage') { for (let k = 0; k < 3; k++) { const m = unit({ side: 'us', kind: 'mirage', spr: pickOne(['lord', 'knight_m', 'knight_f', 'priest']), x: x + rand(-1.4, 1.4), z: z + rand(-1.4, 1.4), hp: 40 * p, dmg: 0, life: 12, noshadow: true, ai: 'still' }); for (const f of units) if (hostile(f, m) && dist(f, m) < 11) f.target = m; } Board.puff(x, z, '#7d5fa8', 16, { star: 1 }); }
  if (ab === 'servant') { unit({ side: 'us', kind: 'straw', spr: 'straw', x, z, hp: 70 * p, dmg: 9 * p, spd: 4, life: 32, lead: u, ai: 'follow' }); Board.puff(x, z, '#edc64a', 14); }
  if (ab === 'bolt') Board.shot(u, { x, z }, '#f0862a', () => { Board.pulse(x, z, 2.8, '#f0862a'); Board.puff(x, z, '#f0862a', 14); Board.view.shake = .25; Snd.fx('boom'); for (const f of units) if (f.world === 'land' && Math.hypot(f.x - x, f.z - z) < 2.5) { if (f.side === 'trick') Quest.scorch(f); else if (hostile(u, f) || (f.fallen && f.side === 'foe')) { if (f.fallen) die(f, u, { final: 1 }); else hurt(f, 25 * p, u, { fire: 1 }); } } for (const t of Land.S.thorns) if (t.up && Math.hypot(t.x - x, t.z - z) < 4.6) hackThorn(t, 70 * p, u, true); }, { r: .4, trail: 1, spd: 20 });
}

/* ---------------------------------------------- everyone who is not the player's to command ---------------------------------------------- */
const SITES = {
  lord: () => { const a = rand(6.28); return { x: HOME.x + Math.cos(a) * 10, z: HOME.z + Math.sin(a) * 10 }; },
  lady: () => G.fear > 0 || G.sunGone ? { x: HOME.x + rand(-6, 6), z: HOME.z + rand(5, 9) } : pickOne([{ x: rand(30, 39), z: rand(81, 87), k: 'farm' }, { x: rand(43, 51), z: rand(82, 88), k: 'farm' }, { x: rand(55, 62), z: rand(75, 80), k: 'farm' }, { x: rand(22, 25), z: rand(74, 80), k: 'pick' }]),
  priest: () => ({ x: 34 + rand(-4, 5), z: 71 + rand(-5, 3) }), wizard: () => ({ x: 32.5 + rand(-1, 5), z: 61 + rand(-2, 5) })
};
const AI = {
  still() { }, leave(u, dt) { if (go(u, u.side === 'mag' ? MAG.x : u.x < 64 ? 3 : 124, u.side === 'mag' ? MAG.z : u.x < 64 ? 58 : 46, dt * 1.2, 3)) u.gone = true; u.lt = (u.lt || 0) + dt; if (u.lt > 26) u.gone = true; },
  follow(u, dt) { const f = acquire(u, 9); if (f) return fight(u, f, dt); if (u.lead && alive(u.lead) && dist(u, u.lead) > 3) go(u, u.lead.x, u.lead.z, dt, 2.4); },
  clan(u, dt) {
    if (u.sick > 0) { u.sick -= dt; u.job = 'sick'; go(u, 36, 70, dt * .5, 2); if (u.sick <= 0) u.site = null; return; }
    if (G.alarm) { const a = G.alarm; if (u.job === 'lord') { const g = Math.atan2(a.z - HOME.z, a.x - HOME.x) + (u.id % 5 - 2) * .16; go(u, HOME.x + Math.cos(g) * 10, HOME.z + Math.sin(g) * 10, dt * 1.2, .8); if (u.cd <= 0 && dist(u, a) < 17) { u.cd = heroHome('lord') ? 1.7 : 3.6; u.lunge = .3; Board.shot(u, a, '#7a4320', () => hurt(a, 6 + 1.5 * G.dom.lord.lvl, u), { r: .12, spd: 34, y0: 3 }); } } else go(u, HOME.x - 1 + (u.id % 5), HOME.z + 3 + (u.id % 3), dt * 1.3, 1); return; }
    if (!u.site) { u.site = (SITES[u.job] || SITES.lady)(); u.wt = rand(5, 11); } const pick = u.site.k === 'pick'; u.spr = 'clan_' + (u.job === 'lord' && G.dom.lord.c < 92 ? 'mason' : pick ? 'pick' : u.job) + '_' + u.g;
    if (go(u, u.site.x, u.site.z, dt * .62, .5)) { u.work = true; if ((u.wt -= dt) <= 0) u.site = null; }
  },
  guard(u, dt) { if (u.lock > 0) u.lock -= dt; const t = u.target; if (t && hostile(u, t) && (dist(u, t) < u.aggro * 1.7 || u.lock > 0) && Math.hypot(u.x - u.hx, u.z - u.hz) < (u.leash || 24)) { fight(u, t, dt); if (rand() < dt * .5 && !(u.lock > 0)) u.target = acquire(u, u.aggro) || t; return; } u.target = acquire(u, u.aggro); if (u.target) { if (!u.cried) { u.cried = 1; Quest.sighted(u); } return; } if (!u.w || rand() < dt * .16) u.w = { x: u.hx + rand(-u.roam, u.roam), z: u.hz + rand(-u.roam, u.roam) }; go(u, u.w.x, u.w.z, dt * .45, .8); },
  raid(u, dt) {
    if (u.lock > 0) u.lock -= dt; const t = u.target; if (t && hostile(u, t) && dist(u, t) < 11) { fight(u, t, dt); if (rand() < dt * .4 && !(u.lock > 0)) u.target = acquire(u, 8); return; } u.target = acquire(u, u.aggro); if (u.target) return;
    if (Math.hypot(u.x - HOME.x, u.z - HOME.z) < 7.5) { const d = u.plunder || (u.plunder = pickOne(DOM)), h = Board.HOUSEAT[d]; if (go(u, h[0], h[1], dt, 3.4)) { u.work = true; G.dom[d].c = Math.max(0, G.dom[d].c - dt * 2.2); } } else go(u, HOME.x, HOME.z, dt, 3);
  },
  beast(u, dt) { Quest.beast(u, dt); }, mag(u, dt) { Quest.mag(u, dt); }, necro(u, dt) { Quest.necro(u, dt); }, shade(u, dt) { After.shade(u, dt); }, ghost(u, dt) { After.ghost(u, dt); },
  tail(u, dt) { const l = u.tail; if (!l) return; const f = acquire(u, 9); if (f && f.ch !== 'lady' || f && !alone(f)) return void fight(u, f, dt); if (dist(u, l) > 6 + u.id % 3) go(u, l.x, l.z, dt, 5.5); },
  walk(u, dt) { const p = u.way[0]; if (!p) { if (u.arrive) { const f = u.arrive; u.arrive = null; f(u); } return; } if (go(u, p[0], p[1], dt, 1)) u.way.shift(); },
  ally(u, dt) { const f = acquire(u, 12); if (f) return fight(u, f, dt); const l = co().find(c => c.world === 'land' && !homeU(c)); if (l && u.escort) { if (dist(u, l) > 4) go(u, l.x, l.z, dt, 3.4); } else if (Math.hypot(u.x - u.hx, u.z - u.hz) > 2.5) go(u, u.hx, u.hz, dt, 1.5); }
};
function spawnClan(x, z) { return unit({ side: 'us', kind: 'clan', ai: 'clan', g: rand() < .5 ? 'm' : 'f', spr: 'clan_lady_m', x: x ?? HOME.x + rand(-5, 5), z: z ?? HOME.z + rand(2, 7), hp: 24, dmg: 3, spd: 3.6, h: 2.6, job: 'lady' }); }

/* ---------------------------------------------- the domains ---------------------------------------------- */
function tickClan(dt) {
  const cl = units.filter(u => u.kind === 'clan' && alive(u)), well = cl.filter(u => !(u.sick > 0)), want = allot(well.length), cnt = { lord: 0, lady: 0, priest: 0, wizard: 0 };
  for (const u of well) { if (DOM.includes(u.job) && cnt[u.job] < want[u.job]) cnt[u.job]++; else u.job = null; } for (const u of well) if (!u.job) { u.job = DOM.find(d => cnt[d] < want[d]) || 'lady'; cnt[u.job]++; u.site = null; }
  G.jobs = cnt; const D = G.dom, starving = D.lady.c < 3; G.lab = {}; G.trend = {}; const was = {}; for (const d of DOM) was[d] = D[d].c;
  const lts = d => livingElders().filter(e => e.post === d && homeU(charUnit(e.id)));
  for (const d of DOM) { const h = heroHome(d); G.lab[d] = (cnt[d] * (h ? 1 : .35) * (starving ? .5 : 1) * (G.alarm ? .3 : 1)) * T.labour + (h ? .6 : 0) + lts(d).length * .25; }
  const slip = d => heroHome(d) ? 0 : T.decline * Math.max(.2, 1 - T.share * lts(d).length); // a lieutenant at home slows the rot by the share he has borrowed
  // walls
  const w = G.walls, cr = slip('lord') * (G.upg.footings ? .5 : 1); if (cr) { G.crumb = (G.crumb || 0) + dt * 10 * cr; while (G.crumb > 3) { G.crumb -= 3; const s = pickOne(w); if (s.hp > 0) { s.hp = Math.max(0, s.hp - 3); } } }
  let fix = heroHome('lord') ? G.lab.lord * 5.5 * dt : 0; const worst = w.reduce((a, b) => b.hp < a.hp ? b : a); worst.hp = Math.min(100, worst.hp + fix); D.lord.c = w.reduce((a, b) => a + b.hp, 0) / w.length;
  // stores and gold
  const heads = cl.length + livingElders().length + 4, dark = G.sunGone ? .15 : 1, fear = G.fear > 0 ? .55 : 1; D.lady.c = clamp(D.lady.c + dt * (G.lab.lady * .55 * (G.upg.plough ? 1.5 : 1) * dark * fear - heads * .032 - (G.sunGone ? .1 : 0) - slip('lady') * .22), 0, 100); G.income = G.lab.lady * .15 * (G.upg.charter ? 1.5 : 1) * (G.sunGone ? .5 : 1) * fear; G.gold += G.income * dt;
  // health
  D.priest.c = clamp(D.priest.c + dt * ((heroHome('priest') ? G.lab.priest * .22 : 0) - heads * .008 - slip('priest') * .42 - (G.sunGone ? .1 : 0)), 0, 100);
  G.sickT = (G.sickT || 0) + dt; if (G.sickT > 9) { G.sickT = 0; const c = D.priest.c; if (c < 55 && well.length && rand() < (60 - c) / 60) { const u = pickOne(well); u.sick = 30; say('A Clansman has taken to his bed. The Church’s work is slipping.', 'warn'); } if (c < 12 && cl.length > 1 && rand() < .4) { const u = pickOne(cl); u.gone = true; u.hp = 0; G.clanN--; say('A Clansman has died of fever.', 'bad'); } if (starving && cl.length > 1 && rand() < .35) { const u = pickOne(cl); leave(u); u.kind = 'x'; u.side = 'neutral'; G.clanN--; say('The stores are empty. A family has packed up and gone.', 'bad'); } }
  // lore
  D.wizard.c = clamp(D.wizard.c + dt * ((heroHome('wizard') ? G.lab.wizard * .24 - .06 : 0) - slip('wizard') * .5), 0, 100); G.research += dt * G.lab.wizard * .5 * (G.upg.orrery ? 1.5 : 1) * (.4 + .6 * D.wizard.c / 100); G.resNeed = 90 + 55 * G.resN;
  if (G.research >= G.resNeed) { G.research = 0; G.resN++; const pool = ['mirror', 'cloth', 'cloak', 'spindle', 'wand'].filter(k => !G.seen.includes(k)); if (pool.length) found(pickOne(pool), 'From the Tower'); else { earn(30); say('The Tower has turned something into gold. It will not say what.', 'good'); } }
  G.mis = (G.mis || 0) + dt; if (G.mis > 26) { G.mis = 0; if (D.wizard.c < 35 && G.gold > 5) { const n = Math.min(G.gold, 6 + rand(9)) | 0; G.gold -= n; say(`Something small has been at the strongbox. ${n} gold gone. The Tower’s wards are thin.`, 'warn'); } }
  // buildings rise by time and manpower alone
  for (const d of DOM) { const b = D[d]; if (b.lvl < 3 && heroHome(d)) { b.prog += dt * G.lab[d] * .17; const need = b.lvl === 1 ? 70 : 190; b.need = need; if (b.prog >= need) { b.prog = 0; b.lvl++; Board.setHouse(d, b.lvl); Snd.fx('build'); say(`The ${HERO[d].house} has been raised to its ${b.lvl === 2 ? 'second' : 'third'} stage. ${HERO[d].name} draws more power from it.`, 'good'); for (const u of units) if (u.ch) dress(u); UI.dirty = true; } } }
  G.tr = G.tr || {}; for (const d of DOM) G.tr[d] = G.trend[d] = (G.tr[d] || 0) + ((D[d].c - was[d]) / dt - (G.tr[d] || 0)) * Math.min(1, dt * .8);
  // births wait on the Lady
  G.clanMax = clamp(6 + G.renown + (G.chapter - 1) * 4, 4, 24); if (cl.length < G.clanMax && D.lady.c > 20) { const p = (heroHome('lady') ? 1 : .3) * (1 + .35 * (D.lady.lvl - 1)); G.born += dt * p; if (G.born > 38) { G.born = 0; G.clanN++; spawnClan(HOME.x - 2, HOME.z + 2); G.births = (G.births || 0) + 1; float(HOME.x - 2, HOME.z + 2, 'a new Clansman', '#2f7d58'); if (G.births % 4 === 1) say(pickOne(['A child is born in the clanhouse, and in the way of these stories is soon of working age.', 'A new Clansman. He has his mother’s eyes and someone’s hat.', 'Another pair of hands.']), 'good'); Snd.fx('coin'); } }
  // defences
  if (G.upg.bell) for (const f of units) if (f.undead && f.side === 'foe' && Math.hypot(f.x - HOME.x, f.z - HOME.z) < 18 && !f.fallen) { f.hp -= dt * 4; if (f.hp <= 0) die(f, null, { final: 1 }); }
  if (G.upg.naphtha) { G.nap = (G.nap || 0) - dt; if (G.nap <= 0) { const a = Board.HOUSEAT.naphtha, t = units.find(f => f.side !== 'us' && hostile(f, cl[0] || charUnit('lord') || f) && Math.hypot(f.x - a[0], f.z - a[1]) < 17 && !f.fallen && f.world === 'land'); if (t) { G.nap = 2.6; const x = t.x, z = t.z; Board.shot({ x: a[0], z: a[1] }, { x, z }, '#f0862a', () => { Board.puff(x, z, '#f0862a', 18); Snd.fx('boom'); for (const f of units.slice()) if (f.side === 'foe' && Math.hypot(f.x - x, f.z - z) < 3.4) hurt(f, 26, null, { fire: 1 }); }, { r: .5, y0: 6.5, trail: 1, spd: 22 }); } } }
}

/* ---------------------------------------------- one tick of the world ---------------------------------------------- */
function tick(dt) {
  G.t += dt; Land.S.walls = G.walls; Land.S.ferry = !!(G.after && G.after.ferry); G.sights = G.sights.filter(s => (s.t -= dt) > 0);
  G.alarm = null; let ad = 24; for (const f of units) if ((f.side === 'foe' || (f.side === 'mag' && (G.war || f.hot) && f.raider)) && f.world === 'land' && !f.down && !f.fallen && !f.untouch && !(f.calm > 0)) { const d = Math.hypot(f.x - HOME.x, f.z - HOME.z); if (d < ad) { ad = d; G.alarm = f; } } if (G.alarm && !G.wasAlarm) { saySeldom('call', 25, 'The sentries are calling. Someone is coming at the clanhouse.', 'bad'); Snd.fx('alarm'); } G.wasAlarm = !!G.alarm || (G.wasAlarm && G.calmT < 12); G.calmT = G.alarm ? 0 : (G.calmT || 0) + dt;
  tickClan(dt); for (const u of units.slice()) if (!u.gone) tickUnit(u, dt);
  for (const t of Land.S.thorns) if (!t.up) { t.shut -= dt; if (t.shut <= 0 && !t.blessed) { if (!units.some(u => u.world === 'land' && dist(u, t) < 3.6)) { t.up = true; t.hp = t.mhp; say('The thorns have closed again behind you. They will go on doing so until the way is blessed.', 'warn'); } else t.shut = 2; } }
  for (const u of co()) if (has(u, 'wand') && u.world === 'land') for (const t of Land.S.thorns) if (t.up && dist(u, t) < 5) openThorn(t, 12);
  // elbow room
  for (let i = 0; i < units.length; i++) { const a = units[i]; if (a.gone || a.fallen || a.kind === 'mote' || a.kind === 'door' || a.pin) continue; for (let j = i + 1; j < units.length; j++) { const b = units[j]; if (b.gone || b.fallen || a.world !== b.world || b.kind === 'mote' || b.kind === 'door' || b.pin) continue; const dx = b.x - a.x, dz = b.z - a.z, d2 = dx * dx + dz * dz; if (d2 < 1.5 && d2 > 1e-5) { const d = Math.sqrt(d2), p = (1.22 - d) * .2 / d; nudge(a, -dx * p, -dz * p); nudge(b, dx * p, dz * p); } } }
  G.look = (G.look || 0) - dt; if (G.look <= 0) { G.look = .2; sight(); }
  units = units.filter(u => !u.gone || u.ch && false); things = things.filter(t => !t.gone);
  if (G.notice > 0 && (G.notice -= dt) <= 0) { G.notice = 0; G.allied = false; G.war = true; for (const u of units) if (u.ai === 'ally' && u.side === 'us' && u.mag) leave(u); say('The minute is up. Clan Hazel and Clan Magpie are no longer allies, and may behave accordingly.', 'bad'); }
  Quest.tick(dt); After.tick(dt);
}
function nudge(u, x, z) { if (u.kind === 'ferryman' || u.work) return; const nx = u.x + x, nz = u.z + z, m = u.side === 'us' || u.side === 'neutral' ? 'us' : 'foe', W = u.world === 'land' ? MW : Land.AW; if (Land.cost(u.world, (nz | 0) * W + (nx | 0), m) === 1) { u.x = nx; u.z = nz; } }
function sight() {
  const eyes = []; for (const u of units) if (u.side === 'us' && u.world === 'land' && u.kind !== 'mirage') { const r = (u.kind === 'clan' ? 7 : 11 + (u.ch && has(u, 'lantern') ? 6 : 0) + (u.ch && has(u, 'mirror') ? 3 : 0)) * (G.sunGone && !(u.ch && has(u, 'lantern')) ? .72 : 1); eyes.push([u.x, u.z, r]); if (u.ch) Board.reveal(u.x, u.z, r + 1); }
  eyes.push([HOME.x, HOME.z, G.sunGone ? 17 : 23]); for (const s of G.sights) eyes.push([s.x, s.z, s.r]);
  for (const u of units) { if (u.side === 'us' || u.world === 'after') { u.vis = true; continue; } const v = eyes.some(e => Math.hypot(e[0] - u.x, e[1] - u.z) < e[2]); u.vis = v || !!u.always; }
}
