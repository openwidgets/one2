import {NextResponse} from "next/server";
import {createClient} from "@/lib/supabase/server";
import {resolveOrganizationContext} from "@/lib/auth/organization-context";
import {hasOrganizationPermission} from "@/lib/auth/roles";
import {readJsonBody} from "@/lib/security/request-validation";
export const runtime="nodejs";
export async function GET(request:Request){
 const supabase=await createClient();const {data:{user},error:authError}=await supabase.auth.getUser();if(authError||!user)return NextResponse.json({error:"Sign in required."},{status:401});
 const organizationId=new URL(request.url).searchParams.get("organizationId");const resolved=await resolveOrganizationContext(supabase,user.id,organizationId);if(!resolved.ok)return resolved.response;
 const {data,error}=await supabase.from("storefront_items").select("id,name,description,item_type,price_paise,currency_code,is_active,created_at").eq("organization_id",resolved.context.organizationId).order("created_at",{ascending:false}).limit(200);
 if(error)return NextResponse.json({error:"Could not load catalog."},{status:500});return NextResponse.json({items:data||[]});
}
export async function POST(request:Request){
 const supabase=await createClient();const {data:{user},error:authError}=await supabase.auth.getUser();if(authError||!user)return NextResponse.json({error:"Sign in required."},{status:401});
 const parsed=await readJsonBody<Record<string,unknown>>(request,16000);if(!parsed.ok)return NextResponse.json({error:parsed.error},{status:parsed.status});const body=parsed.data;
 const resolved=await resolveOrganizationContext(supabase,user.id,typeof body.organizationId==="string"?body.organizationId:null);if(!resolved.ok)return resolved.response;
 if(!hasOrganizationPermission(resolved.context.role,"manage"))return NextResponse.json({error:"Manager permission required."},{status:403});
 const name=typeof body.name==="string"?body.name.trim():"";const pricePaise=body.pricePaise;const itemType=body.itemType==="service"?"service":"product";
 if(name.length<2||name.length>160||!Number.isSafeInteger(pricePaise)||Number(pricePaise)<0)return NextResponse.json({error:"Provide an item name and a non-negative integer price in paise."},{status:400});
 const {data,error}=await supabase.from("storefront_items").insert({organization_id:resolved.context.organizationId,name,description:typeof body.description==="string"?body.description.slice(0,2000):"",item_type:itemType,price_paise:pricePaise,currency_code:"INR",is_active:body.isActive!==false}).select("id,name,price_paise,item_type").single();
 if(error)return NextResponse.json({error:"Could not create catalog item."},{status:400});return NextResponse.json({item:data},{status:201});
}