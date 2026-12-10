import {NextResponse} from "next/server";
import {createClient} from "@/lib/supabase/server";
export const runtime="nodejs";
export async function GET(){
 const supabase=await createClient();
 const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user)return NextResponse.json({error:"Authentication required."},{status:401,headers:{"Cache-Control":"no-store"}});
 const {data,error}=await supabase.from("organization_members").select("organization_id,role,organizations(name)").eq("user_id",user.id).order("created_at",{ascending:true});
 if(error)return NextResponse.json({error:"Could not load workspaces."},{status:500,headers:{"Cache-Control":"no-store"}});
 const workspaces=(data||[]).map((row)=>{const organization=Array.isArray(row.organizations)?row.organizations[0]:row.organizations;return{id:row.organization_id,name:organization?.name||"Business workspace",role:row.role};});
 return NextResponse.json({workspaces},{headers:{"Cache-Control":"no-store"}});
}