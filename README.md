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

## Upgrading an existing OmniHub v1 project

Apply [admin-upgrade.sql](supabase/admin-upgrade.sql) once in the Supabase SQL editor as the project owner **before** deploying this frontend. It adds the same migration included at the end of schema.sql. Keep the existing administrator UUIDs. Do not rerun schema.sql or seed.sql on an existing installation. Fresh installations only need schema.sql and seed.sql. GitHub Pages deploys the client only.

1. Take a project backup. Apply the migration and confirm it committed.
2. Optional TMDB imports use [the tmdb Edge Function](supabase/functions/tmdb/index.ts). Configure TMDB_READ_TOKEN in Supabase Edge Function secrets with a [TMDB API Read Access Token](https://developer.themoviedb.org/docs/authentication-application). Deploy from the project root using an authenticated Supabase CLI with `supabase functions deploy tmdb --project-ref YOUR_PROJECT_REF`. The handler checks the caller through is_admin before contacting TMDB. Keep credentials out of Vite and embed templates. Without the function or token, metadata can still be entered manually.
3. Run `npm run test:db`, `node supabase/test.mjs --upgrade`, `node supabase/tmdb-test.mjs`, `npm run build` and `npm run smoke`. The upgrade test seeds the previous schema before applying the migration. The TMDB test uses HTTP stubs. Browser tests use isolated fixtures.
4. Deploy the frontend. In #/admin verify Overview, Settings, Reports, Members and Audit log using an existing admin. Test scheduled content from a separate non-admin session. Scheduling uses the editor's local time, stored as a timestamp with time zone. PostgreSQL gates access immediately at release. Open pages poll settings and release times every 30 seconds while visible.

## Admin operations

- Settings stores reusable HTTPS templates in the admin-only embed_providers table. Use one {id} after the hostname. Updating a provider rewrites the resolved URL for linked movies and games in the same transaction. Switch an item to manual mode to unlink it. Refresh an already open player to see a changed URL.
- JSON downloads export the loaded catalog including scheduled entries, or settings with provider templates. They exclude auth, private member data and the moderation queue. They are not a complete database restore.
- Inline review saves edits atomically with approval or rejection. Rejection notes stay private to administrators. The member view shows user IDs, submissions still in moderation, score counts and report counts. Suspension prevents new contributions, likes, reports and scores while retaining sign-in, reading and personal library access.
- Signed-in viewers can submit a private report. Working and Fixed are moderation states, not network probes. The GitHub issue draft is a separate public option.
- Aggregate historical opens are preserved. Per-title analytics and the audit trail begin with the upgrade. Audit events record actor, time, operation and target rather than full post bodies. Approval produces both queue removal and publication events.
