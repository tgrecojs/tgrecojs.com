// The game's shared score list (api/scores.ts), run against a stand-in for the Redis store.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { answer, cleanName } from '../api/scores.ts';

/** A sorted set and a few counters in memory, with the commands the function uses. */
const fakeStore = () => {
  const sets = new Map();
  const counters = new Map();
  const ranked = (key) => [...(sets.get(key) ?? new Map())].sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1));
  return {
    async zadd(key, { gt }, { score, member }) {
      const set = sets.get(key) ?? sets.set(key, new Map()).get(key);
      if (!gt || !set.has(member) || score > set.get(member)) set.set(member, score);
    },
    async zrange(key, start, stop, { rev }) {
      const all = ranked(key);
      if (rev) all.reverse();
      // The real store hands everything back as text.
      return all.slice(start, stop + 1).flatMap(([member, score]) => [member, String(score)]);
    },
    async zremrangebyrank(key, start, stop) {
      const all = ranked(key);
      const end = stop < 0 ? all.length + stop : stop;
      // A range that ends before it starts is empty, as in Redis: nothing is removed.
      if (end < start) return;
      for (const [member] of all.slice(start, end + 1)) sets.get(key).delete(member);
    },
    async zrevrank(key, member) {
      const at = ranked(key)
        .reverse()
        .findIndex(([name]) => name === member);
      return at < 0 ? null : at;
    },
    async incr(key) {
      counters.set(key, (counters.get(key) ?? 0) + 1);
      return counters.get(key);
    },
    async expire() {},
  };
};

const post = (body, headers = {}) =>
  new Request('http://localhost/api/scores', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
const get = () => new Request('http://localhost/api/scores');

test('a score is added under a typed name and the list comes back best first', async () => {
  const store = fakeStore();
  await answer(post({ name: 'Ada', score: 500 }), store);
  const response = await answer(post({ name: 'Grace', score: 1250 }), store);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    name: 'Grace',
    place: 0,
    scores: [
      { name: 'Grace', score: 1250 },
      { name: 'Ada', score: 500 },
    ],
  });
  assert.deepEqual((await (await answer(get(), store)).json()).scores.length, 2);
});

test('a name keeps its best score', async () => {
  const store = fakeStore();
  await answer(post({ name: 'Ada', score: 900 }), store);
  const worse = await (await answer(post({ name: 'Ada', score: 100 }), store)).json();
  assert.deepEqual(worse.scores, [{ name: 'Ada', score: 900 }]);
  const better = await (await answer(post({ name: 'Ada', score: 1500 }), store)).json();
  assert.deepEqual(better.scores, [{ name: 'Ada', score: 1500 }]);
});

test('only the best ten are shown, and a score below them is told so', async () => {
  const store = fakeStore();
  for (let i = 1; i <= 12; i++) await answer(post({ name: `Player ${i}`, score: i * 100 }), store, i * 60_000);
  const low = await (await answer(post({ name: 'Late', score: 50 }), store, 99 * 60_000)).json();
  assert.equal(low.place, -1);
  assert.equal(low.scores.length, 10);
  assert.equal(low.scores[0].name, 'Player 12');
  assert.equal(low.scores.at(-1).name, 'Player 3');
});

test('a name is plain text of a few letters and digits', () => {
  assert.equal(cleanName('  Ada   Lovelace  '), 'Ada Lovelace');
  assert.equal(cleanName('<b>Ada</b>'), 'bAdab');
  assert.equal(cleanName('<script>alert(1)</script>'), 'scriptalert1scri');
  assert.equal(cleanName('José Ñandú 東京'), 'José Ñandú 東京');
  assert.equal(cleanName('A very long name indeed, far too long'), 'A very long name');
  assert.equal(cleanName('007'), '007');
  assert.equal(cleanName('...'), '');
  assert.equal(cleanName(42), '');
  // Scripts that write vowels as marks keep them.
  assert.equal(cleanName('हिन्दी'), 'हिन्दी');
  assert.equal(cleanName('สวัสดี'), 'สวัสดี');
  // A name made only of characters that draw nothing is no name.
  assert.equal(cleanName('\u3164\u115F\u1160'), '');
  assert.equal(cleanName('A\u200Bda'), 'Ada');
  // Marks piled on one letter are cut back to three.
  assert.equal(cleanName('x\u0301\u0302\u0303\u0304\u0305\u0306'), 'x\u0301\u0302\u0303');
});

test('the store keeps the best thousand names, however many are sent', async () => {
  const store = fakeStore();
  // Thirty a minute, so the per-minute limit never refuses one.
  for (let i = 1; i <= 1004; i++) {
    const response = await answer(post({ name: `N${i}`, score: i * 5 }), store, Math.floor(i / 30) * 60_000);
    assert.equal(response.status, 200);
  }
  const kept = await store.zrange('scores-test', 0, 5000, { rev: true, withScores: true });
  assert.equal(kept.length / 2, 1000);
  // The four lowest went; the best is still first.
  assert.equal(kept[0], 'N1004');
  assert.equal(kept.at(-2), 'N5');
  // Fewer than a thousand: nothing is trimmed.
  const few = fakeStore();
  for (let i = 1; i <= 26; i++) await answer(post({ name: `F${i}`, score: i * 5 }), few, i * 60_000);
  assert.equal((await few.zrange('scores-test', 0, 5000, { rev: true, withScores: true })).length / 2, 26);
});

test('what the game could not have sent is refused', async () => {
  const store = fakeStore();
  const status = async (request) => (await answer(request, store)).status;
  assert.equal(await status(post({ name: '', score: 100 })), 400);
  assert.equal(await status(post({ name: 'Ada', score: 101 })), 400);
  assert.equal(await status(post({ name: 'Ada', score: -100 })), 400);
  assert.equal(await status(post({ name: 'Ada', score: 1e9 })), 400);
  assert.equal(await status(post({ name: 'Ada', score: '100' })), 400);
  assert.equal(await status(post('not json')), 400);
  assert.equal(await status(post({ name: 'Ada', score: 100, padding: 'x'.repeat(500) })), 413);
  assert.equal(await status(post({ name: 'Ada', score: 100 }, { 'sec-fetch-site': 'cross-site' })), 403);
  assert.equal(await status(new Request('http://localhost/api/scores', { method: 'DELETE' })), 405);
  assert.deepEqual((await (await answer(get(), store)).json()).scores, []);
});

test('the whole site can add only so many scores a minute', async () => {
  const store = fakeStore();
  const statuses = [];
  for (let i = 0; i < 42; i++) statuses.push((await answer(post({ name: `P${i}`, score: 100 }), store, 5_000)).status);
  assert.deepEqual(statuses.slice(0, 40), Array(40).fill(200));
  assert.deepEqual(statuses.slice(40), [429, 429]);
  // The next minute it opens again.
  assert.equal((await answer(post({ name: 'Next', score: 100 }), store, 65_000)).status, 200);
});
