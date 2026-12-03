import type { Ref } from "react";

const GITHUB_URL = "https://github.com/kgrewal77";
const LINKEDIN_URL = "https://linkedin.com/in/kabir-grewal-9b8b8a10a";

type Props = {
  /** "sheet": full-screen mobile deck page. "card": desktop gallery card. */
  variant: "sheet" | "card";
  /** The scrolling area, so the deck/gallery lets it scroll before flipping. */
  scrollRef?: Ref<HTMLDivElement>;
};

const acts = [
  {
    act: "Act III",
    title: "Senior Software Engineer / Team Lead",
    where: "CVS Aetna · Denver",
    when: "2021 – present",
    note: "Leads a healthcare search and enrollment platform through a major Medicaid launch: micro frontends, CI/CD, accessibility, and mentoring.",
    now: true,
  },
  {
    act: "Act II",
    title: "Senior Analyst",
    where: "Deloitte · Denver",
    when: "2019 – 2021",
    note: "Data pipelines and reporting that turned enterprise noise into signal for hardware test results.",
  },
  {
    act: "Act I",
    title: "Co-op Placement",
    where: "Bank of America, CGI, Bonfire, Viryl Technologies · Toronto",
    when: "2014 – 2019",
    note: "Startups to large banks: new stacks, short cycles, real features.",
  },
  {
    act: "Prelude",
    title: "Computer Science, minor in Political Science",
    where: "Waterloo",
    when: "2019",
  },
] as const;

const orchestra = [
  { section: "Strings", players: "React · TypeScript · Redux Toolkit" },
  { section: "Brass", players: "Node.js · GraphQL · REST · Python · SQL" },
  { section: "Percussion", players: "AWS · Docker · CI/CD · GitHub Actions" },
  {
    section: "Woodwinds",
    players: "Playwright · Jest/RTL · A11y · Micro Frontends",
  },
  {
    section: "Conducting",
    players: "Planning · Mentoring · Hiring · Cross-team coordination",
  },
] as const;

/** A gold ornament between sections: rule, diamond, rule. */
const Ornament = () => (
  <div aria-hidden className="my-5 flex items-center gap-3 text-gold">
    <span className="h-px flex-1 bg-gold/50" />
    <span className="text-[10px]">◆</span>
    <span className="h-px flex-1 bg-gold/50" />
  </div>
);

const SmallCaps = ({ children }: { children: React.ReactNode }) => (
  <p className="font-sans text-[10px] uppercase tracking-[0.35em] text-ink/60">
    {children}
  </p>
);

/** Last page of the dark site: the engineer's profile as a theatre programme. */
const Playbill = ({ variant, scrollRef }: Props) => {
  const shape =
    variant === "card"
      ? "rounded-[2rem] border border-parchment/10 shadow-[0_30px_80px_rgba(0,0,0,0.6)]"
      : "rounded-b-[2rem] shadow-[0_24px_60px_rgba(0,0,0,0.6)]";

  return (
    <section
      aria-label="Programme: Kabir Grewal"
      className={`relative h-full overflow-hidden bg-ink ${shape}`}
    >
      <div
        ref={scrollRef}
        className={`flex h-full flex-col overflow-y-auto overscroll-contain px-4 md:px-10 ${
          variant === "card" ? "py-8" : "pt-20 pb-44 md:pb-32"
        }`}
        style={{ touchAction: "pan-y" }}
      >
        {/* The programme: parchment paper, double gold frame */}
        {/* my-auto: vertically centred when it fits, top-aligned (and
            scrollable) when it doesn't. */}
        <article className="mx-auto my-auto w-full max-w-5xl shrink-0 bg-parchment p-2 text-ink shadow-[0_20px_60px_rgba(0,0,0,0.5)]">
          <div className="border border-gold p-1">
            <div className="grid border-2 border-gold md:grid-cols-2">
              {/* Cover */}
              <div className="flex flex-col items-center justify-center px-6 py-8 text-center md:border-r md:border-gold/60 md:px-10 md:py-12">
                <SmallCaps>2026-27 Season</SmallCaps>
                <Ornament />
                <p className="font-serif text-lg italic text-ink/70">
                  presenting
                </p>
                <h2 className="mt-2 font-serif text-5xl leading-none font-semibold md:text-7xl">
                  Kabir Grewal
                </h2>
                <p className="mt-4 font-serif text-lg italic text-ink/70">as</p>
                <p className="mt-2 font-serif text-2xl md:text-3xl">
                  Senior Software Engineer
                </p>
                <p className="mt-3 font-sans text-xs uppercase tracking-[0.25em] text-ink/60">
                  Since 2014
                </p>
                <Ornament />
                <p className="max-w-sm font-serif text-base leading-relaxed text-ink/80">
                  Technical lead shipping production systems in regulated,
                  high-velocity environments. Simplifies architecture, mentors
                  engineers, and carries work from requirements to production.
                </p>
                <p className="mt-6 font-sans text-[11px] uppercase tracking-[0.25em] text-ink/60">
                  Denver, Colorado · Open to remote or relocation
                </p>
                <nav aria-label="Profiles" className="mt-6 flex gap-3">
                  <a
                    href={GITHUB_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="border border-ink px-4 py-2 font-sans text-xs uppercase tracking-widest transition-colors hover:bg-ink hover:text-gold"
                  >
                    GitHub ↗
                  </a>
                  <a
                    href={LINKEDIN_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="border border-ink px-4 py-2 font-sans text-xs uppercase tracking-widest transition-colors hover:bg-ink hover:text-gold"
                  >
                    LinkedIn ↗
                  </a>
                </nav>
              </div>

              {/* Inside: the acts (education as the Prelude), the orchestra */}
              <div className="border-t border-gold/60 px-6 py-8 md:border-t-0 md:px-10 md:py-12">
                <SmallCaps>Movements</SmallCaps>
                <ol className="mt-4 space-y-5">
                  {acts.map((a) => (
                    <li key={a.act}>
                      <div className="flex items-baseline justify-between gap-4">
                        <p className="font-serif text-xl font-semibold">
                          <span className="mr-2 text-gold">{a.act}</span>
                          {a.title}
                        </p>
                        <p className="shrink-0 font-sans text-xs text-ink/60">
                          {a.when}
                        </p>
                      </div>
                      <p className="mt-0.5 font-sans text-xs uppercase tracking-widest text-ink/60">
                        {a.where}
                        {"now" in a && (
                          <span className="ml-2 bg-ink px-1.5 py-0.5 text-[9px] text-gold">
                            Now playing
                          </span>
                        )}
                      </p>
                      {"note" in a && (
                        <p className="mt-1.5 font-serif text-base leading-snug text-ink/80">
                          {a.note}
                        </p>
                      )}
                    </li>
                  ))}
                </ol>

                <Ornament />

                <SmallCaps>The Orchestra</SmallCaps>
                <dl className="mt-3 space-y-1.5">
                  {orchestra.map((o) => (
                    <div
                      key={o.section}
                      className="flex items-baseline gap-2 font-serif text-base"
                    >
                      <dt className="shrink-0 italic">{o.section}</dt>
                      <span
                        aria-hidden
                        className="min-w-4 flex-1 border-b border-dotted border-ink/40"
                      />
                      <dd className="text-right text-ink/80">{o.players}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>
          </div>
        </article>
      </div>

      <div
        aria-hidden
        className="page-shade pointer-events-none absolute inset-0 bg-black"
      />
    </section>
  );
};

export default Playbill;
