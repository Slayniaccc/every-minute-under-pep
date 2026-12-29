# Every Minute Under Pep

All 380 of Man City's league matches under Pep Guardiola, knitted into one football scarf. Each row is a match. Each stretch of yarn is a player, as wide as the minutes he played and coloured by the season he arrived. Scroll down and the team of 2016 fades from dark claret to sky blue.

![Scrolling down the scarf, from dark claret to sky blue](docs/scarf.gif)

## What you can do

- **Play the story:** a trip down the scarf that stops at 13 big moments.
- **Follow a player**, compare two, or pick an opponent and light up every match against them.
- **Change the colours:** by arrival, position or goals.
- **Read a season:** City's place after every match, the cup runs, transfers and who came and went.
- **Look up a player:** his transfers, and his record in every competition.
- **Change a result** and see who would have won the league.
- **Save a player's scarf** as a picture.

| The scarf, by position | A season | A player |
|---|---|---|
| ![The scarf coloured by position](docs/scarf.jpg) | ![The 2017/18 season page](docs/season.jpg) | ![De Bruyne's page](docs/player.jpg) |

## Three problems worth explaining

**Keeping the scarf and the panel in step.** The metal needle stays still while the scarf moves under it, and the panel shows the match on the needle. It's tempting to store the current match and move both to it. Instead, the needle's position on screen *is* the current match. The slider, buttons and menus only scroll the page, so the two can't disagree. The needle is `position: sticky`, which lets the first and last rows reach it too.

**A story that kept pausing itself.** Scrolling by hand should pause the story. But a trackpad keeps sending scroll events after your fingers have stopped, so pressing Play straight after scrolling paused it at once. The page now ignores scrolling that was already under way, and pauses only on a clear new movement.

**Data that no single source has.** Results, minutes and cup matches come from places that spell names differently and sometimes disagree. The scripts match players between them, and stop if something doesn't fit: a match without its result, more cup goals than City scored, or a player whose matches don't agree with the league data. The tests then check points and places against the real tables.

## Run it

You need Node 22.12, 24 or 26.

```sh
npm install
npm run dev      # work on it
npm test         # check the data and the sums
npm run build    # check the types and build to dist/
```

`dist/` is a static site that works from any folder. To publish it on GitHub Pages, set Settings, Pages, Source to "GitHub Actions", then run the Deploy workflow. Link previews need the full address, which is in `.env`.

GitHub runs the build and tests on every push and pull request.

## Links into the page

| Link | Shows |
|---|---|
| `#de-bruyne`, `#de-bruyne-and-rodri` | One player, or two compared |
| `#against-liverpool` | Every match against one club |
| `#match-76` | One match |
| `#seasons`, `#season-2017-18` | All seasons, or one |
| `#players`, `#player-de-bruyne` | All players, or one |
| `#title-race-2018-19` | The title race |

Any other address shows the whole scarf.

## The code

It uses React 19, TypeScript, Vite and plain CSS, with the scarf drawn on canvas. No UI, chart or state library. In `src/`:

- `App.tsx`: reads the address, loads the data, and shows the title, menu, page and footer.
- `pages/`
  - `ScarfPage.tsx`: the scarf, its needle and the match panel. `Guide.tsx` is the "How to read this" window.
  - `SeasonPage.tsx`, `PlayersPage.tsx`, `PlayerPage.tsx`, `RacePage.tsx`: the other pages.
- `story/`
  - `story.ts`, `useStory.ts`, `StoryPanel.tsx`: the story's stops, its travel and its controls.
  - `share.tsx`: the picture and the share window.
- `lib/`
  - `scarf.ts`: the yarn colours, the scarf's measurements, and the canvas drawing for the scarf and knitted titles.
  - `hooks.ts`: draws a canvas again when its width or the theme changes.
  - `data.ts`: loads the data and works out each player's totals, longest run and link name.
  - `cups.ts`: cup runs, and each player's matches and goals in every competition.
  - `profiles.ts`: ages and transfers in words.
  - `moments.ts`: hat-tricks, debuts, goodbyes, title days and trophies, worked out from the data.
  - `race.ts`: the league table, and the wins that decided the title.
  - `chapters.ts`: the words for each season.
  - `types.ts`: the shapes that more than one file uses.
- `styles/`: `base.css` is for every page. The others are named after what they style.

`tests/` checks the data, the scarf and every figure in the written parts.

## The data

The site reads these files from `public/`. It still works if either of the last two doesn't load, with less on it.

| File | What it holds | Made by |
|---|---|---|
| `clubs/man-city.json` | City's league matches, with each player's minutes, goals and assists | `clubs.py` |
| `results.json` | Every Premier League result in the ten seasons | `clubs.py` |
| `cups.json` | City's cup and European results | `cups.py` |
| `cup-players.json` | Each player's cup matches and goals | `players.py`, from `data/cup-apps.txt` |
| `profiles.json` | Each player's position, country, birthplace and transfers | `players.py`, from `data/players.txt` |

To make them again, with Python 3.9 or later, run the scripts from the main folder. `FOLDER` is a copy of [openfootball/players](https://github.com/openfootball/players).

```sh
python3 scripts/clubs.py
mv clubs/man-city.json public/clubs/
mv results.json public/
python3 scripts/cups.py
python3 scripts/players.py FOLDER
```

`clubs.py` also writes `summary.json` and files for other clubs in `clubs/`. The site doesn't use them, so delete them. Downloads are kept in `raw/`. `scripts/names.json` holds clearer player names.

Some things to know about the numbers:

- Assists follow the fantasy game, which counts more than the official record.
- The data has each player's minutes, but not when he was on the pitch.
- Fees are in pounds, as reported at the time. Clubs joined before 2016 have a year and no fee.
- A few cup totals on Wikipedia didn't add up, by one or two matches. Those were corrected from the row totals or a second source.
- In 2023/24 the league took 8 points from Everton and 4 from Nottingham Forest. The tables include this.

## Credits and licences

- **Results:** [openfootball](https://github.com/openfootball/football.json), public domain. Missing cup matches are from Wikipedia and match reports.
- **League minutes, goals and assists:** [Fantasy-Premier-League](https://github.com/vaastav/Fantasy-Premier-League) by Vaastav Anand. The code has an MIT licence. Its licence file says the data belongs to the Premier League's fantasy game and Understat. Not for commercial use.
- **Positions, countries, transfers, fees and cup totals for each player:** Wikipedia's Manchester City season pages, 2016–17 to 2025–26. `data/`, `public/profiles.json` and `public/cup-players.json` are shared under the same licence, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- **Most birth dates and places:** [openfootball/players](https://github.com/openfootball/players), public domain.
- **Fonts:** Barlow and Barlow Semi Condensed, SIL Open Font License 1.1.

A fan project. Not connected with Manchester City or the Premier League.
