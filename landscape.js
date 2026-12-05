const TAU = 2 * Math.PI;

const ridges = [
  { rise: .17, base: .44, spacing: .19, parallax: .085, color: '#bdc7ca', face: '#aebabe', snow: '#f6f7f5' },
  { rise: .23, base: .54, spacing: .25, parallax: .16, color: '#a2afb1', face: '#8c9ca0', snow: '#fafbf9' },
  { rise: .17, base: .65, spacing: .31, parallax: .24, color: '#8fa1a2', face: '#738989', snow: '#ecefeb' }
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

function drawSkier(ctx, x, y, scale, tilt, tumble, motion, airbag, buried) {
  const ink = buried ? '#37464a' : '#263237';
  const jacket = buried ? '#d9b398' : '#f1b68c';
  const helmet = buried ? '#976e53' : '#f5ad35';
  const bob = Math.sin(motion) * 2.8;
  const carve = Math.sin(motion * .54) * 2;
  const hip = [-15 + carve, -30 + bob];
  const shoulder = [8 + carve, -48 + bob];

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt + tumble);
  ctx.scale(scale, scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.fillStyle = '#34444725';
  ctx.beginPath();
  ctx.ellipse(-4, 4, 39, 5, 0, 0, TAU);
  ctx.fill();
  line(ctx, [[-36,-1],[-24,2],[30,2],[37,-2]], '#f9faf6', 6.5);
  line(ctx, [[-36,-1],[-24,2],[30,2],[37,-2]], '#dd7936', 3.5);
  line(ctx, [[-31,5],[-18,7],[26,6],[33,3]], '#515d5b', 1.9);
  line(ctx, [[-13,-1],[8,-15-bob*.4],hip,shoulder,[23,-34],[32,-36]], '#f8f8f0', 8.7);
  line(ctx, [[-13,-1],[8,-15-bob*.4],hip,shoulder,[23,-34],[32,-36]], ink, 5.1);
  line(ctx, [[-22,1],[-4,-13+bob*.2],hip], '#536364', 3.8);
  line(ctx, [[-12,-31+bob],[4,-45+bob]], jacket, 6.4);
  line(ctx, [[3,-45+bob],[14,-33],[27,-27]], '#647474', 2.8);
  line(ctx, [[32,-36],[4,5]], '#536269', 1.7);
  line(ctx, [[4,5],[9,5]], '#536269', 1.8);
  circle(ctx, 16, -57 + bob, 9, ink);
  circle(ctx, 16, -57 + bob, 7.1, helmet);
  line(ctx, [[17,-55+bob],[23,-54+bob]], '#304040', 3.3);

  if (airbag) {
    line(ctx, [[-15,-37+bob],[-11,-47+bob]], '#d77848', 10);
    circle(ctx, -19, -49 + bob, 10, '#e4804b');
    circle(ctx, -25, -49 + bob, 7, '#f3a560');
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
  line(ctx, [[-8 - stride,0],[-2,-14],[0,-29],[5,-46]], '#e9eeeb', 7);
  line(ctx, [[9 + stride,0],[2,-14],[0,-30]], '#414d4d', 3.5);
  line(ctx, [[-8 - stride,0],[-2,-14],[0,-29],[5,-46]], '#414d4d', 3.8);
  line(ctx, [[-1,-31],[5,-46]], '#ab5336', 11);
  line(ctx, [[5,-39],[9,-28],hands], '#a34e36', 4);
  line(ctx, [hands,[19,-3]], '#434f4d', 1.8);
  circle(ctx, 5, -54, 6.5, '#2e4141');
  circle(ctx, 5, -55, 4.8, '#e8eae2');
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
  let distance = 0;
  let camera = 0;
  let position = 0;
  let view = 0;
  let settled = 0;
  let snowFlow = 0;
  let tumble = 0;
  let speed = 0;
  let shake = 0;
  let releaseTime = -10;
  let last;
  let clock = 0;
  let burial = 'none';
  let searchPhase = '';
  let patroller = -55;
  let signPosition = 0;

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    scale = Math.max(.97, Math.min(1.75, Math.min(width / 570, height / 475)));
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  function anchorX() {
    return width * (width < 650 ? .68 : .70);
  }

  function surface(x) {
    const mobile = width < 650;
    const focus = anchorX();
    const anchorY = height * (mobile ? .67 - .245 * view : .59 - .025 * view);
    const pitch = .89 - .67 * settled;
    const relief = (1 - settled * .75) * Math.min(9, height * .013);
    const shape = offset => Math.sin(offset * .008) * relief + Math.sin(offset * .023) * relief * .25;
    return anchorY + (x - focus) * pitch + shape(x + camera) - shape(focus + camera);
  }

  function sky() {
    const color = ctx.createLinearGradient(0, -height * .12, width * .15, height * .75);
    color.addColorStop(0, '#93c4df');
    color.addColorStop(.47, '#cee7ed');
    color.addColorStop(1, '#edf2eb');
    ctx.fillStyle = color;
    ctx.fillRect(-80, -80, width + 160, height + 160);

    const sunX = width * .83;
    const sunY = height * .145;
    const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, Math.min(width,height) * .24);
    halo.addColorStop(0, '#fffcf1dc');
    halo.addColorStop(.4, '#fff9e958');
    halo.addColorStop(1, '#fff9e900');
    ctx.fillStyle = halo;
    ctx.fillRect(-50, -50, width + 100, height + 100);
    const sunRadius = Math.max(9, Math.min(width * .027, height * .035));
    circle(ctx, sunX, sunY, sunRadius, '#fffbec');

    const cloudDistance = camera * .033;
    for (let i = -1; i <= 4; i++) {
      const separation = Math.max(width * .46, 180);
      const base = Math.floor(cloudDistance / separation);
      const x = (base + i) * separation - cloudDistance;
      const y = height * (.14 + .12 * noise(base + i + 319));
      const length = separation * (.36 + .37 * noise(base + i + 801));
      const cloud = ctx.createRadialGradient(x,y,0,x,y,length);
      cloud.addColorStop(0, '#fffef5bd');
      cloud.addColorStop(1, '#fffef500');
      ctx.save();
      ctx.translate(x,y);
      ctx.scale(1,.09);
      ctx.translate(-x,-y);
      ctx.fillStyle = cloud;
      ctx.fillRect(x-length,y-length,length*2,length*2);
      ctx.restore();
    }
  }

  function mountains() {
    for (const [layer, ridge] of ridges.entries()) {
      const step = Math.max(width * ridge.spacing, 75);
      const scroll = camera * ridge.parallax;
      const first = Math.floor(scroll / step) - 2;
      const lastRidge = first + Math.ceil(width / step) + 6;
      const points = [];
      for (let i = first; i <= lastRidge; i++) {
        const variation = i + layer * 37;
        const x = step * i - scroll;
        const high = height * (ridge.base - ridge.rise * (.45 + noise(variation + 3) * .61));
        const low = height * (ridge.base - .028 * noise(variation + 7));
        points.push([x,low],[x + step*(.33 + .24 * noise(variation+83)),high]);
      }
      polygon(ctx, [[-width, height], ...points, [2*width,height]], ridge.color);
      for (let i = 1; i < points.length - 1; i += 2) {
        const left = points[i - 1];
        const top = points[i];
        const right = points[i + 1];
        const heightOfPeak = right[1] - top[1];
        const fold = top[0] + (right[0] - top[0]) * .24;
        polygon(ctx, [top,right,[right[0]+step*.12,right[1]+heightOfPeak*.7],[fold,right[1]+heightOfPeak*.3]], ridge.face);
        const capY = top[1] + heightOfPeak * (.48 + noise(first + i + 91) * .24);
        const rightCap = top[0] + (right[0] - top[0]) * (capY - top[1]) / heightOfPeak;
        const leftCap = top[0] - (top[0] - left[0]) * (capY - top[1]) / (left[1] - top[1]);
        polygon(ctx, [[leftCap,capY],top,[rightCap,capY],[fold+step*.03,capY-heightOfPeak*.11],
          [fold,capY+heightOfPeak*.065],[top[0]-step*.037,capY-heightOfPeak*.09]], ridge.snow);
      }
    }
  }

  function pine(x, y, length, color) {
    line(ctx, [[x,y],[x,y-length*.8]], '#768780', Math.max(1,length*.044));
    for (let tier = 0; tier < 3; tier++) {
      const top = y - length * (.98 - .19 * tier);
      const spread = length * (.14 + .067 * tier);
      polygon(ctx, [[x,top],[x-spread,top+length*.44],[x-spread*.08,top+length*.36],
        [x+spread,top+length*.46]], color);
    }
  }

  function valleyTrees() {
    const step = Math.max(width * .095, 30);
    const scroll = camera * .39;
    const first = Math.floor(scroll / step) - 2;
    const count = Math.ceil(width / step) + 5;
    for (let offset = 0; offset < count; offset++) {
      const i = first + offset;
      const x = i * step - scroll + noise(i + 910) * step;
      const y = height * (.53 + noise(i + 819) * .12);
      pine(x,y,height * (.023 + .041 * noise(i + 761)),i % 3 === 0 ? '#5e7671' : '#718880');
    }
  }

  function terrain() {
    const lip = [[-65,surface(-65)]];
    for (let x = -60; x <= width + 68; x += 12) lip.push([x,surface(x)]);
    const bank = ctx.createLinearGradient(0, height * .08, width * .32, height);
    bank.addColorStop(0, '#fffefb');
    bank.addColorStop(.52, '#f9faf6');
    bank.addColorStop(1, '#e9ece8');
    polygon(ctx, [...lip,[width+80,height+75],[-70,height+75]], bank);
    line(ctx, lip, '#fefffc', 5);

    for (let row = 0; row < 12; row++) {
      const depth = (14 + row * (row+3) * 2.5) * scale;
      const stride = row < 3 ? 41 : 68;
      const offset = Math.floor(camera / stride);
      for (let column = -3; column < width / stride + 3; column++) {
        const key = row * 311 + column + offset;
        const x = column * stride - (camera - offset * stride) + noise(key + 12) * stride * .7;
        const y = surface(x) + depth + noise(key + 107) * (row + 2) * 5;
        if (y < -15 || y > height + 25) continue;
        const reach = 6 + noise(key + 49) * (25 + row * 2);
        const delta = surface(x + reach) - surface(x);
        if (row < 3 && key % 6 === 0) {
          polygon(ctx, [[x,y],[x+reach*.42,y+delta*.33-3*scale],[x+reach,y+delta*.72],[x+reach*.4,y+delta*.5+2*scale]], '#a3aaa452');
        }
        line(ctx, [[x,y],[x+reach,y+delta*.79]], key % 3 === 0 ? '#81897f5c' : '#a3aca65d', row < 3 ? 1.05 : 1.25);
        if (row < 4) line(ctx, [[x,y-1.3],[x+reach,y+delta*.79-1.3]], '#fffefca7', .9);
      }
    }

    if (settled > .42) {
      const y0 = height * .71;
      polygon(ctx, [[-65,y0],[width*.33,y0-height*.038],[width*.74,y0+height*.005],
        [width+65,y0+height*.09],[width+65,height+65],[-65,height+65]], '#c7ceca7a');
      for (let i = 0; i < 29; i++) {
        const x = noise(i + 217) * width;
        const y = surface(x) + height * (.04 + noise(i + 480) * .25);
        const m = 11 + noise(i - 30) * 30;
        polygon(ctx, [[x,y],[x+m*.46,y-m*.23],[x+m,y+1],[x+m*.31,y+m*.16]], i % 2 ? '#fffff9ac' : '#969f9b63');
      }
    }
  }

  function closure(x) {
    const left = x - 49 * scale;
    const right = x + 49 * scale;
    const y1 = surface(left);
    const y2 = surface(right);
    line(ctx, [[left,y1],[left,y1-34*scale]], '#4a5250', 4 * scale);
    line(ctx, [[right,y2],[right,y2-34*scale]], '#4a5250', 4 * scale);
    line(ctx, [[left,y1-29*scale],[x,surface(x)-22*scale],[right,y2-29*scale]], '#d45c2c', 2.6 * scale);
    ctx.fillStyle = '#a93f28';
    ctx.fillRect(x-24*scale,surface(x)-37*scale,48*scale,17*scale);
    ctx.fillStyle = '#fffef6';
    ctx.font = '800 ' + Math.round(9*scale) + 'px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('CLOSED',x,surface(x)-25*scale);
  }

  function fracture(x) {
    const crest = x - Math.min(width*.19,180);
    const edge = [];
    for (let i = 0; i < 10; i++) {
      const px = crest + (i - 4) * 13 * scale;
      edge.push([px,surface(px)+9+noise(i + 101)*7*scale]);
    }
    const age = Math.max(0, clock - releaseTime);
    ctx.globalAlpha = Math.max(.15, 1 - age * .44);
    line(ctx, edge, '#3b4748', 2.7 * scale);
    line(ctx, [edge[4],[edge[4][0]-7,edge[4][1]+14*scale],[edge[4][0]+6,edge[4][1]+20*scale]], '#596461', 1.5 * scale);
    ctx.globalAlpha = 1;
  }

  function plume(heroX, strength) {
    if (strength < .025) return;
    const span = Math.min(width,height) * .63;
    for (let i = 0; i < 12; i++) {
      const phase = (clock * (.22 + noise(i + 770) * .19) + noise(i + 333)) % 1;
      const x = heroX - span * (.12 + noise(i + 344)*.92 + (1-strength)*.15) + span * (.16 * phase);
      const y = surface(x) - span * (.035 + noise(i + 557) * .16 + phase*.15);
      const radius = span * (.073 + noise(i + 50)*.13) * (.7 + .3 * strength);
      const cloud = ctx.createRadialGradient(x,y,2,x,y,radius);
      cloud.addColorStop(0, '#fffef8');
      cloud.addColorStop(.56, '#f3f6f0b0');
      cloud.addColorStop(1, '#f7faf100');
      ctx.globalAlpha = Math.min(.96, strength);
      ctx.fillStyle = cloud;
      ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
    }
    ctx.globalAlpha = Math.min(.85, strength);
    for (let i = 0; i < 67; i++) {
      const phase = (clock * (.45 + noise(i)*.21) + noise(i+38)) % 1;
      const px = heroX - span * (noise(i+101)*.66 + (1-phase)*.37);
      const py = surface(px) - span * phase * noise(i+211)*.52;
      circle(ctx, px, py, 1 + noise(i+52)*3.1, '#fffef8e6');
    }
    ctx.globalAlpha = 1;
  }

  function spray(heroX) {
    const distancePerFrame = Math.max(0, speed) / 300;
    if (settled > .5 || distancePerFrame < .08) return;
    const trail = [];
    for (let offset = 0; offset < 200 * scale; offset += 7) {
      const x = heroX - offset;
      trail.unshift([x,surface(x)+2.5+Math.sin((x+camera)*.035)*1.6]);
    }
    line(ctx, trail, '#7e857967', 2);
    for (let i = 0; i < 35; i++) {
      const life = (clock * (1 + noise(i + 16)*.72) + noise(i + 90)) % 1;
      const px = heroX - (6 + life*133*distancePerFrame) * scale;
      const py = surface(px) - Math.sin(life*Math.PI) * noise(i+401) * 41 * scale;
      const radius = (.45 + (1-life)*2.8) * scale;
      if (i % 3 === 0) line(ctx, [[px-7*scale,py-5*scale],[px,py]], '#b2b8afba', 1.1);
      circle(ctx, px, py, radius, '#fffff8e4');
    }
  }

  function speedStreaks() {
    if (reducedMotion || speed < 165) return;
    const cells = 177;
    const scroll = camera * 1.18;
    const base = Math.floor(scroll / cells);
    for (let i = -1; i < width / cells + 2; i++) {
      for (let row = 0; row < 4; row++) {
        const key = base + i + 181 * row;
        const x = i * cells - (scroll - base*cells) + noise(key+31)*cells;
        const y = surface(x) + height*(.025 + noise(key+13)*.44);
        const extent = Math.min(72,(speed/9 + noise(key+83)*19)) * scale;
        line(ctx, [[x,y],[x+extent,y+extent*(.79-.61*settled)]],
          key % 3 === 0 ? '#fffff9c9' : '#a9afa785', key % 2 === 0 ? .95 : 1.6);
      }
    }
  }

  function draw() {
    if (!width || !height) return;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.save();
    if (shake > .08) {
      const dx = Math.sin(clock*69) * shake;
      const dy = Math.sin(clock*94 + .8) * shake * .66;
      ctx.translate(width/2+dx,height/2+dy);
      ctx.rotate(Math.sin(clock*57) * shake / 980);
      ctx.translate(-width/2,-height/2);
    }
    sky();
    mountains();
    valleyTrees();
    terrain();
    speedStreaks();

    const heroX = anchorX() + position;
    const heroY = surface(heroX);
    const slope = Math.atan2(surface(heroX+12)-surface(heroX-12),24);
    if (stage === 'junction') closure(signPosition - camera);
    if (stage === 'release') fracture(heroX);
    plume(heroX,snowFlow);
    spray(heroX);

    const buried = burial === 'critical';
    const partlyBuried = burial === 'partial';
    const y = heroY + (buried ? 86 : partlyBuried ? 31 : 0) * scale;
    if (buried) {
      ctx.fillStyle = '#afb6b15e';
      ctx.beginPath();
      ctx.ellipse(heroX+5,y-17*scale,66*scale,35*scale,.13,0,TAU);
      ctx.fill();
    }
    drawSkier(ctx,heroX,y,scale,slope,tumble,clock*10,airbag && !buried && !partlyBuried,buried);
    if (partlyBuried) {
      const cover = [];
      for (let x = heroX-43*scale; x < heroX+61*scale; x += 10) cover.push([x,surface(x)+noise(x)*3]);
      polygon(ctx,[...cover,[heroX+61*scale,y+12*scale],[heroX-43*scale,y+12*scale]],'#f4f6ef');
    }
    if (stage === 'rescue' || stage === 'ending') {
      const working = searchPhase === 'Probe' || searchPhase === 'Dig';
      for (let i = 0; i < 2; i++) {
        const x = heroX + (patroller - 39 - i*34) * scale;
        drawPatrol(ctx,x,surface(x),scale,clock+i*.4,working);
      }
    }
    ctx.restore();
  }

  function frame(time) {
    const dt = Math.min(.045,last === undefined ? 0 : (time-last)/1000);
    last = time;
    if (!reducedMotion) clock += dt;
    const moving = ['idle','junction','ski','release','flow','escape'].includes(stage);
    const speedScale = Math.max(230,Math.min(440,width*.51));
    const targetSpeed = stage === 'flow' ? speedScale*1.63 : stage === 'release' ? speedScale*1.21
      : stage === 'junction' ? 0 : moving ? speedScale : 0;
    const follow = reducedMotion ? 1 : 1 - Math.exp(-dt * 4.8);
    view += ((stage === 'idle' ? 0 : 1) - view) * follow;
    settled += ((moving ? 0 : 1) - settled) * follow;
    speed += (targetSpeed-speed) * (stage === 'junction' ? 1 - Math.exp(-dt * 2.5) : follow);
    snowFlow += ((stage === 'release' ? .79 : stage === 'flow' ? 1 : 0) - snowFlow) * follow;
    const carve = .105 * Math.sin(distance / Math.max(27,width*.12));
    const spin = stage === 'flow' ? -.3 + Math.sin(clock*6.5)*.42 : moving ? carve : 0;
    tumble += (spin-tumble) * follow;
    shake *= Math.exp(-dt * 3.1);
    const patrolTarget = searchPhase === 'Approach' ? -12 : searchPhase === 'Search' ? 1+Math.sin(clock*2)*38 : 27;
    patroller += (patrolTarget-patroller) * (reducedMotion ? 1 : follow*.35);

    if (!reducedMotion) {
      distance += speed*dt;
      // The camera follows in world space. The skier surges ahead in the frame as
      // the tracking offset changes, and nearby snow scrolls faster than distant ridges.
      const extent = width * (width < 650 ? .125 : .163);
      const offsetTarget = moving && stage !== 'junction'
        ? extent*Math.sin(distance/Math.max(58,width*.245)-.62)
        : 0;
      position += (offsetTarget-position) * follow;
      camera = distance-position;
    }
    draw();
    window.requestAnimationFrame(frame);
  }
  window.requestAnimationFrame(frame);

  return {
    setStage(value, details = {}) {
      if (!reducedMotion && value === 'release' && stage !== 'release' && stage !== 'flow') {
        releaseTime = clock;
        shake = Math.min(28, Math.max(18, width*.034));
      }
      if (!reducedMotion && value === 'flow' && stage !== 'flow') shake = Math.max(shake, 10);
      if (value === 'junction' && stage !== 'junction') signPosition = distance+anchorX()+140*scale;
      if (value === 'rescue' && stage !== 'rescue') patroller = -120;
      stage = value;
      burial = details.burial ?? 'none';
      searchPhase = details.searchPhase ?? '';
    },
    setAirbag(value) { airbag = value; }
  };
}
