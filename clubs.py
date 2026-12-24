"""Makes one file per club, and results.json for the title race page.
Covers the nine clubs that played in all ten Premier League seasons, 2016/17 to 2025/26.
Run: python3 clubs.py   (Python 3.9 or later, nothing else needed)"""
import csv, datetime, io, json, os, urllib.request
from collections import Counter, defaultdict

# Points taken away by the league. Everton: 6 and then 2. Nottingham Forest: 4.
DEDUCTIONS = {"2023-24": {"Everton": 8, "Nottingham Forest": 4}}
RAW = "https://raw.githubusercontent.com"
SEASONS = [f"{y}-{str(y + 1)[2:]}" for y in range(2016, 2026)]
# file name: (permanent team code, name in the results data)
CLUBS = {"man-city": ("43", "Manchester City"), "arsenal": ("3", "Arsenal"), "chelsea": ("8", "Chelsea"), "crystal-palace": ("31", "Crystal Palace"),
         "everton": ("11", "Everton"), "liverpool": ("14", "Liverpool"), "man-utd": ("1", "Manchester United"), "tottenham": ("6", "Tottenham"), "west-ham": ("21", "West Ham")}
NAMES = json.load(open("names.json", encoding="utf-8")) if os.path.exists("names.json") else {}   # player code: better name

def get(url):
    os.makedirs("raw", exist_ok=True); path = "raw/" + url.replace("/", "_")
    if not os.path.exists(path): open(path, "wb").write(urllib.request.urlopen(f"{RAW}/{url}").read())
    data = open(path, "rb").read()
    try: return data.decode("utf-8")
    except UnicodeDecodeError: return data.decode("latin-1")
rows = lambda url: list(csv.DictReader(io.StringIO(get(url), newline="")))
day = datetime.date.fromisoformat
clean = lambda t: t.replace(" FC", "").replace("AFC ", "").replace(" AFC", "")

out = {c: {"seasons": [], "players": {}, "matches": []} for c in CLUBS}
full, allresults = {}, []
for n, s in enumerate(SEASONS):
    fpl = f"vaastav/Fantasy-Premier-League/master/data/{s}"
    squad = {r["id"]: r for r in rows(f"{fpl}/players_raw.csv")}
    fixtures = defaultdict(dict)
    for r in rows(f"{fpl}/gws/merged_gw.csv"): fixtures[r["fixture"]][r["element"]] = r   # also drops repeated rows
    table, results = defaultdict(lambda: [0, 0, 0]), []
    for m in json.loads(get(f"openfootball/football.json/master/{s}/en.1.json"))["matches"]:
        x, y = m["score"]["ft"] if isinstance(m["score"], dict) else m["score"]
        results.append((m["date"], clean(m["team1"]), clean(m["team2"]), x, y))
        for team, a, b in ((clean(m["team1"]), x, y), (clean(m["team2"]), y, x)):
            t = table[team]; t[0] += 3 * (a > b) + (a == b); t[1] += a - b; t[2] += a
    assert len(results) == 380, (s, len(results))
    for team, lost in DEDUCTIONS.get(s, {}).items(): table[team][0] -= lost
    teams = sorted(table)
    allresults.append({"name": s.replace("-", "/"), "teams": teams, "deductions": DEDUCTIONS.get(s, {}), "matches": [[d, teams.index(h), teams.index(a), x, y] for d, h, a, x, y in sorted(results)]})
    order = sorted(table, key=lambda t: [-v for v in table[t]])

    for club, (code, title) in CLUBS.items():
        me = next(r["team"] for r in squad.values() if r["team_code"] == code); us = next(t for t in order if title in t)
        o = out[club]; o["seasons"].append({"name": s.replace("-", "/"), "place": order.index(us) + 1, "points": table[us][0]})
        left = [(d, a if h == us else h, h == us, *((x, y) if h == us else (y, x))) for d, h, a, x, y in results if us in (h, a)]
        for fx in fixtures.values():
            for home in (True, False):
                # A row names only the opponent, so the other side's rows say which team these players were in that day.
                other = Counter(r["opponent_team"] for r in fx.values() if (r["was_home"] == "True") != home).most_common(1)
                if not other or other[0][0] != me: continue
                one = next(iter(fx.values())); h, a = int(float(one["team_h_score"])), int(float(one["team_a_score"])); score = (h, a) if home else (a, h)
                date = min((r for r in left if r[2] == home and r[3:] == score), key=lambda r: abs((day(r[0]) - day(one["kickoff_time"][:10])).days)); left.remove(date)
                who = []
                for r in fx.values():
                    if (r["was_home"] == "True") != home or int(r["minutes"]) == 0: continue
                    p = squad[r["element"]]; full[p["code"]] = p["first_name"] + " " + p["second_name"]
                    o["players"].setdefault(p["code"], {"name": NAMES.get(p["code"], p["web_name"]), "position": ["GK", "DEF", "MID", "FWD"][int(p["element_type"]) - 1], "first_season": n})
                    who.append({"player": p["code"], "minutes": int(r["minutes"]), "goals": int(r["goals_scored"]), "assists": int(r["assists"]), "red": int(r["red_cards"])})
                o["matches"].append({"season": n, "date": one["kickoff_time"][:10], "opponent": date[1], "home": home, "for": score[0], "against": score[1], "played": who})
        assert not left, (club, s, left)

os.makedirs("clubs", exist_ok=True)
summary = {}
for club, o in out.items():
    o["matches"].sort(key=lambda m: m["date"]); assert len(o["matches"]) == 380
    names = Counter(p["name"] for p in o["players"].values())
    odd = [(m["date"], m["opponent"], sum(p["minutes"] for p in m["played"])) for m in o["matches"] if not 980 <= sum(p["minutes"] for p in m["played"]) <= 995 and not any(p["red"] for p in m["played"])]
    print(club, len(o["players"]), "players", [(s["place"], s["points"]) for s in o["seasons"]], "same name:", [k for k, v in names.items() if v > 1], "short of minutes:", odd)
    json.dump(o, open(f"clubs/{club}.json", "w"), ensure_ascii=False, separators=(",", ":"))
    summary[club] = {"players": len(o["players"]), "rows": []}
    for m in o["matches"]:      # minutes by first season, for the page with all nine scarves
        row = [0] * 10
        for p in m["played"]: row[o["players"][p["player"]]["first_season"]] += p["minutes"]
        summary[club]["rows"].append(row[:m["season"] + 1])
json.dump(summary, open("summary.json", "w"), separators=(",", ":"))
json.dump(allresults, open("results.json", "w"), ensure_ascii=False, separators=(",", ":"))
json.dump(full, open("raw/fullnames.json", "w"), ensure_ascii=False)
