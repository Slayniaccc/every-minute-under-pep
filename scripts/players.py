"""Makes profiles.json (who each City player is, and his transfers) and cup-players.json (matches and goals outside the league under Pep).
Uses data/players.txt and data/cup-apps.txt, written from Wikipedia, and birth dates and places from github.com/openfootball/players (public domain).
Run from the main folder, after clubs.py and cups.py: python3 scripts/players.py FOLDER_WITH_OPENFOOTBALL_PLAYERS"""
import json, re, sys, unicodedata
from collections import defaultdict
from datetime import datetime
from pathlib import Path

league = json.loads(Path("public/clubs/man-city.json").read_text("utf-8"))
cups = json.loads(Path("public/cups.json").read_text("utf-8"))
fullnames = json.loads(Path("raw/fullnames.json").read_text("utf-8"))
code = {p["name"]: k for k, p in league["players"].items() if any(k == a["player"] for m in league["matches"] for a in m["played"])}
lines = lambda file: [l.strip() for l in Path("data", file).read_text("utf-8").splitlines() if l.strip() and l[0] != "#"]

def words(name):
    plain = unicodedata.normalize("NFD", name.lower().translate(str.maketrans("øđłı’", "odli'")))
    return set(plain.encode("ascii", "ignore").decode().replace("-", " ").replace("'", "").split())

# ---- Birth dates and places ----
people = []
for file in Path(sys.argv[1]).rglob("*.players.txt"):
    if "attic" in file.parts: continue
    country = ""
    for line in file.read_text("utf-8").splitlines():
        if line.startswith("= "): country = line[2:].strip()
        m = re.match(r"(.+?),\s+[GDMF],\s+.*?,\s+b\. (\d+ \w+ \d{4})(?: @ (.*))?$", line.strip())
        if m: people.append((words(m[1]), country, datetime.strptime(m[2], "%d %b %Y").strftime("%Y-%m-%d"), m[3] or ""))
PLACES = {"Capital Federal": "Buenos Aires", "Salta Elena": "Santa Elena", "Pacheco": "General Pacheco", "Sokoura Bouaké": "Bouaké",
          "Den Haag": "The Hague", "Ukkel": "Uccle", "La Coruña": "A Coruña"}
# Listed there under another country: the one he was born in, or played for as a boy.
LISTED = {"Laporte": "France", "Grealish": "Ireland", "Matheus Nunes": "Brazil", "Yaya Touré": "Côte d'Ivoire", "Charles": "Northern Ireland", "Brahim Díaz": "Morocco"}
def birth(name, country):
    full, short, country = words(fullnames[code[name]]), words(name), LISTED.get(name, country)
    fits = {p[2:] for p in people if p[1] == country and (p[0] == full or short <= p[0] <= full or len(p[0]) > 1 and p[0] <= full or short <= p[0] and len(short) > 1)}
    return fits

profiles, unknown = {}, []
for line in lines("players.txt"):
    name, position, country, moves, *own = [x.strip() for x in line.split("|")]
    out = []
    for move in moves.split("; "):
        m = re.fullmatch(r"(?:([\d-]+) )?(academy|signed|borrowed|loan|left)(?: (.*?))?(?: ([\d.]+))?", move)
        assert m, (name, move)
        out.append({"date": m[1] or "", "type": m[2], "club": m[3] or "", **({"gbp": float(m[4])} if m[4] else {})})
    assert [m["date"] for m in out if m["date"]] == sorted(m["date"] for m in out if m["date"]), (name, "moves out of order")
    fits = {(own[0], own[1] if len(own) > 1 else "")} if own else birth(name, country)
    if len(fits) != 1: unknown.append((name, fits))
    born, place = next(iter(fits)) if len(fits) == 1 else ("", "")
    profiles[code[name]] = {"position": position, "nation": country, "born": born, "place": PLACES.get(place, place), "moves": out}
assert set(profiles) == set(code.values()), set(code.values()) ^ set(profiles)
print("No birth date:", unknown)

# ---- Cups ----
mine = defaultdict(lambda: [0, 0])
for m in league["matches"]:
    for a in m["played"]: x = mine[a["player"], m["season"]]; x[0] += 1; x[1] += a["goals"]
same = {"Claudio Bravo": "Bravo"}
players, seen, off = {}, set(), []
for line in lines("cup-apps.txt"):
    if line[0] == "=": _, season, *columns = line.split(); continue
    name, cells = line.split("|"); name = same.get(name, name)
    key = code.get(name) or "x-" + "-".join(re.findall(r"[a-z]+", " ".join(sorted(words(name), key=lambda w: name.lower().find(w[0])))))
    for comp, cell in zip(columns, cells.split(), strict=True):
        matches, _, goals = cell.partition("/"); total = [int(matches), int(goals or 0)]
        if comp == "pl":
            seen.add((key, int(season)))
            if total != mine[key, int(season)]: off.append((season, name, total, mine[key, int(season)]))
        elif total[0]: players.setdefault(key, {"name": name, "cups": {}})["cups"].setdefault(season, {})[comp] = total
assert all(k in seen for k in mine if k[1] < 9), "someone from the league is missing"
assert all(abs(a[0] - b[0]) < 2 and a[1] == b[1] for *_, a, b in off), off
print(f"{len(off)} league rows are one match away from the fantasy data")
GROUP = lambda comp, season: "ot" if comp in ("cs", "sc", "cw") and season in (7, 8) else comp
runs = defaultdict(list)
for m in cups: runs[m["season"], GROUP(m["comp"], m["season"])].append(m)
for (season, comp), ms in sorted(runs.items()):
    cells = [p["cups"].get(str(season), {}).get(comp, [0, 0]) for p in players.values()]
    used, goals, scored = sum(c[0] for c in cells), sum(c[1] for c in cells), sum(m["for"] for m in ms)
    assert max(c[0] for c in cells) <= len(ms) and 11 * len(ms) <= used <= 17 * len(ms), (season, comp, used, len(ms), max(c[0] for c in cells))
    if goals != scored: print(f"season {season} {comp}: players have {goals} of {scored} goals (the rest should be own goals)")
    assert goals <= scored, (season, comp, goals, scored)
save = lambda file, data: Path("public", file).write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), "utf-8")
save("profiles.json", profiles); save("cup-players.json", {"players": players})
print(len(profiles), "profiles,", len(players), "players in the cups")
