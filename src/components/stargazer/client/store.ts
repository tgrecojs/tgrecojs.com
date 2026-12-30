// Small pieces the Stargazer page scripts share.
import type { Place } from '../astro';
import { NORTH, guessPlace, type Guess } from '../place';

/** A yes/no setting remembered on this device. Storage can be blocked: then it lasts for the page. */
export const setting = (key: string, fallback: boolean) => {
  let value = fallback;
  try {
    const saved = localStorage.getItem(key);
    if (saved !== null) value = saved === 'on';
  } catch {}
  return {
    get: () => value,
    set(next: boolean) {
      value = next;
      try {
        if (next === fallback) localStorage.removeItem(key);
        else localStorage.setItem(key, next ? 'on' : 'off');
      } catch {}
    },
  };
};

/**
 * A value kept in storage, and in memory for when storage is blocked or full (a private
 * window, cookies switched off). Once storage has failed, the page works from memory.
 */
const kept = (store: () => Storage, key: string) => {
  let held: string | null = null;
  let broken = false;
  return {
    get() {
      if (!broken) {
        try {
          return store().getItem(key);
        } catch {
          broken = true;
        }
      }
      return held;
    },
    set(value: string | null) {
      held = value;
      try {
        if (value === null) store().removeItem(key);
        else store().setItem(key, value);
      } catch {
        broken = true;
      }
    },
  };
};

const dateKept = kept(() => sessionStorage, 'stargazer-date');

/** A date typed into the terminal (`date 2026-08-12`), for trying another night's sky. */
export const skyDateSet = () => dateKept.get();

/** The moment the sky is drawn for: now, unless the terminal set another night. */
export const skyNow = () => {
  const saved = skyDateSet();
  if (saved) {
    const night = new Date(`${saved}T22:00:00`);
    if (!Number.isNaN(night.getTime())) return night;
  }
  return new Date();
};

export const setSkyDate = (iso: string | null) => {
  dateKept.set(iso || null);
  send('sky');
};

// ─── Where the sky is seen from ───

/**
 * `zone`: guessed from the device's time zone, with nothing asked. `here`: a latitude and
 * longitude, from the browser when the reader allows it (or typed into the terminal).
 * `north`: 40 degrees north for everyone.
 */
export type PlaceMode = 'zone' | 'here' | 'north';
const placeKept = kept(() => localStorage, 'stargazer-place');
const faceKept = kept(() => sessionStorage, 'stargazer-face');

export const skyPlace = (): { mode: PlaceMode; place: Place; guess: Guess } => {
  const guess = guessPlace();
  let saved: { mode?: PlaceMode; lat?: number; lon?: number } = {};
  try {
    saved = JSON.parse(placeKept.get() ?? '{}') ?? {};
  } catch {}
  if (saved.mode === 'here' && Number.isFinite(saved.lat) && Number.isFinite(saved.lon)) {
    return { mode: 'here', place: { lat: saved.lat!, lon: saved.lon! }, guess };
  }
  // The fixed sky keeps the guessed longitude, so the hour on the clock still means the same sky.
  if (saved.mode === 'north') return { mode: 'north', place: { lat: NORTH, lon: guess.place.lon }, guess };
  return { mode: 'zone', place: guess.place, guess };
};

/** Choosing anything but `here` forgets a location that was kept. */
export const setPlace = (mode: PlaceMode, place?: Place) => {
  placeKept.set(mode === 'zone' ? null : JSON.stringify(mode === 'here' && place ? { mode, ...place } : { mode }));
  // Which way to face depends on the hemisphere, so the choice starts again.
  faceKept.set(null);
  send('sky');
};

/** The compass bearing the page looks along. Unless turned, towards the equator, where the moon and most figures pass. */
export const facing = (place: Place) => {
  const saved = faceKept.get();
  if (saved !== null && Number.isFinite(Number(saved))) return Number(saved);
  return place.lat >= 0 ? 180 : 0;
};
export const setFacing = (bearing: number) => {
  faceKept.set(String(((bearing % 360) + 360) % 360));
  send('sky');
};

export const calm = matchMedia('(prefers-reduced-motion: reduce)');
export const between = (min: number, max: number) => min + Math.random() * (max - min);

/** One part of the desktop asking another to do something: `send('open', 'terminal')`. */
export const send = (name: string, detail?: unknown) =>
  document.dispatchEvent(new CustomEvent(`vs:${name}`, { detail }));
export const on = <T = unknown>(name: string, run: (detail: T) => void) =>
  document.addEventListener(`vs:${name}`, (event) => run((event as CustomEvent<T>).detail));
