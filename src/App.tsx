import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { loadData, loadFile, slugify } from "./lib/data";
import { useRedraw } from "./lib/hooks";
import { PlayerPage } from "./pages/PlayerPage";
import { PlayersPage } from "./pages/PlayersPage";
import { RacePage } from "./pages/RacePage";
import { drawTitle } from "./lib/scarf";
import { ScarfPage } from "./pages/ScarfPage";
import { SeasonPage, SeasonsPage } from "./pages/SeasonPage";
import type { Data, LeagueSeason } from "./lib/types";

interface ScarfRoute { page: "scarf"; players: string; match: number | null }
type Route =
  | ScarfRoute
  | { page: "seasons" | "players" }
  | { page: "season" | "race"; season: string } // "2017/18"
  | { page: "player"; slug: string };

const SCARF: ScarfRoute = { page: "scarf", players: "", match: null };

/** The page an address asks for. README.md lists the addresses. */
function readRoute(): Route {
  const hash = location.hash.slice(1).toLowerCase();
  if (hash === "" || hash === "man-city") return SCARF;
  if (hash === "seasons" || hash === "players") return { page: hash };
  if (hash === "title-race") return { page: "race", season: "" };

  const [, kind, rest] = hash.match(/^(title-race|season|player|match)-(.+)$/) ?? [];
  if (kind === "title-race") return { page: "race", season: rest.replace("-", "/") };
  if (kind === "season") return { page: "season", season: rest.replace("-", "/") };
  if (kind === "player") return { page: "player", slug: rest };
  if (kind === "match") {
    const match = Number(rest) - 1;
    return { ...SCARF, match: Number.isInteger(match) && match >= 0 && match < 380 ? match : null };
  }
  // ScarfPage ignores names it doesn't know, so any other address shows the whole scarf.
  return { ...SCARF, players: hash };
}

const findSeason = (data: Data, name: string) => data.seasons.findIndex(s => s.name === name);
const findPlayer = (data: Data, slug: string) => [...data.players.values()].find(p => p.slug === slug);

/** An address can name a season or player that isn't there. Show the scarf instead. */
function checkRoute(route: Route, data: Data): Route {
  if (route.page === "season" && findSeason(data, route.season) < 0) return SCARF;
  if (route.page === "player" && !findPlayer(data, route.slug)) return SCARF;
  return route;
}

export function App() {
  const [route, setRoute] = useState(readRoute);
  const [moved, setMoved] = useState(false);

  useEffect(() => {
    const read = () => { setRoute(readRoute()); setMoved(true); };
    addEventListener("hashchange", read);
    return () => removeEventListener("hashchange", read);
  }, []);

  return <>
    {route.page === "race" ? <Race season={route.season} moved={moved} /> : <City asked={route} moved={moved} />}
    <Footer />
  </>;
}

const loadLeague = () => loadFile<LeagueSeason[]>("results.json");

/** The title race needs only the results, so it doesn't wait for the rest. */
function Race({ season, moved }: { season: string; moved: boolean }) {
  const league = useLoaded(loadLeague);
  return <>
    <Title {...TITLES.race} moved={moved} />
    <Menu page="race" />
    {league.data ? <RacePage seasons={league.data} season={season} /> : <Status {...league} what="3,800 results" />}
  </>;
}

/** Every other page. */
function City({ asked, moved }: { asked: Route; moved: boolean }) {
  const loaded = useLoaded(loadData), { data } = loaded;
  const route = data ? checkRoute(asked, data) : asked;
  const title = titleOf(route, data);
  return <>
    {title && <Title key={title.text} {...title} moved={moved} />}
    <Menu page={route.page} />
    {data ? <Page data={data} route={route} /> : <Status {...loaded} what={route.page === "scarf" ? "380 matches" : "ten seasons"} />}
  </>;
}

function Page({ data, route }: { data: Data; route: Route }) {
  switch (route.page) {
    case "seasons": return <SeasonsPage data={data} />;
    case "players": return <PlayersPage data={data} />;
    case "season": return <SeasonPage key={route.season} data={data} n={findSeason(data, route.season)} />;
    case "player": return <PlayerPage data={data} player={findPlayer(data, route.slug)!} />;
    case "scarf": return <ScarfPage data={data} players={route.players} start={route.match} />;
    case "race": return null; // Race shows it
  }
}

/** text is for the browser tab and screen readers. narrow and wide are the knitted lines on phones and larger screens. */
interface TitleText { text: string; narrow: string[]; wide: string[] }

const TITLES = {
  scarf: { text: "Every Minute Under Pep", narrow: ["EVERY", "MINUTE", "UNDER", "PEP"], wide: ["EVERY MINUTE", "UNDER PEP"] },
  seasons: { text: "City’s Ten Seasons", narrow: ["TEN", "SEASONS"], wide: ["TEN SEASONS"] },
  players: { text: "City’s Players Under Pep", narrow: ["PLAYERS"], wide: ["THE PLAYERS"] },
  race: { text: "Title Race What-If", narrow: ["TITLE", "RACE"], wide: ["TITLE RACE"] },
} satisfies Record<string, TitleText>;

/** Null while the data that holds the season's or player's name is loading. */
function titleOf(route: Route, data: Data | null): TitleText | null {
  if (route.page === "season") {
    return data && { text: `City’s ${route.season}`, narrow: [route.season], wide: [route.season] };
  }
  if (route.page !== "player") return TITLES[route.page];
  if (!data) return null;
  const { name } = findPlayer(data, route.slug)!;
  const words = slugify(name).toUpperCase().split("-"); // the knitted alphabet has no accents
  return { text: name, narrow: words, wide: [words.join(" ")] };
}

function Title({ text, narrow, wide, moved }: TitleText & { moved: boolean }) {
  const box = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), heading = useRef<HTMLHeadingElement>(null);
  const lines = useMemo(() => ({ narrow, wide }), [text]); // so following a player doesn't redraw the title
  useRedraw(box, useCallback(width => drawTitle(canvas.current!, width, lines), [lines]));

  // A new page starts at the top, with its heading read out. In a layout effect, so the page below can then scroll to a match.
  useLayoutEffect(() => {
    document.title = text;
    if (!moved) return;
    scrollTo({ top: 0, behavior: "instant" });
    // The menu that chose this page may still be in use, and needs the next key.
    if (!document.activeElement?.matches("select")) heading.current!.focus({ preventScroll: true });
  }, [text]);

  return <header ref={box}>
    <h1 className="sr" ref={heading} tabIndex={-1}>{text}</h1>
    <canvas ref={canvas} aria-hidden="true" />
  </header>;
}

const MENU: { href: string; label: string; pages: Route["page"][] }[] = [
  { href: "#man-city", label: "Scarf", pages: ["scarf"] },
  { href: "#seasons", label: "Seasons", pages: ["seasons", "season"] },
  { href: "#players", label: "Players", pages: ["players", "player"] },
  { href: "#title-race", label: "Title race", pages: ["race"] },
];

function Menu({ page }: { page: Route["page"] }) {
  return <nav className="menu" aria-label="Pages">
    <div className="wrap">
      {MENU.map(({ href, label, pages }) =>
        <a key={href} href={href} aria-current={pages.includes(page) ? "page" : undefined}>{label}</a>)}
    </div>
  </nav>;
}

function useLoaded<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);
  const retried = useRef(false);
  const run = useCallback(() => {
    setFailed(false);
    load().then(setData, () => setFailed(true));
  }, [load]);
  useEffect(run, [run]);

  // "Try again" had the focus and has now gone. On a first load, focus stays where the browser put it.
  useEffect(() => {
    if (!data || !retried.current || document.activeElement !== document.body) return;
    document.querySelector("h1")!.focus({ preventScroll: true });
  }, [data]);

  return { data, failed, retry: () => { retried.current = true; run(); } };
}

function Status({ failed, retry, what }: { failed: boolean; retry: () => void; what: string }) {
  const message = useRef<HTMLParagraphElement>(null);
  const tryAgain = () => { message.current!.focus(); retry(); }; // the button goes away, so keep the keyboard's place
  return <main className="wrap status">
    <p role="status" ref={message} tabIndex={-1}>
      {failed ? <>The data didn’t load. <button className="plain" onClick={tryAgain}>Try again</button></> : `Loading ${what}…`}
    </p>
  </main>;
}

function Footer() {
  return <footer>
    <div className="wrap">
      <p><strong>A fan project. Not connected with Manchester City or the Premier League.</strong></p>
      <p>
        13 August 2016 to 24 May 2026. The scarf is league matches only. Cups and Europe have results, and each player’s
        matches and goals.
      </p>
      <p>
        Results from <a href="https://github.com/openfootball">openfootball</a>, with missing cup matches filled in from
        Wikipedia and match reports. Minutes, goals and assists from Vaastav Anand’s{" "}
        <a href="https://github.com/vaastav/Fantasy-Premier-League">Fantasy-Premier-League</a>, which collects them from the
        Premier League’s fantasy game. Players’ positions, countries, transfers, fees and cup totals from{" "}
        <a href="https://en.wikipedia.org/wiki/2025%E2%80%9326_Manchester_City_F.C._season">Wikipedia’s Manchester City season
        pages</a>, under <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>. Most birth dates and places
        from openfootball. A few goals and assists may differ from the official record.
      </p>
    </div>
  </footer>;
}
