// What the phone remembers: the saved workouts, as [{ id, text }] in the text
// form of workout.js, and whether workouts run in pocket mode.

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

// Saves over the workout with this id, or as a new one. Returns the id.
export function save(id, text) {
  const list = saved();
  const existing = list.find((w) => w.id === id);
  if (existing) existing.text = text;
  else list.unshift({ id: (id = crypto.randomUUID()), text });
  write({ saved: list });
  navigator.storage?.persist?.(); // asks the browser not to clear it when space is short
  return id;
}

// Returns a function that puts the workout back.
export function remove(id) {
  const before = saved();
  write({ saved: before.filter((w) => w.id !== id) });
  return () => write({ saved: before });
}
