// The page for browsers without JavaScript: the nine symphonies as a plain
// list, each with the browser's own audio player. Built into index.html at
// build time (vite.config.ts) from the same copy and recordings as the app.
import type common from "../content/en/common.json";
import type symphonies from "../content/en/symphonies.json";
import { media, notesUrl } from "./media.ts";

type Copy = { common: typeof common; symphonies: typeof symphonies };

const escape = (s: string) =>
  s.replace(/[&<>"']/g, (c) => `&${{ "&": "amp", "<": "lt", ">": "gt", '"': "quot", "'": "#39" }[c]};`);

const fill = (template: string, vars: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));

const audio = (src: string) =>
  // preload="none": nothing downloads until the visitor presses play.
  `<audio controls preload="none" src="${escape(src)}"></audio>`;

/** Styles for the fallback, for a <noscript> in <head>. */
export const noscriptStyles = `<style>
body{margin:0;background:#0f0e0c;color:#ece4d4;font:18px/1.6 Georgia,"Times New Roman",serif}
.noscript{max-width:42rem;margin:0 auto;padding:3rem 1.5rem}
.noscript h1{font-size:2.5rem;line-height:1.15;font-weight:500;margin:0 0 1rem}
.noscript h2{font-size:1.6rem;line-height:1.25;font-weight:500;margin:0 0 .25rem}
.noscript ol{list-style:none;padding:0;margin:2.5rem 0 0}
.noscript li{border-top:1px solid #ece4d433;padding:2rem 0}
.noscript .meta,.noscript .credit{font:14px/1.5 system-ui,sans-serif;color:#ece4d4cc}
.noscript audio{display:block;width:100%;margin:1rem 0}
.noscript a{color:#c9a227}
</style>`;

/** The fallback page's markup, for a <noscript> in <body>. */
export const noscriptBody = ({ common, symphonies: copy }: Copy) => {
  const items = media.map((m, i) => {
    const number = i + 1;
    const item = copy.items[String(number) as keyof typeof copy.items];
    const nickname = "nickname" in item ? item.nickname : undefined;
    const title = nickname
      ? fill(copy.titleWithNickname, { number, nickname })
      : fill(copy.title, { number });
    const parts = Array.isArray(m.audio) ? m.audio : [m.audio];
    const players =
      parts.length === 1
        ? audio(parts[0])
        : parts.map((src, p) => `<p>${escape(fill(common.noscript.part, { n: p + 1 }))}</p>${audio(src)}`).join("");
    const { recording } = item;
    const year = "year" in recording ? recording.year : undefined;
    const credit = fill(copy.recordingCredit, {
      orchestra: recording.orchestra,
      conductor: recording.conductor,
    });
    return `<li><article>
<h2>${escape(title)}</h2>
<p class="meta">${escape([item.key, item.opus].join(" · "))} · ${escape(copy.composed)} ${escape(item.composed)} · ${escape(copy.premiere)} ${escape(item.premiere)}</p>
<p>${escape(item.blurb)}</p>
${players}
<p class="credit">${escape(copy.recording)}: ${escape(credit)}${year ? `, ${escape(year)}` : ""}. <a href="${escape(m.source)}">${escape(copy.recordingSource)}</a></p>
<p class="credit"><a href="${escape(notesUrl(number))}">${escape(copy.learnMore)}</a></p>
</article></li>`;
  });
  return `<main class="noscript">
<h1>${escape(common.documentTitle.dark)}</h1>
<p>${escape(common.noscript.intro)}</p>
<ol>
${items.join("\n")}
</ol>
</main>`;
};
