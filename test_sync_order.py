import json
import tempfile
import unittest
from contextlib import redirect_stdout, redirect_stderr
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from io import StringIO
from pathlib import Path
from threading import Thread

from sync_order import SiYuan, sync


class Fixture(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_POST(self):
        request = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        self.server.calls.append(request)
        if self.headers.get("Authorization") != "Token test":
            result = {"code": -1}
        elif self.path == "/api/notebook/lsNotebooks":
            books = [{"name": "工具", "id": "box"}, {"name": "其他", "id": "other"}]
            result = {"code": 0, "data": {"notebooks": books}}
        elif self.path == "/api/filetree/listDocsByPath":
            files = self.server.docs.get((request["notebook"], request["path"]), [])
            result = {"code": 0, "data": {"files": [
                {"name": name + ".sy", "path": path} for name, path in files]}}
        else:
            self.send_error(404)
            return
        self.send_response(200)
        self.end_headers()
        self.wfile.write(json.dumps(result).encode())


class SyncTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        notes = self.root / "posts/工具/IDEA"
        notes.mkdir(parents=True)
        for name in ("Z", "A"):
            (notes / (name + ".md")).touch()
        notes.with_suffix(".md").touch()
        self.order = self.root / "note-order.txt"
        self.order.write_text("# original", encoding="utf8")
        self.server = ThreadingHTTPServer(("127.0.0.1", 0), Fixture)
        self.server.calls = []
        self.server.docs = {
            ("box", "/"): [("IDEA", "/1.sy"), ("私有", "/2.sy")],
            ("box", "/1.sy"): [("Z", "/1/z.sy"), ("A", "/1/a.sy")],
        }
        Thread(target=self.server.serve_forever, args=(0.02,), daemon=True).start()
        self.addCleanup(self.server.server_close)
        self.addCleanup(self.server.shutdown)
        self.api = SiYuan("test", self.server.server_port)

    def run_sync(self, maps=(), preview=False):
        output = StringIO()
        with redirect_stdout(output), redirect_stderr(output):
            sync(self.api, self.root, maps, preview)
        return output.getvalue()

    def test_order_and_privacy(self):
        self.run_sync()
        self.assertEqual(self.order.read_text(encoding="utf8").splitlines()[1:],
                         ["工具", "工具/IDEA", "工具/IDEA/Z", "工具/IDEA/A"])
        self.assertTrue(all("sort" not in call for call in self.server.calls))
        self.assertIn({"notebook": "box", "path": "/1.sy", "maxListCount": 0}, self.server.calls)

    def test_mapping_preview(self):
        output = self.run_sync(["工具/IDEA=工具/IDEA"], True)
        self.assertLess(output.index("IDEA/Z"), output.index("IDEA/A"))
        self.assertNotIn("私有", output)
        self.assertEqual(self.order.read_text(), "# original")

    def test_ambiguous_and_denied(self):
        self.server.docs["other", "/"] = [("工具", "/3.sy")]
        with self.assertRaises(ValueError):
            self.run_sync()
        self.api.token = "bad"
        with self.assertRaises(ValueError):
            self.run_sync()
        self.assertEqual(self.order.read_text(), "# original")
