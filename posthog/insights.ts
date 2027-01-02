// Insights for PostHog's "Intervals usage" dashboard. The query builders come
// from benbirt/posthog and are typed against Event, so a chart can only use an
// event and property listed there. //posthog:insights writes INSIGHTS as
// insights.json for dashboard.tf. //posthog:insights.check runs each query
// through PostHog's query API, because tofu plan does not check queries.

import { dashboard, type Insight } from "@benbirt/posthog-dashboard";

/** Written by hand to match benbirt/flip7-scorecard's analytics.js and site/js/analytics_events.js; keep in sync. */
type Event =
  | { name: "$pageview" }
  | { name: "workout_started"; mode: string; minutes: number; steps: number }
  | { name: "workout_finished"; mode: string; minutes: number; steps: number }
  | { name: "workout_saved"; minutes: number; steps: number }
  | { name: "prompt_sent"; method: string; change: boolean };

// Filters every query to $host = intervals.benbirt.io; the project is shared with other sites.
const { trend, funnel } = dashboard<Event>("intervals.benbirt.io");

/** The dashboard, row by row. The keys name the resources in OpenTofu, so renaming one replaces its insight. */
export const INSIGHTS: Record<string, Insight> = {
  visitors: {
    name: "Visitors per day",
    description:
      "Unique visitors each day. Cookieless, so visitors can't be told apart across days: don't add days up.",
    tile: { x: 0, y: 0, w: 6, h: 5 },
    query: trend("$pageview", { math: "dau", interval: "day" }),
  },
  referrers: {
    name: "Page views, by referrer",
    description: "Page views in the last 90 days, by the site that linked here ($direct: none).",
    tile: { x: 6, y: 0, w: 6, h: 5 },
    query: trend("$pageview", { math: "total", interval: "day", breakdown: "$referring_domain", asBars: true }),
  },
  workouts: {
    name: "Workouts started and finished",
    description: "Workouts started, and workouts that reached their end, each week. Skipping to the end counts.",
    tile: { x: 0, y: 5, w: 6, h: 5 },
    query: trend(["workout_started", "workout_finished"], { math: "total", interval: "week" }),
  },
  funnel: {
    name: "From visit to a finished workout",
    description: "Visitors who started a workout, and went on to finish one, within a day.",
    tile: { x: 6, y: 5, w: 6, h: 5 },
    query: funnel([
      ["$pageview", "Visited"],
      ["workout_started", "Started a workout"],
      ["workout_finished", "Finished a workout"],
    ]),
  },
  modes: {
    name: "Workouts, by mode",
    description: "Workouts started in the last 90 days, with the screen on (screen) or the phone locked (pocket).",
    tile: { x: 0, y: 10, w: 4, h: 5 },
    query: trend("workout_started", { math: "total", interval: "day", breakdown: "mode", asBars: true }),
  },
  minutes: {
    name: "Length of workouts",
    description: "Average length in minutes of the workouts started each week.",
    tile: { x: 4, y: 10, w: 4, h: 5 },
    query: trend("workout_started", { math: "avg", of: "minutes", interval: "week" }),
  },
  saved: {
    name: "Workouts saved",
    description: "Times a workout was saved, or saved again after edits, each week.",
    tile: { x: 8, y: 10, w: 4, h: 5 },
    query: trend("workout_saved", { math: "total", interval: "week" }),
  },
  prompts: {
    name: "AI prompts, by method",
    description: "Prompts shared to another app or copied in the last 90 days.",
    tile: { x: 0, y: 15, w: 6, h: 5 },
    query: trend("prompt_sent", { math: "total", interval: "day", breakdown: "method", asBars: true }),
  },
  changes: {
    name: "AI prompts, by purpose",
    description: "Prompts in the last 90 days to change a workout (true) or to create one (false).",
    tile: { x: 6, y: 15, w: 6, h: 5 },
    query: trend("prompt_sent", { math: "total", interval: "day", breakdown: "change", asBars: true }),
  },
};
