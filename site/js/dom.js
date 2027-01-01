export const $ = (selector, root = document) => root.querySelector(selector);

// el("button", { class: "x", onclick: f }, "text", child)
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key.startsWith("on")) node[key] = value;
    else if (value === true) node.setAttribute(key, "");
    else if (value !== false && value != null) node.setAttribute(key, value);
  }
  node.append(...children.filter((c) => c != null));
  return node;
}

// The workout's shape: one bar per step, as wide as the step is long.
export function strip(steps) {
  const bars = steps.map((s) => el("i", { class: s.kind, style: `flex-grow:${s.secs}` }));
  return el("div", { class: "strip", "aria-hidden": "true" }, ...bars);
}

let hide;
// A message at the bottom of the screen, with an optional { label, run } action.
export function toast(text, action) {
  const box = $("#toast");
  const button = action && el("button", { onclick: () => (action.run(), (box.hidden = true)) }, action.label);
  box.replaceChildren(text, ...(button ? [button] : []));
  box.hidden = false;
  clearTimeout(hide);
  hide = setTimeout(() => (box.hidden = true), 6000);
}
