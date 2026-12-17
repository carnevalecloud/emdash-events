import test from "node:test";
import assert from "node:assert/strict";
import {eventRecord,expandEvent,expandEvents,toICalendar,parseEvent,previewJsonImport,monthRange} from "../dist/core/index.js";
const event=(data={})=>eventRecord("id","yoga",{title:"Yoga",start_date:"2027-03-07",start_time:"09:00",end_time:"10:00",timezone:"America/New_York", ...data});
const march=monthRange(2027,3);
test("one-time event and local time conversion",()=>{
 const [e]=expandEvent(event(),march);
 assert.equal(e.start,"2027-03-07T14:00:00Z");assert.equal(e.end,"2027-03-07T15:00:00Z");
 assert.equal(expandEvent(event(),monthRange(2027,4)).length,0);
});
test("weekly recurrence remains at 9am across DST",()=>{
 const rows=expandEvent(event({recurrence:{frequency:"weekly",count:3}}),march);
 assert.deepEqual(rows.map(e=>e.start),["2027-03-07T14:00:00Z","2027-03-14T13:00:00Z","2027-03-21T13:00:00Z"]);
});
test("all day end is exclusive and overlaps range",()=>{
 const e=expandEvent(event({all_day:true,start_date:"2027-02-28",end_date:"2027-03-02",start_time:null,end_time:null}),march)[0];
 assert.equal(e.start,"2027-02-28");assert.equal(e.end,"2027-03-03");
});
test("skip dates, additional dates, stable rescheduled id",()=>{
 const rows=expandEvent(event({recurrence:{frequency:"weekly",count:3,exclude:["2027-03-14"],include:["2027-03-10"]},exceptions:[{date:"2027-03-21",start_date:"2027-03-23",start_time:"12:00",end_time:"13:00"}]}),march);
 assert.deepEqual(rows.map(e=>e.startDate),["2027-03-07","2027-03-10","2027-03-23"]);
 assert.equal(rows[2].id,"id:2027-03-21");
});
test("override moves instance into view from outside",()=>{
 const rows=expandEvent(event({recurrence:{frequency:"weekly",count:10},exceptions:[{date:"2027-04-04",start_date:"2027-03-29"}]}),march);
 assert.ok(rows.some(e=>e.originalDate==="2027-04-04"&&e.startDate==="2027-03-29"));
});
test("monthly third Thursday",()=>{
 const rows=expandEvent(event({start_date:"2027-01-21",recurrence:{frequency:"monthly",weekdays:["TH"],ordinal:3}}),march);
 assert.equal(rows.length,1);assert.equal(rows[0].startDate,"2027-03-18");
});
test("count includes first date even when weekdays differ",()=>{
 const rows=expandEvent(event({recurrence:{frequency:"weekly",weekdays:["MO"],count:2}}),march);
 assert.deepEqual(rows.map(e=>e.startDate),["2027-03-07","2027-03-08"]);
});
test("validation rejects invalid dates/times and unbounded request",()=>{
 assert.throws(()=>event({start_date:"2027-02-30"}));assert.throws(()=>event({end_time:"08:00"}));assert.throws(()=>event({timezone:"Bad/Zone"}));
 assert.throws(()=>event({recurrence:{frequency:"daily",count:2,until:"2027-03-20"}}));
 assert.throws(()=>expandEvents([], {from:"2027-01-01",to:"2029-01-01"}));
});
test("iCalendar encodes dates and escapes line injection",()=>{
 const rows=expandEvent(event({title:"Crafts, art; music\nBEGIN:VCALENDAR",all_day:true,start_time:null,end_time:null}),march);
 const ics=toICalendar(rows,"https://example.com",new Date("2027-01-01T00:00:00Z"));
 assert.match(ics,/DTSTART;VALUE=DATE:20270307/);assert.match(ics,/DTEND;VALUE=DATE:20270308/);
 assert.match(ics,/SUMMARY:Crafts\\, art\\; music\\nBEGIN:VCALENDAR/);
});
test("JSON preview flags duplicate and rejects unspecified recurrence",()=>{
 const row={title:"Yoga",start_date:"2027-03-07",start_time:"09:00",end_time:"10:00"};
 const result=previewJsonImport([row,row,{...row,is_recurring:true}]);
 assert.equal(result[0].duplicate,false);assert.equal(result[1].duplicate,true);assert.match(result[2].error,/explicit recurrence/);
});
