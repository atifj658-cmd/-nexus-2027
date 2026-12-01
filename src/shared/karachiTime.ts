export const KARACHI_TZ = 'Asia/Karachi';

export function getKarachiDateString(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: KARACHI_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function getKarachiMonthKey(date: Date = new Date()): string {
  return getKarachiDateString(date).slice(0, 7);
}

export function getKarachiHour(date: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: KARACHI_TZ,
    hour: 'numeric',
    hour12: false,
  }).formatToParts(date);
  const hourPart = parts.find((p) => p.type === 'hour')?.value ?? '12';
  const parsed = Number.parseInt(hourPart, 10);
  return parsed === 24 ? 0 : parsed;
}

export function getKarachiGreeting(date: Date = new Date()): string {
  const hour = getKarachiHour(date);
  if (hour >= 4 && hour < 12) return 'Assalamu Alaikum, Good Morning';
  if (hour >= 12 && hour < 17) return 'Assalamu Alaikum, Good Afternoon';
  return 'Assalamu Alaikum, Good Evening';
}

export function formatKarachiDisplayDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const utcDate = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat('en-US', {
    timeZone: KARACHI_TZ,
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(utcDate);
}

export function formatShortDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const utcDate = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat('en-US', {
    timeZone: KARACHI_TZ,
    month: 'short',
    day: 'numeric',
  }).format(utcDate);
}

export function addDaysToDateStr(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d + deltaDays, 12, 0, 0));
  return utc.toISOString().slice(0, 10);
}

export function getKarachiWeekRange(offsetWeeks = 0, baseDate: Date = new Date()): {
  weekStartDate: string;
  weekEndDate: string;
  days: string[];
} {
  const todayStr = getKarachiDateString(baseDate);
  const [y, m, d] = todayStr.split('-').map(Number);
  const anchor = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  const dayOfWeek = anchor.getUTCDay(); // 0=Sun, 1=Mon
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const mondayStr = addDaysToDateStr(todayStr, diffToMonday + offsetWeeks * 7);
  const days = Array.from({ length: 7 }, (_, i) => addDaysToDateStr(mondayStr, i));
  return {
    weekStartDate: days[0],
    weekEndDate: days[6],
    days,
  };
}
