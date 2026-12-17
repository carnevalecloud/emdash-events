# Events for EmDash

A native, headless event management plugin for the Astro-powered [EmDash CMS](https://emdashcms.com/). Built by Carnevale for community organizations, local businesses, and independent web developers.

**Status:** v0.1.0 development preview. Target EmDash 1.8.0, Astro 6, React 19, Node 22.12+. Not yet published to npm. Run the checks and validate in a disposable EmDash site before production.

## Features

- Native Events collection using EmDash's editor, media, drafts, revisions, previews, SEO, categories and tags.
- Admin calendar with month and list views, navigation, search, calendar filter and links to the original event editor.
- Date/time inputs, recurrence editor, repeating schedules with count or end date, skipped and additional dates.
- Date-only and timed events, multi-day events, IANA time zones, stable occurrence IDs and occurrence overrides.
- Server-side published occurrence queries, optional unstyled Astro calendar/list/upcoming components.
- Bounded iCalendar feed generator and JSON import **preview** helper.
- Starter collections for venues, organizers and calendars. These are standalone in this preview; event location, organizer and calendar are text fields until relation pickers ship.

## Installation (development)

Clone and build the plugin, then pack it:

```sh
git clone https://github.com/carnevalecloud/emdash-events.git
cd emdash-events
npm ci
npm run check
npm pack
```

Inside an existing EmDash 1.8.x / Astro 6 site:

```sh
npm install /absolute/path/to/carnevalecloud-emdash-events-0.1.0.tgz
```

Register the native descriptor in the existing EmDash configuration. Keep existing database, storage, adapter, authentication and other plugins:

```js
import eventsPlugin from "@carnevalecloud/emdash-events";
// merge into the existing emdash({...}) options:
plugins: [eventsPlugin()],
```

Ensure the host has its standard EmDash live collection in `src/live.config.ts`:

```ts
import { defineLiveCollection } from "astro:content";
import { emdashLoader } from "emdash/runtime";
export const collections = { _emdash: defineLiveCollection({ loader: emdashLoader() }) };
```

Native plugins execute in the host process, so install only trusted code. A rebuild/deploy is needed to add the admin extension. The plugin's private calendar route requires EmDash's `content:read_drafts` permission, intended for editors and administrators. Public sites use the server query helper instead.

### Install the content model

Backup existing data first. The included seed is schema-only and does not contain demo content. Apply it locally using EmDash's seed command:

```sh
npx emdash seed ./node_modules/@carnevalecloud/emdash-events/seed/events.json --validate
npx emdash seed ./node_modules/@carnevalecloud/emdash-events/seed/events.json --on-conflict=skip
```

This deliberately avoids automatic database mutations on activation. For a deployed database, use your site's documented EmDash schema/seed workflow, not the local CLI against an unrelated SQLite database. Existing installations with a collection called `events` need a schema review; skip-on-conflict does not reconcile or migrate an incompatible model. To integrate into a new starter, merge the seed's collections and taxonomies into that starter's seed.

Start the host and navigate to **Events → Calendar** in the EmDash admin. Create and publish events using the normal event editor. Visit `/_emdash/admin/plugins/emdash-events/calendar` directly if needed.

## Data and recurrence

One content record per event series. Date fields use local calendar dates (`YYYY-MM-DD`); time fields use local 24-hour `HH:mm`. End date is inclusive and defaults to start date; timed events need both times. All-day events have no required time. Default time zone is America/New_York (change the seed default per client). Time zone-aware expansion preserves wall-clock times across daylight saving changes; nonexistent local times shift forward and ambiguous ones use the earlier offset (Temporal compatible disambiguation). All-day exported calendar end dates are exclusive.

Example recurring event data:

```json
{
  "title": "Morning Yoga",
  "start_date": "2027-01-04",
  "end_date": "2027-01-04",
  "start_time": "09:00",
  "end_time": "10:00",
  "timezone": "America/New_York",
  "all_day": false,
  "location": "Community center",
  "calendar": "Fitness",
  "event_status": "scheduled",
  "recurrence": {
    "frequency": "weekly",
    "interval": 1,
    "weekdays": ["MO", "WE"],
    "until": "2027-03-31",
    "exclude": ["2027-01-18"],
    "include": ["2027-01-19"]
  }
}
```

Frequency: daily, weekly, monthly, yearly. Optional interval (1–365), weekdays for weekly/monthly, ordinal (monthly with a single weekday: 1–5 or -1 for last), count or until (not both), exclude and include dates. DTSTART is included even if it does not match the recurrence rule; it counts toward the count limit. Exclusions take precedence. Additional dates are outside the count. Recurrence is a selected subset of RFC 5545, not a general RRULE parser.

The advanced `exceptions` JSON array uses original occurrence dates:
```json
[
  {"date":"2027-01-06","canceled":true},
  {"date":"2027-01-11","start_date":"2027-01-12","start_time":"11:00","end_time":"12:00"}
]
```
Overrides preserve the original identity. A canceled exception is omitted. A canceled entire event is included in admin and can be requested on the public side for cancellation notices.

## Astro integration

Queries are server-side. The host owns routes, content rendering, SEO, and client styling. Dates are inclusive-from, exclusive-to and at most 366 days. Use explicit date ranges to avoid implicit time-zone surprises. The occurrence date is in the event's local time zone; calendars show it on that local date.

```astro
---
import { getEvents, EventCalendar, EventList } from "@carnevalecloud/emdash-events/astro";
const events = await getEvents({
  from: "2027-01-01",
  to: "2027-02-01",
  // category: "fitness", tag: "40th-anniversary",
  // calendar: "Programs", locale: "en"
});
---
<EventCalendar year={2027} month={1} events={events}/>
<EventList events={events}/>
```

The components apply no mandatory frontend stylesheet. Use CSS or Tailwind to style the supplied selectors. Supply an optional `href(event)` function to customize event links. Without it, the links point to `/events/{slug}` — create that route using EmDash's normal content query/Portable Text rendering.

```astro
---
import { UpcomingEvents } from "@carnevalecloud/emdash-events/astro";
---
<UpcomingEvents from="2027-01-01" to="2027-04-01" limit={5}/>
```

See [examples](./examples) for calendar, list and feed examples.

## Import/export helpers

```ts
import { previewJsonImport, toICalendar } from "@carnevalecloud/emdash-events/core";
const preview = previewJsonImport(jsonArray, existingEvents, "America/New_York");
```

The preview validates the agency JSON format, flags duplicates in the input/existing series using title/start/date/timezone, and preserves description/category for caller review. It makes **no writes** and rejects a recurring record without an explicit recurrence rule. Actual import UI, atomic writes and migration adapters are planned.

`toICalendar(occurrences, siteOrigin)` produces a UTF-8 safe, CRLF-delimited calendar of expanded occurrences with stable UIDs and properly escaped text/all-day dates. It is a finite feed rather than an unbounded RRULE export. Host the endpoint in an Astro server route; never feed it private admin records. A feed example is included.

## Development

```sh
npm ci
npm run check
npx emdash seed seed/events.json --validate
npm pack --dry-run
```

The package contains a built server entrypoint and source React/Astro entrypoints as required by EmDash. The core module is framework-agnostic. EmDash and host React/Kumo are peers to avoid duplicate admin runtimes.

### Verification

The preview was checked with EmDash 1.8.0, Astro 6.4.8 and Node 24:

- TypeScript typecheck and server package build.
- 10 automated core tests, including DST, recurring events, multi-day events, overrides, import validation and iCalendar formatting.
- Seed validation and actual fresh SQLite database application (4 collections, 27 fields, 2 taxonomies).
- Package dry-run and descriptor/runtime import.
- Disposable Astro/EmDash development host: public Astro components rendered three published occurrences and no draft occurrences; the private calendar route returned HTTP 401 without authentication and HTTP 200 with six occurrences (three published, three draft) when authenticated.

The smoke host used a local filesystem session driver. For a production host, use your chosen Astro adapter and its supported session configuration. Astro emitted a Vite version warning in development (Vite 8 was resolved; Astro 6 expects Vite 7); align the host's Vite version according to Astro's requirements. Full browser-facing UI interaction tests, publish-validation end-to-end tests, adapter production builds, and real client migrations remain outstanding.

### Current limitations and roadmap

- 0.1 preview: calendar read/navigation, master editor, recurrence widget and advanced override JSON, validation hooks, core helpers.
- Next: browser-facing and production-adapter end-to-end verification, filter category/calendar relations, native venue and organizer reference fields, polished exception editor, event import preview UI/commit with duplicate protection, dashboard widget, drag-to-reschedule with confirmation and revision checks.
- Later: WordPress migration, CSV/iCalendar import, public calendar navigation and accessible mobile agenda, registration/booking integration, MCP tools.
- The query engine expands at most 5,000 series within 366 days, fails explicitly beyond the bound, and is designed for small/medium client calendars; indexed occurrence storage is a future optimization.
- Hosting and event detail routes are intentionally the consuming Astro project's responsibility. This release has no booking/payments, npm publication, registry listing or production deployment.
- Verify compatibility with your exact EmDash version; the Kumo peer is pinned to 2.19.0 to match EmDash 1.8.0.

## License

MIT © Carnevale.
