import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL('../../../' + path, import.meta.url), 'utf8');
const story = read('storyline/STORYLINE.md').split('### Scene 06')[1].split(/\n##+ /)[0];
const scene = read('scenes/scene-06/SCENE.md');
const [shots, sound] = scene.split('## Shots')[1].split('## Sound and text');
const [start, end] = story.match(/(\d+)–(\d+) seconds/).slice(1).map(Number);
const beats = [...shots.matchAll(/^\*\*([\d.]+)–([\d.]+) seconds · (.+?)\*\*$/gm)];
const captions = [...sound.matchAll(/^- \*\*([\d.]+)–([\d.]+) seconds\*\* — “([^”]+)”$/gm)];

test('Scene 06 covers its signed interval exactly once, with a positive duration for every shot', () => {
  let cursor = start;
  for (const [, from, to, label] of beats) {
    assert.equal(Number(from), cursor, label);
    assert.ok(Number(to) > cursor, label);
    cursor = Number(to);
  }
  assert.equal(cursor, end);
});

test('Scene 06 captions preserve the signed voice line and never overlap or spill past the cut', () => {
  assert.equal(captions.map(cue => cue[3]).join(' '), story.match(/\*\*Voice\*\* “([^”]+)”/)[1]);
  let cursor = start;
  for (const [, from, to, words] of captions) {
    assert.ok(Number(from) >= cursor && Number(to) > Number(from), words);
    cursor = Number(to);
  }
  assert.ok(cursor <= end);
});

test('The grade precedes the page turn and the claim control follows conditional approval', () => {
  const grade = shots.slice(beats[0].index, beats[1].index);
  const approval = shots.slice(beats[1].index, beats[2].index);
  const handoff = shots.slice(beats[2].index, beats[3].index);
  assert.match(grade, /“Accepted”.*“Graded”/s);
  assert.doesNotMatch(grade + approval, /“Claim”/);
  assert.match(approval, /turn the page.*On “approved”.*“Approved”/s);
  assert.match(handoff, /“Claim” beside “UBAI”.*unpressed button/s);
  const condition = captions.find(cue => cue[3].startsWith('If your reward'));
  assert.equal(Number(condition[2]), Number(beats[2][1]));
  assert.match(sound, /claim button silent/);
});

test('The turn finishes before the full four seconds of level, readable closing copy', () => {
  const frame = shots.slice(beats.at(-1).index);
  const turn = Number(shots.match(/finish the turn at (\d+\.\d+)/)[1]);
  assert.equal(turn, Number(beats.at(-1)[1]));
  assert.equal(end - turn, 4);
  const labels = text => [...text.matchAll(/“([^”]+)”/g)].map(match => match[1]);
  const expected = labels(story.split('**Voice**')[0]).slice(-3);
  assert.deepEqual(labels(frame), expected);
  assert.match(frame, /single line below both.*visible and still/s);
});

test('Four notes light four rings in time, leaving the full last second free of captions', () => {
  const plucks = sound.match(/C4 at ([\d.]+), E4 at ([\d.]+) and G4 at ([\d.]+) as/);
  const bell = Number(sound.match(/At ([\d.]+) the star answers with the high C5 bell/)[1]);
  assert.deepEqual([...plucks.slice(1).map(Number), bell], [end - 4, end - 3, end - 2, end - 1]);
  assert.equal(Number(captions.at(-1)[2]), bell);
  assert.match(shots, /circle, triangle, square and yellow star.*left to right with the notes.*all four lit/s);
});
