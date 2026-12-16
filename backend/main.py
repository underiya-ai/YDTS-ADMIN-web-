import os
import sqlite3
from contextlib import asynccontextmanager, closing
from pathlib import Path
from time import time_ns
from typing import Annotated
from urllib.parse import quote
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, FastAPI, File, Form, Header, HTTPException, Response, UploadFile
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

ROOT = Path(__file__).resolve().parent.parent
DATABASE = Path(os.environ.get("YTDS_DATABASE", ROOT / "backend" / "data" / "materials.sqlite3"))
MAX_BYTES = 25 * 1024 * 1024
CATEGORIES = (
    "Test Pass", "Exam Test", "Book Test", "Current Affairs", "NCERT Test",
    "Previous Year Papers", "Paid PDFs", "Free PDFs", "General Knowledge",
    "Mathematics", "Science", "Reasoning", "English", "Hindi",
    "Computer Knowledge", "Mock Test", "Daily Quiz", "Scholarship Test",
    "Job Preparation", "Study Notes",
)
FILE_TYPES = {
    ".pdf": "application/pdf",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".gif": "image/gif",
    ".webp": "image/webp",
    ".txt": "text/plain",
    ".md": "text/markdown",
    ".csv": "text/csv",
}
METADATA = "id, title, category, published, updated, filename, content_type, file_size"


def connect():
    db = sqlite3.connect(DATABASE)
    db.row_factory = sqlite3.Row
    return db


@asynccontextmanager
async def lifespan(_app: FastAPI):
    DATABASE.parent.mkdir(parents=True, exist_ok=True)
    with closing(connect()) as db, db:
        db.execute("""
            CREATE TABLE IF NOT EXISTS materials (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                category TEXT NOT NULL,
                published INTEGER NOT NULL CHECK (published IN (0, 1)),
                updated INTEGER NOT NULL,
                filename TEXT NOT NULL,
                content_type TEXT NOT NULL,
                file_size INTEGER NOT NULL,
                content BLOB NOT NULL
            )
        """)
    yield


def admin_request(x_ytds_admin: Annotated[str | None, Header()] = None):
    # A custom header blocks cross-site browser requests. It is not authentication.
    if x_ytds_admin != "1":
        raise HTTPException(403, "Send the X-YTDS-Admin header from the local admin web.")


app = FastAPI(title="YTDS Materials API", lifespan=lifespan)
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1", "[::1]"])
admin = APIRouter(prefix="/api/admin/materials", dependencies=[Depends(admin_request)])


class Publication(BaseModel):
    published: bool


def now_ms():
    return time_ns() // 1_000_000


def describe(row: sqlite3.Row, *, public: bool = False):
    prefix = "/api/materials" if public else "/api/admin/materials"
    return {
        "id": row["id"],
        "title": row["title"],
        "category": row["category"],
        "published": bool(row["published"]),
        "updated": row["updated"],
        "file": {
            "name": row["filename"],
            "type": row["content_type"],
            "size": row["file_size"],
            "url": f"{prefix}/{row['id']}/file",
        },
    }


def get_metadata(db: sqlite3.Connection, material_id: str):
    row = db.execute(
        f"SELECT {METADATA} FROM materials WHERE id = ?", (material_id,)
    ).fetchone()
    if row is None:
        raise HTTPException(404, "Material not found.")
    return describe(row)


def validate_details(title: str, category: str):
    title = title.strip()
    if not 1 <= len(title) <= 120:
        raise HTTPException(422, "Enter a title of 1–120 characters.")
    if category not in CATEGORIES:
        raise HTTPException(422, "Select a valid category.")
    return title


def valid_content(media_type: str, content: bytes):
    if media_type == "application/pdf":
        return content.startswith(b"%PDF-")
    if media_type == "image/jpeg":
        return content.startswith(b"\xff\xd8\xff")
    if media_type == "image/png":
        return content.startswith(b"\x89PNG\r\n\x1a\n")
    if media_type == "image/gif":
        return content.startswith((b"GIF87a", b"GIF89a"))
    if media_type == "image/webp":
        return content.startswith(b"RIFF") and content[8:12] == b"WEBP"
    try:
        content.decode("utf-8-sig")
        return b"\x00" not in content
    except UnicodeDecodeError:
        return False


def read_upload(file: UploadFile):
    filename = (file.filename or "").replace("\\", "/").rsplit("/", 1)[-1]
    media_type = FILE_TYPES.get(Path(filename).suffix.lower())
    if not media_type or len(filename) > 255 or any(ord(char) < 32 for char in filename):
        raise HTTPException(415, "Choose a supported file with a valid file name.")
    if file.size is not None and file.size > MAX_BYTES:
        raise HTTPException(413, "Choose a file that is 25 MiB or smaller.")
    content = file.file.read(MAX_BYTES + 1)
    if len(content) > MAX_BYTES:
        raise HTTPException(413, "Choose a file that is 25 MiB or smaller.")
    if not content:
        raise HTTPException(422, "Choose a non-empty file.")
    if not valid_content(media_type, content):
        raise HTTPException(415, "The contents do not match this file type. Text files must use UTF-8.")
    return filename, media_type, len(content), content


@admin.get("")
def list_materials():
    with closing(connect()) as db:
        rows = db.execute(f"SELECT {METADATA} FROM materials ORDER BY updated DESC, id").fetchall()
    return {"categories": CATEGORIES, "items": [describe(row) for row in rows]}


@admin.post("", status_code=201)
def create_material(
    title: Annotated[str, Form()],
    category: Annotated[str, Form()],
    published: Annotated[bool, Form()],
    file: Annotated[UploadFile, File()],
):
    title = validate_details(title, category)
    material_id = str(uuid4())
    attachment = read_upload(file)
    with closing(connect()) as db, db:
        db.execute("""
            INSERT INTO materials
            (id, title, category, published, updated, filename, content_type, file_size, content)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (material_id, title, category, published, now_ms(), *attachment))
        return get_metadata(db, material_id)


@admin.put("/{material_id}")
def edit_material(
    material_id: UUID,
    title: Annotated[str, Form()],
    category: Annotated[str, Form()],
    published: Annotated[bool, Form()],
    file: Annotated[UploadFile | None, File()] = None,
):
    title = validate_details(title, category)
    query = "UPDATE materials SET title = ?, category = ?, published = ?, updated = ?"
    values = (title, category, published, now_ms())
    if file is not None:
        query += ", filename = ?, content_type = ?, file_size = ?, content = ?"
        values += read_upload(file)
    with closing(connect()) as db, db:
        db.execute(query + " WHERE id = ?", (*values, str(material_id)))
        return get_metadata(db, str(material_id))


@admin.patch("/{material_id}/publication")
def change_publication(material_id: UUID, change: Publication):
    with closing(connect()) as db, db:
        db.execute(
            "UPDATE materials SET published = ?, updated = ? WHERE id = ?",
            (change.published, now_ms(), str(material_id)),
        )
        return get_metadata(db, str(material_id))


@admin.delete("/{material_id}", status_code=204)
def delete_material(material_id: UUID):
    with closing(connect()) as db, db:
        deleted = db.execute("DELETE FROM materials WHERE id = ?", (str(material_id),))
        if not deleted.rowcount:
            raise HTTPException(404, "Material not found.")
    return Response(status_code=204)


def attachment_response(material_id: UUID, *, public: bool = False):
    query = "SELECT filename, content_type, content FROM materials WHERE id = ?"
    if public:
        query += " AND published = 1"
    with closing(connect()) as db:
        row = db.execute(query, (str(material_id),)).fetchone()
    if row is None:
        raise HTTPException(404, "Material not found.")
    return Response(
        content=row["content"],
        media_type=row["content_type"],
        headers={
            "Content-Disposition": "attachment; filename*=UTF-8''" + quote(row["filename"], safe=""),
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "no-store",
        },
    )


@admin.get("/{material_id}/file")
def admin_file(material_id: UUID):
    return attachment_response(material_id)


app.include_router(admin)


@app.get("/api/materials")
def published_materials(response: Response):
    response.headers["Cache-Control"] = "no-store"
    with closing(connect()) as db:
        rows = db.execute(
            f"SELECT {METADATA} FROM materials WHERE published = 1 ORDER BY updated DESC, id"
        ).fetchall()
    return [describe(row, public=True) for row in rows]


@app.get("/api/materials/{material_id}/file")
def published_file(material_id: UUID):
    return attachment_response(material_id, public=True)


if (ROOT / "dist" / "index.html").is_file():
    app.mount("/", StaticFiles(directory=ROOT / "dist", html=True), name="web")
