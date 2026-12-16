// Small pure helpers for fitting things on screen; no DOM, so they run under `node --test`.

/**
 * Vertical field of view (degrees) for the 3D room.
 * Narrow screens (aspect < 1.2) widen the base view by 35%. With hfov set (a panel of interviewers),
 * the view is widened further until it is at least hfov degrees across, so the people on both ends
 * stay in the picture on an upright phone. Capped at 100 degrees.
 */
export function fitFov({ fov, hfov = 0, aspect }) {
  let v = fov * (aspect < 1.2 ? 1.35 : 1);
  if (hfov && aspect > 0 && aspect < 1.2) {
    const half = Math.tan((hfov * Math.PI) / 360) / aspect;
    v = Math.max(v, (Math.atan(half) * 360) / Math.PI);
  }
  return Math.min(v, 100);
}

/**
 * Where a phone tour sheet docks: 'top' when the target's middle is in the lower half of the
 * screen (so the sheet never covers it), else 'bottom' (in thumb reach). No target: 'bottom'.
 */
export function sheetDock(rect, viewportHeight) {
  if (!rect) return 'bottom';
  return rect.top + rect.height / 2 > viewportHeight / 2 ? 'top' : 'bottom';
}

/**
 * How far to scroll the page (px, + is down) so a docked tour sheet does not cover its target.
 * A tall target (a whole card) can reach under the sheet even with its middle on the other half.
 * gap: space kept between target and sheet; topInset: what covers the top of the page (a sticky
 * bar), which the target is never scrolled under. 0 when the target is already clear.
 */
export function sheetClearance(rect, { viewportHeight, sheetHeight, dock, gap = 16, margin = 12, topInset = 0 }) {
  if (!rect) return 0;
  if (dock === 'bottom') {
    const over = rect.bottom + gap - (viewportHeight - margin - sheetHeight);
    if (over <= 0) return 0;
    return Math.max(0, Math.min(over, rect.top - gap - topInset));
  }
  const over = margin + sheetHeight + gap - rect.top;
  if (over <= 0) return 0;
  return -Math.max(0, Math.min(over, viewportHeight - gap - rect.bottom));
}
