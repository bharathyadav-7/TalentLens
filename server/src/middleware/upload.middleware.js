import path from 'node:path';
import multer from 'multer';
import { ApiError } from '../utils/ApiError.js';

export const MAX_RESUME_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.docx']);
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/x-pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/octet-stream', // some browsers send generic MIME; magic-bytes check catches spoofing
]);

const PDF_MAGIC = Buffer.from('%PDF-');
const ZIP_MAGIC = Buffer.from([0x50, 0x4b, 0x03, 0x04]);

// Hold uploaded file strictly in RAM — raw resume files are NEVER saved to disk or MongoDB.
const storage = multer.memoryStorage();

const uploader = multer({
  storage,
  limits: {
    fileSize: MAX_RESUME_BYTES,
    files: 1,
  },
  fileFilter(_req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      return cb(
        new ApiError(415, 'Only PDF (.pdf) and Word (.docx) resumes are supported.')
      );
    }
    if (file.mimetype && !ALLOWED_MIME_TYPES.has(file.mimetype.toLowerCase())) {
      return cb(
        new ApiError(415, 'Unsupported file MIME type. Please upload a PDF or DOCX.')
      );
    }
    cb(null, true);
  },
}).single('resume');

export function handleResumeUpload(req, res, next) {
  uploader(req, res, (err) => {
    if (err) {
      if (err instanceof ApiError) return next(err);
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return next(
            new ApiError(413, 'Resume exceeds the 5 MB limit. Please upload a smaller file.')
          );
        }
        return next(new ApiError(400, err.message));
      }
      return next(err);
    }

    if (!req.file) {
      return next(new ApiError(400, 'Please select a PDF or DOCX resume file to upload.'));
    }

    if (!req.file.buffer || req.file.buffer.length === 0) {
      return next(new ApiError(400, 'The uploaded file is empty.'));
    }

    const ext = path.extname(req.file.originalname || '').toLowerCase();
    const header = req.file.buffer.subarray(0, 5);

    if (ext === '.pdf' && !header.subarray(0, 5).equals(PDF_MAGIC)) {
      return next(
        new ApiError(
          415,
          'This file does not appear to be a valid PDF (file signature mismatch).'
        )
      );
    }

    if (ext === '.docx' && !header.subarray(0, 4).equals(ZIP_MAGIC)) {
      return next(
        new ApiError(
          415,
          'This file does not appear to be a valid DOCX document (file signature mismatch).'
        )
      );
    }

    next();
  });
}
