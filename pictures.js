// The dot pictures on the homepage cards and in the Next section of each project page.
// What each project picture does when you point at it. Pictures are 30 by 21 dots, one letter per dot:
// later letters are bigger dots, and capitals use the picture's second colour.
const PICTURES = {
  'orb': 'dddeeddegijkkkjjkkkjigeddeedddddeeddehjkjihgffghijkjheddeedddeeddehjkigeddddddegikjheddeeddeedegjkifddefggfeddfikjgedeedeeddfikifdehkmnnmkhedfikifddeeeedehkjfdeinpqqqqpniedfjkhedeeeddfikhedinqpmkkmpqnidehkifddeeddgjjfdflqojfWWfjoqlfdfjjgddeedehkiediopkeWWWWekpoideikhedeedehkieejpohWWWWWWhopjeeikhedeedehkieekpogWWWWWWgopkeeikhedeedehkieejpohWWWWWWhopjeeikhedeedehkiediopkeWWWWekpoideikhedeeddgjjfdflqojfWWfjoqlfdfjjgddeeddfikhedinqpmkkmpqnidehkifddeeedehkjfdeinpqqqqpniedfjkhedeeeeddfikifdehkmnnmkhedfikifddeedeedegjkifddefggfeddfikjgedeeddeeddehjkigeddddddegikjheddeedddeeddehjkjihgffghijkjheddeedddddeeddegijkkkjjkkkjigeddeeddd',
  'traffic-lights': 'eeeeeeeeeeeeennnnneeeeeeeeeeeeeeeeeeeeeeeeennnnneeeeeeeeeeeeeeeeeeeeeeeeeXXnnneeeeeeeeeeeeeeeeeeeeeeeeeXXnnneeeeeeeeeeeeeeeeeeeeeeeeeXXnnneeeeeeeeeeeeeeeeeeeeeeeeennnnneeeeeeeeeeeeeeeeeeeeeeeeennnnneeeeeeeeeeeeeeeeeeeeeeeeennnnneeeeeeeeeeeennnnnnnnnnnnnnnnnnnnnnnXXXnnnnnnnnnnnnnnnnnnnnnnnnnnnXXXnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnnXXXnXXXnXXXnnnnnnnnnnnnnnnnnnnXXXnXXXnXXXnnnnnnnnnnnnnnnnnnneeeeeeeeeeeeennnnneeeeeeeeeeeeeeeeeeeeeeeeennnnneeeeeeeeeeeeeeeeeeeeeeeeennnnneeeeeeeeeeeeeeeeeeeeeeeeennnnneeeeeeeeeeeeeeeeeeeeeeeeennnnneeeeeeeeeeeeeeeeeeeeeeeeennnnneeeeeeeeeeeeeeeeeeeeeeeeennnnneeeeeeeeeeeeeeeeeeeeeeeeennnnneeeeeeeeeeee',
  'astra': 'cccccccccccccccccccccccccccccccccccccccccccccccccccccccXXccccccccccccigghiklosccccccXXXXccccccccccfeeffhikmpscccccXXXXcccccccccedddefghjloquccccXXXXcccccccceddddefghjlnqtxccccXXccccccccgdddddefgijlnqtwzcccccccccccccfdddddefgikloqtwzcccccccccccccfddddefghjkmoqtwzccccccccccccifeeeefghiklnpruxzzcccccccccccjgffffghijlmoqsvyzzccccccccccckhggghhijkmopruwzzzcccccccccccnjiiiijklmnprtvyzzzcccccccccccclkjjkklmoprtuxzzzcccccccccccccomllmmnoprtuwzzzzccccccccccccccpoooppqrtvxzzzzccccccccccccccctrqqrstuvxzzzzzccccccccccccccccwuuuuvxyzzzzzcccccccccccccccccczyyyzzzzzzzcccccccccccccccccccccczzzzzcccccccccccccccccccccccccccccccccccccccccccc',
  'pi': 'dddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddwwwwwwwwwwwwwwwwwwwwddddddddddwwwwwwwwwwwwwwwwwwwwddddddddddddwwwWWWWWwwwwwwwwwwddddddddddddwwwwwwwwwwwwwwwwwwdddddddddddddddwwwdddddwwwdddddddddddddddddddwwwdddddwwwdddddddddddddddddddwwwdddddwwwdddddddddddddddddddwwwdddddwwwddddddddddddddddddwwwwdddddwwwddddddddddddddddddwwwddddddwwwddddddddddddddddddwwwddddddwwwddddddddddddddddddwwwddddddwwwdddddddddddddddddwwwwddddddwwwwwdddddddddddddddwwwwddddddwwwwwddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddddd',
};
const SCENES = (() => {
  const CORAL = '#ff6a4d', MINT = '#cdeedd', INK = '#10231c';
  const ease = (t) => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
  const mix = (a, b, t) => a + (b - a) * t;
  // Each scene gets the seconds since it began, a dot(col, row, radius, colour) brush measured in dots,
  // every dot of the picture, and how many extra columns the card shows on each side.

  // Project ORB: trust spreads outwards as a stranger, friend, teacher and then parent is talking.
  function orb(t, dot, dots) {
    const levels = [.2, .55, .85, .95, .2], n = Math.floor(t / 1.1), trust = mix(levels[n % 4], levels[n % 4 + 1], ease(t % 1.1 / .55)), start = ease(t / .4);
    for (const d of dots) {
      const far = Math.hypot(d.col - 14.5, d.row - 10) / 10.5, inside = ease((trust - far) * 9 + .5);
      const size = inside > .04 ? Math.max(.06, mix(d.second ? .08 : d.size, .52 - .2 * far, inside)) : d.second ? .1 : d.size;
      dot(d.col, d.row, mix(d.size, size, start), start < .5 ? d.colour : inside > .3 ? CORAL : MINT);
    }
  }

  // AI traffic lights: the long queue goes first, then the other road. The loop ends where the picture began.
  function traffic(t, dot, dots, spare) {
    const LOOP = 7.4, now = t % LOOP, away = 30 + spare + 2;
    for (const d of dots) dot(d.col, d.row, d.second ? .26 : d.size, INK);
    const go = (s) => s <= 0 ? 0 : s < .8 ? 8 * s * s : 5.12 + 12.8 * (s - .8); // pulls off, then cruises
    const car = (x, y, across) => {
      for (let a = 0; a < 3; a++) for (let b = 0; b < 2; b++) dot(x + (across ? a : b), y + (across ? b : a), .47, CORAL);
    };
    const arrive = (from, to, begin) => mix(from, to, 1 - (1 - Math.min(1, Math.max(0, (now - begin) / 2.2))) ** 2);
    [0, 4, 8].forEach((x, i) => {
      const out = x + go(now - .25 - (2 - i) * .22);
      car(now < 4.4 ? out : arrive(-spare - 12 + x, x, 4.6 + (2 - i) * .2), 11, true);
    });
    car(now < 4.2 ? 23 - go(now - .25) : arrive(away, 23, 4.8), 8, true);
    car(13, now < 3.1 ? mix(2, 4, ease(now / 1.2)) : now < 5 ? 4 + go(now - 3.2) : arrive(-4, 2, 5.1), false);
    const light = (col, row, on) => { dot(col, row, .62, INK); dot(col, row, .4, on ? MINT : CORAL); };
    light(11.5, 14.2, now > .2 && now < 2.7);
    light(11.3, 6.2, now > 3.1 && now < 4.8);
  }

  // ASTRA-1: a dust storm blows across Mars.
  function storm(t, dot, dots) {
    const start = ease(t / .7);
    for (const d of dots) {
      const x = d.col - t * 9, wave = Math.sin(x * .33 + Math.sin(d.row * .55) * 1.4) + Math.sin(x * .19 - d.row * .42 + 1);
      const dust = ease((wave - .35) / 1.1) * start;
      dot(d.col + dust * .35, d.row, mix(d.size, d.second ? d.size * .75 : .1 + .26 * dust + d.size * .25, dust), dust > .3 && !d.second ? '#ffffff' : d.colour);
    }
  }

  // Words in pi: a search sweeps through the digits, and the words it finds light up.
  const WORDS = [[7, 4, 4], [16, 5, 5], [18, 7, 3], [10, 9, 3], [18, 10, 3], [9, 14, 3], [18, 16, 4], [8, 17, 4]]; // col, row, letters
  function words(t, dot, dots) {
    const LOOP = 4.6, now = t % LOOP, scan = -2 + now * 13;
    for (const d of dots) {
      const near = Math.max(0, 1 - Math.abs(d.col - scan) / 1.8);
      const word = d.size > .3 && WORDS.find(([c, r, n]) => d.row === r && d.col >= c && d.col < c + n);
      const since = word ? now - (d.col + 2) / 13 : -1, fade = ease((LOOP - now) / .4);
      const found = d.second || (since > 0 && fade > .5), pop = since > 0 && since < .35 ? Math.sin(since / .35 * Math.PI) * .16 : 0;
      dot(d.col, d.row, Math.min(.62, d.size + near * .14 + pop), found ? CORAL : INK);
    }
  }
  return { orb, 'traffic-lights': traffic, astra: storm, pi: words };
})();

// Each project picture flies together from loose dots when you scroll to it, and plays its scene when you point at it.
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.documentElement.classList.add('motion');
  const COLS = 30, ROWS = 21, FLIGHT = 900, STAGGER = 700, FADE = 350;
  const COLOURS = { 'orb': ['#cdeedd', '#ff6a4d'], 'traffic-lights': ['#10231c', '#ff6a4d'], 'astra': ['#10231c', '#cdeedd'], 'pi': ['#10231c', '#ff6a4d'] };

  const seen = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    seen.unobserve(e.target);
    e.target.classList.add('seen');
    e.target.dispatchEvent(new Event('seen'));
  }), { threshold: .3 });

  document.querySelectorAll('.tile, .next').forEach(async (tile) => {
    const img = tile.querySelector('img'), canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
    const sheet = document.createElement('canvas'); // the finished picture; each dot is cut from it
    let start = 0, frame = 0, box = {}, ratio = 1;
    // When the picture is narrower than its card, its outer columns repeat to fill the width.
    const leftEdge = img.src.includes('traffic') ? 3 : 0; // column 0 of that picture is a car
    let parts = [], spare = 0;
    const name = img.src.match(/([\w-]+)\.svg/)[1], scene = SCENES[name], colours = COLOURS[name];
    let playing = false, began = 0, ended = -1e9, dots = [];
    function makeParts() {
      parts = [];
      for (let col = -spare; col < COLS + spare; col++) for (let row = 0; row < ROWS; row++) {
        const angle = Math.random() * 7, far = .2 + Math.random() * .5;
        parts.push({ col, row, from: col < 0 ? leftEdge : Math.min(col, COLS - 1),
          dx: Math.cos(angle) * far, dy: Math.sin(angle) * far,
          wait: (Math.min(1, Math.hypot(col - 14.5, row - 10) / 18) * .7 + Math.random() * .3) * STAGGER });
      }
      dots = parts.map(({ col, row, from }) => {
        const code = PICTURES[name].charCodeAt(row * COLS + from), second = code < 97;
        return { col, row, second, size: (code - (second ? 65 : 97)) * .021, colour: colours[second ? 1 : 0] };
      });
    }

    function layout() {
      ratio = Math.min(devicePixelRatio || 1, 2);
      box = { x: img.offsetLeft, y: img.offsetTop, w: img.offsetWidth, h: img.offsetHeight };
      const style = getComputedStyle(tile), room = tile.clientWidth - parseFloat(style.paddingLeft) * 2 - box.w;
      spare = style.display === 'flex' && tile.matches('.tile') ? Math.max(0, Math.round(room / 2 / (box.w / COLS))) : 0;
      makeParts();
      canvas.width = Math.round(tile.clientWidth * ratio); canvas.height = Math.round(tile.clientHeight * ratio);
      sheet.width = Math.round(box.w * ratio); sheet.height = Math.round(box.h * ratio);
      sheet.getContext('2d').drawImage(img, 0, 0, sheet.width, sheet.height);
      wake();
    }
    function tick(now) {
      frame = 0;
      if (!start) return;
      const age = now - start, landed = age > FLIGHT + STAGGER, size = box.w / COLS, cut = sheet.width / COLS;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, tile.clientWidth, tile.clientHeight);
      const show = !landed ? 0 : playing ? 1 : Math.max(0, 1 - (now - ended) / FADE); // how much of the scene to show
      if (show) {
        if (!began) began = now;
        ctx.save();
        ctx.beginPath(); ctx.rect(box.x - spare * size, box.y, box.w + spare * 2 * size, box.h); ctx.clip(); // stay inside the picture
        ctx.globalAlpha = show;
        scene((now - began) / 1000, (col, row, r, colour) => {
          ctx.fillStyle = colour;
          ctx.beginPath(); ctx.arc(box.x + (col + .5) * size, box.y + (row + .5) * size, r * size, 0, 7); ctx.fill();
        }, dots, spare);
        ctx.restore();
        ctx.globalAlpha = 1 - show;
        wake();
        if (show === 1) return;
      } else began = 0;
      if (landed) ctx.drawImage(sheet, box.x, box.y, box.w, box.h);
      for (const p of parts) {
        if (landed && p.col === p.from) continue; // already drawn in one piece
        const t = Math.min(1, Math.max(0, (age - p.wait) / FLIGHT));
        if (!t) continue;
        const away = (1 - t) ** 3, s = size * (1 - away);
        const x = box.x + (p.col + .5) * size + p.dx * box.w * away, y = box.y + (p.row + .5) * size + p.dy * box.w * away;
        ctx.drawImage(sheet, p.from * cut, p.row * cut, cut, cut, x - s / 2, y - s / 2, s, s);
      }
      ctx.globalAlpha = 1;
      if (!landed) wake();
    }
    const play = () => { if (!playing) { playing = true; wake(); } };
    const stop = () => { if (playing) { playing = false; ended = performance.now(); wake(); } };
    function wake() { if (!frame) frame = requestAnimationFrame(tick); }

    try { await img.decode(); } catch { seen.observe(tile); return; } // keep the plain picture
    canvas.setAttribute('aria-hidden', 'true');
    tile.prepend(canvas);
    layout();
    img.style.visibility = 'hidden';
    tile.addEventListener('seen', () => { start = performance.now(); wake(); });
    new ResizeObserver(layout).observe(tile);
    seen.observe(tile);
    if (matchMedia('(hover: hover)').matches) {
      tile.addEventListener('pointerenter', play);
      tile.addEventListener('pointerleave', stop);
    } else { // touch screens have no pointer, so each scene plays once when its card is in view
      const watch = new IntersectionObserver(([e]) => {
        if (!e.isIntersecting) return;
        watch.disconnect();
        setTimeout(play, FLIGHT + STAGGER + 300);
        setTimeout(stop, FLIGHT + STAGGER + 7700);
      }, { threshold: .9 });
      watch.observe(tile);
    }
    tile.addEventListener('focus', () => { if (tile.matches(':focus-visible')) play(); });
    tile.addEventListener('blur', stop);
  });
  document.querySelectorAll('.about, footer').forEach((el) => seen.observe(el));
})();
