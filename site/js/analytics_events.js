// Where usage analytics counts and what it sends, with no DOM or PostHog, so
// that tests/ can check it under Node.

import { duration } from "./workout.js";

// The only address visits are counted at.
export const PRODUCTION_HOST = "intervals.benbirt.io";

// Events sent besides "$pageview". Keep titles, step names and anything typed
// out of them. steps is a workout's timeline.

const shape = (steps) => ({ minutes: Math.round(duration(steps) / 60), steps: steps.length });
const run = (name) => (steps, pocket) => ({ name, mode: pocket ? "pocket" : "screen", ...shape(steps) });

export const workoutStarted = run("workout_started");
export const workoutFinished = run("workout_finished");
export const workoutSaved = (steps) => ({ name: "workout_saved", ...shape(steps) });

// method is "share" or "copy". change is whether it asks to change a workout.
export const promptSent = (method, change) => ({ name: "prompt_sent", method, change });
