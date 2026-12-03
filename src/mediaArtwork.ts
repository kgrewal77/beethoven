// Artwork for the phone/OS media controls: the symphony numeral in gold on
// ink, inside the programme's thin double frame. Drawn once per numeral on a
// canvas (the OS widgets want a raster image) and cached as a blob URL.

const SIZE = 512;
const INK = "#0f0e0c";
const GOLD = "#c9a227";
const FONT = '500 FONT_SIZEpx "Cormorant Garamond", Georgia, serif';

const cache = new Map<string, Promise<string | undefined>>();
// Finished artwork, readable synchronously (so metadata can include it at
// the exact moment a track switches).
const ready = new Map<string, string>();

const draw = async (numeral: string) => {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) return undefined;

  // Make sure the site's serif is ready, or the canvas falls back to Georgia.
  await document.fonts.load(FONT.replace("FONT_SIZE", "100")).catch(() => {});

  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, SIZE, SIZE);

  // Double frame: thin outer rule, gap, heavier inner rule.
  ctx.strokeStyle = GOLD;
  ctx.globalAlpha = 0.6;
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 28, SIZE - 56, SIZE - 56);
  ctx.globalAlpha = 0.8;
  ctx.lineWidth = 4;
  ctx.strokeRect(42, 42, SIZE - 84, SIZE - 84);
  ctx.globalAlpha = 1;

  // Numeral, as large as fits inside the frame.
  let size = 300;
  ctx.font = FONT.replace("FONT_SIZE", String(size));
  const maxWidth = SIZE - 150;
  const width = ctx.measureText(numeral).width;
  if (width > maxWidth) {
    size = Math.floor((size * maxWidth) / width);
    ctx.font = FONT.replace("FONT_SIZE", String(size));
  }
  ctx.fillStyle = GOLD;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(numeral, SIZE / 2, SIZE / 2 + size * 0.04);

  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
  return blob ? URL.createObjectURL(blob) : undefined;
};

/** Blob URL of the numeral artwork (PNG, 512×512), or undefined if it can't be drawn. */
export const numeralArtwork = (numeral: string) => {
  let art = cache.get(numeral);
  if (!art) {
    art = draw(numeral)
      .then((url) => {
        if (url) ready.set(numeral, url);
        return url;
      })
      .catch(() => undefined);
    cache.set(numeral, art);
  }
  return art;
};

/** The artwork if it's already drawn, else undefined (and starts drawing it). */
export const numeralArtworkNow = (numeral: string) => {
  const url = ready.get(numeral);
  if (!url) numeralArtwork(numeral);
  return url;
};
