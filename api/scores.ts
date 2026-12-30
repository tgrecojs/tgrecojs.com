// The shared high-score list for Meteor Watch, the game on the Stargazer desktop. Vercel
// serves this file as a function at /api/scores, next to api/likes.ts and on the same
// Upstash Redis store. GET reads the top of the list; POST adds a score under a typed name
// and returns the list again.
//
// What is stored: a name the player typed and the best score sent under that name, in one
// Redis sorted set. Nothing else: no address, no cookie, no time. The list keeps the best
// 1,000 names and shows the best 10. It keeps far more than it shows so that a burst of
// invented scores pushes real ones down the list, not out of the store: take the invented
// names out and the real ones are back.
//
// Taking a name off the list is done by hand, in the store's console:
//   ZREM scores "the name as shown"
//
// What this cannot do: tell an honest score from an invented one. The game runs in the
// reader's browser, so anyone who cares to can send any number under any name. The checks
// below keep out accidents and idle tampering (a name is a few letters and digits, a score
// has the shape a real game can produce, the whole site can add only so many a minute), and
// that is all they do. A name is not an account: two people can use the same one.
//
// Only the production deployment keeps the real list. Preview deployments and `astro dev`
// (through the plugin in astro.config.mjs) use a separate key in the same store.
import { Redis } from '@upstash/redis';

const KEY = process.env.VERCEL_ENV === 'production' ? 'scores' : 'scores-test';
/** Names kept in the store, and rows sent to the page. */
const KEEP = 1000;
const SHOWN = 10;
export const NAME_LENGTH = 16;
/** Every score in the game is a sum of 20s, 25s, 50s, 100s and larger round bonuses. */
const STEP = 5;
const MAX_SCORE = 2_000_000;
/** New scores the whole site may add in one minute: a flood stops here, not at the store. */
const PER_MINUTE = 40;

const json = (body: object, status = 200) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

/** The few Redis commands this function uses, so the tests can stand in for the store. */
export interface Store {
  zadd(key: string, options: { gt: true }, entry: { score: number; member: string }): Promise<unknown>;
  zrange(key: string, start: number, stop: number, options: { rev: true; withScores: true }): Promise<unknown[]>;
  zremrangebyrank(key: string, start: number, stop: number): Promise<unknown>;
  zrevrank(key: string, member: string): Promise<unknown>;
  incr(key: string): Promise<number>;
  expire(key: string, seconds: number): Promise<unknown>;
}

/**
 * A typed name as the list will show it: letters and digits of any alphabet (with the marks
 * that scripts such as Devanagari, Thai and Tamil write their vowels with), spaces and a
 * little punctuation, at most 16 characters. Anything else is dropped, so a name can never
 * carry markup. Empty when nothing usable is left.
 */
export const cleanName = (value: unknown) => {
  if (typeof value !== 'string') return '';
  const kept = value
    .normalize('NFKC')
    // Characters that draw nothing (zero-width joiners, the Hangul fillers) count as letters
    // to Unicode, and would make a name that looks empty.
    .replace(/\p{Default_Ignorable_Code_Point}/gu, '')
    .replace(/[^\p{L}\p{M}\p{N} .'_-]/gu, '')
    // Three marks on one letter is as many as any language stacks; more is decoration.
    .replace(/(\p{M}{3})\p{M}+/gu, '$1')
    .replace(/ +/g, ' ')
    .trim();
  const name = [...kept].slice(0, NAME_LENGTH).join('').trim();
  return /[\p{L}\p{N}]/u.test(name) ? name : '';
};

const validScore = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= STEP && value <= MAX_SCORE && value % STEP === 0;

const top = async (store: Store) => {
  const flat = await store.zrange(KEY, 0, SHOWN - 1, { rev: true, withScores: true });
  const scores: { name: string; score: number }[] = [];
  for (let i = 0; i + 1 < flat.length; i += 2) scores.push({ name: String(flat[i]), score: Number(flat[i + 1]) });
  return scores;
};

/** Answers one request against a store. The function below hands it the real one. */
export const answer = async (request: Request, store: Store, now = Date.now()) => {
  const { method, headers } = request;
  if (method === 'GET') return json({ scores: await top(store) });
  if (method !== 'POST') return json({ error: 'Use GET or POST.' }, 405);

  // A browser says where a request came from: another site's page may not add scores here.
  const from = headers.get('sec-fetch-site');
  if (from && from !== 'same-origin') return json({ error: 'Scores are added from the game.' }, 403);

  const text = await request.text();
  if (text.length > 400) return json({ error: 'Too much was sent.' }, 413);
  let sent: { name?: unknown; score?: unknown };
  try {
    sent = JSON.parse(text) ?? {};
  } catch {
    return json({ error: 'Send a name and a score as JSON.' }, 400);
  }
  const name = cleanName(sent.name);
  if (!name) return json({ error: 'A name needs at least one letter or digit.' }, 400);
  if (!validScore(sent.score)) return json({ error: 'That is not a score the game can give.' }, 400);

  const minute = `${KEY}:minute:${Math.floor(now / 60_000)}`;
  const added = await store.incr(minute);
  if (added === 1) await store.expire(minute, 120);
  if (added > PER_MINUTE) return json({ error: 'Too many scores just now. Try again in a minute.' }, 429);

  // GT: a name keeps its best score, so a worse game never lowers it.
  await store.zadd(KEY, { gt: true }, { score: sent.score, member: name });
  await store.zremrangebyrank(KEY, 0, -(KEEP + 1));
  const rank = await store.zrevrank(KEY, name);
  const place = rank === null || rank === undefined || Number(rank) >= SHOWN ? -1 : Number(rank);
  return json({ name, place, scores: await top(store) });
};

export default {
  async fetch(request: Request) {
    try {
      // Names are plain text: without this the client would read a name like "007" back as
      // the number 7.
      return await answer(request, Redis.fromEnv({ automaticDeserialization: false }) as unknown as Store);
    } catch (error) {
      console.error('[scores]', error);
      return json({ error: 'Scores are unavailable.' }, 503);
    }
  },
};
