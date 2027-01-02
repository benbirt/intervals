// guide is site/llms.txt; current is the link to edit, if any.
export function buildPrompt(guide, request, current) {
  const task = current
    ? `Edit this interval workout: ${current}\n\nChanges: ${request}`
    : `Make an interval workout: ${request}`;
  const answer =
    "Reply with the finished link on its own line, followed by a one-line summary. " +
    "Write the link out using the guide below; nothing needs running or fetching.";
  return `${task}\n\n${answer}\n\n${guide.trim()}\n`;
}
