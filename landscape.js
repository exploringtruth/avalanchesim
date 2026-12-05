const TAU = 2 * Math.PI;

const ridges = [
  {
    color: '#263d49',
    points: [[-.1,.55],[.06,.42],[.14,.43],[.24,.24],[.3,.36],[.39,.31],[.46,.35],
      [.58,.19],[.63,.29],[.68,.22],[.76,.35],[.83,.26],[.94,.43],[1.08,.38]]
  },
  {
    color: '#33505a',
    points: [[-.1,.57],[.02,.53],[.15,.39],[.23,.5],[.35,.41],[.42,.45],[.52,.31],
      [.56,.4],[.65,.34],[.7,.46],[.81,.32],[.88,.44],[1.04,.48],[1.1,.38]]
  },
  {
    color: '#47656b',
    points: [[-.08,.72],[.04,.55],[.16,.6],[.27,.51],[.37,.62],[.48,.52],[.55,.52],
      [.65,.46],[.73,.53],[.78,.49],[.88,.59],[.95,.49],[1.12,.61]]
  }
];

const iceFaces = [
  [[.23,.26],[.24,.24],[.30,.36],[.27,.33],[.25,.34]],
  [[.56,.24],[.58,.19],[.63,.29],[.605,.255],[.592,.28],[.58,.247]],
  [[.665,.265],[.68,.22],[.76,.35],[.72,.31],[.7,.31]],
  [[.80,.31],[.83,.26],[.94,.43],[.88,.37],[.865,.385],[.84,.315]],
  [[.51,.33],[.52,.31],[.56,.4],[.54,.38],[.53,.39]],
  [[.79,.36],[.81,.32],[.88,.44],[.84,.4],[.82,.412]]
];

const avalancheLayer = [
  { x: -.22, y: .13, radius: .18, color: '#c5e4e8' },
  { x: -.19, y: .095, radius: .155, color: '#e5f5f4' },
  { x: -.15, y: .08, radius: .112, color: '#d7ecee' },
  { x: -.12, y: .07, radius: .098, color: '#edf8f6' },
  { x: -.075, y: .041, radius: .081, color: '#e2f0ee' }
];

function noise(i) {
  const product = Math.sin(i * 127.1 + 19.13) * 43758.5453;
  return product - Math.floor(product);
}

function polygon(ctx, points, color) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (const point of points.slice(1)) ctx.lineTo(point[0], point[1]);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function line(ctx, points, color, width) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (const point of points.slice(1)) ctx.lineTo(point[0], point[1]);
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

function circle(ctx, x, y, radius, color) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
  ctx.fillStyle = color;
  ctx.fill();
}

function drawSkier(ctx, x, y, scale, angle, tumble, crouch, airborne, faded = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle + tumble);
  ctx.scale(scale, scale);
  const ink = faded ? '#91bdcb' : '#f1fbfc';
  const shadow = faded ? '#274d60' : '#152c36';
  const yellow = faded ? '#c4ab6c' : '#f7d777';
  const bob = Math.sin(crouch) * 2.4;
  const hip = [-10, -28 + bob];
  const neck = [5, -53 + bob];
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  line(ctx, [[-28,-3],[-18,0],[23,0],[28,-2]], shadow, 6);
  line(ctx, [[-30,-1],[-20,2],[26,1],[31,-2]], yellow, 2.9);
  line(ctx, [[-25,4],[-13,6],[22,5],[28,3]], '#e6f2ec', 1.6);
  line(ctx, [[-14,0],[4,-14],hip,neck,[18,-44],[29,-41]], shadow, 10);
  line(ctx, [[-5,1],[12,-13],hip,neck,[18,-44],[29,-41]], ink, 4.8);
  line(ctx, [[-15,2],[-1,-14],hip], '#a9d4da', 3.4);
  line(ctx, [[3,-48 + bob],[11,-38],[19,-34]], '#b2d7db', 3.1);
  line(ctx, [[29,-42],[4,3]], '#d9eae8', 1.3);
  line(ctx, [[4,3],[7,3]], '#d9eae8', 1.5);
  circle(ctx, 10, -64 + bob, 10.4, shadow);
  circle(ctx, 10, -64 + bob, 8.1, ink);
  line(ctx, [[12,-64 + bob],[18,-63 + bob]], '#5ea1ae', 2.8);
  if (airborne) {
    line(ctx, [[-15,-36 + bob],[-12,-47 + bob]], '#ed9b6b', 11);
    circle(ctx, -20, -46 + bob, 10, '#f7b179');
    circle(ctx, -25, -46 + bob, 7, '#f1a477');
  }
  ctx.restore();
}

function drawPatrol(ctx, x, y, scale, time, working) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const stride = Math.sin(time * 6) * (working ? 1.2 : 8);
  const hands = working ? [14, -19 + stride * 5] : [13, -24 + stride / 2];
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  line(ctx, [[-8 - stride,0],[-2,-14],[0,-29],[5,-46]], '#264450', 7);
  line(ctx, [[9 + stride,0],[2,-14],[0,-30]], '#dcecee', 3);
  line(ctx, [[-8 - stride,0],[-2,-14],[0,-29],[5,-46]], '#dcecee', 3.2);
  line(ctx, [[-1,-31],[5,-46]], '#e5a176', 11);
  line(ctx, [[5,-39],[9,-28],hands], '#ecbb99', 4);
  line(ctx, [hands,[19,-3]], '#a8d7de', 1.8);
  circle(ctx, 5, -54, 6, '#edf8f8');
  ctx.restore();
}

export function createLandscape(canvas, reducedMotion) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return { setStage() {}, setAirbag() {} };
  let width = 0;
  let height = 0;
  let scale = 1;
  let ratio = 1;
  let stage = 'idle';
  let airbag = false;
  let range = 0;
  let view = 0;
  let settled = 0;
  let snowFlow = 0;
  let tumble = 0;
  let speed = 64;
  let last;
  let clock = 0;
  let burial = 'none';
  let searchPhase = '';
  let patroller = -55;

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    scale = Math.max(.83, Math.min(1.55, Math.min(width / 670, height / 530)));
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  function surface(x) {
    const mobile = width < 650;
    const anchorX = width * (mobile ? .76 : .70);
    const anchorY = height * (mobile ? .70 - .258 * view : .633 - .013 * view);
    const undulate = (1 - settled * .75) * Math.min(27, height * .035);
    const wave = offset => Math.sin(offset * .008) * undulate + Math.sin(offset * .017) * undulate * .2;
    return anchorY + (x - anchorX) * (.35 - .28 * settled) + wave(x + range) - wave(anchorX + range);
  }

  function sky() {
    const background = ctx.createLinearGradient(0, 0, width * .12, height);
    background.addColorStop(0, '#0b1a24');
    background.addColorStop(.45, '#1f3f4b');
    background.addColorStop(.76, '#65908c');
    background.addColorStop(1, '#7aa5a0');
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);
    const sunX = width * .76;
    const sunY = height * .20;
    const glow = ctx.createRadialGradient(sunX, sunY, 2, sunX, sunY, Math.max(width, height) * .43);
    glow.addColorStop(0, '#ffe8b664');
    glow.addColorStop(.32, '#7ab5aa2e');
    glow.addColorStop(1, '#95bdab00');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
    const sunRadius = Math.max(20, Math.min(width * .039, height * .055));
    circle(ctx, sunX, sunY, sunRadius, '#e4e8c2');
    for (let i = 0; i < 32; i++) {
      const x = noise(i + 811) * width;
      const y = noise(i + 941) * height * .47;
      circle(ctx, x, y, .45 + noise(i + 1041) * .8, i % 3 === 0 ? '#f8edc7ac' : '#b3d8d66c');
    }
  }

  function mountains() {
    for (const [index, ridge] of ridges.entries()) {
      const delta = (index + 1) * Math.sin(range * .00048) * Math.min(width * .012, 13);
      const points = ridge.points.map(([x, y]) => [x * width + delta, y * height]);
      polygon(ctx, [[-width, height], ...points, [2 * width, height]], ridge.color);
      for (const [i, point] of points.entries()) {
        if (i % 2 === 0 || i + 1 >= points.length) continue;
        const next = points[i + 1];
        polygon(ctx, [point, next, [next[0] * .73 + point[0] * .27, next[1] + height * .09]],
          index === 0 ? '#1d3441' : index === 1 ? '#2a4551' : '#3e5b62');
      }
      if (index === 1) {
        for (const [i, face] of iceFaces.entries()) {
          const shift = i < 4 ? delta * .5 : delta;
          polygon(ctx, face.map(([x,y]) => [x * width + shift,y * height]),
            i < 4 ? '#77939387' : '#9db8b291');
        }
      }
    }
  }

  function tree(x, y, size, near) {
    polygon(ctx, [[x-1,y],[x+1,y],[x+1,y-size*.76],[x-1,y-size*.76]], near ? '#213b44' : '#37565b');
    for (let tier = 0; tier < 3; tier++) {
      const top = y - size * (.97 - .19 * tier);
      const spread = size * (.14 + .065 * tier);
      polygon(ctx, [[x,top],[x-spread,top+size*.43],[x-spread*.1,top+size*.36],
        [x+spread,top+size*.46]], near ? '#294750' : '#456669');
      if (near) {
        polygon(ctx, [[x,top],[x-spread*.89,top+size*.4],[x-spread*.16,top+size*.29]], '#597d80');
      }
    }
  }

  function pines() {
    for (let i = 0; i < 34; i++) {
      const x = noise(i + 400) * width;
      const y = height * (.61 + .11 * noise(i + 640));
      tree(x, y, height * (.028 + .06 * noise(i + 540)), false);
    }
  }

  function snow() {
    const path = [[-10, surface(-10)]];
    for (let x = 0; x <= width + 30; x += 16) path.push([x, surface(x)]);
    const gradient = ctx.createLinearGradient(0, height * .22, width * .33, height);
    gradient.addColorStop(0, '#adcfd2');
    gradient.addColorStop(.39, '#8db7bf');
    gradient.addColorStop(.7, '#6895a2');
    gradient.addColorStop(1, '#457183');
    polygon(ctx, [...path,[width + 30,height + 8],[-10,height + 8]], gradient);
    line(ctx, path, '#cef1eb', 2.25);

    for (let row = 0; row < 13; row++) {
      const depth = (16 + row * (row + 4) * 2.5) * scale;
      const offset = Math.floor(range * .35 / 78);
      for (let column = -2; column < width / 78 + 2; column++) {
        const key = row * 311 + column + offset;
        const x = column * 78 - (range * .35 - offset * 78) + noise(key + 11) * 47;
        const y = surface(x) + depth + noise(key + 101) * (row + 2) * 6;
        if (y > height + 10) continue;
        const length = 7 + noise(key + 42) * (25 + row * 2);
        line(ctx, [[x,y],[x+length,y + (surface(x+length)-surface(x)) * .64]],
          (row + column) % 3 === 0 ? '#d6eeeb28' : '#487f902f', 1);
      }
    }

    if (settled > .4) {
      const y0 = height * .78;
      polygon(ctx, [[0,y0],[width*.33,y0-height*.03],[width*.74,y0+height*.025],
        [width,y0+height*.04],[width,height],[0,height]], '#31586b43');
      for (let i = 0; i < 24; i++) {
        const x = noise(i + 210) * width;
        const y = surface(x) + height * (.035 + noise(i + 480) * .23);
        const m = 9 + noise(i - 30) * 28;
        polygon(ctx, [[x,y],[x+m*.46,y-m*.23],[x+m,y+1],[x+m*.31,y+m*.16]], i % 2 ? '#a2cbd148' : '#315c6c31');
      }
    }
  }

  function closure(x) {
    const left = x - 49 * scale;
    const right = x + 49 * scale;
    const y1 = surface(left);
    const y2 = surface(right);
    line(ctx, [[left,y1],[left,y1-31*scale]], '#284651', 4 * scale);
    line(ctx, [[right,y2],[right,y2-31*scale]], '#284651', 4 * scale);
    line(ctx, [[left,y1-25*scale],[x,surface(x)-20*scale],[right,y2-25*scale]], '#d68467', 2 * scale);
    ctx.fillStyle = '#263c48';
    ctx.fillRect(x-22*scale, surface(x)-33*scale, 44*scale, 17*scale);
    ctx.fillStyle = '#f4d58a';
    ctx.font = '700 ' + Math.round(9*scale) + 'px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('CLOSED', x, surface(x)-21*scale);
  }

  function powder(x, strength) {
    if (strength < .02) return;
    const dimension = Math.min(width, height) * .57;
    for (const [i, lobe] of avalancheLayer.entries()) {
      const wave = reducedMotion ? 0 : Math.sin(clock * (2.4 + i*.3) + i) * 10;
      const offset = lobe.x * dimension * 2.7 - dimension * (.25 + (1 - strength) * .42);
      const waveX = x + offset;
      const waveY = surface(waveX) - lobe.y * dimension + wave;
      const radius = lobe.radius * dimension * (.68 + .65 * strength);
      const gradient = ctx.createRadialGradient(waveX,waveY,3,waveX,waveY,radius);
      gradient.addColorStop(0, lobe.color);
      gradient.addColorStop(.64, lobe.color + 'cd');
      gradient.addColorStop(1, lobe.color + '00');
      ctx.fillStyle = gradient;
      ctx.globalAlpha = Math.min(.93, strength * .93);
      ctx.fillRect(waveX - radius, waveY - radius, radius*2, radius*2);
    }
    ctx.globalAlpha = Math.min(.78, strength);
    for (let i = 0; i < 58; i++) {
      const phase = (clock * (.22 + noise(i) * .2) + noise(i + 5)) % 1;
      const grainX = x - dimension * (noise(i + 100)*.63 + (1 - phase)*.43);
      const grainY = surface(grainX) - dimension * phase * noise(i + 200) * .62;
      circle(ctx, grainX, grainY, .7 + noise(i+5)*3.2, '#f5f9f6aa');
    }
    ctx.globalAlpha = 1;
  }

  function draw() {
    if (!width || !height) return;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    sky();
    mountains();
    pines();
    snow();

    const heroX = width * (width < 650 ? .74 : .705);
    const heroY = surface(heroX);
    const slope = Math.atan2(surface(heroX+12)-surface(heroX-12),24);
    if (stage === 'junction') closure(heroX + 120 * scale);
    if (snowFlow > .1) powder(heroX, snowFlow);
    if (settled < .6 && speed > 10) {
      const trail = [];
      for (let offset = 0; offset < 144; offset += 8) {
        trail.unshift([heroX-offset, surface(heroX-offset)+2]);
      }
      line(ctx, trail, '#e1f4ec88', 1.55);
      for (let i = 0; i < 19; i++) {
        const cycle = (clock * .84 + noise(i + 90)) % 1;
        const px = heroX - (20 + cycle*96) * scale;
        const py = surface(px) - Math.sin(cycle*Math.PI) * noise(i + 400) * 33 * scale;
        circle(ctx, px, py, (1 - cycle)*3.1 + .3, '#edf7ee90');
      }
    }

    const buried = burial === 'critical';
    const partlyBuried = burial === 'partial';
    const y = heroY + (buried ? 89 : partlyBuried ? 31 : 0) * scale;
    if (buried) {
      ctx.fillStyle = '#2b586971';
      ctx.beginPath();
      ctx.ellipse(heroX + 5, y - 17 * scale, 66 * scale, 35 * scale, .13, 0, TAU);
      ctx.fill();
    }
    drawSkier(ctx, heroX, y, scale, slope, tumble, clock * 6, airbag && !buried && !partlyBuried, buried);
    if (partlyBuried) {
      const cover = [];
      for (let x = heroX - 43*scale; x < heroX + 61*scale; x += 10) cover.push([x,surface(x)+noise(x)*3]);
      polygon(ctx, [...cover,[heroX+61*scale,y+12*scale],[heroX-43*scale,y+12*scale]], '#7ca9b5');
    }
    if (stage === 'rescue' || stage === 'ending') {
      const working = searchPhase === 'Probe' || searchPhase === 'Dig';
      for (let i = 0; i < 2; i++) {
        const x = heroX + (patroller - 39 - i * 34) * scale;
        drawPatrol(ctx,x,surface(x),scale,clock + i*.4,working);
      }
    }

    for (let i = 0; i < 40; i++) {
      const x = ((noise(i + 34) * width + clock * (4 + noise(i + 29) * 13)) % width);
      const y = ((noise(i + 414) * height + clock * (2 + noise(i + 49) * 13)) % height);
      circle(ctx, x, y, .55 + noise(i + 54) * 1.25, '#eff7f08c');
    }
  }

  function frame(time) {
    const dt = Math.min(.045, last === undefined ? 0 : (time - last) / 1000);
    last = time;
    if (!reducedMotion) clock += dt;
    const moving = ['idle','junction','ski','release','flow','escape'].includes(stage);
    const targetSpeed = stage === 'idle' ? 69 : stage === 'junction' ? 32 : stage === 'flow' ? 136 : moving ? 84 : 0;
    const follow = reducedMotion ? 1 : 1 - Math.exp(-dt * 5);
    view += ((stage === 'idle' ? 0 : 1) - view) * follow;
    settled += ((moving ? 0 : 1) - settled) * follow;
    speed += (targetSpeed - speed) * follow;
    snowFlow += ((stage === 'release' ? .74 : stage === 'flow' ? 1 : 0) - snowFlow) * follow;
    tumble += ((stage === 'flow' ? -.35 + Math.sin(clock*4)*.24 : 0) - tumble) * follow;
    const patrolTarget = searchPhase === 'Approach' ? -12 : searchPhase === 'Search' ? 1 + Math.sin(clock*2)*38 : 27;
    patroller += (patrolTarget - patroller) * (reducedMotion ? 1 : follow*.35);
    if (!reducedMotion) range += speed * dt;
    draw();
    window.requestAnimationFrame(frame);
  }
  window.requestAnimationFrame(frame);

  return {
    setStage(value, details = {}) {
      if (value === 'rescue' && stage !== 'rescue') patroller = -120;
      stage = value;
      burial = details.burial ?? 'none';
      searchPhase = details.searchPhase ?? '';
    },
    setAirbag(value) { airbag = value; }
  };
}
