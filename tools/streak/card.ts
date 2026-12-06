// TypeScript port of github-readme-streak-stats api/card.php
import THEMES_JSON from "./data/themes.json" with { type: "json" };
import TRANSLATIONS_JSON from "./data/translations.json" with { type: "json" };
import CSS_COLORS_JSON from "./data/colors.json" with { type: "json" };
import type { StreakStats } from "./stats.js";

export type Params = Record<string, string | undefined>;
type Theme = Record<string, string>;

export const THEMES = THEMES_JSON as Record<string, Theme>;
export const TRANSLATIONS = TRANSLATIONS_JSON as Record<string, Record<string, string | boolean> | string>;
const CSS_COLORS = CSS_COLORS_JSON as string[];

/** PHP converts floats to strings with 14 significant digits */
export const phpNum = (n: number): string => {
  if (Number.isInteger(n)) return String(n);
  return String(parseFloat(n.toPrecision(14)));
};

export const htmlspecialchars = (s: string): string =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");

const intlLocale = (locale: string): string => {
  const candidate = locale.replace(/_/g, "-");
  try {
    const canonical = Intl.getCanonicalLocales(candidate)[0] ?? "en";
    // CLDR 48+ switched plain Arabic to Latin digits; PHP's ICU (the original output) uses
    // Arabic-Indic digits, except in the Maghreb locales. Pin it so output is ICU-independent.
    if (/^ar(-|$)/.test(canonical) && !/-u-/.test(canonical) && !/-(DZ|MA|TN|LY|EH)$/.test(canonical)) {
      return `${canonical}-u-nu-arab`;
    }
    return canonical;
  } catch {
    return "en";
  }
};

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Subset of PHP date() formatting for a date at midnight UTC */
export function phpDate(format: string, d: Date): string {
  const Y = d.getUTCFullYear();
  const m = d.getUTCMonth();
  const j = d.getUTCDate();
  const w = d.getUTCDay();
  const pad = (n: number, l = 2) => String(n).padStart(l, "0");
  const isLeap = (Y % 4 === 0 && Y % 100 !== 0) || Y % 400 === 0;
  const startOfYear = Date.UTC(Y, 0, 1);
  const z = Math.round((d.getTime() - startOfYear) / 86400000);
  const isoWeek = () => {
    const t = new Date(Date.UTC(Y, m, j));
    const dayNum = t.getUTCDay() || 7;
    t.setUTCDate(t.getUTCDate() + 4 - dayNum);
    const yStart = Date.UTC(t.getUTCFullYear(), 0, 1);
    return { week: Math.ceil(((t.getTime() - yStart) / 86400000 + 1) / 7), year: t.getUTCFullYear() };
  };
  const suffix = () => {
    if (j % 100 >= 11 && j % 100 <= 13) return "th";
    return ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[j % 10] ?? "th";
  };
  let out = "";
  for (let i = 0; i < format.length; i++) {
    const c = format[i];
    switch (c) {
      case "d": out += pad(j); break;
      case "D": out += DAYS[w].slice(0, 3); break;
      case "j": out += j; break;
      case "l": out += DAYS[w]; break;
      case "N": out += w || 7; break;
      case "S": out += suffix(); break;
      case "w": out += w; break;
      case "z": out += z; break;
      case "W": out += pad(isoWeek().week); break;
      case "F": out += MONTHS[m]; break;
      case "m": out += pad(m + 1); break;
      case "M": out += MONTHS[m].slice(0, 3); break;
      case "n": out += m + 1; break;
      case "t": out += new Date(Date.UTC(Y, m + 1, 0)).getUTCDate(); break;
      case "L": out += isLeap ? 1 : 0; break;
      case "o": out += isoWeek().year; break;
      case "X": case "x": case "Y": out += Y; break;
      case "y": out += pad(Y % 100); break;
      case "a": out += "am"; break;
      case "A": out += "AM"; break;
      case "B": out += "041"; break;
      case "g": case "h": out += c === "h" ? "12" : "12"; break;
      case "G": out += "0"; break;
      case "H": case "i": case "s": out += "00"; break;
      case "u": out += "000000"; break;
      case "v": out += "000"; break;
      case "e": case "T": out += c === "e" ? "UTC" : "UTC"; break;
      case "I": out += "0"; break;
      case "O": out += "+0000"; break;
      case "P": out += "+00:00"; break;
      case "p": out += "Z"; break;
      case "Z": out += "0"; break;
      case "c": out += `${Y}-${pad(m + 1)}-${pad(j)}T00:00:00+00:00`; break;
      case "r": out += `${DAYS[w].slice(0, 3)}, ${pad(j)} ${MONTHS[m].slice(0, 3)} ${Y} 00:00:00 +0000`; break;
      case "U": out += Math.floor(d.getTime() / 1000); break;
      case "\\": i++; if (i < format.length) out += format[i]; break;
      default: out += c;
    }
  }
  return out;
}

export function formatDate(dateString: string, format: string | null | undefined, locale: string): string {
  const date = new Date(`${dateString}T00:00:00Z`);
  if (isNaN(date.getTime())) return "";
  let formatted: string;
  const sameYear = date.getUTCFullYear() === new Date().getUTCFullYear();
  if (format) {
    formatted = phpDate(sameYear ? format.replace(/\[.*?\]/g, "") : format.replace(/[[\]]/g, ""), date);
  } else {
    const options: Intl.DateTimeFormatOptions = sameYear
      ? { month: "short", day: "numeric", timeZone: "UTC" }
      : { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" };
    formatted = new Intl.DateTimeFormat(intlLocale(locale), options).format(date);
  }
  return htmlspecialchars(formatted);
}

function translateDays(days: string[], locale: string): string[] {
  if (locale === "en") return days;
  const formatter = new Intl.DateTimeFormat(intlLocale(locale), { weekday: "short", timeZone: "UTC" });
  const index = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  // 2023-01-01 was a Sunday
  return days.map((day) => formatter.format(new Date(Date.UTC(2023, 0, 1 + index.indexOf(day)))));
}

function getExcludingDaysText(excludedDays: string[], t: Record<string, string | boolean>, localeCode: string): string {
  const separator = (t["comma_separator"] as string) ?? ", ";
  const days = translateDays(excludedDays, localeCode).join(separator);
  return (t["Excluding {days}"] as string).replace("{days}", days);
}

export function normalizeThemeName(theme: string): string {
  return theme.replace(/_/g, "-").toLowerCase();
}

export function getRequestedTheme(params: Params): Theme {
  const selected = normalizeThemeName(params.theme ?? "default");
  const theme: Theme = { ...(THEMES[selected] ?? THEMES["default"]) };
  for (const prop of Object.keys(theme)) {
    const raw = params[prop];
    if (raw === undefined) continue;
    const param = raw.toLowerCase();
    if (/^([a-f0-9]{3}|[a-f0-9]{4}|[a-f0-9]{6}|[a-f0-9]{8})$/.test(param)) {
      theme[prop] = "#" + param;
    } else if (CSS_COLORS.includes(param)) {
      theme[prop] = param;
    } else if (prop === "background" && /^-?[0-9]+,[a-f0-9]{3,8}(,[a-f0-9]{3,8})+$/.test(param)) {
      theme[prop] = param;
    }
  }
  if (params.hide_border === "true") theme.border = "#0000";
  let gradient = "";
  const parts = (theme.background ?? "").split(",");
  if (parts.length >= 3) {
    theme.background = "url(#gradient)";
    gradient = `<linearGradient id='gradient' gradientTransform='rotate(${parts[0]})' gradientUnits='userSpaceOnUse'>`;
    const colors = parts.slice(1);
    colors.forEach((color, index) => {
      const offset = (index * 100) / (colors.length - 1);
      gradient += `<stop offset='${phpNum(offset)}%' stop-color='#${color}' />`;
    });
    gradient += "</linearGradient>";
  }
  theme.backgroundGradient = gradient;
  return theme;
}

function utf8WordWrap(str: string, width = 75, brk = "\n", cutLongWords = false): string {
  str = str.replace(new RegExp(`(.{1,${width}})(?:\\s|$)`, "gu"), `$1${brk}`);
  if (cutLongWords) str = str.replace(new RegExp(`(\\S{${width}})(?=\\S)`, "gu"), `$1${brk}`);
  while (brk && str.endsWith(brk)) str = str.slice(0, -brk.length);
  return str;
}

const utf8Strlen = (s: string) => [...s].length;

function splitLines(text: string, maxChars: number, line1Offset: number): string {
  if (maxChars > 0 && utf8Strlen(text) > maxChars && !text.includes("\n")) {
    if (text.includes(" - ")) text = text.split(" - ").join("\n- ");
    else text = utf8WordWrap(text, maxChars, "\n", true);
  }
  text = htmlspecialchars(text);
  return text.replace(/^(.*)\n(.*)/, `<tspan x='0' dy='${line1Offset}'>$1</tspan><tspan x='0' dy='16'>$2</tspan>`);
}

export function normalizeLocaleCode(localeCode: string): string {
  const m = /^([a-z]{2,3})(?:[_-]([a-z]{4}))?(?:[_-]([0-9]{3}|[a-z]{2}))?$/i.exec(localeCode);
  if (!m) return "en";
  const language = m[1].toLowerCase();
  const script = m[2] ? m[2].charAt(0).toUpperCase() + m[2].slice(1).toLowerCase() : "";
  const region = (m[3] ?? "").toUpperCase();
  return [language, script, region].filter(Boolean).join("_");
}

export function getTranslations(localeCode: string): Record<string, string | boolean> {
  let code = normalizeLocaleCode(localeCode);
  if (!(code in TRANSLATIONS)) code = code.split("_")[0];
  let t = TRANSLATIONS[code] ?? {};
  if (typeof t === "string") t = TRANSLATIONS[t] as Record<string, string | boolean>;
  return { ...(TRANSLATIONS["en"] as Record<string, string | boolean>), ...t };
}

const phpIntval = (v: string | undefined, fallback: number) => {
  if (v === undefined) return fallback;
  const n = parseInt(v.trim(), 10);
  return isNaN(n) ? 0 : n;
};

function getCardWidth(params: Params, numColumns = 3): number {
  return Math.max(100 * numColumns, phpIntval(params.card_width, 495));
}

function getCardHeight(params: Params): number {
  return Math.max(170, phpIntval(params.card_height, 195));
}

function formatNumber(num: number, localeCode: string, useShortNumbers: boolean): string {
  let suffix = "";
  if (useShortNumbers) {
    const units = ["", "K", "M", "B", "T"];
    let i = 0;
    for (; num >= 1000; i++) num /= 1000;
    suffix = units[i];
    num = Math.round(num * 10) / 10;
  }
  return new Intl.NumberFormat(intlLocale(localeCode), { maximumFractionDigits: 3 }).format(num) + suffix;
}

const borderRadiusParam = (params: Params) => {
  const v = params.border_radius;
  return v !== undefined && /^\s*-?\d+(\.\d+)?\s*$/.test(v) ? v.trim() : "4.5";
};

export function generateCard(stats: StreakStats, params: Params): string {
  const theme = getRequestedTheme(params);
  const localeCode = params.locale ?? "en";
  const t = getTranslations(localeCode);
  const direction = t["rtl"] ? "rtl" : "ltr";
  const dateFormat = params.date_format ?? (t["date_format"] as string | undefined) ?? null;
  const borderRadius = borderRadiusParam(params);
  const showTotal = (params.hide_total_contributions ?? "") !== "true";
  const showCurrent = (params.hide_current_streak ?? "") !== "true";
  const showLongest = (params.hide_longest_streak ?? "") !== "true";
  const numColumns = Number(showTotal) + Number(showCurrent) + Number(showLongest);
  const cardWidth = getCardWidth(params, numColumns);
  const rectWidth = cardWidth - 1;
  const columnWidth = numColumns > 0 ? cardWidth / numColumns : 0;
  const cardHeight = getCardHeight(params);
  const rectHeight = cardHeight - 1;
  const heightOffset = (cardHeight - 195) / 2;
  const barOffsets = [-999, -999];
  for (let i = 0; i < numColumns - 1; i++) barOffsets[i] = columnWidth * (i + 1);
  let columnOffsets: number[] = [];
  for (let i = 0; i < numColumns; i++) columnOffsets.push(columnWidth / 2 + columnWidth * i);
  if (direction === "rtl") columnOffsets = columnOffsets.reverse();
  let next = 0;
  const totalOffset = showTotal ? columnOffsets[next++] : -999;
  const currentOffset = showCurrent ? columnOffsets[next++] : -999;
  const longestOffset = showLongest ? columnOffsets[next++] : -999;
  const barHeightOffsets = [28 + heightOffset / 2, 170 + heightOffset];
  const sideOffsets = [48 + heightOffset, 84 + heightOffset, 114 + heightOffset];
  const currOffsets = [48 + heightOffset, 108 + heightOffset, 145 + heightOffset, 71 + heightOffset, 19.5 + heightOffset];
  const n = phpNum;
  const useShort = (params.short_numbers ?? "") === "true";

  const totalContributions = formatNumber(stats.totalContributions, localeCode, useShort);
  const firstContribution = formatDate(stats.firstContribution, dateFormat, localeCode);
  let totalRange = `${firstContribution} - ${t["Present"]}`;

  const currentStreak = formatNumber(stats.currentStreak.length, localeCode, useShort);
  const currentStart = formatDate(stats.currentStreak.start, dateFormat, localeCode);
  const currentEnd = formatDate(stats.currentStreak.end, dateFormat, localeCode);
  let currentRange = currentStart;
  if (currentStart !== currentEnd) currentRange += ` - ${currentEnd}`;

  const longestStreak = formatNumber(stats.longestStreak.length, localeCode, useShort);
  const longestStart = formatDate(stats.longestStreak.start, dateFormat, localeCode);
  const longestEnd = formatDate(stats.longestStreak.end, dateFormat, localeCode);
  let longestRange = longestStart;
  if (longestStart !== longestEnd) longestRange += ` - ${longestEnd}`;

  const maxLabels = numColumns > 0 ? Math.floor(cardWidth / numColumns / 7.5) : 0;
  const totalText = splitLines(t["Total Contributions"] as string, maxLabels, -9);
  const weekly = stats.mode === "weekly";
  const currentText = splitLines(t[weekly ? "Week Streak" : "Current Streak"] as string, maxLabels, -9);
  const longestText = splitLines(t[weekly ? "Longest Week Streak" : "Longest Streak"] as string, maxLabels, -9);

  const maxDates = numColumns > 0 ? Math.floor(cardWidth / numColumns / 6) : 0;
  totalRange = splitLines(totalRange, maxDates, 0);
  currentRange = splitLines(currentRange, maxDates, 0);
  longestRange = splitLines(longestRange, maxDates, 0);

  let excludedDays = "";
  if (stats.excludedDays && stats.excludedDays.length > 0) {
    const offset = direction === "rtl" ? cardWidth - 5 : 5;
    const text = getExcludingDaysText(stats.excludedDays, t, localeCode);
    excludedDays = `<g style='isolation: isolate'>
                <!-- Excluded Days -->
                <g transform='translate(${n(offset)},187)'>
                    <text stroke-width='0' text-anchor='right' fill='${theme.excludeDaysLabel}' stroke='none' font-family='"Segoe UI", Ubuntu, sans-serif' font-weight='400' font-size='10px' font-style='normal' style='opacity: 0; animation: fadein 0.5s linear forwards 0.9s'>
                        * ${text}
                    </text>
                </g>
            </g>`;
  }

  return `<svg xmlns='http://www.w3.org/2000/svg' xmlns:xlink='http://www.w3.org/1999/xlink'
                style='isolation: isolate' viewBox='0 0 ${cardWidth} ${cardHeight}' width='${cardWidth}px' height='${cardHeight}px' direction='${direction}'>
        <style>
            @keyframes currstreak {
                0% { font-size: 3px; opacity: 0.2; }
                80% { font-size: 34px; opacity: 1; }
                100% { font-size: 28px; opacity: 1; }
            }
            @keyframes fadein {
                0% { opacity: 0; }
                100% { opacity: 1; }
            }
        </style>
        <defs>
            <clipPath id='outer_rectangle'>
                <rect width='${cardWidth}' height='${cardHeight}' rx='${borderRadius}'/>
            </clipPath>
            <mask id='mask_out_ring_behind_fire'>
                <rect width='${cardWidth}' height='${cardHeight}' fill='white'/>
                <ellipse id='mask-ellipse' cx='${n(currentOffset)}' cy='32' rx='13' ry='18' fill='black'/>
            </mask>
            ${theme.backgroundGradient}
        </defs>
        <g clip-path='url(#outer_rectangle)'>
            <g style='isolation: isolate'>
                <rect stroke='${theme.border}' fill='${theme.background}' rx='${borderRadius}' x='0.5' y='0.5' width='${rectWidth}' height='${rectHeight}'/>
            </g>
            <g style='isolation: isolate'>
                <line x1='${n(barOffsets[0])}' y1='${n(barHeightOffsets[0])}' x2='${n(barOffsets[0])}' y2='${n(barHeightOffsets[1])}' vector-effect='non-scaling-stroke' stroke-width='1' stroke='${theme.stroke}' stroke-linejoin='miter' stroke-linecap='square' stroke-miterlimit='3'/>
                <line x1='${n(barOffsets[1])}' y1='${n(barHeightOffsets[0])}' x2='${n(barOffsets[1])}' y2='${n(barHeightOffsets[1])}' vector-effect='non-scaling-stroke' stroke-width='1' stroke='${theme.stroke}' stroke-linejoin='miter' stroke-linecap='square' stroke-miterlimit='3'/>
            </g>
            <g style='isolation: isolate'>
                <!-- Total Contributions big number -->
                <g transform='translate(${n(totalOffset)}, ${n(sideOffsets[0])})'>
                    <text x='0' y='32' stroke-width='0' text-anchor='middle' fill='${theme.sideNums}' stroke='none' font-family='"Segoe UI", Ubuntu, sans-serif' font-weight='700' font-size='28px' font-style='normal' style='opacity: 0; animation: fadein 0.5s linear forwards 0.6s'>
                        ${totalContributions}
                    </text>
                </g>

                <!-- Total Contributions label -->
                <g transform='translate(${n(totalOffset)}, ${n(sideOffsets[1])})'>
                    <text x='0' y='32' stroke-width='0' text-anchor='middle' fill='${theme.sideLabels}' stroke='none' font-family='"Segoe UI", Ubuntu, sans-serif' font-weight='400' font-size='14px' font-style='normal' style='opacity: 0; animation: fadein 0.5s linear forwards 0.7s'>
                        ${totalText}
                    </text>
                </g>

                <!-- Total Contributions range -->
                <g transform='translate(${n(totalOffset)}, ${n(sideOffsets[2])})'>
                    <text x='0' y='32' stroke-width='0' text-anchor='middle' fill='${theme.dates}' stroke='none' font-family='"Segoe UI", Ubuntu, sans-serif' font-weight='400' font-size='12px' font-style='normal' style='opacity: 0; animation: fadein 0.5s linear forwards 0.8s'>
                        ${totalRange}
                    </text>
                </g>
            </g>
            <g style='isolation: isolate'>
                <!-- Current Streak label -->
                <g transform='translate(${n(currentOffset)}, ${n(currOffsets[1])})'>
                    <text x='0' y='32' stroke-width='0' text-anchor='middle' fill='${theme.currStreakLabel}' stroke='none' font-family='"Segoe UI", Ubuntu, sans-serif' font-weight='700' font-size='14px' font-style='normal' style='opacity: 0; animation: fadein 0.5s linear forwards 0.9s'>
                        ${currentText}
                    </text>
                </g>

                <!-- Current Streak range -->
                <g transform='translate(${n(currentOffset)}, ${n(currOffsets[2])})'>
                    <text x='0' y='21' stroke-width='0' text-anchor='middle' fill='${theme.dates}' stroke='none' font-family='"Segoe UI", Ubuntu, sans-serif' font-weight='400' font-size='12px' font-style='normal' style='opacity: 0; animation: fadein 0.5s linear forwards 0.9s'>
                        ${currentRange}
                    </text>
                </g>

                <!-- Ring around number -->
                <g mask='url(#mask_out_ring_behind_fire)'>
                    <circle cx='${n(currentOffset)}' cy='${n(currOffsets[3])}' r='40' fill='none' stroke='${theme.ring}' stroke-width='5' style='opacity: 0; animation: fadein 0.5s linear forwards 0.4s'></circle>
                </g>
                <!-- Fire icon -->
                <g transform='translate(${n(currentOffset)}, ${n(currOffsets[4])})' stroke-opacity='0' style='opacity: 0; animation: fadein 0.5s linear forwards 0.6s'>
                    <path d='M -12 -0.5 L 15 -0.5 L 15 23.5 L -12 23.5 L -12 -0.5 Z' fill='none'/>
                    <path d='M 1.5 0.67 C 1.5 0.67 2.24 3.32 2.24 5.47 C 2.24 7.53 0.89 9.2 -1.17 9.2 C -3.23 9.2 -4.79 7.53 -4.79 5.47 L -4.76 5.11 C -6.78 7.51 -8 10.62 -8 13.99 C -8 18.41 -4.42 22 0 22 C 4.42 22 8 18.41 8 13.99 C 8 8.6 5.41 3.79 1.5 0.67 Z M -0.29 19 C -2.07 19 -3.51 17.6 -3.51 15.86 C -3.51 14.24 -2.46 13.1 -0.7 12.74 C 1.07 12.38 2.9 11.53 3.92 10.16 C 4.31 11.45 4.51 12.81 4.51 14.2 C 4.51 16.85 2.36 19 -0.29 19 Z' fill='${theme.fire}' stroke-opacity='0'/>
                </g>

                <!-- Current Streak big number -->
                <g transform='translate(${n(currentOffset)}, ${n(currOffsets[0])})'>
                    <text x='0' y='32' stroke-width='0' text-anchor='middle' fill='${theme.currStreakNum}' stroke='none' font-family='"Segoe UI", Ubuntu, sans-serif' font-weight='700' font-size='28px' font-style='normal' style='animation: currstreak 0.6s linear forwards'>
                        ${currentStreak}
                    </text>
                </g>

            </g>
            <g style='isolation: isolate'>
                <!-- Longest Streak big number -->
                <g transform='translate(${n(longestOffset)}, ${n(sideOffsets[0])})'>
                    <text x='0' y='32' stroke-width='0' text-anchor='middle' fill='${theme.sideNums}' stroke='none' font-family='"Segoe UI", Ubuntu, sans-serif' font-weight='700' font-size='28px' font-style='normal' style='opacity: 0; animation: fadein 0.5s linear forwards 1.2s'>
                        ${longestStreak}
                    </text>
                </g>

                <!-- Longest Streak label -->
                <g transform='translate(${n(longestOffset)}, ${n(sideOffsets[1])})'>
                    <text x='0' y='32' stroke-width='0' text-anchor='middle' fill='${theme.sideLabels}' stroke='none' font-family='"Segoe UI", Ubuntu, sans-serif' font-weight='400' font-size='14px' font-style='normal' style='opacity: 0; animation: fadein 0.5s linear forwards 1.3s'>
                        ${longestText}
                    </text>
                </g>

                <!-- Longest Streak range -->
                <g transform='translate(${n(longestOffset)}, ${n(sideOffsets[2])})'>
                    <text x='0' y='32' stroke-width='0' text-anchor='middle' fill='${theme.dates}' stroke='none' font-family='"Segoe UI", Ubuntu, sans-serif' font-weight='400' font-size='12px' font-style='normal' style='opacity: 0; animation: fadein 0.5s linear forwards 1.4s'>
                        ${longestRange}
                    </text>
                </g>
            </g>
            ${excludedDays}
        </g>
    </svg>
`;
}

export function generateErrorCard(message: string, params: Params): string {
  const theme = getRequestedTheme(params);
  const borderRadius = borderRadiusParam(params);
  const cardWidth = getCardWidth(params);
  const rectWidth = cardWidth - 1;
  const centerOffset = cardWidth / 2;
  const cardHeight = getCardHeight(params);
  const rectHeight = cardHeight - 1;
  const heightOffset = (cardHeight - 195) / 2;
  const errorLabelOffset = cardHeight / 2 + 10.5;
  const n = phpNum;
  return `<svg xmlns='http://www.w3.org/2000/svg' xmlns:xlink='http://www.w3.org/1999/xlink' style='isolation: isolate' viewBox='0 0 ${cardWidth} ${cardHeight}' width='${cardWidth}px' height='${cardHeight}px'>
        <style>
            a {
                fill: ${theme.dates};
            }
        </style>
        <defs>
            <clipPath id='outer_rectangle'>
                <rect width='${cardWidth}' height='${cardHeight}' rx='${borderRadius}'/>
            </clipPath>
            ${theme.backgroundGradient}
        </defs>
        <g clip-path='url(#outer_rectangle)'>
            <g style='isolation: isolate'>
                <rect stroke='${theme.border}' fill='${theme.background}' rx='${borderRadius}' x='0.5' y='0.5' width='${rectWidth}' height='${rectHeight}'/>
            </g>
            <g style='isolation: isolate'>
                <!-- Error lable -->
                <g transform='translate(${n(centerOffset)}, ${n(errorLabelOffset)})'>
                    <text x='0' y='50' dy='0.25em' stroke-width='0' text-anchor='middle' fill='${theme.sideLabels}' stroke='none' font-family='"Segoe UI", Ubuntu, sans-serif' font-weight='400' font-size='14px' font-style='normal'>
                        ${message}
                    </text>
                </g>

                <!-- Mask for background behind face -->
                <defs>
                    <mask id='cut-off-area'>
                        <rect x='0' y='0' width='500' height='500' fill='white' />
                        <ellipse cx='${n(centerOffset)}' cy='31' rx='13' ry='18'/>
                    </mask>
                </defs>
                <!-- Sad face -->
                <g transform='translate(${n(centerOffset)}, ${n(heightOffset)})'>
                    <path fill='${theme.fire}' d='M0,35.8c-25.2,0-45.7,20.5-45.7,45.7s20.5,45.8,45.7,45.8s45.7-20.5,45.7-45.7S25.2,35.8,0,35.8z M0,122.3c-11.2,0-21.4-4.5-28.8-11.9c-2.9-2.9-5.4-6.3-7.4-10c-3-5.7-4.6-12.1-4.6-18.9c0-22.5,18.3-40.8,40.8-40.8 c10.7,0,20.4,4.1,27.7,10.9c3.8,3.5,6.9,7.7,9.1,12.4c2.6,5.3,4,11.3,4,17.6C40.8,104.1,22.5,122.3,0,122.3z'/>
                    <path fill='${theme.fire}' d='M4.8,93.8c5.4,1.1,10.3,4.2,13.7,8.6l3.9-3c-4.1-5.3-10-9-16.6-10.4c-10.6-2.2-21.7,1.9-28.3,10.4l3.9,3 C-13.1,95.3-3.9,91.9,4.8,93.8z'/>
                    <circle fill='${theme.fire}' cx='-15' cy='71' r='4.9'/>
                    <circle fill='${theme.fire}' cx='15' cy='71' r='4.9'/>
                </g>
            </g>
        </g>
    </svg>
`;
}

export function removeAnimations(svg: string): string {
  return svg
    .replace(/(<style>[\s\S]*?<\/style>)/gm, "")
    .replace(/(opacity: 0;)/gm, "opacity: 1;")
    .replace(/(animation: fadein[^;'"]+)/gm, "opacity: 1;")
    .replace(/(animation: currstreak[^;'"]+)/gm, "font-size: 28px;")
    .replace(/<a [\s\S]*?>([\s\S]*?)<\/a>/gm, "$1");
}

function convertHexColor(color: string): { color: string; opacity: number } {
  color = color.replace(/[^0-9a-fA-F]/g, "");
  if (color.length === 3 || color.length === 4) color = [...color].map((c) => c + c).join("");
  if (color.length === 6) return { color: `#${color}`, opacity: 1 };
  if (color.length === 8) return { color: `#${color.slice(0, 6)}`, opacity: parseInt(color.slice(6, 8), 16) / 255 };
  throw new Error(`Invalid color: ${color}`);
}

export function convertHexColors(svg: string): string {
  svg = svg.replace(/(fill|stroke)=['"]transparent['"]/gm, '$1="#0000"');
  return svg.replace(/(fill|stroke|stop-color)=['"]#([0-9a-fA-F]{4}|[0-9a-fA-F]{8})['"]/gm, (_m, attribute: string, hex: string) => {
    const opacityAttribute = attribute === "stop-color" ? "stop-opacity" : `${attribute}-opacity`;
    const { color, opacity } = convertHexColor(hex);
    return `${attribute}='${color}' ${opacityAttribute}='${phpNum(opacity)}'`;
  });
}

/** PHP json_encode(): escapes "/" and non-ASCII characters */
export function phpJsonEncode(data: unknown): string {
  return JSON.stringify(data)
    .replace(/\//g, "\\/")
    .replace(/[\u007f-￿]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
}
