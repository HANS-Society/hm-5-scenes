import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL('../../../' + path, import.meta.url), 'utf8');
const overview = read('summary/SUMMARY.md');
const signed = read('storyline/STORYLINE.md');
function section(doc, name) {
  const body = doc.split('## ' + name + '\n')[1];
  assert.ok(body, 'Missing section ' + name);
  return body.split('\n## ')[0];
}
const story = section(signed, 'Scenes').split(/^### Scene /m).slice(1);
const ids = ['01', '02', '03', '04', '05', '06'];
const scenes = Object.fromEntries(ids.map(id => [id, read('scenes/scene-' + id + '/SCENE.md')]));
const entries = section(overview, 'Scene by scene').split(/^### Scene /m).slice(1);
const running = section(overview, 'Running time');
const comparison = section(overview, 'Against the storyline');
const cues = id => [...section(scenes[id], 'Sound and text').matchAll(
  /^- \*\*([\d.]+)–([\d.]+) seconds\*\* — “([^”]+)”$/gm
)];

test('The overview covers every shot exactly once, including the bell and address holds', () => {
  const rows = [...running.matchAll(/^\| Scene (\d+) \| (\d+)–(\d+) seconds \| (\d+) seconds \|$/gm)];
  assert.deepEqual(rows.map(row => row[1]), ids);
  assert.deepEqual(story.map(entry => entry.slice(0, 2)), ids);
  let cursor = 0;
  for (const [, id, start, end, seconds] of rows) {
    const span = story[Number(id) - 1].match(/\*\*(\d+)–(\d+) seconds · (\d+) seconds/);
    assert.deepEqual([start, end, seconds], span.slice(1), 'Signed range for ' + id);
    assert.equal(Number(start), cursor, 'Scene ' + id + ' begins at the previous cut');
    assert.equal(Number(end) - cursor, Number(seconds), 'Duration for ' + id);
    const shots = section(scenes[id], 'Shots').matchAll(/^\*\*([\d.]+)–([\d.]+) seconds/gm);
    for (const [, from, to] of shots) {
      assert.equal(Number(from), cursor, 'Shot boundary in ' + id);
      assert.ok(Number(to) > cursor, 'Positive duration in ' + id);
      cursor = Number(to);
    }
    assert.equal(cursor, Number(end), 'Last shot in ' + id);
  }
  assert.ok(cursor >= 30 && cursor <= 60);
  assert.equal(Number(running.match(/continuously for (\d+) seconds/)[1]), cursor);
  assert.equal(Number(section(overview, 'TL;DR').match(/(\d+)-second animation/)[1]), cursor);
});

test('Each quoted label and the final address come from the attributed scene', () => {
  assert.deepEqual(entries.map(entry => entry.slice(0, 2)), ids);
  for (const entry of entries) {
    const id = entry.slice(0, 2);
    const quotes = [...entry.matchAll(/“([^”]+)”/g)];
    for (const [quote] of quotes) {
      assert.ok(scenes[id].includes(quote), 'Scene ' + id + ' lacks ' + quote);
    }
  }
});

test('The verbatim caption promise survives every split in the narration', () => {
  assert.match(section(overview, 'What it needs'), /verbatim captions/i);
  for (const id of ids) {
    const voice = story[Number(id) - 1].match(/\*\*Voice\*\* “([^”]+)”/)[1];
    assert.equal(cues(id).map(cue => cue[3]).join(' '), voice, 'Narration in ' + id);
  }
});

test('The synopsis does not turn the opening miss into a successful fourth note', () => {
  assert.match(section(signed, 'TL;DR'), /mid-chime/);
  assert.match(story[0], /hollow tick/);
  assert.match(scenes['01'], /fourth beat gets a hollow, unpitched tick/);
  assert.match(entries[0], /fourth tap.*bare glass.*hollow tick/is);
  assert.match(comparison, /mid-chime.*Scene 01.*fourth beat.*hollow tick/is);
  assert.match(entries[3], /“Checks passed”.*ring stays dark/is);
});

test('The private line stays hidden even when the paper opens in the proposal', () => {
  assert.match(entries[2], /folded strip.*private line.*waits.*presses send/is);
  assert.match(scenes['03'], /folded shut.*fold closed/is);
  assert.match(entries[3], /strip unfolds.*“Before”.*“After”/is);
  assert.match(scenes['04'], /plain paper inside the fold.*never visible/is);
  assert.match(comparison, /Scene 04.*blank paper.*line private/is);
});

test('The one-beat balance ends before contact and the bell occupies the last two seconds', () => {
  const shots = section(scenes['05'], 'Shots');
  const reported = entries[4].match(/rim from (\d+) to (\d+) seconds.*taps it at (\d+) seconds/s);
  const balance = shots.match(/one beat, from ([\d.]+) to (\d+\.\d+)/);
  const contact = Number(shots.match(/fingertip lands at (\d+\.\d+)/)[1]);
  const [start, end] = balance.slice(1).map(Number);
  assert.deepEqual(reported.slice(1).map(Number), [start, end, contact]);
  assert.equal(end - start, 1);
  assert.ok(end < contact);
  assert.equal(contact, Number(scenes['05'].match(/At ([\d.]+) sound the high C5/)[1]));
  assert.equal(Number(story[4].match(/–(\d+) seconds/)[1]) - contact, 2);
  assert.match(running, /two seconds for the bell in Scene 05/);
});

test('Passing checks is separate from approval and the viewer gets the whole end frame', () => {
  assert.match(entries[5], /“Accepted”.*“Graded”.*page turn.*“Approved”.*“Claim”.*untouched/is);
  assert.match(comparison, /“Claim” unpressed.*without promising/is);
  assert.match(scenes['06'], /“Approved”.*“Claim”.*unpressed button.*If your reward is approved/is);
  const end = [...section(scenes['06'], 'Shots').matchAll(/^\*\*([\d.]+)–([\d.]+) seconds/gm)].at(-1);
  assert.equal(Number(end[2]) - Number(end[1]), 4);
  assert.match(running, /four seconds to read the address in Scene 06/);
  assert.match(entries[5], /“The Factory”.*“Pick a build”.*“app\.joinhans\.io\/factory”/s);
});
