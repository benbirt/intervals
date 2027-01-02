// Local storage: saved workouts as [{ id, text }] (workout.js text form) and pocket mode flag.

const KEY = "intervals/v1";
const EMPTY = { saved: [], pocket: false };

function read() {
  try {
    return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY)) };
  } catch {
    return EMPTY;
  }
}
const write = (change) => localStorage.setItem(KEY, JSON.stringify({ ...read(), ...change }));

export const saved = () => read().saved;
export const isPocket = () => read().pocket;
export const setPocket = (pocket) => write({ pocket });

export function save(id, text) {
  const list = saved();
  const existing = list.find((w) => w.id === id);
  if (existing) existing.text = text;
  else list.unshift({ id: (id = crypto.randomUUID()), text });
  write({ saved: list });
  navigator.storage?.persist?.(); // reduce eviction risk under storage pressure
  return id;
}

export function remove(id) {
  const before = saved();
  write({ saved: before.filter((w) => w.id !== id) });
  return () => write({ saved: before });
}
