import {
  airbagAvailable, applyScene, automaticNext, burialWheel, createRun,
  endingScore, getChoices, rescuePlan, survivalWheel, wheelOutcome
} from './simulation.js?v=rock-injury';
import { createLandscape, junctionStopMs } from './landscape.js?v=chute-pace-2';

const byId = id => document.getElementById(id);
const game = document.querySelector('.game');
const intro = byId('intro');
const about = byId('about');
const aboutButton = byId('about-button');
const exitButton = byId('exit-button');
const startButton = byId('start-button');
const panel = byId('scene');
const endingStamp = byId('ending-stamp');
const heading = byId('scene-title');
const story = byId('scene-story');
const detail = byId('scene-detail');
const phase = byId('phase');
const timer = byId('timer');
const timerText = byId('timer-text');
const timerFill = byId('timer-fill');
const timerCaption = byId('timer-caption');
const score = byId('score');
const scoreValue = byId('score-value');
const choices = byId('choices');
const chance = byId('chance');
const wheel = byId('wheel');
const wheelTitle = byId('wheel-title');
const odds = byId('odds');
const sourceNote = byId('source-note');
const announcement = byId('announcement');
const locationLabel = byId('location');
const carrying = byId('airbag');
const beacon = byId('beacon');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const landscape = createLandscape(byId('mountain'), reduced);
const percentages = new Intl.NumberFormat('en', { style: 'percent', maximumFractionDigits: 1 });

const releaseScenes = new Set([
  'avalanche-release', 'opening-edge', 'opening-downhill', 'edge-commit', 'edge-tree', 'tree-pull-up'
]);
const obstacleScenes = new Set(['opening-edge', 'edge-commit', 'edge-tree', 'tree-pull-up']);
const treeAftermaths = new Map([['wedged-binding', 'released'], ['wedged-pull', 'injured']]);
const shoulders = new Set([
  'edge-finish', 'edge-call', 'edge-walk', 'edge-sled',
  'knee-call-patrol', 'binding-call-patrol', 'pinned-call-patrol'
]);
const critical = new Set(['snow-air', 'snow-full']);
const partiallyCovered = new Map([
  ['tree-wrap', 'partial'], ['snow-pinned', 'partial'],
  ['snow-shallow', 'shallow'], ['snow-shallow-signal', 'glove']
]);
const edgeTurns = new Set(['avoid-closed-trail', 'opening-edge', 'downhill-turn', 'flow-upright', 'edge-commit', 'tree-commit', 'edge-finish']);
const actionSequences = {
  'avalanche-release': ['cross', 2800, 'Skiing past the closure rope', 'He skis past the closure rope.'],
  'opening-downhill': ['tuck', 5000, 'Skiing straight downhill', 'He drops into a tuck and points both skis down the fall line.'],
  'downhill-drop': ['drop', 2050, 'Skiing over the drop', 'His skis leave the lip and come back down ahead of the moving snow.', 1700],
  'edge-rock': ['reach-rock', 1150, 'Reaching for the rock', 'He reaches toward the outcrop as the moving snow closes in.'],
  'edge-tree': ['grab', 2400, 'Bracing against the tree', 'He reaches for a low branch and sets his boots against the slope.'],
  'tree-pull-up': ['pull', 3300, 'Stepping around the trunk', 'He moves onto the shoulder while a ski catches below.'],
  'tree-wrap': ['brace', 3000, 'Snow piles up at the tree', 'He keeps his grip as moving snow packs around his legs.'],
  'wedged-binding': ['free-boot', 2900, 'Leaving the trapped ski', 'He frees one boot and braces beside the tree.'],
  'wedged-pull': ['twist-knee', 2900, 'Reaching back twists his knee', 'He twists back toward the ski and slumps against the rock.'],
  'flow-push-up': ['reach', 2900, 'Pushing toward the surface', 'He pushes against the debris toward the surface.'],
  'flow-sit': ['shed', 2900, 'One ski breaks loose', 'The binding releases and the ski tumbles away from his boot.'],
  'rise-reach': ['reach', 2850, 'Reaching toward the surface', 'One hand shields his face while the other reaches toward the surface.'],
  'edge-hold': ['shield', 2800, 'Protecting his face', 'He brings a hand up as debris closes around him.'],
  'gear-space': ['shield', 2800, 'Making breathing space', 'He cups his hand just in front of his mouth.'],
  'slow-space': ['shield', 2800, 'Making breathing space', 'He cups his hand just in front of his mouth.'],
  'snow-shallow-self': ['free', 3000, 'Working out of the snow', 'He frees his arm and pushes through the loose cover.'],
  'snow-shallow-signal': ['signal', 2700, 'Signaling to patrol', 'He lifts his free glove above the snow.']
};
const patrolCare = new Set([
  'edge-call', 'edge-walk', 'edge-sled', 'knee-call-patrol', 'binding-call-patrol', 'pinned-call-patrol'
]);
const patrolApproachMs = 3300;
const edgeTurnMs = 4300;
const digOuts = new Map([
  ['pinned-call-patrol', 'partial'], ['snow-pin-call', 'partial'], ['snow-shallow-patrol', 'glove']
]);
const sledReturns = new Set(['knee-call-patrol', 'edge-sled', 'snow-air-rescue', 'snow-full-rescue']);
const mobileReturns = new Set(['binding-call-patrol', 'edge-walk', ...digOuts.keys()]);
const treeReturns = new Set(['pinned-call-patrol', 'binding-call-patrol', 'knee-call-patrol']);
const phaseLabels = { trail: 'Trail junction', slide: 'Moving snow', burial: 'Burial' };
const baseStamps = [
  { minimum: 100, text: 'Safe arrival', tone: 'safe' },
  { minimum: 75, text: 'You survived', tone: 'survived' },
  { minimum: 65, text: 'Rescued by patrol', tone: 'rescued' },
  { minimum: 0, text: 'You barely survived', tone: 'critical' }
];

let run;
let sceneId;
let pending;
let transition;
let sceneRate = 1;
let sceneEpoch = performance.now();
let elapsedSceneTime = 0;
let frame;
let spin;
let departure;
let deadline = 0;
let timeoutScene;

function setLocation(text) {
  const dot = document.createElement('span');
  dot.setAttribute('aria-hidden', 'true');
  locationLabel.replaceChildren(dot, ' ', text);
}

function sceneTime(now = performance.now()) {
  return elapsedSceneTime+(now-sceneEpoch)*sceneRate;
}

function armTransition() {
  clearTimeout(pending);
  if (!transition) return;
  const next = transition;
  pending = setTimeout(() => {
    if (transition !== next) return;
    transition = null;
    next.action();
  }, Math.max(0,Math.ceil((next.at-sceneTime())/sceneRate)));
}

function scheduleTransition(action, delay) {
  transition = {action,at:sceneTime()+delay};
  armTransition();
}

function setSceneRate(rate) {
  if (rate === sceneRate) return;
  const now = performance.now();
  elapsedSceneTime = sceneTime(now);
  sceneEpoch = now;
  sceneRate = rate;
  if (rate > 1) game.dataset.fastForward = '';
  else delete game.dataset.fastForward;
  landscape.setPlaybackRate(rate);
  if (spin) spin.playbackRate = rate;
  armTransition();
}

function cancelScene() {
  clearTimeout(pending);
  transition = null;
  landscape.setDecisionSlowMotion(false);
  cancelAnimationFrame(frame);
  spin?.cancel();
  spin = null;
  if (game.dataset.danger === 'urgent') game.dataset.danger = 'active';
  deadline = 0;
  timeoutScene = null;
}

function showDetail(text) {
  detail.textContent = text;
  detail.hidden = !text;
}

function showTimer(value, label, fraction = 1) {
  const number = String(value);
  const decision = label === 'sec left';
  if (timerText.textContent !== number) timerText.textContent = number;
  if (timerCaption.textContent !== label) timerCaption.textContent = label;
  timer.hidden = false;
  const urgent = decision && value <= 3;
  timer.classList.toggle('urgent', urgent);
  if (decision && game.dataset.danger) {
    const danger = urgent ? 'urgent' : 'active';
    if (game.dataset.danger !== danger) game.dataset.danger = danger;
  }
  if (decision && fraction !== 1) {
    const scale = Math.max(0, Math.min(1, fraction));
    timerFill.style.transform = 'scaleX(' + scale + ')';
  } else {
    timerFill.style.transform = 'scaleX(' + fraction + ')';
  }
}

function setLandscapeStage(stage, options) {
  landscape.setStage(stage, options);
  if (stage === 'release' || stage === 'flow') game.dataset.danger = 'active';
  else delete game.dataset.danger;
}

function setStage(id, scene) {
  if (id === 'opening') setLandscapeStage('junction');
  else if (id === 'edge-rock') setLandscapeStage('flow', { rockImpact: true });
  else if (id === 'rock-fatal') setLandscapeStage('settle', { burial: 'critical', depth: 92 });
  else if (scene.ending === 'slide') setLandscapeStage('flow');
  else if (releaseScenes.has(id)) setLandscapeStage('release', {
    tucking: id === 'opening-downhill', obstacleNearby: obstacleScenes.has(id), treePulledUp: id === 'tree-pull-up'
  });
  else if (treeAftermaths.has(id)) setLandscapeStage('settle', {
    obstacleNearby: true, treePulledUp: true, treeAftermath: treeAftermaths.get(id)
  });
  else if (partiallyCovered.has(id)) setLandscapeStage('settle', { burial: partiallyCovered.get(id) });
  else if (scene.ending === 'fatal') setLandscapeStage('ending', { burial: 'critical', searchPhase: 'Dig', airPocket: id === 'snow-air-fatal' });
  else if (patrolCare.has(id)) setLandscapeStage('ending');
  else if (critical.has(id)) setLandscapeStage('rescue', { burial: 'critical', searchPhase: 'Approach', airPocket: id === 'snow-air' });
  else if (scene.ending === 'snow' || id === 'snow-start') setLandscapeStage('settle', { burial: 'pending' });
  else if (shoulders.has(id)) setLandscapeStage('settle');
  else setLandscapeStage(scene.phase === 'slide' ? 'flow' : 'ski');
}

function animateTurn(next) {
  const duration = reduced ? 0 : edgeTurnMs;
  const openTrail = next === 'avoid-closed-trail';
  cancelScene();
  phase.textContent = 'In motion';
  heading.textContent = openTrail ? 'Turning onto the open trail'
    : next === 'edge-commit' ? 'Turning past the rock'
    : next === 'tree-commit' ? 'Turning past the tree' : 'Carving toward the edge';
  story.textContent = openTrail ? 'He turns onto the groomed trail and follows it around the closure.'
    : 'He pivots his skis toward the near edge and carves away from the fall line.';
  if (openTrail) setLocation('Open trail');
  showDetail('');
  timer.hidden = true;
  choices.replaceChildren();
  heading.focus({ preventScroll: true });
  landscape.turnTowardEdge(duration, next === 'opening-edge' ? 'rock' : next === 'edge-commit' ? 'tree' : null);
  scheduleTransition(() => enter(next), duration);
}

function animateChoice(next, [motion, milliseconds, title, description, followThroughMs = 0]) {
  cancelScene();
  const duration = reduced ? 520 : milliseconds;
  phase.textContent = 'In motion';
  heading.textContent = title;
  story.textContent = description;
  showDetail('');
  announcement.textContent = '';
  timer.hidden = true;
  choices.replaceChildren();
  heading.focus({ preventScroll: true });
  landscape.performAction(motion, duration);
  scheduleTransition(() => enter(next), duration + (reduced ? 0 : followThroughMs));
}

function callPatrol(next) {
  const burial = partiallyCovered.get(sceneId) ?? 'none';
  const waitingAtTree = treeAftermaths.has(sceneId);
  const duration = reduced ? 750 : patrolApproachMs;
  cancelScene();
  choices.replaceChildren();
  timer.hidden = true;
  phase.textContent = 'Ski patrol';
  showDetail('');
  announcement.textContent = '';
  const approach = () => {
    heading.textContent = 'Ski patrol approaches by snowmobile';
    story.textContent = 'The crew checks the slope and approaches on a snowmobile from safe terrain.';
    heading.focus({ preventScroll: true });
    setLandscapeStage('rescue', {
      burial, searchPhase: 'Approach', phaseMs: duration,
      obstacleNearby: waitingAtTree, treePulledUp: waitingAtTree
    });
    scheduleTransition(() => enter(next), duration);
  };
  if (burial !== 'partial' && !waitingAtTree) {
    approach();
    return;
  }

  const callMs = reduced ? 520 : 2400;
  heading.textContent = 'Calling ski patrol';
  story.textContent = 'He lifts the phone with his free hand and reports where he is.';
  heading.focus({ preventScroll: true });
  landscape.performAction('call', callMs);
  scheduleTransition(approach, callMs);
}

function finishRun(id, ending) {
  setSceneRate(1);
  const points = endingScore(id, ending);
  scoreValue.textContent = points;
  score.hidden = false;
  const { text, tone } = ending === 'fatal'
    ? { text: 'You died', tone: 'fatal' }
    : baseStamps.find(({ minimum }) => points >= minimum);
  phase.textContent = text;
  phase.dataset.verdict = tone;
  endingStamp.textContent = text;
  endingStamp.dataset.verdict = tone;
  endingStamp.hidden = false;
  const replay = document.createElement('button');
  const shortcut = document.createElement('kbd');
  replay.type = 'button';
  replay.className = 'primary';
  replay.setAttribute('aria-keyshortcuts', 'Enter');
  shortcut.className = 'choice-key';
  shortcut.setAttribute('aria-hidden', 'true');
  shortcut.textContent = 'Enter';
  replay.append('Play again', shortcut);
  replay.addEventListener('click', startRun);
  choices.append(replay);
}

function travelToBase(id, scene) {
  delete game.dataset.danger;
  const mode = sledReturns.has(id) ? 'sled' : mobileReturns.has(id) ? 'ride' : scene.ending === 'patrol' ? 'escort' : 'ski';
  const notes = {
    ski: ['Skiing down to base', 'He follows the marked open trail into the base area.'],
    escort: ['Skiing down with patrol', 'Patrol checks he can ski, then escorts him down the open trail.'],
    ride: ['Riding down with patrol', 'Patrol takes him to base on the snowmobile.'],
    sled: ['Patrol tows him to base', 'Patrol tows the sled down the service route to the first-aid station.']
  };
  const summaries = {
    ski: id === 'avoid-closed-trail'
      ? 'You stayed on the open trail and reached the base safely.'
      : 'You reached the base safely on the open trail.',
    escort: 'Patrol checked you over and escorted you back to base.',
    ride: 'You reached base with ski patrol.',
    sled: 'Patrol brought you to the base first-aid station.'
  };

  const start = () => {
    phase.textContent = 'Route to base';
    [heading.textContent, story.textContent] = notes[mode];
    heading.focus({ preventScroll: true });
    setLocation('Open route to base');
    landscape.skiToBase(mode, () => {
      if (sceneId !== id || game.dataset.view !== 'run') return;
      heading.textContent = 'You made it to base';
      story.textContent = summaries[mode];
      heading.focus({ preventScroll: true });
      setLocation('Base area');
      finishRun(id, scene.ending);
    });
  };

  const atTree = treeReturns.has(id);
  const buried = digOuts.get(id);
  if (atTree || buried) {
    const careMs = reduced ? 450 : buried ? 3200 : 1600;
    phase.textContent = 'Ski patrol';
    if (!buried) {
      heading.textContent = 'Patrol checks the skier at the tree';
      story.textContent = 'The crew checks his legs and prepares to move him.';
    }
    setLandscapeStage('ending', {
      burial: buried ?? 'none', searchPhase: buried ? 'Dig' : '',
      obstacleNearby: atTree, treePulledUp: atTree && !buried
    });
    if (buried) landscape.performAction('dig-out', careMs);
    scheduleTransition(() => {
      const pickupMs = reduced ? 650 : 3500;
      heading.textContent = mode === 'sled' ? 'Patrol helps him onto the rescue sled'
        : 'Patrol helps him onto the snowmobile';
      story.textContent = 'The crew supports him as he moves onto the rescue vehicle.';
      heading.focus({ preventScroll: true });
      landscape.performAction(mode === 'sled' ? 'load-sled' : 'board-patrol',pickupMs);
      scheduleTransition(start,pickupMs);
    },careMs);
  } else if (scene.ending === 'patrol') {
    phase.textContent = 'Ski patrol';
    [heading.textContent, story.textContent] = notes[mode];
    setLandscapeStage('ending', { burial: mode === 'sled' ? 'recovered' : 'none' });
    scheduleTransition(start, reduced ? 300 : 850);
  } else {
    start();
  }
}

function enter(id) {
  cancelScene();
  const scene = applyScene(run, id);
  if (!scene) return;
  sceneId = id;
  const isTransfer = scene.ending === 'slide' || scene.ending === 'snow';
  const isEnding = scene.ending && !isTransfer;
  const options = getChoices(run, id);
  const decisionSeconds = options.timeout ? Math.max(8, options.timeout.seconds + 4) : 0;
  const toBase = ['ski', 'patrol', 'self'].includes(scene.ending);
  delete phase.dataset.verdict;
  phase.textContent = isEnding && !toBase ? 'Run complete' : phaseLabels[scene.phase];
  heading.textContent = scene.title;
  story.textContent = decisionSeconds
    ? scene.story.replace(/\d+-second game countdown/, decisionSeconds + '-second game countdown')
        .replace(/\d+ seconds to choose/, decisionSeconds + ' seconds to choose')
    : scene.story;
  heading.focus({ preventScroll: true });
  showDetail('');
  announcement.textContent = '';
  timer.hidden = true;
  score.hidden = true;
  chance.hidden = true;
  choices.replaceChildren();

  if (toBase) {
    travelToBase(id, scene);
    return;
  }

  setStage(id, scene);
  setLocation(id === 'opening' ? 'Upper chute' : run.lastSeen ? 'Upper slope' : 'Below the bend');

  if (isTransfer || scene.next) {
    const next = scene.next ?? (scene.ending === 'slide' ? 'slide-start' : 'snow-start');
    scheduleTransition(() => enter(next), reduced ? 650 : 2250);
    return;
  }
  if (id === 'snow-start') {
    showDetail(run.lastSeen
      ? 'The lift attendant reports where he last saw the skier.'
      : 'The lift attendant radios patrol. The bend blocked his view of the skier’s last position.');
    spinChance(burialWheel(run));
    return;
  }
  if (critical.has(id)) {
    runRescue(id);
    return;
  }
  const automatic = automaticNext(run, id);
  if (automatic) {
    if (id === 'edge-call') {
      showDetail(run.hurtKnee ? 'The skier cannot bear weight on the injured knee.' : 'He can bear weight and patrol has a safe route down.');
    } else {
      const duration = reduced ? 750 : patrolApproachMs;
      setLandscapeStage('rescue', { burial: 'glove', searchPhase: 'Approach', phaseMs: duration });
      showDetail('Patrol checks the slope before approaching the visible glove.');
    }
    const duration = id === 'edge-call' ? 1750 : reduced ? 750 : patrolApproachMs;
    scheduleTransition(() => enter(automatic), duration);
    return;
  }
  if (isEnding) {
    finishRun(id, scene.ending);
    return;
  }

  setSceneRate(1);
  if (id === 'slide-start') {
    if (run.flank) heading.textContent = 'Swept along near firm snow';
    showDetail(run.flank ? 'Firm snow is within reach at the flank.' : 'Firm snow is out of reach in the main flow.');
  }
  for (const option of options.choices) {
    addChoice(option.label, () => {
      if (edgeTurns.has(option.id)) animateTurn(option.id);
      else if (option.label === 'Call ski patrol') callPatrol(option.id);
      else if (actionSequences[option.id]) animateChoice(option.id, actionSequences[option.id]);
      else enter(option.id);
    });
  }
  if (airbagAvailable(run, id)) {
    addChoice('Pull the airbag handle', button => {
      run.inflated = true;
      landscape.setAirbag(true);
      button.disabled = true;
      announcement.textContent = 'The airbag inflates.';
      choices.querySelector('button:enabled')?.focus({ preventScroll: true });
    });
  }
  if (options.timeout) {
    landscape.setDecisionSlowMotion(true);
    phase.textContent += ' · Slow motion';
    timeoutScene = options.timeout.id;
    const length = decisionSeconds * 1000;
    deadline = performance.now() + length;
    const count = time => {
      const remaining = Math.max(0, deadline - time);
      showTimer(Math.ceil(remaining / 1000), 'sec left', remaining / length);
      if (remaining === 0) enter(timeoutScene);
      else frame = requestAnimationFrame(count);
    };
    count(performance.now());
  }
}

function addChoice(label, action) {
  const button = document.createElement('button');
  const key = document.createElement('span');
  button.type = 'button';
  button.className = 'choice';
  key.className = 'choice-key';
  key.setAttribute('aria-hidden', 'true');
  key.textContent = choices.childElementCount + 1;
  button.append(key, label);
  button.addEventListener('click', () => {
    if (timeoutScene && performance.now() >= deadline) {
      enter(timeoutScene);
      return;
    }
    action(button);
  });
  choices.append(button);
}

function spinChance(model) {
  chance.hidden = false;
  wheelTitle.textContent = model.title;
  wheel.style.setProperty('--split', model.probability * 100 + '%');
  odds.replaceChildren(...[model.first, model.second].map((outcome, index) => {
    const line = document.createElement('li');
    const weight = index === 0 ? model.probability : 1 - model.probability;
    line.textContent = outcome.label + ' · ' + percentages.format(weight);
    return line;
  }));
  const source = document.createElement('a');
  source.href = model.url;
  source.target = '_blank';
  source.rel = 'noopener noreferrer';
  source.textContent = model.source;
  sourceNote.replaceChildren(model.note + ' ', source);

  const sample = Math.random();
  const outcome = wheelOutcome(model, sample);
  const rotation = 'rotate(' + (3 - sample) + 'turn)';
  const duration = !reduced && typeof wheel.animate === 'function' ? 4900 : 0;
  wheel.style.transform = 'rotate(0turn)';

  const reveal = () => {
    announcement.textContent = outcome.label + '.';
    scheduleTransition(() => enter(outcome.id), 3200);
  };

  if (!duration) {
    wheel.style.transform = rotation;
    reveal();
    return;
  }

  scheduleTransition(() => {
    wheel.style.transform = rotation;
    spin = wheel.animate([{ transform: 'rotate(0turn)' }, { transform: rotation }], {
      duration, easing: 'cubic-bezier(.26,.56,.27,1)'
    });
    spin.playbackRate = sceneRate;
    announcement.textContent = 'Spinning…';
    scheduleTransition(reveal, duration);
  }, 650);
}

function runRescue(id) {
  const plan = rescuePlan(run);
  const burialHeading = heading.textContent;
  let elapsed = 0;
  let step = 0;

  function nextPhase() {
    const part = plan.phases[step];
    if (!part) {
      phase.textContent = 'Rescue outcome';
      heading.textContent = 'Patrol reaches the skier';
      showDetail('Patrol reaches the skier after ' + plan.total + ' simulated minutes under the snow.');
      showTimer(plan.total, 'min buried');
      spinChance(survivalWheel(id, plan));
      return;
    }
    phase.textContent = burialHeading;
    heading.textContent = part.heading;
    showDetail(part.story);
    const minimum = part.name === 'Approach' ? patrolApproachMs : 1450;
    const duration = reduced ? 850 : Math.max(minimum, part.minutes * 165);
    setLandscapeStage('rescue', {
      burial: 'critical', searchPhase: part.name, depth: plan.depth, phaseMs: duration,
      airPocket: id === 'snow-air', wideSearch: !run.lastSeen && !run.raisedHand,
      searchMethod: plan.searchMethod
    });
    const start = sceneTime();
    const animate = () => {
      const progress = Math.min(1, (sceneTime() - start) / duration);
      const minutes = elapsed + Math.floor(part.minutes * progress);
      showTimer(minutes, 'min buried', minutes / plan.total);
      if (progress < 1) {
        frame = requestAnimationFrame(animate);
        return;
      }
      elapsed += part.minutes;
      step++;
      nextPhase();
    };
    frame = requestAnimationFrame(animate);
  }

  nextPhase();
}

function startRun() {
  clearTimeout(departure);
  cancelScene();
  setSceneRate(1);
  sceneId = null;
  run = createRun(carrying.checked, beacon.checked);
  landscape.setGear(run.carryAirbag, run.wearBeacon);
  game.dataset.view = 'run';
  exitButton.hidden = false;
  aboutButton.hidden = true;
  intro.inert = true;
  endingStamp.hidden = true;
  panel.classList.remove('visible');
  panel.hidden = true;
  setLandscapeStage('junction');
  const reveal = () => {
    intro.hidden = true;
    panel.hidden = false;
    requestAnimationFrame(() => {
      if (game.dataset.view === 'run') panel.classList.add('visible');
    });
    enter('opening');
  };
  departure = setTimeout(reveal, reduced ? 0 : junctionStopMs);
}

function returnToSlope() {
  clearTimeout(departure);
  cancelScene();
  setSceneRate(1);
  sceneId = null;
  game.dataset.view = 'home';
  previewGear();
  setLandscapeStage('idle');
  endingStamp.hidden = true;
  panel.classList.remove('visible');
  panel.hidden = true;
  intro.hidden = false;
  intro.inert = false;
  aboutButton.hidden = false;
  exitButton.hidden = true;
  setLocation('Upper chute');
  startButton.focus();
}

function previewGear() {
  landscape.setGear(carrying.checked, beacon.checked);
}

carrying.addEventListener('change', previewGear);
beacon.addEventListener('change', previewGear);
previewGear();
startButton.addEventListener('click', startRun);
exitButton.addEventListener('click', returnToSlope);
aboutButton.addEventListener('click', () => about.showModal());
document.addEventListener('keydown', event => {
  if (about.open || event.defaultPrevented || event.isComposing || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
  let button;
  if (event.key === 'Escape' && game.dataset.view === 'run') {
    button = exitButton;
  } else if (event.key === 'Enter') {
    const control = event.target?.closest?.('button, a[href], select, textarea, input:not([type="checkbox"]), [contenteditable], summary');
    if (control) return;
    if (game.dataset.view === 'home') button = startButton;
    else if (sceneId && !panel.hidden) {
      button = choices.querySelector('[aria-keyshortcuts="Enter"]');
      if (!button && !choices.querySelector('button')) {
        event.preventDefault();
        setSceneRate(3);
      }
    }
  } else if (sceneId && /^[1-9]$/.test(event.key)) {
    button = choices.querySelectorAll('.choice')[Number(event.key) - 1];
  }
  if (button && !button.disabled) {
    event.preventDefault();
    button.click();
  }
});
