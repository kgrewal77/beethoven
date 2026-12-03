# Accessibility Review

_2026-12-03 · reviewed at commit `3251de7`_

## Summary

Structure and behaviour are solid; colour contrast is the main failure, plus a few labelling and motion gaps. Items 1–5 below are quick fixes, mostly using shades of the existing palette.

## Method

- **Automated:** [axe-core](https://github.com/dequelabs/axe-core) 4.x in Chromium, against the intro, Symphony V, concerts, Bio programme and light mode, at 1280×800 (desktop gallery) and 390×844 (phone deck).
- **Manual:** code review of the components and interactions.
- **Not done yet:** screen reader testing (VoiceOver, NVDA, TalkBack) and a full keyboard-only pass. Treat this as a strong first pass, not a full audit.

## What's working

- `lang="en"` set on the page.
- Off-screen deck/gallery pages are `inert` and `aria-hidden`; the page nav marks the current page with `aria-current`.
- Keyboard paging: arrows, Page Up/Down, Space, Home, End.
- `prefers-reduced-motion` respected by page flips, the mode fade, chat line animations and the search spinner.
- No audio without consent (music popup, or pressing play).
- Form inputs labelled; video iframe titled; search spinner announces "Searching" (screen-reader-only text); concert status in an `aria-live="polite"` region.
- Fake chat is `aria-live="off"`, so screen readers aren't flooded.
- Phone bio swap moves keyboard focus to the matching button.
- Mode toggle has a descriptive label ("Switch to light mode") that contains its visible text.

## Findings

| # | Issue | Severity | Where | Fix |
| --- | --- | --- | --- | --- |
| 1 | Colour contrast below 4.5:1 for small text | Serious | See table below | Darker/brighter shades of the same hues |
| 2 | Nav buttons' accessible names don't include the visible numeral | Serious | Page nav, [App.tsx](../src/views/App.tsx) | Name them e.g. "II, Symphony No. 2" |
| 3 | Credit link distinguished by colour only | Serious | Light mode credit, [LightStream.tsx](../src/views/light/LightStream.tsx) | Underline it |
| 4 | Auto-updating chat has no pause; chat area not keyboard-scrollable | Serious | [Chat.tsx](../src/views/light/Chat.tsx) | Pause button; `tabIndex={0}` + label on the scroll area |
| 5 | Content outside landmarks; missing headings | Moderate | Music player, consent popup, light mode | Wrap in labelled regions; add headings |
| 6 | Small tap targets | Minor | Page nav numerals (~28px wide) | Optional: widen to ~40px on phones |

### 1. Colour contrast

WCAG AA needs 4.5:1 for normal text and 3:1 for large text (24px+, or 19px+ bold).

| Text | Colours | Ratio | Notes |
| --- | --- | --- | --- |
| Dark page nav (I–IX, Home, Live, Bio), desktop | `parchment/30` on black | 2.2–2.4:1 | Inactive items |
| Dark page nav, phones | `parchment/50` on black | ~4.4:1 | Just under |
| Bio act labels (Act I/II/III, Prelude) | gold `#c9a227` on parchment `#ece4d4` | 1.9:1 | Gold reads well on ink, not on parchment |
| Light mode blue text | `#2f86c2` on `#faf1dc` / `#f3e4c0` | 3.1–3.5:1 | Headings, viewer count, skill tags, panel labels, links, "Visit channel" |
| Chat usernames | `#4aa3d8`, `#3b9e8f`, `#2f86c2`, `#5a6fd6` on `#f3e4c0` | 2.2–3.6:1 | |
| LIVE badge | white on `#e2504c` | 3.8:1 | |

Suggested direction: a deeper "ink blue" (around `#1f5f8f`) for light mode text, darker username shades, a deeper red for LIVE, ink or a dark umber for the Bio act labels, and `parchment/60` or above for inactive nav items.

### 2. Nav names vs. visible text

The symphony buttons show "II", "III"… but `aria-label` is only "Symphony No. 2"… Voice control users who say "click II" won't match. Include the numeral in the name (WCAG 2.5.3, Label in Name).

### 3. Colour-only link

"Lo-Fi Planet" in the light mode credit differs from the surrounding text only by colour (1.47:1 against it). Add an underline (WCAG 1.4.1, Use of Color).

### 4. Fake chat motion and scrolling

- New messages arrive and auto-scroll indefinitely with no way to stop them (WCAG 2.2.2, Pause, Stop, Hide). Add a pause/resume button in the chat header. Pausing could also stop auto-scroll so people can read back.
- On phones the chat list scrolls but can't be focused by keyboard. Make it focusable with a label.

### 5. Landmarks and headings

- The music player bar and the consent popup sit outside any landmark. Wrap the player in a labelled region ("Music player"). Make the popup a labelled, non-modal dialog, or give it a region.
- Light mode has no `h1`: "Beethoven" is a `<p>`. Make it the page heading, or add a visually hidden one ("Beethoven's Beats").
- Dark mode's only `h1` is the intro headline. Symphony titles are `h2`, which is fine, but when the intro is off-screen (inert) no `h1` remains reachable. Consider a visually hidden site `h1`.

### 6. Tap targets

Nav numerals are about 28px wide. That passes AA (24px minimum), but they're fiddly on phones; ~40px would be more comfortable.

## Next steps

- [x] 1. Contrast: adjust the shades above
- [x] 2. Nav accessible names include the numeral
- [x] 3. Underline the credit link
- [x] 4. Chat pause button and keyboard-scrollable list
- [x] 5. Landmarks for player and popup; headings for light mode and dark mode
- [x] 6. (Optional) larger nav tap targets on phones
- [ ] Screen reader pass (VoiceOver on iOS, TalkBack on Android, NVDA on Windows)
- [ ] Keyboard-only pass through both modes
- [x] Re-run axe after fixes

### Re-run after fixes

axe-core 4.x, same pages and viewports: no violations in site code. The remaining ones are inside the embedded YouTube player (`aria-level` on a link, `aria-label` on a plain div, an unnamed avatar button), which we can't change.
