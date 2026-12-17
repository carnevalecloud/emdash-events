import type { Occurrence } from "./model.js";
const escape = (value: string) => value.replace(/\\/g,"\\\\").replace(/\r?\n|\r/g,"\\n").replace(/,/g,"\\,").replace(/;/g,"\\;");
const stamp = (value: string) => value.replace(/[-:]/g,"").replace(/\.\d+Z$/,"Z");
function fold(line: string) {
  const encoder = new TextEncoder();
  let result: string[] = [], current = "";
  for (const char of line) {
    if (encoder.encode(current + char).length > 75) { result.push(current); current = " "; }
    current += char;
  }
  result.push(current); return result.join("\r\n");
}
/** A bounded feed of expanded instances, with stable UIDs. All-day ends are exclusive. */
export function toICalendar(occurrences: readonly Occurrence[], origin: string, now = new Date()): string {
  const url = new URL(origin);
  if (!["https:","http:"].includes(url.protocol)) throw Error("Expected an HTTP(S) site URL");
  const lines = ["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Carnevale//Events for EmDash//EN","CALSCALE:GREGORIAN"];
  for (const event of occurrences) {
    lines.push("BEGIN:VEVENT",`UID:${escape(event.id)}@${url.host}`,`DTSTAMP:${stamp(now.toISOString())}`,
      `${event.allDay?"DTSTART;VALUE=DATE":"DTSTART"}:${stamp(event.start)}`,
      `${event.allDay?"DTEND;VALUE=DATE":"DTEND"}:${stamp(event.end)}`,`SUMMARY:${escape(event.title)}`);
    if(event.excerpt) lines.push(`DESCRIPTION:${escape(event.excerpt)}`);
    if(event.location) lines.push(`LOCATION:${escape(event.location)}`);
    lines.push(`URL:${new URL("/events/"+encodeURIComponent(event.slug),url).href}`);
    if(event.status==="canceled") lines.push("STATUS:CANCELLED");
    if(event.status==="postponed") lines.push("STATUS:TENTATIVE");
    lines.push("END:VEVENT");
  }
  return lines.concat("END:VCALENDAR").map(fold).join("\r\n")+"\r\n";
}
