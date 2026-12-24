# Every Minute Under Pep

All 380 of Man City's league matches under Pep Guardiola, 13 August 2016 to 24 May 2026, drawn as one long football scarf. Each row is a match. Each stretch of yarn is a player, as wide as the minutes he played, coloured by his first league season under Pep.

![The scarf at City 3–2 Aston Villa in May 2022, with claret rows giving way to pink and ice blue, beside a panel listing who played](screenshots/scarf.png)

Here the needle is on the day City won the 2021/22 title. The panel shows who played, for how long, and who scored. A gold diamond is a trophy. A red mark is a sending-off, and the white gap beside it is the minutes lost.

| Address | What it shows |
|---|---|
| (none) or `#man-city` | The scarf, a match panel, and a story that travels down it |
| `#de-bruyne` | The scarf with one player's yarn lit |
| `#de-bruyne-and-rodri` | Two players compared |
| `#match-76` | The scarf at one match |
| `#seasons` | All ten seasons, the trophies and the top players |
| `#season-2017-18` | One season: league place after every match, cups, players and transfers |
| `#players` | Everyone on the scarf, with search and filters |
| `#player-de-bruyne` | One player: who he is, his transfers and his record |
| `#title-race-2018-19` | Change any result and see who wins the league |

Any other address shows the scarf. One or two players can also be saved as a picture.

## What it looks like

These were taken without the two data files that [aren't in git](#the-data), so your copy will look the same.

**The start page** explains the colours before you reach the scarf. Dark claret is the 2016/17 team, and each later season's new players get their own colour.

![The start page, with its title in knitted letters, the Play the story button and the start of the colour key](screenshots/start.png)

**Two players compared.** De Bruyne's yarn is claret, Rodri's is blue, and everyone else fades to grey. The panel counts the matches they both played in.

![The scarf with only De Bruyne and Rodri lit, and a table of their matches, minutes and goals](screenshots/compare.png)

**One season.** The line is City's league place after each match. The bars are the results: up for a win, down for a defeat, short for a draw.

![The 2017/18 page: champions with 100 points, and a chart that reaches first place early and stays there](screenshots/season.png)

**One player.** His record, why his yarn is that colour, and where he appears in all 380 matches.

![De Bruyne's page: 260 league matches, 65 goals, and a small scarf with his yarn picked out](screenshots/player.png)

**The title race.** Turn one of City's 2018/19 wins into a draw and Liverpool are champions by a point.

![The 2018/19 table after one changed result, with Liverpool first on 97 points and Manchester City second on 96](screenshots/title-race.png)

**On a phone,** the match panel sits under the scarf.

<img src="screenshots/phone.png" width="300" alt="The scarf on a phone, with the match panel filling the bottom of the screen">

## Run it

You need Node 22.12, 24 or 26.

```sh
npm install
npm run dev      # work on it
npm test         # check the facts and sums
npm run build    # check the types and build to dist/
npm run preview  # serve the build
```

`dist/` is a static site with relative paths, so it can be hosted in any folder.

**Before hosting a build made on a computer that has them, delete `dist/cup-players.json` and `dist/profiles.json`.** Vite copies everything in `public/` into `dist/`, and these two shouldn't be shared: see [The data](#the-data).

GitHub runs the build and tests on every push and pull request.

## The code

It uses React, TypeScript, Vite and plain CSS. In `src/`:

- `App.tsx`: reads the address, loads the data, and shows the title, menu, page and footer.
- `pages/`
  - `ScarfPage.tsx`: the scarf, its needle and the match panel. `Guide.tsx` is the colour key and how to read a row.
  - `SeasonPage.tsx`, `PlayersPage.tsx`, `PlayerPage.tsx`, `RacePage.tsx`: the other pages.
- `story/`
  - `story.ts`, `useStory.ts`, `StoryPanel.tsx`: the story's stops, its travel and its controls.
  - `share.tsx`: the picture and the share window.
- `lib/`
  - `scarf.ts`: the yarn colours, the scarf's measurements, and the canvas drawing for the scarf and knitted titles.
  - `hooks.ts`: draws a canvas again when its width or the theme changes.
  - `data.ts`: loads the data and works out each player's totals, longest run and link name.
  - `cups.ts`: cup runs, and each player's matches and goals in every competition.
  - `profiles.ts`: positions, ages and transfers in words.
  - `moments.ts`: hat-tricks, debuts, goodbyes, title days and trophies, worked out from the data.
  - `race.ts`: the league table, and the wins that decided the title.
  - `chapters.ts`: the words for each season.
  - `types.ts`: the shapes that more than one file uses.
- `styles/`: `base.css` is for every page. The others are named after what they style.

`tests/` checks the data and the sums against known facts, such as points and league places.

The needle's position on the screen sets the current match. The slider, buttons and menus only scroll the page, so the panel always shows the match on the needle.

## The data

The site reads these files from `public/`:

| File | What it holds | Made by |
|---|---|---|
| `clubs/man-city.json` | City's league matches, with each player's minutes, goals and assists | `clubs.py` |
| `results.json` | Every Premier League result in the ten seasons | `clubs.py` |
| `cups.json` | City's cup and European results | `cups.py` |
| `cup-players.json` | Each player's cup matches and goals | `cup_players.py` |
| `profiles.json` | Each player's position, birthplace, height and transfers | `cup_players.py` |

**The last two aren't in git.** They come from Transfermarkt data in a project that states no licence, so they aren't shared here. The site works without them, but leaves out transfers, player details and cup records. The tests that need them are skipped.

The scripts are in `scripts/`. To make the data again, with Python 3.9 or later, run them from the main folder:

```sh
python3 scripts/clubs.py
mv clubs/man-city.json public/clubs/
mv results.json public/
python3 scripts/cups.py
python3 scripts/cup_players.py FOLDER
```

`clubs.py` also writes `summary.json` and files for other clubs in `clubs/`. The site doesn't use them, so delete them. Downloads are kept in `raw/`. `scripts/names.json` holds clearer player names.

`FOLDER` must hold `player_performances.csv`, `transfer_history.csv` and `player_profiles.csv`, all from football-datasets. There, each is in its own folder under `datalake/transfermarkt/`, so copy all three into one folder. Install [Git LFS](https://git-lfs.com) before cloning it. Without it you get small pointer files in place of the data.

Some things to know about the numbers:

- Assists follow the fantasy game, which counts more than the official record.
- The data has each player's minutes, but not when he was on the pitch.
- Transfer fees are estimates.
- In 2023/24 the league took 8 points from Everton and 4 from Nottingham Forest. The tables include this.

## Credits and licences

- **Results:** [openfootball](https://github.com/openfootball), public domain (CC0). Cup matches it lacks are from Wikipedia and match reports.
- **Minutes, goals and assists:** [Fantasy-Premier-League](https://github.com/vaastav/Fantasy-Premier-League) by Vaastav Anand. The code has an MIT licence. Its licence file says the data belongs to the Premier League's fantasy game and Understat.
- **Cup records by player, profiles and transfers:** [football-datasets](https://github.com/salimt/football-datasets) by Salim Tasan, from Transfermarkt. No licence stated, so ask its author before using this data. Cup records for 2025/26 are from Wikipedia, checked against FBref and StatCity. Transfers from January 2026 are from Wikipedia.
- **Fonts:** Barlow and Barlow Semi Condensed, SIL Open Font License 1.1.

A fan project. Not connected with Manchester City or the Premier League.
