import { definePlugin, type PluginDescriptor } from "emdash";
import { eventRecord, parseEvent, expandEvents, validateRange, type EventRecord } from "./core/index.js";

export const VERSION = "0.1.0";
export const PLUGIN_ID = "emdash-events";
const entrypoint = "@carnevalecloud/emdash-events";
export function eventsPlugin(): PluginDescriptor {
  return { id: PLUGIN_ID, version:VERSION, format:"native", entrypoint, adminEntry:entrypoint+"/admin" };
}
export default eventsPlugin;

export function createPlugin() {
  return definePlugin({
    id: PLUGIN_ID, version: VERSION,
    capabilities: ["content:read", "hooks.content-policy:register"],
    hooks: {
      "content:beforePublish": async (event) => {
        if (event.collection !== "events") return;
        try { parseEvent(event.content.data as Record<string,unknown>); }
        catch (cause) { return {cancel:true, reason: "Invalid event schedule: " + (cause instanceof Error ? cause.message : "Review event fields")}; }
      },
      "content:beforeSchedule": async (event) => {
        if (event.collection !== "events") return;
        try { parseEvent(event.content.data as Record<string,unknown>); }
        catch (cause) { return {cancel:true, reason: "Invalid event schedule: " + (cause instanceof Error ? cause.message : "Review event fields")}; }
      }
    },
    admin: {
      entry: entrypoint+"/admin",
      pages: [{path:"/calendar",label:"Calendar",icon:"calendar-days",group:"Events"}]
    },
    routes: {
      calendar: {
        permission: "content:read_drafts",
        handler: async (ctx) => {
          const params = new URL(ctx.request.url).searchParams;
          const range = {from:params.get("from") ?? "",to:params.get("to") ?? ""};
          validateRange(range);
          const events: EventRecord[] = [];
          let cursor: string | undefined;
          const warnings: string[] = [];
          // Only reads; create/edit operations remain in EmDash's normal content editor.
          if (!ctx.content) throw Error("Content access unavailable");
          for (let page=0; page<50; page++) {
            const result = await ctx.content.list("events",{limit:100,cursor,where:params.get("locale") ? {locale:params.get("locale")!} : undefined});
            for (const item of result.items) {
              try { events.push(eventRecord(item.id,item.slug,item.data,item.status)); }
              catch { warnings.push(item.id); }
            }
            if (!result.hasMore) return {occurrences:expandEvents(events,range),invalidEventCount:warnings.length};
            if (!result.cursor || result.cursor === cursor) throw Error("Content pagination did not advance");
            cursor=result.cursor;
          }
          throw Error("Calendar has more than 5,000 events; narrow the collection before querying");
        }
      }
    }
  });
}
