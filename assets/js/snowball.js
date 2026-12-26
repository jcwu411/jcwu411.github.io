(() => {
  "use strict";
  const model = SnowballModel;
  const root = document.getElementById("snowball");
  if (!root) return;
  const find = selector => root.querySelector(selector);
  const zh = document.documentElement.lang.startsWith("zh");
  const slider = find("#sb-slider");
  const presets = root.querySelectorAll("[data-ppm]");
  const language = document.querySelector(".language-switch a");
  const languageURL = new URL(language.href);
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
    add("circle", {id: "sb-current", r: 6, fill: "#df651c", stroke: "#fff", "stroke-width": 2});
  }

  function explain(ppm) {
    if (eta === 0) {
      if (ppm >= model.reference) return zh
        ? "仍然冰封。冰雪反射了大量陽光。試著升至 7,000 ppm，看看何時開始融冰。"
        : "Still frozen. Ice reflects much of the sunlight. Raise CO₂ toward 7,000 ppm to find the thaw.";
      return zh
        ? "冰線已到赤道，全球冰封。現在把 CO₂ 調回 280 ppm，看看冰會不會融化。"
        : "Ice has reached the equator. Return to 280 ppm and see whether the planet thaws.";
    }
    if (eta === 1) return zh
      ? "兩極的冰已全部融化。把 CO₂ 降至 280 ppm，看看冰線回到哪裡。"
      : "Both poles are ice-free. Lower CO₂ to 280 ppm and see where the ice line returns.";
    if (ppm < model.reference) return zh
      ? "冰線向赤道移動，冰雪反射更多陽光。再降低 CO₂，冰層會持續擴張。"
      : "Ice extends toward the equator and reflects more sunlight. Lower CO₂ further to expand the ice.";
    if (ppm > model.reference) return zh
      ? "冰線比初始位置更靠近兩極。冰雪減少，地表吸收更多陽光，進一步促進融冰。"
      : "Ice lies closer to the poles than at the start. Less ice means more sunlight is absorbed, reinforcing the warming.";
    return zh
      ? "拖動滑桿，或依序點選 35、280 和 7,000 ppm，比較結冰與融冰的路徑。"
      : "Drag the slider or try 35, 280 and 7,000 ppm in order. Compare the paths to freezing and thawing.";
  }

  function update(ppm, { reset = false, dragging = false } = {}) {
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
    find("#sb-lat").textContent = eta === 1 ? (zh ? "無冰" : "Ice-free") :
      eta === 0 ? "0°" : "±" + model.latitude(eta).toFixed(1) + "°";
    const percent = (1 - eta) * 100;
    find("#sb-area").textContent = percent > 0 && percent < 0.1 ? "<0.1%" : Number(percent.toFixed(1)) + "%";
    find("#sb-explain").textContent = explain(ppm);
    globe();
    find("#sb-current").setAttribute("cx", x(ppm));
    find("#sb-current").setAttribute("cy", y(eta));

    // Carry the current branch across languages, including at the same CO2.
    const target = new URL(languageURL);
    if (ppm !== model.reference || eta === 0) {
      target.searchParams.set("co2", ppm);
      if (eta === 0) target.searchParams.set("start", "ice");
      target.hash = "snowball";
    } else if (location.hash === "#snowball") target.hash = "snowball";
    language.href = target.href;
  }

  plot();
  update(requested >= model.min && requested <= model.max ? Math.round(requested) : model.reference);
  slider.addEventListener("input", () => {
    update(Math.round(model.min * Math.exp(logSpan * slider.value / slider.max)), { dragging: true });
  });
  for (const button of presets) {
    button.addEventListener("click", () => update(Number(button.dataset.ppm)));
  }
  find("#sb-reset").addEventListener("click", () => update(model.reference, { reset: true }));
  for (const el of root.querySelectorAll("[hidden]")) el.hidden = false;
})();
