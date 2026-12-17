import rrule from "rrule";
import { Temporal } from "@js-temporal/polyfill";
import type { EventRecord, Occurrence } from "./model.js";
const { RRule } = rrule;
export interface DateRange { from: string; to: string } // local dates, to-exclusive
const isoDay = (date: Date) => date.toISOString().slice(0,10);
const floating = (date: string) => new Date(date + "T00:00:00Z");
const add = (date: string, days: number) => Temporal.PlainDate.from(date).add({days}).toString();
export function validateRange(range: DateRange) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(range.from) || !/^\d{4}-\d{2}-\d{2}$/.test(range.to)) throw Error("Expected YYYY-MM-DD range");
  const days = Temporal.PlainDate.from(range.from).until(Temporal.PlainDate.from(range.to)).days;
  if (days <= 0 || days > 366) throw Error("Choose a date range of 1–366 days");
}
function instant(date: string, clock: string, zone: string) {
  return Temporal.PlainDateTime.from(date + "T" + clock).toZonedDateTime(zone, {disambiguation:"compatible"}).toInstant().toString();
}
function recurrenceDates(event: EventRecord, from: string, to: string) {
  const r = event.recurrence;
  if (!r) return [event.start_date];
  const frequency = {daily:RRule.DAILY,weekly:RRule.WEEKLY,monthly:RRule.MONTHLY,yearly:RRule.YEARLY}[r.frequency];
  const weekdays = r.weekdays?.length ? r.weekdays.map(day => r.ordinal ? RRule[day].nth(r.ordinal) : RRule[day]) : undefined;
  const options = {freq:frequency,dtstart:floating(event.start_date),interval:r.interval,byweekday:weekdays,until:r.until?floating(r.until):undefined};
  const anchorMatches = new RRule(options).between(floating(event.start_date),floating(event.start_date),true).length>0;
  const remaining = r.count === undefined ? undefined : r.count - (anchorMatches?0:1);
  if (remaining === 0) return [...new Set([event.start_date,...r.include])].filter(day=>!r.exclude.includes(day));
  const rule = new RRule({...options,count:remaining});
  const days = rule.between(floating(from), floating(to), true).map(isoDay);
  // DTSTART is a member of the recurrence set even if an editor selects different weekdays.
  return [...new Set([event.start_date, ...days, ...r.include])].filter(day => !r.exclude.includes(day));
}
export function expandEvent(event: EventRecord, range: DateRange): Occurrence[] {
  validateRange(range);
  const duration = Temporal.PlainDate.from(event.start_date).until(Temporal.PlainDate.from(event.end_date)).days;
  const dates = recurrenceDates(event, add(range.from,-duration), range.to);
  // Moved instances may enter the range from outside, so include their original identity.
  for (const item of event.exceptions) {
    if (!event.recurrence?.exclude.includes(item.date) && !dates.includes(item.date) && recurrenceDates(event,item.date,item.date).includes(item.date)) dates.push(item.date);
  }
  const result: Occurrence[] = [];
  for (const originalDate of dates) {
    const exception = event.exceptions.find(x => x.date === originalDate);
    if (exception?.canceled) continue;
    const startDate = exception?.start_date ?? originalDate;
    const endDate = exception?.end_date ?? add(startDate,duration);
    if (endDate < range.from || startDate >= range.to || endDate < startDate) continue;
    const start = event.all_day ? startDate : instant(startDate,exception?.start_time ?? event.start_time!,event.timezone);
    const end = event.all_day ? add(endDate,1) : instant(endDate,exception?.end_time ?? event.end_time!,event.timezone);
    if (!event.all_day && Temporal.Instant.compare(start,end) >= 0) continue;
    result.push({id:`${event.id}:${originalDate}`,eventId:event.id,slug:event.slug,title:event.title,excerpt:event.excerpt,
      location:event.location,calendar:event.calendar,originalDate,startDate,endDate,start,end,timezone:event.timezone,allDay:event.all_day,status:event.event_status,publicationStatus:event.publicationStatus});
  }
  return result.sort((a,b) => a.startDate.localeCompare(b.startDate) || a.start.localeCompare(b.start) || a.id.localeCompare(b.id));
}
export function expandEvents(events: EventRecord[], range: DateRange): Occurrence[] {
  validateRange(range);
  return events.flatMap(event => expandEvent(event,range)).sort((a,b)=>a.startDate.localeCompare(b.startDate)||a.start.localeCompare(b.start)||a.id.localeCompare(b.id));
}
export function monthRange(year: number, month: number): DateRange {
  const first = Temporal.PlainDate.from({year,month,day:1});
  return {from:first.toString(),to:first.add({months:1}).toString()};
}
