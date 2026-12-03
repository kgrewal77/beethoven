// Tab icon helpers: the playing symphony's numeral (dark mode) or an emoji
// (light mode), drawn as small inline SVGs.

const svgUrl = (svg: string) => `data:image/svg+xml,${encodeURIComponent(svg)}`;

/** Gold numeral on an ink tile. Long numerals (VIII) are squeezed to fit. */
export const numeralIcon = (numeral: string) => {
  const fit = numeral.length > 2 ? ` textLength="56" lengthAdjust="spacingAndGlyphs"` : "";
  return svgUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">` +
      `<rect width="64" height="64" rx="12" fill="#0f0e0c"/>` +
      `<text x="32" y="46" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" ` +
      `font-size="${numeral.length > 3 ? 30 : 38}" font-weight="600" fill="#c9a227"${fit}>${numeral}</text>` +
      `</svg>`,
  );
};

export const emojiIcon = (emoji: string) =>
  svgUrl(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">` +
      `<text x="32" y="52" text-anchor="middle" font-size="52">${emoji}</text>` +
      `</svg>`,
  );

/** Points the page's tab icon at `href`. */
export const setFavicon = (href: string) => {
  let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (!link) {
    link = document.createElement("link");
    link.rel = "icon";
    document.head.append(link);
  }
  link.type = "image/svg+xml";
  link.href = href;
};
