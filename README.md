# gh-tools

All of my GitHub README tools on one domain and one Vercel deployment: **https://gh.kayanshah.com**

Each tool keeps its original routes and query parameters, behind its own prefix.
To move an old URL, swap the host for `gh.kayanshah.com/<prefix>` and leave the rest unchanged.

| Tool | Prefix | Old URL | New URL |
|---|---|---|---|
| Streak Stats | `/streak` | `github-readme-streak-stats-kayan.vercel.app/?user=X` | `gh.kayanshah.com/streak?user=X` |
| Profile Summary Cards | `/cards` | `github-profile-summary-cards-kayan.vercel.app/api/cards/stats?username=X` | `gh.kayanshah.com/cards/api/cards/stats?username=X` |
| Activity Graph | `/graph` | `github-readme-activity-graphkayan.vercel.app/graph?username=X` | `gh.kayanshah.com/graph/graph?username=X` |
| Project Cards | `/pin` | `kayan-github-profile-projects-featu.vercel.app/api/pin/?username=X&repo=Y` | `gh.kayanshah.com/pin/api/pin/?username=X&repo=Y` |
| GitHub Chart API | `/chart` | `kayan-github-chart-api.onrender.com/409ba5/X` | `gh.kayanshah.com/chart/409ba5/X` |
| Follower Badges | `/badge` | `gh-follower-badge.vercel.app/api/goal?_username=X` | `gh.kayanshah.com/badge/api/goal?_username=X` |


Each tool's builder or landing page is at its prefix: `/streak/demo/`, `/cards/`, `/graph/`, `/pin/`, `/chart/`.


## Example:
<table>
  <tr>
    <td><img src="https://gh.kayanshah.com/streak?user=KayanShah" alt="GitHub Streak" width="220" /></td>
    <td><img src="https://gh.kayanshah.com/cards/api/cards/stats?username=KayanShah" alt="Profile Summary Stats" width="220" /></td>
    <td><img src="https://gh.kayanshah.com/graph/graph?username=KayanShah" alt="GitHub Activity Graph" width="220" /></td>
  </tr>
  <tr>
    <td><img src="https://gh.kayanshah.com/pin/api/pin/?username=KayanShah&repo=kayanshah" alt="Pinned Repo" width="220" /></td>
    <td><img src="https://gh.kayanshah.com/chart/409ba5/KayanShah" alt="GitHub Contribution Chart" width="220" /></td>
    <td><img src="https://gh.kayanshah.com/badge/api/goal?_username=KayanShah" alt="GitHub Followers" width="220" /></td>
  </tr>
</table>


## Layout

```
api/index.ts          Vercel function: the single Express app
src/app.ts            routes for every tool
src/home.ts           landing page at /
tools/streak/         TypeScript port of github-readme-streak-stats (was PHP)
tools/chart/          TypeScript port of githubchart-api (was Ruby/Sinatra)
tools/cards/          github-profile-summary-cards
tools/graph/          github-readme-activity-graph
tools/pin/            github-readme-stats fork
tools/badge/          follower badges
public/<prefix>/      static landing pages and assets (served by Vercel's CDN)
```

The ports reproduce the originals' output byte for byte: SVG, JSON, error cards, locales and themes.
One deliberate change: the streak card's `type=png` now renders with resvg and bundled Ubuntu fonts.
The PHP version needed Inkscape, which Vercel doesn't provide.

## Environment

| Variable | Purpose |
|---|---|
| `GITHUB_TOKEN` | GitHub token used by every tool. `TOKEN` and `PAT_1`, the names the original projects used, fall back to it. |
| `WHITELIST`, `GIST_WHITELIST`, `EXCLUDE_REPO` | Optional, as in the originals. |

## Development

```sh
npm install
GITHUB_TOKEN=... npm run dev    # http://localhost:3000
npm run typecheck
```

## Licences

Each tool under `tools/` keeps its upstream MIT licence in its own `LICENSE` file.
The Ubuntu fonts in `tools/shared/fonts` are under the Ubuntu Font Licence (`UFL.txt`).
