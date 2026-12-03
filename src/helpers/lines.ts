type Rect = { top: number; bottom: number; left: number; right: number; width: number };

/**
 * Width of the widest line among inline fragments' client rects. Fragments
 * are grouped into lines by vertical overlap (subpixel tops differ on zoom).
 */
export const widestLine = (rects: Iterable<Rect>) => {
  const lines: { top: number; bottom: number; left: number; right: number }[] = [];
  for (const r of rects) {
    if (!r.width) continue;
    const mid = (r.top + r.bottom) / 2;
    const line = lines.find((l) => mid > l.top && mid < l.bottom);
    if (line) {
      line.left = Math.min(line.left, r.left);
      line.right = Math.max(line.right, r.right);
    } else {
      lines.push({ top: r.top, bottom: r.bottom, left: r.left, right: r.right });
    }
  }
  return Math.max(0, ...lines.map((l) => l.right - l.left));
};

/**
 * Layout width (px) to shrink a wrapped box to, or null to leave it alone.
 * `widest` and `rendered` are on-screen sizes (they include any scale
 * transform); `layout` is the box's unscaled width.
 */
export const fittedWidth = (widest: number, rendered: number, layout: number) => {
  if (widest <= 0 || rendered <= 0) return null;
  const needed = (widest * layout) / rendered;
  // Already fits (one line, or no real gain): shrinking could force a wrap.
  if (needed >= layout - 1) return null;
  return Math.ceil(needed) + 1;
};
