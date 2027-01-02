// Kept free of DOM and PostHog imports so tests/ can import it under Node.

import { duration } from "./workout.js";

// Hostname gate; local runs and forks are not counted.
export const PRODUCTION_HOST = "intervals.benbirt.io";

// Never include titles, step names or user input. Keep in sync with posthog/insights.ts.

const shape = (steps) => ({ minutes: Math.round(duration(steps) / 60), steps: steps.length });
const run = (name) => (steps, pocket) => ({ name, mode: pocket ? "pocket" : "screen", ...shape(steps) });

export const workoutStarted = run("workout_started");
export const workoutFinished = run("workout_finished");
export const workoutSaved = (steps) => ({ name: "workout_saved", ...shape(steps) });

// method: "share" | "copy"; change: true when editing an existing workout.
export const promptSent = (method, change) => ({ name: "prompt_sent", method, change });
