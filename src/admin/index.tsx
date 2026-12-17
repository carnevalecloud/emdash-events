import { CalendarPage } from "./CalendarPage.js";
import { DateField, TimeField, RecurrenceField, StatusField } from "./fields.js";
export const pages = { "/calendar": CalendarPage };
export const fields = { date: DateField, time: TimeField, recurrence: RecurrenceField, StatusField };
