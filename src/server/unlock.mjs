export function isValidTimeZone(tz) {
  if (typeof tz !== 'string' || !tz.trim()) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz.trim() });
    return true;
  } catch {
    return false;
  }
}

export function getLocalDateParts(tz, nowDate = new Date()) {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const parts = fmt.formatToParts(nowDate);
  const out = {};
  for (const part of parts) {
    if (part.type === 'year' || part.type === 'month' || part.type === 'day') {
      out[part.type] = Number(part.value);
    }
  }
  return {
    year: out.year,
    month: out.month,
    day: out.day,
  };
}

export function isDoorUnlocked(calendarYear, doorDay, tz, nowDate = new Date()) {
  const { year: curY, month: curM, day: curD } = getLocalDateParts(tz, nowDate);
  if (curY > calendarYear) return true;
  return curY === calendarYear && curM === 12 && curD >= doorDay;
}

export function isFillWindowOpen(calendarYear, tz, nowDate = new Date()) {
  const { year: curY, month: curM, day: curD } = getLocalDateParts(tz, nowDate);
  if (curY < calendarYear) return true;
  return curY === calendarYear && (curM < 12 || (curM === 12 && curD <= 24));
}
