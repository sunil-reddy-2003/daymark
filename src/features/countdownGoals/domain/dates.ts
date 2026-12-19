export function localDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function dayNumber(dateKey: string): number {
  const [year, month, day] = dateKey.split("-").map(Number);
  return Math.floor(Date.UTC(year, month - 1, day) / 86_400_000);
}

/** Remaining whole local calendar days. The start date is day zero. */
export function daysBetween(startDate: string, endDate: string): number {
  return Math.max(0, dayNumber(endDate) - dayNumber(startDate));
}

export function remainingDays(endDate: string, today = localDateKey(new Date())): number {
  return Math.max(0, dayNumber(endDate) - dayNumber(today));
}

export function shiftDateKey(key: string, days: number): string {
  const [year, month, day] = key.split("-").map(Number);
  const shifted = new Date(year, month - 1, day + days);
  return localDateKey(shifted);
}

/** True when local time is within the last 10 hours of the day (14:00–23:59). */
export function isLateInDay(date = new Date()): boolean {
  return date.getHours() >= 14;
}
