import { useEffect,useMemo,useState } from "react";
import { apiFetch,parseApiResponse } from "emdash/plugin-utils";
import { Button } from "@cloudflare/kumo";
import type { Occurrence } from "../core/model.js";
import "./calendar.css";

interface CalendarResponse {occurrences:Occurrence[];invalidEventCount:number}
const dayKey=(d:Date)=>d.toISOString().slice(0,10);
const createHref="/_emdash/admin/content/events/new";
function editHref(event:Occurrence){return "/_emdash/admin/content/events/"+encodeURIComponent(event.eventId)}
function timeText(e:Occurrence){return e.allDay?"All day":new Intl.DateTimeFormat(undefined,{timeZone:e.timezone,hour:"numeric",minute:"2-digit"}).format(new Date(e.start))}
export function CalendarPage(){
  const [month,setMonth]=useState(()=>{const d=new Date();return new Date(Date.UTC(d.getFullYear(),d.getMonth(),1));});
  const [view,setView]=useState<"month"|"list">("month");
  const [calendar,setCalendar]=useState("");
  const [search,setSearch]=useState("");
  const [data,setData]=useState<CalendarResponse|null>(null);
  const [error,setError]=useState("");
  const [refresh,setRefresh]=useState(0);
  const days=useMemo(()=>{
    const first=new Date(month);first.setUTCDate(1-first.getUTCDay());
    return Array.from({length:42},(_,i)=>{const d=new Date(first);d.setUTCDate(d.getUTCDate()+i);return d;});
  },[month]);
  const from=dayKey(days[0]);const after=new Date(days[41]);after.setUTCDate(after.getUTCDate()+1);const to=dayKey(after);
  useEffect(()=>{
    let active=true;setData(null);setError("");
    apiFetch("/_emdash/api/plugins/emdash-events/calendar?"+new URLSearchParams({from,to}))
      .then(r=>parseApiResponse<CalendarResponse>(r,"Unable to load events"))
      .then(r=>{if(active)setData(r)})
      .catch(e=>{if(active)setError(e instanceof Error?e.message:"Unable to load events")});
    return()=>{active=false};
  },[from,to,refresh]);
  const calendars=[...new Set(data?.occurrences.map(x=>x.calendar).filter(Boolean)??[])].sort();
  const filtered=(data?.occurrences??[]).filter(e=>(!calendar||calendar===e.calendar)&&(!search||[e.title,e.location,e.calendar].join(" ").toLowerCase().includes(search.toLowerCase())));
  const monthLabel=month.toLocaleDateString(undefined,{year:"numeric",month:"long",timeZone:"UTC"});
  const move=(delta:number)=>setMonth(m=>new Date(Date.UTC(m.getUTCFullYear(),m.getUTCMonth()+delta,1)));
  const today=()=>{const d=new Date();setMonth(new Date(Date.UTC(d.getFullYear(),d.getMonth(),1)))};
  return <section className="ce-calendar">
    <header className="ce-toolbar"><div><h1>Events calendar</h1><p>Manage your event schedule.</p></div><a className="ce-primary" href={createHref}>+ Add event</a></header>
    <div className="ce-toolbar"><div className="ce-controls"><Button onClick={()=>move(-1)} aria-label="Previous month">‹</Button><h2>{monthLabel}</h2><Button onClick={()=>move(1)} aria-label="Next month">›</Button><Button onClick={today}>Today</Button></div><div className="ce-controls"><Button onClick={()=>setView("month")} aria-pressed={view==="month"}>Month</Button><Button onClick={()=>setView("list")} aria-pressed={view==="list"}>List</Button></div></div>
    <div className="ce-controls ce-filters"><input aria-label="Search events" placeholder="Search events" value={search} onChange={e=>setSearch(e.target.value)}/><select aria-label="Filter by calendar" value={calendar} onChange={e=>setCalendar(e.target.value)}><option value="">All calendars</option>{calendars.map(c=><option key={c}>{c}</option>)}</select><a href="/_emdash/admin/content/events">All event records</a></div>
    {error?<p role="alert">{error} <Button onClick={()=>setRefresh(i=>i+1)}>Retry</Button></p>:!data?<p role="status">Loading events…</p>:<>
      {data.invalidEventCount>0&&<p role="status">{data.invalidEventCount} event record(s) have an invalid schedule. Review them in All event records.</p>}
      {view==="month"?<div className="ce-scroll"><table className="ce-grid"><thead><tr>{["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(d=><th key={d} scope="col">{d}</th>)}</tr></thead><tbody>{Array.from({length:6},(_,week)=><tr key={week}>{days.slice(week*7,week*7+7).map(d=>{const key=dayKey(d);const events=filtered.filter(e=>e.startDate<=key&&e.endDate>=key);return <td key={key} data-outside={d.getUTCMonth()!==month.getUTCMonth()}><span className="ce-day">{d.getUTCDate()}</span>{events.map(e=><a key={e.id} className="ce-event" data-status={e.status} href={editHref(e)} title={e.title+" — "+e.publicationStatus}><strong>{e.title}</strong><small>{timeText(e)}{e.publicationStatus!=="published"?" · "+e.publicationStatus:""}</small></a>)}</td>})}</tr>)}</tbody></table></div>:<ul className="ce-list">{filtered.filter(e=>e.endDate>=dayKey(month)&&e.startDate<dayKey(new Date(Date.UTC(month.getUTCFullYear(),month.getUTCMonth()+1,1)))).map(e=><li key={e.id}><span>{e.startDate} · {timeText(e)}</span><a href={editHref(e)}>{e.title}</a><small>{e.location} {e.status!=="scheduled"?e.status:""} {e.publicationStatus}</small></li>)}{!filtered.length&&<li>No events in this view.</li>}</ul>}
    </>}
  </section>
}
