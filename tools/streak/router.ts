// Routes for the streak card, mounted at /streak (port of api/index.php and api/demo/preview.php)
import { Router, type Request, type Response } from "express";
import {
  CACHE_DURATION,
  StreakError,
  getCachedStats,
  getContributionDates,
  getContributionGraphs,
  getContributionStats,
  getPreviousSunday,
  getWeeklyContributionStats,
  hasTokens,
  normalizeDays,
  setCachedStats,
  todayYmd,
  ymd,
  type StreakStats,
} from "./stats.js";
import {
  convertHexColors,
  generateCard,
  generateErrorCard,
  phpJsonEncode,
  removeAnimations,
  type Params,
} from "./card.js";
import { renderDemoPage } from "./demo.js";
import { svgToPng } from "../shared/png.js";

/** Flatten query params like PHP's $_REQUEST (last value wins for repeated keys) */
export function phpParams(req: Request): Params {
  const out: Params = {};
  for (const [key, value] of Object.entries(req.query)) {
    const v = Array.isArray(value) ? value[value.length - 1] : value;
    if (typeof v === "string") out[key] = v;
  }
  return out;
}

async function sendOutput(res: Response, output: StreakStats | string, params: Params, errorCode = 200) {
  const type = params.type ?? "svg";
  res.status(200); // always 200 so GitHub's image proxy shows error cards
  if (typeof output === "string") {
    // Error card: show it, but don't let Vercel's CDN or GitHub's image proxy keep it.
    res.setHeader("Cache-Control", "no-store, max-age=0");
    res.removeHeader("Expires");
  }
  if (type === "json") {
    const data = typeof output === "string" ? { error: output, code: errorCode } : output;
    res.setHeader("Content-Type", "application/json");
    res.send(phpJsonEncode(data));
    return;
  }
  let svg = typeof output === "string" ? generateErrorCard(output, params) : generateCard(output, params);
  svg = convertHexColors(svg);
  if (type === "png") {
    try {
      const width = parseInt(svg.replace(/[\s\S]*?width=["'](\d+)px["'][\s\S]*/, "$1"), 10);
      const height = parseInt(svg.replace(/[\s\S]*?height=["'](\d+)px["'][\s\S]*/, "$1"), 10);
      const png = await svgToPng(removeAnimations(svg.trim()).replace(/\n/g, " "), width, height);
      res.setHeader("Content-Type", "image/png");
      res.send(png);
    } catch (e) {
      res.status(500);
      res.setHeader("Content-Type", "image/svg+xml");
      res.send(generateErrorCard(`Failed to convert SVG to PNG: ${(e as Error).message}`, params));
    }
    return;
  }
  if (params.disable_animations === "true") svg = removeAnimations(svg);
  res.setHeader("Content-Type", "image/svg+xml");
  res.send(svg);
}

export const streakRouter = Router({ strict: true });

const cardHandler = async (req: Request, res: Response) => {
  const params = phpParams(req);
  if (!hasTokens()) {
    await sendOutput(res, "Missing token in config. Check Contributing.md for details.", params, 500);
    return;
  }
  const cacheSeconds = CACHE_DURATION;
  res.setHeader("Expires", new Date(Date.now() + cacheSeconds * 1000).toUTCString());
  res.setHeader("Last-Modified", new Date().toUTCString());
  res.setHeader("Cache-Control", `public, max-age=${cacheSeconds}`);

  if (params.user === undefined) {
    res.redirect(302, "/streak/demo/");
    return;
  }
  try {
    const user = params.user.replace(/[^a-zA-Z0-9-]/g, "");
    const startingYear = params.starting_year !== undefined ? parseInt(params.starting_year, 10) || 0 : null;
    const mode = params.mode ?? null;
    const excludeDaysRaw = params.exclude_days ?? "";
    const cacheKey = JSON.stringify([user.toLowerCase(), startingYear, mode, excludeDaysRaw]);
    const useCache = (process.env.DISABLE_CACHE ?? "").toLowerCase() !== "true";
    let stats = useCache ? getCachedStats(cacheKey) : null;
    if (!stats) {
      const graphs = await getContributionGraphs(user, startingYear);
      const contributions = getContributionDates(graphs);
      stats =
        mode === "weekly"
          ? getWeeklyContributionStats(contributions)
          : getContributionStats(contributions, normalizeDays(excludeDaysRaw.split(",")));
      if (useCache) setCachedStats(cacheKey, stats);
    }
    await sendOutput(res, stats, params);
  } catch (error) {
    const code = error instanceof StreakError ? error.code : 500;
    console.error(`Error ${code}: ${(error as Error).message}`);
    await sendOutput(res, (error as Error).message, params, code);
  }
};

streakRouter.get("/", cardHandler);
streakRouter.get("", cardHandler);

// Demo page (served with a trailing slash so its relative asset links resolve)
streakRouter.get("/demo", (_req, res) => res.redirect(301, "/streak/demo/"));
streakRouter.get(["/demo/", "/demo/index.php"], (req, res) => {
  res.setHeader("Content-Type", "text/html; charset=UTF-8");
  res.send(renderDemoPage(req.headers.cookie ?? ""));
});

// Demo preview card with sample data (port of api/demo/preview.php)
streakRouter.get("/demo/preview.php", async (req, res) => {
  const params = phpParams(req);
  const mode = params.mode ?? "daily";
  const daysAgo = (n: number) => ymd(new Date(Date.now() - n * 86400000));
  let demo: StreakStats = {
    mode: "daily",
    totalContributions: 2048,
    firstContribution: "2016-08-10",
    longestStreak: { start: "2021-12-19", end: "2022-03-14", length: 86 },
    currentStreak: { start: daysAgo(15), end: todayYmd(), length: 16 },
    excludedDays: normalizeDays((params.exclude_days ?? "").split(",")),
  };
  if (mode === "weekly") {
    demo = {
      mode: "weekly",
      totalContributions: 2048,
      firstContribution: "2016-08-10",
      longestStreak: { start: "2021-12-19", end: "2022-03-13", length: 13 },
      currentStreak: { start: getPreviousSunday(daysAgo(15)), end: getPreviousSunday(todayYmd()), length: 3 },
    };
  }
  try {
    await sendOutput(res, demo, params);
  } catch (error) {
    const code = error instanceof StreakError ? error.code : 500;
    await sendOutput(res, (error as Error).message, params, code);
  }
});
