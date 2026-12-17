import { getEmDashCollection } from "emdash";
import { eventRecord, expandEvents, validateRange, type DateRange, type EventRecord } from "./core/index.js";

export interface EventQuery extends DateRange {
  category?: string;
  tag?: string;
  calendar?: string;
  locale?: string;
  includeCanceled?: boolean;
}
/** Server-only Astro helper. Always reads published revisions; never uses the admin route. */
export async function getEvents(options: EventQuery) {
  validateRange(options);
  const where = { ...(options.category ? {event_category:options.category}:{}), ...(options.tag ? {event_tag:options.tag}:{}), ...(options.calendar ? {calendar:options.calendar}:{}) };
  const events: EventRecord[] = [];
  let cursor: string | undefined;
  for (let page=0; page<50; page++) {
    const result = await getEmDashCollection<"events", Record<string,unknown>>("events", {status:"published",limit:100,cursor,where,locale:options.locale});
    if (result.error) throw result.error;
    for (const entry of result.entries) {
      // Invalid published records must be corrected rather than silently emitting incorrect dates.
      events.push(eventRecord(typeof entry.data.id==="string"?entry.data.id:entry.id,entry.id,entry.data,"published"));
    }
    if (!result.nextCursor) return expandEvents(events,options).filter(e=>options.includeCanceled || e.status!=="canceled");
    if (result.nextCursor===cursor) throw Error("Event pagination did not advance");
    cursor=result.nextCursor;
  }
  throw Error("Event query exceeded 5,000 series; apply a category or calendar filter");
}
