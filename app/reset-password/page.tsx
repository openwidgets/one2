"use client";
import {useState,type FormEvent} from "react";
import {useRouter} from "next/navigation";
import Link from "next/link";
import {createClient} from "@/lib/supabase/client";
export default function ResetPasswordPage(){
 const router=useRouter();const [password,setPassword]=useState("");const [confirm,setConfirm]=useState("");const [message,setMessage]=useState("");const [error,setError]=useState("");const [busy,setBusy]=useState(false);
 async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();setError("");setMessage("");if(password!==confirm){setError("Passwords do not match.");return;}setBusy(true);try{const {error}=await createClient().auth.updateUser({password});if(error)throw error;setMessage("Password updated. You can now sign in.");router.replace("/login");}catch(err){setError(err instanceof Error?err.message:"Unable to update password.");}finally{setBusy(false);}}
 return <main className="auth-page"><section className="auth-card"><Link href="/" className="auth-brand"><span className="auth-brand-mark">2</span>one2</Link><h1>Choose a new password</h1><p className="auth-subtitle">Use at least 8 characters.</p><form className="auth-form" onSubmit={submit}><label>New password<input type="password" minLength={8} required value={password} onChange={e=>setPassword(e.target.value)}/></label><label>Confirm password<input type="password" minLength={8} required value={confirm} onChange={e=>setConfirm(e.target.value)}/></label>{error&&<p className="auth-error" role="alert">{error}</p>}{message&&<p className="auth-success" role="status">{message}</p>}<button className="auth-submit" disabled={busy}>{busy?"Updating…":"Update password"}</button></form></section></main>;
}