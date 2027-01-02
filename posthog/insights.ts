// "Intervals usage" dashboard definitions. //posthog:insights emits insights.json
// for dashboard.tf; run //posthog:insights.check to validate queries against
// PostHog, since `tofu plan` does not.

import { dashboard, type Insight } from "@benbirt/posthog-dashboard";

/** Must match benbirt/flip7-scorecard's analytics.js and site/js/analytics_events.js. */
type Event =
  | { name: "$pageview" }
  | { name: "workout_started"; mode: string; minutes: number; steps: number }
  | { name: "workout_finished"; mode: string; minutes: number; steps: number }
  | { name: "workout_saved"; minutes: number; steps: number }
  | { name: "prompt_sent"; method: string; change: boolean };

// Project is shared with other sites; every query filters by $host.
const { trend, funnel } = dashboard<Event>("intervals.benbirt.io");

/** Keys become OpenTofu resource keys; renaming one recreates the insight. */
export const INSIGHTS: Record<string, Insight> = {
  visitors: {
    name: "Daily visitors",
    description: "Unique daily visitors. Cookieless mode cannot link visitors across days; do not sum days.",
    tile: { x: 0, y: 0, w: 6, h: 5 },
    query: trend("$pageview", { math: "dau", interval: "day" }),
  },
  referrers: {
    name: "Page views by referrer",
    description: "Page views over the last 90 days by referring domain ($direct means none).",
    tile: { x: 6, y: 0, w: 6, h: 5 },
    query: trend("$pageview", { math: "total", interval: "day", breakdown: "$referring_domain", asBars: true }),
  },
  workouts: {
    name: "Workouts started and finished",
    description: "Weekly counts of started and finished workouts. Skipping to the end counts as finished.",
    tile: { x: 0, y: 5, w: 6, h: 5 },
    query: trend(["workout_started", "workout_finished"], { math: "total", interval: "week" }),
  },
  funnel: {
    name: "Visit to finished workout",
    description: "Visitors who started and finished a workout within 24 hours.",
    tile: { x: 6, y: 5, w: 6, h: 5 },
    query: funnel([
      ["$pageview", "Visited"],
      ["workout_started", "Started a workout"],
      ["workout_finished", "Finished a workout"],
    ]),
  },
  modes: {
    name: "Workouts by playback mode",
    description: "Workouts started in the last 90 days by mode: screen (awake) or pocket (locked).",
    tile: { x: 0, y: 10, w: 4, h: 5 },
    query: trend("workout_started", { math: "total", interval: "day", breakdown: "mode", asBars: true }),
  },
  minutes: {
    name: "Average workout length",
    description: "Weekly average duration in minutes of started workouts.",
    tile: { x: 4, y: 10, w: 4, h: 5 },
    query: trend("workout_started", { math: "avg", of: "minutes", interval: "week" }),
  },
  saved: {
    name: "Workouts saved",
    description: "Weekly saves, including re-saves after edits.",
    tile: { x: 8, y: 10, w: 4, h: 5 },
    query: trend("workout_saved", { math: "total", interval: "week" }),
  },
  prompts: {
    name: "AI prompts by method",
    description: "Prompts shared or copied in the last 90 days.",
    tile: { x: 0, y: 15, w: 6, h: 5 },
    query: trend("prompt_sent", { math: "total", interval: "day", breakdown: "method", asBars: true }),
  },
  changes: {
    name: "AI prompts by purpose",
    description: "Prompts in the last 90 days: editing a workout (true) or creating one (false).",
    tile: { x: 6, y: 15, w: 6, h: 5 },
    query: trend("prompt_sent", { math: "total", interval: "day", breakdown: "change", asBars: true }),
  },
};
