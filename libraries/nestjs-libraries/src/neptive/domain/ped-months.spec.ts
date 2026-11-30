import { monthGrid, neighbourMonth, pedMonthModel, romeDayKey, romeMonthKey } from './ped-months';

const keys = (model: ReturnType<typeof pedMonthModel>) => model.months.map((m) => m.key);
const NOW = new Date('2026-11-30T10:00:00.000Z');

describe('romeDayKey (Europe/Rome)', () => {
  it('00:30 Rome on 1 December is 1 December, although it is 30 November in UTC', () => {
    const iso = '2026-11-30T23:30:00.000Z'; // 00:30 CET on 1 Dec
    expect(iso.slice(0, 10)).toBe('2026-11-30'); // what toISOString-based bucketing used to give
    expect(romeDayKey(iso)).toBe('2026-12-01');
    expect(romeMonthKey(iso)).toBe('2026-12');
  });

  it('23:30 Rome on 30 November stays on 30 November (22:30 UTC)', () => {
    expect(romeDayKey('2026-11-30T22:30:00.000Z')).toBe('2026-11-30');
  });

  it('summer time (CEST, UTC+2): 00:30 on 1 July is 22:30 UTC on 30 June', () => {
    expect(romeDayKey('2026-06-30T22:30:00.000Z')).toBe('2026-07-01');
    expect(romeDayKey('2026-06-30T21:30:00.000Z')).toBe('2026-06-30');
  });

  it('DST change nights: the day does not shift (29 Mar 2026 spring forward, 25 Oct 2026 fall back)', () => {
    expect(romeDayKey('2026-03-28T23:30:00.000Z')).toBe('2026-03-29'); // 00:30 CET
    expect(romeDayKey('2026-03-29T00:30:00.000Z')).toBe('2026-03-29'); // 01:30 CET
    expect(romeDayKey('2026-03-29T01:30:00.000Z')).toBe('2026-03-29'); // 03:30 CEST
    expect(romeDayKey('2026-03-29T21:59:00.000Z')).toBe('2026-03-29'); // 23:59 CEST
    expect(romeDayKey('2026-03-29T22:00:00.000Z')).toBe('2026-03-30'); // 00:00 CEST
    expect(romeDayKey('2026-10-24T22:00:00.000Z')).toBe('2026-10-25'); // 00:00 CEST
    expect(romeDayKey('2026-10-25T00:30:00.000Z')).toBe('2026-10-25'); // 02:30 CEST
    expect(romeDayKey('2026-10-25T01:30:00.000Z')).toBe('2026-10-25'); // 02:30 CET (repeated hour)
    expect(romeDayKey('2026-10-25T22:59:00.000Z')).toBe('2026-10-25'); // 23:59 CET
    expect(romeDayKey('2026-10-25T23:00:00.000Z')).toBe('2026-10-26'); // 00:00 CET
  });

  it('year change: 00:30 Rome on 1 January 2027 is 31 December in UTC', () => {
    expect(romeDayKey('2026-12-31T23:30:00.000Z')).toBe('2027-01-01');
    expect(romeMonthKey('2026-12-31T22:30:00.000Z')).toBe('2026-12');
  });

  it('missing or invalid values give an empty key', () => {
    expect(romeDayKey(null)).toBe('');
    expect(romeDayKey(undefined)).toBe('');
    expect(romeDayKey('')).toBe('');
    expect(romeDayKey('not a date')).toBe('');
  });
});

describe('pedMonthModel', () => {
  it('one month period', () => {
    const model = pedMonthModel(['2026-11-10T09:00:00.000Z'], '2026-11-01T00:00:00.000Z', '2026-11-30T00:00:00.000Z', NOW);
    expect(keys(model)).toEqual(['2026-11']);
    expect(model.months[0]).toMatchObject({ count: 1, inPeriod: true });
  });

  it('two months period, with counts; initial = current month when reachable', () => {
    const model = pedMonthModel(
      ['2026-11-10T09:00:00.000Z', '2026-12-02T09:00:00.000Z', '2026-12-20T09:00:00.000Z'],
      '2026-11-01',
      '2026-12-31',
      NOW
    );
    expect(model.months.map((m) => [m.key, m.count])).toEqual([
      ['2026-11', 1],
      ['2026-12', 2],
    ]);
    expect(model.initial).toBe('2026-11');
  });

  it('three months across the year change, no month outside', () => {
    const model = pedMonthModel(['2027-01-15T09:00:00.000Z'], '2026-11-01', '2027-01-31', new Date('2026-12-15T12:00:00Z'));
    expect(keys(model)).toEqual(['2026-11', '2026-12', '2027-01']);
    expect(model.months.map((m) => m.count)).toEqual([0, 0, 1]);
    expect(model.initial).toBe('2026-12'); // current month, even if empty
  });

  it('current month outside the range -> first month with content', () => {
    const model = pedMonthModel(['2026-12-05T09:00:00.000Z', '2027-01-05T09:00:00.000Z'], '2026-11-01', '2027-01-31', new Date('2026-06-10T12:00:00Z'));
    expect(model.initial).toBe('2026-12');
  });

  it('current month outside the range and no content -> first month of the period', () => {
    const model = pedMonthModel([], '2026-11-01', '2027-01-31', new Date('2028-06-10T12:00:00Z'));
    expect(keys(model)).toEqual(['2026-11', '2026-12', '2027-01']);
    expect(model.initial).toBe('2026-11');
  });

  it('items outside the period stay reachable and are flagged', () => {
    const model = pedMonthModel(
      ['2026-10-30T09:00:00.000Z', '2026-11-10T09:00:00.000Z', '2027-02-02T09:00:00.000Z'],
      '2026-11-01',
      '2026-12-31',
      new Date('2030-01-01T00:00:00Z')
    );
    expect(model.months.map((m) => [m.key, m.count, m.inPeriod])).toEqual([
      ['2026-10', 1, false],
      ['2026-11', 1, true],
      ['2026-12', 0, true],
      ['2027-01', 0, false],
      ['2027-02', 1, false],
    ]);
    expect(model.initial).toBe('2026-10');
  });

  it('the 00:30 Rome case lands in December and makes December reachable', () => {
    const model = pedMonthModel(['2026-11-30T23:30:00.000Z'], '2026-11-01', '2026-11-30', new Date('2030-01-01T00:00:00Z'));
    expect(model.months.map((m) => [m.key, m.count, m.inPeriod])).toEqual([
      ['2026-11', 0, true],
      ['2026-12', 1, false],
    ]);
  });

  it('period boundaries are read on the Rome clock too (date-only values at UTC midnight)', () => {
    const model = pedMonthModel([], '2026-11-01T00:00:00.000Z', '2026-12-31T00:00:00.000Z', NOW);
    expect(keys(model)).toEqual(['2026-11', '2026-12']);
  });

  it('missing / inverted period degrade safely', () => {
    expect(keys(pedMonthModel([], '2026-11-15', undefined, NOW))).toEqual(['2026-11']);
    expect(keys(pedMonthModel([], undefined, '2026-12-15', NOW))).toEqual(['2026-12']);
    expect(keys(pedMonthModel([], '2026-12-15', '2026-11-01', NOW))).toEqual(['2026-12']);
    expect(keys(pedMonthModel([], undefined, undefined, NOW))).toEqual(['2026-11']);
  });

  it('counts undated items apart', () => {
    const model = pedMonthModel([null, undefined, 'x', '2026-11-10T09:00:00.000Z'], '2026-11-01', '2026-11-30', NOW);
    expect(model.undated).toBe(3);
    expect(model.months[0].count).toBe(1);
  });
});

describe('neighbourMonth / monthGrid', () => {
  const model = pedMonthModel([], '2026-11-01', '2027-01-31', NOW);
  it('stops at both ends of the range', () => {
    expect(neighbourMonth(model.months, '2026-11', -1)).toBeNull();
    expect(neighbourMonth(model.months, '2026-11', 1)).toBe('2026-12');
    expect(neighbourMonth(model.months, '2026-12', 1)).toBe('2027-01');
    expect(neighbourMonth(model.months, '2027-01', 1)).toBeNull();
  });

  it('grid is Monday-first and has the right number of days', () => {
    const nov = monthGrid('2026-11'); // 1 Nov 2026 is a Sunday
    expect(nov.slice(0, 7)).toEqual([null, null, null, null, null, null, '2026-11-01']);
    expect(nov.filter(Boolean)).toHaveLength(30);
    const feb = monthGrid('2028-02'); // leap year, 1 Feb 2028 is a Tuesday
    expect(feb.slice(0, 2)).toEqual([null, '2028-02-01']);
    expect(feb.filter(Boolean)).toHaveLength(29);
    expect(monthGrid('2026-12').filter(Boolean)).toHaveLength(31);
  });
});
