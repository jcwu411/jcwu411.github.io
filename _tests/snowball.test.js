// From the site root: node --test _tests/snowball.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const {min, max, peak, equilibrium, equilibriumCO2, latitude} = require("../assets/js/snowball-model.js");

test("the same concentration can retain either state", () => {
  const warm = equilibrium(280);
  assert.equal(latitude(warm).toFixed(1), "71.6");
  assert.equal(((1 - warm) * 100).toFixed(1), "5.1");
  const cold = equilibrium(35, warm);
  assert.equal(cold, 0);
  assert.equal(equilibrium(280, cold), 0);
  assert.equal(equilibrium(7000, cold), 1);
  assert.equal(equilibrium(280, 1), warm);
});

test("cooling and warming follow distinct model thresholds", () => {
  const freeze = equilibriumCO2(peak);
  const thaw = equilibriumCO2(0);
  assert.ok(min < freeze && freeze < 280 && 280 < thaw && thaw < max);
  assert.equal(equilibrium(freeze - 0.01), 0);
  assert.ok(equilibrium(freeze + 0.01) > peak);
  assert.equal(equilibrium(thaw - 0.01, 0), 0);
  assert.equal(equilibrium(thaw + 0.01, 0), 1);
});

test("the full slider stays bounded and the stable branch matches the plot", () => {
  for (let ppm = min; ppm <= max; ppm++) {
    const eta = equilibrium(ppm);
    assert.ok(eta >= 0 && eta <= 1);
    assert.ok(eta >= equilibrium(ppm - 1));
    if (eta > 0 && eta < 1) {
      assert.ok(eta > peak);
      assert.ok(Math.abs(equilibriumCO2(eta) - ppm) < 1e-7);
    }
  }
});
