import { firstTeamShare, formatDate, lastOfSeason, outcome, percent } from "../lib/data";
import { table } from "../lib/race";
import type { Data, Stop } from "../lib/types";

/** The 13 stops, oldest first. Figures written as words are checked against public/. */
export function buildStory(d: Data): Stop[] {
  const players = [...d.players.values()];
  const named = (name: string) => players.find(p => p.name === name)!;
  const lit = (id: string): Stop["highlight"] => ({ kind: "player", id });
  const season = (n: number) => d.matches.filter(m => m.season === n);
  const wins = (n: number) => season(n).filter(m => outcome(m) === "won").length;
  const goals = (n: number) => season(n).reduce((total, m) => total + m.for, 0);
  const points = (n: number) => d.seasons[n].points;
  /** The points of the best team that isn't City. */
  const rival = (n: number) => {
    const league = d.league[n];
    return table(league, league.matches).find(row => league.teams[row.team] !== "Manchester City")!.points;
  };

  const silva = named("David Silva"), deBruyne = named("De Bruyne"), haaland = named("Haaland"), stones = named("Stones");
  const haalandGoals = season(6).flatMap(m => m.played).filter(a => a.player === haaland.id).reduce((total, a) => total + a.goals, 0);
  const longest = players.reduce((a, b) => b.run.length > a.run.length ? b : a);
  const day = (i: number) => formatDate(d.matches[i].date);
  // Counts back from the last day of 2018/19 to the last match City didn't win.
  const winsToFinish = season(2).length - 1 - season(2).findLastIndex(m => outcome(m) !== "won");

  const stops: Stop[] = [
    {
      match: 0, highlight: null, title: "It starts dark claret",
      text: "13 August 2016, Sunderland at home. It’s Pep’s first league match, so every player on the needle has the darkest yarn.",
    },
    {
      match: lastOfSeason(d, 0), highlight: null, title: "A first year with nothing to show",
      text: `City finish third with ${points(0)} points. Monaco knock them out of the Champions League and Arsenal beat them in the FA Cup semi-final.`,
    },
    {
      match: lastOfSeason(d, 1), highlight: null, title: "The 100-point season",
      text: `City win 2017/18 with ${points(1)} points, ${wins(1)} wins and ${goals(1)} goals, and the League Cup too. The lighter claret is Pep’s second group of players, with Ederson, Walker and Bernardo Silva among them.`,
    },
    {
      match: lastOfSeason(d, 2), highlight: null, title: "Champions by a single point",
      text: `${points(2)} points for City, ${rival(2)} for Liverpool. City win their last ${winsToFinish} league matches to do it, and take the FA Cup and League Cup as well.`,
    },
    {
      match: d.matches.findIndex(m => m.date === "2019-09-21"), highlight: null, title: "Eight against Watford",
      text: `City’s biggest league win under Pep. It isn’t enough: they finish 2019/20 second, ${rival(3) - points(3)} points behind Liverpool.`,
    },
    {
      match: silva.last, highlight: lit(silva.id), title: "David Silva says goodbye",
      text: `His last league match for City, on 26 July 2020. He played ${silva.matches} of them under Pep.`,
    },
    {
      match: lastOfSeason(d, 4), highlight: { kind: "season", n: 0 }, title: "The first team fades",
      text: `By 2020/21, the players from Pep’s first season have just ${percent(firstTeamShare(d, 4))}% of the minutes. City win the league anyway, then lose the Champions League final to Chelsea.`,
    },
    {
      match: lastOfSeason(d, 5), highlight: null, title: "Two down on the last day",
      text: "22 May 2022. Aston Villa lead 2–0 with 15 minutes left. City score three in five minutes and finish a point ahead of Liverpool.",
    },
    {
      match: longest.run.end, highlight: lit(longest.id), title: `${longest.name} never sits down`,
      text: `${longest.name} plays every minute of ${longest.run.length} league matches in a row, from ${day(longest.run.start)} to ${day(longest.run.end)}. No one at Man City had a longer run in these ten seasons.`,
    },
    {
      match: lastOfSeason(d, 6), highlight: lit(haaland.id), title: "Haaland and the Treble",
      text: `He scores ${haalandGoals} league goals in his first season. City win the league, the FA Cup and, at last, the Champions League.`,
    },
    {
      match: lastOfSeason(d, 7), highlight: null, title: "Four in a row",
      text: "City win their last nine league matches to finish two points ahead of Arsenal. No English men’s club had won four league titles in a row before.",
    },
    {
      match: deBruyne.last, highlight: lit(deBruyne.id), title: "De Bruyne’s last match",
      text: `${day(deBruyne.last)}. He leaves with ${deBruyne.matches} league matches and ${deBruyne.goals} goals under Pep. City finish third, their first season without the league title since 2019/20.`,
    },
    {
      match: d.matches.length - 1, highlight: lit(stones.id), title: "One thread runs all the way",
      text: "24 May 2026, Pep’s last match. John Stones played in the first match on this scarf, and he plays in the last. No one else from 2016/17 is still in the team.",
    },
  ];
  return stops.sort((a, b) => a.match - b.match);
}
