/**
 * oneEuroFilter.js
 *
 * Frame-rate-independent One Euro Filter (Casiez et al., CHI 2012) for smooth,
 * low-lag pose tracking across variable camera frame rates.
 */

const TWO_PI = 2 * Math.PI;

function smoothingFactor(dtSec, cutoffHz) {
  const safeCutoff = Math.max(1e-6, cutoffHz);
  const r = TWO_PI * safeCutoff * dtSec;
  return r / (r + 1);
}

function exponentialSmoothing(alpha, current, previous) {
  return alpha * current + (1 - alpha) * previous;
}

/**
 * Creates a single scalar One Euro filter.
 *
 * @param {object} [options]
 * @param {number} [options.minCutoff=1.0] - Minimum cutoff frequency (Hz). Lower = smoother, more lag.
 * @param {number} [options.beta=0.01] - Speed coefficient. Higher = less lag during fast motion.
 * @param {number} [options.dCutoff=1.0] - Cutoff frequency (Hz) for derivative smoothing.
 */
export function createOneEuroFilter({
  minCutoff = 1.0,
  beta = 0.01,
  dCutoff = 1.0,
} = {}) {
  let initialized = false;
  let xPrev = 0;
  let dxPrev = 0;
  let tPrevSec = 0;

  return {
    filter(value, timestampSec, minCutoffOverride = minCutoff) {
      if (!initialized) {
        initialized = true;
        xPrev = value;
        dxPrev = 0;
        tPrevSec = timestampSec;
        return value;
      }

      const dtSec = timestampSec - tPrevSec;
      if (dtSec <= 0) {
        return xPrev;
      }

      // Estimate and low-pass filter the derivative (velocity).
      const dx = (value - xPrev) / dtSec;
      const alphaD = smoothingFactor(dtSec, dCutoff);
      const dxHat = exponentialSmoothing(alphaD, dx, dxPrev);

      // Adapt cutoff frequency based on filtered speed: slow -> minCutoff, fast -> higher cutoff.
      const effectiveMinCutoff = Math.max(1e-3, minCutoffOverride);
      const cutoff = effectiveMinCutoff + beta * Math.abs(dxHat);

      // Low-pass filter the signal itself.
      const alpha = smoothingFactor(dtSec, cutoff);
      const xHat = exponentialSmoothing(alpha, value, xPrev);

      xPrev = xHat;
      dxPrev = dxHat;
      tPrevSec = timestampSec;
      return xHat;
    },

    getLastValue() {
      return initialized ? xPrev : null;
    },

    reset() {
      initialized = false;
      xPrev = 0;
      dxPrev = 0;
      tPrevSec = 0;
    },
  };
}

/**
 * Creates the 5 One Euro filters needed for the garment overlay pose:
 * x, y, shoulder width (w), torso length (t), and rotation angle in radians (a).
 */
export function createPoseOneEuroFilters({
  minCutoff = 1.0,
  pixelBeta = 0.01,
  angleBeta = 1.0,
  dCutoff = 1.0,
} = {}) {
  const xFilter = createOneEuroFilter({ minCutoff, beta: pixelBeta, dCutoff });
  const yFilter = createOneEuroFilter({ minCutoff, beta: pixelBeta, dCutoff });
  const wFilter = createOneEuroFilter({ minCutoff, beta: pixelBeta, dCutoff });
  const tFilter = createOneEuroFilter({ minCutoff, beta: pixelBeta, dCutoff });
  const aFilter = createOneEuroFilter({ minCutoff, beta: angleBeta, dCutoff });

  return {
    filter(target, timestampMs, minCutoffOverride = minCutoff) {
      const tSec = timestampMs / 1000;

      // Unwrap angle relative to previous filtered angle so +/-pi crossings don't jump.
      const prevAngle = aFilter.getLastValue();
      const unwrappedAngle =
        prevAngle == null
          ? target.a
          : prevAngle +
            Math.atan2(
              Math.sin(target.a - prevAngle),
              Math.cos(target.a - prevAngle)
            );

      return {
        x: xFilter.filter(target.x, tSec, minCutoffOverride),
        y: yFilter.filter(target.y, tSec, minCutoffOverride),
        w: wFilter.filter(target.w, tSec, minCutoffOverride),
        t: tFilter.filter(target.t, tSec, minCutoffOverride),
        a: aFilter.filter(unwrappedAngle, tSec, minCutoffOverride),
      };
    },

    reset() {
      xFilter.reset();
      yFilter.reset();
      wFilter.reset();
      tFilter.reset();
      aFilter.reset();
    },
  };
}
