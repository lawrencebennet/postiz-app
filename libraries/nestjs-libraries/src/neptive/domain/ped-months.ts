// Month model of the PED calendar. Pure, no I/O. Every date is read on the Europe/Rome clock, never the
// browser's or UTC's: an item at 00:30 Rome on 1 December is 30 November 23:30 UTC and must sit on 1 December.

import { NEPTIVE_TIME_ZONE } from './publish-date';

export type PedMonth = {
  /** 'YYYY-MM' */
  key: string;
  year: number;
  /** 1-12 */
  month: number;
  /** items dated in this month (Rome) */
  count: number;
  /** false when the month is outside periodStart..periodEnd and only reachable because an item sits there */
  inPeriod: boolean;
};

export type PedMonthModel = {
  /** contiguous, ascending, never empty */
  months: PedMonth[];
  /** key of the month to open first */
  initial: string;
  /** items without a usable date (never on the grid) */
  undated: number;
};

let formatter: Intl.DateTimeFormat | null = null;

const romeParts = (value?: string | Date | null) => {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  formatter ||= new Intl.DateTimeFormat('en-US', {
    timeZone: NEPTIVE_TIME_ZONE,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  });
  const parts: Record<string, number> = {};
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== 'literal') parts[part.type] = Number(part.value);
  }
  return { year: parts.year, month: parts.month, day: parts.day };
};

const pad = (value: number) => String(value).padStart(2, '0');

/** 'YYYY-MM-DD' on the Rome clock, '' for a missing or invalid date */
export const romeDayKey = (value?: string | Date | null) => {
  const p = romeParts(value);
  return p ? `${p.year}-${pad(p.month)}-${pad(p.day)}` : '';
};

/** 'YYYY-MM' on the Rome clock, '' for a missing or invalid date */
export const romeMonthKey = (value?: string | Date | null) => romeDayKey(value).slice(0, 7);

const monthIndex = (key: string) => Number(key.slice(0, 4)) * 12 + Number(key.slice(5, 7)) - 1;
const keyOfIndex = (index: number) => `${Math.floor(index / 12)}-${pad((index % 12) + 1)}`;

/** previous / next month key, or null when it would leave the given months */
export const neighbourMonth = (months: PedMonth[], key: string, step: -1 | 1) => {
  const at = months.findIndex((month) => month.key === key);
  return at < 0 ? null : months[at + step]?.key ?? null;
};

/**
 * Months the calendar can show: every month of periodStart..periodEnd plus every month holding an item
 * (even outside the period, nothing is hidden). Initial month: the current month if it is reachable,
 * else the first month with content, else the first month.
 */
export const pedMonthModel = (
  itemDates: Array<string | Date | null | undefined>,
  periodStart?: string | Date | null,
  periodEnd?: string | Date | null,
  now: Date = new Date()
): PedMonthModel => {
  const counts = new Map<string, number>();
  let undated = 0;
  for (const value of itemDates) {
    const key = romeMonthKey(value);
    if (key) counts.set(key, (counts.get(key) || 0) + 1);
    else undated += 1;
  }

  const startKey = romeMonthKey(periodStart);
  const endKey = romeMonthKey(periodEnd);
  // a missing or inverted end collapses the period onto its first month
  let periodFrom = startKey || endKey;
  let periodTo = endKey || startKey;
  if (periodFrom && periodTo && monthIndex(periodTo) < monthIndex(periodFrom)) periodTo = periodFrom;

  const indexes = [...counts.keys()].map(monthIndex);
  if (periodFrom) indexes.push(monthIndex(periodFrom), monthIndex(periodTo));
  const currentKey = romeMonthKey(now);
  if (!indexes.length) indexes.push(monthIndex(currentKey));

  const first = Math.min(...indexes);
  const last = Math.max(...indexes);
  const months: PedMonth[] = [];
  for (let index = first; index <= last; index += 1) {
    const key = keyOfIndex(index);
    months.push({
      key,
      year: Math.floor(index / 12),
      month: (index % 12) + 1,
      count: counts.get(key) || 0,
      inPeriod: periodFrom ? index >= monthIndex(periodFrom) && index <= monthIndex(periodTo) : true,
    });
  }

  const initial =
    months.find((month) => month.key === currentKey)?.key ||
    months.find((month) => month.count > 0)?.key ||
    months[0].key;
  return { months, initial, undated };
};

/** Monday-first grid of a month: leading nulls, then 'YYYY-MM-DD' for each day. Timezone independent. */
export const monthGrid = (key: string): Array<string | null> => {
  const year = Number(key.slice(0, 4));
  const month = Number(key.slice(5, 7));
  const lead = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: days }, (_, i) => `${key}-${pad(i + 1)}`),
  ];
};
