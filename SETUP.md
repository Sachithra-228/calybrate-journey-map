# Connecting the shared backend (Sandbox ⇄ Liveroom)

Out of the box the app runs in **demo mode**: data stays in one browser, and the login screen offers "Continue as Sandbox / Liveroom". To let the two teams really work together (separate logins, shared comments, issues and reference images), connect a free **Supabase** project. About 10 minutes, no code changes beyond two values.

## 1. Create the project
1. Go to <https://supabase.com> → **New project** (free plan is fine). Pick a region close to you and save the database password.
2. When it finishes, open **Project Settings → API** and copy:
   - **Project URL**
   - **anon / public key**

## 2. Create the database
1. Open **SQL Editor → New query**, paste the whole of [`supabase/schema.sql`](supabase/schema.sql) and click **Run**.
2. That creates the tables, the access rules (only your two team accounts can read or write) and the private `references` image bucket.

### 2b. Documents (file uploads), optional
The **Documents** area ships with the three design PDFs (in `documents/`), which need no setup. To let the teams upload their own files (PDF, Word, Excel, CSV, images or any other type), open **SQL Editor → New query**, paste [`supabase/documents.sql`](supabase/documents.sql) and **Run** it (after `schema.sql`). It adds a `documents` table and a private `documents` bucket (any file type, 50 MB per file). A document can hold several files; they are ordinary rows in the same table, so nothing extra to set up. It is safe to run again: if you ran an older version, it lifts the PDF-only limit. Comments on documents reuse the existing comments table.

### 2c. Templates (page folders), optional
The **Templates** area lets the teams create a template per redesigned page, upload its HTML/CSS folder and see it live. To use it with the shared backend, run [`supabase/templates.sql`](supabase/templates.sql) once in the SQL Editor (after `schema.sql`). It adds a `templates` table and a private `templates` bucket (50 MB per file). Demo mode needs nothing.

### 2d. Meetings tab, optional
The **Meetings** tab has a calendar where Sandbox writes up each meeting (held in MS Teams): pick a date, write what was discussed, attach files (PDF, Word, Excel, CSV, images) and choose **Both teams** or **Only me**. Liveroom sees the shared notes, can preview the files and reply, but cannot add or change anything. A **Tasks** list sits beside it: Sandbox adds tasks with a priority and optional screenshots, Liveroom ticks a task when it is done, and Sandbox confirms it. Both lists export to CSV, and a slide-style report with a cover page can be saved as PDF. To use it with the shared backend, run [`supabase/meetings.sql`](supabase/meetings.sql) in the SQL Editor (after `schema.sql`). It is safe to run again: if you ran an older version, it upgrades the tables and rules. Demo mode needs nothing.

## 3. Create the two logins
1. **Authentication → Providers → Email**: keep it enabled. Under **Authentication → Sign In / Providers** turn **off "Allow new users to sign up"** so nobody else can register.
2. **Authentication → Users → Add user → Create new user**. Create one account for each team (tick *Auto Confirm User*):
   - e.g. `sandbox@yourcompany.com` + a strong password
   - e.g. `liveroom@yourcompany.com` + a strong password
   (More people per team? Create more users and link them the same way.)
3. Link each account to its team. In **SQL Editor** run (change the emails to yours):

```sql
insert into public.profiles (id, team, display_name)
select id, 'sandbox', 'Sandbox team' from auth.users where email = 'sandbox@yourcompany.com';

insert into public.profiles (id, team, display_name)
select id, 'liveroom', 'Liveroom team' from auth.users where email = 'liveroom@yourcompany.com';
```

## 4. Point the app at it
Edit [`config.js`](config.js):

```js
window.CALYBRATE_CONFIG = {
  supabaseUrl: 'https://xxxx.supabase.co',
  supabaseAnonKey: 'eyJ...'
};
```

Reload the site. You now get a real email + password login. The anon key is safe to publish; every read and write is checked against the access rules from step 2.

## Sending each team its link
Once the site is live (for example on Vercel), each team gets its own link. Both open the **same** roadmap and see the **same** data:

- Sandbox: `https://YOUR-SITE/?team=sandbox`
- Liveroom: `https://YOUR-SITE/?team=liveroom`

You can copy both from the app: click your team pill (top-left) → **Invite links**.

- The link opens a sign-in page branded for that team. The first time, the person signs in with their email and password (send the password separately, never inside the link) and sees the short intro tour.
- The browser then remembers them, so next time the link takes them straight in.
- If someone opens the wrong team's link with the other team's login, the app refuses and tells them which link to use.

## How the two teams work together
- **Sandbox** uploads page-structure / reference images on any section and raises **issues**.
- **Liveroom** opens those images, comments right on them, updates step status, and resolves issues.
- Everything updates live for both teams, and the Activity list shows who did what.

## Notes
- Images are shrunk in the browser before upload (max ~1800 px) to stay inside the free storage limit.
- To remove someone, delete their user in **Authentication → Users**.
- If you ever see "This account is not linked to a team yet", re-run the step 3 SQL for that email.
