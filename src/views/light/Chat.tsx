import { useEffect, useMemo, useRef, useState } from "react";
import { makeMessage, makeReaction, makeUsers, type ChatUser } from "../../helpers/chatData.ts";
import { createRng, seedFromUrl } from "../../helpers/rng.ts";
import styles from "./LightStream.module.css";
import { content, format } from "../../helpers/content.ts";

const copy = content.chat;

type Line = { id: number; user: ChatUser; text: string };

// Oldest lines drop off past this (plenty for even very tall screens).
const MAX_LINES = 1000;
const PREFILL = 12;
const YOU: ChatUser = { name: copy.you, color: "#b3302b" };
// Chat reacts when the visitor wrote over half of the latest lines (~one screen).
const RECENT = 20;

const youDominate = (lines: Line[]) => {
  const recent = lines.slice(-RECENT);
  return recent.filter((l) => l.user === YOU).length > recent.length / 2;
};

// Unique keys for chat lines (module-level so it survives remounts).
let nextId = 0;
const newLine = (user: ChatUser, text: string): Line => ({ id: nextId++, user, text });

/** Fake live chat: canned messages from seeded random users, at random intervals. */
const Chat = () => {
  const rng = useMemo(() => createRng(seedFromUrl()), []);
  const users = useMemo(() => makeUsers(rng, 30), [rng]);

  const [lines, setLines] = useState<Line[]>(() =>
    Array.from({ length: PREFILL }, () =>
      newLine(rng.pick(users), makeMessage(rng, users)),
    ),
  );
  const [viewers, setViewers] = useState(() => Math.floor(rng.between(90, 240)));
  const [draft, setDraft] = useState("");
  // Pause stops new bot lines, the viewer drift and auto-scroll (WCAG 2.2.2).
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(paused);
  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);
  const listRef = useRef<HTMLDivElement>(null);

  // Mirror for timers, which need the latest lines without re-subscribing.
  const linesRef = useRef(lines);
  useEffect(() => {
    linesRef.current = lines;
  }, [lines]);

  const push = (line: Line) =>
    setLines((ls) => [...ls, line].slice(-MAX_LINES));

  // A bot line: a reaction to the visitor if they're dominating, else small talk.
  const botLine = () =>
    newLine(
      rng.pick(users),
      youDominate(linesRef.current) && rng.chance(0.7)
        ? makeReaction(rng)
        : makeMessage(rng, users),
    );

  // Next message in 0.8–4 s; now and then a burst of 3–6.
  useEffect(() => {
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const later = (fn: () => void, ms: number) => {
      const t = setTimeout(() => {
        timers.delete(t);
        fn();
      }, ms);
      timers.add(t);
    };
    const tick = () => {
      if (pausedRef.current) {
        later(tick, rng.between(800, 4000));
        return;
      }
      const burst = rng.chance(0.12) ? Math.floor(rng.between(3, 7)) : 1;
      for (let i = 0; i < burst; i++) {
        later(() => push(botLine()), i * 250);
      }
      later(tick, rng.between(800, 4000));
    };
    later(tick, rng.between(800, 4000));
    const drift = setInterval(() => {
      if (pausedRef.current) return;
      setViewers((v) => Math.max(1, v + Math.round(rng.between(-3, 3))));
    }, 3000);
    return () => {
      timers.forEach(clearTimeout);
      clearInterval(drift);
    };
    // rng/users are stable for the component's life.
  }, [rng, users]); // eslint-disable-line react-hooks/exhaustive-deps

  // Stick to the newest message, unless paused (so people can read back).
  // The visitor's own message always scrolls into view.
  useEffect(() => {
    const el = listRef.current;
    if (el && (!pausedRef.current || lines.at(-1)?.user === YOU)) {
      el.scrollTop = el.scrollHeight;
    }
  }, [lines]);

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    setDraft("");
    if (!text) return;
    const next = [...linesRef.current, newLine(YOU, text)].slice(-MAX_LINES);
    setLines(next);
    // Crossing the line gets a quick reply, not just a reaction on the next tick.
    if (youDominate(next)) {
      setTimeout(() => push(newLine(rng.pick(users), makeReaction(rng))), rng.between(400, 1200));
    }
  };

  return (
    <aside className={`${styles.pixel} ${styles.chat}`} aria-label={copy.heading}>
      <div className={styles.chatHead}>
        <span>{copy.heading}</span>
        <span className={styles.chatHeadRight}>
          <span className={styles.viewers} aria-label={format(copy.viewers, { count: viewers })}>
            {viewers}
          </span>
          <button
            type="button"
            className={styles.pause}
            aria-pressed={paused}
            onClick={() => setPaused((p) => !p)}
          >
            {paused ? copy.resume : copy.pause}
          </button>
        </span>
      </div>
      <div
        ref={listRef}
        className={styles.lines}
        aria-live="off"
        role="region"
        aria-label={copy.messagesLabel}
        tabIndex={0}
      >
        {lines.map((l) => (
          <div key={l.id} className={styles.line}>
            <b style={{ color: l.user.color }}>{l.user.name}:</b> {l.text}
          </div>
        ))}
      </div>
      <form className={styles.chatInput} onSubmit={send}>
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={copy.inputPlaceholder}
          aria-label={copy.inputLabel}
          autoComplete="off"
          maxLength={200}
        />
        <button>{copy.send}</button>
      </form>
    </aside>
  );
};

export default Chat;
