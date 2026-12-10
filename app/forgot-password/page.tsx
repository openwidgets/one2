import {Suspense} from "react";
import {AuthForm} from "@/components/auth-form";
export default function ForgotPasswordPage(){return <Suspense fallback={<main className="auth-page">Loading…</main>}><AuthForm mode="reset"/></Suspense>;}