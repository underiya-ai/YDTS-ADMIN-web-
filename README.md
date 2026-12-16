# YTDS Edu Tech admin

The admin website uses React, TypeScript, Vite, and a Python API backed by SQLite. Use Node 24 and Python 3.13.

## Run on Windows

Open PowerShell in the admin project folder. Install dependencies once:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
npm.cmd ci
```

Start the API:

```powershell
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

In a second terminal, start the frontend and open the address Vite prints:

```powershell
npm.cmd run dev -- --host 127.0.0.1 --port 5174
```

Alternatively, run `npm.cmd run build` before starting the API and open [the built website](http://127.0.0.1:8000/) directly. This mode only needs the Python server running.

## Manage materials

Sign in with the existing demo credentials `admin@ytds.test` and `YTDSdemo123!`. Save an upload as a draft, open it using **Preview**, then use **Publish** from the list. The backend checks file types and enforces the 25 MiB limit. Text uploads must use UTF-8.

Files and metadata are saved in `backend/data/materials.sqlite3`, which Git ignores. The server library starts empty. Materials saved by the older browser-only demo remain in that browser's IndexedDB and are not imported automatically.

The demo sign-in runs in the frontend. The admin API has no real authentication. Run this setup on localhost with test content until server-side authorization is added.

## Android integration

The Android app can use `GET /api/materials` to list published materials. Each result contains `id`, `title`, `category`, `published`, `updated` (Unix milliseconds), and a `file` object with `name`, `type`, `size` in bytes, and a relative `url`. Resolve `file.url` against the API base URL to download. Draft and unpublished file URLs return HTTP 404. The Android client still needs to be wired to these endpoints in its own repo.

[API documentation on localhost](http://127.0.0.1:8000/docs)
