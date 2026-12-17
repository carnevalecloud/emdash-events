import type { APIRoute } from "astro";
import { getEvents } from "@carnevalecloud/emdash-events/query";
import { toICalendar } from "@carnevalecloud/emdash-events/core";
export const prerender=false;
export const GET: APIRoute = async ({url,site})=>{
  const from=new Date();
  const to=new Date(from);to.setUTCDate(to.getUTCDate()+180);
  const events=await getEvents({from:from.toISOString().slice(0,10),to:to.toISOString().slice(0,10),includeCanceled:true});
  return new Response(toICalendar(events,(site??url).origin),{headers:{"Content-Type":"text/calendar; charset=utf-8","Cache-Control":"private, no-store"}});
};
