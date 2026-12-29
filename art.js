/* Every figure is drawn here as a printed paper cut-out: ink line, hand tint slightly off-register, white paper edge.
   Each has two states, as the old toy-theatre sheets were sold: penny plain and twopence coloured. */
const Art = (() => {
  const INK = '#1b1824', PAPER = '#fdfbf3', FW = 132, FH = 184, S = 2;
  let cx, plain = false;
  let seed = 1;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  function P(d, fill, o = {}) {
    const p = new Path2D(d), c = cx;
    c.fillStyle = PAPER; c.fill(p);
    if (fill && !plain) { c.save(); c.translate(o.off ?? 1.2, .8); c.fillStyle = fill; c.fill(p); c.restore(); }
    else if (fill && plain && o.dark) { c.save(); c.globalAlpha = .75; c.fillStyle = INK; c.fill(p); c.restore(); }
    if (o.h) { // hatching down the shaded side
      const [x0, y0, x1, y1] = o.h; c.save(); c.clip(p); c.beginPath(); c.rect(x0, y0, x1 - x0, y1 - y0); c.clip();
      c.strokeStyle = INK; c.globalAlpha = .5; c.lineWidth = .8; c.beginPath();
      for (let y = y0 - 40; y < y1 + 40; y += 4) { c.moveTo(x0 - 2, y); c.lineTo(x1 + 2, y - (x1 - x0) * .7); }
      c.stroke(); c.restore();
    }
    c.strokeStyle = INK; c.lineWidth = o.w ?? 1.9; c.lineJoin = c.lineCap = 'round'; c.stroke(p);
  }
  function L(d, w = 1.6, col = INK) { cx.strokeStyle = col; cx.lineWidth = w; cx.lineCap = cx.lineJoin = 'round'; cx.stroke(new Path2D(d)); }
  function limb(d, w, col) { L(d, w + 3.4); L(d, w, PAPER); if (!plain && col) L(d, w, col); }
  function dot(x, y, r, col = INK) { cx.fillStyle = col; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill(); }

  const SKIN = '#f4c7a2';
  function human(o) {
    const a = o.a || '#888', b = o.b || '#ddd', hair = o.hair || '#5d3a20', skin = o.skin || SKIN;
    if (o.back === 'cloak') P('M46 60Q30 100 26 160Q64 172 104 160Q98 100 84 60Z', o.cloak || a, { h: [24, 60, 50, 165] });
    if (o.back === 'pack') P('M22 70Q20 54 40 56L54 62V112L30 112Q20 92 22 70Z', '#b17a3e', { h: [20, 55, 36, 115] });
    if (o.style === 'long') P('M50 38Q44 70 46 92Q66 98 86 92Q86 66 82 36Z', hair, { h: [44, 40, 58, 95] });
    const pr = o.hold;
    if (pr === 'pike') { L('M98 6L92 170', 5); L('M98 6L92 170', 2, plain ? PAPER : '#c79a5b'); P('M94 22L99 0L104 22L99 28Z', '#dfe5ea'); }
    if (pr === 'staff') { L('M100 24L94 172', 6.4); L('M100 24L94 172', 3, plain ? PAPER : '#a8743a'); P('M92 20a9 9 0 1 1 18 0a9 9 0 1 1 -18 0', o.orb || '#7fd0e8'); }
    if (pr === 'crook') { L('M94 172L100 40Q100 18 114 20Q124 24 118 36', 6.4); L('M94 172L100 40Q100 18 114 20Q124 24 118 36', 3, plain ? PAPER : '#e3b33c'); }
    if (pr === 'banner') { L('M98 4L94 172', 5.5); L('M98 4L94 172', 2.4, plain ? PAPER : '#a8743a'); }
    if (pr === 'scythe') { L('M104 20L90 168', 5.5); L('M104 20L90 168', 2.4, plain ? PAPER : '#a8743a'); P('M104 20Q70 6 50 30Q76 18 102 30Z', '#dfe5ea'); }
    // legs and dress
    if (o.body === 'gown') {
      P('M50 60Q64 54 80 60L80 88Q100 126 108 166Q64 178 22 166Q32 126 50 88Z', a, { h: [20, 88, 50, 172] });
      P('M58 90L46 168Q64 172 84 168L72 90Z', b); L('M56 110Q64 114 74 110M52 130Q64 135 79 130M49 150Q64 156 82 150', 1.1);
      L('M50 88Q64 94 80 88', 2.4);
    } else if (o.body === 'cassock' || o.body === 'robe') {
      const w = o.body === 'robe' ? 6 : 0;
      P(`M50 60Q64 54 80 60L${92 + w} 166Q64 174 ${38 - w} 166Z`, a, { h: [30, 70, 54, 170], dark: o.dark });
      if (o.body === 'cassock') { for (let y = 74; y < 160; y += 11) dot(68, y, 1.5, o.dark ? PAPER : INK); if (o.stole) { P('M56 60L52 130L60 130L64 62Z', b); P('M76 60L82 130L74 130L70 62Z', b); } }
      else { P(`M62 60L58 170Q68 172 78 169L74 60Z`, b); if (o.stars) for (const [x, y] of [[48, 100], [45, 130], [52, 152], [86, 110], [90, 140], [84, 158]]) star(x, y, 4.6, '#f3c22c'); }
      P('M48 104Q64 110 86 104L87 111Q64 117 47 111Z', o.sash || b);
    } else {
      const leg = o.legs || '#efe6d2';
      P('M52 118L51 160L62 160L65 120Z', leg); P('M66 120L70 160L81 160L79 118Z', leg);
      P('M47 160H63L66 169H47Z', '#3b2a22', { dark: 1 }); P('M68 160H83L89 169H68Z', '#3b2a22', { dark: 1 });
      if (o.body === 'armour') {
        P('M46 94L40 128Q64 136 90 128L84 94Z', b, { h: [38, 92, 58, 134] });
        P('M47 60Q64 52 83 60L86 96Q66 106 44 96Z', o.plate || '#cfd8df', { h: [42, 58, 58, 104] }); L('M66 58V100', 1.2);
        P('M46 88Q64 96 86 88L87 95Q64 104 44 95Z', a);
      } else if (o.body === 'skirt') {
        P('M50 60Q64 54 80 60L80 90L94 146Q64 154 36 146L50 90Z', a, { h: [34, 60, 54, 152] }); P('M56 92L50 142Q64 146 78 142L74 92Z', b);
      } else if (o.body === 'harlequin') {
        P('M50 60Q64 54 80 60L86 124Q64 130 44 124Z', a);
        for (let i = 0; i < 12; i++) { const x = 52 + (i % 3) * 12, y = 68 + (i / 3 | 0) * 14; P(`M${x} ${y - 7}L${x + 6} ${y}L${x} ${y + 7}L${x - 6} ${y}Z`, ['#f3c22c', '#24599a', '#f6f6f0'][i % 3], { w: 1, off: .5 }); }
        P('M50 60L42 72L54 70L64 78L74 70L88 72L80 60Q64 56 50 60Z', '#f3c22c');
      } else {
        const len = o.body === 'smock' ? 116 : 130;
        P(`M50 60Q64 54 80 60L89 ${len}Q64 ${len + 8} 41 ${len}Z`, a, { h: [38, 62, 56, len + 6] });
        if (o.body === 'coat') { P(`M60 60L58 ${len + 2}L74 ${len + 2}L72 60Z`, b); for (let y = 72; y < 116; y += 11) dot(66, y, 1.6); }
        L('M46 96Q64 102 86 96', 2.6);
      }
    }
    // arms
    const sl = o.sleeve || a, big = o.body === 'robe';
    P(big ? 'M54 62Q34 78 30 108L48 112Q52 88 62 78Z' : 'M54 62Q40 76 38 97L47 100Q50 86 61 77Z', sl, { h: [28, 60, 44, 112], dark: o.dark });
    P(big ? 'M75 62Q96 74 104 100L88 108Q82 86 70 78Z' : 'M75 62Q92 74 97 92L89 97Q82 84 70 78Z', sl, { dark: o.dark });
    P('M37 100a5 5 0 1 1 10 0a5 5 0 1 1 -10 0', skin, { w: 1.5 }); P('M89 96a5 5 0 1 1 10 0a5 5 0 1 1 -10 0', skin, { w: 1.5 });
    // head
    P('M59 50H72V62Q65 66 59 62Z', skin, { w: 1.4 });
    P('M52 38a14 14.5 0 1 1 28 0q4 3 0 6a14 14 0 0 1 -28 -5Z', o.face === 'skull' ? '#eef0dc' : skin);
    if (o.face === 'skull') { dot(63, 39, 4); dot(75, 39, 3.6); L('M70 45l-2 3h4z', 1.4); L('M60 51H76M63 49v4M67 49v4M71 49v4', 1.2); }
    else { dot(66, 38, 1.7); dot(75, 38, 1.7); L('M63 34q3 -2 6 0M73 34q2 -2 5 0', 1.2); L('M67 46q4 3 8 0', 1.3); if (!plain) { cx.globalAlpha = .55; dot(63, 43, 2.8, '#e2705f'); dot(77, 43, 2.2, '#e2705f'); cx.globalAlpha = 1; } }
    if (o.mask) P('M56 35Q68 32 81 35L80 42Q68 41 57 42Z', '#2b2735', { dark: 1 });
    if (o.mask) { dot(66, 38, 1.5, PAPER); dot(75, 38, 1.5, PAPER); }
    if (o.style === 'short') P('M52 40Q48 24 64 22Q80 22 80 32Q66 28 58 34Q58 42 52 44Z', hair);
    if (o.style === 'long') P('M52 46Q46 22 66 21Q84 22 81 34Q70 26 60 32Q56 40 52 46Z', hair);
    if (o.style === 'bun') { P('M44 24a9 9 0 1 1 16 0Z', hair); P('M52 40Q48 24 64 22Q82 22 81 33Q66 27 58 34Q57 40 52 42Z', hair); }
    if (o.style === 'wig') { P('M52 44Q46 24 64 20Q84 20 81 34Q68 28 60 34Q60 46 56 58Q46 58 48 50Z', '#f2efe6', { h: [46, 20, 58, 60] }); }
    if (o.beard) P(`M55 44Q58 52 68 50Q78 52 80 44Q82 ${50 + o.beard * .5} 70 ${52 + o.beard}Q54 ${50 + o.beard * .5} 55 44Z`, o.beardc || hair, { h: [54, 46, 63, 60 + o.beard] });
    if (o.bands) P('M60 60L56 76L65 72L74 76L71 60Z', '#ffffff');
    // hats
    const h = o.hatc || a, t = o.hat;
    if (t === 'crown') { P('M50 30L47 9L57 19L66 4L75 19L85 9L82 30Q66 35 50 30Z', '#f3c22c'); dot(66, 23, 2.6, plain ? INK : '#c22433'); dot(56, 25, 1.8); dot(76, 25, 1.8); }
    if (t === 'coronet') { P('M53 26L51 13L59 19L66 9L73 19L81 13L79 26Q66 30 53 26Z', '#f3c22c'); }
    if (t === 'tricorn') P('M40 31Q46 12 66 15Q86 12 94 28Q80 24 67 33Q54 24 40 31Z', h, { dark: 1 });
    if (t === 'feather') { P('M40 31Q46 12 66 15Q86 12 94 28Q80 24 67 33Q54 24 40 31Z', h, { dark: 1 }); P('M54 20Q34 14 28 -0Q50 -2 62 16Z', '#f6f6f0'); L('M56 17Q42 8 32 4', 1); }
    if (t === 'wide') { P('M51 27Q52 11 66 11Q80 11 81 27Z', h, { dark: 1 }); P('M34 29Q66 20 98 29Q66 38 34 29Z', h, { dark: 1 }); }
    if (t === 'top') { P('M52 26L50 2H82L80 26Z', h, { dark: 1 }); P('M42 27Q66 20 90 27Q66 34 42 27Z', h, { dark: 1 }); L('M51 20Q66 24 81 20', 2, plain ? INK : '#f3c22c'); }
    if (t === 'cone') { P('M50 27Q58 12 86 0Q80 14 82 27Q66 33 50 27Z', h, { h: [48, 0, 64, 32] }); P('M36 29Q66 20 96 29Q66 37 36 29Z', h); star(68, 19, 4, '#f3c22c'); }
    if (t === 'hood') P('M47 58Q38 16 66 15Q94 16 86 58Q84 30 67 28Q52 30 47 58Z', h, { h: [40, 16, 54, 58], dark: o.dark });
    if (t === 'cap') P('M51 32Q50 13 70 13Q88 15 96 30Q86 26 81 32Q66 27 51 32Z', h);
    if (t === 'helm') { P('M41 32Q66 42 92 30Q84 10 66 10Q48 10 41 32Z', '#cfd8df', { h: [40, 10, 58, 38] }); P('M50 14Q66 -4 82 14Q66 8 50 14Z', h); }
    if (t === 'bonnet') P('M50 52Q38 18 66 17Q86 18 82 32Q66 25 57 38Q56 48 50 52Z', o.hatc || '#f6f6f0');
    if (t === 'shell') { P('M50 30Q44 8 54 6Q58 -2 66 2Q74 -2 78 6Q88 8 82 30Q66 24 50 30Z', '#f7c9c0'); L('M66 26V4M60 27L55 8M72 27L77 8', 1.1); }
    if (t === 'jester') { P('M50 32Q36 20 24 28Q34 4 58 16Q66 10 74 16Q98 2 110 26Q96 20 82 32Q66 26 50 32Z', h); P('M66 13Q74 16 74 16Q98 2 110 26Q96 20 82 32Q74 29 66 29Z', '#f3c22c'); P('M20 29a4 4 0 1 1 8 0a4 4 0 1 1 -8 0', '#f3c22c'); P('M106 28a4 4 0 1 1 8 0a4 4 0 1 1 -8 0', '#c22433'); }
    // things in the hand
    if (pr === 'sword') { P('M92 94L104 22L110 24L99 96Z', '#e8eef2'); P('M84 90L106 95L105 100L83 95Z', '#f3c22c'); }
    if (pr === 'halfsword') { P('M92 94L98 58L102 62L106 57L99 96Z', '#bfe3ea'); P('M84 90L106 95L105 100L83 95Z', '#f3c22c'); }
    if (pr === 'book') P('M84 84L112 78L116 100L88 106Z', o.bookc || '#c22433', { h: [84, 78, 94, 108] });
    if (pr === 'candle') { P('M91 72H98V96H91Z', '#fff'); P('M94 58Q101 66 94 72Q88 66 94 58Z', '#f3a01c', { w: 1.2 }); }
    if (pr === 'sickle') { L('M94 97L100 84', 5); P('M100 86Q124 78 112 54Q116 74 98 80Z', '#dfe5ea'); }
    if (pr === 'pick') { L('M88 108L106 60', 5.5); L('M88 108L106 60', 2.4, plain ? PAPER : '#a8743a'); P('M86 58Q106 46 124 66Q106 58 88 66Z', '#aeb7be'); }
    if (pr === 'hammer') { L('M90 106L104 66', 5.5); L('M90 106L104 66', 2.4, plain ? PAPER : '#a8743a'); P('M92 54L118 62L115 74L90 66Z', '#aeb7be'); }
    if (pr === 'club') P('M88 100L108 40Q122 38 120 52L98 102Z', '#9a6433', { h: [86, 40, 102, 104] });
    if (pr === 'scroll') { P('M86 76H110V108H86Z', '#fff'); L('M90 83h16M90 89h16M90 95h12M90 101h14', 1); }
    if (pr === 'bell') { P('M88 98Q90 80 98 78Q106 80 108 98Z', '#e3b33c'); dot(98, 101, 3); }
    if (pr === 'sceptre') { L('M90 112L104 54', 6); L('M90 112L104 54', 2.8, plain ? PAPER : '#f3c22c'); P('M98 48a7 7 0 1 1 14 0a7 7 0 1 1 -14 0', '#f3c22c'); }
    if (pr === 'banner') P('M98 8L130 14L118 26L128 42L97 38Z', o.flag || '#c22433');
    if (o.ermine) { P('M46 62Q64 54 84 62L88 78Q64 70 42 78Z', '#fff'); for (const [x, y] of [[52, 68], [60, 66], [70, 66], [78, 69]]) L(`M${x} ${y}v4`, 2); }
    if (o.magpie) P('M52 64Q64 60 78 64L76 90Q66 96 54 90Z', '#ffffff');
  }
  function star(x, y, r, f) { let d = ''; for (let i = 0; i < 10; i++) { const q = i % 2 ? r * .45 : r, t = -Math.PI / 2 + i * Math.PI / 5; d += (i ? 'L' : 'M') + (x + q * Math.cos(t)).toFixed(1) + ' ' + (y + q * Math.sin(t)).toFixed(1); } P(d + 'Z', f, { w: 1, off: .4 }); }

  function skeleton(o = {}) {
    const B = '#eef0dc';
    limb('M58 112L54 140L50 166', 4, B); limb('M72 112L76 140L82 166', 4, B); L('M44 168H56M80 168H92', 4);
    limb('M52 66L40 84L38 100', 3.6, B); limb('M78 66L92 80L95 94', 3.6, B);
    limb('M65 58V112', 4.5, B);
    for (let i = 0; i < 5; i++) limb(`M${50 + i} ${68 + i * 8}Q65 ${76 + i * 8} ${80 - i} ${68 + i * 8}`, 2.6, B);
    P('M52 108Q65 100 79 108Q76 120 65 114Q55 120 52 108Z', B);
    P('M50 38a15 15 0 1 1 30 0Q80 48 74 50V58H57V50Q50 48 50 38Z', B); dot(60, 40, 4.4); dot(72, 40, 4); L('M66 46l-2 4h4z', 1.4); L('M61 53v5M65 53v5M69 53v5', 1.1);
    if (o.helm) P('M43 31Q66 40 90 29Q82 10 65 10Q49 11 43 31Z', '#8f9aa0', { h: [42, 10, 58, 36] });
    if (o.sash) P('M50 64L82 100L78 106L48 70Z', o.sash);
    P('M92 94L106 24L112 27L99 97Z', '#c3b49a'); P('M84 90L106 95L105 100L83 95Z', '#8a6a3a');
  }
  function strawman() {
    const Y = '#edc64a';
    limb('M66 60V168', 6, '#a8743a'); limb('M30 78L102 74', 6, '#a8743a');
    P('M50 66Q66 58 82 66L88 124L78 118L74 130L66 120L58 130L54 118L44 124Z', '#7a9a4a', { h: [44, 64, 58, 128] });
    for (const [x, y] of [[28, 78], [104, 74]]) L(`M${x} ${y}l-7 -8M${x} ${y}l-9 0M${x} ${y}l-6 8M${x} ${y}l8 -8M${x} ${y}l9 1M${x} ${y}l7 8`, 2, plain ? INK : '#c99a1c');
    P('M50 42a16 16 0 1 1 32 0a16 16 0 1 1 -32 0', Y); L('M58 36l6 6M64 36l-6 6M70 36l6 6M76 36l-6 6M58 50q8 5 17 0', 1.8);
    P('M34 28Q66 18 98 28Q66 38 34 28Z', '#c99a1c'); P('M52 26Q54 8 66 8Q78 8 80 26Z', '#c99a1c');
  }
  function wolf() {
    const G = '#8b94a3';
    limb('M40 120L36 166', 6, G); limb('M50 122L52 166', 6, G); limb('M88 120L86 166', 6, G); limb('M98 116L102 166', 6, G);
    P('M22 96Q14 84 4 78Q22 76 34 92Q60 84 92 90L96 74L104 82L112 72L114 86L130 98Q128 106 112 106Q106 124 92 128Q60 122 40 130Q26 118 22 96Z', G, { h: [10, 80, 60, 134] });
    dot(112, 92, 2.2, plain ? INK : '#c22433'); L('M118 104l2 6l3 -6l3 5l2 -7', 1.6); L('M40 100q6 4 0 10M56 98q6 4 0 10M72 98q6 4 0 10', 1.1);
  }
  function beast() { // the questing beast
    const G = '#e8a02c';
    limb('M34 116L30 168', 5, G); limb('M44 118L48 168', 5, G); limb('M78 116L74 168', 5, G); limb('M88 112L94 168', 5, G);
    P('M14 98Q18 82 40 84Q66 80 82 82Q88 66 92 52L108 54Q106 82 98 104Q90 124 74 122Q50 116 34 124Q14 116 14 98Z', G, { h: [10, 84, 46, 128] });
    P('M88 58Q88 40 100 40L122 50Q124 58 112 60L100 62Z', G); dot(106, 48, 2.4);
    for (const [x, y] of [[30, 98], [44, 94], [56, 104], [68, 94], [80, 100], [40, 110], [66, 112], [92, 76], [98, 66]]) dot(x, y, 2.8, plain ? INK : '#7a3d12');
    for (const d of ['M96 42Q78 30 80 6M84 28Q72 26 66 14M81 18Q88 12 90 2', 'M102 42Q112 24 108 2M108 26Q120 22 126 10M109 14Q100 10 98 0']) { L(d, 6); L(d, 2.8, plain ? PAPER : '#f6edd4'); }
    P('M14 98Q2 96 6 84Q16 84 18 92Z', '#f6edd4');
  }

  const trees = {
    fir() { P('M60 178V150H72V178Z', '#8b5a2b'); for (let i = 0; i < 4; i++) { const y = 154 - i * 34, w = 48 - i * 9; let d = `M66 ${y - 56}`; d += `L${66 + w} ${y}`; for (let k = 0; k < 6; k++) d += `L${66 + w - (k + .5) * w / 3} ${y - 7}L${66 + w - (k + 1) * w / 3} ${y}`; P(d + 'Z', ['#2f6b4a', '#37795a', '#3f8a5f', '#4c9a68'][i], { h: [66 - w, y - 56, 60, y + 2] }); } },
    oak() { P('M58 180Q62 150 56 120H78Q72 150 78 180Z', '#8b5a2b', { h: [54, 118, 66, 182] }); P('M22 108a24 24 0 0 1 8 -42a28 28 0 0 1 50 -26a28 28 0 0 1 28 40a24 24 0 0 1 -8 42q-14 16 -36 8q-28 10 -42 -22z', '#5a9a4e', { h: [16, 36, 56, 134] }); for (let i = 0; i < 16; i++) { const x = 34 + rnd() * 62, y = 58 + rnd() * 60; L(`M${x} ${y}q3 -5 6 0q3 -5 6 0`, 1.1); } },
    birch() { P('M61 180L64 70H71L74 180Z', '#f4f1e6'); L('M63 100h5M66 120h6M63 138h5M66 156h7', 2); P('M40 98Q24 80 38 62Q34 34 58 26Q70 8 84 28Q104 38 96 62Q108 84 90 98Q66 110 40 98Z', '#d9c23a', { h: [26, 24, 54, 108] }); for (let i = 0; i < 14; i++) { const x = 42 + rnd() * 46, y = 36 + rnd() * 58; L(`M${x} ${y}l4 4M${x + 5} ${y}l-3 5`, 1); } },
    autumn() { P('M58 180Q62 150 56 120H78Q72 150 78 180Z', '#8b5a2b', { h: [54, 118, 66, 182] }); P('M22 108a24 24 0 0 1 8 -42a28 28 0 0 1 50 -26a28 28 0 0 1 28 40a24 24 0 0 1 -8 42q-14 16 -36 8q-28 10 -42 -22z', '#d9772a', { h: [16, 36, 56, 134] }); for (let i = 0; i < 16; i++) { const x = 34 + rnd() * 62, y = 58 + rnd() * 60; L(`M${x} ${y}q3 -5 6 0q3 -5 6 0`, 1.1); } },
    dead() { for (const d of ['M66 180Q62 130 66 90', 'M65 120Q44 100 40 66', 'M66 100Q88 84 92 48', 'M50 90Q34 84 24 66', 'M84 72Q102 66 110 50', 'M66 92Q62 66 70 36', 'M68 60Q58 48 54 34']) limb(d, 5, '#b9a88c'); },
    thorn() { for (const d of ['M10 178Q20 90 66 100Q112 104 120 178', 'M26 178Q30 60 80 74Q120 90 104 178', 'M4 150Q60 120 128 150', 'M40 178Q60 96 96 60', 'M92 178Q72 100 34 66']) { L(d, 8); L(d, 4.4, plain ? PAPER : '#6b7f3a'); } for (let i = 0; i < 34; i++) { const x = 14 + rnd() * 104, y = 72 + rnd() * 100, t = rnd() * 6.3; L(`M${x} ${y}l${Math.cos(t) * 8} ${Math.sin(t) * 8}`, 2); } for (const [x, y] of [[34, 70], [96, 62], [66, 104], [24, 132], [108, 128], [76, 142]]) { P(`M${x - 7} ${y}a7 7 0 1 1 14 0a7 7 0 1 1 -14 0`, '#c22433', { w: 1.5 }); L(`M${x - 3} ${y}q3 -4 6 0q-2 4 -5 1`, 1.1); } },
    topiary() { P('M62 180V150H70V180Z', '#8b5a2b'); P('M36 152Q66 162 96 152L88 104Q66 110 44 104Z', '#2f8a5f', { h: [34, 104, 58, 160] }); P('M44 84a22 22 0 1 1 44 0a22 22 0 1 1 -44 0', '#2f8a5f', { h: [42, 60, 60, 108] }); P('M54 50a12 12 0 1 1 24 0a12 12 0 1 1 -24 0', '#2f8a5f'); },
    stone() { P('M36 178Q34 90 48 56Q66 34 86 56Q98 92 96 178Z', '#c9cdd2', { h: [32, 40, 58, 180] }); L('M66 72V132M50 92H82', 3.5); L('M54 146h26M50 156h32', 1.6); },
    blessed() { P('M36 178Q34 90 48 56Q66 34 86 56Q98 92 96 178Z', '#fff4c4', { h: [32, 40, 50, 180] }); L('M66 72V132M50 92H82', 5, plain ? INK : '#d99a10'); for (const [x, y] of [[30, 172], [44, 176], [92, 174], [106, 170], [68, 178]]) star(x, y, 6, '#ffffff'); star(66, 44, 8, '#f3c22c'); },
    grave() { P('M42 178V110Q42 88 66 88Q90 88 90 110V178Z', '#c3c7c0', { h: [40, 86, 60, 180] }); L('M54 114H78M56 124H76M58 134H74', 2); },
    cross() { P('M58 178V120H42V108H58V84H72V108H88V120H72V178Z', '#c3c7c0', { h: [40, 84, 62, 180] }); },
    chest() { P('M28 176V136H104V176Z', '#a3632c', { h: [28, 136, 56, 178] }); P('M28 136Q30 108 66 108Q102 108 104 136Z', '#b8733a'); P('M58 128H74V148H58Z', '#f3c22c'); dot(66, 140, 2.5); L('M40 136V176M92 136V176', 2.2); },
    open() { P('M28 176V140H104V176Z', '#a3632c', { h: [28, 140, 56, 178] }); P('M30 138L24 104Q66 90 108 104L102 138Z', '#6b3f1c', { dark: 1 }); },
    tent() { P('M10 178L60 84L118 178Z', '#b98d4e', { h: [8, 84, 58, 180] }); P('M52 178L62 104L84 178Z', '#3b2a22', { dark: 1 }); L('M60 84L56 70M60 84L66 70', 3); },
    well() { P('M24 178V138Q66 150 108 138V178Q66 190 24 178Z', '#b9bec4', { h: [22, 136, 52, 186] }); P('M24 138Q66 124 108 138Q66 152 24 138Z', '#2b2735', { dark: 1 }); limb('M32 138V78', 5, '#a8743a'); limb('M100 138V78', 5, '#a8743a'); P('M18 82L66 50L114 82Z', '#b5442e', { h: [16, 50, 58, 84] }); L('M66 82V124', 2); },
    folly() { P('M16 180V170H116V180Z', '#e6e8ea'); for (const x of [26, 46, 76, 96]) P(`M${x} 170V96H${x + 11}V170Z`, '#ffffff', { h: [x, 96, x + 5, 172] }); P('M14 96V86H118V96Z', '#e6e8ea'); P('M22 86Q24 44 66 40Q108 44 110 86Z', '#7fc3b0', { h: [20, 40, 54, 88] }); L('M66 40V26', 3); dot(66, 24, 4, plain ? INK : '#f3c22c'); },
    barrow() { P('M2 180Q20 96 66 92Q114 96 130 180Z', '#a9b070', { h: [2, 92, 50, 182] }); P('M48 180V136H86V180Z', '#2b2735', { dark: 1 }); P('M40 136V124H94V136Z', '#c3c7c0'); P('M42 180V136H52V180Z', '#c3c7c0'); P('M82 180V136H92V180Z', '#c3c7c0'); },
    pavilion() { limb('M20 178V92', 5, '#f3c22c'); limb('M112 178V92', 5, '#f3c22c'); P('M26 178V96H106V178Z', '#8c1722', { h: [26, 96, 60, 180], dark: 1 }); P('M8 96L66 40L124 96Q112 108 101 96Q90 108 78 96Q66 108 54 96Q42 108 31 96Q20 108 8 96Z', '#c22433', { h: [6, 40, 56, 108] }); P('M66 40L52 97Q66 108 80 97Z', '#ffffff'); L('M66 40V14', 3); P('M66 14L96 20L84 27L94 35L66 32Z', '#f3c22c'); },
    haystack() { P('M26 178Q22 128 66 104Q110 128 106 178Z', '#edc64a', { h: [22, 104, 56, 180] }); L('M50 130l8 10M70 124l-6 12M84 140l-8 12M44 156l10 8M74 160l10 8', 1.4); },
    crop() { for (let i = 0; i < 11; i++) { const x = 12 + i * 11; L(`M${x} 180Q${x + 2} 150 ${x + (i % 2 ? 5 : -3)} 130`, 2.4); L(`M${x} 180Q${x + 2} 150 ${x + (i % 2 ? 5 : -3)} 130`, 1.1, plain ? PAPER : '#c99a1c'); P(`M${x + (i % 2 ? 5 : -3) - 4} 134q4 -22 8 0q-4 8 -8 0Z`, '#f3c22c', { w: 1.1 }); } },
    seam() { P('M6 180Q14 120 40 112Q54 80 76 98Q108 96 126 180Z', '#b7a58c', { h: [4, 84, 56, 182] }); for (const [x, y] of [[46, 130], [72, 120], [92, 146], [60, 158], [34, 160]]) star(x, y, 5, '#f3c22c'); }
  };

  const H = {}; // sprite table
  const E = (k, o) => H[k] = () => human(o);
  E('lord', { body: 'armour', a: '#c22433', b: '#8c1722', hat: 'crown', style: 'short', beard: 14, hold: 'sword', back: 'cloak', cloak: '#c22433', hair: '#7a4320' });
  E('lady', { body: 'gown', a: '#2f8a5f', b: '#f4efdc', hat: 'coronet', style: 'long', hair: '#8a3f1c', hold: 'scroll' });
  E('priest', { body: 'cassock', a: '#3a3644', dark: 1, b: '#f3c22c', stole: 1, bands: 1, hat: 'wide', hatc: '#3a3644', style: 'short', hair: '#b9b5ad', hold: 'crook' });
  E('wizard', { body: 'robe', a: '#24599a', b: '#8fc1e3', stars: 1, hat: 'cone', beard: 46, beardc: '#f2efe6', hair: '#f2efe6', style: 'short', hold: 'staff' });
  for (const g of ['m', 'f']) {
    const hr = g === 'm' ? { style: 'short', beard: 8 } : { style: 'bun' }, sk = g === 'm' ? 'coat' : 'skirt';
    E('elder_' + g, { body: sk, a: '#9b8f7c', b: '#efe6d2', hat: g === 'm' ? 'cap' : 'bonnet', hatc: g === 'm' ? '#7b705f' : '#f6f6f0', hair: '#a9a29a', ...hr });
    E('knight_' + g, { body: 'armour', a: '#c22433', b: '#c22433', hat: 'helm', hatc: '#c22433', hold: 'sword', ...hr, beard: 0 });
    E('minister_' + g, { body: g === 'm' ? 'coat' : 'skirt', a: '#2f8a5f', b: '#f4efdc', hat: 'top', hatc: '#2b2735', hold: 'book', bookc: '#2f8a5f', ...hr, beard: 0, style: g === 'm' ? 'wig' : 'bun' });
    E('acolyte_' + g, { body: 'cassock', a: '#f4efdc', b: '#f3c22c', sash: '#d99a10', hat: g === 'f' ? 'bonnet' : null, hold: 'candle', ...hr, beard: 0 });
    E('illusionist_' + g, { body: 'robe', a: '#7d5fa8', b: '#e6d7f0', hat: 'feather', hatc: '#4a3570', hold: 'staff', orb: '#e6d7f0', ...hr, beard: 0 });
    E('summoner_' + g, { body: 'robe', a: '#24599a', b: '#f3c22c', hat: 'hood', hatc: '#24599a', hold: 'bell', ...hr, beard: g === 'm' ? 18 : 0 });
    E('elementalist_' + g, { body: 'robe', a: '#d9772a', b: '#f3c22c', hat: 'cone', hatc: '#24599a', hold: 'staff', orb: '#f3a01c', ...hr, beard: 0 });
    const cb = { body: g === 'm' ? 'smock' : 'skirt', hat: g === 'm' ? 'cap' : 'bonnet', hair: g === 'm' ? '#6b4a2b' : '#8a5a2b', style: 'short' };
    E('clan_lord_' + g, { ...cb, a: '#b98d4e', b: '#efe6d2', hatc: '#c22433', hold: 'pike' });
    E('clan_mason_' + g, { ...cb, a: '#b98d4e', b: '#efe6d2', hatc: '#c22433', hold: 'hammer' });
    E('clan_lady_' + g, { ...cb, a: '#8aa35a', b: '#efe6d2', hatc: g === 'm' ? '#2f8a5f' : '#f6f6f0', hold: 'sickle' });
    E('clan_pick_' + g, { ...cb, a: '#8aa35a', b: '#efe6d2', hatc: g === 'm' ? '#2f8a5f' : '#f6f6f0', hold: 'pick' });
    E('clan_priest_' + g, { ...cb, a: '#cdbd98', b: '#fff', hatc: '#d99a10', hold: 'candle' });
    E('clan_wizard_' + g, { ...cb, a: '#7d97b8', b: '#efe6d2', hatc: '#24599a', hold: 'book', bookc: '#24599a' });
  }
  E('bandit', { body: 'coat', a: '#6b7a3a', b: '#c9a86a', legs: '#8a6a4a', hat: 'tricorn', hatc: '#4a3a2a', mask: 1, style: 'short', hold: 'club' });
  E('chief', { body: 'coat', a: '#8c1722', b: '#f3c22c', legs: '#3b2a22', hat: 'feather', hatc: '#2b2735', beard: 20, hair: '#c4501c', style: 'short', hold: 'sword', back: 'cloak', cloak: '#6b7a3a' });
  E('necro', { body: 'robe', a: '#4b3d5e', dark: 1, b: '#9fb06a', hat: 'hood', hatc: '#3a2f4a', face: 'skull', hold: 'scythe' });
  E('trick', { body: 'harlequin', a: '#c22433', legs: '#24599a', hat: 'jester', hatc: '#24599a', style: 'short', hair: '#c4501c', hold: 'sceptre', sleeve: '#f3c22c' });
  E('herald', { body: 'robe', a: '#5fb0a8', b: '#d6f0ea', sash: '#2f7d8a', hat: 'shell', style: 'long', hair: '#3f7f6a', skin: '#cfe6e4', hold: 'halfsword' });
  E('king', { body: 'robe', a: '#c22433', b: '#f3c22c', ermine: 1, hat: 'crown', style: 'long', hair: '#f2efe6', beard: 34, beardc: '#f2efe6', hold: 'sceptre', back: 'cloak', cloak: '#8c1722' });
  E('guard', { body: 'armour', a: '#f3c22c', b: '#24599a', hat: 'helm', hatc: '#f3c22c', style: 'short', hold: 'pike' });
  E('merchant', { body: 'coat', a: '#b5642c', b: '#f3e3b8', hat: 'wide', hatc: '#6b4a2b', beard: 16, style: 'short', hair: '#3b2a22', back: 'pack' });
  E('ferryman', { body: 'robe', a: '#4a4a55', dark: 1, b: '#8a8a95', hat: 'hood', hatc: '#3a3a45', beard: 30, beardc: '#d5d5d0', hold: 'staff', orb: '#d5d5d0' });
  const mg = { a: '#262430', dark: 1, b: '#ffffff', magpie: 1 };
  E('mlord', { ...mg, body: 'armour', plate: '#3b3a48', hat: 'crown', style: 'short', beard: 10, hair: '#1b1824', hold: 'sword', back: 'cloak', cloak: '#2c5f8a' });
  E('mlady', { ...mg, body: 'gown', b: '#8fc1e3', magpie: 0, hat: 'coronet', style: 'long', hair: '#1b1824', hold: 'scroll' });
  E('mpriest', { ...mg, body: 'cassock', bands: 1, hat: 'wide', hatc: '#262430', style: 'short', hair: '#1b1824', hold: 'crook' });
  E('mwizard', { ...mg, body: 'robe', b: '#8fc1e3', magpie: 0, stars: 1, hat: 'cone', hatc: '#262430', beard: 30, hair: '#3b3a48', hold: 'staff' });
  E('mknight', { ...mg, body: 'armour', plate: '#3b3a48', hat: 'helm', hatc: '#2c5f8a', style: 'short', hold: 'pike' });
  H.skel = () => skeleton(); H.skelh = () => skeleton({ helm: 1, sash: '#7a2b2b' });
  H.straw = strawman; H.wolf = wolf; H.beast = beast;
  H.shade = () => { P('M40 176Q30 60 66 24Q104 60 92 176Q84 158 78 176Q70 158 64 176Q56 158 52 176Q46 160 40 176Z', '#c9ccd8', { h: [30, 30, 58, 178] }); dot(58, 62, 5); dot(76, 62, 5); P('M60 80Q67 76 74 80Q74 98 67 98Q60 98 60 80Z', '#1b1824', { dark: 1 }); };
  H.mote = () => { P('M66 92L78 120L108 124L84 142L92 172L66 156L40 172L48 142L24 124L54 120Z', '#f3c22c'); };
  H.door = () => { P('M22 180V70Q22 24 66 24Q110 24 110 70V180Z', '#c9cdd2', { h: [20, 24, 46, 182] }); P('M36 180V74Q36 38 66 38Q96 38 96 74V180Z', '#f3c22c'); L('M66 40V180', 2); star(66, 90, 14, '#ffffff'); };
  for (const k in trees) H[k] = trees[k];

  const cache = {};
  function sprite(key) {
    if (cache[key]) return cache[key];
    const out = {};
    for (const mode of ['col', 'plain']) {
      plain = mode === 'plain'; seed = 7;
      const a = mk(FW * S, FH * S); cx = a.getContext('2d'); cx.scale(S, S); cx.translate(0, 1);
      H[key]();
      const sil = mk(a.width, a.height), sc = sil.getContext('2d'); sc.drawImage(a, 0, 0); sc.globalCompositeOperation = 'source-in'; sc.fillStyle = PAPER; sc.fillRect(0, 0, a.width, a.height);
      const o = mk(a.width, a.height), oc = o.getContext('2d');
      for (let r = 2; r <= 6; r += 2) for (let i = 0; i < 12; i++) oc.drawImage(sil, Math.cos(i * Math.PI / 6) * r, Math.sin(i * Math.PI / 6) * r);
      oc.drawImage(a, 0, 0); out[mode] = o;
    }
    plain = false;
    return cache[key] = out;
  }
  const urls = {};
  function face(key, mode = 'col') { // head-and-shoulders for the panels
    const k = key + mode; if (urls[k]) return urls[k];
    const s = sprite(key)[mode], c = mk(120, 120), x = c.getContext('2d'); x.drawImage(s, 24 * S, 0, 86 * S, 86 * S, 0, 0, 120, 120); return urls[k] = c.toDataURL();
  }
  function whole(key, mode = 'col') { const k = 'w' + key + mode; return urls[k] || (urls[k] = sprite(key)[mode].toDataURL()); }

  /* the sun, printed with a face, as it should be */
  function sun() {
    const c = mk(512, 512); cx = c.getContext('2d'); plain = false; cx.translate(256, 256); cx.scale(2.4, 2.4);
    for (let i = 0; i < 16; i++) { cx.save(); cx.rotate(i * Math.PI / 8); P(i % 2 ? 'M-9 -58Q-14 -80 2 -92Q10 -78 9 -58Z' : 'M-11 -58L0 -102L11 -58Z', i % 2 ? '#f0862a' : '#f3c22c'); cx.restore(); }
    P('M-62 0a62 62 0 1 1 124 0a62 62 0 1 1 -124 0', '#ffd23c', { h: [-64, -60, -30, 60], w: 2.6 });
    L('M-34 -18q12 -10 24 0M10 -18q12 -10 24 0', 3); dot(-21, -8, 5); dot(22, -8, 5); L('M0 -8Q-8 12 2 16', 2.6); L('M-24 28Q0 46 26 28', 3.4); cx.globalAlpha = .5; dot(-36, 14, 9, '#e8643a'); dot(38, 14, 9, '#e8643a'); cx.globalAlpha = 1;
    return c;
  }

  /* a little scene for the chapbook pages: sprites on a painted ground */
  function vignette(list, o = {}) {
    const c = mk(880, 300), x = c.getContext('2d'); const sky = o.sky || ['#f7d9a0', '#9fd0de'], g = x.createLinearGradient(0, 0, 0, 220);
    g.addColorStop(0, sky[1]); g.addColorStop(1, sky[0]); x.fillStyle = g; x.fillRect(0, 0, 880, 300);
    x.strokeStyle = INK; x.globalAlpha = .3; for (let y = 10; y < 190; y += 9) { x.lineWidth = .4 + (190 - y) / 260; x.beginPath(); x.moveTo(0, y); x.lineTo(880, y); x.stroke(); } x.globalAlpha = 1;
    if (o.sun) { x.drawImage(sun(), 380, 10, 170, 170); }
    if (o.moon) { x.fillStyle = '#eef3f4'; x.beginPath(); x.arc(150, 70, 34, 0, 7); x.fill(); x.fillStyle = sky[1]; x.beginPath(); x.arc(164, 62, 30, 0, 7); x.fill(); }
    x.fillStyle = o.hill || '#7fae6a'; x.beginPath(); x.moveTo(0, 210); x.quadraticCurveTo(200, 150, 430, 200); x.quadraticCurveTo(660, 240, 880, 180); x.lineTo(880, 300); x.lineTo(0, 300); x.fill(); x.stroke();
    x.fillStyle = o.ground || '#c5d587'; x.beginPath(); x.moveTo(0, 246); x.quadraticCurveTo(440, 220, 880, 250); x.lineTo(880, 300); x.lineTo(0, 300); x.fill(); x.lineWidth = 1.5; x.stroke();
    for (const [k, px, h, flip, mode] of list) { const s = sprite(k)[mode || 'col'], w = h * FW / FH; x.save(); x.translate(px, 290); x.fillStyle = 'rgba(27,24,36,.28)'; x.beginPath(); x.ellipse(10, 0, w * .36, 8, 0, 0, 7); x.fill(); if (flip) x.scale(-1, 1); x.drawImage(s, -w / 2, -h, w, h); x.restore(); }
    x.strokeStyle = INK; x.lineWidth = 6; x.strokeRect(0, 0, 880, 300);
    return c.toDataURL();
  }
  return { sprite, face, whole, sun, vignette, mk, FW, FH, INK, PAPER, keys: H };
})();
