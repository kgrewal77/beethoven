# Light Mode: Pixel Stream — Design Doc

_2026-12-02_

## Summary

Light mode is a second site, not a recolour. Toggling it swaps the dark, long-scroll Beethoven gallery for a single-screen, pixel-art live-stream page: a looped lofi Beethoven video, a fake chat scrolling beside it, and credit to the source channel.

The dark site stays as it is. The toggle sits top right on both modes, styled for the mode it leads to, so the switch itself previews the other world.

Mockup: [light-mode-mockup.html](light-mode-mockup.html) (open in a browser; chat runs live).

## Goals and non-goals

**Goals**

- A light mode with its own layout, not the dark layout in light colours.
- One screen, no page scroll: everything fits the viewport.
- A believable, playful "live stream" feel from a looped video and generated chat.
- Clear credit and a link to the video's channel.
- A one-click toggle, top right, in both modes.

**Non-goals**

- No real chat, accounts or backend. Messages are canned and generated in the browser.
- No use of any streaming platform's name, logo or branding. The layout borrows the genre (video + chat), not a brand.
- No change to dark mode's content or behaviour beyond adding the toggle.

## Requirements

| Area | Requirement |
| --- | --- |
| Toggle | Fixed button, top-right corner, above all content in both modes. |
| Toggle (dark mode) | Shows "Light mode", styled in light-mode colours and pixel style. |
| Toggle (light mode) | Shows "Dark mode", styled in dark-mode colours (ink, parchment, gold, serif). |
| Toggle behaviour | One click swaps the whole layout. Choice persists across visits. |
| Layout | Single viewport, no page scroll. Chat column left, stage right. |
| Chat | Scrolls inside its own column. New messages appear at random intervals; oldest trimmed. |
| Chat RNG | Seeded generator picks usernames, messages and timing from canned lists. |
| Video | Top half of the right column. Embeds the [lofi Beethoven video](https://www.youtube.com/watch?v=x4AR7BuYwgQ), autoplay muted, looped. |
| Credit | Under the video: video title, channel name, link to the channel. |
| Extra text | Below the credit. Copy TBD (placeholder: a short "about this stream" blurb). |
| Palette | White minimalist; light blue primary; a little purple as a minor accent. |
| Audio | Dark mode's audio player pauses on entering light mode, so two sources never play at once. |

## Visual design

Warm parchment with chunky pixel edges: hard 2–4 px borders, stepped corners, offset block shadows, no blur or gradients.

| Token | Hex | Use |
| --- | --- | --- |
| `--color-snow` | #FAF1DC | Page background (warm butter-parchment) |
| `--color-mist` | #F3E4C0 | Panels, chat background |
| `--color-sky` | #7EC8F2 | Primary accent: borders, LIVE badge, links |
| `--color-sky-deep` | #2F86C2 | Text on light blue, hover states |
| `--color-slate` | #2B3440 | Body text |
| `--color-lilac` | #B9A6E8 | Minor accent only: a few usernames, one badge |

- **Type:** a pixel font for headings, badges and usernames (e.g. Press Start 2P or Silkscreen, self-hosted via `@fontsource` like the current fonts); Inter for chat body text so it stays readable.
- **Pixel effects:** `image-rendering: pixelated` on sprites, `box-shadow: 4px 4px 0` for block shadows, stepped corners via `clip-path`.
- **Motion:** new chat lines slide in over 150 ms; respect `prefers-reduced-motion`.

## Layout

```
+------------------------------------------------------------------+
|                                                   [ Dark mode ]  |
+------------------+-----------------------------------------------+
| STREAM CHAT  ●128|                                               |
|------------------|                                               |
| sleepy_sonata42: |            VIDEO (16:9, looped)               |
|   this slaps     |            top half of right column           |
| moonlit_owl:     |                                               |
|   studying 4 hrs |                                               |
| ...              +-----------------------------------------------+
| (auto-scrolls)   |  ● LIVE  Lofi Beethoven            [Channel ↗]|
|                  |  Video by <channel>  · credit line            |
|                  |-----------------------------------------------|
|                  |  About this stream (text TBD)                 |
|------------------|                                               |
| [ Say something ]|                                               |
+------------------+-----------------------------------------------+
```

Under 768 px wide: video on top, chat fills the rest, still one screen.

## Technical design

A `mode` state at the top of `App.tsx` picks between the existing dark tree and a new `<LightStream />` tree. The two share nothing but the toggle.

**State and persistence**

- New hook `src/useMode.ts`: returns `[mode, toggle]`, reads/writes `localStorage["mode"]`, defaults to `"dark"`.
- Sets `document.documentElement.dataset.mode` so CSS and the `<body>` background follow.
- On switch to light: call a new `pause()` on `AudioPlayerHandle`. Dark mode's `AudioPlayer` and deck/gallery unmount entirely in light mode.

**New files**

| File | Role |
| --- | --- |
| `src/useMode.ts` | Mode state, persistence, `data-mode` attribute |
| `src/ModeToggle.tsx` | Fixed top-right button; renders the *other* mode's style |
| `src/light/LightStream.tsx` | One-screen grid: chat left, stage right |
| `src/light/Chat.tsx` | Message list, auto-scroll to newest, caps at ~80 lines |
| `src/light/StreamPlayer.tsx` | YouTube iframe, top half of right column |
| `src/light/StreamInfo.tsx` | Credit, channel link, TBD text |
| `src/light/chatData.ts` | Canned usernames, message templates, emote tokens |
| `src/light/rng.ts` | Seeded PRNG (mulberry32) + `pick`, `between` helpers |
| `src/light/light.css` | Palette tokens, pixel borders and shadows |

**Chat RNG**

- Seed from `Date.now()` on mount (or `?seed=123` for repeatable demos and tests).
- Username = `adjective + noun + optional 2-digit number` from canned lists, e.g. `sleepy_sonata42`. Colour picked per user from the palette, fixed for that user.
- Message = a canned line, optionally with a `{piece}` or `{user}` slot filled from lists.
- Timing: next message in 0.8–4 s; occasional 3–6 message "burst" to feel live.
- Pre-fill ~12 messages on mount so the chat never starts empty.
- A fake viewer count drifts ±3 around a seeded base.

**Video embed**

- `https://www.youtube-nocookie.com/embed/x4AR7BuYwgQ?autoplay=1&mute=1&loop=1&playlist=x4AR7BuYwgQ&controls=1&rel=0&enablejsapi=1` (`loop` needs `playlist` set to the same id; controls shown so visitors can unmute).
- Browsers block unmuted autoplay, so it starts muted with a pixel "click for sound" button that unmutes via the IFrame API `postMessage`.
- `aspect-ratio: 16/9` inside a box capped at 50% of viewport height.

**Layout CSS**

- Grid `grid-template-columns: minmax(280px, 26%) 1fr`, `height: 100dvh`, `overflow: hidden`.
- Right column: `grid-template-rows: 50% auto 1fr` (video, credit, TBD text).

## Implementation plan

Five small steps, each shippable on its own behind the toggle.

1. **Mode plumbing.** Add `useMode`, `ModeToggle`, and the `mode` switch in `App.tsx`. Light mode renders an empty placeholder. Add `pause()` to `AudioPlayerHandle`.
2. **Light shell and palette.** Add `light.css` tokens, the pixel font, and the one-screen grid with empty chat and stage panels. Check no scroll at 1280×720, 1920×1080 and 390×844.
3. **Video and credit.** `StreamPlayer` with muted, looped autoplay and a sound button; `StreamInfo` with credit, channel link and placeholder text.
4. **Chat.** `rng.ts`, `chatData.ts` (~40 username parts, ~60 messages), then `Chat.tsx` with timer, bursts, pre-fill, auto-scroll and the line cap.
5. **Polish.** Toggle styles for both modes, reduced-motion, keyboard focus states, `aria-live="off"` on chat so screen readers aren't flooded, lint and build.

**Done when:** the toggle flips modes both ways and persists; light mode never scrolls; chat runs indefinitely without growing memory; only one audio source plays at a time.

## Risks and open questions

- **Embedding rights:** confirm the channel allows embedding; if embedding is disabled the player shows an error. Fallback: a pixel "stream offline" card with the link.
- **Autoplay:** sound needs a user click; muted autoplay is the only reliable start.
- **Privacy:** embedded via `youtube-nocookie.com`; YouTube may still set cookies or show ads once play is pressed (noted in the site's privacy text).
- **Flash on load:** read `localStorage` in an inline script in `index.html` to set `data-mode` before React mounts, so light-mode users don't see a dark flash.
- **Open:** final TBD text under the credit; exact channel name/URL for the credit; whether the fake chat input does anything (e.g. echoes your message once).
