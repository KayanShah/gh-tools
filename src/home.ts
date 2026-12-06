// Landing page for gh.kayanshah.com: one list of every tool and its routes.
type Tool = {
  id: string;
  icon: string;
  name: string;
  blurb: string;
  page?: string;
  example: string;
  routes: [string, string][];
};

const TOOLS: Tool[] = [
  {
    id: "streak",
    icon: "🔥",
    name: "Streak Stats",
    blurb: "GitHub streak card: total contributions, current streak and longest streak.",
    page: "/streak/demo/",
    example: "/streak?user=KayanShah",
    routes: [
      ["/streak?user=NAME", "Streak card (SVG; add &type=png or &type=json)"],
      ["/streak/demo/", "Interactive card builder"],
    ],
  },
  {
    id: "cards",
    icon: "📊",
    name: "Profile Summary Cards",
    blurb: "Profile details, languages, commit languages, stats and productive-time cards.",
    page: "/cards/",
    example: "/cards/api/cards/stats?username=KayanShah&theme=default",
    routes: [
      ["/cards/api/cards/profile-details?username=NAME", "Profile details"],
      ["/cards/api/cards/repos-per-language?username=NAME", "Repos per language"],
      ["/cards/api/cards/most-commit-language?username=NAME", "Most commit language"],
      ["/cards/api/cards/stats?username=NAME", "Stats"],
      ["/cards/api/cards/productive-time?username=NAME&utcOffset=0", "Productive time"],
      ["/cards/api/theme", "Theme list (JSON)"],
    ],
  },
  {
    id: "graph",
    icon: "📈",
    name: "Activity Graph",
    blurb: "Contribution activity line graph with themes and custom colours.",
    page: "/graph/",
    example: "/graph/graph?username=KayanShah&theme=github-compact",
    routes: [
      ["/graph/graph?username=NAME", "Activity graph (SVG)"],
      ["/graph/data?username=NAME", "Raw contribution data (JSON)"],
    ],
  },
  {
    id: "pin",
    icon: "📌",
    name: "Project Cards",
    blurb: "Pinned repo cards, GitHub stats, top languages, gists and WakaTime.",
    page: "/pin/",
    example: "/pin/api/pin?username=KayanShah&repo=gh-tools",
    routes: [
      ["/pin/api/pin?username=NAME&repo=REPO", "Pinned repo card"],
      ["/pin/api?username=NAME", "Stats card"],
      ["/pin/api/top-langs?username=NAME", "Top languages"],
      ["/pin/api/gist?id=GIST_ID", "Gist card"],
      ["/pin/api/wakatime?username=NAME", "WakaTime card"],
    ],
  },
  {
    id: "chart",
    icon: "📉",
    name: "GitHub Chart API",
    blurb: "Contribution chart in any colour or preset theme (teal, halloween, nord, default).",
    page: "/chart/",
    example: "/chart/409ba5/KayanShah",
    routes: [
      ["/chart/NAME", "GitHub-coloured chart"],
      ["/chart/HEX/NAME", "Chart in any base colour, e.g. /chart/409ba5/NAME"],
      ["/chart/teal/NAME", "Preset schemes: teal, halloween, nord, default"],
    ],
  },
  {
    id: "badge",
    icon: "💙",
    name: "Follower Badges",
    blurb: "Live follower count, next follower goal and total stars badges.",
    example: "/badge/api/thank-you?_username=KayanShah",
    routes: [
      ["/badge/api/thank-you?_username=NAME", "💙 Thank-you follower badge"],
      ["/badge/api/goal?_username=NAME", "🎯 Next follower goal"],
      ["/badge/api/stars?_username=NAME", "⭐ Total stars across repos"],
    ],
  },
];

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function homePage(): string {
  const sections = TOOLS.map(
    (t) => `
    <section class="tool" id="${t.id}">
      <header>
        <h2><span aria-hidden="true">${t.icon}</span> ${esc(t.name)}</h2>
        ${t.page ? `<a class="open" href="${t.page}">Open builder →</a>` : ""}
      </header>
      <p>${esc(t.blurb)}</p>
      <img loading="lazy" src="${esc(t.example)}" alt="${esc(t.name)} example">
      <table>
        ${t.routes.map(([route, what]) => `<tr><td><code>${esc(route)}</code></td><td>${esc(what)}</td></tr>`).join("\n        ")}
      </table>
    </section>`,
  ).join("\n");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>gh.kayanshah.com — GitHub README tools</title>
  <link rel="canonical" href="https://gh.kayanshah.com/">
  <meta name="description" content="Streak stats, summary cards, activity graph, project cards, contribution chart and follower badges for GitHub profile READMEs.">
  <style>
    :root { color-scheme: light dark; --bg: #fff; --fg: #1f2328; --muted: #59636e; --line: #d1d9e0; --card: #f6f8fa; --accent: #0969da; }
    @media (prefers-color-scheme: dark) { :root { --bg: #0d1117; --fg: #e6edf3; --muted: #9198a1; --line: #3d444d; --card: #151b23; --accent: #4493f8; } }
    * { box-sizing: border-box; }
    body { margin: 0; background: var(--bg); color: var(--fg); font: 16px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; }
    main { max-width: 920px; margin: 0 auto; padding: 48px 20px 64px; }
    h1 { margin: 0 0 4px; font-size: 28px; }
    .lead { margin: 0 0 32px; color: var(--muted); }
    nav { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 32px; }
    nav a { padding: 4px 12px; border: 1px solid var(--line); border-radius: 999px; color: var(--fg); text-decoration: none; font-size: 14px; }
    nav a:hover { border-color: var(--accent); }
    .tool { border: 1px solid var(--line); border-radius: 12px; padding: 20px; margin-bottom: 20px; background: var(--card); }
    .tool header { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; flex-wrap: wrap; }
    .tool h2 { margin: 0; font-size: 20px; }
    .tool p { margin: 6px 0 14px; color: var(--muted); }
    .tool img { display: block; max-width: 100%; margin-bottom: 14px; }
    a { color: var(--accent); }
    .open { font-size: 14px; text-decoration: none; }
    table { width: 100%; border-collapse: collapse; font-size: 14px; }
    td { padding: 6px 0; border-top: 1px solid var(--line); vertical-align: top; }
    td:first-child { padding-right: 16px; width: 60%; }
    code { font: 13px/1.4 ui-monospace, SFMono-Regular, Menlo, monospace; word-break: break-all; }
    footer { color: var(--muted); font-size: 14px; }
  </style>
</head>
<body>
  <main>
    <h1>GitHub README tools</h1>
    <p class="lead">Every card, graph and badge for a GitHub profile README, on one domain. Swap <code>NAME</code> for any GitHub username.</p>
    <nav>${TOOLS.map((t) => `<a href="#${t.id}">${t.icon} ${esc(t.name)}</a>`).join("")}</nav>
${sections}
    <footer>Source: <a href="https://github.com/KayanShah/gh-tools">KayanShah/gh-tools</a></footer>
  </main>
</body>
</html>`;
}
