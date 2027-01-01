// The text given to an AI app to make or change a workout.

// guide is site/llms.txt; current is the link of the workout to change, if any.
export function buildPrompt(guide, request, current) {
  const task = current
    ? `Change this interval workout: ${current}\n\nThe change: ${request}`
    : `Create an interval workout: ${request}`;
  const answer =
    "Answer with the finished link on a line of its own, so that I can tap it, then a one-line summary. " +
    "Write the link out yourself by following the guide below; there is nothing to run or fetch.";
  return `${task}\n\n${answer}\n\n${guide.trim()}\n`;
}
