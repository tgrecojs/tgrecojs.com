// The game's high scores. The list is shared between readers: it lives behind
// /api/scores (api/scores.ts, a small function next to the one that counts likes), which
// stores a typed name and that name's best score and nothing else. A name is not an account;
// GitHub sign-in could replace the typed name later without changing anything here but
// `sendScore`.
//
// When the shared list cannot be reached (no network, or `astro dev` without the store's
// credentials) the game falls back to a list kept in this browser, and says so.

export interface Row {
  name: string;
  score: number;
}

const URL = '/api/scores';
const KEY = 'stargazer-scores';
const NAME_KEY = 'stargazer-player';
const KEEP = 10;
export const NAME_LENGTH = 16;

/** The same tidying the server does, so what is typed is what the list shows. */
export const cleanName = (name: unknown) => {
  const kept = String(name ?? '')
    .normalize('NFKC')
    .replace(/\p{Default_Ignorable_Code_Point}/gu, '')
    .replace(/[^\p{L}\p{M}\p{N} .'_-]/gu, '')
    .replace(/(\p{M}{3})\p{M}+/gu, '$1')
    .replace(/ +/g, ' ')
    .trim();
  const short = [...kept].slice(0, NAME_LENGTH).join('').trim();
  return /[\p{L}\p{N}]/u.test(short) ? short : '';
};

const rows = (list: unknown): Row[] =>
  (Array.isArray(list) ? list : [])
    .filter((entry): entry is Row => Number.isFinite(entry?.score) && typeof entry?.name === 'string')
    .map((entry) => ({ name: cleanName(entry.name) || 'Stargazer', score: entry.score }))
    .sort((a, b) => b.score - a.score)
    .slice(0, KEEP);

// ─── The shared list ───

/** The top of the shared list, or null when it cannot be reached. */
export const sharedScores = async (): Promise<Row[] | null> => {
  try {
    const response = await fetch(URL, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) return null;
    const body = await response.json();
    return Array.isArray(body?.scores) ? rows(body.scores) : null;
  } catch {
    return null;
  }
};

export type Sent =
  /** Saved: the list as it now stands, and this name's place in it from 0 (-1 below the top ten). */
  | { rows: Row[]; place: number; name: string }
  /** Refused, with the reason to show the player (a name with no letters, too many at once). */
  | { refused: string }
  /** The list could not be reached at all. */
  | null;

export const sendScore = async (name: string, score: number): Promise<Sent> => {
  try {
    const response = await fetch(URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name, score }),
      signal: AbortSignal.timeout(8000),
    });
    const body = await response.json().catch(() => null);
    if (response.ok && Array.isArray(body?.scores)) {
      return { rows: rows(body.scores), place: Number(body.place ?? -1), name: String(body.name ?? name) };
    }
    // The server said why (400 or 429): that is for the player to read. Anything else is an outage.
    if ((response.status === 400 || response.status === 429) && typeof body?.error === 'string') return { refused: body.error };
    return null;
  } catch {
    return null;
  }
};

// ─── The list kept on this device, for when the shared one is out of reach ───

export const deviceScores = (): Row[] => {
  try {
    return rows(JSON.parse(localStorage.getItem(KEY) ?? '[]'));
  } catch {
    return [];
  }
};

/** Adds a score and returns its place in the list, from 0, or -1 when it did not make it. */
export const saveOnDevice = (name: string, score: number): number => {
  const entry: Row = { name: cleanName(name) || 'Stargazer', score };
  const list = [...deviceScores(), entry].sort((a, b) => b.score - a.score).slice(0, KEEP);
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {}
  return list.indexOf(entry);
};

/** Whether a score would be shown in a list of the best ten. */
export const makesTheList = (list: Row[], score: number) =>
  score > 0 && (list.length < KEEP || score > list[list.length - 1].score);

// ─── The player's name, remembered on this device to save typing it again ───

export const lastName = () => {
  try {
    return cleanName(localStorage.getItem(NAME_KEY));
  } catch {
    return '';
  }
};
export const rememberName = (name: string) => {
  try {
    localStorage.setItem(NAME_KEY, cleanName(name));
  } catch {}
};
