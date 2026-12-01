# Sauti za Mtaa

A mobile-first Kenyan community music streaming MVP. React/Vite PWA frontend, FastAPI backend, Supabase PostgreSQL + Storage, and Docker.

## What is included

- Dark, responsive music discovery interface
- Community filters and catalogue search
- HTML audio playback controls
- Admin/artist MP3 upload form protected by an admin token
- Supabase catalogue and public audio storage integration
- Installable Android PWA manifest and service worker
- Single-container Docker deployment

## Requirements

- Windows 11
- Python 3.12+ (the Docker image uses Python 3.12)
- Node.js 20+
- Docker Desktop
- A free Supabase project

## 1. Create Supabase resources

1. Create a project at https://supabase.com/.
2. In **Storage**, create a bucket named `songs` and mark it **Public** for this demo.
3. Open **SQL Editor**, paste and run `supabase/schema.sql`.
4. In **Project Settings > API**, copy the Project URL and the `service_role` secret.
5. Keep the service role secret private. It belongs only in the backend `.env`, never in frontend variables or GitHub.

## 2. Configure environment

In PowerShell, from the project root:

```powershell
Copy-Item .env.example .env
notepad .env
```

Fill in:

```dotenv
SUPABASE_URL=https://YOUR_PROJECT.supabase.co
SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVICE_ROLE_SECRET
SUPABASE_BUCKET=songs
ADMIN_TOKEN=replace-with-a-long-random-secret
CORS_ORIGINS=*
```

Generate an admin token with:

```powershell
-join ((1..40 | ForEach-Object { [char](Get-Random -Minimum 65 -Maximum 91) }))
```

Do not commit `.env`.

## 3. Run locally without Docker (development)

Open two PowerShell terminals.

Terminal 1 — backend:

```powershell
cd path\to\sauti-za-mtaa
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r backend\requirements.txt
$env:SUPABASE_URL="https://YOUR_PROJECT.supabase.co"
$env:SUPABASE_SERVICE_ROLE_KEY="YOUR_SERVICE_ROLE_SECRET"
$env:SUPABASE_BUCKET="songs"
$env:ADMIN_TOKEN="YOUR_ADMIN_TOKEN"
uvicorn app.main:app --app-dir backend --reload --host 0.0.0.0 --port 8000
```

Terminal 2 — frontend:

```powershell
cd path\to\sauti-za-mtaa\frontend
npm install
npm run dev
```

Open http://localhost:5173.

## 4. Run with Docker

From the project root, make sure `.env` is configured:

```powershell
docker compose up --build
```

Open http://localhost:8000.

Stop it with:

```powershell
docker compose down
```

## 5. Upload your 10 songs

1. Open the app.
2. Choose **Artist / Admin upload** in the desktop sidebar (or **Upload** in the mobile navigation).
3. Enter title, artist, community, language, county and genre.
4. Select the MP3 file.
5. Enter the `ADMIN_TOKEN` from `.env`.
6. Confirm that you own the recording or have permission to stream it.
7. Upload. The file is placed in Supabase Storage and its metadata is added to PostgreSQL.

For this initial demo, uploads are limited to 50 MB per MP3. Upload one at a time.

## 6. Install on Android

For installation, the deployed app must use HTTPS.

1. Deploy the container to a public HTTPS host.
2. Open the deployed URL in Chrome on Android.
3. Open Chrome's three-dot menu.
4. Tap **Install app** or **Add to Home screen**.
5. Launch Sauti za Mtaa from your home screen.

The app streams audio online; it does not download songs for offline playback.

## 7. Free demo hosting

The included `render.yaml` is a starting point for a Render free web service:

1. Push this project to a GitHub repository.
2. In Render, create a new Blueprint and connect the repository.
3. Add the Supabase and admin environment values when prompted.
4. Deploy and wait for the public HTTPS URL.
5. Install that URL on Android.

Free hosting plans have usage limits and may sleep or change. A sleeping backend may take time to wake up. Supabase free storage and egress limits also apply. Check the current provider pricing before public launch.

## Architecture

```text
Android PWA
    |
    | HTTPS
    v
Docker container (FastAPI + built React app)
    |
    +---- Supabase Postgres: song metadata
    |
    +---- Supabase Storage: MP3 audio files
```

## Important security and rights notes

- Never expose `SUPABASE_SERVICE_ROLE_KEY` in the browser or commit `.env`.
- The admin upload token is a lightweight demo gate, not a full artist account system.
- Public storage means anyone with a song URL may be able to play it. Use only music you are authorized to distribute.
- Before a commercial launch, add real user authentication, stronger upload controls, artist agreements, rights verification, rate limiting, and appropriate copyright/licensing arrangements.
- Do not use copyrighted commercial recordings without the necessary permissions.

## Current MVP limitations

- No offline listening
- No user accounts or cloud-synced playlists
- Likes are temporary in browser memory
- No artist royalties or M-Pesa payments
- No advanced streaming analytics
- The audio player uses browser-native MP3 playback rather than adaptive bitrate streaming
