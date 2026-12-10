"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { ArrowLeft, LogOut, UserRound } from "lucide-react";
import Link from "next/link";

export default function SettingsPage() {
  const router = useRouter();
  const [email, setEmail] = useState("Loading…");
  const [name, setName] = useState("Workspace user");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    createClient().auth.getUser().then(({ data, error: authError }) => {
      if (!active) return;
      if (authError) { setError(authError.message); return; }
      setEmail(data.user?.email ?? "No email");
      setName(data.user?.user_metadata?.full_name ?? "Workspace user");
    });
    return () => { active = false; };
  }, []);

  async function signOut() {
    const { error: signOutError } = await createClient().auth.signOut();
    if (signOutError) { setError(signOutError.message); return; }
    router.replace("/login");
    router.refresh();
  }

  return (
    <main className="settings-page">
      <div className="mx-auto max-w-2xl px-6 pt-3"><a href="/finance" className="text-sm underline underline-offset-4">Open finance →</a></div>
      <div className="mx-auto max-w-2xl px-6 pt-3"><a href="/sales" className="text-sm underline underline-offset-4">Open sales →</a></div>
      <div className="mx-auto max-w-2xl px-6 pt-3"><a href="/procurement" className="text-sm underline underline-offset-4">Open procurement →</a></div>
      <div className="mx-auto max-w-2xl px-6 pt-3"><a href="/inventory" className="text-sm underline underline-offset-4">Open inventory →</a></div>
      <div className="mx-auto max-w-2xl px-6 pt-3"><a href="/master-data" className="text-sm underline underline-offset-4">Open master data →</a></div>
      <div className="mx-auto max-w-2xl px-6 pt-6"><a href="/settings/organization" className="text-sm underline underline-offset-4">Manage organizations and branches →</a></div>
      <div className="settings-card">
        <Link href="/" className="back-link"><ArrowLeft size={16}/> Back to assistant</Link>
        <div className="settings-avatar"><UserRound size={25}/></div>
        <h1>Account settings</h1>
        <p className="settings-subtitle">Your one2 account</p>
        <div className="account-detail"><span>Name</span><strong>{name}</strong></div>
        <div className="account-detail"><span>Email</span><strong>{email}</strong></div>
        {error && <p className="auth-error">{error}</p>}
        <button className="signout-button" onClick={signOut}><LogOut size={16}/> Sign out</button>
      </div>
    </main>
  );
}
