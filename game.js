import {
  airbagAvailable, applyScene, automaticNext, burialWheel, createRun,
  getChoices, rescuePlan, survivalWheel, wheelOutcome
} from './simulation.js';
import { createLandscape } from './landscape.js?v=daylight';

const byId = id => document.getElementById(id);
const game = document.querySelector('.game');
const intro = byId('intro');
const about = byId('about');
const aboutButton = byId('about-button');
const exitButton = byId('exit-button');
const startButton = byId('start-button');
const panel = byId('scene');
const heading = byId('scene-title');
const story = byId('scene-story');
const detail = byId('scene-detail');
const phase = byId('phase');
const timer = byId('timer');
const timerText = byId('timer-text');
const timerFill = byId('timer-fill');
const choices = byId('choices');
const chance = byId('chance');
const wheel = byId('wheel');
const wheelTitle = byId('wheel-title');
const odds = byId('odds');
const sourceNote = byId('source-note');
const announcement = byId('announcement');
const locationLabel = byId('location');
const carrying = byId('airbag');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const landscape = createLandscape(byId('mountain'), reduced);
const percentages = new Intl.NumberFormat('en', { style: 'percent', maximumFractionDigits: 1 });

const releaseScenes = new Set([
  'avalanche-release', 'opening-edge', 'opening-downhill', 'edge-rock', 'rock-pull-up'
]);
const shoulders = new Set([
  'edge-finish', 'edge-call', 'edge-walk', 'edge-sled', 'wedged-binding', 'wedged-pull',
  'knee-call-patrol', 'binding-call-patrol', 'pinned-call-patrol'
]);
const critical = new Set(['snow-air', 'snow-full']);
const partiallyCovered = new Set(['rock-wrap', 'snow-pinned', 'snow-shallow', 'snow-shallow-signal']);
const phaseLabels = { trail: 'Trail junction', slide: 'Moving snow', burial: 'Snow piles up' };

let run;
let sceneId;
let pending;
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

function cancelScene() {
  clearTimeout(pending);
  cancelAnimationFrame(frame);
  spin?.cancel();
  spin = null;
  deadline = 0;
  timeoutScene = null;
}

function showDetail(text) {
  detail.textContent = text;
  detail.hidden = !text;
}

function showTimer(text, fraction = 1) {
  timer.hidden = false;
  timerText.textContent = text;
  timerFill.style.transform = 'scaleX(' + Math.max(0, Math.min(1, fraction)) + ')';
}

function setStage(id, scene) {
  if (id === 'opening') landscape.setStage('junction');
  else if (scene.ending === 'ski') landscape.setStage('escape');
  else if (scene.ending === 'slide') landscape.setStage('flow');
  else if (releaseScenes.has(id)) landscape.setStage('release');
  else if (partiallyCovered.has(id)) landscape.setStage('settle', { burial: 'partial' });
  else if (scene.ending === 'fatal') landscape.setStage('ending', { burial: 'critical' });
  else if (scene.ending === 'patrol' && scene.phase === 'burial') landscape.setStage('ending');
  else if (critical.has(id)) landscape.setStage('rescue', { burial: 'critical', searchPhase: 'Approach' });
  else if (shoulders.has(id) || scene.ending === 'snow' || id === 'snow-start') landscape.setStage('settle');
  else landscape.setStage(scene.phase === 'slide' ? 'flow' : 'ski');
}

function enter(id) {
  cancelScene();
  const scene = applyScene(run, id);
  if (!scene) return;
  sceneId = id;
  const isTransfer = scene.ending === 'slide' || scene.ending === 'snow';
  const isEnding = scene.ending && !isTransfer;
  phase.textContent = isEnding ? 'Run complete' : phaseLabels[scene.phase];
  heading.textContent = scene.title;
  story.textContent = scene.story;
  heading.focus({ preventScroll: true });
  showDetail('');
  announcement.textContent = '';
  timer.hidden = true;
  chance.hidden = true;
  choices.replaceChildren();
  setStage(id, scene);
  setLocation(id === 'opening' ? 'Upper chute' : run.lastSeen ? 'Upper slope' : 'Below the bend');

  if (isTransfer) {
    pending = setTimeout(() => enter(scene.ending === 'slide' ? 'slide-start' : 'snow-start'), 1050);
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
      landscape.setStage('rescue', { burial: 'partial', searchPhase: 'Search' });
      showDetail('Patrol checks the slope before approaching the visible glove.');
    }
    pending = setTimeout(() => enter(automatic), 1750);
    return;
  }
  if (isEnding) {
    const replay = document.createElement('button');
    replay.type = 'button';
    replay.className = 'primary';
    replay.textContent = 'Play again';
    replay.addEventListener('click', () => startRun(false));
    choices.append(replay);
    return;
  }

  if (id === 'slide-start') {
    showDetail(run.flank ? 'Firm snow is within reach at the flank.' : 'Firm snow is out of reach in the main flow.');
  }
  const options = getChoices(run, id);
  for (const option of options.choices) addChoice(option.label, () => enter(option.id));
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
    timeoutScene = options.timeout.id;
    const length = options.timeout.seconds * 1000;
    deadline = performance.now() + length;
    const count = time => {
      const remaining = Math.max(0, deadline - time);
      showTimer(Math.ceil(remaining / 1000) + ' s', remaining / length);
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
  const rotation = 'rotate(' + (5 - sample) + 'turn)';
  wheel.style.transform = rotation;
  const duration = !reduced && typeof wheel.animate === 'function' ? 2050 : 0;
  if (duration) {
    spin = wheel.animate([{ transform: 'rotate(0turn)' }, { transform: rotation }], {
      duration, easing: 'cubic-bezier(.12,.68,.21,1)'
    });
    announcement.textContent = 'Spinning…';
  }
  pending = setTimeout(() => {
    announcement.textContent = outcome.label + '.';
    pending = setTimeout(() => enter(outcome.id), 1650);
  }, duration);
}

function runRescue(id) {
  const plan = rescuePlan(run);
  let elapsed = 0;
  let step = 0;

  function nextPhase() {
    const part = plan.phases[step];
    if (!part) {
      phase.textContent = 'Rescue outcome';
      showDetail('Patrol reaches the skier after ' + plan.total + ' simulated minutes under the snow.');
      showTimer(plan.total + ' min buried');
      spinChance(survivalWheel(id, plan));
      return;
    }
    phase.textContent = 'Patrol · ' + part.name;
    showDetail(part.story);
    landscape.setStage('rescue', { burial: 'critical', searchPhase: part.name });
    const start = performance.now();
    const duration = reduced ? 850 : Math.max(1450, part.minutes * 165);
    const animate = time => {
      const progress = Math.min(1, (time - start) / duration);
      const minutes = elapsed + Math.floor(part.minutes * progress);
      showTimer(minutes + ' min buried', minutes / plan.total);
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

function startRun(transition) {
  clearTimeout(departure);
  cancelScene();
  run = createRun(carrying.checked);
  landscape.setAirbag(false);
  game.dataset.view = 'run';
  exitButton.hidden = false;
  aboutButton.hidden = true;
  intro.inert = true;
  landscape.setStage('junction');
  const reveal = () => {
    intro.hidden = true;
    panel.hidden = false;
    requestAnimationFrame(() => {
      if (game.dataset.view === 'run') panel.classList.add('visible');
    });
    enter('opening');
  };
  departure = setTimeout(reveal, transition && !reduced ? 375 : 0);
}

function returnToSlope() {
  clearTimeout(departure);
  cancelScene();
  sceneId = null;
  game.dataset.view = 'home';
  landscape.setAirbag(false);
  landscape.setStage('idle');
  panel.classList.remove('visible');
  panel.hidden = true;
  intro.hidden = false;
  intro.inert = false;
  aboutButton.hidden = false;
  exitButton.hidden = true;
  setLocation('Upper chute');
  startButton.focus();
}

startButton.addEventListener('click', () => startRun(true));
exitButton.addEventListener('click', returnToSlope);
aboutButton.addEventListener('click', () => about.showModal());
document.addEventListener('keydown', event => {
  if (!sceneId || event.repeat || event.altKey || event.ctrlKey || event.metaKey || !/^[1-9]$/.test(event.key)) return;
  const button = choices.querySelectorAll('.choice')[Number(event.key) - 1];
  if (button && !button.disabled) {
    event.preventDefault();
    button.click();
  }
});
