# GeoConnect: Department of Geophysics resource hub

One department, four academic levels, every learning resource in one place.

GeoConnect is the department's academic resource website. Students from 100 to 400 Level find their courses, preview lecture notes, slides and handouts in the browser, and download the PDFs. Department administrators manage everything from a private dashboard.

Built with React 19, Vite 8, Express 4 and PostgreSQL 16, all in TypeScript.

## What's in it

**For students** (no account needed, read-only):

- **Home page:** the department name and logo, a search bar, quick links to each level, recently uploaded materials and site-wide numbers.
- **Level pages** (`/levels/100` … `/levels/400`): that level's courses, grouped by semester, with a filter.
- **Course pages** (`/courses/gph-101`): the code, title and description, then every PDF with its type, size, page count and upload date.
- **PDF preview:** opens any PDF inside the site, with zoom and page-by-page loading for large files, and a download button.
- **Search** (`/search`): by course code (`GPH 101` or `gph101`), course title or document name, with a level filter.
- **About** and **Contact** pages. The Contact page has a form for reporting broken links or missing materials.

**For administrators** (`/admin`, sign-in required):

- **Overview:** downloads and previews over the last 30 days, totals by level, the most downloaded documents and the latest student reports.
- **Courses & PDFs:**
  - Add, edit or delete courses.
  - Drag and drop several PDFs at once, with upload progress.
  - Rename a PDF or change its type.
  - Replace a file with a newer version, keeping its download count.
  - Delete PDFs.
- **Reports:** problems students sent from the Contact page. Mark each one resolved, or reopen it.
- **Site settings:** the department name, university, email, phone, office address and hours shown on the site.
- **Admin accounts:** the Super Admin can add admins, reset their passwords, and suspend or restore them.
- **Your account:** change your password. This signs out your other devices.

## Run locally

**You need:** Node.js 22.12 or later, and PostgreSQL 16 (a local install or Docker).

1. Install the dependencies:
   ```bash
   npm install
   ```
2. Copy the settings template and fill it in (see [Configuration](#configuration)):
   ```bash
   cp .env.example .env.local
   ```
3. Start PostgreSQL. To use the bundled Docker container on port 5434:
   ```bash
   npm run docker:up
   ```
4. Start the app:
   ```bash
   npm run dev
   ```
   On startup the server:
   - applies database migrations;
   - adds the Geophysics department;
   - creates the Super Admin from `ADMIN_EMAIL` and `ADMIN_PASSWORD`. In development, if `ADMIN_PASSWORD` is empty, a password is generated and printed once in the terminal.
5. Optional: fill an empty database with sample courses and PDFs. Every page of the sample PDFs is marked as demo content.
   ```bash
   npm run seed:demo
   ```
6. Open http://localhost:3000 for the student site, or http://localhost:3000/admin/sign-in for the dashboard. To pick your own Super Admin password, run `npm run admin:password` (see [Admin accounts](#admin-accounts)).

## Configuration

Set these in `.env.local` for development, or as environment variables in production.

| Variable | Default | What it's for |
| --- | --- | --- |
| `DATABASE_URL` | none (required) | PostgreSQL connection string |
| `ADMIN_EMAIL` | `admin@geoconnect.local` | Email of the first Super Admin |
| `ADMIN_PASSWORD` | none | That Super Admin's password: at least 12 characters, and required in production. Only used when no Super Admin exists yet. |
| `ADMIN_NAME` | `Departmental Administrator` | That Super Admin's display name |
| `PORT` | `3000` | Port the server listens on |
| `SITE_URL` | `http://localhost:PORT` | Public address, used for canonical links and the sitemap, e.g. `https://geoconnect.example.edu` |
| `UPLOAD_DIR` | `storage` | Folder where uploaded PDFs are kept |
| `MAX_UPLOAD_MB` | `50` | Largest PDF an admin can upload |
| `TRUST_PROXY` | `false` | Set to `true` behind a reverse proxy or load balancer, so rate limits see real client addresses |
| `GEMINI_API_KEY` | none | Not used by the hub yet. AI features stay off without it. |

## Running in production

```bash
npm run build
NODE_ENV=production npm start
```

- **HTTPS:** serve the site over HTTPS. In production, admin session cookies are `Secure`, so sign-in only works over HTTPS.
- **Strict security headers:** in production the server also sends a Content-Security-Policy.
- **SITE_URL:** set it so search engines get the right canonical links and sitemap.
- **Back up two things:** the PostgreSQL database, and the `UPLOAD_DIR` folder that holds the PDFs. Put that folder on persistent storage, such as a mounted volume rather than a container's own disk.
- **Cloud storage:** PDFs are stored through the small `FileStorage` interface in `server/storage/fileStorage.ts`. Moving them to S3, R2 or Google Cloud Storage means writing one implementation of that interface.

## Admin accounts

There is one sign-in page for everyone: `/admin/sign-in`. The footer of every page links to it ("Admin sign in"). The Super Admin and the admins they add all sign in there.

- **The Super Admin** is created automatically the first time the server starts, from `ADMIN_EMAIL` and `ADMIN_PASSWORD`. To choose your own password at any time, run this in a terminal in the project folder:
  ```bash
  npm run admin:password
  ```
  It asks for the email address and the new password; the password isn't shown as you type. It creates the Super Admin if there isn't one yet, and signs the Super Admin out everywhere. In production, run `node dist/server/adminPassword.js` instead. Editing `ADMIN_PASSWORD` after the first start changes nothing, so use this command.
- **Other admins:** the Super Admin adds them under **Admin accounts**. The dashboard generates a temporary password and shows it once, to pass on privately. They sign in on the same page and change it under **Your account**.
- **Forgotten passwords:** the Super Admin resets an admin's password from **Admin accounts**. If the Super Admin forgets their own, run `npm run admin:password` on the server. There is no email-based reset.
- **Brute-force limits:** each IP address gets at most 10 sign-in attempts, and each email address 5 failed attempts, every 15 minutes.
- **Session cookies:** sessions last 7 days. They are `httpOnly` and `SameSite=Strict`, and the database stores only a hash of each session token.

## Branding

- **Logo:** replace `client/public/department-logo.svg` (and `client/public/favicon.svg`) with the department's official logo. A square SVG works best.
- **Colours and type:** set in `client/src/styles/tokens.css`:
  - bottle green is the primary colour;
  - bone is the background;
  - vermillion is the accent;
  - headings are set in Anton, body text in Figtree.
- **Design references:** the look follows the reference sites in the project's design folder, the Good Vibes Foundation and Woonpact Gent. Their colour-blocked sections, rising arcs, tickers and ruled lists are adapted to the department's palette. A seismogram trace runs through the logo, the hero, loaders and empty states.
- **Motion:** also after the references, in `client/src/lib/motion.ts`: Lenis smooth scrolling, GSAP ScrollTrigger parallax on the photos, arcs that rise as you reach them, a footer that slides up from behind the page, an oval photo reveal and a ticker that follows your scroll direction. Sections stack as on the Good Vibes Foundation site: a section marked `data-pin` holds still on wide screens while the next one rises over it with a wide curved top. A preloader after Woonpact Gent's (markup and styles in `client/index.html`, decided by `client/public/preloader.js`, played by `client/src/lib/preloader.ts`) fills the logo in as a bar runs, swaps "Please wait" for "Welcome!" letter by letter, then lifts away; later pages of a visit get a shorter run, and the admin pages skip it. Headings rise word by word (`components/SplitWords.tsx`), clicking cycles the text-selection colour, and on a mouse, cards show a round "View" label and some artwork drifts with the pointer. Pages switch effects on with attributes (`data-pin`, `data-parallax`, `data-oval`, `data-drift`, `data-cursor`) and need no code. All of it is off when the device asks for reduced motion.
- **Words:** the About page text and the core message are in `client/src/content.ts`.

## Images

The original photos and diagrams are in `IMAGES/` (about 20 MB, kept out of git). The site uses web-sized WebP copies in `client/src/assets/images/`; Vite fingerprints them so browsers cache them for a year. `client/src/lib/images.ts` lists each one with its alt text and crop position.

| Image | Where it appears |
| --- | --- |
| Drilling rig at dusk | Home page hero, admin sign-in panel, link previews (`client/public/social-card.jpg`) |
| Quartz crystals | 100 Level card and page header |
| Folded rock | 200 Level card and page header; texture behind "Why GeoConnect exists" on the About page |
| Field kit | 300 Level card and page header; About page header |
| Offshore platform | 400 Level card and page header |
| Geologic time scale, Layers of the Earth, Lithosphere, Rock classification | The Study references page (`/references`), grouped by topic: open full screen or download |
| Seismometer, geophone node, gravimeter, marine magnetometer, resistivity survey, ground-penetrating radar | "In the field" on the Study references page (`field-*.webp`) |

The Study references page also has seven diagrams drawn for GeoConnect: seismic waves, refraction and reflection, resistivity arrays, gravity, the Earth's magnetic field, plate boundaries, and a table of geophysical methods. They are in `client/src/assets/diagrams/` (SVG for the viewer, PNG for download) and are drawn by the scripts in `tools/diagrams/`; see its README to change or add one. `client/src/lib/references.ts` lists every reference, its topic and its credit, and picks the three shown on the home page.

To swap a picture, resize it to the same file names (WebP, 640 and 1200 px wide for the level photos) and update its alt text in `images.ts`.

**Credits.** The photos are from free stock libraries. The two Earth diagrams came from Freepik, whose free licence asks for a credit, shown under each diagram. The time-scale chart is based on the ICS International Chronostratigraphic Chart; check that the department may republish it. The rock classification chart is an Outforia infographic, credited under it. The seven drawn diagrams are original to GeoConnect. The six "In the field" photos are from Wikimedia Commons: five under CC BY-SA (2.0, 3.0 or 4.0) and one public domain (U.S. Navy). Each card shows the photographer, links to the Commons page and the licence, and says if we cropped it, as the licences require; the credits are in `FIELD_PHOTOS` in `client/src/lib/references.ts`. CC BY-SA also means anyone may reuse our cropped versions under the same licence. The Earth-structure infographic in the folder was not used because it is filled with placeholder text.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | API and React app on port 3000, with hot reload |
| `npm run build` | Builds the React app to `dist/client` and the server to `dist/server` |
| `npm start` | Runs the production build |
| `npm run seed:demo` | Adds sample courses and PDFs to an empty database |
| `npm run admin:password` | Sets the Super Admin's email and password (creates the Super Admin if missing) |
| `npm test` | Runs the tests. They use PGlite (in-memory PostgreSQL), so no database server is needed. |
| `npm run typecheck` | Type-checks the client, server and tests |
| `npm run docker:up` / `docker:down` | Starts or stops the PostgreSQL container |

## Project layout

```
client/
  public/              Logo, favicon and other static files
  src/
    pages/             Student pages: home, level, course, search, references, about, contact, 404
    components/        Header, footer, lists, buttons, search bar, states, PDF preview
    admin/             The dashboard, loaded only when someone opens /admin
    lib/               API client, formatting, SEO, scroll reveals and page motion
    styles/            Design tokens, base styles, components, page layouts
server/
  start.ts             Startup: config, database, migrations, seed, Super Admin, listen
  app.ts               Express app: API, file downloads, robots.txt, sitemap
  routes/              Public API, admin API, /files, SEO routes
  services/            Courses, materials, search, reports, settings, statistics, admin accounts
  storage/             PDF storage, upload handling and PDF checks
  seo.ts               Per-page titles, descriptions, canonical links and structured data
  db/                  Database interface, PostgreSQL pool, migrations, seed data
  demo/                Sample PDFs and courses for npm run seed:demo
shared/types.ts        Types shared by the client and the server
tools/diagrams/        Scripts that draw the study diagrams (see its README)
tests/                 Vitest tests
```

## How files are served

- **Addresses:** each PDF is served from `/files/<id>/view` (inline, for the preview) and `/files/<id>/download` (as an attachment).
- **Large files:** both support HTTP range requests, so the preview loads big PDFs a piece at a time.
- **Counting:** each preview or download counts once, not once per piece.
- **Checks on upload:** a file must really be a PDF, not just named `.pdf`. Its page count is recorded.
- **Storage keys:** files are stored under server-generated names, never under names uploaders chose.

## Database migrations

- **When they run:** migrations live in `server/db/migrations/` and run automatically on startup, in order, inside one transaction.
- **Changing the schema:** add a new file, for example `0003_tags.ts`, and append it to the list in `server/db/migrations/index.ts`.
- **Never edit a migration** that has already run against a shared database.
