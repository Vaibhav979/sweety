import * as repo from './reports.repository';

const toDbDate = (date: string) => new Date(`${date}T00:00:00.000Z`);
const formatDate = (date: Date) => date.toISOString().slice(0, 10);
const round = (value: number | null) =>
  value === null ? null : Math.round(value * 10) / 10;

export async function getDailyReport(userId: string, date: string) {
  const readings = await repo.getDailyReadings(userId, toDbDate(date));
  const values = readings.map(reading => reading.value);
  const count = values.length;

  return {
    from: date,
    to: date,
    highest: count ? Math.max(...values) : null,
    lowest: count ? Math.min(...values) : null,
    average: count ? round(values.reduce((sum, value) => sum + value, 0) / count) : null,
    count,
    readings,
  };
}

async function buildReport(userId: string, from: Date, to: Date) {
  const stats = await repo.getReadingStats(userId, from, to);

  return {
    from: formatDate(from),
    to: formatDate(to),
    highest: stats._max.value,
    lowest: stats._min.value,
    average: round(stats._avg.value),
    count: stats._count._all,
  };
}

export function getMonthToDateReport(userId: string, date: string) {
  const to = toDbDate(date);
  const from = new Date(to);
  from.setUTCDate(1);
  return buildReport(userId, from, to);
}

export function getMonthlyReport(userId: string, date: string) {
  const to = toDbDate(date);
  to.setUTCDate(0);
  const from = new Date(to);
  from.setUTCDate(1);
  return buildReport(userId, from, to);
}
