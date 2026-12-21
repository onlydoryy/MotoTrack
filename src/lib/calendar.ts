// Builds iCalendar (.ics) files so renewal dates can be added to any calendar app
// (Google Calendar, Apple Calendar, Outlook…).

export type CalendarEvent = {
  // Stable id so re-importing updates the event instead of duplicating it.
  uid: string;
  // All-day event date, ISO yyyy-mm-dd.
  date: string;
  title: string;
  description?: string;
  url?: string;
  // Days before the date to show an alert. Defaults to a week.
  alertDays?: number;
};

// Text values need backslash, comma, semicolon and newline escaped.
function escapeText(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/([,;])/g, "\\$1").replace(/\r?\n/g, "\\n");
}

function compactDate(iso: string) {
  return iso.replace(/-/g, "");
}

// The day after an ISO date, for an all-day event's exclusive end.
function nextDay(iso: string) {
  const date = new Date(`${iso}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

// Lines longer than 75 octets must be folded with a leading space (RFC 5545 §3.1).
function fold(line: string) {
  const parts: string[] = [];
  let rest = line;
  while (rest.length > 74) {
    parts.push(rest.slice(0, 74));
    rest = ` ${rest.slice(74)}`;
  }
  parts.push(rest);
  return parts.join("\r\n");
}

export function buildCalendar(events: CalendarEvent[]) {
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//MotoTrack//Renewals//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
  ];
  for (const event of events) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${event.uid}@mototrack`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${compactDate(event.date)}`,
      `DTEND;VALUE=DATE:${compactDate(nextDay(event.date))}`,
      `SUMMARY:${escapeText(event.title)}`,
    );
    if (event.description) lines.push(`DESCRIPTION:${escapeText(event.description)}`);
    if (event.url) lines.push(`URL:${event.url}`);
    lines.push(
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      `DESCRIPTION:${escapeText(event.title)}`,
      `TRIGGER:-P${event.alertDays ?? 7}D`,
      "END:VALARM",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

export function calendarBlob(events: CalendarEvent[]) {
  return new Blob([buildCalendar(events)], { type: "text/calendar;charset=utf-8" });
}
