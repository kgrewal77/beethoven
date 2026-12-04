import { content, format } from "../../helpers/content.ts";
import {
  CONCERTS_PAGE,
  INTRO_PAGE,
  pageLink,
  PLAYBILL_PAGE,
  symphonyPage,
} from "../../helpers/pages.ts";
import { symphonies, symphonyTitle } from "../../helpers/symphonies.ts";

const copy = content.common.nav;

const tone = (here: boolean) =>
  here ? "text-gold" : "text-parchment/60 hover:text-parchment/90";

type Props = { current: number; goTo: (page: number) => void };

/**
 * Page links: a row across the bottom (just above the player) on phones, a
 * column down the right edge from tablet width up.
 */
const PageNav = ({ current, goTo }: Props) => (
  <nav
    aria-label={copy.label}
    className="fixed inset-x-0 bottom-[4.9rem] z-50 mx-auto flex w-fit max-w-[calc(100vw-1rem)] flex-wrap items-center justify-center rounded-2xl bg-black/50 px-2 backdrop-blur-sm md:max-w-none md:flex-nowrap md:inset-x-auto md:top-1/2 md:right-4 md:bottom-auto md:-translate-y-1/2 md:flex-col md:items-end md:gap-3 md:rounded-none md:bg-transparent md:px-0 md:backdrop-blur-none"
  >
    <a
      {...pageLink(INTRO_PAGE, goTo)}
      aria-current={current === INTRO_PAGE ? "page" : undefined}
      className={`mr-1 border-r border-parchment/15 py-2 pr-3 pl-2 font-sans text-[10px] uppercase tracking-widest transition-colors md:mr-0 md:mb-2 md:border-r-0 md:p-0 ${tone(current === INTRO_PAGE)}`}
    >
      {copy.home}
    </a>
    {symphonies.map((s, i) => {
      const page = symphonyPage(i);
      return (
        <a
          key={s.number}
          {...pageLink(page, goTo)}
          aria-label={format(copy.symphonyLabel, {
            numeral: s.numeral,
            title: symphonyTitle(s),
          })}
          aria-current={page === current ? "page" : undefined}
          title={symphonyTitle(s)}
          className={`min-w-10 shrink-0 px-1 py-2 font-serif text-sm transition-colors md:min-w-0 md:p-0 ${tone(page === current)}`}
        >
          {s.numeral}
        </a>
      );
    })}
    <a
      {...pageLink(CONCERTS_PAGE, goTo)}
      aria-current={current === CONCERTS_PAGE ? "page" : undefined}
      className={`ml-1 border-l border-parchment/15 py-2 pl-3 pr-2 font-sans text-[10px] uppercase tracking-widest transition-colors md:mt-2 md:ml-0 md:border-l-0 md:p-0 ${tone(current === CONCERTS_PAGE)}`}
    >
      {copy.live}
    </a>
    <a
      {...pageLink(PLAYBILL_PAGE, goTo)}
      aria-current={current === PLAYBILL_PAGE ? "page" : undefined}
      aria-label={copy.bioLabel}
      className={`py-2 pl-1 pr-2 font-sans text-[10px] uppercase tracking-widest transition-colors md:p-0 ${tone(current === PLAYBILL_PAGE)}`}
    >
      {copy.bio}
    </a>
  </nav>
);

export default PageNav;
