import "./env.js";
import express, { type Request, type Response, type NextFunction } from "express";
import cors from "cors";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { streakRouter } from "../tools/streak/router.js";
import { chartRouter } from "../tools/chart/router.js";

// Summary cards (github-profile-summary-cards)
import cardsProfileDetails from "../tools/cards/api/cards/profile-details.js";
import cardsReposPerLanguage from "../tools/cards/api/cards/repos-per-language.js";
import cardsMostCommitLanguage from "../tools/cards/api/cards/most-commit-language.js";
import cardsStats from "../tools/cards/api/cards/stats.js";
import cardsProductiveTime from "../tools/cards/api/cards/productive-time.js";
import cardsTheme from "../tools/cards/api/theme.js";

// Project cards (github-readme-stats fork)
import pinStats from "../tools/pin/api/index.js";
import pinPin from "../tools/pin/api/pin.js";
import pinTopLangs from "../tools/pin/api/top-langs.js";
import pinGist from "../tools/pin/api/gist.js";
import pinWakatime from "../tools/pin/api/wakatime.js";
import pinStatusUp from "../tools/pin/api/status/up.js";
import pinStatusPatInfo from "../tools/pin/api/status/pat-info.js";

// Activity graph
import { Handlers as GraphHandlers } from "../tools/graph/handlers.js";

// Follower badges
import badgeThankYou from "../tools/badge/thank-you.js";
import badgeGoal from "../tools/badge/goal.js";
import badgeStars from "../tools/badge/stars.js";

import { homePage } from "./home.js";

type Handler = (req: any, res: any) => unknown;
const wrap =
  (handler: Handler) =>
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await handler(req, res);
    } catch (error) {
      next(error);
    }
  };

const app = express();
app.disable("x-powered-by");
app.set("strict routing", true);
app.set("query parser", "extended");

// Static files in /public are served by Vercel's CDN before this function runs;
// serve them first here too so local runs behave the same.
const publicDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public");
app.use(express.static(publicDir, { redirect: false, index: ["index.html"] }));

// Home
app.get("/", (_req, res) => {
  res.setHeader("Cache-Control", "public, max-age=3600");
  res.type("html").send(homePage());
});

// /streak — github-readme-streak-stats (was /, /demo/)
app.use("/streak", streakRouter);

// /cards — github-profile-summary-cards (was /api/cards/*, /api/theme)
const cardsCache = (_req: Request, res: Response, next: NextFunction) => {
  res.setHeader("cache-control", "public, max-age=21600, s-maxage=21600, stale-while-revalidate=14400");
  next();
};
app.get("/cards/api/cards/profile-details", cardsCache, wrap(cardsProfileDetails));
app.get("/cards/api/cards/repos-per-language", cardsCache, wrap(cardsReposPerLanguage));
app.get("/cards/api/cards/most-commit-language", cardsCache, wrap(cardsMostCommitLanguage));
app.get("/cards/api/cards/stats", cardsCache, wrap(cardsStats));
app.get("/cards/api/cards/productive-time", cardsCache, wrap(cardsProductiveTime));
app.all("/cards/api/theme", cors({ credentials: true, origin: true }), wrap(cardsTheme));

// /graph — github-readme-activity-graph (was /, /graph, /data)
const graph = new GraphHandlers();
app.get("/graph/graph", cors(), wrap(graph.getGraph));
app.get("/graph/data", cors(), wrap(graph.getData));

// /pin — project cards / github-readme-stats (was /api, /api/pin, /api/top-langs, ...)
for (const [route, handler] of [
  ["/pin/api", pinStats],
  ["/pin/api/pin", pinPin],
  ["/pin/api/top-langs", pinTopLangs],
  ["/pin/api/gist", pinGist],
  ["/pin/api/wakatime", pinWakatime],
  ["/pin/api/status/up", pinStatusUp],
  ["/pin/api/status/pat-info", pinStatusPatInfo],
] as [string, Handler][]) {
  app.get([route, `${route}/`], wrap(handler));
}

// /chart — githubchart-api (was /:username, /:base/:username)
app.use("/chart", chartRouter);

// /badge — follower badges (was /api/thank-you, /api/goal, /api/stars)
app.get("/badge/api/thank-you", wrap(badgeThankYou));
app.get("/badge/api/goal", wrap(badgeGoal));
app.get("/badge/api/stars", wrap(badgeStars));

// Bare prefixes redirect to their trailing-slash landing pages.
for (const prefix of ["cards", "graph", "pin", "chart"]) {
  app.get(`/${prefix}`, (req, res) => {
    const qs = req.originalUrl.includes("?") ? req.originalUrl.slice(req.originalUrl.indexOf("?")) : "";
    res.redirect(301, `/${prefix}/${qs}`);
  });
}
app.get("/badge", (_req, res) => res.redirect(302, "/#badge"));

app.use((_req, res) => {
  res.status(404).type("text/plain").send("Not found. See https://gh.kayanshah.com/ for the list of tools.");
});

app.use((error: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error(error);
  if (!res.headersSent) res.status(500).type("text/plain").send("Internal Server Error");
});

export default app;
