import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL('../../../' + path, import.meta.url), 'utf8');
const story = read('storyline/STORYLINE.md').split('### Scene 01')[1].split(/\n##+ /)[0];
const scene = read('scenes/scene-01/SCENE.md');
const [shots, sound] = scene.split('## Shots')[1].split('## Sound and text');
const [start, end] = story.match(/(\d+)–(\d+) seconds/).slice(1).map(Number);
const beats = [...shots.matchAll(/^\*\*([\d.]+)–([\d.]+) seconds · (.+?)\*\*$/gm)];
const captions = [...sound.matchAll(/^- \*\*([\d.]+)–([\d.]+) seconds\*\* — “([^”]+)”$/gm)];

test('Scene 01 covers its signed interval exactly once, with a positive duration for every shot', () => {
  let cursor = start;
  for (const [, from, to, label] of beats) {
    assert.equal(Number(from), cursor, label);
    assert.ok(Number(to) > cursor, label);
    cursor = Number(to);
  }
  assert.equal(cursor, end);
});

test('Scene 01 captions preserve the signed voice line and never overlap or spill past the cut', () => {
  assert.equal(captions.map(cue => cue[3]).join(' '), story.match(/\*\*Voice\*\* “([^”]+)”/)[1]);
  let cursor = start;
  for (const [, from, to, words] of captions) {
    assert.ok(Number(from) >= cursor && Number(to) > Number(from), words);
    cursor = Number(to);
  }
  assert.ok(cursor <= end);
});

test('Three rising plucks and the silent caption gap leave the fourth contact to the hollow tick', () => {
  const contacts = [...shots.matchAll(/(?:circle|triangle|square) at (\d+\.\d+)/g)].map(hit => Number(hit[1]));
  const miss = Number(shots.match(/At (\d+\.\d+) the fingertip lands/)[1]);
  assert.equal(contacts.length, 3);
  assert.deepEqual(contacts, [miss - 3, miss - 2, miss - 1]);
  assert.equal(contacts[0], Number(captions[0][1]));
  assert.ok(contacts[2] < Number(captions[0][2]) && Number(captions[0][2]) < miss);
  assert.ok(miss < Number(captions[1][1]));
  assert.match(sound, /C4, E4 and G4.*one second apart.*fourth beat gets a hollow, unpitched tick/s);
});

test('On mute the star disappears with its dark ring and the remaining three stay lit through the hold', () => {
  assert.match(shots, /unlit ring.*yellow four-point star into the fourth.*leaving each ring lit/s);
  assert.match(shots, /right edge crosses the star.*fourth badge and its dark ring are out of sight/s);
  const hold = shots.slice(beats.at(-1).index);
  assert.match(hold, /Nothing lights up.*hovering finger and the three lit rings.*upright/s);
  assert.equal(end - Number(captions.at(-1)[2]), 0.25);
});
