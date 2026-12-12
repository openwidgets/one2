"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { safeInternalRedirect } from "@/lib/security/safe-redirect.mjs";

type Mode = "login" | "signup" | "reset";
export function AuthForm({mode}:{mode:Mode}) {
 const router=useRouter(); const search=useSearchParams();
 const [email,setEmail]=useState(""); const [password,setPassword]=useState(""); const [fullName,setFullName]=useState("");
 const [busy,setBusy]=useState(false); const [message,setMessage]=useState(""); const [error,setError]=useState("");
 async function submit(event:FormEvent<HTMLFormElement>) {
  event.preventDefault(); setBusy(true); setMessage(""); setError("");
  try {
   const supabase=createClient();
   if(mode==="signup") {
    const {error}=await supabase.auth.signUp({email,password,options:{data:{full_name:fullName},emailRedirectTo:window.location.origin + "/auth/callback?next=/" }});
    if(error) throw error;
    setMessage("Account request received. Check your email to confirm your address.");
   } else if(mode==="login") {
    const {error}=await supabase.auth.signInWithPassword({email,password}); if(error) throw error;
    const next=safeInternalRedirect(search.get("next")||"/",window.location.origin);
    router.replace(next); router.refresh();
   } else {
    const {error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:window.location.origin + "/auth/callback?next=/reset-password"});
    if(error) throw error; setMessage("If an account exists for that email, a reset link has been sent.");
   }
  } catch(e) { setError(e instanceof Error?e.message:"Something went wrong. Please try again."); }
  finally { setBusy(false); }
 }
 const title=mode==="login"?"Welcome back":mode==="signup"?"Create your account":"Reset your password";
 return <main className="auth-page"><section className="auth-card">
  <Link href="/" className="auth-brand"><span className="auth-brand-mark">2</span><span>one2</span></Link>
  <h1>{title}</h1><p className="auth-subtitle">{mode==="login"?"Sign in to your one2 workspace.":mode==="signup"?"Create an account to start using one2.":"Enter your email and we'll send you a reset link."}</p>
  <form className="auth-form" onSubmit={submit}>
   {mode==="signup"&&<label>Full name<input autoComplete="name" value={fullName} onChange={e=>setFullName(e.target.value)} required maxLength={120}/></label>}
   <label>Email address<input type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} required/></label>
   {mode!=="reset"&&<label>Password<input type="password" autoComplete={mode==="login"?"current-password":"new-password"} value={password} onChange={e=>setPassword(e.target.value)} minLength={8} required/></label>}
   {error&&<p className="auth-error" role="alert">{error}</p>}{message&&<p className="auth-success" role="status">{message}</p>}
   <button className="auth-submit" disabled={busy}>{busy?"Please wait…":mode==="login"?"Sign in":mode==="signup"?"Create account":"Send reset link"}</button>
  </form>
  <div className="auth-links">
   {mode==="login"&&<><Link href="/forgot-password">Forgot password?</Link><span>New to one2? <Link href="/signup">Create an account</Link></span></>}
   {mode==="signup"&&<span>Already registered? <Link href="/login">Sign in</Link></span>}
   {mode==="reset"&&<Link href="/login">Back to sign in</Link>}
  </div><p className="auth-footnote">Workspace access is based on your organization membership.</p>
 </section></main>;
}
