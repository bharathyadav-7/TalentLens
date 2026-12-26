from fastapi import APIRouter, File, UploadFile
from fastapi.responses import JSONResponse

from app.schemas import ParsedResumeResponse
from app.services.document_parser import MAX_FILE_SIZE_BYTES, ResumeParseError, extract_document_text
from app.services.profile_extractor import extract_profile_from_text

router = APIRouter()


@router.post("/parse-resume", response_model=ParsedResumeResponse)
async def parse_resume(file: UploadFile = File(...)):
    # Read at most MAX_FILE_SIZE_BYTES + 1 byte so oversized uploads fail fast without exhausting RAM
    file_bytes = await file.read(MAX_FILE_SIZE_BYTES + 1)

    try:
        doc = extract_document_text(file_bytes, file.filename or "")
    except ResumeParseError as exc:
        return JSONResponse(
            status_code=exc.status_code,
            content={"code": exc.code, "error": exc.message},
        )

    parsed = extract_profile_from_text(doc.text)

    return ParsedResumeResponse(
        fileType=doc.file_type,
        pageCount=doc.page_count,
        extractedText=doc.text,
        **parsed,
    )
