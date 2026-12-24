"""Makes cups.json: every Man City match outside the league under Pep Guardiola, 2016/17 to 2025/26. Results only: cup_players.py adds who played.
Most come from openfootball (public domain). EXTRA holds the ones it lacks, checked against Wikipedia, 11v11 and match reports.
Run from the main folder: python3 scripts/cups.py"""
import json, os, re, urllib.request
RAW = "https://raw.githubusercontent.com/openfootball"
SEASONS = [f"{y}-{str(y + 1)[2:]}" for y in range(2016, 2026)]
MONTHS = {m: i + 1 for i, m in enumerate("Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split())}
ROUNDS = {"Round 3": "Third round", "Round 4": "Fourth round", "Quarterfinals": "Quarter-final", "Semifinals": "Semi-final", "Final": "Final"}
NAMES = {"Bor. Mönchengladbach": "Mönchengladbach", "Celtic FC": "Celtic", "FC Barcelona": "Barcelona", "AS Monaco": "Monaco", "AS Monaco FC": "Monaco", "SSC Napoli": "Napoli",
         "FC Basel 1893": "Basel", "Liverpool FC": "Liverpool", "Olympique Lyonnais": "Lyon", "1899 Hoffenheim": "Hoffenheim", "FC Schalke 04": "Schalke", "Fulham FC": "Fulham", "Burnley FC": "Burnley",
         "Watford FC": "Watford", "Southampton FC": "Southampton", "Port Vale FC": "Port Vale", "Arsenal FC": "Arsenal", "FC Porto": "Porto", "Olympique Marseille": "Marseille", "Olympiakos Piraeus": "Olympiacos",
         "Chelsea FC": "Chelsea", "AFC Bournemouth": "Bournemouth", "Everton FC": "Everton", "Club Brugge KV": "Club Brugge", "Sporting CP": "Sporting", "Sporting Clube de Portugal": "Sporting", "FC København": "Copenhagen",
         "Bayern München": "Bayern Munich", "FK Crvena Zvezda": "Red Star Belgrade", "BSC Young Boys": "Young Boys", "Real Madrid CF": "Real Madrid", "FC Internazionale Milano": "Inter", "ŠK Slovan Bratislava": "Slovan Bratislava",
         "AC Sparta Praha": "Sparta Prague", "Feyenoord Rotterdam": "Feyenoord", "Juventus FC": "Juventus", "Paris Saint-Germain FC": "Paris Saint-Germain", "Villarreal CF": "Villarreal", "Bayer 04 Leverkusen": "Leverkusen",
         "FK Bodø/Glimt": "Bodø/Glimt", "Galatasaray SK": "Galatasaray", "Sevilla FC": "Sevilla"}
# season, competition, round, date, venue (H, A or N), opponent, City's goals, theirs, extra time, penalties
EXTRA = [
    (0, "cl", "Play-off", "2016-08-16", "A", "Steaua București", 5, 0), (0, "cl", "Play-off", "2016-08-24", "H", "Steaua București", 1, 0),
    (0, "lc", "Third round", "2016-09-21", "A", "Swansea City", 2, 1), (0, "lc", "Fourth round", "2016-10-26", "A", "Manchester United", 0, 1),
    (0, "fa", "Third round", "2017-01-06", "A", "West Ham United", 5, 0), (0, "fa", "Fourth round", "2017-01-28", "A", "Crystal Palace", 3, 0),
    (0, "fa", "Fifth round", "2017-02-18", "A", "Huddersfield Town", 0, 0), (0, "fa", "Fifth round replay", "2017-03-01", "H", "Huddersfield Town", 5, 1),
    (0, "fa", "Quarter-final", "2017-03-11", "A", "Middlesbrough", 2, 0), (0, "fa", "Semi-final", "2017-04-23", "N", "Arsenal", 1, 2, True),
    (1, "lc", "Third round", "2017-09-20", "A", "West Bromwich Albion", 2, 1), (1, "lc", "Fourth round", "2017-10-24", "H", "Wolverhampton Wanderers", 0, 0, True, (4, 1)),
    (1, "lc", "Quarter-final", "2017-12-19", "A", "Leicester City", 1, 1, True, (4, 3)), (1, "lc", "Semi-final", "2018-01-09", "H", "Bristol City", 2, 1),
    (1, "lc", "Semi-final", "2018-01-23", "A", "Bristol City", 3, 2), (1, "lc", "Final", "2018-02-25", "N", "Arsenal", 3, 0),
    (1, "fa", "Third round", "2018-01-06", "H", "Burnley", 4, 1), (1, "fa", "Fourth round", "2018-01-28", "A", "Cardiff City", 2, 0), (1, "fa", "Fifth round", "2018-02-19", "A", "Wigan Athletic", 0, 1),
    (2, "cs", "Final", "2018-08-05", "N", "Chelsea", 2, 0), (3, "cs", "Final", "2019-08-04", "N", "Liverpool", 1, 1, False, (5, 4)),
    (5, "cs", "Final", "2021-08-07", "N", "Leicester City", 0, 1), (6, "cs", "Final", "2022-07-30", "N", "Liverpool", 1, 3), (7, "cs", "Final", "2023-08-06", "N", "Arsenal", 1, 1, False, (1, 4)),
    (7, "sc", "Final", "2023-08-16", "N", "Sevilla", 1, 1, False, (5, 4)), (7, "cw", "Semi-final", "2023-12-19", "N", "Urawa Red Diamonds", 3, 0), (7, "cw", "Final", "2023-12-22", "N", "Fluminense", 4, 0),
    (8, "cs", "Final", "2024-08-10", "N", "Manchester United", 1, 1, False, (7, 6)),
    (8, "cw", "Group stage", "2025-06-18", "N", "Wydad AC", 2, 0), (8, "cw", "Group stage", "2025-06-22", "N", "Al Ain", 6, 0), (8, "cw", "Group stage", "2025-06-26", "N", "Juventus", 5, 2),
    (8, "cw", "Round of 16", "2025-06-30", "N", "Al-Hilal", 3, 4, True),
    (9, "lc", "Third round", "2025-09-24", "A", "Huddersfield Town", 2, 0), (9, "lc", "Fourth round", "2025-10-29", "A", "Swansea City", 3, 1), (9, "lc", "Quarter-final", "2025-12-17", "H", "Brentford", 2, 0),
    (9, "lc", "Semi-final", "2026-01-13", "A", "Newcastle United", 2, 0), (9, "lc", "Semi-final", "2026-02-04", "H", "Newcastle United", 3, 1), (9, "lc", "Final", "2026-03-22", "N", "Arsenal", 2, 0),
    (9, "fa", "Third round", "2026-01-10", "H", "Exeter City", 10, 1), (9, "fa", "Fourth round", "2026-02-14", "H", "Salford City", 2, 0), (9, "fa", "Fifth round", "2026-03-07", "A", "Newcastle United", 3, 1),
    (9, "fa", "Quarter-final", "2026-04-04", "H", "Liverpool", 4, 0), (9, "fa", "Semi-final", "2026-04-25", "N", "Southampton", 2, 1), (9, "fa", "Final", "2026-05-16", "N", "Chelsea", 1, 0)]
NEUTRAL = {"2020-08-15", "2021-02-24", "2021-03-16"}      # moved or played at one venue because of Covid

def get(url):
    os.makedirs("raw", exist_ok=True); path = "raw/" + url.replace("/", "_")
    if not os.path.exists(path): open(path, "wb").write(urllib.request.urlopen(f"{RAW}/{url}").read())
    return open(path, encoding="utf-8").read()
def make(season, comp, round_, date, venue, opponent, a, b, extra=False, pens=None):
    m = {"season": season, "comp": comp, "round": round_, "date": date, "venue": venue, "opponent": opponent, "for": a, "against": b}
    if extra: m["extra"] = True
    if pens: m["pens"] = pens
    return m

out = [make(*e) for e in EXTRA]
for n, s in enumerate(SEASONS):
    for comp, path in (("cl", f"champions-league/master/{s}/cl.txt"), ("fa", f"england/master/{s}/facup.txt"), ("lc", f"england/master/{s}/eflcup.txt")):
        if comp != "cl" and n in (0, 1, 9): continue          # not in openfootball: see EXTRA
        stage = ""; date = ""
        for line in get(path).splitlines():
            if m := re.match(r"\s*[▪»]\s*(.+)", line): stage = m[1].replace("Finals, ", "").split(", Matchday")[0].strip(); continue
            if m := re.match(r"\s*(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun) (\w{3}) (\d+)", line):
                month = MONTHS[m[1]]; late = n == 3 and month in (7, 8) and re.match("Round of|Quarter|Semi|Final", stage)     # the 2019/20 season ran into August
                date = f"{2016 + n + (month < 7 or bool(late))}-{month:02}-{int(m[2]):02}"; continue
            if "Manchester City" not in line or " v " not in line: continue
            m = re.match(r"\s*(?:\d\d:\d\d)?\s*(.+?)\s+v\s+(.+?)\s\s*(\d+-\d+.*)$", line)
            home, away, score = [x.strip() for x in m.groups()]; at_home = "Manchester City" in home
            who = re.sub(r" \(\w{3}\)$", "", away if at_home else home); who = NAMES.get(who, who)
            pens = None; extra = "a.e.t." in score
            if p := re.match(r"(\d+)-(\d+) pen\.\s*(?:(\d+-\d+) a\.e\.t\.)?\s*\((\d+-\d+)", score):
                pens = [int(p[1]), int(p[2])]; score = p[3] or p[4]
            x, y = map(int, re.match(r"(\d+)-(\d+)", score).groups())
            if not at_home: x, y = y, x; pens = pens and pens[::-1]
            r = ROUNDS.get(stage, stage)
            if stage == "Round of 16": r = {"fa": "Fifth round", "lc": "Fourth round", "cl": "Round of 16"}[comp]
            if stage.startswith(("Group", "Gruppe")): r = "Group stage"
            if stage == "League": r = "League phase"
            if stage == "Playoffs": r = "Play-off"
            neutral = r == "Final" or (comp == "fa" and r == "Semi-final") or date in NEUTRAL
            out.append(make(n, comp, r, date, "N" if neutral else "H" if at_home else "A", who, x, y, extra, pens))
out.sort(key=lambda m: m["date"])
won = lambda m: m["for"] > m["against"] or bool(m.get("pens")) and m["pens"][0] > m["pens"][1]
trophies = [(SEASONS[m["season"]], m["comp"]) for m in out if m["round"] == "Final" and won(m)]
# the cups City won under Pep, as listed by Sports Illustrated in May 2026, and the 2023 Club World Cup
assert {c: sum(t[1] == c for t in trophies) for c in ("cl", "fa", "lc", "cs", "sc", "cw")} == {"cl": 1, "fa": 3, "lc": 5, "cs": 3, "sc": 1, "cw": 1}, trophies
assert len({(m["date"]) for m in out}) == len(out)
json.dump(out, open("public/cups.json", "w"), ensure_ascii=False, separators=(",", ":"))
print(len(out), "matches,", len(trophies), "cups won")
