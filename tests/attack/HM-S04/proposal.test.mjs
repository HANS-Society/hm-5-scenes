import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL('../../../' + path, import.meta.url), 'utf8');
const story = read('storyline/STORYLINE.md').split('### Scene 04')[1].split(/\n##+ /)[0];
const scene = read('scenes/scene-04/SCENE.md');
const [shots, sound] = scene.split('## Shots')[1].split('## Sound and text');
const [start, end] = story.match(/(\d+)–(\d+) seconds/).slice(1).map(Number);
const beats = [...shots.matchAll(/^\*\*([\d.]+)–([\d.]+) seconds · (.+?)\*\*$/gm)];
const captions = [...sound.matchAll(/^- \*\*([\d.]+)–([\d.]+) seconds\*\* — “([^”]+)”$/gm)];

test('Scene 04 covers its signed interval exactly once, with a positive duration for every shot', () => {
  let cursor = start;
  for (const [, from, to, label] of beats) {
    assert.equal(Number(from), cursor, label);
    assert.ok(Number(to) > cursor, label);
    cursor = Number(to);
  }
  assert.equal(cursor, end);
});

test('Scene 04 captions preserve the signed voice line and never overlap or spill past the cut', () => {
  assert.equal(captions.map(cue => cue[3]).join(' '), story.match(/\*\*Voice\*\* “([^”]+)”/)[1]);
  let cursor = start;
  for (const [, from, to, words] of captions) {
    assert.ok(Number(from) >= cursor && Number(to) > Number(from), words);
    cursor = Number(to);
  }
  assert.ok(cursor <= end);
});

test('The private fold reaches the proposal before opening into the signed comparison labels', () => {
  const labels = text => [...text.matchAll(/“([^”]+)”/g)].map(match => match[1]);
  const approved = labels(story.split('**Voice**')[0]);
  assert.deepEqual(labels(sound.split('four interface labels')[1]), approved);
  assert.match(shots.slice(0, beats[1].index), /closed strip moving up and right.*“Pull request”.*only plain paper/s);
  assert.match(shots, /“Before” over the left phone and “After” over the right/);
});

test('Equal-width previews show a wrap on the right, with no scaling or premature fourth ring', () => {
  assert.match(scene, /two phones of equal width/i);
  const before = shots.slice(beats[1].index, beats[2].index);
  const after = shots.slice(beats[2].index, beats[3].index);
  assert.match(before, /circle, a triangle and a square.*left screen.*empty glass just past the square/s);
  assert.match(after, /On the right.*whole badge.*beneath the circle.*original size.*ring dark/s);
});

test('The drum roll stops on the spoken result after the comparison, saving the bell for Sam', () => {
  const result = shots.match(/On “pass” at ([\d.]+) seconds, replace the stroke with “Checks passed”/);
  const time = Number(result[1]);
  const [, from, to] = captions.find(cue => cue[3].includes('checks pass'));
  assert.ok(Number(beats[3][1]) <= time && time < end);
  assert.ok(Number(from) <= time && time < Number(to));
  assert.match(sound, /badge movement silent.*Cut the drum roll.*appearance of the result.*high bell unplayed/s);
});
