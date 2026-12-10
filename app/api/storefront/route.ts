import {NextResponse} from "next/server";
import {createClient} from "@/lib/supabase/server";
import {resolveOrganizationContext} from "@/lib/auth/organization-context";
import {hasOrganizationPermission} from "@/lib/auth/roles";
import {readJsonBody} from "@/lib/security/request-validation";
export const runtime="nodejs";
export async function GET(request:Request){
 const supabase=await createClient();const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user)return NextResponse.json({error:"Sign in required."},{status:401});
 const organizationId=new URL(request.url).searchParams.get("organizationId");
 const resolved=await resolveOrganizationContext(supabase,user.id,organizationId);if(!resolved.ok)return resolved.response;
 const {data,error}=await supabase.from("storefront_profiles").select("slug,display_name,description,city,public_contact,is_published").eq("organization_id",resolved.context.organizationId).maybeSingle();
 if(error)return NextResponse.json({error:"Could not load storefront."},{status:500});
 return NextResponse.json({storefront:data});
}
export async function POST(request:Request){
 const supabase=await createClient();const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user)return NextResponse.json({error:"Sign in required."},{status:401});
 const parsed=await readJsonBody<Record<string,unknown>>(request,16000);if(!parsed.ok)return NextResponse.json({error:parsed.error},{status:parsed.status});
 const body=parsed.data;const resolved=await resolveOrganizationContext(supabase,user.id,typeof body.organizationId==="string"?body.organizationId:null);if(!resolved.ok)return resolved.response;
 if(!hasOrganizationPermission(resolved.context.role,"manage"))return NextResponse.json({error:"Manager permission required."},{status:403});
 const slug=typeof body.slug==="string"?body.slug.trim().toLowerCase():"";const displayName=typeof body.displayName==="string"?body.displayName.trim():"";
 if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)||slug.length<3||slug.length>48||displayName.length<2||displayName.length>120)return NextResponse.json({error:"Provide a valid slug and display name."},{status:400});
 const payload={organization_id:resolved.context.organizationId,slug,display_name:displayName,description:typeof body.description==="string"?body.description.slice(0,2000):"",city:typeof body.city==="string"?body.city.slice(0,120):"",public_contact:typeof body.publicContact==="string"?body.publicContact.slice(0,80):null,is_published:body.isPublished===true,updated_at:new Date().toISOString()};
 const {data,error}=await supabase.from("storefront_profiles").upsert(payload,{onConflict:"organization_id"}).select("slug,display_name,is_published").single();
 if(error)return NextResponse.json({error:"Could not save storefront. The slug may already be in use."},{status:409});
 return NextResponse.json({storefront:data,url:`https://one2.app/s/${data.slug}`});
}