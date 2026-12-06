// TypeScript port of kayan-github-chart-api (Sinatra app.rb + color.rb) and the
// githubchart 4.0.0 / githubstats 4.0.1 / svgplot gems it renders with. Mounted at /chart.
import { Router, type Response } from "express";

const APP_SCHEMES: Record<string, string[]> = {
  default: ["#eeeeee", "#d6e685", "#8cc665", "#44a340", "#1e6823"],
  halloween: ["#EEEEEE", "#FFEE4A", "#FFC501", "#FE9600", "#03001C"],
  teal: ["#EEEEEE", "#7FFFD4", "#76EEC6", "#66CDAA", "#458B74"],
  nord: ["#2e3440", "#d8dee9", "#88c1d0", "#80a1c1", "#4c566a"],
};
// githubchart's own default (used for /:username)
const GEM_DEFAULT = ["#eeeeee", "#c6e48b", "#7bc96f", "#239a3b", "#196127"];

const toRgb = (hexColor: string) => {
  const pairs = hexColor.replace(/#/g, "").match(/../g) ?? [];
  return [0, 1, 2].map((i) => (pairs[i] ? parseInt(pairs[i], 16) || 0 : 0));
};
const hex2 = (n: number) => n.toString(16).padStart(2, "0");
export const darkenColor = (hexColor: string, amount = 0.4) =>
  "#" + toRgb(hexColor).map((c) => hex2(Math.round(c * amount))).join("");
export const lightenColor = (hexColor: string, amount = 0.6) =>
  "#" + toRgb(hexColor).map((c) => hex2(Math.min(Math.round(c + 255 * amount), 255))).join("");

// ---- githubstats ----
const GITHUB_MAGIC = 3.77972616981;
type Point = { date: string; score: number };
const wday = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();
const shift = (date: string, n: number) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

async function download(user: string): Promise<Point[]> {
  const url = `${process.env.GITHUB_URL || "https://github.com"}/users/${user}/contributions`;
  const res = await fetch(url, { headers: { "User-Agent": "githubchart" } });
  if (res.status !== 200) throw new Error(`Failed loading data from GitHub: ${url} ${res.status}`);
  const html = await res.text();
  const grid = html.slice(Math.max(0, html.indexOf("ContributionCalendar-grid")));
  const points: Point[] = [];
  for (const m of grid.matchAll(/<td\b[^>]*>/g)) {
    const tag = m[0];
    if (!/class="[^"]*\bContributionCalendar-day\b/.test(tag)) continue;
    const date = /data-date="([^"]+)"/.exec(tag)?.[1];
    const level = /data-level="([^"]+)"/.exec(tag)?.[1];
    if (date && level !== undefined) points.push({ date, score: parseInt(level, 10) || 0 });
  }
  return points;
}

class Stats {
  raw: Point[];
  constructor(points: Point[]) {
    this.raw = [...points].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  }
  get scores() {
    return this.raw.map((p) => p.score);
  }
  get max() {
    return this.raw.reduce((best, p) => (p.score > best.score ? p : best), this.raw[0]);
  }
  get mean() {
    return this.scores.reduce((a, b) => a + b, 0) / this.raw.length;
  }
  get stdVar() {
    const mean = this.mean;
    const first = this.raw.reduce((acc, p) => acc + (p.score - mean) ** 2, 0);
    return Math.sqrt(first / (this.raw.length - 1));
  }
  get outliers() {
    const scores = this.scores;
    if (new Set(scores).size < 5) return [];
    const mean = this.mean;
    const std = this.stdVar;
    return [...new Set(scores.filter((x) => Math.abs((mean - x) / std) > GITHUB_MAGIC))];
  }
  get ghOutliers() {
    const max = this.max.score;
    return this.outliers.slice(0, max - this.mean < 6 || max < 15 ? 1 : 3);
  }
  get quartileBoundaries() {
    const gh = this.ghOutliers;
    const kept = this.scores.filter((x) => !gh.includes(x));
    const top = kept.length ? Math.max(...kept) : 0;
    let range: number[] = [];
    for (let i = 1; i <= top; i++) range.push(i);
    if (range.length === 0) range = [0, 0, 0];
    const mids = [1, 2, 3].map((q) => {
      const index = Math.floor((q * range.length) / 4) - 1;
      return range[index < 0 ? range.length + index : index];
    });
    const bounds = [...new Set([...mids, this.max.score])].sort((a, b) => a - b);
    return [...Array(Math.max(0, 5 - bounds.length)).fill(0), ...bounds];
  }
  quartile(score: number, bounds: number[]): number {
    return bounds.filter((b) => score > b).length;
  }
  pad(fill = -1): Point[] {
    const data = [...this.raw];
    while (wday(data[0].date) !== 0) data.unshift({ date: shift(data[0].date, -1), score: fill });
    while (wday(data[data.length - 1].date) !== 6) data.push({ date: shift(data[data.length - 1].date, 1), score: fill });
    return data;
  }
}

// ---- svgplot serialisation ----
const CUBE_SIZE = 12;
const X_PAD = 27;
const Y_PAD = 20;
const SHARED_STYLE: [string, string][] = [
  ["fill", "#767676"],
  ["text-anchor", "start"],
  ["text-align", "center"],
  ["font-family", "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif, 'Apple Color Emoji', 'Segoe UI Emoji', 'Segoe UI Symbol'"],
  ["white-space", "nowrap"],
];
const style = (pairs: [string, string][]) => pairs.map(([k, v]) => `${k}:${v};`).join("");
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function renderSvg(stats: Stats, colors: string[]): string {
  const padded = stats.pad(-1);
  const columns = padded.length / 7;
  const bounds = stats.quartileBoundaries;
  let body = "";
  // Matrix rows are weekdays, columns are weeks; iterate row-major like Matrix#each_with_index
  for (let y = 0; y < 7; y++) {
    for (let x = 0; x < columns; x++) {
      const point = padded[x * 7 + y];
      if (point.score === -1) continue;
      const fill = colors[stats.quartile(point.score, bounds)];
      body += `<rect style="${style([["fill", fill], ["shape-rendering", "crispedges"]])}" data-score="${point.score}" data-date="${point.date}" x="${x * CUBE_SIZE + X_PAD}" y="${y * CUBE_SIZE + Y_PAD}" width="10" height="10"/>`;
    }
  }
  for (const point of stats.raw.slice(0, 7)) {
    const index = wday(point.date);
    const s: [string, string][] = [...SHARED_STYLE, ["font-size", "9px"]];
    if (![1, 3, 5].includes(index)) s.push(["display", "none"]);
    const yPos = CUBE_SIZE * index + (index > 3 ? 29 : 28);
    body += `<text style="${style(s)}" x="0" y="${yPos}">${WEEKDAYS[index]}</text>`;
  }
  const monthOf = (date: string) => MONTHS[parseInt(date.slice(5, 7), 10) - 1];
  const list = stats.raw.filter((p) => wday(p.date) === 0);
  if (wday(stats.raw[0].date) !== 0) list.unshift(stats.raw[0]);
  const names = list.map((p) => monthOf(p.date));
  const offsets: [string, number][] = [];
  let acc = 0;
  for (let i = 0; i < names.length; ) {
    let j = i;
    while (j < names.length && names[j] === names[i]) j++;
    acc += j - i;
    offsets.push([names[i], acc - (j - i)]);
    i = j;
  }
  if (offsets[1] && [1, 2].includes(offsets[1][1])) offsets.shift();
  for (const [month, offset] of offsets) {
    if (offset > 50) continue;
    body += `<text style="${style([...SHARED_STYLE, ["font-size", "10px"]])}" x="${CUBE_SIZE * offset + X_PAD}" y="10">${month}</text>`;
  }
  const width = CUBE_SIZE * columns + X_PAD;
  const height = CUBE_SIZE * 7 + Y_PAD;
  return (
    `<?xml version="1.0" standalone="no"?>\n<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">` +
    `<svg version="1.1" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}">${body}</svg>`
  );
}

async function chart(user: string, colors: string[]): Promise<string> {
  const points = await download(user);
  if (points.length === 0) throw new Error(`Failed to find data for ${user} on GitHub`);
  return renderSvg(new Stats(points), colors);
}

async function send(res: Response, user: string, colors: string[]) {
  try {
    const svg = await chart(user, colors);
    res.setHeader("Cache-Control", `max-age=${60 * 60 * 24}`);
    res.setHeader("Content-Type", "image/svg+xml");
    res.send(svg);
  } catch (e) {
    res.status(500).type("text/plain").send(`Internal Server Error: ${(e as Error).message}`);
  }
}

export const chartRouter = Router({ strict: true });

const chomp = (s: string) => (s.endsWith(".svg") ? s.slice(0, -4) : s);

chartRouter.get("/:username", (req, res) => send(res, chomp(req.params.username), GEM_DEFAULT));

chartRouter.get("/:base/:username", (req, res) => {
  const base = req.params.base;
  const username = chomp(req.params.username);
  let scheme: string[];
  if (base in APP_SCHEMES) {
    scheme = APP_SCHEMES[base];
  } else {
    const baseColor = "#" + base;
    scheme = ["#EEEEEE", lightenColor(baseColor, 0.3), lightenColor(baseColor, 0.2), baseColor, darkenColor(baseColor, 0.8)];
  }
  return send(res, username, scheme);
});

export { Stats };
