import io
import os
import zipfile

import pytest
from docx import Document
from fastapi.testclient import TestClient

os.environ["ML_SERVICE_SECRET"] = "test-ml-internal-secret-value-123"

from app.config import get_settings, load_skill_aliases, load_skills_catalog  # noqa: E402
from app.main import app  # noqa: E402
from app.services.document_parser import MAX_FILE_SIZE_BYTES  # noqa: E402
from app.services.skill_normalizer import normalize_skill, normalize_skills  # noqa: E402

client = TestClient(app)
VALID_HEADERS = {"X-Internal-Secret": "test-ml-internal-secret-value-123"}


@pytest.fixture(autouse=True)
def clear_caches():
    get_settings.cache_clear()
    load_skill_aliases.cache_clear()
    load_skills_catalog.cache_clear()
    yield


def _build_minimal_pdf(lines: list[str]) -> bytes:
    """Create a real, valid, single-page text PDF in memory without extra deps."""
    def _escape(s: str) -> str:
        return s.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")

    content_parts = ["BT", "/F1 11 Tf", "50 760 Td", "15 TL"]
    for idx, line in enumerate(lines):
        if idx == 0:
            content_parts.append(f"({_escape(line)}) Tj")
        else:
            content_parts.append(f"T* ({_escape(line)}) Tj")
    content_parts.append("ET")
    stream = "\n".join(content_parts).encode("latin-1")

    objects = [
        b"1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
        b"2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n",
        (
            b"3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
            b"/Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >> endobj\n"
        ),
        b"4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
        f"5 0 obj << /Length {len(stream)} >> stream\n".encode("ascii")
        + stream
        + b"\nendstream endobj\n",
    ]

    buf = io.BytesIO()
    buf.write(b"%PDF-1.4\n")
    offsets = [0]
    for obj in objects:
        offsets.append(buf.tell())
        buf.write(obj)

    xref_pos = buf.tell()
    buf.write(f"xref\n0 {len(offsets)}\n".encode("ascii"))
    buf.write(b"0000000000 65535 f \n")
    for off in offsets[1:]:
        buf.write(f"{off:010d} 00000 n \n".encode("ascii"))

    buf.write(
        (
            f"trailer << /Size {len(offsets)} /Root 1 0 R >>\n"
            f"startxref\n{xref_pos}\n%%EOF\n"
        ).encode("ascii")
    )
    return buf.getvalue()


def _build_docx(paragraphs: list[str], table_rows: list[list[str]] | None = None) -> bytes:
    doc = Document()
    for p in paragraphs:
        doc.add_paragraph(p)
    if table_rows:
        table = doc.add_table(rows=len(table_rows), cols=len(table_rows[0]))
        for r_idx, row in enumerate(table_rows):
            for c_idx, val in enumerate(row):
                table.cell(r_idx, c_idx).text = val
    buf = io.BytesIO()
    doc.save(buf)
    return buf.getvalue()


def test_skill_alias_normalization():
    assert normalize_skill("JS") == "javascript"
    assert normalize_skill("NodeJS") == "node.js"
    assert normalize_skill("React.js") == "react"
    assert normalize_skill("Mongo") == "mongodb"
    assert normalize_skill("K8S") == "kubernetes"
    assert normalize_skills(["JS", "javascript", "ReactJS", "react", "C++"]) == [
        "javascript",
        "react",
        "c++",
    ]


def test_parse_resume_requires_internal_secret():
    pdf_bytes = _build_minimal_pdf(["Skills", "Python, React, FastAPI"])
    res = client.post(
        "/parse-resume",
        files={"file": ("resume.pdf", pdf_bytes, "application/pdf")},
    )
    assert res.status_code == 403


def test_parse_valid_pdf_extracts_all_sections():
    pdf_bytes = _build_minimal_pdf([
        "Summary",
        "Backend-focused CS undergraduate building full-stack AI tools.",
        "Skills",
        "JS, ReactJS, NodeJS, Mongo, Python, FastAPI, Docker, C++",
        "Education",
        "B.Tech in Computer Science | Example Institute of Technology | 2026",
        "Experience",
        "Software Engineer Intern | Acme Corp | Jan 2024 - Jan 2025",
        "- Built REST APIs using FastAPI and MongoDB.",
        "Projects",
        "TalentLens | React, Node.js, FastAPI",
        "- Built explainable recruitment scoring with Docker.",
    ])

    res = client.post(
        "/parse-resume",
        headers=VALID_HEADERS,
        files={"file": ("resume.pdf", pdf_bytes, "application/pdf")},
    )

    assert res.status_code == 200
    body = res.json()
    assert body["fileType"] == "pdf"
    assert body["pageCount"] == 1
    assert "javascript" in body["skills"]
    assert "react" in body["skills"]
    assert "node.js" in body["skills"]
    assert "mongodb" in body["skills"]
    assert "c++" in body["skills"]
    assert len(body["education"]) >= 1
    assert "B.Tech" in body["education"][0]["degree"]
    assert len(body["experience"]) >= 1
    assert body["experience"][0]["company"] == "Acme Corp"
    assert body["yearsOfExperience"] == 1.0
    assert len(body["projects"]) >= 1
    assert body["projects"][0]["title"] == "TalentLens"
    assert "react" in body["projects"][0]["technologies"]


def test_parse_valid_docx_including_table_cells():
    docx_bytes = _build_docx(
        paragraphs=[
            "Skills",
            "TS, NextJS, Postgres, Tailwind",
            "Projects",
            "StudyMate - TypeScript, PostgreSQL",
            "- Built semantic search over lecture notes.",
        ],
        table_rows=[
            ["Education", "B.E. in Information Science | Tech University | 2025"],
        ],
    )

    res = client.post(
        "/parse-resume",
        headers=VALID_HEADERS,
        files={
            "file": (
                "resume.docx",
                docx_bytes,
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        },
    )

    assert res.status_code == 200
    body = res.json()
    assert body["fileType"] == "docx"
    assert "typescript" in body["skills"]
    assert "next.js" in body["skills"]
    assert "postgresql" in body["skills"]
    assert "tailwind css" in body["skills"]
    assert len(body["projects"]) == 1
    assert body["projects"][0]["title"] == "StudyMate"
    assert "Tech University" in body["extractedText"]


def test_rejects_unsupported_and_spoofed_files():
    txt_res = client.post(
        "/parse-resume",
        headers=VALID_HEADERS,
        files={"file": ("resume.txt", b"Python JavaScript React Developer", "text/plain")},
    )
    assert txt_res.status_code == 415
    assert txt_res.json()["code"] == "UNSUPPORTED_FILE_TYPE"

    spoof_pdf = client.post(
        "/parse-resume",
        headers=VALID_HEADERS,
        files={"file": ("resume.pdf", b"not actually a pdf file", "application/pdf")},
    )
    assert spoof_pdf.status_code == 415
    assert spoof_pdf.json()["code"] == "INVALID_FILE_SIGNATURE"


def test_rejects_empty_and_oversized_files():
    empty_res = client.post(
        "/parse-resume",
        headers=VALID_HEADERS,
        files={"file": ("resume.pdf", b"", "application/pdf")},
    )
    assert empty_res.status_code == 400
    assert empty_res.json()["code"] == "EMPTY_FILE"

    big_payload = b"%PDF-1.4" + b"0" * (MAX_FILE_SIZE_BYTES + 10)
    big_res = client.post(
        "/parse-resume",
        headers=VALID_HEADERS,
        files={"file": ("huge.pdf", big_payload, "application/pdf")},
    )
    assert big_res.status_code == 413
    assert big_res.json()["code"] == "FILE_TOO_LARGE"


def test_handles_corrupted_pdf_docx_and_blank_scanned_pdf():
    bad_pdf = client.post(
        "/parse-resume",
        headers=VALID_HEADERS,
        files={"file": ("broken.pdf", b"%PDF-1.4 corrupted garbage bytes", "application/pdf")},
    )
    assert bad_pdf.status_code == 422
    assert bad_pdf.json()["code"] == "CORRUPTED_FILE"

    # Valid ZIP header but missing word/document.xml
    zip_buf = io.BytesIO()
    with zipfile.ZipFile(zip_buf, "w") as zf:
        zf.writestr("hello.txt", "not a docx")
    fake_docx = client.post(
        "/parse-resume",
        headers=VALID_HEADERS,
        files={
            "file": (
                "fake.docx",
                zip_buf.getvalue(),
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        },
    )
    assert fake_docx.status_code == 422
    assert fake_docx.json()["code"] == "INVALID_DOCX"

    # Valid PDF with zero readable text (simulates scanned/image-only PDF)
    blank_pdf = _build_minimal_pdf([])
    blank_res = client.post(
        "/parse-resume",
        headers=VALID_HEADERS,
        files={"file": ("scanned.pdf", blank_pdf, "application/pdf")},
    )
    assert blank_res.status_code == 422
    assert blank_res.json()["code"] == "NO_TEXT_FOUND"
