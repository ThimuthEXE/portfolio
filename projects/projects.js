// The things you can try on each project page.
const INK = '#10231c', MINT = '#cdeedd', CORAL = '#ff6a4d';
const byId = (id) => document.getElementById(id);
const press = (buttons, chosen) => buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === chosen)));
const SVG = 'http://www.w3.org/2000/svg';

function circle(svg, x, y, r, fill) {
  const c = document.createElementNS(SVG, 'circle');
  for (const [k, v] of Object.entries({ cx: x, cy: y, r, fill })) c.setAttribute(k, v);
  svg.append(c);
  return c;
}

// Project ORB: how much each kind of person is trusted. ORB's own code uses 1.0 for its top level; the page shows 95%.
function trust() {
  const svg = byId('trust'), dots = [];
  for (let r = 0; r < 27; r++) for (let c = 0; c < 27; c++) {
    const x = 14 + c * 22, y = 14 + r * 22, far = Math.hypot(x - 300, y - 300) / 290;
    if (far > 1) continue;
    const dot = circle(svg, x, y, 2.2, MINT);
    dot.style.transitionDelay = far * .35 + 's'; // spreads out from the middle
    dots.push([dot, far]);
  }
  const buttons = [...document.querySelectorAll('[data-trust]')];
  const show = (button) => {
    const t = Number(button.dataset.trust);
    press(buttons, button);
    byId('percent').textContent = Math.round(t * 100) + '%';
    dots.forEach(([dot, far]) => {
      dot.setAttribute('r', far <= t ? 10.6 - 4 * far : 2.2);
      dot.setAttribute('fill', far <= t ? CORAL : MINT);
    });
  };
  buttons.forEach((b) => b.addEventListener('click', () => show(b)));
  show(buttons[1]);
}

// Traffic lights: two junctions get exactly the same cars. Only the light's rule differs.
class Junction {
  constructor(smart) {
    this.smart = smart;
    this.roads = [0, 1].map(() => ({ cells: new Array(25).fill(false), queue: 0 }));
    this.green = 0; this.age = 0; this.clearing = 0; this.stopped = 0; this.cars = 0; this.otherWait = 0;
  }
  waiting(i) {
    return this.roads[i].queue + this.roads[i].cells.slice(0, 11).filter(Boolean).length;
  }
  tick(arrivals) {
    this.roads.forEach((road, i) => {
      if (arrivals[i]) { road.queue++; this.cars++; }
      const go = this.green === i && !this.clearing;
      for (let c = 24; c >= 0; c--) {
        if (!road.cells[c]) continue;
        if (c === 24) road.cells[c] = false;
        else if (road.cells[c + 1] || (c === 10 && !go)) this.stopped++;
        else { road.cells[c] = false; road.cells[c + 1] = true; }
      }
      if (road.queue && !road.cells[0]) { road.cells[0] = true; road.queue--; }
      this.stopped += road.queue;
    });
    if (this.clearing) { this.clearing--; return; }
    this.age++;
    const here = this.waiting(this.green), there = this.waiting(1 - this.green);
    this.otherWait = there ? this.otherWait + 1 : 0;
    const change = this.smart
      ? there && this.age > 6 && (!here || there > here + 3 || this.otherWait > 50)
      : this.age >= 32;
    if (change) { this.green = 1 - this.green; this.age = 0; this.otherWait = 0; this.clearing = 4; }
  }
  // Average seconds each car has spent stopped, at 8 steps a second.
  get wait() { return this.cars ? this.stopped / this.cars / 8 : 0; }
  draw(canvas) {
    const W = canvas.clientWidth, ratio = Math.min(devicePixelRatio || 1, 2), g = W / 25, ctx = canvas.getContext('2d');
    if (canvas.width !== Math.round(W * ratio)) canvas.width = canvas.height = Math.round(W * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, W, W);
    const dot = (c, r, size, fill) => {
      ctx.beginPath(); ctx.arc((c + .5) * g, (r + .5) * g, g * size, 0, 7); ctx.fillStyle = fill; ctx.fill();
    };
    for (let r = 0; r < 25; r++) for (let c = 0; c < 25; c++) {
      const road = Math.abs(r - 12) < 2 || Math.abs(c - 12) < 2;
      dot(c, r, road ? .26 : .07, INK);
    }
    this.roads[0].cells.forEach((car, i) => car && dot(i, 12, .56, CORAL));
    this.roads[1].cells.forEach((car, i) => car && dot(12, i, .56, CORAL));
    const light = (c, r, on) => {
      dot(c, r, .8, INK); dot(c, r, .58, on ? MINT : CORAL);
    };
    light(9.5, 14.6, this.green === 0 && !this.clearing);
    light(14.6, 9.5, this.green === 1 && !this.clearing);
  }
}

function traffic() {
  const pairs = [['timer', false], ['smart', true]].map(([id, smart]) => ({ canvas: byId(id), out: byId(id + '-wait'), road: new Junction(smart) }));
  const pause = byId('pause');
  let rush = 0, running = !matchMedia('(prefers-reduced-motion: reduce)').matches, steps = 0;
  const step = () => {
    const arrivals = [Math.random() < (rush > 0 ? .5 : .24), Math.random() < .07];
    rush--; steps++;
    pairs.forEach((p) => p.road.tick(arrivals));
  };
  const show = (numbers) => pairs.forEach((p) => {
    p.road.draw(p.canvas);
    if (numbers) p.out.textContent = p.road.wait.toFixed(1) + 's';
  });
  const label = () => { pause.textContent = running ? 'Pause' : 'Play'; };
  for (let i = 0; i < 240; i++) step();
  show(true); label();
  setInterval(() => { if (running && !document.hidden) { step(); show(steps % 8 === 0); } }, 125);
  pause.addEventListener('click', () => { running = !running; label(); });
  byId('rush').addEventListener('click', () => { rush = 100; running = true; label(); });
  addEventListener('resize', () => show(false));
}

// ASTRA-1: the loads and the storm's 12 kW come from the game. One dot is one kilowatt.
function power() {
  const svg = byId('power'), SUPPLY = 12, dots = [];
  for (let i = 0; i < 24; i++) dots.push(circle(svg, 75 + (i % 6) * 90, 75 + Math.floor(i / 6) * 90, 38, INK));
  const buttons = [...document.querySelectorAll('[data-kw]')];
  const show = () => {
    const on = buttons.filter((b) => b.getAttribute('aria-pressed') === 'true');
    const load = on.reduce((sum, b) => sum + Number(b.dataset.kw), 0);
    dots.forEach((dot, i) => {
      dot.setAttribute('r', i < load ? 38 : 6);
      dot.setAttribute('fill', i < SUPPLY ? INK : '#ffffff');
    });
    byId('load').textContent = load + ' kW';
    byId('status').textContent = load > SUPPLY
      ? `${load - SUPPLY} kW too much. Switch something off.`
      : 'Balanced. The crew is safe.';
  };
  buttons.forEach((b) => b.addEventListener('click', () => {
    const on = b.getAttribute('aria-pressed') === 'true';
    if (on && b.hasAttribute('data-vital')) {
      byId('status').textContent = `The crew can't live without ${b.dataset.vital}.`;
      return;
    }
    b.setAttribute('aria-pressed', String(!on));
    show();
  }));
  show();
}

// Words in pi: a real search through the first 200,000 digits.
function search() {
  const digits = window.PI_DIGITS, grid = byId('digits'), input = byId('word'), CELLS = 15 * 11;
  const show = (word) => {
    const at = digits.indexOf(word), found = at >= 0;
    const lead = 15 * 5 + Math.floor((15 - word.length) / 2);
    const start = found ? Math.max(0, at - lead) : 0;
    grid.replaceChildren(...[...digits.slice(start, start + CELLS)].map((d, i) => {
      const cell = document.createElement('span');
      cell.textContent = d;
      if (found && start + i >= at && start + i < at + word.length) {
        cell.className = 'hit';
        cell.style.animationDelay = (start + i - at) * .09 + 's';
      }
      return cell;
    }));
    byId('status').textContent = found
      ? `Found ${word} at digit ${(at + 1).toLocaleString('en')}.`
      : `${word} isn't in the first 200,000 digits. Try something shorter.`;
  };
  byId('search').addEventListener('submit', (e) => {
    e.preventDefault();
    const word = input.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!word) { byId('status').textContent = 'Type a word first, using letters or numbers.'; input.focus(); return; }
    show(word);
  });
  show('CAT');
}

// Clips play silently while they are on screen. Click one to pause it.
function clips() {
  const videos = document.querySelectorAll('.shots video');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { videos.forEach((v) => { v.controls = true; }); return; }
  const watch = new IntersectionObserver((entries) => entries.forEach(({ target, isIntersecting }) => {
    if (isIntersecting && !target.dataset.paused) target.play().catch(() => { target.controls = true; });
    else target.pause();
  }), { threshold: .3 });
  videos.forEach((v) => {
    watch.observe(v);
    v.addEventListener('click', () => {
      if (v.controls) return;
      if (v.paused) { delete v.dataset.paused; v.play(); } else { v.dataset.paused = 'yes'; v.pause(); }
    });
  });
}

clips();
({ trust, traffic, power, search })[document.body.dataset.demo]();
