"""Makes cup-players.json (each City player's matches and goals outside the league under Pep) and profiles.json (who he is, and his transfers).
Needs three files from github.com/salimt/football-datasets (Transfermarkt data): player_performances.csv, transfer_history.csv, player_profiles.csv.
Run from the main folder, after clubs.py and cups.py: python3 scripts/cup_players.py FOLDER_WITH_THE_FILES"""
import csv, json, re, sys, unicodedata
from collections import Counter, defaultdict
FOLDER, CITY = sys.argv[1], "281"
SEASONS = [f"{y}/{y + 1}" for y in range(16, 26)]
COMPS = {"Champions League": "cl", "Champions League Qu.": "cl", "EFL Cup": "lc", "FA Cup": "fa", "Community Shield": "cs", "UEFA Super Cup": "sc", "Club World Cup": "cw"}
league = json.load(open("public/clubs/man-city.json", encoding="utf-8")); cups = json.load(open("public/cups.json", encoding="utf-8"))
full = json.load(open("raw/fullnames.json", encoding="utf-8")); code = {p["name"]: k for k, p in league["players"].items()}
num = lambda v: int(float(v)) if v else 0
read = lambda f: csv.DictReader(open(f"{FOLDER}/{f}.csv", encoding="utf-8"))
plain = lambda n: " ".join(unicodedata.normalize("NFD", n.lower().translate(str.maketrans("øđłı", "odli"))).encode("ascii", "ignore").decode().replace("-", " ").replace("'", "").split())

# 2025/26 isn't in that data. From Wikipedia: FA Cup, League Cup, Champions League as matches/goals. Totals checked against FBref and StatCity;
# Aït-Nouri's FA Cup cell is blank on Wikipedia, and both of the others give him two more cup matches.
LAST = """Trafford 6 6 1;Rúben Dias 0 0 7;Reijnders 5/1 4/1 10;Stones 3 2 4;Aké 3 6 5;Marmoush 5/2 2/3 8;Kovačić 2 0 1;Haaland 4/3 3 10/8;Cherki 6 5/3 8/3;Doku 5/1 3/1 9/1;Nico González 4/1 4 8;Guéhi 3/1 0 2;Rodri 4/1 3 5
Bernardo Silva 4 3 8/1;Aït-Nouri 2 3 6;Gvardiol 0 2 5;Donnarumma 0 0 9;Savinho 3/1 2/2 7;Matheus Nunes 4 5 6;O'Reilly 6/1 5/2 8/1;Semenyo 5/3 3/1 2;Phillips 0 1 0;Khusanov 5 5 6;Foden 4 6/1 7/2;Bobb 0 3 3;Ryan McAidoo 2/1 0 0
Charlie Gray 0 1 0;Mukasa 1 3 0;Alleyne 2/1 2 1;Jaden Heskey 0 1 0;Rico Lewis 2/2 5 4;Stephen Mfuni 1 0 0;Reigan Heskey 0 1 0""".replace("\n", ";").replace("O'Reilly", "O’Reilly")
TOTALS = dict(x.rsplit(" ", 1) for x in "Bernardo Silva 53;O’Reilly 53;Haaland 52;Cherki 52;Foden 50;Matheus Nunes 49;Doku 47;Reijnders 47;Donnarumma 43;Nico González 41;Khusanov 37;Marmoush 36;Savinho 36;Rodri 33;Rúben Dias 33;Aké 32;Aït-Nouri 28;Semenyo 27;Gvardiol 25;Rico Lewis 22;Guéhi 20;Stones 18;Trafford 17;Bobb 15;Kovačić 9;Alleyne 7;Mukasa 6;Ryan McAidoo 2;Charlie Gray 1;Jaden Heskey 1;Reigan Heskey 1;Stephen Mfuni 1;Phillips 1".split(";"))

names = {r["player_id"]: r["player_name"].split(" (")[0] for r in read("player_profiles")}
rows = [r for r in read("player_performances") if r["team_id"] == CITY and r["season_name"] in SEASONS + ["2024", "2025"] and num(r["nb_on_pitch"])]
mine = defaultdict(lambda: defaultdict(lambda: [0, 0]))
for m in league["matches"]:
    for p in m["played"]: x = mine[p["player"]][m["season"]]; x[0] += 1; x[1] += p["goals"]

# Match the two sources' players by name, then prove it with their league matches and goals.
theirs = defaultdict(dict)
for r in rows:
    if r["competition_name"] == "Premier League" and r["season_name"] != "25/26": theirs[r["player_id"]][SEASONS.index(r["season_name"])] = [num(r["nb_on_pitch"]), num(r["goals"])]
theirs = {**{r["player_id"]: {} for r in rows}, **theirs}
link = {"743413": code["O’Reilly"]}
for pid in {r["player_id"] for r in rows} - set(link):
    words = set(plain(names.get(pid, "")).split())
    fits = [k for k, p in league["players"].items() if set(plain(p["name"]).split()) <= words or words and words <= set(plain(full[k]).split())
            or len(words & set(plain(full[k]).split())) > 1]
    fits = [k for k in fits if all(mine[k].get(s) == v for s, v in theirs[pid].items()) and all(s in theirs[pid] for s in mine[k] if s < 9)]
    assert len(fits) < 2, (names[pid], fits)
    if fits: link[pid] = fits[0]
assert all(p in link for p, seasons in theirs.items() if seasons), [names[p] for p in theirs if theirs[p] and p not in link]

players, starts = {}, Counter()
def add(key, name, season, comp, matches, goals):
    if not matches: return
    x = players.setdefault(key, {"name": name, "cups": {}})["cups"].setdefault(str(season), {}).setdefault(comp, [0, 0]); x[0] += matches; x[1] += goals
for r in rows:
    comp = COMPS.get(r["competition_name"])
    if not comp: continue
    season = {"2024": 7, "2025": 8}.get(r["season_name"]); season = SEASONS.index(r["season_name"]) if season is None else season
    key = link.get(r["player_id"], "x" + r["player_id"]); name = league["players"][key]["name"] if key in league["players"] else names[r["player_id"]]
    add(key, name, season, comp, num(r["nb_on_pitch"]), num(r["goals"])); starts[season, comp] += num(r["nb_on_pitch"]) - num(r["subed_in"])
for line in LAST.split(";"):
    name, *cells = line.rsplit(" ", 3); key = code.get(name, "x" + plain(name).replace(" ", "-")); total = mine[key][9][0] if key in code.values() else 0
    for comp, cell in zip(("fa", "lc", "cl"), cells): a, _, g = cell.partition("/"); add(key, name, 9, comp, int(a), int(g or 0)); total += int(a)
    assert total == int(TOTALS[name]), (name, total, TOTALS[name])

# Every match has 11 starters, and players can't score more than the team did.
for season, comp in {(m["season"], m["comp"]) for m in cups}:
    ms = [m for m in cups if (m["season"], m["comp"]) == (season, comp)]; goals = sum(p["cups"].get(str(season), {}).get(comp, [0, 0])[1] for p in players.values())
    if season < 9: assert starts[season, comp] == 11 * len(ms), (season, comp)
    assert sum(m["for"] for m in ms) - 4 < goals <= sum(m["for"] for m in ms), (season, comp, goals)

json.dump({"players": players}, open("public/cup-players.json", "w"), ensure_ascii=False, separators=(",", ":"))
print(len(players), "players,", sum(k.startswith("x") for k in players), "only in the cups")

# ---- Profiles and transfers ----
CLUBS = {"FC Porto": "Porto", "E. Frankfurt": "Eintracht Frankfurt", "Olympique Lyon": "Lyon", "Bor. Dortmund": "Borussia Dortmund", "Paris SG": "Paris Saint-Germain", "B. Leverkusen": "Leverkusen", "Forest": "Nottingham Forest", "Wolves": "Wolverhampton Wanderers",
         "Fenerbahce": "Fenerbahçe", "AS Roma": "Roma", "Shakhtar D.": "Shakhtar Donetsk", "Hamburger SV": "Hamburg", "VfL Wolfsburg": "Wolfsburg", "FC Schalke 04": "Schalke", "Basaksehir": "Başakşehir", "Athletico-PR": "Athletico Paranaense",
         "Málaga CF": "Málaga", "Sevilla FC": "Sevilla", "FC Lorient": "Lorient", "RSC Anderlecht": "Anderlecht", "Tottenham": "Tottenham Hotspur", "Stade Rennais": "Rennes", "Arm. Bielefeld": "Arminia Bielefeld", "Athletic": "Athletic Club", "Derby": "Derby County",
         "Colorado": "Colorado Rapids", "Celta de Vigo": "Celta Vigo", "FC Dinamo": "Dinamo București", "West Ham": "West Ham United", "Leicester": "Leicester City", "Leeds": "Leeds United", "Ipswich": "Ipswich Town", "Villarreal CF": "Villarreal", "Barça": "Barcelona",
         "Deportivo": "Deportivo La Coruña", "Sheff Utd": "Sheffield United", "Cardiff": "Cardiff City", "Preston": "Preston North End", "F. Düsseldorf": "Fortuna Düsseldorf", "EC Bahia": "Bahia", "Sparta R.": "Sparta Rotterdam", "UD Las Palmas": "Las Palmas",
         "RCD Mallorca": "Mallorca", "Accrington": "Accrington Stanley", "Bolton": "Bolton Wanderers", "Mouscron": "Mouscron", "AC Milan": "AC Milan", "Without Club": ""}
# After that data ends. From Wikipedia's 2025/26 and 2026/27 Manchester City season pages; fees in millions of pounds.
LATER = """2026-01-09 signed Semenyo|Bournemouth|64;2026-01-19 signed Guéhi|Crystal Palace|20;2026-01-30 left Bobb|Fulham|27;2026-02-01 left Ortega|Nottingham Forest|0.5;2026-02-02 loan Phillips|Sheffield United;2026-01-18 loan Echeverri|Girona
2026-01-06 loan Simpson-Pusey|1. FC Köln;2026-07-01 left Simpson-Pusey|1. FC Köln|4.65;2026-02-02 loan Mukasa|Leicester City;2026-08-21 loan Mukasa|West Ham United;2026-07-01 left Bernardo Silva|Real Madrid;2026-07-01 left Akanji|Inter|13;2026-07-03 left Aké|Fenerbahçe|7
2026-07-30 left Stones|Inter;2026-08-06 left Trafford|Leeds United|45;2026-08-11 loan Phillips|Sheffield United;2026-08-14 loan Alleyne|Burnley;2026-08-18 left Rodri|Barcelona|65.4;2026-08-19 left Reijnders|Al Qadsiah|52
2026-08-25 left Savinho|Tottenham Hotspur|75;2026-08-26 left Nico González|Newcastle United|48;2026-08-27 loan Marmoush|Tottenham Hotspur;2026-08-11 loan Mubama|Southampton""".replace("\n", ";")
PLACES = {"Lisboa": "Lisbon", "Den Haag": "The Hague", "Kairo": "Cairo", "Radomyshl, Zhytomyr Oblast": "Radomyshl", "Coatesville, Pennsylvania": "Coatesville", "Imo": "Imo State"}
back = {v: k for k, v in link.items()}
back.update({code[n]: i for n, i in {"Donnarumma": "315858", "Semenyo": "583255", "Guéhi": "392757", "Mukasa": "1047280", "Alleyne": "843595"}.items()})
assert set(back) >= set(league["players"])
wanted = {back[k] for k in league["players"]}
about = {r["player_id"]: r for r in read("player_profiles") if r["player_id"] in wanted}
history = defaultdict(list)
for r in read("transfer_history"):
    if r["player_id"] in wanted: history[r["player_id"]].append(r)
is_city = lambda n: n.startswith("Man City")
def club(n):
    n = re.sub(r"( CF)?( (Youth|Yth\.|Aca|B|U\d\d))+$", "", n); return CLUBS.get(n, n)

profiles = {}
for k, p in league["players"].items():
    a = about[back[k]]; moves = []
    for r in sorted(history[back[k]], key=lambda r: r["transfer_date"]):
        there, here = is_city(r["from_team_name"]), is_city(r["to_team_name"]); fee = float(r["transfer_fee"] or 0) / 1e6; loan = r["transfer_type"] == "Loan"
        if r["transfer_type"] == "Return from loan": continue
        if here and there:
            if not moves: moves.append({"date": r["transfer_date"], "type": "academy", "club": ""})
            continue
        if here: type_ = "borrowed" if loan else "signed" if r["to_team_name"] == "Man City" else "academy"; other = r["from_team_name"]
        elif there: type_ = "loan" if loan else "left"; other = r["to_team_name"]
        else: continue
        m = {"date": r["transfer_date"], "type": type_, "club": club(other)}
        if fee and type_ != "academy": m["eur"] = round(fee, 2)
        moves.append(m)
    profiles[k] = {"position": a["position"].split(" - ")[-1], "born": a["date_of_birth"], "place": PLACES.get(a["place_of_birth"], a["place_of_birth"]),
                   "nation": a["citizenship"].split("  ")[0].replace("Cote d'Ivoire", "Ivory Coast"), "height": int(float(a["height"] or 0)), "foot": a["foot"], "moves": moves}
for line in LATER.split(";"):
    when, rest = line.split(" ", 1); type_, rest = rest.split(" ", 1); name, where, *fee = rest.split("|")
    profiles[code[name]]["moves"].append({"date": when, "type": type_, "club": where, **({"gbp": float(fee[0])} if fee else {})})
for k, p in profiles.items():
    p["moves"].sort(key=lambda m: m["date"]); first = next(m["date"] for m in league["matches"] if any(a["player"] == k for a in m["played"]))
    assert p["moves"] and p["moves"][0]["type"] in ("signed", "academy", "borrowed") and p["moves"][0]["date"] <= first, (league["players"][k]["name"], p["moves"], first)
json.dump(profiles, open("public/profiles.json", "w"), ensure_ascii=False, separators=(",", ":"))
print(len(profiles), "profiles,", sum(len(p["moves"]) for p in profiles.values()), "transfers")
