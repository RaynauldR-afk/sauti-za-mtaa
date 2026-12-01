import os
from pathlib import Path
from typing import Optional
from uuid import uuid4

import httpx
from fastapi import FastAPI, File, Form, Header, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

APP_DIR = Path(__file__).resolve().parent
STATIC_DIR = APP_DIR / "static"

SUPABASE_URL = os.getenv("SUPABASE_URL", "").rstrip("/")
SUPABASE_SERVICE_ROLE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "")
SUPABASE_BUCKET = os.getenv("SUPABASE_BUCKET", "songs")
ADMIN_TOKEN = os.getenv("ADMIN_TOKEN", "")

app = FastAPI(title="Sauti za Mtaa API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("CORS_ORIGINS", "*").split(","),
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)

def supabase_headers(extra: Optional[dict] = None) -> dict:
    if not SUPABASE_URL or not SUPABASE_SERVICE_ROLE_KEY:
        raise HTTPException(
            status_code=503,
            detail="Supabase is not configured. Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.",
        )
    headers = {
        "apikey": SUPABASE_SERVICE_ROLE_KEY,
        "Authorization": f"Bearer {SUPABASE_SERVICE_ROLE_KEY}",
    }
    if extra:
        headers.update(extra)
    return headers

@app.get("/api/health")
async def health():
    configured = bool(SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY)
    return {"status": "ok", "app": "Sauti za Mtaa", "supabase_configured": configured}

@app.get("/api/songs")
async def list_songs(
    q: Optional[str] = Query(default=None, max_length=100),
    community: Optional[str] = Query(default=None, max_length=80),
):
    headers = supabase_headers({"Accept": "application/json"})
    params = {"select": "*", "order": "created_at.desc"}
    if q:
        safe_q = q.replace(",", " ").replace("%", "")
        params["or"] = (
            f"(title.ilike.*{safe_q}*,artist.ilike.*{safe_q}*,"
            f"community.ilike.*{safe_q}*,genre.ilike.*{safe_q}*)"
        )
    if community and community.lower() != "all":
        params["community"] = f"eq.{community}"
    async with httpx.AsyncClient(timeout=20) as client:
        response = await client.get(
            f"{SUPABASE_URL}/rest/v1/songs",
            headers=headers,
            params=params,
        )
    if response.status_code >= 400:
        print(
            f"Superbase catalogue error: "
            f"HTTP {response.status_code}: {response.text[:1000]}",
            flush=True,
        )
        raise HTTPException(
            status_code=502, 
            detail="Catalogue query failed.",
            )
    return response.json()

@app.post("/api/admin/songs")
async def upload_song(
    title: str = Form(...),
    artist: str = Form(...),
    community: str = Form(...),
    language: str = Form(""),
    county: str = Form(""),
    genre: str = Form(""),
    rights_confirmed: bool = Form(...),
    audio: UploadFile = File(...),
    x_admin_token: Optional[str] = Header(default=None),
):
    if not ADMIN_TOKEN or x_admin_token != ADMIN_TOKEN:
        raise HTTPException(status_code=401, detail="Invalid admin token.")
    if not rights_confirmed:
        raise HTTPException(status_code=400, detail="Confirm that you have permission to stream this recording.")
    if audio.content_type not in ("audio/mpeg", "audio/mp3", "application/octet-stream"):
        raise HTTPException(status_code=415, detail="Please upload an MP3 file.")
    content = await audio.read()
    if len(content) > 50 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="MP3 files must be 50 MB or smaller.")
    if not content:
        raise HTTPException(status_code=400, detail="The uploaded file is empty.")

    headers = supabase_headers({
        "Content-Type": "audio/mpeg",
        "x-upsert": "false",
    })
    safe_name = Path(audio.filename or "song.mp3").name
    object_path = f"{uuid4().hex}-{safe_name}"
    async with httpx.AsyncClient(timeout=120) as client:
        upload_response = await client.post(
            f"{SUPABASE_URL}/storage/v1/object/{SUPABASE_BUCKET}/{object_path}",
            headers=headers,
            content=content,
        )
        if upload_response.status_code >= 400:
            raise HTTPException(status_code=502, detail="Audio upload failed. Check that the Supabase bucket exists and is writable.")

        public_url = f"{SUPABASE_URL}/storage/v1/object/public/{SUPABASE_BUCKET}/{object_path}"
        row = {
            "title": title.strip(),
            "artist": artist.strip(),
            "community": community.strip(),
            "language": language.strip(),
            "county": county.strip(),
            "genre": genre.strip(),
            "audio_path": object_path,
            "audio_url": public_url,
            "rights_confirmed": True,
        }
        db_response = await client.post(
            f"{SUPABASE_URL}/rest/v1/songs",
            headers=supabase_headers({
                "Content-Type": "application/json",
                "Prefer": "return=representation",
            }),
            json=row,
        )
        if db_response.status_code >= 400:
            # Avoid leaving an orphaned audio object if catalogue insertion fails.
            await client.delete(
                f"{SUPABASE_URL}/storage/v1/object/{SUPABASE_BUCKET}/{object_path}",
                headers=supabase_headers(),
            )
            raise HTTPException(status_code=502, detail="The MP3 uploaded, but its catalogue record could not be saved.")
    return db_response.json()[0]

if STATIC_DIR.exists():
    app.mount("/assets", StaticFiles(directory=STATIC_DIR / "assets"), name="assets")
    @app.get("/{full_path:path}")
    async def frontend(full_path: str):
        candidate = STATIC_DIR / full_path
        if full_path and candidate.is_file():
            return FileResponse(candidate)
        return FileResponse(STATIC_DIR / "index.html")
