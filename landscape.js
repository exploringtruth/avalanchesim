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

function drawSkier(ctx, x, y, scale, tilt, tumble, motion, airbag, turn = 0) {
  const ink = '#263237';
  const jacket = '#f1b68c';
  const helmet = '#f5ad35';
  const bob = Math.sin(motion) * 1.4;
  const carve = Math.sin(motion * .54) * 2;
  const hip = [-15 + carve, -30 + bob];
  const shoulder = [8 + carve, -48 + bob];

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt + tumble);
  ctx.scale(scale * (1 - turn * .48), scale);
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
  if (!ctx) return { setStage() {}, setAirbag() {}, turnTowardEdge() {} };
  let width = 0;
  let height = 0;
  let scale = 1;
  let ratio = 1;
  let stage = 'idle';
  let airbag = false;
  let distance = 0;
  let view = 0;
  let settled = 0;
  let snowFlow = 0;
  let tumble = 0;
  let speed = 0;
  let shake = 0;
  let releaseTime = -10;
  let releaseCrown = 0;
  let frontOffset = 0;
  let turnStart = 0;
  let turnLength = 0;
  let covered = 0;
  let last;
  let clock = 0;
  let burial = 'none';
  let searchPhase = '';
  let patroller = 22;
  let patrolOrigin = 22;
  let phaseStart = 0;
  let phaseLength = 3.3;
  let burialDepth = 80;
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
    return width * (width < 650 ? .70 : .765);
  }

  function surface(x) {
    const mobile = width < 650;
    const focus = anchorX();
    const anchorY = height * (mobile ? .67 - .245 * view : .59 - .025 * view);
    const pitch = .89 - .67 * settled;
    return anchorY + (x - focus) * pitch;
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

    const cloudDistance = distance * .033;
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
      const scroll = distance * ridge.parallax;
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
      const offset = Math.floor(distance / stride);
      for (let column = -3; column < width / stride + 3; column++) {
        const key = row * 311 + column + offset;
        const x = column * stride - (distance - offset * stride) + noise(key + 12) * stride * .7;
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

  function fracture() {
    const x = releaseCrown - distance;
    const y = surface(x);
    const edge = [[x-11*scale,y-8*scale],[x+4*scale,y-3*scale],[x-3*scale,y+8*scale],
      [x+22*scale,y+14*scale],[x+19*scale,y+23*scale]];
    ctx.globalAlpha = Math.max(0, 1 - (clock - releaseTime) * .43);
    line(ctx, edge, '#626d6b', 3.4 * scale);
    line(ctx, [[x-9*scale,y-12*scale],[x+9*scale,y-8*scale],[x+16*scale,y+6*scale]], '#fffef9', 2.6 * scale);
    ctx.globalAlpha = 1;
  }

  function avalanche() {
    if (snowFlow < .025) return;
    const unit = Math.min(width, height);
    const front = anchorX() + frontOffset;
    const length = Math.max(115, unit * .82);
    const back = front - length;
    const thickness = Math.max(32, Math.min(168, unit * .24)) * snowFlow;
    const ground = [];
    const top = [];
    const profile = part => Math.pow(Math.sin(Math.PI * part), .55) * (.76 + part * .25);
    for (let i = 0; i <= 29; i++) {
      const part = i / 29;
      const x = back + length * part;
      const y = surface(x);
      const lump = 1 + .18 * Math.sin(clock * 4 - part * 17) + .15 * Math.sin(clock * 3 + part * 28);
      ground.push([x, y + 11 * scale * profile(part)]);
      top.push([x, y - thickness * profile(part) * lump]);
    }

    const fill = ctx.createLinearGradient(0, surface(front) - thickness * 2.5, 0, surface(front) + 12);
    fill.addColorStop(0, '#fffefa');
    fill.addColorStop(.64, '#eef1ea');
    fill.addColorStop(1, '#b1bdb5');
    ctx.globalAlpha = Math.min(1, snowFlow * 2.5);
    polygon(ctx, [...top, ...ground.reverse()], fill);
    line(ctx, top, '#b8c3bda8', 1.9 * scale);

    for (let i = 0; i < 21; i++) {
      const part = (.5 * clock + noise(i + 521)) % 1;
      const x = back + length * part;
      const y = surface(x) - thickness * profile(part) * (.28 + noise(i + 282) * .71);
      if (x < -120 || x > width + 100) continue;
      const size = Math.max(3, thickness * (.14 + noise(i + 186) * .34) * (1 - .46 * part));
      const angle = clock * (1.7 + noise(i + 841) * 3) + noise(i + 9) * TAU;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      polygon(ctx, [[-size,-size*.24],[-size*.46,-size*.65],[size*.73,-size*.57],
        [size,size*.15],[size*.40,size*.49],[-size*.68,size*.42]], '#a6b1a8');
      polygon(ctx, [[-size,-size*.24],[-size*.46,-size*.65],[size*.73,-size*.57],
        [size,size*.15],[-size*.44,size*.18]], i % 2 ? '#fffefa' : '#f2f4ee');
      line(ctx, [[-size*.49,-size*.63],[size*.69,-size*.55]], '#fffefa', 2);
      ctx.restore();

      for (let flake = 0; flake < 2; flake++) {
        const drift = (clock * (1.3 + noise(i) * .6) + noise(i * 7 + flake)) % 1;
        const chipX = x + (drift - .45) * size * 2.9;
        const chipY = y + -Math.sin(drift * Math.PI) * size * (.54 + flake);
        const edge = size * (.08 + .09 * noise(flake + i + 71));
        polygon(ctx, [[chipX,chipY-edge],[chipX+edge,chipY],[chipX,chipY+edge],
          [chipX-edge,chipY]], flake % 2 ? '#d5ded5' : '#fffefa');
      }
    }

    for (let i = 0; i < 19; i++) {
      const phase = (clock * .74 + noise(i + 93)) % 1;
      const x = front - length * (.27 * noise(i + 530) - phase * .09);
      const y = surface(x) - thickness * (phase * .27 + .015);
      circle(ctx, x, y, (1 - phase) * thickness * .12 + 2, '#fbfdf4d9');
    }
    ctx.globalAlpha = 1;
  }

  function moundTop(x, center) {
    const radius = Math.min(145 * scale, width * .31);
    const fraction = Math.min(1, Math.abs(x - center) / radius);
    const heightOfMound = (burial === 'partial' ? 25 : burial === 'shallow' || burial === 'glove' ? 34
      : Math.min(91, 37 + burialDepth * .32)) * covered * scale;
    return surface(x) - Math.cos(Math.PI * fraction / 2) * heightOfMound;
  }

  function drawMound(x) {
    if (covered < .02) return;
    const radius = Math.min(145 * scale, width * .31);
    const edge = [];
    for (let i = 0; i <= 18; i++) {
      const p = x - radius + i * radius / 9;
      const top = moundTop(p, x) - (i % 3) * 1.9 * covered * scale;
      edge.push([p,top]);
    }
    const bottom = surface(x) + 105 * scale;
    const fill = ctx.createLinearGradient(0, moundTop(x,x), 0, bottom);
    fill.addColorStop(0, '#fefef8');
    fill.addColorStop(1, '#d5ded1');
    polygon(ctx,[...edge,[x+radius,bottom+43*scale],[x-radius,bottom]],fill);
    line(ctx,edge,'#b3bfb29c',2);
    for (let i = 0; i < 17; i++) {
      const dx = (noise(i + 704) - .5) * radius * 1.83;
      const p = x + dx;
      const y = moundTop(p,x) + (9 + noise(i + 137) * 33) * scale;
      const size = (2 + noise(i + 229) * 11) * scale;
      polygon(ctx,[[p-size,y],[p,y-size*.42],[p+size,y+size*.19],[p,y+size*.43]], i % 2 ? '#fbfdf5' : '#c1cdc08f');
    }
    if (searchPhase === 'Dig') {
      const lip = x + 15*scale;
      const top = moundTop(lip,x);
      polygon(ctx, [[lip-1*scale,top],[lip+58*scale,top+17*scale],[lip+48*scale,top+41*scale],
        [lip+8*scale,top+39*scale]],'#a9b7a8');
      line(ctx,[[lip-1*scale,top],[lip+7*scale,top+31*scale],[lip+48*scale,top+39*scale]],'#d4decf',4*scale);
    }
  }

  function drawExposedBody(x) {
    if (burial === 'partial' || burial === 'shallow' || burial === 'glove') {
      const y = moundTop(x,x);
      const head = burial === 'partial' ? y - 21 * scale : y + 2 * scale;
      if (burial === 'partial') {
        line(ctx,[[x-6*scale,y+3*scale],[x+8*scale,y-13*scale]],'#b86945',7*scale);
        line(ctx,[[x+8*scale,y-13*scale],[x+13*scale,y+4*scale]],'#334447',3.2*scale);
      }
      circle(ctx,x+12*scale,head,7.8*scale,'#324546');
      circle(ctx,x+12*scale,head-1,6*scale,'#f5ad35');
      if (burial === 'shallow' || burial === 'glove') {
        line(ctx, [[x-7*scale,y+5*scale],[x-18*scale,y-10*scale],
          [x-14*scale,y-(burial === 'glove' ? 26 : 12)*scale]], '#465a55', 3.5*scale);
        circle(ctx,x-14*scale,y-(burial === 'glove' ? 26 : 12)*scale,3.1*scale,'#c66c4d');
      }
    }
    if (burial === 'recovered') {
      const y = surface(x);
      line(ctx, [[x-34*scale,y+2],[x+31*scale,y+3]], '#ba5e3e', 3.8*scale);
      line(ctx, [[x-23*scale,y-3*scale],[x-9*scale,y-10*scale],[x+18*scale,y-8*scale]], '#586c65', 5*scale);
      circle(ctx,x+22*scale,y-9*scale,5.4*scale,'#d79a50');
    }
  }

  function turnPose() {
    if (!turnLength) return { bank: 0, shift: 0, pitch: 0, roll: 0 };
    const progress = Math.min(1, (clock-turnStart)/turnLength);
    const bank = Math.pow(Math.sin(Math.PI*progress), .85);
    const cameraProgress = Math.max(0,(progress-.52)/.48);
    const roll = Math.sin(Math.PI*cameraProgress) * .10;
    return { bank, shift: bank*Math.min(68,width*.082), pitch: -.78*bank, roll };
  }

  function drawCarve(x, bank) {
    if (bank < .08) return;
    const arc = [];
    for (let i = 0; i <= 13; i++) {
      const part = i / 13;
      const p = x - (1-part) * 116 * scale;
      arc.push([p,surface(p)+bank*scale*(39*Math.sin(Math.PI*part*.85)-15*part)]);
    }
    line(ctx,arc,'#717d73a5',2.6*scale);
  }

  function spray(heroX) {
    const distancePerFrame = Math.max(0, speed) / 300;
    if (settled > .5 || distancePerFrame < .08) return;
    const trail = [];
    for (let offset = 0; offset < 200 * scale; offset += 7) {
      const x = heroX - offset;
      trail.unshift([x,surface(x)+2.5+Math.sin((x+distance)*.035)*1.6]);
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
    const scroll = distance * 1.18;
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
    const turn = turnPose();
    if (shake > .08 || turn.roll > .001) {
      const dx = Math.sin(clock*69) * shake;
      const dy = Math.sin(clock*94 + .8) * shake * .66;
      ctx.translate(width/2+dx,height/2+dy);
      ctx.rotate(turn.roll + Math.sin(clock*57) * shake / 980);
      ctx.translate(-width/2,-height/2);
    }
    sky();
    mountains();
    terrain();
    speedStreaks();

    const heroX = anchorX() + turn.shift;
    const heroY = surface(heroX);
    const slope = Math.atan2(surface(heroX+12)-surface(heroX-12),24);
    if (stage === 'junction') closure(signPosition - distance);
    if (stage === 'release') fracture();
    avalanche();
    spray(heroX);
    drawCarve(heroX,turn.bank);

    if (burial === 'none' || burial === 'pending') {
      const push = burial === 'pending' ? covered * 115 * scale : 0;
      const lift = stage === 'flow' ? snowFlow * 28 * scale : 0;
      drawSkier(ctx,heroX,heroY+push-lift,scale,slope+turn.pitch,tumble,
        speed > 25 ? clock*10 : 0,airbag,turn.bank);
    }

    drawMound(anchorX());
    drawExposedBody(anchorX());

    if (stage === 'rescue' || stage === 'ending') {
      const working = searchPhase === 'Probe' || searchPhase === 'Dig';
      const stride = stage === 'rescue' ? clock : 0;
      for (let i = 0; i < 2; i++) {
        const x = anchorX() + (patroller + i*37) * scale;
        drawPatrol(ctx,x,Math.min(surface(x),moundTop(x,anchorX())),scale,stride+i*.35,working);
      }
    }
    ctx.restore();
  }

  function frame(time) {
    const dt = Math.min(.12,last === undefined ? 0 : (time-last)/1000);
    last = time;
    if (!reducedMotion) clock += dt;
    const moving = ['idle', 'ski', 'release', 'flow', 'escape'].includes(stage);
    const onSlope = moving || stage === 'junction';
    const pace = Math.max(230, Math.min(440, width * .51));
    const follow = reducedMotion ? 1 : 1 - Math.exp(-dt * 4.8);
    view += ((stage === 'idle' ? 0 : 1) - view) * follow;
    settled += ((onSlope ? 0 : 1) - settled) * follow;
    speed = reducedMotion ? 0 : moving ? pace : speed * Math.exp(-dt * 6);
    if (speed < .5) speed = 0;
    distance += speed * dt;
    snowFlow += ((stage === 'release' ? .79 : stage === 'flow' ? 1 : 0) - snowFlow) * follow;
    const unit = Math.min(width,height);
    const approaching = -unit * (.22 + .44 * Math.exp(-Math.max(0,clock-releaseTime)*1.35));
    const front = stage === 'flow' ? unit * .18 : stage === 'release' ? approaching : frontOffset;
    frontOffset += (front-frontOffset) * follow;
    const carve = .05 * Math.sin(distance / Math.max(27,width*.12));
    const spin = stage === 'flow' ? -.45 + Math.sin(clock*6.5)*.68 : moving ? carve : 0;
    tumble += (spin-tumble) * follow;
    shake *= Math.exp(-dt * 3.1);
    covered += ((burial === 'none' || burial === 'recovered' ? 0 : 1) - covered) * follow;

    if (stage === 'rescue' && searchPhase === 'Approach') {
      const progress = reducedMotion ? 1 : Math.min(1,(clock-phaseStart)/phaseLength);
      patroller = patrolOrigin + (21-patrolOrigin) * progress;
    } else if (stage === 'rescue' || stage === 'ending') {
      const patrolTarget = searchPhase === 'Search' ? 32+Math.sin(clock*2)*26 : 21;
      patroller += (patrolTarget-patroller) * (reducedMotion ? 1 : follow*.6);
    }
    draw();
    window.requestAnimationFrame(frame);
  }
  window.requestAnimationFrame(frame);

  return {
    setStage(value, details = {}) {
      if (value === 'release' && stage !== 'release' && stage !== 'flow') {
        releaseTime = clock;
        const uphill = Math.min(width*.39,height*.47);
        releaseCrown = distance+anchorX()-uphill;
        frontOffset = -uphill;
        if (!reducedMotion) shake = Math.min(28, Math.max(18, width*.034));
      }
      if (!reducedMotion && value === 'flow' && stage !== 'flow') shake = Math.max(shake, 10);
      if (value === 'junction' && stage !== 'junction') signPosition = distance+anchorX()+140*scale;
      if (value === 'rescue') {
        if (stage !== 'rescue') {
          patrolOrigin = (width-anchorX()) / scale + 72;
          patroller = patrolOrigin;
        }
        if (searchPhase !== details.searchPhase || stage !== 'rescue') phaseStart = clock;
        if (details.phaseMs) phaseLength = details.phaseMs / 1000;
      }
      if (value === 'idle') turnLength = 0;
      if (details.depth) burialDepth = details.depth;
      stage = value;
      burial = details.burial ?? 'none';
      searchPhase = details.searchPhase ?? '';
    },
    setAirbag(value) { airbag = value; },
    turnTowardEdge(milliseconds) {
      turnStart = clock;
      turnLength = reducedMotion ? 0 : milliseconds / 1000;
    }
  };
}
