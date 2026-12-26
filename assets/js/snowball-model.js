// Annual-mean Budyko model with a moving ice line (McGehee & Widiasih, 2012).
// eta = sin(|latitude|) is the ice-free fraction of Earth's surface.
// A logarithmic CO2 perturbation is added to the reference radiation budget.
const SnowballModel = (() => {
  const Q = 343, A = 202, B = 1.9, C = 3.04;
  const bare = 0.32, ice = 0.62, s2 = -0.482, critical = -10;
  const reference = 280, min = 20, max = 10000;

  function edgeAnomaly(eta, ppm) {
    const forcing = 5.35 * Math.log(ppm / reference);
    const sun = 1 + s2 * (3 * eta ** 2 - 1) / 2;
    const openSun = eta + s2 * (eta ** 3 - eta) / 2; // integral from 0 to eta
    const absorbed = Q * (1 - ice + (ice - bare) * openSun);
    const meanTemp = (absorbed - A + forcing) / B;
    const edgeFlux = Q * sun * (1 - (bare + ice) / 2);
    return (edgeFlux - A + forcing + C * meanTemp) / (B + C) - critical;
  }

  // With these albedos and insolation the anomaly is concave in eta.
  // CO2 shifts the curve vertically, so its maximum need only be found once.
  function turningPoint() {
    let lo = 0, hi = 1;
    for (let i = 0; i < 50; i++) {
      const left = (2 * lo + hi) / 3, right = (lo + 2 * hi) / 3;
      if (edgeAnomaly(left, reference) > edgeAnomaly(right, reference)) hi = right;
      else lo = left;
    }
    return (lo + hi) / 2;
  }

  const peak = turningPoint();
  function equilibrium(ppm, previous = 1) {
    // Follow the sign of d(eta)/dt from the last equilibrium. Below the
    // unstable root, ice advances to the equator even if a warm state exists.
    if (edgeAnomaly(peak, ppm) < 0 ||
        (previous < peak && edgeAnomaly(previous, ppm) <= 0)) return 0;
    if (edgeAnomaly(1, ppm) >= 0) return 1;
    let lo = peak, hi = 1;
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      if (edgeAnomaly(mid, ppm) > 0) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  }

  // Invert T_edge = T_critical for the response diagram.
  const equilibriumCO2 = eta => reference * Math.exp(-B * edgeAnomaly(eta, reference) / 5.35);
  const latitude = eta => Math.asin(eta) * 180 / Math.PI;
  return { min, max, reference, peak, equilibrium, equilibriumCO2, latitude };
})();

if (typeof module !== "undefined") module.exports = SnowballModel;
