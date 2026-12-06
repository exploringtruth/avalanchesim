import { scenes } from './scenes.js?v=rock-injury';

const slideEntries = {
  'opening-timeout': { lastSeen: true },
  'edge-timeout': { lastSeen: true, flank: true },
  'tree-edge-timeout': { lastSeen: true, flank: true },
  'tree-grip-timeout': { lastSeen: true, flank: true },
  'wedged-timeout': { lastSeen: true, flank: true, hurtKnee: true },
  'downhill-drop': { lastSeen: false },
  'downhill-zero': { lastSeen: false }
};

const settlingRoutes = {
  'rise-reach': { pocket: true, raisedHand: true, nearSurface: true },
  'edge-hold': { pocket: true },
  'edge-zero': { nearSurface: true },
  'gear-space': { pocket: true },
  'slow-space': { pocket: true }
};

const rescueOutcomes = {
  'snow-air': ['snow-air-rescue', 'snow-air-fatal'],
  'snow-full': ['snow-full-rescue', 'snow-full-fatal']
};

// Procter et al. (2016), Table 3. Austrian complete burials with known
// air-pocket status and durations up to 180 minutes.
const survivalGroups = {
  short: { pocket: [122, 128], noPocket: [25, 36] },
  prolonged: { pocket: [29, 43], noPocket: [3, 66] }
};

// Simulated minutes. Surface clues and the last-seen point narrow the search area.
const searchRanges = {
  signal: { clue: [1,5], witnessed: [2,10], wide: [6,22] },
  spot: { clue: [2,8] },
  line: { witnessed: [5,14], wide: [10,25] }
};
const probeRanges = {
  signal: { clue: [1,3], witnessed: [1,3], wide: [1,3] },
  spot: { clue: [4,12] },
  line: { witnessed: [14,38], wide: [27,65] }
};

const branches = new Map();
for (const [id, scene] of Object.entries(scenes)) {
  if (!branches.has(scene.parent)) branches.set(scene.parent, []);
  branches.get(scene.parent).push({ id, ...scene });
}

export function createRun(carryAirbag, wearBeacon = true) {
  return {
    carryAirbag, wearBeacon, inflated: false, flank: false, lastSeen: true, hurtKnee: false,
    pocket: false, nearSurface: false, raisedHand: false
  };
}

export function applyScene(run, id) {
  Object.assign(run, slideEntries[id], settlingRoutes[id]);
  return scenes[id];
}

export function getChoices(run, id) {
  const candidates = branches.get(id) ?? [];
  const choices = [];
  let timeout;
  for (const child of candidates) {
    const countdown = child.choice.match(/^(\d+) seconds? pass without a choice$/);
    if (countdown) {
      timeout = { seconds: Number(countdown[1]), id: child.id };
    } else if (child.id !== 'flow-upright' || run.flank) {
      choices.push({ label: child.choice, id: child.id });
    }
  }
  return { choices, timeout };
}

export function airbagAvailable(run, id) {
  return run.carryAirbag && !run.inflated && (id === 'avalanche-release' || id === 'slide-start');
}

export function automaticNext(run, id) {
  if (id === 'edge-call') return run.hurtKnee ? 'edge-sled' : 'edge-walk';
  if (id === 'snow-shallow-signal') return 'snow-shallow-patrol';
  return null;
}

export function endingScore(id, ending) {
  if (id === 'avoid-closed-trail') return 100;
  if (id === 'snow-air-rescue' || id === 'snow-full-rescue') return 45;
  return { ski: 85, self: 75, patrol: 65, fatal: 0 }[ending];
}

export function burialWheel(run) {
  return {
    title: 'How the snow settles',
    probability: run.inflated ? 0.799 : 0.53,
    first: { label: 'Non-critical burial', id: run.nearSurface && !run.hurtKnee ? 'snow-shallow' : 'snow-pinned' },
    second: { label: 'Critical burial', id: run.pocket ? 'snow-air' : 'snow-full' },
    note: run.inflated ? 'Serious involvements with an inflated airbag.' : 'Serious involvements without an inflated airbag.',
    source: 'Haegeli et al. (2014)',
    url: 'https://sfuarp.ca/publications/the-effectiveness-of-avalanche-airbags/'
  };
}

export function rescuePlan(run, random = Math.random) {
  const between = (min, max) => min + Math.floor(random() * (max - min + 1));
  const clue = run.raisedHand;
  const searchMethod = run.wearBeacon !== false ? 'signal' : clue ? 'spot' : 'line';
  const area = clue ? 'clue' : run.lastSeen ? 'witnessed' : 'wide';
  // Scenario ranges are game inputs, separate from the observed survival rates.
  const depthRange = run.inflated ? (run.flank ? [25,75] : [35,115])
    : (run.flank ? [45,100] : [55,155]);
  const depth = between(...depthRange);
  const arrival = between(3, 8);
  const scan = between(...searchRanges[searchMethod][area]);
  const probe = between(...probeRanges[searchMethod][area]);
  const dig = Math.max(2, Math.round(depth / 28) + between(0, 3));
  const searchStory = clue
    ? 'A glove near the surface gives patrol a place to start.'
    : run.lastSeen
      ? 'The lift attendant relays the last-seen point, narrowing the search.'
      : 'The bend hid the skier. Patrol sweeps a wider area for surface clues.';
  const searching = searchMethod === 'signal';
  const probing = {
    signal: ['Patrol probes the snow', 'Patrol confirms the beacon location with a probe before digging.'],
    spot: ['Patrol probes around the surface clue', 'Patrol probes around the glove to locate the skier.'],
    line: ['Patrol forms a probe line', 'The team probes in a line and advances through the debris until they locate the skier.']
  }[searchMethod];
  const phases = [
    { name: 'Approach', heading: 'Ski patrol approaches', minutes: arrival,
      story: 'Patrol checks the slope and picks a safe approach.' },
    { name: 'Search', heading: searching ? 'Patrol searches for his beacon signal' : 'Patrol looks for surface clues', minutes: scan,
      story: searchStory + (searching ? ' Patrol follows his beacon signal.' : ' He started the run without a beacon.') },
    { name: 'Probe', heading: probing[0], minutes: probe, story: probing[1] },
    { name: 'Dig', heading: 'Patrol digs toward the skier', minutes: dig,
      story: 'Patrol digs through about ' + depth + ' cm of debris to reach the skier.' }
  ];
  return { phases, total: arrival + scan + probe + dig, depth, searchMethod };
}

export function survivalWheel(id, plan) {
  const outcomes = rescueOutcomes[id];
  if (!outcomes) return null;
  const pocket = id === 'snow-air';
  const short = plan.total <= 15;
  const group = survivalGroups[short ? 'short' : 'prolonged'];
  const [survived, size] = group[pocket ? 'pocket' : 'noPocket'];
  const timeLabel = short ? 'up to 15 minutes' : 'over 15 and up to 180 minutes';
  const airLabel = pocket ? 'air pocket present' : 'no air pocket';
  return {
    title: 'Survival after critical burial',
    probability: survived / size,
    first: { label: 'Survives', id: outcomes[0] },
    second: { label: 'Does not survive', id: outcomes[1] },
    note: 'Austrian cases, ' + timeLabel + ' with ' + airLabel + '. ' + survived + ' of ' + size + ' survived.',
    source: 'Procter et al. (2016), Table 3',
    url: 'https://mra.org/wp-content/uploads/2018/01/Procter-predictors-avalanche-survival-2016.pdf#page=3'
  };
}

export function wheelOutcome(model, sample) {
  return sample < model.probability ? model.first : model.second;
}
