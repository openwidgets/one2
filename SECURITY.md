# Security baseline and deployment checklist

## Implemented controls

- Standard response security headers: no MIME sniffing, frame denial, restrictive referrer policy, disabled camera/microphone/geolocation, same-origin opener policy.
- Next.js powered-by header disabled.
- Batch 16 leave-request RLS policy explicitly qualifies the outer organization column.
- Supabase server sessions are verified with auth.getUser(); native Bearer tokens are verified before route handlers receive the Supabase client.
- Organization scope is resolved from authenticated-user membership rows; caller-supplied organization IDs are accepted only when membership proves access.
- Seller write routes enforce manager-level organization permissions; capability invocation remains dry-run-only and fail-closed.
- Post-login and auth-callback redirects are restricted to same-origin paths; protocol-relative, foreign-origin, backslash and control-character inputs fall back to the app root.
- Cookie-authenticated API mutations require a same-origin Origin header; native Bearer requests are separately authenticated by route handlers.
- API authorization boundary tests enumerate route handlers and require explicit public-route exceptions.

## Required before production

- Configure Supabase Auth Site URL and exact redirect allowlist; enable email confirmation and configure production SMTP.
- Review every migration's RLS policies using separate owner/admin/manager/member test accounts. Never use a service-role key in browser code or NEXT_PUBLIC environment variables.
- Keep OpenAI and any provider credentials in Vercel server-side environment variables; rotate any exposed credentials.
- Enable database backups/PITR appropriate to the business, document restore drills, and set Supabase/Vercel access to least privilege.
- Add provider-specific secret storage and webhook signature verification before implementing live integrations.
- Configure monitoring/alerts, retention/deletion policies, and incident response ownership.
- Review legal/privacy requirements for employee and financial data before production use.

## Security caveats

- This project has not undergone a penetration test or independent security audit.
- Current API endpoints rely on Supabase RLS plus application role checks. Verify policies in the deployed project; a successful local UI test is not proof of authorization correctness.
- The current integration registry intentionally does not store credentials or perform provider sync.
- This repository is public at present. Treat source code and all committed configuration as public. Never commit secrets, access tokens, private keys, personal data or real customer records.
- The static API boundary tests are regression guards, not a substitute for live authorization/RLS tests against Supabase.
