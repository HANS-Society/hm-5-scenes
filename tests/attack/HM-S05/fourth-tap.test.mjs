import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL('../../../' + path, import.meta.url), 'utf8');
const story = read('storyline/STORYLINE.md').split('### Scene 05')[1].split(/\n##+ /)[0];
const scene = read('scenes/scene-05/SCENE.md');
const [shots, sound] = scene.split('## Shots')[1].split('## Sound and text');
const [start, end] = story.match(/(\d+)–(\d+) seconds/).slice(1).map(Number);
const beats = [...shots.matchAll(/^\*\*([\d.]+)–([\d.]+) seconds · (.+?)\*\*$/gm)];
const captions = [...sound.matchAll(/^- \*\*([\d.]+)–([\d.]+) seconds\*\* — “([^”]+)”$/gm)];

test('Scene 05 covers its signed interval exactly once, with a positive duration for every shot', () => {
  let cursor = start;
  for (const [, from, to, label] of beats) {
    assert.equal(Number(from), cursor, label);
    assert.ok(Number(to) > cursor, label);
    cursor = Number(to);
  }
  assert.equal(cursor, end);
});

test('Scene 05 captions preserve the signed voice line and never overlap or spill past the cut', () => {
  assert.equal(captions.map(cue => cue[3]).join(' '), story.match(/\*\*Voice\*\* “([^”]+)”/)[1]);
  let cursor = start;
  for (const [, from, to, words] of captions) {
    assert.ok(Number(from) >= cursor && Number(to) > Number(from), words);
    cursor = Number(to);
  }
  assert.ok(cursor <= end);
});

test('The narrower preview fits three across and the fourth badge wraps at its original size', () => {
  assert.match(shots, /Jo’s portrait width.*just inside that outline.*same size.*three across/s);
  assert.match(shots, /beneath the circle.*ring stays dark until his fingertip lands/s);
  assert.match(shots, /three lit rings across the top and one beneath.*star wholly inside/s);
});

test('Each replayed pluck coincides with a tap and keeps the opening tempo and pitches', () => {
  const opening = read('scenes/scene-01/SCENE.md');
  const original = [...opening.matchAll(/(?:circle|triangle|square) at (\d+\.\d+)/g)].map(hit => Number(hit[1]));
  const taps = shots.match(/circle at (\d+\.\d+).*triangle at (\d+\.\d+).*third beat, at (\d+\.\d+)/s);
  const contacts = taps.slice(1).map(Number);
  const music = sound.match(/plucks (.+?) at (\d+\.\d+), (\d+\.\d+) and (\d+\.\d+) seconds/);
  assert.ok(opening.includes('Play ' + music[1]));
  assert.equal(original.length, 3);
  assert.deepEqual(contacts, music.slice(2).map(Number));
  const offset = contacts[0] - original[0];
  assert.deepEqual(contacts.map(time => time - offset), original);
});

test('The fourth ring and high bell start together, with two full seconds left after speech', () => {
  const landing = Number(shots.match(/fingertip lands at (\d+\.\d+)/)[1]);
  const bell = Number(sound.match(/At ([\d.]+) sound the high C5 bell/)[1]);
  assert.equal(landing, bell);
  assert.equal(bell, Number(beats.at(-1)[1]));
  assert.ok(Number(captions.at(-1)[2]) < bell);
  assert.equal(end - bell, 2);
  assert.match(sound, /free of speech, music or extra clicks/);
});
