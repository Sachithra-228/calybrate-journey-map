# Calybrate Journey Map

An interactive black-and-purple mind map of the Calybrate product journey — from the landing page to leadership insight — transcribed from 14 hand-drawn sketches (`1.jpeg` – `14.jpeg`).

## Features

- **Roadmap map** — Calybrate → 4 acts → 15 chapters → 117 steps. Open one part at a time: click an Act, then a chapter, then a step.
- **Play the story** — a hands-free walkthrough from Calybrate down through every step, with captions and optional **voice narration** (browser text-to-speech). Pause, skip, change speed or mute at any time.
- **Two team logins (Sandbox ⇄ Liveroom)** — separate sign-ins, shared progress. Works in local demo mode out of the box; see [`SETUP.md`](SETUP.md) to connect the real shared backend (Supabase).
- **Discussion on every section** — comment or raise an **issue** on any act, chapter or step; issues stay flagged until resolved. Live updates for both teams.
- **Reference images** — upload page-structure / reference images on any section; the other team opens them and comments right on the image.
- **Meetings tab** — a calendar for the notes of the meetings held in MS Teams. Sandbox picks a date, writes what was discussed, attaches files (PDF, Word, Excel, CSV, images) and shares the notes with both teams or keeps them private; files preview live in the page. Liveroom can read, preview and reply but not add or change anything. A **Tasks** list sits beside it: Sandbox adds tasks with a priority and optional screenshots, Liveroom ticks a task when it is done, and Sandbox confirms it. Discussions open in a side panel. Export to CSV, or as a slide-style report with a cover page (save as PDF). Needs `supabase/meetings.sql` in shared mode.
- **Roadmap / Documents / Templates / Meetings switcher** (top right) — **Documents** lists the design PDFs with full in-page preview, download, upload of any file type (PDF, Word, Excel, CSV, images and more; several files at once, kept together in one document or as separate ones, with more added later; 50 MB per file; needs `supabase/documents.sql` in shared mode) and comments or issues on every PDF page or the whole document. **Templates** holds one entry per redesigned page: create it, upload the page's HTML/CSS folder (or drop it in), and see it live in an isolated frame at laptop, tablet or phone width, with links between the folder's pages working with comments or issues on each page or the whole template (needs `supabase/templates.sql` in shared mode).
- **Track progress** — Not started / In progress / Blocked / Done, with an activity feed of who did what.
- **Team themes and logos** — Calybrate purple by default, Sandbox black and yellow, Liveroom deep blue. The theme follows your team after sign-in and can be switched from the overview panel. Team logos appear wherever a team is shown.
- **Mobile friendly** — compact layout, pinch-to-zoom, bottom-sheet panel.
- **Sketch viewer** — every chapter links back to the original photo it came from.

## Run it

No build step. Open `index.html` in a browser, or serve the folder:

```bash
python -m http.server 5173
```

Then visit <http://localhost:5173>.

## Notes

- **Demo mode** (default): everything stays in this browser (`localStorage`). **Shared mode**: set the two values in `config.js` after following `SETUP.md`.
- The roadmap content lives in `data.js`; the app is `app.js`, `store.js` (data layer) and `styles.css`.
- Voice uses the browser's built-in speech voices, so it sounds different per browser/OS.
