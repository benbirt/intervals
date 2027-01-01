// Editing a workout's steps and rounds. The editor changes the workout object
// it is given and calls changed() after every change.

import { el } from "./dom.js";
import { formatTime, kindOf, LIMITS, parseTime } from "./workout.js";

// Typed times: 1:30 as it looks, and bare digits as on a microwave, so 130 is
// 1:30 and 45 is 0:45.
function typedTime(text) {
  const digits = /^\d+$/.test(text);
  const secs = digits ? Math.floor(Number(text) / 100) * 60 + (Number(text) % 100) : parseTime(text.trim());
  return secs ? Math.min(secs, LIMITS.secs) : null;
}

const nudge = (secs, by) => {
  const unit = secs + Math.min(by, 0) >= 120 ? 15 : 5;
  const next = by > 0 ? Math.floor(secs / unit) + 1 : Math.ceil(secs / unit) - 1;
  return Math.min(LIMITS.secs, Math.max(unit, next * unit));
};

const newBlock = () => ({
  rounds: 3,
  items: [
    { name: "", secs: 60 },
    { name: "Rest", secs: 30 },
  ],
});

export function editor(root, workout, changed) {
  // Redraws everything, and puts the cursor in the name of the step "focused".
  function draw(focused) {
    root.replaceChildren(list(workout.items, null), adders(workout.items));
    if (focused) root.querySelector("[data-focus]")?.focus();
    function list(items, parent) {
      return el(
        "ol",
        { class: "items" },
        ...items.map((i) => (i.rounds ? block(i, items, parent) : step(i, items, parent))),
      );
    }
    function adders(items) {
      const last = items.at(-1);
      const add = (item) => {
        items.push(item);
        changed();
        draw(item.rounds ? item.items[0] : item);
      };
      const rest = last && !last.rounds && kindOf(last.name) === "work";
      return el(
        "div",
        { class: "adders" },
        el("button", { onclick: () => add({ name: "", secs: last?.secs ?? 60 }) }, "+ Step"),
        rest ? el("button", { onclick: () => add({ name: "Rest", secs: 30 }) }, "+ Rest") : null,
        el("button", { onclick: () => add(newBlock()) }, "+ Rounds"),
      );
    }
    function step(item, items, parent) {
      const row = el("li", { class: `step ${kindOf(item.name)}` });
      const name = el("input", {
        class: "name",
        value: item.name,
        placeholder: "Name, such as Ski",
        "aria-label": "Step name",
        list: "exercises",
        maxlength: LIMITS.name,
        autocapitalize: "sentences",
        enterkeyhint: "done",
        "data-focus": item === focused,
        oninput: () => {
          item.name = name.value;
          row.className = `step ${kindOf(item.name)}`;
          changed();
        },
      });
      const time = stepper(formatTime(item.secs), "time", (by, typed) => {
        item.secs = by ? nudge(item.secs, by) : (typedTime(typed) ?? item.secs);
        changed();
        return formatTime(item.secs);
      });
      row.append(name, tools(item, items, parent), time);
      return row;
    }
    function block(item, items, parent) {
      const rounds = stepper(String(item.rounds), "rounds", (by, typed) => {
        item.rounds = Math.min(LIMITS.rounds, Math.max(1, by ? item.rounds + by : parseInt(typed) || item.rounds));
        changed();
        return String(item.rounds);
      });
      return el(
        "li",
        { class: "block" },
        el("div", { class: "head" }, rounds, el("span", {}, "rounds"), tools(item, items, parent)),
        list(item.items, { item, items, parent }),
        adders(item.items),
      );
    }
  }

  // − value +, where the value can also be typed.
  function stepper(value, what, change) {
    const input = el("input", { value, inputmode: "numeric", "aria-label": what, enterkeyhint: "done" });
    input.onfocus = () => input.select();
    input.onchange = () => (input.value = change(0, input.value));
    const button = (label, by, text) =>
      el("button", { "aria-label": text, onclick: () => (input.value = change(by)) }, label);
    return el("div", { class: "stepper" }, button("−", -1, `Less ${what}`), input, button("+", 1, `More ${what}`));
  }

  // Moving past the edge of a block leaves it, and moving onto a block enters it.
  function tools(item, items, parent) {
    const move = (by) => () => {
      const from = items.indexOf(item);
      const next = items[from + by];
      if (!next && !parent) return;
      items.splice(from, 1);
      if (!next) parent.items.splice(parent.items.indexOf(parent.item) + (by > 0 ? 1 : 0), 0, item);
      else if (next.rounds && !item.rounds) next.items.splice(by > 0 ? 0 : next.items.length, 0, item);
      else items.splice(from + by, 0, item);
      changed();
      draw();
    };
    const copy = () => {
      items.splice(items.indexOf(item) + 1, 0, structuredClone(item));
      changed();
      draw();
    };
    const cut = () => {
      items.splice(items.indexOf(item), 1);
      changed();
      draw();
    };
    const button = (label, text, onclick) => el("button", { "aria-label": text, title: text, onclick }, label);
    return el(
      "div",
      { class: "tools" },
      button("↑", "Move up", move(-1)),
      button("↓", "Move down", move(1)),
      button("⧉", "Duplicate", copy),
      button("✕", "Delete", cut),
    );
  }

  draw();
}
