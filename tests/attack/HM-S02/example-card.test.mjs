import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL('../../../' + path, import.meta.url), 'utf8');
const story = read('storyline/STORYLINE.md').split('### Scene 02')[1].split(/\n##+ /)[0];
const scene = read('scenes/scene-02/SCENE.md');
const [shots, sound] = scene.split('## Shots')[1].split('## Sound and text');
const [start, end] = story.match(/(\d+)–(\d+) seconds/).slice(1).map(Number);
const beats = [...shots.matchAll(/^\*\*([\d.]+)–([\d.]+) seconds · (.+?)\*\*$/gm)];
const captions = [...sound.matchAll(/^- \*\*([\d.]+)–([\d.]+) seconds\*\* — “([^”]+)”$/gm)];

test('Scene 02 covers its signed interval exactly once, with a positive duration for every shot', () => {
  let cursor = start;
  for (const [, from, to, label] of beats) {
    assert.equal(Number(from), cursor, label);
    assert.ok(Number(to) > cursor, label);
    cursor = Number(to);
  }
  assert.equal(cursor, end);
});

test('Scene 02 captions preserve the signed voice line and never overlap or spill past the cut', () => {
  assert.equal(captions.map(cue => cue[3]).join(' '), story.match(/\*\*Voice\*\* “([^”]+)”/)[1]);
  let cursor = start;
  for (const [, from, to, words] of captions) {
    assert.ok(Number(from) >= cursor && Number(to) > Number(from), words);
    cursor = Number(to);
  }
  assert.ok(cursor <= end);
});

test('The example label survives the scroll and the card uses exactly the approved interface words', () => {
  const quoted = text => [...text.matchAll(/“([^”]+)”/g)].map(match => match[1]);
  const labels = quoted(story.split('**Voice**')[0]);
  assert.deepEqual(quoted(sound.split('only interface words are')[1]).sort(), labels.sort());
  const [pullback, scroll, choice] = beats.slice(0, 3).map(beat => beat.index);
  assert.match(shots.slice(pullback, scroll), /three lit badge rings.*“Example”.*“The Factory”/s);
  assert.match(shots.slice(scroll, choice), /“Fit all four badges on mobile”.*“Example” visible/s);
});

test('The star peeks from the card while the illustrated phone still lacks its fourth badge', () => {
  const scroll = shots.slice(beats[1].index, beats[2].index);
  assert.match(scroll, /yellow point.*right edge of the card.*four-point star.*only three badges/s);
  assert.match(sound, /peek silent and its ring dark/);
});

test('Jo can tap on “four” after the button is legible and before the open card passes to setup', () => {
  const choice = shots.slice(beats[2].index, beats[3].index);
  assert.match(choice, /“Send my agent”.*largest control.*label stays readable/s);
  const [, from, to] = captions.find(cue => cue[3].includes('four'));
  const [, pressStart, pressEnd] = beats[3];
  assert.ok(Math.max(Number(from), Number(pressStart)) < Math.min(Number(to), Number(pressEnd)));
  assert.match(shots.slice(beats[3].index), /On “four”.*taps the button.*open surface/s);
  assert.match(sound, /soft paper snap as the card opens/);
});
