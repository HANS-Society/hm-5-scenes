import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL('../../../' + path, import.meta.url), 'utf8');
const story = read('storyline/STORYLINE.md').split('### Scene 03')[1].split(/\n##+ /)[0];
const scene = read('scenes/scene-03/SCENE.md');
const [shots, sound] = scene.split('## Shots')[1].split('## Sound and text');
const [start, end] = story.match(/(\d+)–(\d+) seconds/).slice(1).map(Number);
const beats = [...shots.matchAll(/^\*\*([\d.]+)–([\d.]+) seconds · (.+?)\*\*$/gm)];
const captions = [...sound.matchAll(/^- \*\*([\d.]+)–([\d.]+) seconds\*\* — “([^”]+)”$/gm)];

test('Scene 03 covers its signed interval exactly once, with a positive duration for every shot', () => {
  let cursor = start;
  for (const [, from, to, label] of beats) {
    assert.equal(Number(from), cursor, label);
    assert.ok(Number(to) > cursor, label);
    cursor = Number(to);
  }
  assert.equal(cursor, end);
});

test('Scene 03 captions preserve the signed voice line and never overlap or spill past the cut', () => {
  assert.equal(captions.map(cue => cue[3]).join(' '), story.match(/\*\*Voice\*\* “([^”]+)”/)[1]);
  let cursor = start;
  for (const [, from, to, words] of captions) {
    assert.ok(Number(from) >= cursor && Number(to) > Number(from), words);
    cursor = Number(to);
  }
  assert.ok(cursor <= end);
});

test('Each spoken instruction coincides with its own shot, with a separate beat to send after pasting', () => {
  const actions = ['Link', 'Copy', 'Paste', 'Send'];
  assert.deepEqual(beats.map(beat => beat[3]), actions);
  for (const [, from, to, action] of beats) {
    const line = captions.find(cue => cue[3].toLowerCase().includes(action.toLowerCase()));
    assert.ok(Number(from) <= Number(line[1]) && Number(line[2]) <= Number(to), action);
  }
  assert.match(shots.slice(beats[2].index, beats[3].index), /empty input field.*strip resting beside the send arrow/s);
  assert.match(shots.slice(beats[3].index), /On “send”.*Only now does the folded strip leave/s);
});

test('The copy and send shots show the stamped outside of the fold with only the two signed controls', () => {
  const labels = [...story.split('**Voice**')[0].matchAll(/“([^”]+)”/g)].map(match => match[1]);
  assert.deepEqual([...sound.split('\n- **')[0].matchAll(/“([^”]+)”/g)].map(match => match[1]), labels);
  assert.match(shots, /“Link GitHub”.*checkmark.*“Copy for your agent”.*already folded shut/s);
  assert.match(shots, /outside of the fold.*yellow four-point star.*star stays visible.*fold closed/s);
  assert.doesNotMatch(shots, /\bunfolds?\b|inside of the strip/i);
});

test('Only the send click launches the strip, with the last ring and high note still reserved', () => {
  assert.match(sound, /paper flick.*one distinct click on send.*click start the strip’s flight/s);
  assert.match(sound, /no ring of light or high bell/);
  assert.match(shots.slice(beats.at(-1).index), /up and to the right.*mid-flight/);
});
