import { z } from "zod";
import { Temporal } from "@js-temporal/polyfill";

export const weekdays = ["MO", "TU", "WE", "TH", "FR", "SA", "SU"] as const;
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v => {
  try { return Temporal.PlainDate.from(v).toString() === v && +v.slice(0,4) >= 1900 && +v.slice(0,4) <= 2200; } catch { return false; }
}, "Enter a valid date (1900–2200)");
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const timezone = z.string().min(1).refine(v => {
  try { new Intl.DateTimeFormat("en", {timeZone: v}); return true; } catch { return false; }
}, "Enter an IANA time zone such as America/New_York");

export const recurrenceSchema = z.object({
  frequency: z.enum(["daily", "weekly", "monthly", "yearly"]),
  interval: z.number().int().min(1).max(365).default(1),
  weekdays: z.array(z.enum(weekdays)).max(7).optional(),
  ordinal: z.number().int().min(-1).max(5).refine(v => v !== 0).optional(),
  count: z.number().int().min(1).max(10000).optional(),
  until: date.optional(),
  exclude: z.array(date).max(366).default([]),
  include: z.array(date).max(366).default([])
}).superRefine((r, ctx) => {
  if (r.count && r.until) ctx.addIssue({ code: "custom", message: "Choose a date or occurrence count, not both" });
  if (r.ordinal && (r.frequency !== "monthly" || r.weekdays?.length !== 1)) ctx.addIssue({ code: "custom", message: "An ordinal requires one weekday and monthly recurrence" });
  if (r.weekdays?.length && !["weekly","monthly"].includes(r.frequency)) ctx.addIssue({ code: "custom", message: "Weekday selection requires weekly or monthly recurrence" });
});
export type Recurrence = z.infer<typeof recurrenceSchema>;

const overrideSchema = z.object({
  date,
  canceled: z.boolean().default(false),
  start_date: date.optional(),
  end_date: date.optional(),
  start_time: time.optional(),
  end_time: time.optional()
});

const optionalText = z.preprocess(v => v == null ? "" : v, z.string().max(5000));
const eventSchema = z.object({
  title: z.string().trim().min(1).max(300),
  excerpt: optionalText,
  start_date: date,
  end_date: date,
  start_time: z.preprocess(v => v == null || v === "" ? undefined : v, time.optional()),
  end_time: z.preprocess(v => v == null || v === "" ? undefined : v, time.optional()),
  timezone: timezone.default("America/New_York"),
  all_day: z.preprocess(v => v === 1 || v === "1" || v === true, z.boolean()),
  event_status: z.preprocess(v => v == null || v === "" ? "scheduled" : v, z.enum(["scheduled","postponed","canceled"])),
  calendar: optionalText,
  location: optionalText,
  organizer: optionalText,
  registration_url: z.preprocess(v => v == null || v === "" ? undefined : v, z.url({protocol: /^https?$/}).optional()),
  recurrence: z.preprocess(v => v == null || v === "" ? null : typeof v === "string" ? JSON.parse(v) : v, recurrenceSchema.nullable()),
  exceptions: z.preprocess(v => v == null || v === "" ? [] : typeof v === "string" ? JSON.parse(v) : v, z.array(overrideSchema).max(366))
}).superRefine((e, ctx) => {
  if (e.end_date < e.start_date) ctx.addIssue({code:"custom",path:["end_date"],message:"End date must not precede start date"});
  if (!e.all_day && (!e.start_time || !e.end_time)) ctx.addIssue({code:"custom",path:["start_time"],message:"Timed events require both start and end times"});
  if (!e.all_day && e.start_date === e.end_date && e.start_time && e.end_time && e.end_time <= e.start_time) ctx.addIssue({code:"custom",path:["end_time"],message:"End time must follow start time"});
  if (e.recurrence?.until && e.recurrence.until < e.start_date) ctx.addIssue({code:"custom",path:["recurrence"],message:"Repeat end must not precede the first date"});
  if (new Set(e.exceptions.map(x => x.date)).size !== e.exceptions.length) ctx.addIssue({code:"custom",path:["exceptions"],message:"Only one exception per original date"});
  if (Temporal.PlainDate.from(e.start_date).until(Temporal.PlainDate.from(e.end_date)).days > 366) ctx.addIssue({code:"custom",message:"Events may span at most 367 calendar days"});
});

export type EventData = z.infer<typeof eventSchema>;
export interface EventRecord extends EventData { id: string; slug: string; publicationStatus?: string }
export function parseEvent(data: Record<string, unknown>): EventData {
  return eventSchema.parse({ ...data, end_date: data.end_date || data.start_date, timezone: data.timezone || "America/New_York" });
}
export function eventRecord(id: string, slug: string | null, data: Record<string, unknown>, publicationStatus?: string): EventRecord {
  return { ...parseEvent(data), id, slug: slug || id, publicationStatus };
}
export interface Occurrence {
  id: string; eventId: string; slug: string; title: string; excerpt: string; location: string; calendar: string;
  originalDate: string; startDate: string; endDate: string; start: string; end: string; timezone: string;
  allDay: boolean; status: EventData["event_status"]; publicationStatus?: string;
}
