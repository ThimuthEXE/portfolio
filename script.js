// The sea on the homepage is a map drawn by a real neural network (2 inputs, two hidden layers of 14, 1 output).
// It trains in the browser on the coral and deep sea points you add, and predicts where coral is everywhere else.
// The boat only knows that prediction: it follows the safest way across the map the network has learned.
(() => {
  const canvas = document.getElementById('map');
  const ctx = canvas.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const SEA = '#c3e7f6', WAVE = '#4ba6d6', RIPPLE = '#93cbe7', CORAL = '#ff6a4d', INK = '#10231c';
  const SIZE = [2, 14, 14, 1];
  const MAX_DOTS = 60, TRAIN_STEPS = 900;

  // [x, y, colour] with x and y from -1 to 1, and colour 1 for coral or 0 for deep sea.
  let dots = [[.5,-.62,1],[.78,-.15,1],[.35,-.25,1],[.9,-.6,1],[.66,.02,1],[-.55,-.78,1],[-.35,-.6,1],
    [-.82,.02,0],[-.7,-.25,0],[-.35,.05,0],[0,-.1,0],[.05,-.8,0],[.85,.75,0],[-.95,-.6,0],[.2,.12,0]];
  const starters = new Set(dots);
  const text = document.querySelectorAll('.hero h1, .teach, .pill');
  const COLS = 56, ROWS = 32; // the boat's chart
  const chart = { risk: new Float32Array(COLS * ROWS), cost: new Float32Array(COLS * ROWS), price: new Float32Array(COLS * ROWS), text: new Uint8Array(COLS * ROWS) };
  const boat = { x: -999, y: 0, turn: 0, spin: 1, wake: [], stuck: false, leaving: false, exit: -1, best: Infinity, since: 0 };
  let clouds = [];
  const say = document.querySelector('.teach p');
  let last = 0;
  let ripples = [], cells = [], boxes = [], W = 0, H = 0, gap = 0, stale = true, visible = true;

  let seed = 7, step = 0, left = TRAIN_STEPS, colour = 1, frame = 0;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const weights = [], mean = [], spread = [];
  for (let l = 0; l < 3; l++) {
    const n = (SIZE[l] + 1) * SIZE[l + 1];
    weights.push(Float64Array.from({ length: n }, () => (random() * 2 - 1) * (l ? .7 : 1.4)));
    mean.push(new Float64Array(n));
    spread.push(new Float64Array(n));
  }

  function predict(x, y) {
    const layers = [[x * 2.4, y * 2.4]];
    for (let l = 0; l < 3; l++) {
      const input = layers[l], w = weights[l], n = SIZE[l], out = new Array(SIZE[l + 1]);
      for (let j = 0; j < out.length; j++) {
        const b = j * (n + 1);
        let z = w[b + n];
        for (let i = 0; i < n; i++) z += w[b + i] * input[i];
        out[j] = l < 2 ? Math.tanh(z) : 1 / (1 + Math.exp(-z));
      }
      layers.push(out);
    }
    return layers;
  }

  function learn() {
    const grads = weights.map((w) => new Float64Array(w.length));
    for (const [x, y, target] of dots) {
      const layers = predict(x, y);
      let error = [layers[3][0] - target];
      for (let l = 2; l >= 0; l--) {
        const n = SIZE[l], input = layers[l], w = weights[l], back = new Array(n).fill(0);
        error.forEach((e, j) => {
          const b = j * (n + 1);
          for (let i = 0; i < n; i++) { grads[l][b + i] += e * input[i]; back[i] += e * w[b + i]; }
          grads[l][b + n] += e;
        });
        error = back.map((e, i) => e * (1 - input[i] * input[i]));
      }
    }
    step++;
    const c1 = 1 - .9 ** step, c2 = 1 - .999 ** step;
    weights.forEach((w, l) => {
      const m = mean[l], v = spread[l];
      for (let i = 0; i < w.length; i++) {
        const g = grads[l][i] / dots.length + .0006 * w[i];
        m[i] = .9 * m[i] + .1 * g;
        v[i] = .999 * v[i] + .001 * g * g;
        w[i] -= .012 * (m[i] / c1) / (Math.sqrt(v[i] / c2) + 1e-8);
      }
    });
  }

  // Sizes the canvas and lays out the grid of dots.
  function layout() {
    const ratio = Math.min(devicePixelRatio || 1, 2), box = canvas.getBoundingClientRect();
    W = canvas.clientWidth; H = canvas.clientHeight; gap = Math.max(14, W / 72);
    canvas.width = Math.round(W * ratio); canvas.height = Math.round(H * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    boxes = [...text].map((el) => {
      const b = el.getBoundingClientRect();
      return [b.left - box.left - 18, b.top - box.top - 18, b.right - box.left + 18, b.bottom - box.top + 18];
    });
    for (let i = 0; i < COLS * ROWS; i++) {
      const x = (i % COLS + .5) / COLS * W, y = (Math.floor(i / COLS) + .5) / ROWS * H;
      chart.text[i] = boxes.some((b) => x > b[0] - 14 && y > b[1] - 22 && x < b[2] + 14 && y < b[3] + 14) ? 1 : 0;
    }
    cells = [];
    for (let r = -1, y = -gap * .37; y < H + gap; r++, y += gap * .87) {
      for (let x = r % 2 ? 0 : -gap / 2; x < W + gap; x += gap) cells.push({ x, y, size: 0 });
    }
    makeClouds();
    stale = true;
  }

  // Redraws the chart from what the network has learned, then checks the boat still has a way out.
  function plan() {
    const { risk, text: covered } = chart;
    for (let i = 0; i < COLS * ROWS; i++) {
      risk[i] = predict((i % COLS + .5) / COLS * 2 - 1, (Math.floor(i / COLS) + .5) / ROWS * 2 - 1)[3][0];
    }
    const near = (i) => { // coral next door counts too, so the boat keeps its distance
      const c = i % COLS, r = Math.floor(i / COLS);
      let worst = risk[i];
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        const cc = c + dc, rr = r + dr;
        if (cc >= 0 && cc < COLS && rr >= 0 && rr < ROWS) worst = Math.max(worst, risk[rr * COLS + cc]);
      }
      return worst;
    };
    risk.forEach((p, i) => {
      const close = near(i), r = Math.floor(i / COLS), edge = r < 2 || r > ROWS - 3 ? 3 : 0;
      chart.price[i] = 1 + edge + covered[i] * 12 + close ** 2 * 14 + (close > .45 ? 60 : 0) + (p > .5 ? 1e5 : 0);
    });
    course();
  }

  // Works out how hard it is to reach one way out from every square of the chart (Dijkstra).
  function steerTo(exit) {
    const { price, cost } = chart, queue = [];
    cost.fill(Infinity);
    boat.exit = exit; boat.best = Infinity;
    const push = (i) => { // small binary heap
      let k = queue.push(i) - 1;
      while (k > 0) {
        const up = (k - 1) >> 1;
        if (cost[queue[up]] <= cost[i]) break;
        queue[k] = queue[up]; queue[up] = i; k = up;
      }
    };
    const pop = () => {
      const top = queue[0], end = queue.pop();
      if (queue.length) {
        let k = 0;
        for (;;) {
          let kid = 2 * k + 1;
          if (kid >= queue.length) break;
          if (kid + 1 < queue.length && cost[queue[kid + 1]] < cost[queue[kid]]) kid++;
          if (cost[queue[kid]] >= cost[end]) break;
          queue[k] = queue[kid]; k = kid;
        }
        queue[k] = end;
      }
      return top;
    };
    cost[exit] = price[exit]; push(exit);
    while (queue.length) {
      const i = pop(), c = i % COLS, r = Math.floor(i / COLS), base = cost[i];
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        const cc = c + dc, rr = r + dr, n = rr * COLS + cc;
        if ((!dr && !dc) || cc < 0 || cc >= COLS || rr < 0 || rr >= ROWS || pinched(c, r, dc, dr)) continue;
        const next = base + price[n] * (dr && dc ? 1.414 : 1);
        if (next < cost[n] - 1e-3) { cost[n] = next; push(n); }
      }
    }
  }

  // True for a diagonal step that would squeeze past the corner of some coral.
  const pinched = (c, r, dc, dr) => dc && dr && (chart.risk[r * COLS + c + dc] > .5 || chart.risk[(r + dr) * COLS + c] > .5);
  const square = (x, y) => Math.max(0, Math.min(ROWS - 1, Math.floor(y / H * ROWS))) * COLS
    + Math.max(0, Math.min(COLS - 1, Math.floor(x / W * COLS)));
  const coralAt = (x, y) => predict(x / W * 2 - 1, y / H * 2 - 1)[3][0] > .5;

  // The way ahead: always step to the neighbouring square that is closest to the way out.
  function route(x, y) {
    const path = [];
    let i = square(x, y);
    for (let n = 0; n < COLS * 3; n++) {
      const c = i % COLS, r = Math.floor(i / COLS);
      let best = i;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        const cc = c + dc, rr = r + dr;
        if (cc >= 0 && cc < COLS && rr >= 0 && rr < ROWS && !pinched(c, r, dc, dr) && chart.cost[rr * COLS + cc] < chart.cost[best]) best = rr * COLS + cc;
      }
      if (best === i) break;
      i = best;
      path.push([(i % COLS + .5) / COLS * W, (Math.floor(i / COLS) + .5) / ROWS * H, chart.risk[i]]);
    }
    return path;
  }

  const middle = (i) => [(i % COLS + .5) / COLS * W, (Math.floor(i / COLS) + .5) / ROWS * H];
  const any = (list) => list[Math.floor(Math.random() * list.length)];
  const OUT = [[-1, 0], [0, -1], [1, 0], [0, 1]]; // left, top, right, bottom
  const sideOf = (i) => {
    const c = i % COLS, r = Math.floor(i / COLS);
    return c === 0 ? 0 : r === 0 ? 1 : c === COLS - 1 ? 2 : r === ROWS - 1 ? 3 : -1;
  };

  // The squares along each side of the screen that the boat could use, leaving out corners.
  // It only slips out from under the words when a side has no other opening.
  function gates(allowed) {
    const sides = [[], [], [], []], under = [[], [], [], []];
    for (let i = 0; i < COLS * ROWS; i++) {
      const side = sideOf(i), c = i % COLS, r = Math.floor(i / COLS);
      if (side < 0 || chart.risk[i] > .5 || !allowed(i)) continue;
      if ((c < 2 || c > COLS - 3) && (r < 2 || r > ROWS - 3)) continue;
      (chart.text[i] ? under : sides)[side].push(i);
    }
    return sides.map((list, n) => list.length ? list : under[n]);
  }

  function reachable(from) { // every square joined to this one by open water
    const seen = new Uint8Array(COLS * ROWS), queue = [from];
    while (queue.length) {
      const i = queue.pop(), c = i % COLS;
      if (seen[i] || chart.risk[i] > .5) continue;
      seen[i] = 1;
      if (c > 0) queue.push(i - 1);
      if (c < COLS - 1) queue.push(i + 1);
      if (i >= COLS) queue.push(i - COLS);
      if (i < COLS * (ROWS - 1)) queue.push(i + COLS);
    }
    return seen;
  }

  // A random way out: another side if it can, a good distance away, and clear of coral.
  function wayOut(from, desperate) {
    const open = reachable(from), [x, y] = middle(from), span = Math.min(W, H), home = sideOf(from);
    const far = (i) => { const [a, b] = middle(i); return Math.hypot(a - x, b - y); };
    const tries = [
      (i) => sideOf(i) !== home && far(i) > span * .5 && chart.price[i] < 60,
      (i) => far(i) > span * .4,
      () => desperate,
    ];
    for (const fits of tries) {
      const sides = gates((i) => open[i] && fits(i)).filter((list) => list.length);
      if (sides.length) return any(any(sides));
    }
    return -1;
  }

  function harbour() { // start a new trip from a random side
    Object.assign(boat, { wake: [], stuck: false, leaving: false, exit: -1 });
    for (const limit of [60, 1e5]) {
      const sides = gates((i) => chart.price[i] < limit).filter((list) => list.length);
      for (let n = 0; n < 10 && sides.length; n++) {
        const from = any(any(sides)), exit = wayOut(from);
        if (exit < 0) continue;
        const [x, y] = middle(from), [ox, oy] = OUT[sideOf(from)], off = still.matches ? -45 : 30;
        boat.x = (ox ? (ox < 0 ? 0 : W) : x) + ox * off;
        boat.y = (oy ? (oy < 0 ? 0 : H) : y) + oy * off;
        boat.turn = Math.atan2(-oy, -ox);
        steerTo(exit);
        return;
      }
    }
    let start = 0; // no way across: wait in open sea
    for (let i = 0, low = Infinity; i < COLS * ROWS; i++) {
      const c = i % COLS, r = Math.floor(i / COLS), edge = c < 4 || c > COLS - 5 || r < 4 || r > ROWS - 5;
      const score = chart.risk[i] + chart.text[i] * .3 + edge * .3;
      if (score < low) { low = score; start = i; }
    }
    [boat.x, boat.y] = middle(start);
    boat.turn = 0; boat.stuck = true;
  }

  const away = (by) => boat.x < -by || boat.y < -by || boat.x > W + by || boat.y > H + by;

  function course() { // the chart has changed: keep the same way out if it's still open, or find another
    if (boat.leaving) return;
    let from = square(boat.x, boat.y);
    if (away(0)) { // still coming in: only start again if this trip has become impossible
      if (boat.exit >= 0 && reachable(from)[boat.exit]) steerTo(boat.exit); else harbour();
      return;
    }
    if (chart.risk[from] > .5) { const open = shore(); from = open ? square(...open) : -1; }
    const exit = from < 0 ? -1 : boat.exit >= 0 && reachable(from)[boat.exit] ? boat.exit : wayOut(from, true);
    if (exit >= 0) steerTo(exit); else boat.exit = -1;
  }

  const hidden = (i) => chart.text[i] || i % COLS < 2 || i % COLS > COLS - 3 || i < COLS * 2 || i >= COLS * (ROWS - 2);

  function shore(inView) { // the nearest open water, clear of the words and edges if it has to be in view
    let near = null, low = Infinity;
    for (let i = 0; i < COLS * ROWS; i++) {
      if (chart.risk[i] > .45 || (inView && hidden(i))) continue;
      const x = (i % COLS + .5) / COLS * W, y = (Math.floor(i / COLS) + .5) / ROWS * H, d = Math.hypot(x - boat.x, y - boat.y);
      if (d < low) { low = d; near = [x, y]; }
    }
    return near;
  }

  function sail(now) {
    const dt = Math.min(.05, (now - last) / 1000 || 0);
    last = now;
    if (away(42)) harbour();
    if (boat.exit >= 0 && square(boat.x, boat.y) === boat.exit && !away(0)) boat.leaving = true;
    const path = boat.leaving || boat.exit < 0 ? [] : route(boat.x, boat.y), speed = Math.max(46, W * .055), SPIN = 1.7;
    const clear = (from) => { // the nearest clear heading to the one it wants
      for (let n = 0; n < 24; n++) {
        const turn = from + Math.ceil(n / 2) * (n % 2 ? .27 : -.27);
        if (!coralAt(...step(turn))) return turn;
      }
      return from;
    };
    const step = (a) => [boat.x + Math.cos(a) * speed * dt, boat.y + Math.sin(a) * speed * dt];
    const togo = chart.cost[square(boat.x, boat.y)];
    if (togo < boat.best - .01 || boat.stuck) { boat.best = togo; boat.since = now; }
    const wedged = now - boat.since > 2500; // dithering at a tight corner: ease past its edge
    const trapped = !wedged && coralAt(boat.x, boat.y);
    const open = trapped && shore(), wasStuck = boat.stuck;
    boat.stuck = boat.exit < 0 && !open; // no way out: go round in circles until the map changes
    if (boat.stuck && !wasStuck) { // turn towards the side with more room
      const room = (spin) => {
        const r = speed / SPIN, a = boat.turn + spin * Math.PI / 2, cx = boat.x + Math.cos(a) * r, cy = boat.y + Math.sin(a) * r;
        let free = 0;
        for (let k = 0; k < 12; k++) if (!coralAt(cx + Math.cos(k * .524) * r, cy + Math.sin(k * .524) * r)) free++;
        return free;
      };
      boat.spin = room(1) >= room(-1) ? 1 : -1;
    }
    if (!still.matches) {
      if (boat.stuck) {
        const clearing = hidden(square(boat.x, boat.y)) && shore(true);
        let by = boat.spin * SPIN * dt;
        if (clearing) { // come out from behind the words first
          const angle = Math.atan2(clearing[1] - boat.y, clearing[0] - boat.x) - boat.turn;
          by = Math.max(-3 * dt, Math.min(3 * dt, Math.atan2(Math.sin(angle), Math.cos(angle))));
        }
        boat.turn = clear(boat.turn + by);
      }
      else {
        const [ox, oy] = OUT[Math.max(0, sideOf(boat.exit))];
        const aim = (!boat.leaving && open) || path[Math.min(3, path.length - 1)] || [boat.x + ox * 80, boat.y + oy * 80];
        let angle = Math.atan2(aim[1] - boat.y, aim[0] - boat.x) - boat.turn;
        angle = Math.atan2(Math.sin(angle), Math.cos(angle));
        boat.turn += angle * Math.min(1, dt * 4);
        // never cut a corner through coral
        if (!trapped && !away(0) && path[0] && (wedged || coralAt(...step(boat.turn)))) {
          const ahead = Math.atan2(path[0][1] - boat.y, path[0][0] - boat.x);
          boat.turn = wedged ? ahead : clear(ahead);
        }
      }
      const to = step(boat.turn);
      if (trapped || boat.leaving || wedged || away(0) || !coralAt(...to)) [boat.x, boat.y] = to;
      const tail = boat.wake.at(-1);
      if (!tail || Math.hypot(tail[0] - boat.x, tail[1] - boat.y) > 13) boat.wake.push([boat.x, boat.y]);
      if (boat.wake.length > 12) boat.wake.shift();
    }
    return path;
  }

  // The boat from above: pointed bow, cabin and windscreen.
  function drawBoat(path) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    boat.wake.slice(0, -1).forEach(([x, y], i) => { const r = 1 + i * .4; ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 7); });
    ctx.fill();
    ctx.fillStyle = INK; // the planned route
    ctx.beginPath();
    for (let i = 2; i < path.length; i += 2) { const [x, y] = path[i]; ctx.moveTo(x + 2.6, y); ctx.arc(x, y, 2.6, 0, 7); }
    ctx.fill();
    const k = W < 700 ? .8 : 1.1, hull = new Path2D('M32 0 C22 -11 8 -13 -6 -13 L-20 -12 Q-25 -11 -25 -7 L-25 7 Q-25 11 -20 12 L-6 13 C8 13 22 11 32 0 Z');
    const place = (x, y) => { ctx.translate(x, y); ctx.rotate(boat.turn); ctx.scale(k, k); };
    ctx.save(); place(boat.x + 5, boat.y + 8); ctx.fillStyle = 'rgba(16,35,28,.22)'; ctx.fill(hull); ctx.restore();
    ctx.save(); place(boat.x, boat.y);
    ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.strokeStyle = INK;
    ctx.fillStyle = '#ffffff'; ctx.fill(hull); ctx.stroke(hull);
    ctx.fillStyle = INK; ctx.beginPath(); ctx.roundRect(-13, -7.5, 21, 15, 4); ctx.fill();
    ctx.fillStyle = WAVE; ctx.fill(new Path2D('M2 -5 L6 -4 L6 4 L2 5 Z'));
    ctx.beginPath(); ctx.moveTo(-19, -6); ctx.lineTo(-19, 6); ctx.stroke();
    ctx.restore();
  }

  // Clouds are made of dots too: big ones in the middle that join up, small ones at the edge.
  function makeClouds() {
    const k = W < 700 ? .6 : Math.min(1.5, W / 1366), ratio = Math.min(devicePixelRatio || 1, 2);
    const shapes = [
      [[70, 75, 44], [120, 55, 54], [175, 72, 48], [215, 84, 30]],
      [[55, 62, 36], [100, 50, 44], [140, 66, 36]],
      [[60, 80, 40], [105, 62, 48], [160, 52, 46], [205, 74, 42], [250, 86, 26]],
    ];
    const spots = [[.3, .17, 9], [.72, .46, 13], [.97, .1, 7]];
    clouds = shapes.slice(0, W < 700 ? 2 : 3).map((puffs, n) => {
      const white = document.createElement('canvas'), shade = document.createElement('canvas');
      const w = 300 * k, h = 140 * k;
      for (const [sheet, fill] of [[white, '#ffffff'], [shade, INK]]) {
        sheet.width = Math.ceil(w * ratio); sheet.height = Math.ceil(h * ratio);
        const c = sheet.getContext('2d');
        c.scale(ratio * k, ratio * k); c.fillStyle = fill; c.beginPath();
        for (let r = 0, y = 4; y < 140; r++, y += 7) for (let x = r % 2 ? 4 : 8; x < 300; x += 8) {
          const deep = Math.max(...puffs.map(([px, py, pr]) => 1 - Math.hypot(x - px, y - py) / pr));
          const size = Math.min(5.4, deep * 15);
          if (size > .6) { c.moveTo(x + size, y); c.arc(x, y, size, 0, 7); }
        }
        c.fill();
      }
      return { white, shade, w, h, x: spots[n][0], y: spots[n][1], speed: spots[n][2] };
    });
  }

  function drawClouds(now) {
    const t = still.matches ? 0 : now / 1000;
    const placed = clouds.map((c) => ({ c, x: (c.x * W + t * c.speed) % (W + c.w * 2) - c.w, y: c.y * H }));
    ctx.globalAlpha = .13;
    for (const { c, x, y } of placed) ctx.drawImage(c.shade, x + 20, y + 34, c.w, c.h);
    ctx.globalAlpha = .94;
    for (const { c, x, y } of placed) ctx.drawImage(c.white, x, y, c.w, c.h);
    ctx.globalAlpha = 1;
  }

  function draw(now) {
    if (stale) { // only ask the network again after it has learned something
      for (const c of cells) c.coral = predict(c.x / W * 2 - 1, c.y / H * 2 - 1)[3][0];
      if (left <= 0 || left % 36 === 0) plan(); // a few times a second is enough while it learns
      stale = false;
    }
    const calm = still.matches;
    ripples = calm ? [] : ripples.filter((r) => now - r.start < 1300);
    const reef = new Path2D(), water = new Path2D();
    for (const c of cells) {
      const sea = 1 - c.coral, swell = calm ? .5 : Math.sin(now * .0006 + c.x * .004 - c.y * .009);
      let x = c.x + (calm ? 0 : Math.sin(now * .0005 + c.y * .006) * gap * .1 * sea);
      let y = c.y + (calm ? 0 : swell * gap * .1 * sea);
      for (const r of ripples) {
        const age = now - r.start, dx = c.x - r.x, dy = c.y - r.y, d = Math.hypot(dx, dy) || 1;
        const off = Math.abs(d - age * .55);
        if (off < 70) {
          const push = (1 - off / 70) * 20 * (1 - age / 1300) / d;
          x += dx * push; y += dy * push;
        }
      }
      const coral = gap * .62 * c.coral, wave = gap * (.13 + .035 * swell) * sea;
      if (coral > .7) { reef.moveTo(x + coral, y); reef.arc(x, y, coral, 0, 7); }
      if (wave > .5 && coral < wave * 2) { water.moveTo(x + wave, y); water.arc(x, y, wave, 0, 7); }
    }
    ctx.fillStyle = SEA; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = RIPPLE; ctx.fill(water);
    ctx.fillStyle = CORAL; ctx.fill(reef);
    ctx.lineWidth = 4;
    ctx.strokeStyle = INK;
    // The network still learns from starting dots that fall behind text, but they aren't drawn.
    for (const dot of dots) {
      const [x, y, c, born] = dot, px = (x + 1) / 2 * W, py = (y + 1) / 2 * H;
      if (starters.has(dot) && boxes.some((b) => px > b[0] && py > b[1] && px < b[2] && py < b[3])) continue;
      const age = born && !calm ? Math.min(1, (now - born) / 380) : 1; // new dots pop in
      ctx.beginPath();
      ctx.arc(px, py, 13 * Math.max(0, 1 + 2.7 * (age - 1) ** 3 + 1.7 * (age - 1) ** 2), 0, 7);
      ctx.fillStyle = c ? CORAL : WAVE;
      ctx.fill();
      ctx.stroke();
    }
    const path = sail(now);
    drawBoat(away(0) && left > 0 ? [] : path); // no route until the map has settled or the boat is in view
    drawClouds(now);
    const words = boat.stuck && left <= 0 ? 'No way through. Add deep sea to help.' : 'Add coral. Watch the boat learn a new way.';
    if (say.textContent !== words) say.textContent = words;
  }

  function tick(now) {
    frame = 0;
    if (left > 0) {
      for (let i = still.matches ? left : 6; i > 0; i--) learn();
      left = still.matches ? 0 : left - 6;
      stale = true;
    }
    draw(now);
    if (!still.matches) wake();
  }
  function wake() {
    if (!frame && visible) frame = requestAnimationFrame(tick);
  }

  function add(...more) {
    const now = performance.now();
    dots = dots.concat(more.map((d, i) => [...d, now + i * 90])).slice(-MAX_DOTS);
    more.forEach(([x, y], i) => ripples.push({ x: (x + 1) / 2 * W, y: (y + 1) / 2 * H, start: now + i * 90 }));
    left = TRAIN_STEPS;
    wake();
  }

  canvas.addEventListener('click', (e) => {
    const box = canvas.getBoundingClientRect();
    add([(e.clientX - box.left) / box.width * 2 - 1, (e.clientY - box.top) / box.height * 2 - 1, colour]);
  });
  const colourButtons = document.querySelectorAll('[data-colour]');
  colourButtons.forEach((button) => button.addEventListener('click', () => {
    colour = Number(button.dataset.colour);
    colourButtons.forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
  }));
  document.getElementById('surprise').addEventListener('click', () => {
    const first = Math.random() < .5 ? 1 : 0;
    add(...[first, 1 - first, 1 - first, first].map((c) => [Math.random() * 1.8 - .9, Math.random() * 1.3 - .9, c]));
  });
  const refit = () => { layout(); wake(); };
  addEventListener('resize', refit);
  document.fonts.ready.then(refit);
  still.addEventListener('change', wake);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; wake(); }).observe(canvas); // rest when off screen

  for (let i = 0; i < 400; i++) learn();
  layout();
  draw(performance.now());
  wake();
})();
