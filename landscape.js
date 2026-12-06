const TAU = 2 * Math.PI;
const chutePitch = .89;
const openTrailSpeedFactor = .84;
const slideStopSeconds = 1.95;
const obstacleClearance = 49;
const treeReachSeconds = .72;
const limbColor = '#263237';
const skiColor = '#dd7936';
const patrolScale = 1.30;
const snowmobileScale = 1.08;
const passengerHelmet = 8.4;
const hockeyYaw = .85;
export const junctionStopMs = 1100;

function smoothStep(progress) {
  const fraction = Math.min(1, Math.max(0, progress));
  return fraction * fraction * (3 - 2 * fraction);
}

function skiPace(width) {
  return Math.max(230, Math.min(440, width * .51));
}

function runoutHeight(position, ride) {
  const slope = position - ride.runoutStart;
  const transition = ride.runoutLength;
  const finishPitch = .032;
  if (slope <= 0) return slope * ride.startPitch;
  if (slope < transition) {
    return slope * (ride.startPitch + (finishPitch - ride.startPitch) * slope / (2 * transition));
  }
  return transition * (ride.startPitch + finishPitch) / 2 + (slope - transition) * finishPitch;
}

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

function bootFrame([x,y], angle) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return ([dx,dy]) => [x+dx*cos-dy*sin,y+dx*sin+dy*cos];
}

function drawSki(ctx, at) {
  const points = [[-26,3],[-17,5],[38,5],[45,4],[49,0]].map(at);
  line(ctx,points,'#fbfaf3',5.5);
  line(ctx,points,skiColor,3.4);
  line(ctx,[[-6,5],[8,5]].map(at),'#4c5552',2.1);
}

function drawBoot(ctx, at, color) {
  polygon(ctx,[[-6,5],[-6,-2],[-3,-6],[2,-5],[4,1],[9,1],[11,5]].map(at),color);
  line(ctx,[[-5,4],[9,4]].map(at),'#8d938d',1.2);
}

function drawPole(ctx, grip, tip) {
  line(ctx,[grip,tip],'#fbf8f1',2.8);
  line(ctx,[grip,tip],limbColor,1.55);
}

function gearFrame([x,y], [hipX,hipY], yaw = 0) {
  const length = Math.hypot(hipX-x,hipY-y) || 1;
  const dx = (hipX-x)/length;
  const dy = (hipY-y)/length;
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const shoulder = ([front,down,side = 0]) => {
    const across = front*cos-side*sin;
    const along = down+.22*(front*sin+side*cos);
    return [x+dx*along+dy*across,y+dy*along-dx*across];
  };
  const waist = ([front,down,side]) => shoulder([front,length+down,side]);
  return { shoulder, waist };
}

function gearFaces(profile, nearSide, farSide, faceColor, edgeColors) {
  const near = profile.map(([front,down]) => [front,down,nearSide]);
  const far = profile.map(([front,down]) => [front,down,farSide]);
  return [
    { points: near, color: faceColor },
    { points: [...far].reverse(), color: faceColor },
    ...edgeColors.map((color,index) => {
      const next = (index+1)%profile.length;
      return { points: [near[next],near[index],far[index],far[next]], color };
    })
  ];
}

const packFaces = gearFaces(
  [[-3,6],[-6,2],[-13,2],[-18,5],[-20,10],[-20,21],[-17,26],[-12,28],[-6,27],[-3,23]],
  9,-9,'#883f34',
  ['#a85b45','#b06a4e','#ae624b','#9e503d','#a9513b','#974535','#843c33','#75362f','#74372f','#8b4537']
);
const beaconSide = 5;
const beaconFaces = gearFaces(
  [[12,-13],[11,-14],[6,-14],[4.5,-12.5],[4.5,-5],[6,-3.5],[11,-3.5],[12,-4.5]],
  beaconSide,-2,'#63cdd6',
  ['#61bbc6','#84d2d9','#61bbc6','#39818b','#387985','#326a75','#348391','#459fac']
);

function isVisibleFace(points) {
  const [x,y] = points[0];
  const [x1,y1] = points[1];
  const [x2,y2] = points[2];
  return (x1-x)*(y2-y)-(y1-y)*(x2-x) < 0;
}

function drawGearShell(ctx, at, panels, outline, width) {
  // Use closed faces so the gear keeps its volume as the skier turns sideways.
  const faces = panels.map(({ points,color }) => ({ points: points.map(at),color }))
    .filter(({ points }) => isVisibleFace(points));
  for (const { points } of faces) line(ctx,[...points,points[0]],outline,width);
  for (const { points,color } of faces) polygon(ctx,points,color);
}

function drawBackpack(ctx, at, { backpack, inflated }) {
  if (!backpack) return;
  if (inflated) {
    circle(ctx,...at([-23,4,-12]),12,'#e58849');
    circle(ctx,...at([-28,12,0]),13,'#ec9755');
    circle(ctx,...at([-22,22,11]),10,'#f4aa64');
  }
  drawGearShell(ctx,at,packFaces,'#fbf8f1',2.8);

  const seam = [[-20,13,-9],[-20,13,9]].map(at);
  if (isVisibleFace([[-20,21,9],[-20,10,9],[-20,10,-9]].map(at))) {
    line(ctx,seam,'#d18c68',1.3);
  }
}

function drawGearHarness(ctx, { shoulder, waist }, { backpack, beacon }) {
  if (backpack) {
    line(ctx,[[-4,1,5],[3,7,5],[4,17,5],[1,25,5]].map(shoulder),'#60362f',2.4);
    line(ctx,[[5,9,5],[5,13,5]].map(shoulder),'#f4ad48',2.5);
  }
  if (beacon) {
    line(ctx,[shoulder([1,3,-4]),shoulder([2.5,11,-1]),waist([6,-10,2])],'#415552',1.9);
    line(ctx,[[-4,-5,-3],[-3,-5,3],[1,-5,5],[5,-5,4],[8,-5,2]].map(waist),'#334849',2.6);
    drawGearShell(ctx,waist,beaconFaces,'#23414a',1.8);
    const screen = [[10.5,-11.6,beaconSide],[6,-11.6,beaconSide],
      [6,-8.6,beaconSide],[10.5,-8.6,beaconSide]].map(waist);
    if (isVisibleFace(screen)) {
      polygon(ctx,screen,'#23414a');
      circle(ctx,...waist([8.25,-6,beaconSide]),.85,'#e3f5ec');
    }
  }
}

function skiJoints(motion, upright, {tuck = 0, reach = 0, shield = 0, yaw = 0} = {}) {
  const bob = Math.sin(motion) * (1.4 - tuck);
  const carve = Math.sin(motion * .54) * (2 - tuck);
  const front = smoothStep(Math.abs(Math.sin(yaw)));
  const hip = [-12+9*upright+carve,-35-11*upright+9*tuck+bob,0];
  const shoulder = [8-5*upright+14*tuck+carve,-62-10*upright+21*tuck+bob,0];
  const head = [19-5*upright+14*tuck+carve,-72-10*upright+24*tuck+bob,0];
  const limbs = [-1,1].map(side => {
    const ankle = [-11+side*4+3*upright,-5,side*10];
    const knee = [5+side*3-2*upright+4*tuck,-20-5*upright+5*tuck+bob*.3,side*9];
    const elbow = [shoulder[0]+7+side*2-4*tuck,shoulder[1]+17-2*tuck-9*reach,side*(11+3*front)];
    const hand = [31+side*4-6*tuck+10*reach-11*shield,
      -38-7*upright+11*tuck-20*reach-12*shield+bob*.5,side*(14+6*front)];
    return {
      ankle, knee, elbow, hand,
      hip: [hip[0],hip[1],side*5],
      shoulder: [shoulder[0],shoulder[1]+1,side*6],
      poleTip: [hand[0]-39-8*tuck,hand[1]+41-6*tuck,side*(19+15*front)]
    };
  });
  return {hip, shoulder, head, limbs};
}

function skiProjection(yaw) {
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  return ([forward, vertical, lateral]) => [
    forward*cos-lateral*sin,
    vertical+(forward*sin+lateral*cos)*.43
  ];
}

function skierPitch(slope, yaw, tumble) {
  return slope*Math.cos(yaw)-.13*Math.sin(yaw)+tumble;
}

function drawSkier(ctx, x, y, scale, {tilt, tumble, motion, gear, upright, pose, yaw, hockey}) {
  const {hip, shoulder, head, limbs} = skiJoints(motion,upright,{...pose,yaw});
  const project = skiProjection(yaw);
  const sin = Math.sin(yaw);
  const stroke = (points,color,width) => line(ctx,points.map(project),color,width);
  const atBoot = ([x,y,depth]) => ([dx,dy]) => project([x+dx,y+dy,depth]);
  const gearAt = gearFrame(project(shoulder),project(hip),yaw);

  ctx.save();
  ctx.translate(x, y);
  const pitch = skierPitch(tilt,yaw,tumble);
  ctx.rotate(pitch*(1-hockey)-.49*hockey);
  ctx.scale(scale, scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.fillStyle = '#34444725';
  ctx.beginPath();
  ctx.ellipse(-4,4,39-12*sin,5+4*sin,0,0,TAU);
  ctx.fill();

  drawBackpack(ctx,gearAt.shoulder,gear);
  for (const [index,limb] of limbs.entries()) {
    drawSki(ctx,atBoot(limb.ankle));
    stroke([limb.hip,limb.knee,limb.ankle],'#faf8f1',7.4);
    stroke([limb.hip,limb.knee,limb.ankle],limbColor,index ? 5.1 : 4.4);
    drawBoot(ctx,atBoot(limb.ankle),limbColor);
  }
  stroke([hip,shoulder],'#fbf8f1',10);
  stroke([hip,shoulder],'#f1b68c',6.9);
  stroke([shoulder,[head[0]-5,head[1]+5,0]],limbColor,3.4);
  drawGearHarness(ctx,gearAt,gear);
  for (const limb of limbs) {
    drawPole(ctx,project(limb.hand),project(limb.poleTip));
    const [tipX,tipY,tipDepth] = limb.poleTip;
    stroke([[tipX-2,tipY-1,tipDepth],[tipX+3,tipY+1,tipDepth]],limbColor,1.65);
  }
  for (const [index,limb] of limbs.entries()) {
    stroke([limb.shoulder,limb.elbow,limb.hand],'#faf8f1',6.9);
    stroke([limb.shoulder,limb.elbow,limb.hand],limbColor,index ? 4.7 : 4.1);
    circle(ctx,...project(limb.hand),2.8,limbColor);
  }
  const helmet = project(head);
  circle(ctx,...helmet,9,limbColor);
  circle(ctx,...helmet,7.1,'#f5ad35');
  stroke([[head[0]+3,head[1]+2,-4],[head[0]+6,head[1]+3,5]],'#304040',2.9);
  ctx.restore();
}

function drawCaughtSkier(ctx, x, y, scale, {
  angle, gear, flail = 0, reach = 0, shield = 0, call = 0, signal = 0, rest = 0,
  skiOff = false, looseSki = null, boarding = null
}) {
  const ink = '#304043';
  const move = boarding?.progress ?? 0;
  const seat = boarding && bootFrame([(boarding.x-x)/scale,(boarding.y-y)/scale],boarding.angle);
  const local = boarding && bootFrame([0,0],-angle);
  const joint = (name, point) => {
    if (!seat) return point;
    const [x,y] = point;
    const [seatX,seatY] = passengerJoints[name];
    const [dx,dy] = seat([seatX*boarding.vehicleScale,seatY*boarding.vehicleScale]);
    const [endX,endY] = local([dx,dy-14*Math.sin(move*Math.PI)]);
    return [x+(endX-x)*move,y+(endY-y)*move];
  };
  const neck = joint('shoulder',[-11,-2]);
  const head = joint('head',[-24,-4]);
  const hip = joint('hip',[14,4]);
  const nearKnee = joint('nearKnee',[31,14+flail*8]);
  const farKnee = joint('farKnee',[32,-4-flail*6]);
  const nearSkiBoot = [48,22-flail*9];
  const farSkiBoot = [52,-7+flail*6];
  const nearBoot = joint('nearBoot',nearSkiBoot);
  const farBoot = joint('farBoot',farSkiBoot);
  const nearHand = joint('nearHand',[-7-16*shield-17*call,17-25*rest-14*shield-5*call+flail*6]);
  const farHand = joint('farHand',[-32-12*reach,10-19*reach-34*signal-flail*9]);
  const gearAt = gearFrame(neck,hip,Math.PI*(1-move));
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(angle);
  ctx.scale(scale,scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  drawBackpack(ctx,gearAt.shoulder,gear);
  const farSki = bootFrame(farBoot,.13+flail*.21);
  const nearAngle = -.29-flail*.24;
  const nearSki = bootFrame(nearBoot,nearAngle);
  drawSki(ctx,move ? bootFrame(farSkiBoot,.13+flail*.21) : farSki);
  line(ctx,[hip,farKnee,farBoot],limbColor,4.5);
  drawBoot(ctx,farSki,limbColor);
  line(ctx,[neck,joint('farElbow',[-21,2+flail*4]),farHand],limbColor,4.4);
  if (!skiOff) {
    drawSki(ctx,move ? bootFrame(nearSkiBoot,nearAngle) : nearSki);
  } else if (looseSki !== null && looseSki < 1) {
    ctx.save();
    ctx.globalAlpha *= 1-smoothStep((looseSki-.6)/.4);
    drawSki(ctx,bootFrame([
      nearBoot[0]+70*looseSki,
      nearBoot[1]+26*looseSki+25*Math.sin(looseSki*Math.PI)
    ],nearAngle+1.8*looseSki));
    ctx.restore();
  }
  line(ctx,[hip,nearKnee,nearBoot],limbColor,5.4);
  drawBoot(ctx,nearSki,limbColor);
  line(ctx,[hip,neck],'#d18c68',7.6);
  drawGearHarness(ctx,gearAt,gear);
  line(ctx,[neck,joint('nearElbow',[1,13-16*rest+flail*4]),nearHand],limbColor,4.7);
  const helmet = boarding ? 9+(passengerHelmet*boarding.vehicleScale-9)*move : 9;
  circle(ctx,...head,helmet,ink);
  circle(ctx,...head,helmet*(6.8/9),'#f5ad35');
  if (move < .8) {
    line(ctx,[[head[0]-6,head[1]+2],[head[0]-1,head[1]+4]],ink,2.5);
  }
  if (call > .08) {
    ctx.fillStyle = '#27383d';
    ctx.fillRect(nearHand[0]-4,nearHand[1]-7,4,9);
  }
  circle(ctx,...nearHand,2.6,'#d48e63');
  circle(ctx,...farHand,2.5,'#d48e63');
  ctx.restore();
}

const passengerJoints = {
  hip: [-28,-24], shoulder: [-25,-49], head: [-24,-59], nearKnee: [-16,-18], farKnee: [-19,-20],
  nearBoot: [-23,-8], farBoot: [-20,-11], nearElbow: [-24,-35], farElbow: [-22,-38],
  nearHand: [-12,-29], farHand: [-14,-32]
};
const sledPassengerJoints = {
  hip: [-93,-10], shoulder: [-73,-13], head: [-61,-16], nearKnee: [-108,-10], farKnee: [-110,-12],
  nearBoot: [-122,-5], farBoot: [-122,-8], nearElbow: [-84,-6], farElbow: [-84,-16],
  nearHand: [-75,-6], farHand: [-76,-8]
};

function drawTreeSkier(ctx, x, y, scale, slope, obstacleX, treeY, {seconds, sway, pullUp, gear, freed, injured, call, sitting, boarding, approach}) {
  const reach = smoothStep(seconds / treeReachSeconds);
  const hang = smoothStep((seconds - .48) / .76);
  const sit = ([x,y],[seatX,seatY]) => [x+(seatX-x)*sitting,y+(seatY-y)*sitting];
  const bracedShoulder = [-20+sway-8*injured,-13-18*pullUp+14*injured];
  const shoulder = sit(bracedShoulder,[-15-8*injured,-20+7*injured]);
  const hip = sit([-26+sway*.25,7-4*pullUp+8*injured],[-15,11]);
  const nearHand = [-12,-39];
  const farHand = [4,-43];
  const gripY = treeY + nearHand[1] * scale;
  const {hip:skiHip, shoulder:skiShoulder, head:skiHead, limbs:[far,near]} =
    skiJoints(approach.motion,.68*approach.braking,{yaw:approach.yaw});
  const zoom = 1+.35*approach.depth;
  const project = skiProjection(approach.yaw);
  const startFrame = bootFrame([(x-obstacleX)/scale,(y-gripY)/scale],skierPitch(slope,approach.yaw,approach.tumble));
  const startPoint = point => startFrame(project(point).map(value => value*zoom));
  const seatFrame = boarding && bootFrame([(boarding.x-obstacleX)/scale,(boarding.y-gripY)/scale],boarding.angle);
  const joint = (skiJoint, [hangX,hangY], seatJoint, progress = hang) => {
    const [startX,startY] = startPoint(skiJoint);
    const landed = [startX+(hangX-startX)*progress,startY+(hangY-startY)*progress];
    if (!boarding) return landed;
    const [seatX,seatY] = (boarding.sled ? sledPassengerJoints : passengerJoints)[seatJoint];
    const target = seatFrame([seatX*boarding.vehicleScale,seatY*boarding.vehicleScale]);
    const move = boarding.progress;
    return [landed[0]+(target[0]-landed[0])*move,landed[1]+(target[1]-landed[1])*move-14*Math.sin(move*Math.PI)];
  };
  const chest = joint(skiShoulder,shoulder,'shoulder');
  const waist = joint(skiHip,hip,'hip');
  const gearAt = gearFrame(chest,waist,approach.yaw*(1-hang)+(boarding?.sled ? .65*boarding.progress : 0));
  const restingHead = [shoulder[0]-7+12*sitting,shoulder[1]-12];
  const head = joint(skiHead,restingHead,'head');
  const nearKnee = joint(near.knee,sit([hip[0]+12,hip[1]+18+sway*.3-10*injured],[7,26-4*injured]),'nearKnee');
  const farKnee = joint(far.knee,sit([hip[0]+14,hip[1]+13],[-8,23]),'farKnee');
  const nearBoot = joint(near.ankle,sit([-8+sway*.35,29],[-8-7*freed,29+6*injured]),'nearBoot');
  const farBoot = joint(far.ankle,sit([-22-sway*.3,16],[-18,20]),'farBoot');
  const restingHand = sit([nearHand[0]+injured*(nearKnee[0]-nearHand[0]-2),nearKnee[1]*injured],[14,3]);
  const nearElbow = sit([shoulder[0]-13,shoulder[1]-6],[shoulder[0]+12,shoulder[1]+17]);
  const farElbow = sit([shoulder[0]+14,shoulder[1]-7],[shoulder[0]-7,shoulder[1]+16]);
  const frontGlove = joint(near.hand,[restingHand[0]+(restingHead[0]-restingHand[0]-3)*call,
    restingHand[1]+(restingHead[1]-restingHand[1]+3)*call],'nearHand',reach);
  const backGlove = joint(far.hand,sit([farHand[0],farHand[1]-nearHand[1]],[-13,-1]),'farHand',reach);

  ctx.save();
  ctx.translate(obstacleX,gripY);
  ctx.scale(scale,scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  drawBackpack(ctx,gearAt.shoulder,gear);
  const skiFrame = (limb, boot, angle) => {
    const [x,y] = startPoint(limb.ankle);
    const landed = bootFrame(boot,angle);
    return ([dx,dy]) => {
      const [startX,startY] = startPoint([limb.ankle[0]+dx,limb.ankle[1]+dy,limb.ankle[2]]);
      const [endX,endY] = landed([dx,dy]);
      return [(boot[0]+startX-x)*(1-hang)+endX*hang,(boot[1]+startY-y)*(1-hang)+endY*hang];
    };
  };
  const farSki = skiFrame(far,farBoot,slope-hang*.25+sway*.012);
  const nearSki = skiFrame(near,nearBoot,slope+hang*.4-sway*.016);
  if (boarding && boarding.progress > 0) {
    drawSki(ctx,bootFrame([41,54],slope-.12));
  } else {
    drawSki(ctx,farSki);
  }
  if (freed > .42 || (boarding && boarding.progress > 0)) drawSki(ctx,bootFrame([49,63],slope+.19));
  else drawSki(ctx,nearSki);
  line(ctx,[farBoot,farKnee,waist],limbColor,4.2);
  drawBoot(ctx,farSki,limbColor);
  line(ctx,[chest,joint(far.elbow,farElbow,'farElbow',reach),backGlove],limbColor,4);
  line(ctx,[nearBoot,nearKnee,waist,chest], '#fffdf5',8.2);
  line(ctx,[nearBoot,nearKnee,waist,chest],limbColor,5.1);
  drawBoot(ctx,nearSki,limbColor);
  line(ctx,[waist,chest],'#f1b68c',6.4);
  if (reach < 1) {
    ctx.save();
    ctx.globalAlpha *= 1-reach;
    drawPole(ctx,frontGlove,startPoint(near.poleTip));
    drawPole(ctx,backGlove,startPoint(far.poleTip));
    ctx.restore();
  }
  drawGearHarness(ctx,gearAt,gear);
  line(ctx,[chest,joint(near.elbow,nearElbow,'nearElbow',reach),frontGlove],limbColor,4.8);
  line(ctx,[chest,[head[0],head[1]+6]],'#263237',2.7);
  if (call > .08) {
    ctx.fillStyle = '#28393d';
    ctx.fillRect(frontGlove[0]-4,frontGlove[1]-6,4,9);
  }
  circle(ctx,...frontGlove,3.2,'#ce895f');
  circle(ctx,...backGlove,2.9,'#ce895f');
  const helmetScale = boarding ? 1+(passengerHelmet*boarding.vehicleScale/9-1)*boarding.progress
    : 1+(zoom-1)*(1-hang);
  circle(ctx,...head,9*helmetScale,'#263237');
  circle(ctx,...head,7.1*helmetScale,'#f5ad35');
  line(ctx,[[head[0]+1,head[1]+2],[head[0]+7,head[1]+3]],'#304040',3.3);
  ctx.restore();
}

function drawPassenger(ctx, p, gear, yaw = 0) {
  const gearAt = gearFrame(p.shoulder,p.hip,yaw);
  drawBackpack(ctx,gearAt.shoulder,gear);
  line(ctx,[p.hip,p.farKnee,p.farBoot],limbColor,3.8);
  line(ctx,[p.hip,p.nearKnee,p.nearBoot],limbColor,4.4);
  line(ctx,[p.shoulder,p.farElbow,p.farHand],limbColor,3.4);
  line(ctx,[p.hip,p.shoulder],'#f1b68c',6.4);
  drawGearHarness(ctx,gearAt,gear);
  line(ctx,[p.shoulder,p.nearElbow,p.nearHand],limbColor,4.2);
  circle(ctx,...p.head,passengerHelmet,limbColor);
  circle(ctx,...p.head,passengerHelmet*.79,'#f5ad35');
}

function drawSnowmobile(ctx, x, y, scale, tilt, facing, { passenger = false, sled = false, emptySled = false, gear = {} } = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(scale * facing, scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  line(ctx, [[-32,-2],[-19,-4],[4,-4],[11,-8]], '#303b38', 9);
  line(ctx, [[-32,-2],[-19,-4],[4,-4]], '#687671', 2);
  for (const wheel of [-26, -17, -8, 1]) circle(ctx, wheel, -4, 2.3, '#9baaa2');
  line(ctx, [[18,-1],[42,0],[49,-4]], '#495650', 4.3);
  line(ctx, [[23,-13],[31,-2]], '#485751', 3);
  polygon(ctx, [[-35,-11],[-28,-21],[-2,-22],[9,-19],[17,-27],[31,-26],[44,-12],[23,-8],[-28,-7]], '#aa4d37');
  polygon(ctx, [[-28,-21],[-3,-22],[6,-18],[-25,-16]], '#3c4a45');
  polygon(ctx, [[19,-26],[16,-39],[26,-34],[32,-26]], '#a9c4bd');
  line(ctx, [[5,-23],[15,-32],[21,-32]], '#495752', 3);
  line(ctx, [[30,-23],[37,-19]], '#ffdc87', 3.4);
  if (passenger) drawPassenger(ctx,passengerJoints,gear);
  line(ctx, [[-11,-23],[1,-17],[7,-11]], '#374641', 5.1);
  line(ctx, [[-11,-24],[1,-48]], '#d4795c', 9);
  line(ctx, [[1,-47],[8,-35],[17,-31]], '#875747', 4.8);
  circle(ctx, 3, -58, 8.3, '#3c4c45');
  circle(ctx, 4, -59, 6.4, '#f9f9ed');
  if (sled) {
    line(ctx, [[-34,-6],[-51,-3]], '#5a6c63', 1.5);
    line(ctx, [[-129,0],[-122,5],[-54,5],[-49,0]], '#ac503a', 3.5);
    polygon(ctx, [[-126,2],[-120,-6],[-55,-6],[-52,2]], '#daa174');
    if (!emptySled) drawPassenger(ctx,sledPassengerJoints,gear,.65);
  }
  ctx.restore();
}

function drawPatrol(ctx, x, y, scale, time, task) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale*patrolScale, scale*patrolScale);
  const working = task === 'Probe' || task === 'Dig';
  const stride = Math.sin(time * 6) * (working ? 1.2 : 8);
  const looking = task === 'Look';
  const head = looking ? [15,-43] : [5,-54];
  const shoulder = looking ? [8,-39] : [5,-46];
  const hands = working ? [14, -19 + stride * 5] : [13, -24 + stride / 2];
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  line(ctx, [[-8 - stride,0],[-2,-14],[0,-29],shoulder], '#e9eeeb', 7);
  line(ctx, [[9 + stride,0],[2,-14],[0,-30]], '#414d4d', 3.5);
  line(ctx, [[-8 - stride,0],[-2,-14],[0,-29],shoulder], '#414d4d', 3.8);
  line(ctx, [[-1,-31],shoulder], '#ab5336', 11);
  line(ctx, [[5,-39],[9,-28],hands], '#a34e36', 4);
  if (task === 'Search') {
    polygon(ctx, [[hands[0]-2,-24],[hands[0]+6,-26],[hands[0]+8,-20],[hands[0],-18]], '#364441');
    line(ctx, [[hands[0]+2,-23],[hands[0]+5,-24]], '#e9d278', 1.7);
  } else if (task === 'Probe') {
    const lower = 6 + 10 * Math.sin(time * 7);
    line(ctx, [[hands[0]+6,lower-52],[hands[0]+2,lower]], '#8a4535', 2.1);
  } else if (task === 'Dig') {
    const tip = [hands[0]+11 + Math.sin(time*6)*6, 2];
    line(ctx, [hands,tip], '#434f4d', 2.1);
    polygon(ctx, [[tip[0]-4,tip[1]-3],[tip[0]+6,tip[1]-5],[tip[0]+7,tip[1]+2],[tip[0]-2,tip[1]+3]], '#687c72');
  } else {
    line(ctx, [hands,[19,-3]], '#434f4d', 1.8);
  }
  circle(ctx, ...head, 6.5, '#2e4141');
  circle(ctx, head[0], head[1]-1, 4.8, '#e8eae2');
  ctx.restore();
}

export function createLandscape(canvas, reducedMotion) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return {
    setStage() {}, setGear() {}, setAirbag() {}, turnTowardEdge() {}, setDecisionSlowMotion() {}, setPlaybackRate() {}, performAction() {},
    skiToBase(_mode, onArrive) { onArrive(); }
  };
  const sceneAnchor = canvas.parentElement?.querySelector('.scene-anchor');
  let width = 0;
  let playAnchor = 0;
  let height = 0;
  let scale = 1;
  let ratio = 1;
  let stage = 'idle';
  let gear = { backpack: false, beacon: false, inflated: false };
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
  let turnOrigin = null;
  let covered = 0;
  let moundHeight = 0;
  let caughtAt = null;
  let shedSki = false;
  let settling = null;
  let burialRevealAt = null;
  let last;
  let playbackRate = 1;
  let clock = 0;
  let presentationTime = 0;
  let slowMotion = false;
  let motion = null;
  let obstacle = null;
  let passedRock = null;
  let lockedTuck = false;
  let baseRide = null;
  let burial = 'none';
  let searchPhase = '';
  let patroller = 22;
  let patrolOrigin = 22;
  let patrolStop = 60;
  let wideSearch = false;
  let searchMethod = 'signal';
  let phaseStart = 0;
  let phaseLength = 3.3;
  let burialDepth = 80;
  let airPocket = false;
  let signPosition = 0;
  let stopAge = 0;
  let approachSpeed = 0;
  let leavingJunctionAt = null;
  let takingOpenTrail = false;
  let trailDepth = 0;

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    playAnchor = sceneAnchor?.offsetLeft ?? width * (width <= 650 ? .70 : .765);
    ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    scale = Math.max(.97, Math.min(1.75, Math.min(width / 570, height / 475)));
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  function homeAnchorX() {
    return width * (width <= 650 ? .70 : .765);
  }

  function anchorX() {
    const home = homeAnchorX();
    return home + (playAnchor - home) * view;
  }

  function downhillPace() {
    const pace = skiPace(width);
    if (takingOpenTrail) return pace * openTrailSpeedFactor;
    if (stage === 'release' || stage === 'flow' || motion?.kind === 'cross') {
      return pace * (1.68 + .4 * actionPose().tuck);
    }
    return pace * 1.18;
  }

  function framingShift() {
    return anchorX() - homeAnchorX();
  }

  function surface(x) {
    const mobile = width <= 650;
    const focus = anchorX();
    const anchorY = height * (mobile ? .67 - .245 * view : .59 - .025 * view) + trailDepth;
    if (baseRide) {
      return anchorY + runoutHeight(distance+x-focus,baseRide) - runoutHeight(distance,baseRide);
    }
    const y = anchorY + (x - focus) * chutePitch;
    if (motion?.kind !== 'drop') return y;
    const drop = Math.min(58, width * .059);
    const localDrop = smoothStep((distance + x - focus - motion.lipAt) / 24);
    const heroDrop = smoothStep((distance - motion.lipAt) / 24);
    return y + drop * (localDrop - heroDrop);
  }

  function sky() {
    const color = ctx.createLinearGradient(0, -height * .12, width * .15, height * .75);
    color.addColorStop(0, '#93c4df');
    color.addColorStop(.47, '#cee7ed');
    color.addColorStop(1, '#edf2eb');
    ctx.fillStyle = color;
    ctx.fillRect(-80, -80, width + 160, height + 160);

    const sunX = width * .83 + framingShift() * .32;
    const sunY = height * .145;
    const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, Math.min(width,height) * .24);
    halo.addColorStop(0, '#fffcf1dc');
    halo.addColorStop(.4, '#fff9e958');
    halo.addColorStop(1, '#fff9e900');
    ctx.fillStyle = halo;
    ctx.fillRect(-50, -50, width + 100, height + 100);
    const sunRadius = Math.max(9, Math.min(width * .027, height * .035));
    circle(ctx, sunX, sunY, sunRadius, '#fffbec');

    const cloudDistance = distance * .033 - framingShift() * .20;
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
      const scroll = distance * ridge.parallax - framingShift() * (.42 + layer * .12);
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

    if (settled > .02) {
      ctx.save();
      ctx.globalAlpha *= settled;
      const apron = lip.map(([x,y]) => [x,y+height*(.27+.022*Math.sin(x/width*TAU))]);
      polygon(ctx, [...apron,[width+80,height+75],[-70,height+75]], '#c7ceca7a');
      for (let i = 0; i < 29; i++) {
        const x = noise(i + 217) * width;
        const y = surface(x) + height * (.04 + noise(i + 480) * .25);
        const m = 11 + noise(i - 30) * 30;
        polygon(ctx, [[x,y],[x+m*.46,y-m*.23],[x+m,y+1],[x+m*.31,y+m*.16]], i % 2 ? '#fffff9ac' : '#969f9b63');
      }
      ctx.restore();
    }
  }

  function closure(x) {
    if (x < -260*scale || x > width+180*scale) return;
    const closureHeight = p => surface(p)-trailDepth;
    // The groomed lane stays on the near side of the flagged chute boundary.
    const lane = [];
    const boundary = [];
    for (let i = 0; i <= 16; i++) {
      const p = x+(i*25-174)*scale;
      const split = smoothStep((i-1)/7);
      const y = closureHeight(p)+split*45*scale;
      boundary.push([p,y]);
      lane.push([p,y+(12+split*76)*scale]);
    }
    polygon(ctx,[...boundary,...lane.reverse()],'#fdfdfbd9');
    line(ctx,boundary,'#747f75a5',1.9*scale);
    for (const offset of [18,26,34]) {
      line(ctx,boundary.map(([p,y],i) => [p,y+offset*scale*smoothStep(i/5)]),'#b2bab54f',1*scale);
    }
    for (let i = 5; i < boundary.length; i += 2) {
      const [px,py] = boundary[i];
      line(ctx,[[px,py],[px,py-16*scale]],'#615c52',1.7*scale);
      polygon(ctx,[[px,py-16*scale],[px+9*scale,py-14*scale],[px,py-8*scale]],'#d55f39');
    }
    const span = Math.min(47,width*.075/scale);
    const left = x - span * scale;
    const right = x + span * scale;
    const y1 = closureHeight(left);
    const y2 = closureHeight(right);
    line(ctx, [[left,y1],[left,y1-34*scale]], '#4a5250', 4 * scale);
    line(ctx, [[right,y2],[right,y2-34*scale]], '#4a5250', 4 * scale);
    line(ctx, [[left,y1-29*scale],[x,closureHeight(x)-22*scale],[right,y2-29*scale]], '#d45c2c', 2.6 * scale);
    trailSign(x,closureHeight(x)-23*scale,78,'#a93f28','CHUTE CLOSED','AVALANCHE HAZARD');

    const expert = x-23*scale;
    const expertY = closureHeight(expert);
    line(ctx,[[expert,expertY-21*scale],[expert,expertY-78*scale]],'#4a5250',3*scale);
    trailSign(expert,expertY-76*scale,89,'#2e383c','◆ ◆  EXPERT ONLY');

    const open = x-88*scale;
    const openY = closureHeight(open)+80*scale;
    line(ctx,[[open,openY],[open,openY-24*scale]],'#4d6458',3*scale);
    trailSign(open,openY-23*scale,78,'#405e4c','↘  OPEN TRAIL');
  }

  function trailSign(x,y,w,color,title,subtitle) {
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(scale,scale);
    ctx.fillStyle = color;
    ctx.fillRect(-w/2,-10,w,subtitle ? 27 : 19);
    ctx.fillStyle = '#fffef6';
    ctx.font = '850 8px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText(title,0,2);
    if (subtitle) {
      ctx.font = '750 6px system-ui';
      ctx.fillText(subtitle,0,12);
    }
    ctx.restore();
  }

  function hockeyStop() {
    if (stage === 'junction') return smoothStep(stopAge/(junctionStopMs/1000*.72));
    if (leavingJunctionAt === null) return 0;
    return 1-smoothStep((presentationTime-leavingJunctionAt)/.62);
  }

  function brakingSnow(x,y,hockey) {
    if (reducedMotion || stage !== 'junction' || hockey < .02 || stopAge > 1.3) return;
    const fade = smoothStep(stopAge/.42)*(1-smoothStep((stopAge-.67)/.63));
    for (let i = 0; i < 30; i++) {
      const fan = noise(i+691);
      const crest = noise(i+265);
      const drift = stopAge*(.4+crest);
      ctx.globalAlpha = fade*(.4+.6*fan);
      circle(ctx,x+(8+drift*73)*scale,y-(5+drift*35*fan)*scale+drift*12*scale,
        (1.2+crest*3.1)*scale,i % 3 ? '#fffefa' : '#a4b3ad');
    }
    ctx.globalAlpha = 1;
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

  function buriedAtTree() {
    return burial === 'partial' && obstacle?.braceAt != null;
  }

  function moundRadius() {
    return Math.min((buriedAtTree() ? 76 : 145)*scale,width*.31);
  }

  function moundTop(x, center) {
    const radius = moundRadius();
    const fraction = Math.min(1, Math.abs(x - center) / radius);
    return surface(x) - Math.cos(Math.PI * fraction / 2) * moundHeight * scale;
  }

  function drawMound(x) {
    if (covered < .02) return;
    const radius = moundRadius();
    const edge = [];
    for (let i = 0; i <= 18; i++) {
      const p = x - radius + i * radius / 9;
      const top = moundTop(p, x) - (i % 3) * 1.9 * covered * scale;
      edge.push([p,top]);
    }
    const fill = ctx.createLinearGradient(0, moundTop(x,x), 0, surface(x) + 105 * scale);
    fill.addColorStop(0, '#fefef8');
    fill.addColorStop(.55, '#e2e8dc');
    fill.addColorStop(1, '#d5ded100');
    const apron = edge.map(([p],i) => [p,surface(p) + Math.sin(i * Math.PI / 18) * 105 * scale]);
    polygon(ctx,[...edge,...apron.reverse()],fill);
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

  function caughtPose() {
    const seconds = reducedMotion || caughtAt === null ? 0 : clock-caughtAt;
    const rockImpact = obstacle?.impactAt != null;
    const shedding = motion?.kind === 'shed';
    const progress = actionProgress();
    const skiOff = shedSki && (!shedding || progress >= .20);
    return {
      angle: rockImpact ? Math.PI*.82+smoothStep(seconds/1.5)*TAU+Math.sin(seconds*4.2)*.64
        : .2 + smoothStep(seconds/1.55)*TAU + Math.sin(seconds*4.2)*.94,
      flail: Math.sin(seconds*8.6), gear, skiOff,
      looseSki: shedding && skiOff ? smoothStep((progress-.20)/.64) : null,
      ...actionPose()
    };
  }

  function carryLift() {
    const impactAge = obstacle?.impactAt == null ? Infinity : clock-obstacle.impactAt;
    return snowFlow*(gear.inflated ? 28 : 19)-23*Math.exp(-impactAge*4);
  }

  function settlingProgress() {
    return reducedMotion || !settling ? 1 : Math.min(1,(presentationTime-settling.at)/slideStopSeconds);
  }

  function settledSkier(x) {
    const pending = burial === 'pending';
    const critical = burial === 'critical';
    const crest = moundTop(x,x);
    const slopeAngle = Math.atan(chutePitch);
    const restingAngle = slopeAngle-(gear.inflated ? .22 : .12);
    const restingOffset = gear.inflated ? -6 : -1;
    const settle = pending ? smoothStep(settlingProgress()) : 1;
    const reveal = reducedMotion || burialRevealAt === null ? 1
      : smoothStep((presentationTime-burialRevealAt)/1.15);
    const faceDepth = Math.max(22,Math.min(105,burialDepth*.66));
    const criticalAngle = slopeAngle-(gear.inflated ? .016 : .44+1.05*smoothStep((faceDepth-34)/63));
    const targetAngle = critical ? criticalAngle : restingAngle;
    const sin = Math.sin(targetAngle);
    const cos = Math.cos(targetAngle);
    const headX = x+(-24*cos+4*sin)*scale;
    const headSurfaceOffset = (moundTop(headX,x)-crest)/scale;
    const targetOffset = critical ? headSurfaceOffset+faceDepth+24*sin+4*cos
      : burial === 'shallow' || burial === 'glove' ? (gear.inflated ? 1 : 9) : restingOffset;
    const free = motion?.kind === 'free' ? smoothStep(actionProgress()) : 0;
    const movingPose = pending ? settling.pose : null;
    const roll = movingPose && Math.atan2(Math.sin(restingAngle-movingPose.angle),Math.cos(restingAngle-movingPose.angle));
    const restY = crest+restingOffset*scale;
    const carryY = pending ? surface(x)-settling.lift*scale : restY;
    return {
      x,
      y: pending ? carryY+(restY-carryY)*settle : restY+((targetOffset-restingOffset)*reveal-31*free)*scale,
      angle: pending ? movingPose.angle+roll*settle : restingAngle+(targetAngle-restingAngle)*reveal-.26*free,
      flail: pending ? movingPose.flail*(1-settle) : 0,
      gear, skiOff: shedSki,
      call: motion?.kind === 'call' ? smoothStep(actionProgress()*3) : 0,
      signal: burial === 'glove' ? 1 : motion?.kind === 'signal' ? smoothStep(actionProgress()*2) : 0,
      reach: pending ? movingPose.reach*(1-settle) : 0,
      shield: pending ? movingPose.shield*(1-settle) : critical && airPocket ? reveal : 0,
      rest: pending ? settle : 1, free, reveal, faceDepth
    };
  }

  function drawBurialCutaway(x, skier, drawBody) {
    if (covered < .38 || burial === 'pending') return;
    const y = moundTop(x,x);
    const depth = burial === 'critical' ? Math.max(100,skier.faceDepth+38) : 99;
    const edge = [[-69,29],[-51,13],[-17,8],[15,11],[54,21],[73,39],
      [64,depth-16],[36,depth-5],[-11,depth],[-48,depth-8],[-68,depth-27]];
    ctx.save();
    ctx.globalAlpha = smoothStep((covered-.38)/.56)*skier.reveal*(1-skier.free);
    const snow = ctx.createLinearGradient(0,y,0,y+depth*scale);
    snow.addColorStop(0,'#e6e9e2');
    snow.addColorStop(1,'#b4bfb7');
    polygon(ctx,edge.map(([dx,dy])=>{
      const point = x+dx*scale;
      return [point,moundTop(point,x)+dy*scale];
    }),snow);
    ctx.strokeStyle = '#9caea08a';
    ctx.lineWidth = 1.4*scale;
    ctx.stroke();
    ctx.clip();
    for (let i = 0; i < 28; i++) {
      const p = x+(noise(i+214)-.5)*144*scale;
      const q = moundTop(p,x)+(10+noise(i+611)*depth)*scale;
      const size = (2+noise(i+302)*9)*scale;
      polygon(ctx,[[p-size,q],[p-3,q-size*.5],[p+size,q],[p+3,q+size*.5]],
        i % 2 ? '#f4f6eea3' : '#9dafa279');
    }
    if (burial === 'critical' && airPocket) {
      const c = Math.cos(skier.angle);
      const s = Math.sin(skier.angle);
      circle(ctx,x+(-31*c+2*s)*scale,skier.y+(-31*s-2*c)*scale,7*scale,'#fbfaf0');
    }
    drawBody();
    ctx.restore();
  }

  function drawSettledBody(x, drawGrip, boarding) {
    if (['pending','critical','partial','shallow','glove'].includes(burial)) {
      const skier = settledSkier(x);
      const drawBody = drawGrip ?? (() => drawCaughtSkier(ctx,skier.x,skier.y,scale,{...skier,boarding}));
      drawBurialCutaway(x,skier,drawBody);
      ctx.save();
      if (covered > .06 && skier.free < .95) {
        ctx.beginPath();
        ctx.moveTo(x-105*scale,-height);
        ctx.lineTo(x+105*scale,-height);
        for (let i=21;i>=0;i--) {
          const p = x+(i*10-105)*scale;
          ctx.lineTo(p,moundTop(p,x));
        }
        ctx.closePath();
        ctx.clip();
      }
      drawBody();
      ctx.restore();
    }
    if (burial === 'recovered') {
      const y = surface(x);
      line(ctx, [[x-34*scale,y+2],[x+31*scale,y+3]], '#ba5e3e', 3.8*scale);
      ctx.save();
      ctx.translate(x+83*scale,y+8*scale);
      ctx.scale(scale,scale);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      drawPassenger(ctx,sledPassengerJoints,gear,.65);
      ctx.restore();
    }
  }

  function drawBracedSkier(x, slope, obstacleX, boarding = null) {
    const seconds = reducedMotion ? 2 : presentationTime-obstacle.grabbedAt;
    const recoil = Math.max(0,seconds-.48);
    const brace = obstacle.braceAt === null ? 0 : smoothStep((presentationTime-obstacle.braceAt)/1.6);
    const sway = reducedMotion ? 0
      : (Math.sin(recoil*9)*7*Math.exp(-recoil*1.55)+Math.sin(clock*4.5)*2)*(1-brace);
    const raised = obstacle.pulledUp ? 1 : motion?.kind === 'pull' ? smoothStep(actionProgress()) : 0;
    const call = motion?.kind === 'call' ? smoothStep(actionProgress()*3)
      : obstacle.called && searchPhase === 'Approach' ? 1-smoothStep((presentationTime-phaseStart)/.9) : 0;
    const action = smoothStep(actionProgress());
    const freed = obstacle.aftermath ? 1 : motion?.kind === 'free-boot' || motion?.kind === 'twist-knee' ? action : 0;
    const injured = obstacle.aftermath === 'injured' ? 1 : motion?.kind === 'twist-knee' ? action : 0;
    const sitting = obstacle.aftermath ? 1 : Math.max(brace,freed,raised);
    const approach = obstacle.grabPose;
    const startX = x-approach.depth*Math.min(40,width*.045);
    const startY = surface(startX)+approach.depth*63*scale;
    drawTreeSkier(ctx,startX,startY,scale,slope,obstacleX,surface(obstacleX),{
      seconds, sway, pullUp: raised, gear,
      freed, injured, call: boarding ? call*(1-boarding.progress) : call, sitting, boarding, approach
    });
  }

  function patrolPickup() {
    const sled = motion?.kind === 'load-sled';
    if (!sled && motion?.kind !== 'board-patrol') return null;
    const action = actionProgress();
    const turn = smoothStep(action/.34);
    const x = anchorX()+(patrolStop+(sled ? 48 : 8)*turn)*scale;
    return {
      x, y:surface(x), angle:Math.atan2(surface(x+12)-surface(x-12),24),
      sled, facing:-Math.cos(Math.PI*turn),
      vehicleScale:snowmobileScale,
      progress:smoothStep((action-.30)/.70)
    };
  }

  function turnPose() {
    if (motion?.kind === 'reach-rock' && motion.turn) {
      const facing = 1-smoothStep(actionProgress());
      return {yaw:motion.turn.yaw*facing,depth:motion.turn.depth*facing,orbit:0,braking:motion.turn.braking*facing};
    }
    const elapsed = presentationTime-turnStart;
    const progress = turnLength ? Math.min(1,elapsed/turnLength) : 1;
    const skiYaw = smoothStep(progress/.42);
    if (obstacle?.nearby && obstacle.grabbedAt === null) {
      const slide = reducedMotion ? 0 : smoothStep((elapsed-turnLength)/8);
      return {
        yaw: (turnOrigin?.yaw ?? 0)*(1-skiYaw)+Math.PI*(.445+.04*slide)*skiYaw,
        depth: (turnOrigin?.depth ?? 0)*(1-skiYaw)+(.86+.22*slide)*skiYaw,
        orbit: 0,
        braking: (turnOrigin?.braking ?? 0)*(1-skiYaw)+skiYaw
      };
    }
    if (!turnLength || obstacle?.grabbedAt != null) return { yaw: 0, depth: 0, orbit: 0, braking: 0 };
    if (turnOrigin) {
      const cameraYaw = smoothStep(progress);
      return {
        yaw: turnOrigin.yaw*(1-cameraYaw),
        depth: turnOrigin.depth*(1-cameraYaw),
        orbit: Math.sin(Math.PI*cameraYaw),
        braking: turnOrigin.braking*(1-cameraYaw)
      };
    }
    const cameraYaw = smoothStep((progress-.56)/.44);
    const startYaw = takingOpenTrail ? hockeyYaw*(1-skiYaw) : 0;
    return {
      yaw: startYaw+Math.PI*.48*(skiYaw-cameraYaw),
      depth: skiYaw*(1-cameraYaw),
      orbit: Math.sin(Math.PI*cameraYaw),
      braking: 0
    };
  }

  function drawCarve(x, turn) {
    if (turn.depth < .06) return;
    for (const offset of [-4, 4]) {
      const arc = [];
      for (let i = 0; i <= 18; i++) {
        const fraction = i / 18;
        const point = x - (1-fraction) * 112 * scale;
        const forward = turn.depth * 63 * scale * fraction * fraction;
        arc.push([point+offset*scale*fraction, surface(point)+forward]);
      }
      line(ctx,arc,'#717d73a5',1.95*scale);
    }
  }

  function baseArea() {
    if (!baseRide) return;
    const focus = anchorX();
    const finishX = focus + baseRide.finish - distance;
    const lodgeOffset = Math.min(109 * scale, Math.max(74 * scale, width - focus - 62 * scale));
    const lodgeX = finishX + lodgeOffset;
    if (lodgeX > width + 134*scale) return;
    const y = surface(lodgeX);
    ctx.save();
    ctx.translate(lodgeX,y);
    ctx.scale(scale,scale);

    polygon(ctx, [[-63,1],[-62,-40],[56,-40],[57,1]], '#758d85');
    polygon(ctx, [[-64,-38],[-34,-64],[31,-64],[66,-38]], '#fdfbf2');
    polygon(ctx, [[-65,-38],[65,-38],[57,-33],[-61,-33]], '#4d645b');
    ctx.fillStyle = '#3e574f';
    ctx.fillRect(-12,-23,18,24);
    ctx.fillStyle = '#f4e4b3';
    ctx.fillRect(-39,-22,17,10);
    ctx.fillRect(18,-22,17,10);
    ctx.fillStyle = '#263e36';
    ctx.font = '800 9px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('BASE LODGE',0,-24);
    ctx.restore();

    const signX = finishX + 48 * scale;
    const signY = surface(signX);
    line(ctx, [[signX,signY],[signX,signY-36*scale]], '#4c6258', 3*scale);
    ctx.fillStyle = '#486450';
    ctx.fillRect(signX-20*scale,signY-41*scale,40*scale,14*scale);
    ctx.fillStyle = '#fffdf0';
    ctx.font = '800 ' + Math.round(8*scale) + 'px system-ui';
    ctx.textAlign = 'center';
    ctx.fillText('BASE',signX,signY-31*scale);
  }

  function spray(heroX, depth, braking) {
    const distancePerFrame = Math.max(0, speed) / 300;
    if (reducedMotion || settled > .5 || speed < (braking ? .5 : 24)) return;
    const travel = braking ? Math.max(distancePerFrame,.20*braking) : distancePerFrame;
    const trail = [];
    for (let offset = 0; offset < 200 * scale; offset += 7) {
      const x = heroX - offset;
      trail.unshift([x,surface(x)+2.5+Math.sin((x+distance)*.035)*1.6]);
    }
    if (depth < .06) line(ctx, trail, '#7e857967', 2);
    const count = Math.round(8+27*smoothStep(speed/180));
    for (let i = 0; i < count; i++) {
      const life = (clock * (1 + noise(i + 16)*.72) + noise(i + 90)) % 1;
      const px = heroX - (6 + life*133*travel) * scale;
      const py = surface(px) + depth*(1-life)*63*scale - Math.sin(life*Math.PI) * noise(i+401) * 41 * scale;
      const radius = (.45 + (1-life)*2.8) * scale;
      if (i % 3 === 0) line(ctx, [[px-7*scale,py-5*scale],[px,py]], '#b2b8afba', 1.1);
      circle(ctx, px, py, radius, '#fffff8e4');
    }
  }

  function speedStreaks() {
    const intensity = smoothStep((speed / skiPace(width) - .55) / 1.13);
    if (reducedMotion || intensity === 0) return;
    const cells = 177;
    const scroll = distance * 1.18;
    const base = Math.floor(scroll / cells);
    ctx.save();
    ctx.globalAlpha = intensity;
    for (let i = -1; i < width / cells + 2; i++) {
      for (let row = 0; row < 4; row++) {
        const key = base + i + 181 * row;
        const x = i * cells - (scroll - base*cells) + noise(key+31)*cells;
        const y = surface(x) + height*(.025 + noise(key+13)*.44);
        const extent = Math.min(116,speed/10 + noise(key+83)*19) * scale;
        line(ctx, [[x,y],[x+extent,y+surface(x+extent)-surface(x)]],
          key % 3 === 0 ? '#fffff9c9' : '#a9afa785', key % 2 === 0 ? .95 : 1.6);
      }
    }
    ctx.restore();
  }

  function actionProgress() {
    return motion ? Math.min(1, (presentationTime - motion.start) / motion.duration) : 0;
  }

  function actionPose() {
    const progress = actionProgress();
    const kind = motion?.kind;
    const amount = smoothStep(progress * 3.4);
    const tuck = lockedTuck ? 1 : kind === 'tuck' || kind === 'drop' ? amount : 0;
    const reach = kind === 'reach' || kind === 'reach-rock' ? amount : 0;
    const shield = kind === 'shield' ? amount : 0;
    const airborne = kind === 'drop' && progress > .33 && progress < .82;
    const lift = airborne ? Math.sin(Math.PI * (progress - .33) / .49) : 0;
    return { tuck, reach, shield, lift };
  }

  function drawRock(x) {
    const y = surface(x);
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(scale,scale);
    polygon(ctx,[[-32,-13],[-26,-27],[-12,-39],[4,-43],[20,-31],[33,-4],[31,27],[-5,19]],'#68746e');
    polygon(ctx,[[-30,-12],[-12,-39],[4,-43],[17,-24],[8,-10],[-5,19]],'#87938b');
    polygon(ctx,[[17,-24],[20,-31],[33,-4],[31,27],[11,17],[8,-10]],'#535e59');
    polygon(ctx,[[-23,-27],[-12,-39],[4,-43],[17,-33],[11,-28],[-4,-30]],'#f8faf4');
    line(ctx,[[-28,-6],[-9,12],[12,20],[32,25]],'#e5ebe1',3.6);
    ctx.restore();
  }

  function drawTree(x) {
    ctx.save();
    ctx.translate(x,surface(x));
    ctx.scale(scale,scale);
    line(ctx,[[-11,4],[3,-1],[16,6]],'#645a4a',4);
    line(ctx,[[5,3],[3,-50],[7,-121]],'#584d3d',9);
    line(ctx,[[-22,-43],[-12,-39],[4,-43],[18,-56]],'#675745',4.6);
    line(ctx,[[5,-66],[-13,-78],[-22,-88]],'#645442',4);
    polygon(ctx,[[7,-151],[-18,-111],[-7,-112],[-30,-84],[-12,-87],[-38,-61],[-12,-65],
      [7,-56],[42,-66],[22,-82],[33,-81],[16,-108],[25,-106]],'#48685d');
    polygon(ctx,[[7,-151],[-15,-114],[1,-116],[8,-106],[25,-106],[15,-126]],'#f8fbf5');
    line(ctx,[[-26,-76],[-9,-80],[6,-74],[25,-79]],'#dce7df',3);
    line(ctx,[[-22,-44],[-12,-40],[-1,-42]],'#f8faf5',1.9);
    ctx.restore();
  }

  function drawAction(heroX, pose) {
    if (pose.tuck > .25) {
      const track = [];
      for (let i = 14; i >= 0; i--) {
        const x = heroX - i * 13 * scale;
        track.push([x, surface(x) + 3 * scale]);
      }
      line(ctx, track, '#758078a3', 2.1 * scale);
      line(ctx, track.map(([x, y]) => [x, y + 6 * scale]), '#aab4ab82', 1.55 * scale);
    }
    if (motion?.kind === 'drop') {
      const x = anchorX() + motion.lipAt - distance;
      line(ctx, [[x-32*scale,surface(x-32*scale)],[x-1,surface(x-1)],
        [x+11*scale,surface(x+11*scale)]], '#8a9890', 2.4 * scale);
    }
  }

  function skiVibration(turn, lift) {
    const skiingAheadOfSlide = stage === 'release' || (stage === 'flow' && caughtAt === null);
    if (reducedMotion || !skiingAheadOfSlide || obstacle?.grabbedAt != null) return 0;
    const edge = turnOrigin ? 1 : smoothStep(turn.depth);
    const grounded = 1-smoothStep(lift);
    const pace = downhillPace()*(slowMotion ? .23 : 1);
    const speedFactor = .45+.55*smoothStep(speed/pace);
    return Math.min(11,Math.min(width,height)*.018)*snowFlow*(1-.62*edge)*grounded*speedFactor;
  }

  function draw() {
    if (!width || !height) return;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.save();
    const turn = turnPose();
    const pose = actionPose();
    const vibration = skiVibration(turn,pose.lift);
    if (shake > .08 || vibration > .08 || turn.orbit > .001) {
      const dx = Math.sin(presentationTime*69)*shake
        + (Math.sin(clock*48)*.65+Math.sin(clock*64+1.3)*.35)*vibration;
      const dy = Math.sin(presentationTime*94+.8)*shake*.66
        + (Math.sin(clock*52+.6)*.74+Math.sin(clock*71)*.26)*vibration;
      ctx.translate(width/2+dx-turn.orbit*width*.045,height/2+dy);
      ctx.transform(1-turn.orbit*.08,0,turn.orbit*.17,1,0,0);
      ctx.rotate(turn.orbit*.05+Math.sin(presentationTime*57)*shake/980+Math.sin(clock*43)*vibration/1500);
      const overscan = 1+(shake*1.8+vibration*2.4)/Math.min(width,height);
      ctx.scale(overscan,overscan);
      ctx.translate(-width/2,-height/2);
    }
    sky();
    mountains();
    terrain();
    const oldRockX = passedRock === null ? null : anchorX()+passedRock-distance;
    if (oldRockX !== null && oldRockX > -40*scale && oldRockX < width+40*scale) drawRock(oldRockX);
    const obstacleX = obstacle ? anchorX() + obstacle.position - distance : null;
    if (obstacleX !== null && obstacleX > -45*scale && obstacleX < width+45*scale) {
      if (obstacle.kind === 'tree') drawTree(obstacleX);
      else drawRock(obstacleX);
    }
    baseArea();
    speedStreaks();

    const pickupOffset = baseRide ? baseRide.pickupOffset*(1-smoothStep(baseRide.elapsed/.9)) : 0;
    const heroX = anchorX()+pickupOffset-turn.depth*Math.min(40,width*.045);
    const heroY = surface(heroX) + turn.depth*(takingOpenTrail ? 30 : 63)*scale;
    const slope = Math.atan2(surface(heroX+12)-surface(heroX-12),24);
    const atTree = buriedAtTree();
    const burialCenter = atTree ? obstacleX+55*scale : anchorX();
    const boarding = patrolPickup();
    if (stage === 'junction' || motion?.kind === 'cross' || takingOpenTrail) {
      closure(anchorX() + signPosition - distance);
    }
    if (stage === 'release') fracture();
    avalanche();
    if (!baseRide || baseRide.mode === 'ski' || baseRide.mode === 'escort') {
      spray(heroX,turn.depth,turn.braking);
    }
    drawCarve(heroX,turn);
    drawAction(heroX,pose);

    if (baseRide?.mode === 'ride' || baseRide?.mode === 'sled') {
      drawSnowmobile(ctx,heroX,heroY,scale*snowmobileScale,slope,1,{
        passenger: baseRide.mode === 'ride',
        sled: baseRide.mode === 'sled',
        gear
      });
    } else if (burial === 'none' && obstacle && obstacle.grabbedAt !== null) {
      if (!boarding) drawBracedSkier(heroX,slope,obstacleX);
    } else if (stage === 'flow' && caughtAt !== null && turn.yaw < .025) {
      const lift = carryLift()*scale;
      drawCaughtSkier(ctx,heroX,heroY-lift,scale,caughtPose());
    } else if (burial === 'none') {
      const lift = (stage === 'flow' && caughtAt !== null ? snowFlow*28*scale : 0)+pose.lift*76*scale;
      const skiAngle = pose.lift ? Math.min(slope,.67)-pose.lift*.24 : slope;
      const hockey = hockeyStop();
      const upright = baseRide ? reducedMotion ? 1 : smoothStep((baseRide.elapsed-baseRide.cruise)/baseRide.brake)
        : .77*hockey+.68*turn.braking;
      drawSkier(ctx,heroX,heroY-lift,scale*(1+turn.depth*.35),{
        tilt:skiAngle, tumble:tumble*(1-turn.depth), motion:speed > 25 ? clock*10 : 0,
        gear, upright, pose, yaw:hockeyYaw*hockey+turn.yaw*(1-hockey), hockey
      });
      brakingSnow(heroX,heroY,hockey);
      if (baseRide?.mode === 'escort') {
        const escortX = heroX - 92*scale;
        drawSnowmobile(ctx,escortX,surface(escortX),scale*snowmobileScale,slope,1);
      }
    }

    drawMound(burialCenter);
    if (boarding) {
      drawSnowmobile(ctx,boarding.x,boarding.y,scale*boarding.vehicleScale,boarding.angle,boarding.facing,{
        sled:boarding.sled, emptySled:true
      });
      if (!atTree && obstacle?.grabbedAt != null) drawBracedSkier(heroX,slope,obstacleX,boarding);
    }
    drawSettledBody(burialCenter,atTree ? () => drawBracedSkier(heroX,slope,obstacleX,boarding) : null,boarding);

    if (stage === 'rescue' || stage === 'ending') {
      const arriving = stage === 'rescue' && searchPhase === 'Approach';
      const position = arriving ? patroller : patrolStop;
      const mobileX = anchorX() + position*scale;
      const mobileSlope = Math.atan2(surface(mobileX+12)-surface(mobileX-12),24);
      if (!boarding) {
        const sled = obstacle?.aftermath === 'injured';
        drawSnowmobile(ctx,mobileX,Math.min(surface(mobileX),moundTop(mobileX,burialCenter)),scale*snowmobileScale,mobileSlope,-1,{
          sled, emptySled:true
        });
      }
      if (!arriving) {
        const lineSearch = burial === 'critical' && searchMethod === 'line';
        const working = searchPhase === 'Probe' || searchPhase === 'Dig';
        const stride = stage === 'rescue' || working ? clock : 0;
        const crew = lineSearch ? 4 : 2;
        const first = lineSearch ? -34 : -20;
        const spacing = lineSearch ? 24 : 32;
        const task = searchPhase === 'Search' && searchMethod !== 'signal' ? 'Look' : searchPhase;
        for (let i = 0; i < crew; i++) {
          const x = anchorX() + (patroller+first+i*spacing)*scale;
          const activeTask = i === 0 || lineSearch || searchPhase === 'Dig' ? task : '';
          const step = lineSearch && searchPhase === 'Probe' ? stride : stride+i*.35;
          drawPatrol(ctx,x,Math.min(surface(x),moundTop(x,burialCenter)),scale,step,activeTask);
        }
      }
    }
    ctx.restore();
  }

  function updateBaseRide(dt) {
    if (!baseRide) return null;
    const ride = baseRide;
    const duration = reducedMotion ? .95 : ride.cruise + ride.brake;
    ride.elapsed = Math.min(duration, ride.elapsed + dt);
    const complete = ride.elapsed >= duration;
    const localTime = reducedMotion ? ride.cruise + ride.brake : ride.elapsed;
    const cruiseTime = Math.min(localTime,ride.cruise);
    const brakeTime = Math.max(0,localTime-ride.cruise);
    const entryTime = Math.min(cruiseTime,ride.entryDuration);
    const entryFraction = entryTime/ride.entryDuration;
    const entryDistance = ride.entryDelta*entryTime*(1-entryFraction/2);
    distance = ride.from + ride.pace*(cruiseTime+brakeTime-brakeTime*brakeTime/(2*ride.brake)) + entryDistance;
    speed = ride.pace*(1-brakeTime/ride.brake) + ride.entryDelta*(1-entryFraction);

    if (complete && stage === 'base-descent') {
      stage = 'at-base';
      distance = ride.finish;
      speed = 0;
      if (reducedMotion) ride.elapsed = ride.cruise + ride.brake;
      return ride.onArrive;
    }
    return null;
  }

  function frame(time) {
    const dt = Math.min(.12,last === undefined ? 0 : (time-last)/1000)*playbackRate;
    last = time;
    presentationTime += dt;
    const playback = slowMotion ? .23 : 1;
    if (!reducedMotion) clock += dt * playback;
    const onSlope = ['idle', 'ski', 'release', 'flow', 'junction'].includes(stage);
    const stoppingSlide = stage === 'settle' && burial === 'pending';
    const slideProgress = stoppingSlide ? settlingProgress() : 0;
    const grippingTree = obstacle?.grabbedAt != null;
    const moving = onSlope && stage !== 'junction' && !grippingTree;
    const follow = reducedMotion ? 1 : 1 - Math.exp(-dt * 4.8);
    view += ((stage === 'idle' ? 0 : 1) - view) * follow;
    settled += (((onSlope || grippingTree) ? 0 : stoppingSlide ? slideProgress : 1) - settled) * follow;
    let arrived = null;
    if (stage === 'base-descent') {
      arrived = updateBaseRide(dt);
    } else if (stage === 'junction') {
      const duration = junctionStopMs/1000;
      const next = Math.min(duration, stopAge+dt);
      distance += approachSpeed*(next-stopAge)*(1-(next+stopAge)/(2*duration));
      stopAge = next;
      speed = approachSpeed*(1-stopAge/duration);
    } else if (stoppingSlide && !reducedMotion) {
      speed = settling.speed*(1-slideProgress);
      distance = settling.distance+settling.speed*slideStopSeconds*slideProgress*(1-slideProgress/2);
    } else if (motion?.kind === 'reach-rock' && motion.turn) {
      const progress = reducedMotion ? 1 : actionProgress();
      const next = motion.from+(motion.target-motion.from)*progress*(.4+.6*progress);
      speed = dt ? Math.max(0,(next-distance)/dt) : 0;
      distance = next;
    } else if (motion?.kind === 'grab' && grippingTree && !reducedMotion) {
      const reach = smoothStep((presentationTime-obstacle.grabbedAt)/treeReachSeconds);
      const next = obstacle.grabFrom+(obstacle.grabTo-obstacle.grabFrom)*reach;
      speed = dt ? Math.max(0,(next-distance)/dt) : 0;
      distance = next;
    } else {
      const obstacleGap = obstacle?.nearby ? Math.max(0,obstacle.position-distance-obstacleClearance*scale) : Infinity;
      const pace = downhillPace()*playback;
      const departure = leavingJunctionAt === null ? 1 : smoothStep((presentationTime-leavingJunctionAt)/.85);
      // Leave room to keep sliding throughout the slow-motion decision.
      const brakeSpeed = Math.max(0,obstacleGap-50*scale)*3.5+obstacleGap*.19;
      const turnRelease = turnOrigin ? smoothStep((presentationTime-turnStart)/.85) : 1;
      const impactRecovery = stage === 'flow' && obstacle?.impactAt != null
        ? .35+.65*smoothStep((clock-obstacle.impactAt)/.75) : 1;
      const cruisingSpeed = pace*departure*turnRelease*impactRecovery+(turnOrigin?.speed ?? 0)*(1-turnRelease);
      speed = reducedMotion ? 0 : moving ? Math.min(cruisingSpeed,brakeSpeed) : speed * Math.exp(-dt * 6);
      if (speed < .5) speed = 0;
      distance += Math.min(obstacleGap,speed*dt);
    }
    if (leavingJunctionAt !== null && presentationTime-leavingJunctionAt >= .85) leavingJunctionAt = null;
    if (takingOpenTrail) {
      const turn = smoothStep((presentationTime-turnStart)/1.2);
      trailDepth = turn*56*scale;
    }
    if (stoppingSlide) snowFlow = settling.flow*(1-smoothStep(slideProgress));
    else snowFlow += ((stage === 'release' ? .79 : stage === 'flow' ? 1 : 0) - snowFlow) * follow;
    const unit = Math.min(width,height);
    const approaching = -unit * (.22 + .44 * Math.exp(-Math.max(0,clock-releaseTime)*1.35));
    const front = motion?.kind === 'brace' ? unit*.16
      : stage === 'flow' ? unit*.18 : stage === 'release' ? approaching : frontOffset;
    frontOffset += (front-frontOffset) * follow;
    if (stage === 'flow' && caughtAt === null && frontOffset >= -16*scale) {
      caughtAt = clock;
      lockedTuck = false;
      if (!reducedMotion) shake = Math.max(28,Math.min(66,unit*.095));
    }
    const carve = lockedTuck || motion?.kind === 'tuck' || motion?.kind === 'drop' ? 0
      : .05 * Math.sin(distance / Math.max(27,width*.12));
    const spin = stage === 'flow' && caughtAt !== null ? -.45 + Math.sin(clock*6.5)*.68 : moving ? carve : 0;
    tumble += (spin-tumble) * follow;
    shake *= Math.exp(-dt * 3.1);
    const clearing = motion?.kind === 'dig-out' ? smoothStep(actionProgress()) : 0;
    const transferring = motion?.kind === 'board-patrol' || motion?.kind === 'load-sled';
    const snowLeft = transferring ? 0 : stoppingSlide ? smoothStep((slideProgress-.23)/.77) : 1-clearing;
    covered += ((burial === 'none' || burial === 'recovered' ? 0 : snowLeft) - covered) * follow;
    const moundTarget = buriedAtTree() ? 46*(reducedMotion ? 1 : smoothStep((presentationTime-obstacle.braceAt)/2.2)) : {
      pending: gear.inflated ? 31 : 46, partial: 25, shallow: 34, glove: 34,
      critical: Math.min(91,33+burialDepth*.34)
    }[burial] ?? 0;
    moundHeight += (moundTarget*snowLeft-moundHeight)*follow;

    const phaseProgress = reducedMotion ? 1 : Math.min(1,(presentationTime-phaseStart)/phaseLength);
    const probeStart = searchMethod === 'line' ? Math.min(90,patrolStop*.72) : 16;
    if (stage === 'rescue' && searchPhase === 'Approach') {
      patroller = patrolOrigin + (patrolStop-patrolOrigin)*phaseProgress*(2-phaseProgress);
    } else if (stage === 'rescue' && searchPhase === 'Search') {
      const path = wideSearch ? [1,.48,.94,.32,.6,.17,0] : [1,.58,.76,.24,.42,0];
      const step = phaseProgress * (path.length-1);
      const index = Math.min(path.length-2, Math.floor(step));
      const position = path[index] + (path[index+1]-path[index])*smoothStep(step-index);
      patroller = probeStart + (patrolStop-probeStart)*position;
    } else if (stage === 'rescue' && searchPhase === 'Probe' && searchMethod === 'line') {
      const step = phaseProgress*6;
      const advance = (Math.floor(step)+smoothStep((step%1)/.55))/6;
      patroller = probeStart + (16-probeStart)*advance;
    } else if (stage === 'rescue' || stage === 'ending') {
      const offset = searchPhase === 'Probe' && !reducedMotion ? Math.sin(phaseProgress*Math.PI*4)*7*(1-phaseProgress) : 0;
      patroller += (16+offset-patroller) * (reducedMotion ? 1 : follow*.6);
    }
    draw();
    window.requestAnimationFrame(frame);
    arrived?.();
  }
  window.requestAnimationFrame(frame);

  return {
    setStage(value, details = {}) {
      baseRide = null;
      const nextBurial = details.burial ?? 'none';
      if (nextBurial === 'pending' && burial !== 'pending') {
        settling = {
          at: presentationTime, speed, distance, flow: snowFlow, lift: carryLift(),
          pose: stage === 'flow' ? caughtPose() : {angle: .35, flail: 0, reach: 0, shield: 0}
        };
        burialRevealAt = null;
      } else if (burial === 'pending' && nextBurial !== 'pending') {
        burialRevealAt = presentationTime;
      } else if (nextBurial === 'none') {
        burialRevealAt = null;
      }
      const wasTucked = lockedTuck || motion?.kind === 'tuck' || motion?.kind === 'drop';
      if (details.rockImpact && motion?.kind === 'reach-rock' && motion.turn) distance = motion.target;
      motion = null;
      lockedTuck = Boolean(details.tucking || (value === 'flow' && stage !== 'flow' && wasTucked));
      if (value === 'release' && stage !== 'release' && stage !== 'flow') {
        releaseTime = clock;
        const uphill = Math.min(width*.39,height*.47);
        releaseCrown = distance+anchorX()-uphill;
        frontOffset = -uphill;
        if (!reducedMotion) shake = Math.min(28, Math.max(18, width*.034));
      }
      if (value === 'flow' && stage !== 'flow') {
        caughtAt = null;
        if (details.rockImpact && obstacle?.kind === 'rock') {
          obstacle.impactAt = clock;
          caughtAt = clock;
          turnLength = 0;
          turnOrigin = null;
          frontOffset = Math.max(frontOffset,-32*scale);
          if (!reducedMotion) shake = Math.max(28,Math.min(66,Math.min(width,height)*.095));
        } else if (obstacle?.nearby && obstacle.grabbedAt === null && !reducedMotion) {
          turnOrigin = {...turnPose(),speed};
          turnStart = presentationTime;
          turnLength = .34;
        }
      }
      if (value === 'junction' && stage !== 'junction') {
        const duration = junctionStopMs/1000;
        stopAge = reducedMotion ? duration : 0;
        approachSpeed = reducedMotion ? 0 : Math.max(speed,skiPace(width)*.92);
        const clearance = Math.max(60*scale,Math.min(136*scale,width-playAnchor-37*scale));
        signPosition = distance + approachSpeed*duration/2 + clearance;
      }
      if (value === 'rescue') {
        if (stage !== 'rescue') {
          patrolOrigin = (width-anchorX()) / scale + 38;
          patrolStop = details.burial === 'critical' ? Math.max(50,Math.min(145,patrolOrigin-112)) : 60;
          patroller = patrolOrigin;
        }
        if (searchPhase !== details.searchPhase || stage !== 'rescue') phaseStart = presentationTime;
        if (details.phaseMs) phaseLength = details.phaseMs / 1000;
        wideSearch = Boolean(details.wideSearch);
        searchMethod = details.searchMethod ?? 'signal';
      }
      if (value === 'idle' || value === 'junction') {
        turnLength = 0;
        turnOrigin = null;
        shedSki = false;
        obstacle = null;
        passedRock = null;
        leavingJunctionAt = null;
        takingOpenTrail = false;
        trailDepth = 0;
      }
      if (obstacle) {
        obstacle.nearby = Boolean(details.obstacleNearby) || (obstacle.braceAt !== null && nextBurial === 'partial');
        obstacle.pulledUp = Boolean(details.treePulledUp);
        if (details.treeAftermath) obstacle.aftermath = details.treeAftermath;
        if (!obstacle.nearby) obstacle.grabbedAt = null;
      }
      if (details.depth) burialDepth = details.depth;
      stage = value;
      burial = nextBurial;
      airPocket = Boolean(details.airPocket);
      searchPhase = details.searchPhase ?? '';
    },
    setGear(backpack, beacon) { gear = { backpack, beacon, inflated: false }; },
    setAirbag(value) { gear.inflated = value; },
    setDecisionSlowMotion(value) { slowMotion = value; },
    setPlaybackRate(value) { playbackRate = value; },
    performAction(kind, milliseconds) {
      const duration = milliseconds / 1000;
      const reachingForRock = kind === 'reach-rock' && obstacle?.kind === 'rock';
      const turn = reachingForRock ? turnPose() : null;
      motion = {
        kind, duration,
        start: reducedMotion ? presentationTime - duration * .65 : presentationTime
      };
      if (kind === 'drop') motion.lipAt = distance + downhillPace()*duration*.33;
      if (reachingForRock) {
        motion.turn = turn;
        motion.from = distance;
        motion.target = Math.max(distance,obstacle.position-26*scale);
      }
      if (kind === 'cross' && stage === 'junction') {
        stage = 'ski';
        leavingJunctionAt = presentationTime;
      }
      if (kind === 'grab' && obstacle?.kind === 'tree' && obstacle.grabbedAt === null) {
        const turn = turnPose();
        obstacle.grabPose = {...turn,tumble:tumble*(1-turn.depth),motion:speed > 25 ? clock*10 : 0};
        obstacle.grabFrom = distance;
        obstacle.grabTo = Math.max(distance,obstacle.position-obstacleClearance*scale);
        obstacle.grabbedAt = presentationTime;
      }
      if (kind === 'brace' && obstacle?.grabbedAt != null) {
        obstacle.braceAt = presentationTime;
        burial = 'partial';
        burialRevealAt = presentationTime;
      }
      if (kind === 'call' && obstacle?.grabbedAt != null) obstacle.called = true;
      if (kind === 'shed') shedSki = true;
      if (kind === 'board-patrol' || kind === 'load-sled') searchPhase = '';
    },
    turnTowardEdge(milliseconds, obstacleKind) {
      const comingFromObstacle = obstacle?.nearby && obstacle.grabbedAt === null;
      turnOrigin = comingFromObstacle && !reducedMotion ? {...turnPose(),speed} : null;
      turnStart = presentationTime;
      turnLength = reducedMotion ? 0 : milliseconds / 1000;
      if (stage === 'junction') {
        stage = 'ski';
        takingOpenTrail = true;
        leavingJunctionAt = presentationTime;
        if (reducedMotion) trailDepth = 56*scale;
      }
      if (obstacleKind) {
        if (obstacleKind === 'tree' && obstacle?.kind === 'rock') {
          passedRock = obstacle.position;
          if (reducedMotion) distance = passedRock+100*scale;
        }
        const approach = reducedMotion ? 0 : downhillPace()*2.35;
        obstacle = {
          kind: obstacleKind, position: distance+approach+obstacleClearance*scale, nearby: true,
          grabbedAt: null, braceAt: null, pulledUp: false, called: false, aftermath: null
        };
      } else if (obstacle) {
        obstacle.nearby = false;
        obstacle.grabbedAt = null;
      }
    },
    skiToBase(mode, onArrive) {
      const pace = skiPace(width) * (mode === 'ride' || mode === 'sled' ? .72 : openTrailSpeedFactor);
      const cruise = 2.65;
      const brake = 1;
      const boarding = patrolPickup();
      const entryDuration = .85;
      const entryDelta = mode === 'ski' ? speed-pace : 0;
      const entryDistance = entryDelta*entryDuration/2;
      baseRide = {
        mode, onArrive, pace, cruise, brake, entryDuration, entryDelta, elapsed: 0, from: distance,
        pickupOffset: boarding ? boarding.x-anchorX() : 0,
        startPitch: chutePitch,
        runoutStart: distance + entryDistance + pace * 1.52, runoutLength: pace * .94,
        finish: distance + entryDistance + pace * (cruise + brake / 2)
      };
      stage = 'base-descent';
      motion = null;
      lockedTuck = false;
      burial = 'none';
      if (obstacle) {
        obstacle.nearby = false;
        obstacle.grabbedAt = null;
        obstacle.braceAt = null;
      }
      searchPhase = '';
      turnLength = 0;
      turnOrigin = null;
      takingOpenTrail = false;
      slowMotion = false;
    }
  };
}
