import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL('../../../' + path, import.meta.url), 'utf8');
const story = read('storyline/STORYLINE.md');
const overview = read('summary/SUMMARY.md');
const entries = overview.split(/^### Scene \d\d$/m).slice(1);
const scenes = ['01', '02', '03', '04', '05', '06'].map(id => {
  const text = read('scenes/scene-' + id + '/SCENE.md');
  const [shots, sound] = text.split('## Shots')[1].split('## Sound and text');
  return { shots, sound };
});
const [opening, card, chat, proposal, trial, finale] = scenes;

test('The corrected rim hold runs from the triangle tap to the square tap', () => {
  assert.match(story, /For one beat the fourth badge hangs on the edge/);
  const plucks = trial.sound.match(/G4 at ([\d.]+), ([\d.]+) and ([\d.]+) seconds/).slice(1).map(Number);
  const hold = trial.shots.match(/one beat, from (\d+\.\d+) to (\d+\.\d+)/).slice(1).map(Number);
  const drop = trial.shots.match(/\*\*([\d.]+)–([\d.]+) seconds · Find the fourth/).slice(1).map(Number);
  assert.match(trial.shots, /sliver of white.*taps the circle.*taps the triangle.*star reach the right rim/s);
  assert.deepEqual(hold, plucks.slice(1));
  assert.equal(hold[1] - hold[0], plucks[1] - plucks[0]);
  assert.equal(drop[0], hold[1]);
  assert.equal(drop[1], Number(trial.shots.match(/fingertip lands at (\d+\.\d+)/)[1]));
  assert.match(overview, /squeeze continues through the first tap/);
});

test('The fourth beat keeps its place when the hollow tick becomes a bell', () => {
  const times = (text, pattern) => [...text.matchAll(pattern)].map(match => Number(match[1]));
  const jo = times(opening.shots, /(?:circle at|triangle at|square at|At) (\d+\.\d+)/g);
  const sam = times(trial.sound.split('Replay the opening plucks')[1], /(\d+\.\d+)/g);
  const closing = times(finale.sound, /(?:[CEG]4 at|At) (\d+\.\d+)/g);
  const offsets = beats => beats.map(time => time - beats[0]);
  assert.equal(jo.length, 4);
  assert.deepEqual(offsets(sam), offsets(jo));
  assert.deepEqual(offsets(closing), offsets(jo));
  assert.match(opening.sound, /fourth beat gets a hollow, unpitched tick/);
  assert.match(trial.sound, /high C5 bell for the first time/);
});

test('The production notes preserve the pitch order across both replays', () => {
  const pitches = text => text.match(/\b[A-G]\d\b/g);
  const score = pitches(overview.split('## What it needs')[1]);
  assert.equal(score.length, 4);
  for (const scene of [opening, trial, finale]) assert.deepEqual(pitches(scene.sound), score);
  for (const scene of [card, chat, proposal]) assert.doesNotMatch(scene.sound, /\bC5\b/);
});

test('The outgoing fold and incoming proposal agree on motion and which side is visible', () => {
  const send = chat.shots.split('· Send**')[1];
  const arrival = proposal.shots.split('· Open the comparison')[0];
  assert.match(send, /up and to the right.*star sharp.*fold closed/s);
  assert.match(arrival, /closed strip moving up and right.*star on its fold.*plain paper inside/s);
  assert.match(entries[2], /folded strip stamped with the star/i);
  assert.match(entries[3], /strip unfolds/);
});

test('The test wraps the star beneath the same badge as the proposed fix', () => {
  // Only inspect timed shots. The framing notes also use “square” for camera alignment.
  const row = text => text.slice(text.indexOf('**')).match(/\b(?:circle|triangle|square)\b/g).slice(0, 3);
  const original = row(opening.shots);
  assert.equal(new Set(original).size, 3);
  for (const scene of [proposal, trial, finale]) assert.deepEqual(row(scene.shots), original);
  for (const i of [3, 4]) {
    const target = scenes[i].shots.match(/first (?:space|position) beneath the (\w+)/)[1];
    assert.equal(target, original[0]);
    assert.ok(entries[i].includes('below the ' + target));
  }
});

test('The cuffs keep Jo and Sam distinct through the cut back and final turn', () => {
  const [, jo, sam] = story.match(/Give Jo a (\w+) cuff and Sam a (\w+) one/);
  assert.notEqual(jo, sam);
  const cuffs = text => [...text.matchAll(/(\w+) cuff/g)].map(match => match[1]);
  for (const scene of [opening, card, chat]) assert.deepEqual(cuffs(scene.shots), [jo]);
  assert.deepEqual(cuffs(trial.shots), [sam]);
  const changes = cuffs(finale.shots).filter((cuff, i, all) => cuff !== all[i - 1]);
  assert.deepEqual(changes, [jo, sam]);
  assert.deepEqual(cuffs(overview.split('## What it needs')[1]), [jo, sam]);
});
