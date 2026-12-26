import io
import zipfile
from dataclasses import dataclass
from pathlib import Path

import pdfplumber
from docx import Document
from pdfminer.pdfdocument import PDFEncryptionError
from pdfminer.pdfparser import PDFSyntaxError

MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024  # 5 MB
ALLOWED_EXTENSIONS = {".pdf", ".docx"}
PDF_MAGIC = b"%PDF-"
ZIP_MAGIC = b"PK\x03\x04"
MIN_READABLE_CHARS = 20


class ResumeParseError(Exception):
    """Domain error with explicit HTTP status and machine-readable code."""

    def __init__(self, code: str, message: str, status_code: int = 422) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.status_code = status_code


@dataclass
class ExtractedDocument:
    text: str
    file_type: str
    page_count: int


def _validate_file(file_bytes: bytes, filename: str) -> str:
    if not file_bytes or len(file_bytes) == 0:
        raise ResumeParseError(
            "EMPTY_FILE",
            "The uploaded file is empty. Please upload a valid PDF or DOCX resume.",
            status_code=400,
        )

    if len(file_bytes) > MAX_FILE_SIZE_BYTES:
        raise ResumeParseError(
            "FILE_TOO_LARGE",
            "File exceeds the 5 MB limit. Please compress or export a smaller resume.",
            status_code=413,
        )

    ext = Path(filename or "").suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise ResumeParseError(
            "UNSUPPORTED_FILE_TYPE",
            "Only PDF (.pdf) and Word (.docx) resumes are supported.",
            status_code=415,
        )

    if ext == ".pdf":
        if not file_bytes.startswith(PDF_MAGIC):
            raise ResumeParseError(
                "INVALID_FILE_SIGNATURE",
                "This file does not appear to be a valid PDF (header mismatch).",
                status_code=415,
            )
        return "pdf"

    # .docx is a ZIP archive containing word/document.xml
    if not file_bytes.startswith(ZIP_MAGIC):
        raise ResumeParseError(
            "INVALID_FILE_SIGNATURE",
            "This file does not appear to be a valid DOCX document (header mismatch).",
            status_code=415,
        )
    return "docx"


def _extract_pdf(file_bytes: bytes) -> ExtractedDocument:
    pages_text: list[str] = []
    try:
        with pdfplumber.open(io.BytesIO(file_bytes)) as pdf:
            page_count = len(pdf.pages)
            if page_count == 0:
                raise ResumeParseError(
                    "NO_TEXT_FOUND",
                    "This PDF has no readable pages.",
                    status_code=422,
                )
            for page in pdf.pages:
                text = page.extract_text() or ""
                if text.strip():
                    pages_text.append(text.strip())
    except ResumeParseError:
        raise
    except PDFEncryptionError as exc:
        raise ResumeParseError(
            "PDF_ENCRYPTED",
            "This PDF is password-protected. Please remove the password and upload again.",
            status_code=422,
        ) from exc
    except PDFSyntaxError as exc:
        raise ResumeParseError(
            "CORRUPTED_FILE",
            "This PDF appears corrupted or unreadable. Please re-export it and try again.",
            status_code=422,
        ) from exc
    except Exception as exc:
        msg = str(exc).lower()
        if "password" in msg or "encrypt" in msg:
            raise ResumeParseError(
                "PDF_ENCRYPTED",
                "This PDF is password-protected. Please remove the password and upload again.",
                status_code=422,
            ) from exc
        raise ResumeParseError(
            "CORRUPTED_FILE",
            "Could not read this PDF file. Please upload a valid, text-based PDF or DOCX.",
            status_code=422,
        ) from exc

    full_text = "\n\n".join(pages_text).strip()
    non_ws = "".join(full_text.split())
    if len(non_ws) < MIN_READABLE_CHARS:
        raise ResumeParseError(
            "NO_TEXT_FOUND",
            "No readable text was found in this PDF. Scanned or image-only resumes cannot be parsed — please upload a text-based PDF or DOCX.",
            status_code=422,
        )

    return ExtractedDocument(text=full_text, file_type="pdf", page_count=page_count)


def _extract_docx(file_bytes: bytes) -> ExtractedDocument:
    try:
        with zipfile.ZipFile(io.BytesIO(file_bytes)) as archive:
            if "word/document.xml" not in archive.namelist():
                raise ResumeParseError(
                    "INVALID_DOCX",
                    "This file is not a valid Word (.docx) document.",
                    status_code=422,
                )
    except ResumeParseError:
        raise
    except zipfile.BadZipFile as exc:
        raise ResumeParseError(
            "CORRUPTED_FILE",
            "This DOCX file appears corrupted or damaged. Please save a fresh copy and try again.",
            status_code=422,
        ) from exc

    try:
        doc = Document(io.BytesIO(file_bytes))
    except Exception as exc:
        raise ResumeParseError(
            "CORRUPTED_FILE",
            "Could not open this DOCX document. Please re-save it as .docx and try again.",
            status_code=422,
        ) from exc

    chunks: list[str] = []
    for paragraph in doc.paragraphs:
        line = paragraph.text.strip()
        if line:
            chunks.append(line)

    # Many modern resume templates lay out sections inside tables
    for table in doc.tables:
        for row in table.rows:
            row_values = [cell.text.strip() for cell in row.cells if cell.text.strip()]
            # Deduplicate merged adjacent cells
            deduped: list[str] = []
            for val in row_values:
                if not deduped or deduped[-1] != val:
                    deduped.append(val)
            if deduped:
                # If the first cell looks like a standalone section label (e.g. "Education"),
                # emit it on its own line so the section splitter detects it cleanly.
                if len(deduped) > 1 and len(deduped[0]) <= 30 and not any(ch.isdigit() for ch in deduped[0]):
                    chunks.append(deduped[0])
                    chunks.append(" | ".join(deduped[1:]))
                else:
                    chunks.append(" | ".join(deduped))

    full_text = "\n".join(chunks).strip()
    non_ws = "".join(full_text.split())
    if len(non_ws) < MIN_READABLE_CHARS:
        raise ResumeParseError(
            "NO_TEXT_FOUND",
            "No readable text was found in this DOCX file. Please upload a resume with selectable text.",
            status_code=422,
        )

    return ExtractedDocument(text=full_text, file_type="docx", page_count=1)


def extract_document_text(file_bytes: bytes, filename: str) -> ExtractedDocument:
    """Validate and extract plain text from a PDF or DOCX completely in memory."""
    file_type = _validate_file(file_bytes, filename)
    if file_type == "pdf":
        return _extract_pdf(file_bytes)
    return _extract_docx(file_bytes)
