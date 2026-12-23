import os
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "server"))
os.environ["TAMENG_DB"] = str(Path(tempfile.mkdtemp()) / "t.db")
os.environ["GEMINI_API_KEY"] = ""
from fastapi.testclient import TestClient  # noqa: E402

import main  # noqa: E402

c = TestClient(main.app)
H = {"X-Tameng": "extension"}
BAD = "http://secure-paypal-login.example.tk/webscr/signin/verify.php"


def check(url, **extra):
    return c.post("/check", json={"url": url, **extra}, headers=H)


def test_block_and_history_without_gemini():
    r = check(BAD + "?token=RAHASIA").json()
    assert r["status"] == "bahaya" and not r["gemini"]["ok"]
    assert "RAHASIA" not in c.get("/history", headers=H).json()[0]["url"]


def test_trusted_is_exact_host():
    assert check("https://www.google.com/").json()["status"] == "aman"
    for url in ["https://sites.google.com/x", "https://google.com@jahat.tk/", "http://google.com/"]:
        assert not main.is_trusted(url)


def test_validation_and_security():
    assert check("file:///etc/passwd").status_code == 422
    assert c.post("/check", json={"url": BAD}).status_code == 403
    assert c.get("/health", headers={"Host": "jahat.example"}).status_code == 400


def test_gemini_unreachable(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "uji")
    monkeypatch.setenv("GEMINI_BASE_URL", "http://127.0.0.1:1")
    r = check(BAD, force=True)
    assert r.status_code == 200 and not r.json()["gemini"]["ok"]
