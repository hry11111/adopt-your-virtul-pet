import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, transition, validateState, saveGame, loadSave, SAVE_KEY } from '../engine.js';

function play() {
  let state = newGame();
  return {
    get state() { return state; },
    do(type, extra = {}) {
      const result = transition(state, { type, revision: state.revision, ...extra });
      assert.equal(result.ok, true, result.error);
      assert.equal(validateState(result.state), true, `invalid state after ${type}`);
      state = result.state;
      return state;
    },
    endDay(choice = 'continue') { this.do('story', { choice }); this.do('next'); }
  };
}
const qty = (green, moon) => ({ quantities: { green, moon } });

test('complete best ending via ten actions, with both character branches and exact accounting', () => {
  const g = play();
  g.do('craft', qty(1, 1));
  g.do('plant', { seeds: ['green', 'moon'] });
  g.endDay();
  assert.deepEqual(g.state.herbs, { green: 2, moon: 2 });
  assert.equal(g.state.stats.harvested, 4);
  g.do('craft', qty(2, 0));
  g.do('sell', qty(2, 0));
  g.endDay('gift');
  g.do('plant', { seeds: ['green', null] });
  g.do('train', { kind: 'moon' });
  g.endDay();
  g.do('craft', qty(0, 2));
  g.do('sell', qty(0, 1));
  g.endDay('gift');
  g.do('craft', qty(2, 0));
  g.do('sell', qty(2, 0));
  assert.equal(g.state.stones, 21);
  g.endDay();
  assert.equal(g.state.ending, 'home');
  assert.equal(g.state.stones, 5);
  assert.equal(g.state.repaired, true);
  assert.deepEqual(g.state.affection, { aling: 1, shen: 1 });
  assert.equal(g.state.cultivation, 2);
  assert.deepEqual(g.state.stats, { sold: 5, harvested: 6, crafted: 8, gifts: 2 });
  assert.equal(transition(g.state, { type: 'next', revision: g.state.revision }).ok, false);
});

test('shop ending without cultivation or gifting, and both talk branches', () => {
  const g = play();
  g.do('craft', qty(1, 1)); g.do('plant', { seeds: ['green', 'green'] }); g.endDay();
  g.do('sell', qty(1, 1)); g.do('craft', qty(2, 0)); g.endDay('talk');
  g.do('sell', qty(2, 0)); g.do('rest'); g.endDay();
  g.do('rest'); g.do('rest'); g.endDay('talk');
  g.do('rest'); g.do('rest'); g.endDay();
  assert.equal(g.state.ending, 'shop');
  assert.equal(g.state.stones, 2);
  assert.equal(g.state.cultivation, 0);
  assert.equal(g.state.stats.gifts, 0);
});

test('all-rest route remains playable, no bankruptcy or missing-resource deadlock', () => {
  const g = play();
  for (let day = 1; day <= 5; day++) {
    g.do('rest'); g.do('rest'); g.endDay(day === 2 || day === 4 ? 'talk' : 'continue');
  }
  assert.equal(g.state.ending, 'slowly');
  assert.equal(g.state.stones, 4);
  assert.equal(g.state.repaired, false);
});

test('invalid quantities, occupied fields, and stale confirmations never consume resources', () => {
  const g = play();
  const initial = structuredClone(g.state);
  for (const command of [
    { type: 'craft', ...qty(2, 0) },
    { type: 'craft', ...qty(0, 0) },
    { type: 'craft', ...qty(1.5, 0) },
    { type: 'sell', ...qty(1, 0) },
    { type: 'train', kind: 'moon' },
    { type: 'plant', seeds: [null, null] },
    { type: 'story', choice: 'continue' },
    { type: 'next' }
  ]) {
    const result = transition(g.state, { revision: g.state.revision, ...command });
    assert.equal(result.ok, false);
    assert.deepEqual(result.state, initial);
  }
  const revision = g.state.revision;
  g.do('plant', { seeds: ['green', 'moon'] });
  const planted = structuredClone(g.state);
  assert.equal(transition(g.state, { type: 'plant', seeds: ['green', 'moon'], revision }).ok, false);
  assert.equal(transition(g.state, { type: 'plant', seeds: ['green', null], revision: g.state.revision }).ok, false);
  assert.deepEqual(g.state, planted);
});

test('insufficient stones and fifth-day planting are rejected without spending an action', () => {
  const g = play();
  for (let day = 1; day < 5; day++) {
    g.do('rest'); g.do('rest'); g.endDay(day === 2 || day === 4 ? 'talk' : 'continue');
  }
  assert.equal(transition(g.state, { type: 'plant', seeds: ['green', null], revision: g.state.revision }).ok, false);
  const s = newGame(); s.stones = 0;
  const result = transition(s, { type: 'plant', seeds: ['green', null], revision: s.revision });
  assert.equal(result.ok, false); assert.deepEqual(result.state, s);
});

test('save reload at every phase cannot duplicate harvests, gifts, or repairs', () => {
  const data = new Map();
  const storage = { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
  const g = play();
  const reload = () => {
    assert.equal(saveGame(storage, g.state), true);
    const loaded = loadSave(storage);
    assert.equal(loaded.error, null);
    assert.deepEqual(loaded.state, g.state);
    return loaded.state;
  };
  g.do('plant', { seeds: ['green', 'moon'] }); reload();
  g.do('craft', qty(1, 1)); reload();
  g.do('story', { choice: 'continue' }); reload();
  g.do('next'); const dawn = reload();
  assert.equal(dawn.stats.harvested, 4);
  assert.equal(transition(dawn, { type: 'next', revision: dawn.revision }).ok, false);
  g.do('rest'); g.do('rest');
  g.do('story', { choice: 'gift' }); const gifted = reload();
  assert.equal(gifted.tea.green, 0);
  assert.equal(transition(gifted, { type: 'story', choice: 'gift', revision: gifted.revision }).ok, false);
});

test('malformed, incompatible, and inconsistent saves require explicit recovery; storage failure is reported', () => {
  const storage = raw => ({ getItem: () => raw });
  assert.equal(loadSave(storage(null)).state.day, 1);
  for (const raw of ['{', 'null', '{}', JSON.stringify({ ...newGame(), version: 2 }), JSON.stringify({ ...newGame(), actions: -1 }), JSON.stringify({ ...newGame(), phase: 'night' }), JSON.stringify({ ...newGame(), herbs: null })]) {
    const loaded = loadSave(storage(raw));
    assert.equal(loaded.state, null);
    assert.ok(loaded.error);
  }
  assert.equal(saveGame({ setItem() { throw new Error('quota'); } }, newGame()), false);
});

test('generated valid playthroughs never produce negative stock or an invalid phase', () => {
  let seed = 17;
  const random = n => { seed = (seed * 16807) % 2147483647; return seed % n; };
  for (let run = 0; run < 120; run++) {
    let s = newGame();
    let guard = 0;
    while (s.phase !== 'ending' && guard++ < 100) {
      const commands = s.phase === 'day' ? [
        { type: 'rest' }, { type: 'plant', seeds: ['green', 'moon'] },
        { type: 'craft', ...qty(1, 0) }, { type: 'craft', ...qty(0, 1) },
        { type: 'sell', ...qty(1, 0) }, { type: 'sell', ...qty(0, 1) },
        { type: 'train', kind: 'green' }, { type: 'train', kind: 'moon' }
      ] : s.phase === 'dusk' ? [{ type: 'story', choice: s.day === 2 || s.day === 4 ? 'talk' : 'continue' }] : [{ type: 'next' }];
      const valid = commands.map(c => transition(s, { ...c, revision: s.revision })).filter(r => r.ok);
      assert.ok(valid.length);
      s = valid[random(valid.length)].state;
      assert.ok(validateState(s));
    }
    assert.equal(s.phase, 'ending');
  }
});
