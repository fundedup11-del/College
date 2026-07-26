This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Environment Variables

Create a `.env.local` file in the project root with the following variables. The app
validates the public Supabase variables at runtime (see `src/lib/env.ts`) and fails
with a clear error if a required one is missing.

| Variable | Scope | Required | Purpose |
|----------|-------|----------|---------|
| `NEXT_PUBLIC_SUPABASE_URL` | public | yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | public | yes | Supabase anon/public key |
| `SUPABASE_SERVICE_ROLE_KEY` | server-only | yes | Service-role key for privileged routes (admin student listing, payment verification/webhook). **Never** expose with a `NEXT_PUBLIC_` prefix. Get it from Supabase → Settings → API → `service_role`. |
| `NEXT_PUBLIC_SITE_URL` | public | yes | Absolute base URL used for auth email redirects (e.g. `http://localhost:3000`) |
| `PEACH_ENTITY_ID` | server-only | for payments | PeachPayments entity id |
| `PEACH_SECRET` | server-only | for payments | PeachPayments secret (Bearer token) |
| `PEACH_WEBHOOK_SECRET` | server-only | for payments | HMAC secret used to validate incoming webhooks |

Example `.env.local`:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key>
SUPABASE_SERVICE_ROLE_KEY=<service-role-key>
NEXT_PUBLIC_SITE_URL=http://localhost:3000
PEACH_ENTITY_ID=<entity-id>
PEACH_SECRET=<secret>
PEACH_WEBHOOK_SECRET=<webhook-secret>
```

> Without a valid `SUPABASE_SERVICE_ROLE_KEY`, the admin student listing and payment
> verification/webhook routes will not function (they require RLS-bypassing access).

## Database Setup

Apply `schema.sql` to your Supabase project (SQL Editor) to create all tables, the
`is_staff()` helper, and Row Level Security policies. The script is idempotent and
safe to re-run. See `MIGRATIONS.md` for reconciliation details.

## Provision the Owner / Admin Account

The platform reads the authoritative role from `students.role`. Because **admin is a
superset of instructor**, an account with `role = 'admin'` can access every admin **and**
instructor area. Use the idempotent `create_admin.mjs` script to create (or promote) the
owner account. It uses the service-role client to create a confirmed auth user and set its
role to `admin`.

The password is supplied **at runtime** and is never stored in the repository.

```bash
# Windows (PowerShell)
$env:NEXT_PUBLIC_SUPABASE_URL="https://<project>.supabase.co"
$env:SUPABASE_SERVICE_ROLE_KEY="<service-role-key>"
node create_admin.mjs mnqobinkosi@gmail.com "<password>"

# macOS / Linux (bash)
export NEXT_PUBLIC_SUPABASE_URL="https://<project>.supabase.co"
export SUPABASE_SERVICE_ROLE_KEY="<service-role-key>"
node create_admin.mjs mnqobinkosi@gmail.com "<password>"
```

Notes:
- The script is **idempotent**: running it again reuses the existing auth user and
  re-applies `role = 'admin'`, so it is safe to re-run after a network interruption.
- After provisioning, sign in at `/login` (or `/login/admin`). You will land on
  `/dashboard/admin` and can also open any `/instructor` page without an access-denied
  redirect.
- Do not commit the real password or service-role key. Pass them only as shown above.
