import { parseEvent, type EventData } from "./model.js";
export interface ImportPreview { row:number; event?:EventData; category?:string; content?:string; error?:string; duplicate?:boolean }
/** Pure, non-writing preview of the agency's event JSON format. Never assumes a recurrence pattern. */
export function previewJsonImport(input:unknown, existing: EventData[]=[], timezone="America/New_York"): ImportPreview[] {
  if (!Array.isArray(input) || input.length>500) throw Error("Expected an array of at most 500 events");
  const key=(e:EventData)=>[e.title.trim().toLowerCase(),e.start_date,e.start_time??"",e.timezone].join("|");
  const keys=new Set(existing.map(key));
  return input.map((row,index)=>{
    try {
      if (!row || typeof row!=="object" || Array.isArray(row)) throw Error("Expected an event object");
      if (row.is_recurring===true&&!row.recurrence) throw Error("Recurring event requires an explicit recurrence rule");
      const event=parseEvent({...row,timezone:row.timezone||timezone,all_day:row.all_day??(!row.start_time&&!row.end_time)});
      const duplicate=keys.has(key(event));keys.add(key(event));
      return {row:index+1,event,category:typeof row.category==="string"?row.category:undefined,content:typeof row.content==="string"?row.content:undefined,duplicate};
    }catch(cause){return {row:index+1,error:cause instanceof Error?cause.message:"Invalid event"};}
  });
}
