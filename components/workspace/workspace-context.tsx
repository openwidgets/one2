"use client";
import {createContext,useCallback,useContext,useEffect,useMemo,useState,type ReactNode} from "react";
import {createClient} from "@/lib/supabase/client";
type Workspace={id:string;name:string;role:string};
type Value={workspaces:Workspace[];organizationId:string;role:string;loading:boolean;error:string;selectWorkspace:(id:string)=>void;apiUrl:(path:string)=>string};
const Context=createContext<Value|null>(null);
const STORAGE_KEY="one2.selected-organization";
export function WorkspaceProvider({children}:{children:ReactNode}) {
 const [workspaces,setWorkspaces]=useState<Workspace[]>([]); const [organizationId,setOrganizationId]=useState("");
 const [loading,setLoading]=useState(true); const [error,setError]=useState("");
 useEffect(()=>{
  let cancelled=false;
  const load=async()=>{
   try {
    const response=await fetch("/api/workspaces",{cache:"no-store"}); const payload=await response.json().catch(()=>({}));
    if(!response.ok){if(!cancelled)setError(payload.error||"Could not load workspaces.");return;}
    if(cancelled)return;
    const available:Workspace[]=Array.isArray(payload.workspaces)?payload.workspaces:[];
    setWorkspaces(available); const saved=window.localStorage.getItem(STORAGE_KEY);
    const selected=available.find(w=>w.id===saved)||available[0]; setOrganizationId(selected?.id||""); setError("");
   } catch(e){if(!cancelled)setError(e instanceof Error?e.message:"Could not load workspaces.");}
   finally{if(!cancelled)setLoading(false);}
  };
  void load(); let unsubscribe:(()=>void)|undefined;
  try {const supabase=createClient();const {data}=supabase.auth.onAuthStateChange(()=>{void load();});unsubscribe=()=>data.subscription.unsubscribe();}catch{}
  return ()=>{cancelled=true;unsubscribe?.();};
 },[]);
 const selectWorkspace=useCallback((id:string)=>{if(!workspaces.some(w=>w.id===id))return;setOrganizationId(id);window.localStorage.setItem(STORAGE_KEY,id);},[workspaces]);
 const role=workspaces.find(w=>w.id===organizationId)?.role||"member";
 const apiUrl=useCallback((path:string)=>{if(!organizationId)return path;const [pathname,query=""]=path.split("?");const params=new URLSearchParams(query);params.set("organizationId",organizationId);return `${pathname}?${params.toString()}`;},[organizationId]);
 const value=useMemo(()=>({workspaces,organizationId,role,loading,error,selectWorkspace,apiUrl}),[workspaces,organizationId,role,loading,error,selectWorkspace,apiUrl]);
 return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useWorkspace(){const value=useContext(Context);if(!value)throw new Error("useWorkspace must be used inside WorkspaceProvider.");return value;}