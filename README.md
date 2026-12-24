# OmniHub with Supabase

Use Node 24 and npm. The React app needs a Supabase project with the Data API and email/password Auth enabled. It has no offline content fallback. Supabase Auth manages browser sessions. Old demo data stays in each browser and is never automatically uploaded or trusted.

## Set up a fresh project

1. Run [schema.sql](supabase/schema.sql) once in the Supabase SQL editor as the project owner. It creates tables, [RLS policies](https://supabase.com/docs/guides/database/postgres/row-level-security), grants, and functions in one transaction. Keep the private schema outside the exposed API schemas.
2. Run [seed.sql](supabase/seed.sql) once to add the three built-in games, six movies and four official articles. Repeating this step adds duplicates.
3. Copy .env.example to .env.local. Set VITE_SUPABASE_URL to the project URL and VITE_SUPABASE_ANON_KEY to the public publishable or legacy anon key. All VITE variables are compiled into the public website. Never use a secret or service_role key here.
4. In Auth URL Configuration, set the Site URL to the deployed root including the repository subpath and trailing slash. Allow that exact URL and http://localhost:5173/ for email confirmation redirects. Enable sign-ups and email confirmation. Configure [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp) for public confirmation emails. The built-in mail sender is limited to team addresses. Check free-tier limits for your expected usage.
5. Run `npm ci` and `npm run dev`. Open the account icon, create an account and confirm its email. Alternatively create a verified account through the Supabase dashboard.
6. Verify the intended user's UUID in Authentication → Users. Replace the UUID below with it and run this statement in the SQL editor.

```sql
insert into private.omni_admins(user_id)
values ('00000000-0000-0000-0000-000000000000'::uuid)
on conflict do nothing;
```

Reload and open #/admin using the shield icon. To revoke access delete that user's row from private.omni_admins. Only trusted database operators should grant roles. Client metadata and sign-up fields cannot grant privileges.

## Deployment

Set repository Actions variables or secrets named VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY. Choose GitHub Actions in Settings → Pages. Push to main or dispatch the deployment workflow. It runs clean installation, SQL tests and the production build. Missing configuration stops publication. For Vercel set the same environment variables and choose the Vite preset with dist as output. Redeploy after configuration changes. Use a dedicated origin for the site and trusted embeds.

## Verification

- `npm run build` type-checks and produces the static site. An unconfigured local build displays setup instructions.
- `npm run test:db` runs the schema and seed in temporary PostgreSQL via PGlite. It supplies test versions of Supabase roles and auth.uid(), then checks database permissions and data isolation.
- `npm run smoke` starts a temporary local server on port 5192 and exercises Chrome with intercepted Auth and API responses. Install Chrome first. No real accounts are used.
- After deploying, test with a separate member account. Submit a post, verify it stays hidden until approval, then check watchlist isolation, feature controls and email redirects against the hosted project.

## Data behavior

Visitors can browse enabled sections and play without signing in. Saving scores, likes, watch history, watchlists and submissions requires an account. Approval atomically moves a submission into the public feed. Watch history tracks titles, while embedded providers control playback position. The app reloads data on focus and checks site settings every 30 seconds while visible.

Recorded opens are approximate aggregate UTC counts. Browser-reported scores have game-specific bounds but cannot prove gameplay. Add server-side verification before offering competitive rewards. Monitor submissions and traffic, configure Auth rate limits and abuse protections, and review third-party URLs before publishing.
