'use client';

import { FC, useMemo, useState } from 'react';
import clsx from 'clsx';
import { NeptiveCard, NeptiveEmpty, formatPeriod } from '@gitroom/frontend/components/neptive/neptive.ui';
import { PedCalendarItem, PedContentCard } from '@gitroom/frontend/components/neptive/ped-content-card';
import {
  monthGrid,
  neighbourMonth,
  pedMonthModel,
  romeDayKey,
} from '@gitroom/nestjs-libraries/neptive/domain/ped-months';

const dayLabels = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];

const byDateAsc = (a: PedCalendarItem, b: PedCalendarItem) =>
  String(a.content?.scheduledAt || '').localeCompare(String(b.content?.scheduledAt || ''));

export const pedSummary = (items: PedCalendarItem[]) => {
  const counts = items.reduce<Record<string, number>>((all, item) => {
    const type = item.content?.contentType || 'UNLINKED';
    all[type] = (all[type] || 0) + 1;
    return all;
  }, {});
  return {
    total: items.length,
    carousels: counts.CAROUSEL || 0,
    reels: counts.REEL || 0,
    posts: counts.POST || 0,
    stories: counts.STORY || 0,
    videos: counts.VIDEO || 0,
  };
};

const monthName = (year: number, month: number) => {
  const name = new Intl.DateTimeFormat('it-IT', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(year, month - 1, 1)));
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${year}`;
};
const shortMonth = (year: number, month: number) =>
  new Intl.DateTimeFormat('it-IT', { month: 'short', year: '2-digit', timeZone: 'UTC' })
    .format(new Date(Date.UTC(year, month - 1, 1)))
    .replace('.', '');
const countLabel = (count: number) =>
  count === 0 ? 'Nessun contenuto' : count === 1 ? '1 contenuto' : `${count} contenuti`;

const navButton =
  'nx-btn inline-flex shrink-0 !min-h-[34px] !w-[34px] !px-0 disabled:!opacity-30';

export const PedCalendar: FC<{
  items: PedCalendarItem[];
  periodStart?: string;
  periodEnd?: string;
  onOpen: (item: PedCalendarItem) => void;
  /** false when the page already lists the items below (portal feed) */
  mobileList?: boolean;
  /** no card frame (the caller already draws one) */
  bare?: boolean;
}> = ({ items, periodStart, periodEnd, onOpen, mobileList = true, bare = false }) => {
  const model = useMemo(
    () => pedMonthModel(items.map((item) => item.content?.scheduledAt), periodStart, periodEnd),
    [items, periodStart, periodEnd]
  );
  const [selected, setSelected] = useState<string | null>(null);
  const active = model.months.find((month) => month.key === selected) || model.months.find((month) => month.key === model.initial)!;
  const previous = neighbourMonth(model.months, active.key, -1);
  const next = neighbourMonth(model.months, active.key, 1);
  const cells = useMemo(() => monthGrid(active.key), [active.key]);
  const byDate = useMemo(
    () =>
      items.reduce<Record<string, PedCalendarItem[]>>((all, item) => {
        const key = romeDayKey(item.content?.scheduledAt);
        if (key) (all[key] ||= []).push(item);
        return all;
      }, {}),
    [items]
  );
  const monthLabel = monthName(active.year, active.month);
  const neighbourLabel = (what: string, key: string | null) => {
    const month = model.months.find((entry) => entry.key === key);
    return month ? `${what}: ${monthName(month.year, month.month)}` : `${what} (non disponibile)`;
  };

  // repeat(7, minmax(0, 1fr)): a day column never grows with its content (Tailwind's grid-cols-7 is
  // minmax(0,1fr) too, but the cards inside had an intrinsic min width through their media); with min-w-0
  // on every level the month always fits its container instead of overflowing to the right
  const body = (
    <div className="min-w-0">
      <div className="hidden md:block">
        <div className="flex items-center justify-between gap-[12px] mb-[10px] min-w-0">
          <button
            type="button"
            className={navButton}
            onClick={() => previous && setSelected(previous)}
            disabled={!previous}
            aria-label={neighbourLabel('Mese precedente', previous)}
          >
            <span aria-hidden="true">←</span>
          </button>
          <div className="text-center min-w-0" role="group" aria-label="Mese del calendario">
            <div className="text-[16px] font-[600] truncate" aria-live="polite" aria-atomic="true">
              {monthLabel}{' '}
              <span className="nx-mono text-[11px] font-[500] text-[var(--nx-text-muted)] ml-[10px]">{countLabel(active.count)}</span>
            </div>
            {!active.inPeriod && <div className="nx-label">Fuori dal periodo del piano</div>}
          </div>
          <button
            type="button"
            className={navButton}
            onClick={() => next && setSelected(next)}
            disabled={!next}
            aria-label={neighbourLabel('Mese successivo', next)}
          >
            <span aria-hidden="true">→</span>
          </button>
        </div>
        {model.months.length > 2 && (
          <div className="flex flex-wrap gap-[6px] mb-[10px]" role="group" aria-label="Vai al mese">
            {model.months.map((month) => (
              <button
                key={month.key}
                type="button"
                onClick={() => setSelected(month.key)}
                aria-pressed={month.key === active.key}
                aria-label={`${monthName(month.year, month.month)}, ${countLabel(month.count).toLowerCase()}`}
                className={clsx(
                  'nx-mono text-[11px] h-[28px] px-[10px] rounded-[4px] border whitespace-nowrap',
                  month.key === active.key
                    ? 'bg-[var(--nx-primary-bg)] text-[var(--nx-primary-text)] border-[var(--nx-primary-bg)]'
                    : 'border-[var(--nx-line-strong)] text-[var(--nx-text)] hover:border-[var(--nx-text)]',
                  month.count === 0 && month.key !== active.key && 'text-[var(--nx-text-muted)]'
                )}
              >
                {shortMonth(month.year, month.month)} · {month.count}
              </button>
            ))}
          </div>
        )}
        {active.count === 0 && (
          <div className="mb-[10px]">
            <NeptiveEmpty>Nessun contenuto in {monthLabel.toLowerCase()}.</NeptiveEmpty>
          </div>
        )}
        <div className="grid grid-cols-[repeat(7,minmax(0,1fr))] gap-[6px] mb-[6px]">
          {dayLabels.map((label) => (
            <div key={label} className="nx-label px-[4px]">
              {label}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-[repeat(7,minmax(0,1fr))] gap-[6px]">
          {cells.map((key, index) => (
            <div
              key={`${key}-${index}`}
              data-day={key || undefined}
              className={clsx(
                'min-w-0 min-h-[110px] rounded-[2px] p-[5px]',
                key && 'bg-[var(--nx-bg)] border border-[var(--nx-line)]'
              )}
            >
              {key && <div className="nx-mono text-[11px] text-[var(--nx-text-muted)] mb-[5px]">{Number(key.slice(8))}</div>}
              <div className="flex flex-col gap-[5px] min-w-0">
                {(key ? byDate[key] || [] : []).map((item) => (
                  <PedContentCard key={item.id} item={item} onOpen={onOpen} compact />
                ))}
              </div>
            </div>
          ))}
        </div>
        {model.undated > 0 && (
          <div className="nx-label mt-[10px]">
            {model.undated === 1 ? '1 contenuto senza data non compare nel calendario' : `${model.undated} contenuti senza data non compaiono nel calendario`}
          </div>
        )}
      </div>
      {mobileList && (
        <div className="md:hidden flex flex-col gap-[8px]">
          {items
            .slice()
            .sort(byDateAsc)
            .map((item) => (
              <PedContentCard key={item.id} item={item} onOpen={onOpen} />
            ))}
          {!items.length && <NeptiveEmpty>Nessun contenuto in questo piano.</NeptiveEmpty>}
        </div>
      )}
      {periodEnd && <div className="nx-label mt-[10px]">Periodo: {formatPeriod(periodStart, periodEnd)}</div>}
    </div>
  );

  if (bare) return body;
  return <NeptiveCard title={`Calendario · ${monthLabel}`}>{body}</NeptiveCard>;
};

export const PedContentList: FC<{
  items: PedCalendarItem[];
  onOpen: (item: PedCalendarItem) => void;
}> = ({ items, onOpen }) => (
  <NeptiveCard title="Contenuti in ordine cronologico">
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-[8px] min-w-0">
      {items
        .slice()
        .sort(byDateAsc)
        .map((item) => (
          <PedContentCard key={item.id} item={item} onOpen={onOpen} />
        ))}
    </div>
    {!items.length && <NeptiveEmpty>Nessun contenuto collegato.</NeptiveEmpty>}
  </NeptiveCard>
);
