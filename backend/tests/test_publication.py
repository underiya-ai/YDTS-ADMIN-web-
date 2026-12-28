import json
import os
import pathlib
import socket
import sqlite3
import subprocess
import sys
import tempfile
import time
import unittest
import urllib.error
import urllib.request
from contextlib import closing


class PublicationTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp = tempfile.TemporaryDirectory()
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            port = sock.getsockname()[1]
        cls.base = f"http://127.0.0.1:{port}"
        cls.upload_key = "test-only-contributor-key-1234567890"
        cls.password = "test-only-long-password"
        database = pathlib.Path(cls.temp.name) / "test.sqlite3"
        # Exercise migration from the original materials schema.
        with closing(sqlite3.connect(database)) as db:
            db.execute("""CREATE TABLE materials (
                id TEXT PRIMARY KEY, title TEXT NOT NULL, category TEXT NOT NULL,
                published INTEGER NOT NULL, updated INTEGER NOT NULL, filename TEXT NOT NULL,
                content_type TEXT NOT NULL, file_size INTEGER NOT NULL, content BLOB NOT NULL
            )""")
            db.commit()
        env = dict(os.environ, YTDS_DATABASE=str(database),
                   YTDS_ADMIN_PASSWORD=cls.password, YTDS_ADMIN_EMAIL="admin@ytds.test",
                   YTDS_ALLOWED_HOSTS="127.0.0.1",
                   YTDS_CONTRIBUTOR_KEYS=json.dumps({"test contributor": cls.upload_key}))
        cls.server = subprocess.Popen(
            [sys.executable, "-m", "uvicorn", "backend.main:app", "--host", "127.0.0.1", "--port", str(port)],
            env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
        for _ in range(100):
            try:
                if cls.request("/api/submissions")[0] == 200:
                    return
            except OSError:
                time.sleep(0.1)
        cls.tearDownClass()
        raise RuntimeError("Test server did not start")

    @classmethod
    def tearDownClass(cls):
        cls.server.terminate()
        cls.server.wait(timeout=10)
        cls.temp.cleanup()

    @classmethod
    def request(cls, path, data=None, method=None, headers=None):
        req = urllib.request.Request(cls.base + path, data=data, method=method, headers=headers or {})
        try:
            with urllib.request.urlopen(req, timeout=5) as response:
                return response.status, response.read()
        except urllib.error.HTTPError as error:
            return error.code, error.read()

    def test_submission_requires_admin_approval(self):
        boundary = "YTDSBoundary"
        body = b""
        for key, value in {"title": "Science notes", "category": "Science", "published": "true"}.items():
            body += f'--{boundary}\r\nContent-Disposition: form-data; name="{key}"\r\n\r\n{value}\r\n'.encode()
        body += (f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="notes.txt"'
                 f'\r\nContent-Type: text/plain\r\n\r\nExample notes\r\n--{boundary}--\r\n').encode()
        headers = {"Content-Type": f"multipart/form-data; boundary={boundary}"}
        self.assertEqual(self.request("/api/submissions", body, "POST", headers)[0], 401)
        headers["X-Upload-Key"] = "invalid"
        self.assertEqual(self.request("/api/submissions", body, "POST", headers)[0], 401)
        headers["X-Upload-Key"] = self.upload_key
        status, _ = self.request("/api/submissions", body, "POST", headers)
        self.assertEqual(status, 201)
        self.assertEqual(json.loads(self.request("/api/materials")[1]), [])
        self.assertEqual(self.request("/api/admin/materials")[0], 401)
        self.assertEqual(self.request("/api/admin/materials", headers={"X-YTDS-Admin": "1"})[0], 401)
        self.assertEqual(self.request("/api/admin/materials", headers={"Authorization": "Bearer invalid"})[0], 401)
        login = json.dumps({"email": "admin@ytds.test", "password": self.password}).encode()
        status, data = self.request("/api/admin/login", login, "POST", {"Content-Type": "application/json"})
        self.assertEqual(status, 200)
        auth = {"Authorization": "Bearer " + json.loads(data)["token"], "Content-Type": "application/json"}
        status, data = self.request("/api/admin/materials", headers=auth)
        self.assertEqual(status, 200)
        item = json.loads(data)["items"][0]
        self.assertTrue(item["pending"])
        path = "/api/materials/" + item["id"] + "/file"
        self.assertEqual(self.request(path)[0], 404)
        status, _ = self.request("/api/admin/materials/" + item["id"] + "/publication",
                                 b'{"published":true}', "PATCH", auth)
        self.assertEqual(status, 200)
        self.assertEqual(self.request(path), (200, b"Example notes"))
        self.assertEqual(len(json.loads(self.request("/api/materials")[1])), 1)
        self.assertEqual(self.request("/api/admin/materials/" + item["id"] + "/publication",
                                      b'{"published":false}', "PATCH", auth)[0], 200)
        self.assertEqual(self.request(path)[0], 404)
