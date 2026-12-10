export const dynamic = "force-dynamic";

import Link from "next/link";
import {createClient} from "@/lib/supabase/server";
const areas=[
 {href:"/discover",title:"Discover",detail:"Find published products and services from local sellers"},
 {href:"/storefront/manage",title:"Storefront & catalog",detail:"Publish your seller profile and manage listings"},
 {href:"/enquiries",title:"Buyer enquiries",detail:"Read and respond to messages from customers"},
 {href:"/orders",title:"Orders",detail:"Review buyer order requests and manage fulfilment status"},
 {href:"/sales",title:"Sales",detail:"Customer enquiries and sales activity"},
 {href:"/inventory",title:"Inventory",detail:"Products, stock and availability"},
 {href:"/procurement",title:"Procurement",detail:"Purchasing and supplier workflows"},
 {href:"/finance",title:"Finance",detail:"Invoices and financial records"},
 {href:"/agents",title:"AI agents",detail:"Review agent activity and runs"},
 {href:"/settings/organization",title:"Organization",detail:"Manage your business workspace"}
];
export default async function DashboardPage(){
 const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();
 if(!user)return <main className="home-page"><section className="hero"><h1>Sign in to open your workspace</h1><Link className="primary-link" href="/login">Sign in</Link></section></main>;
 return <main className="home-page"><section className="dashboard-heading"><p className="eyebrow">one2 workspace</p><h1>Good to have you here.</h1><p className="muted">{user.email||"Signed-in account"} · Choose an area to continue.</p></section><section className="dashboard-grid">{areas.map(area=><Link href={area.href} key={area.href} className="dashboard-card"><h2>{area.title}</h2><p>{area.detail}</p><span>Open →</span></Link>)}</section><p className="muted dashboard-note">Some workspace modules are still being connected. Features will become available as the next implementation batches are deployed.</p></main>;
}
