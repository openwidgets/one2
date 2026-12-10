"use client";
import {useWorkspace} from "./workspace-context";
export function WorkspaceSwitcher(){
 const {workspaces,organizationId,loading,error,selectWorkspace}=useWorkspace();
 if(loading)return <span className="muted">Loading workspace…</span>;
 if(error)return <span className="muted" role="status">{error}</span>;
 if(!workspaces.length)return <span className="muted">No workspace membership</span>;
 return <label className="workspace-switcher"><span>Workspace</span><select aria-label="Select business workspace" value={organizationId} onChange={e=>selectWorkspace(e.target.value)}>{workspaces.map(w=><option key={w.id} value={w.id}>{w.name} · {w.role}</option>)}</select></label>;
}