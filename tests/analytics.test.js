import assert from "node:assert/strict";
import { test } from "node:test";
import { promptSent, workoutFinished, workoutSaved, workoutStarted } from "../site/js/analytics_events.js";
import { parse, timeline } from "../site/js/workout.js";

// analytics.js comes from benbirt/flip7-scorecard, so it is only in the built site.
const { withoutContent } = await import("../public/js/analytics.js");

test("events describe the workout's shape, without what is in it", () => {
  const steps = timeline(parse("Secret plan; 3x(Secret 1:00, Rest 0:30)"));
  const events = [
    workoutStarted(steps, true),
    workoutFinished(steps, false),
    workoutSaved(steps),
    promptSent("copy", true),
  ];
  assert.deepEqual(events, [
    { name: "workout_started", mode: "pocket", minutes: 5, steps: 6 },
    { name: "workout_finished", mode: "screen", minutes: 5, steps: 6 },
    { name: "workout_saved", minutes: 5, steps: 6 },
    { name: "prompt_sent", method: "copy", change: true },
  ]);
});

// A link holds the workout, and the page's title is the workout's.
test("the PostHog client takes the workout out of every event", () => {
  const sent = withoutContent({
    event: "$pageview",
    properties: {
      title: "Secret plan – Intervals",
      $current_url: "https://intervals.benbirt.io/#Secret+plan;Ski+1:00",
    },
  });
  assert.deepEqual(sent, { event: "$pageview", properties: { $current_url: "https://intervals.benbirt.io/" } });
});
