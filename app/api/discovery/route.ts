import {NextResponse} from "next/server";
import {createClient} from "@/lib/supabase/server";
import {enforceRateLimit} from "@/lib/security/rate-limit";
export const runtime="nodejs";
export async function GET(request:Request){
 const url=new URL(request.url);const query=(url.searchParams.get("q")||"").trim().slice(0,80);const city=(url.searchParams.get("city")||"").trim().slice(0,120);
 if(query.length<2)return NextResponse.json({items:[]});
 const ip=request.headers.get("x-real-ip")||request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()||"unknown";
 const limited=await enforceRateLimit({key:`discovery:${ip}`,limit:60,windowSeconds:60});if(limited)return limited;
 try{
  const supabase=await createClient();
  const {data,error}=await supabase.from("storefront_items").select("id,name,description,item_type,price_paise,currency_code,storefront_profiles!inner(slug,display_name,city,is_published)").eq("is_active",true).eq("storefront_profiles.is_published",true).ilike("name",`%${query.replace(/[%_]/g,"\\$&")}%`).ilike("storefront_profiles.city",city?`%${city.replace(/[%_]/g,"\\$&")}%`:"%").limit(30);
  if(error)return NextResponse.json({error:"Discovery is temporarily unavailable."},{status:503});
  const items=(data||[]).map(row=>{const profile=Array.isArray(row.storefront_profiles)?row.storefront_profiles[0]:row.storefront_profiles;return{id:row.id,name:row.name,description:row.description,itemType:row.item_type,pricePaise:row.price_paise,currency:row.currency_code,seller:{slug:profile.slug,name:profile.display_name,city:profile.city}};});
  return NextResponse.json({items},{headers:{"Cache-Control":"public, s-maxage=30, stale-while-revalidate=60"}});
 }catch{return NextResponse.json({error:"Discovery is not configured."},{status:503});}
}