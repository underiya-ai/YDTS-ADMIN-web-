# YTDS Edu Tech materials

Authorized contributors submit study materials at `/?submit=1`. An admin signs in at `/`, opens **Pending submissions**, previews each file and selects **Approve** to publish it. Delete a pending item to reject it. Only published files appear at `/api/materials` and in the Android app.

## Local development

Use Node 24 and Python 3.13. In PowerShell, from this folder, install dependencies once.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
npm.cmd ci
```

Set a unique admin password of at least 12 characters in the terminal that runs the API. Replace the value below with your own password.

```powershell
$env:YTDS_ADMIN_EMAIL = "admin@ytds.test"
$env:YTDS_ADMIN_PASSWORD = "replace-with-your-own-long-password"
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

In a second terminal run `npm.cmd run dev -- --host 127.0.0.1 --port 5174`. Open `http://127.0.0.1:5174/?submit=1` to submit and `http://127.0.0.1:5174/` to approve. The SQLite database is stored in `backend/data` and is excluded from Git.

Run the checks with `npm.cmd run build` and `.\.venv\Scripts\python.exe -m unittest discover -s backend/tests`.

## Online deployment

The Dockerfile builds the website and API together. Choose a host that supports containers, HTTPS and a persistent disk. No hosting account or deployment is included in this repository.

Set these environment variables on the host.

- `YTDS_ADMIN_EMAIL` and a unique, strong `YTDS_ADMIN_PASSWORD` of at least 12 characters. Admin access is disabled without a password.
- `YTDS_ALLOWED_HOSTS` to the public hostname, without a scheme or port.
- `YTDS_DATABASE` to a file on the persistent disk, for example `/data/materials.sqlite3`. Mount the disk at `/data` and back it up.
- `PORT` if required by the host.

Run one application instance with the SQLite disk. Terminate HTTPS at the host or reverse proxy. Configure the proxy to limit request bodies to about 26 MiB, rate-limit public submissions and login attempts, and enforce storage quotas. The app also limits attempts per client address in memory. Configure trusted proxy addresses so the client address is accurate. Review uploads before approval and add malware scanning for public deployments.

Give each approved contributor a unique, randomly generated upload key of at least 32 characters. Set `YTDS_CONTRIBUTOR_KEYS` to a JSON object mapping contributor names to their keys. Share keys privately. Remove a contributor from the mapping and restart the service to revoke access. Uploads are disabled when the mapping is empty.

Share the HTTPS website address with approved contributors and use `/?submit=1` for submissions. Configure the Android build with `-PmaterialsApiUrl=https://YOUR_HOSTNAME`, replacing the hostname with the deployed API host. Rebuild and install that app. Published materials then load over the internet when students open or refresh Study Materials.

The existing Android debug build defaults to a USB-forwarded local server. It must be rebuilt with the hosted URL for worldwide access.
