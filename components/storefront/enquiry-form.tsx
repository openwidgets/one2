"use client";

import { FormEvent, useState } from "react";

export function EnquiryForm({ slug }: { slug: string }) {
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(""); setSuccess("");
    try {
      const response = await fetch("/api/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, name, contact, message, website }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Could not send enquiry.");
      setName(""); setContact(""); setMessage(""); setWebsite("");
      setSuccess("Your enquiry has been sent. The seller can contact you using the details you provided.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not send enquiry.");
    } finally { setBusy(false); }
  }

  return (
    <section className="mt-10 rounded-2xl border border-zinc-200 p-5 dark:border-zinc-800">
      <h2 className="text-lg font-semibold">Contact this seller</h2>
      <p className="mt-1 text-sm text-zinc-500">Send an enquiry directly to the business. Your contact details are shared with this seller for a reply.</p>
      {error && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">{error}</p>}
      {success && <p role="status" className="mt-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">{success}</p>}
      <form onSubmit={submit} className="mt-4 grid gap-3">
        <label className="grid gap-1 text-sm">Your name<input required minLength={2} maxLength={100} value={name} onChange={(e) => setName(e.target.value)} className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700" /></label>
        <label className="grid gap-1 text-sm">Email or phone<input required minLength={5} maxLength={160} value={contact} onChange={(e) => setContact(e.target.value)} placeholder="How the seller can reach you" className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700" /></label>
        <label className="grid gap-1 text-sm">Your message<textarea required minLength={5} maxLength={2000} rows={4} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Ask about availability, pricing or service details" className="rounded-lg border border-zinc-300 bg-transparent px-3 py-2 dark:border-zinc-700" /></label>
        <label aria-hidden="true" className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden">Website<input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} /></label>
        <button disabled={busy} className="w-fit rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50 dark:bg-white dark:text-zinc-900">{busy ? "Sending…" : "Send enquiry"}</button>
      </form>
    </section>
  );
}
