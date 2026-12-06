// TypeScript port of github-readme-streak-stats api/stats.php + whitelist.php.
// All dates are handled in UTC, matching the PHP deployment (server time zone UTC).

export class StreakError extends Error {
  constructor(message: string, public code: number) {
    super(message);
  }
}

export interface Streak {
  start: string;
  end: string;
  length: number;
}

export interface StreakStats {
  mode: "daily" | "weekly";
  totalContributions: number;
  firstContribution: string;
  longestStreak: Streak;
  currentStreak: Streak;
  excludedDays?: string[];
}

type GraphResponse = {
  data?: {
    user?: {
      createdAt?: string;
      contributionsCollection?: {
        contributionYears?: number[];
        contributionCalendar?: {
          weeks: { contributionDays: { contributionCount: number; date: string }[] }[];
        };
      };
    };
  };
  errors?: { message?: string; type?: string }[];
  message?: string;
};

export const ymd = (d: Date) => d.toISOString().slice(0, 10);
const parseYmd = (s: string) => new Date(`${s}T00:00:00Z`);
const addDays = (s: string, n: number) => {
  const d = parseYmd(s);
  d.setUTCDate(d.getUTCDate() + n);
  return ymd(d);
};
export const todayYmd = () => ymd(new Date());

export function isWhitelisted(user: string): boolean {
  const whitelist = (process.env.WHITELIST ?? "")
    .split(",")
    .filter((x) => x !== "")
    .map((x) => x.trim());
  return whitelist.length === 0 || whitelist.includes(user);
}

function buildContributionGraphQuery(user: string, year: number): string {
  const start = `${year}-01-01T00:00:00Z`;
  const end = `${year}-12-31T23:59:59Z`;
  return `query {
        user(login: "${user}") {
            createdAt
            contributionsCollection(from: "${start}", to: "${end}") {
                contributionYears
                contributionCalendar {
                    weeks {
                        contributionDays {
                            contributionCount
                            date
                        }
                    }
                }
            }
        }
    }`;
}

// Token pool: TOKEN, TOKEN2, TOKEN3, ... (GITHUB_TOKEN is accepted as a fallback for TOKEN)
let allTokens: string[] | null = null;

function getGitHubTokens(): string[] {
  if (allTokens) return allTokens;
  const tokens: string[] = [];
  const first = process.env.TOKEN ?? process.env.GITHUB_TOKEN;
  if (first) tokens.push(first);
  for (let i = 2; process.env[`TOKEN${i}`]; i++) tokens.push(process.env[`TOKEN${i}`] as string);
  allTokens = tokens;
  return tokens;
}

export function hasTokens(): boolean {
  return getGitHubTokens().length > 0;
}

function getGitHubToken(): string {
  const tokens = getGitHubTokens();
  if (tokens.length === 0) throw new StreakError("There is no GitHub token available.", 500);
  return tokens[Math.floor(Math.random() * tokens.length)];
}

function removeGitHubToken(token: string): void {
  allTokens = (allTokens ?? []).filter((t) => t !== token);
  if (allTokens.length === 0) {
    throw new StreakError(
      "We are being rate-limited! Check <a href='https://git.io/streak-ratelimit' font-weight='bold'>git.io/streak-ratelimit</a> for details.",
      429,
    );
  }
}

async function graphQL(query: string, token: string): Promise<{ text: string; decoded: GraphResponse | null }> {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `bearer ${token}`,
      "Content-Type": "application/json",
      Accept: "application/vnd.github.v4.idl",
      "User-Agent": "GitHub-Readme-Streak-Stats",
    },
    body: JSON.stringify({ query }),
  });
  const text = await res.text();
  let decoded: GraphResponse | null = null;
  try {
    decoded = JSON.parse(text);
  } catch {
    decoded = null;
  }
  return { text, decoded };
}

const errorMessage = (d: GraphResponse | null) => d?.errors?.[0]?.message ?? d?.message ?? "An API error occurred.";

async function executeContributionGraphRequests(user: string, years: number[]): Promise<Record<number, GraphResponse>> {
  const tokens: Record<number, string> = {};
  const pending = years.map((year) => {
    tokens[year] = getGitHubToken();
    return graphQL(buildContributionGraphQuery(user, year), tokens[year]).then(
      (r) => ({ ...r, netError: null as unknown }),
      (netError) => ({ text: "", decoded: null as GraphResponse | null, netError }),
    );
  });
  const results = await Promise.all(pending);
  const responses: Record<number, GraphResponse> = {};
  for (let i = 0; i < years.length; i++) {
    const year = years[i];
    let { decoded } = results[i];
    const { netError } = results[i];
    if (!decoded || !decoded.data || (decoded.errors && decoded.errors.length > 0)) {
      const message = errorMessage(decoded);
      const errorType = decoded?.errors?.[0]?.type ?? "";
      if (netError) {
        throw new StreakError(`cURL error: ${(netError as Error).message ?? String(netError)}`, 500);
      } else if (errorType === "NOT_FOUND") {
        throw new StreakError("Could not find a user with that name.", 404);
      }
      if (message.includes("rate limit exceeded")) removeGitHubToken(tokens[year]);
      console.error(`First attempt to decode response for ${user}'s ${year} contributions failed. ${message}`);
      // retry once
      const token = getGitHubToken();
      const retry = await graphQL(buildContributionGraphQuery(user, year), token).catch(() => ({ text: "", decoded: null }));
      decoded = retry.decoded;
      if (!decoded || !decoded.data) {
        const retryMessage = errorMessage(decoded);
        if (retryMessage.includes("rate limit exceeded")) removeGitHubToken(token);
        console.error(`Failed to decode response for ${user}'s ${year} contributions after 2 attempts. ${retryMessage}`);
        continue;
      }
    }
    responses[year] = decoded;
  }
  return responses;
}

export async function getContributionGraphs(user: string, startingYear: number | null = null): Promise<Record<number, GraphResponse>> {
  if (!isWhitelisted(user)) throw new StreakError("User not in whitelist.", 403);
  const currentYear = new Date().getUTCFullYear();
  const responses = await executeContributionGraphRequests(user, [currentYear]);
  const created = responses[currentYear]?.data?.user?.createdAt;
  if (!created) throw new StreakError("Failed to retrieve contributions. This is likely a GitHub API issue.", 500);
  const userCreatedYear = parseInt(created.split("-")[0], 10);
  let minimumYear = startingYear || userCreatedYear;
  minimumYear = Math.max(minimumYear, 2005);
  const yearsToRequest: number[] = [];
  // PHP range() counts down when start > end, so mirror that behaviour
  const last = currentYear - 1;
  if (minimumYear <= last) for (let y = minimumYear; y <= last; y++) yearsToRequest.push(y);
  else for (let y = minimumYear; y >= last; y--) yearsToRequest.push(y);
  const contributionYears = responses[currentYear]?.data?.user?.contributionsCollection?.contributionYears ?? [];
  const firstContributionYear = contributionYears[contributionYears.length - 1] ?? userCreatedYear;
  if (firstContributionYear < 2005) yearsToRequest.unshift(firstContributionYear);
  const older = await executeContributionGraphRequests(user, yearsToRequest);
  // PHP's `+=` keeps existing keys
  for (const [year, value] of Object.entries(older)) if (!(Number(year) in responses)) responses[Number(year)] = value;
  return responses;
}

export function getContributionDates(graphs: Record<number, GraphResponse>): Map<string, number> {
  const contributions = new Map<string, number>();
  const today = todayYmd();
  const tomorrow = addDays(today, 1);
  const years = Object.keys(graphs).map(Number).sort((a, b) => a - b);
  for (const year of years) {
    const weeks = graphs[year].data?.user?.contributionsCollection?.contributionCalendar?.weeks ?? [];
    for (const week of weeks) {
      for (const day of week.contributionDays) {
        if (day.date <= today || (day.date === tomorrow && day.contributionCount > 0)) {
          // keep PHP array semantics: an existing key keeps its position, value is overwritten
          contributions.set(day.date, day.contributionCount);
        }
      }
    }
  }
  return contributions;
}

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function normalizeDays(days: string[]): string[] {
  return days
    .map((d) => {
      const lower = d.trim().toLowerCase();
      const day = (lower.charAt(0).toUpperCase() + lower.slice(1)).slice(0, 3);
      return DAY_NAMES.includes(day) ? day : null;
    })
    .filter((d): d is string => !!d);
}

function isExcludedDay(date: string, excludedDays: string[]): boolean {
  if (excludedDays.length === 0) return false;
  return excludedDays.includes(DAY_NAMES[parseYmd(date).getUTCDay()]);
}

export function getContributionStats(contributions: Map<string, number>, excludedDays: string[] = []): StreakStats {
  if (contributions.size === 0) throw new StreakError("No contributions found.", 204);
  const keys = [...contributions.keys()];
  const today = keys[keys.length - 1];
  const first = keys[0];
  const stats: StreakStats = {
    mode: "daily",
    totalContributions: 0,
    firstContribution: "",
    longestStreak: { start: first, end: first, length: 0 },
    currentStreak: { start: first, end: first, length: 0 },
    excludedDays,
  };
  for (const [date, count] of contributions) {
    stats.totalContributions += count;
    if (count > 0 || (stats.currentStreak.length > 0 && isExcludedDay(date, excludedDays))) {
      stats.currentStreak.length++;
      stats.currentStreak.end = date;
      if (stats.currentStreak.length === 1) stats.currentStreak.start = date;
      if (!stats.firstContribution) stats.firstContribution = date;
      if (stats.currentStreak.length > stats.longestStreak.length) {
        stats.longestStreak = { ...stats.currentStreak };
      }
    } else if (date !== today) {
      stats.currentStreak = { start: today, end: today, length: 0 };
    }
  }
  return stats;
}

export function getPreviousSunday(date: string): string {
  return addDays(date, -parseYmd(date).getUTCDay());
}

export function getWeeklyContributionStats(contributions: Map<string, number>): StreakStats {
  if (contributions.size === 0) throw new StreakError("No contributions found.", 204);
  const keys = [...contributions.keys()];
  const thisWeek = getPreviousSunday(keys[keys.length - 1]);
  const firstWeek = getPreviousSunday(keys[0]);
  const stats: StreakStats = {
    mode: "weekly",
    totalContributions: 0,
    firstContribution: "",
    longestStreak: { start: firstWeek, end: firstWeek, length: 0 },
    currentStreak: { start: firstWeek, end: firstWeek, length: 0 },
  };
  const weeks = new Map<string, number>();
  for (const [date, count] of contributions) {
    const week = getPreviousSunday(date);
    if (!weeks.has(week)) weeks.set(week, 0);
    if (count > 0) {
      weeks.set(week, (weeks.get(week) as number) + count);
      if (!stats.firstContribution) stats.firstContribution = date;
    }
  }
  for (const [week, count] of weeks) {
    stats.totalContributions += count;
    if (count > 0) {
      stats.currentStreak.length++;
      stats.currentStreak.end = week;
      if (stats.currentStreak.length === 1) stats.currentStreak.start = week;
      if (stats.currentStreak.length > stats.longestStreak.length) {
        stats.longestStreak = { ...stats.currentStreak };
      }
    } else if (week !== thisWeek) {
      stats.currentStreak = { start: thisWeek, end: thisWeek, length: 0 };
    }
  }
  return stats;
}

// In-memory replacement for cache.php (24h, keyed by user + options)
export const CACHE_DURATION = 24 * 60 * 60;
const cache = new Map<string, { at: number; stats: StreakStats }>();

export function getCachedStats(key: string): StreakStats | null {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > CACHE_DURATION * 1000) {
    cache.delete(key);
    return null;
  }
  return hit.stats;
}

export function setCachedStats(key: string, stats: StreakStats): void {
  if (cache.size > 500) cache.delete(cache.keys().next().value as string);
  cache.set(key, { at: Date.now(), stats });
}
