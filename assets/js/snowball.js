(() => {
  "use strict";
  const model = SnowballModel;
  const root = document.getElementById("snowball");
  if (!root) return;
  const find = selector => root.querySelector(selector);
  const messages = root.dataset;
  const slider = find("#sb-slider");
  const presets = root.querySelectorAll("[data-ppm]");
  const steps = root.querySelectorAll("[data-step]");
  const languages = Array.from(document.querySelectorAll(".language-switch a"),
    link => ({ link, href: link.href }));
  const query = new URLSearchParams(location.search);
  const requested = Number(query.get("co2"));
  const logSpan = Math.log(model.max / model.min);
  const fraction = ppm => Math.log(ppm / model.min) / logSpan;
  const number = ppm => ppm.toLocaleString("en-US");
  let eta = query.get("start") === "ice" ? 0 : 1;

  // The globe is an equatorial orthographic projection: vertical distance
  // from the equator is radius * sin(latitude). Only the ice overlay moves.
  function globe() {
    const offset = 132 * eta;
    find("#sb-north").style.display = find("#sb-south").style.display = eta === 1 ? "none" : "";
    const halfWidth = 132 * Math.sqrt(1 - eta * eta);
    find("#sb-north").setAttribute("height", 133 - offset);
    find("#sb-south").setAttribute("y", 170 + offset);
    find("#sb-edges").style.display = eta === 0 || eta === 1 ? "none" : "";
    for (const sign of [-1, 1]) {
      const pole = find(sign < 0 ? "#sb-pole-1" : "#sb-pole-2");
      pole.setAttribute("transform", "translate(0 " + (170 + sign * offset) + ")");
      pole.querySelector("path").setAttribute("d", "M" + (180 - halfWidth) + " 0H329");
      pole.querySelector("circle").setAttribute("cx", 180 + halfWidth);
      pole.querySelector("text").textContent = model.latitude(eta).toFixed(1) + (sign < 0 ? "°N" : "°S");
    }
  }

  const x = ppm => 44 + 404 * fraction(ppm);
  const y = value => 174 - 156 * model.latitude(value) / 90;
  function plot() {
    const svg = find("#sb-plot");
    function add(tag, attrs, text) {
      const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
      for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
      if (text) el.textContent = text;
      svg.appendChild(el);
    }
    for (const lat of [0, 30, 60, 90]) {
      const row = y(Math.sin(lat * Math.PI / 180));
      add("line", {x1: 44, x2: 448, y1: row, y2: row, stroke: "#d8e4e6"});
      add("text", {x: 34, y: row + 5, "text-anchor": "end"}, lat + "°");
    }
    for (const ppm of [20, 100, 500, 2000, 10000]) {
      add("text", {x: x(ppm), y: 196, "text-anchor": "middle"}, number(ppm));
    }
    add("text", {x: 246, y: 220, "text-anchor": "middle"}, "CO₂ (ppm)");
    const point = (value, ppm = model.equilibriumCO2(value)) => x(ppm) + "," + y(value);
    const curve = (a, b) => Array.from({length: 161}, (_, i) => point(a + (b - a) * i / 160));
    const stable = {fill: "none", stroke: "#097675", "stroke-width": 3};
    add("polyline", {...stable, points: [point(0, model.min), point(0)].join(" ")});
    add("polyline", {...stable, points: [...curve(model.peak, 1), point(1, model.max)].join(" ")});
    add("polyline", {fill: "none", stroke: "#687a8a", "stroke-width": 2,
      "stroke-dasharray": "5 4", points: curve(0, model.peak).join(" ")});
    // The vertical jumps occur where each stable branch ends.
    const labels = svg.dataset;
    function jump(ppm, from, to, color, label, labelY) {
      const col = x(ppm);
      const dir = Math.sign(to - from);
      const tip = to - dir * 5;
      add("line", {x1: col, x2: col, y1: from + dir * 5, y2: tip - dir * 7,
        stroke: color, "stroke-width": 2});
      add("path", {d: `M${col},${tip}l-5,${-dir * 9}h10Z`, fill: color});
      add("text", {x: col - 8, y: labelY, "text-anchor": "end", fill: color, class: "sb-label"}, label);
    }
    jump(model.equilibriumCO2(model.peak), y(model.peak), y(0), "#2857a0", labels.freeze, 148);
    jump(model.equilibriumCO2(0), y(0), y(1), "#a34519", labels.thaw, 94);
    add("text", {x: 118, y: 48, class: "sb-label", fill: stable.stroke}, labels.warm);
    add("text", {x: 163, y: 163, class: "sb-label", fill: stable.stroke}, labels.cold);
    add("text", {x: 268, y: 140, class: "sb-label"}, labels.unstable);
    add("circle", {id: "sb-current", r: 6, fill: "#df651c", stroke: "#fff", "stroke-width": 2});
  }

  function explain(ppm) {
    if (eta === 0) {
      if (ppm >= model.reference) return messages.frozen;
      return messages.freeze;
    }
    if (eta === 1) return messages.melt;
    if (ppm < model.reference) return messages.cool;
    if (ppm > model.reference) return messages.warm;
    return messages.start;
  }

  function update(ppm, { reset = false, dragging = false, step = null } = {}) {
    eta = model.equilibrium(ppm, reset ? 1 : eta);
    const position = fraction(ppm) * slider.max;
    // Leave keyboard focus and individual steps intact during a drag.
    if (!dragging) {
      slider.value = Math.round(position);
    }
    slider.style.setProperty("--fill", 100 * fraction(ppm) + "%");
    slider.setAttribute("aria-valuetext", number(ppm) + " ppm");
    find("#sb-ppm").textContent = number(ppm);
    for (const button of presets) {
      button.setAttribute("aria-pressed", String(Number(button.dataset.ppm) === ppm));
    }
    find("#sb-lat").textContent = eta === 1 ? messages.free :
      eta === 0 ? "0°" : "±" + model.latitude(eta).toFixed(1) + "°";
    const percent = (1 - eta) * 100;
    find("#sb-area").textContent = percent > 0 && percent < 0.1 ? "<0.1%" : Number(percent.toFixed(1)) + "%";
    find("#sb-explain").textContent = explain(ppm);
    for (const button of steps) {
      button.setAttribute("aria-pressed", String(button === step));
    }
    find("#sb-plot-ppm").textContent = number(ppm) + " ppm";
    find("#sb-plot-lat").textContent = find("#sb-lat").textContent;
    find("#sb-plot-area").textContent = find("#sb-area").textContent;
    globe();
    find("#sb-current").setAttribute("cx", x(ppm));
    find("#sb-current").setAttribute("cy", y(eta));

    // Carry the current branch across languages, including at the same CO2.
    const anchor = document.getElementById(location.hash.slice(1));
    for (const { link, href } of languages) {
      const target = new URL(href);
      if (ppm !== model.reference || eta === 0) {
        target.searchParams.set("co2", ppm);
        if (eta === 0) target.searchParams.set("start", "ice");
        target.hash = "snowball";
      }
      if (anchor === root || anchor?.matches("#snowball > details[open]")) {
        target.hash = location.hash;
      }
      link.href = target.href;
    }
  }

  plot();
  for (const el of root.querySelectorAll("[hidden]")) el.hidden = false;
  openSection();
  update(requested >= model.min && requested <= model.max ? Math.round(requested) : model.reference);
  slider.addEventListener("input", () => {
    update(Math.round(model.min * Math.exp(logSpan * slider.value / slider.max)), { dragging: true });
  });
  for (const button of presets) {
    button.addEventListener("click", () => update(Number(button.dataset.ppm)));
  }
  find("#sb-reset").addEventListener("click", () => update(model.reference, { reset: true }));
  for (const step of steps) {
    step.addEventListener("click", () => update(Number(step.dataset.step), {
      reset: step.hasAttribute("data-restart"), step
    }));
  }

  // Both halves of a pair share the same key. A transient preview returns
  // to the pinned term when the pointer or keyboard focus moves away.
  const balance = find(".sb-balance");
  const pairs = balance.querySelectorAll("[data-term]");
  let pinned = null;
  function highlight(key) {
    for (const part of pairs) {
      part.classList.toggle("is-active", part.dataset.term === key);
      if (part.matches("button")) part.setAttribute("aria-pressed", String(part.dataset.term === pinned));
      else part.classList.toggle("is-pinned", part.dataset.term === pinned);
    }
  }
  for (const part of pairs) {
    const key = part.dataset.term;
    part.addEventListener("pointerenter", event => {
      if (event.pointerType !== "touch") highlight(key);
    });
    part.addEventListener("pointerleave", event => {
      if (event.pointerType !== "touch") highlight(pinned);
    });
    if (!part.matches("button")) continue;
    part.addEventListener("focus", () => highlight(key));
    part.addEventListener("blur", () => highlight(pinned));
    part.addEventListener("click", () => {
      pinned = pinned === key ? null : key;
      highlight(pinned);
      if (pinned) find("#sb-" + key).parentElement.scrollIntoView({block: "nearest"});
    });
  }
  balance.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      pinned = null;
      highlight(null);
    }
  });

  function openSection() {
    const section = document.getElementById(location.hash.slice(1));
    if (section?.matches("#snowball > details")) {
      section.open = true;
      section.scrollIntoView();
    }
  }
  window.addEventListener("hashchange", openSection);
})();
