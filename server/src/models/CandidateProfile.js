import mongoose from 'mongoose';

const educationSchema = new mongoose.Schema(
  {
    degree: { type: String, trim: true, maxlength: 160, default: '' },
    institution: { type: String, trim: true, maxlength: 160, default: '' },
    field: { type: String, trim: true, maxlength: 120, default: '' },
    year: { type: String, trim: true, maxlength: 20, default: '' },
    details: { type: String, trim: true, maxlength: 400, default: '' },
  },
  { _id: false }
);

const experienceSchema = new mongoose.Schema(
  {
    title: { type: String, trim: true, maxlength: 120, default: '' },
    company: { type: String, trim: true, maxlength: 120, default: '' },
    duration: { type: String, trim: true, maxlength: 80, default: '' },
    durationMonths: { type: Number, min: 0, max: 480, default: 0 },
    description: { type: String, trim: true, maxlength: 2000, default: '' },
  },
  { _id: false }
);

const projectSchema = new mongoose.Schema(
  {
    title: { type: String, trim: true, maxlength: 140, default: '' },
    description: { type: String, trim: true, maxlength: 2000, default: '' },
    technologies: { type: [String], default: [] },
  },
  { _id: false }
);

const resumeMetaSchema = new mongoose.Schema(
  {
    originalFileName: { type: String, trim: true, maxlength: 255 },
    fileType: { type: String, enum: ['pdf', 'docx'] },
    fileSizeBytes: { type: Number, min: 1 },
    pageCount: { type: Number, min: 1, default: 1 },
    parsedAt: { type: Date },
  },
  { _id: false }
);

const candidateProfileSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    // Display only — excluded from embeddings & scoring
    headline: { type: String, trim: true, maxlength: 120, default: '' },
    summary: { type: String, trim: true, maxlength: 2000, default: '' },

    // Core matching inputs (strictly skills, experience.description, projects)
    skills: { type: [String], default: [] },
    yearsOfExperience: { type: Number, default: 0, min: 0, max: 60 },
    experience: { type: [experienceSchema], default: [] },
    projects: { type: [projectSchema], default: [] },

    // Display & review only — education/college name NEVER enters embeddings or scoring
    education: { type: [educationSchema], default: [] },

    // Resume metadata & extracted text (NEVER store the raw PDF/DOCX file)
    resumeMeta: { type: resumeMetaSchema, default: undefined },
    // Visible ONLY to the owning candidate — select: false protects accidental leaks
    resumeExtractedText: { type: String, default: '', select: false },
    parsingWarnings: { type: [String], default: [] },
    reviewedAt: { type: Date, default: null },

    // Populated in the embeddings/matching phase
    embedding: { type: [Number], default: [], select: false },
    embeddingModel: { type: String, default: 'BAAI/bge-small-en-v1.5' },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        ret.userId = ret.userId?.toString();
        delete ret._id;
        delete ret.__v;
        delete ret.embedding;
        return ret;
      },
    },
  }
);

export const CandidateProfile = mongoose.model(
  'CandidateProfile',
  candidateProfileSchema
);
