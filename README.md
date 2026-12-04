# KHEVCRAFT — Interactive Developer Portfolio & Owner CMS

An interactive 3D web developer portfolio featuring a split-screen 3D laptop carousel dashboard, kinetic typography, interactive resume section, contact cards, and a password-protected Owner Admin Console (`/admin`).

## Running Locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Owner Admin Panel (`/admin`)

1. Click the discreet **`K`** circle button at the bottom-left corner of the portfolio (or press **`Ctrl + Shift + K`**).
2. Enter your password from `.env.local` (`ADMIN_PASSWORD`) to unlock the Owner Console at `/admin`.
3. Edit your **Projects** (reorder, publish/draft, upload 16:10 cover & gallery screenshots, edit stack/links/colors), **Resume & Skills** (upload portrait photo, edit personal/academic info, manage skills), and **Contact & Socials**.
4. Click **Save Changes** to persist to `data/portfolio.json` (and uploaded images to `data/uploads/`) and immediately refresh the live portfolio.

> Copy `.env.example` to `.env.local` and set a strong `ADMIN_PASSWORD` and random `ADMIN_SESSION_SECRET` before deploying.

## Deploying to Vercel with Live Admin Edits

Local JSON storage (`data/portfolio.json`) works out of the box locally or on a Node/VPS host. When deploying to Vercel (which has a read-only filesystem in production), swap the read/write functions in [`src/lib/portfolio-store.ts`](src/lib/portfolio-store.ts) to Supabase Postgres + Supabase Storage — the entire UI and `/admin` dashboard stay unchanged.
