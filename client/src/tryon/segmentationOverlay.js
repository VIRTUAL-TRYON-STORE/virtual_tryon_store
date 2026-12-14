/**
 * segmentationOverlay.js
 *
 * Helper utilities for building a foreground occlusion mask from MediaPipe's
 * multiclass selfie ImageSegmenter and compositing the person's hair, face,
 * neck, and skin on top of the virtual garment.
 */

// Labels from MediaPipe's multiclass selfie segmenter that should render
// in front of the garment (hair, body-skin, face-skin).
const KEEP_IN_FRONT_LABELS = new Set(["hair", "body-skin", "face-skin"]);

/**
 * Builds a 256-entry lookup table from the segmenter's label list.
 * Entry `i` is 1 when category index `i` belongs to the keep-in-front set,
 * and 0 otherwise. Avoids hard-coding numeric category IDs.
 *
 * @param {string[]} labels - Output of `segmenter.getLabels()`.
 * @returns {Uint8Array}
 */
export function buildKeepLookup(labels) {
  const lut = new Uint8Array(256);
  if (!Array.isArray(labels)) return lut;

  for (let i = 0; i < labels.length && i < lut.length; i += 1) {
    const label = labels[i];
    if (
      typeof label === "string" &&
      KEEP_IN_FRONT_LABELS.has(label.trim().toLowerCase())
    ) {
      lut[i] = 1;
    }
  }

  return lut;
}

function supportsCanvasFilter(ctx) {
  if (!ctx || typeof ctx.filter !== "string") return false;
  const previous = ctx.filter;
  try {
    ctx.filter = "blur(1px)";
    const supported = ctx.filter === "blur(1px)";
    ctx.filter = previous;
    return supported;
  } catch {
    return false;
  }
}

/**
 * Creates a reusable two-canvas offscreen compositor (never attached to DOM):
 *  1. `maskCanvas`: sized dynamically to the segmenter mask's own dimensions;
 *     alpha = 255 for keep-in-front pixels, alpha = 0 for all other pixels.
 *  2. `fgCanvas`: sized to match the visible canvas (`width` x `height`);
 *     draws the horizontally flipped webcam frame, clips it via
 *     `globalCompositeOperation = "destination-in"` using the smoothed,
 *     horizontally flipped `maskCanvas` (with `blur(1px)` when supported),
 *     and stamps the remaining foreground pixels on top of the visible canvas.
 *
 * @param {number} width - Visible canvas width in pixels.
 * @param {number} height - Visible canvas height in pixels.
 */
export function createForegroundCompositor(width, height) {
  const maskCanvas = document.createElement("canvas");
  const maskCtx = maskCanvas.getContext("2d");

  const fgCanvas = document.createElement("canvas");
  fgCanvas.width = width;
  fgCanvas.height = height;
  const fgCtx = fgCanvas.getContext("2d");
  const canUseFilter = supportsCanvasFilter(fgCtx);

  let maskImageData = null;
  let hasValidMask = false;

  function ensureMaskBuffers(maskWidth, maskHeight) {
    if (
      maskCanvas.width === maskWidth &&
      maskCanvas.height === maskHeight &&
      maskImageData
    ) {
      return;
    }

    maskCanvas.width = maskWidth;
    maskCanvas.height = maskHeight;
    maskImageData = maskCtx.createImageData(maskWidth, maskHeight);

    // Pre-fill RGB to white once; only the alpha channel changes per frame.
    const data = maskImageData.data;
    for (let i = 0; i < data.length; i += 4) {
      data[i] = 255;
      data[i + 1] = 255;
      data[i + 2] = 255;
      data[i + 3] = 0;
    }
  }

  return {
    hasMask() {
      return hasValidMask;
    },

    resetMask() {
      hasValidMask = false;
    },

    /**
     * Converts a MediaPipe category MPMask into an alpha mask on `maskCanvas`.
     * Uses the mask's own `width` and `height`.
     */
    updateMask(categoryMask, keepLut) {
      if (!categoryMask || !keepLut || !maskCtx) return false;

      const maskWidth = categoryMask.width;
      const maskHeight = categoryMask.height;
      if (!maskWidth || !maskHeight) return false;

      ensureMaskBuffers(maskWidth, maskHeight);

      const categories = categoryMask.getAsUint8Array();
      const data = maskImageData.data;
      const totalPixels = Math.min(maskWidth * maskHeight, categories.length);

      for (let i = 0; i < totalPixels; i += 1) {
        data[i * 4 + 3] = keepLut[categories[i]] ? 255 : 0;
      }

      maskCtx.putImageData(maskImageData, 0, 0);
      hasValidMask = true;
      return true;
    },

    /**
     * Composites only the keep-in-front pixels from `video` onto `targetCtx`.
     */
    drawForeground(targetCtx, video) {
      if (!hasValidMask || !fgCtx || !targetCtx) return;

      // Step 4a: draw the current video frame horizontally flipped to match
      // the CSS-mirrored <video> element on screen.
      fgCtx.globalCompositeOperation = "source-over";
      if (canUseFilter) {
        fgCtx.filter = "none";
      }
      fgCtx.clearRect(0, 0, width, height);

      fgCtx.save();
      fgCtx.translate(width, 0);
      fgCtx.scale(-1, 1);
      fgCtx.drawImage(video, 0, 0, width, height);
      fgCtx.restore();

      // Step 4b: keep only pixels where the flipped, smoothed mask has alpha > 0.
      fgCtx.save();
      fgCtx.globalCompositeOperation = "destination-in";
      fgCtx.imageSmoothingEnabled = true;
      fgCtx.imageSmoothingQuality = "high";
      if (canUseFilter) {
        fgCtx.filter = "blur(1px)";
      }
      fgCtx.translate(width, 0);
      fgCtx.scale(-1, 1);
      fgCtx.drawImage(maskCanvas, 0, 0, width, height);
      fgCtx.restore();

      // Step 5: draw the isolated foreground pixels on top of the garment.
      targetCtx.drawImage(fgCanvas, 0, 0, width, height);
    },

    dispose() {
      hasValidMask = false;
      maskImageData = null;
      maskCanvas.width = 0;
      maskCanvas.height = 0;
      fgCanvas.width = 0;
      fgCanvas.height = 0;
    },
  };
}
