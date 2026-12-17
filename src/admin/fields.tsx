import { useState } from "react";
import { weekdays, type Recurrence } from "../core/model.js";

interface FieldProps {value:unknown; onChange:(value:unknown)=>void; label:string; id:string; required?:boolean; disabled?:boolean}
const names = ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
const inputStyle = {padding:"0.5rem",border:"1px solid #8886",borderRadius:6,background:"transparent",color:"inherit",maxWidth:"100%"};

export function DateField({value,onChange,label,id,required,disabled}:FieldProps) {
  return <label htmlFor={id} style={{display:"grid",gap:6}}>{label}<input style={inputStyle} id={id} type="date" value={typeof value==="string"?value:""} required={required} disabled={disabled} onChange={e=>onChange(e.target.value)}/></label>;
}
export function TimeField({value,onChange,label,id,required,disabled}:FieldProps) {
  return <label htmlFor={id} style={{display:"grid",gap:6}}>{label}<input style={inputStyle} id={id} type="time" value={typeof value==="string"?value:""} required={required} disabled={disabled} onChange={e=>onChange(e.target.value)}/></label>;
}
function DateList({label,value,change,disabled}:{label:string;value:string[];change:(v:string[])=>void;disabled?:boolean}) {
  const [date,setDate] = useState("");
  return <fieldset disabled={disabled} style={{display:"grid",gap:8}}><legend>{label}</legend>
    <div style={{display:"flex",gap:8}}><input aria-label={label+" date"} type="date" value={date} onChange={e=>setDate(e.target.value)} style={inputStyle}/><button type="button" disabled={!date||value.includes(date)} onClick={()=>{change([...value,date].sort());setDate("");}}>Add date</button></div>
    {value.map(d=><div key={d} style={{display:"flex",gap:8}}><span>{d}</span><button type="button" aria-label={"Remove "+d} onClick={()=>change(value.filter(x=>x!==d))}>Remove</button></div>)}
  </fieldset>;
}
export function RecurrenceField({value,onChange,label,id,disabled}:FieldProps) {
  let r:Recurrence|null = null;
  if (value && typeof value==="object") r=value as Recurrence;
  if (typeof value==="string") { try {r=JSON.parse(value);} catch {/* Invalid legacy text */} }
  const update=(patch:Partial<Recurrence>)=>onChange({...r,...patch});
  return <fieldset disabled={disabled} style={{display:"grid",gap:12,border:"1px solid #8884",padding:12,borderRadius:8}}>
    <legend>{label}</legend>
    <label htmlFor={id}>Repeat</label><select style={inputStyle} id={id} value={r?.frequency??"none"} onChange={e=>onChange(e.target.value==="none"?null:{frequency:e.target.value,interval:1,exclude:[],include:[]})}>
      <option value="none">Does not repeat</option>{["daily","weekly","monthly","yearly"].map(x=><option key={x} value={x}>{x[0].toUpperCase()+x.slice(1)}</option>)}
    </select>
    {r&&<>
      <label>Repeat every <input style={{...inputStyle,width:80}} type="number" min={1} max={365} value={r.interval??1} onChange={e=>update({interval:Number(e.target.value)})}/></label>
      {(r.frequency==="weekly"||r.frequency==="monthly")&&<fieldset><legend>On weekdays (optional)</legend><div style={{display:"flex",flexWrap:"wrap",gap:10}}>{weekdays.map((d,i)=><label key={d}><input type="checkbox" checked={r?.weekdays?.includes(d)??false} onChange={e=>update({weekdays:e.target.checked?[...r?.weekdays??[],d]:r?.weekdays?.filter(x=>x!==d),ordinal:undefined})}/>{names[i]}</label>)}</div></fieldset>}
      {r.frequency==="monthly"&&r.weekdays?.length===1&&<label>Week of month <select style={inputStyle} value={r.ordinal??""} onChange={e=>update({ordinal:e.target.value?Number(e.target.value):undefined})}><option value="">Every matching weekday</option>{[1,2,3,4,5,-1].map(n=><option key={n} value={n}>{n===-1?"Last":n}</option>)}</select></label>}
      <label>Ends <select style={inputStyle} value={r.until!==undefined?"date":r.count!==undefined?"count":"never"} onChange={e=>update(e.target.value==="date"?{until:new Date().toISOString().slice(0,10),count:undefined}:e.target.value==="count"?{count:10,until:undefined}:{count:undefined,until:undefined})}><option value="never">Never</option><option value="date">On date</option><option value="count">After occurrences</option></select></label>
      {r.until!==undefined&&<input aria-label="Repeat until" style={inputStyle} type="date" value={r.until} onChange={e=>update({until:e.target.value})}/>}
      {r.count!==undefined&&<input aria-label="Occurrence count" style={inputStyle} type="number" min={1} max={10000} value={r.count} onChange={e=>update({count:Number(e.target.value)})}/>}
      <DateList label="Skip dates" value={r.exclude??[]} change={exclude=>update({exclude})} disabled={disabled}/>
      <DateList label="Additional dates" value={r.include??[]} change={include=>update({include})} disabled={disabled}/>
    </>}
  </fieldset>;
}

export function StatusField({value,onChange,label,id,disabled}:FieldProps) {
  return <label htmlFor={id} style={{display:"grid",gap:6}}>{label}<select id={id} disabled={disabled} style={inputStyle} value={typeof value==="string"&&value?value:"scheduled"} onChange={e=>onChange(e.target.value)}><option value="scheduled">Scheduled</option><option value="postponed">Postponed</option><option value="canceled">Canceled</option></select></label>;
}
