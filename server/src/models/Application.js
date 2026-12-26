import mongoose from 'mongoose';

const matchSnapshotSchema = new mongoose.Schema(
  {
    totalScore: { type: Number, required: true, min: 0, max: 100 },
    components: {
      skillOverlap: {
        score: { type: Number, required: true },
        weight: { type: Number, required: true },
        weighted: { type: Number, required: true },
        matchedCount: { type: Number, required: true },
        requiredCount: { type: Number, required: true },
      },
      semanticSimilarity: {
        score: { type: Number, required: true },
        weight: { type: Number, required: true },
        weighted: { type: Number, required: true },
        rawCosine: { type: Number, required: true },
      },
      experienceFit: {
        score: { type: Number, required: true },
        weight: { type: Number, required: true },
        weighted: { type: Number, required: true },
        candidateYears: { type: Number, required: true },
        minRequiredYears: { type: Number, required: true },
      },
    },
    matchedSkills: { type: [String], default: [] },
    missingSkills: { type: [String], default: [] },
    reasons: { type: [String], default: [] },
    modelName: { type: String, required: true },
    weightsVersion: { type: String, default: '1.0.0' },
    trigger: { type: String, enum: ['apply', 'rescore'], required: true },
    computedAt: { type: Date, required: true },
  },
  { _id: false }
);

const statusHistoryEntrySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ['Applied', 'Shortlisted', 'Interview', 'Offered', 'Rejected'],
      required: true,
    },
    previousStatus: {
      type: String,
      enum: ['Applied', 'Shortlisted', 'Interview', 'Offered', 'Rejected', null],
      default: null,
    },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    changedAt: { type: Date, default: Date.now },
    isUndo: { type: Boolean, default: false },
    note: { type: String, trim: true, maxlength: 500, default: '' },
  },
  { _id: false }
);

const applicationSchema = new mongoose.Schema(
  {
    jobId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Job',
      required: true,
      index: true,
    },
    candidateId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['Applied', 'Shortlisted', 'Interview', 'Offered', 'Rejected'],
      default: 'Applied',
      index: true,
    },
    statusHistory: {
      type: [statusHistoryEntrySchema],
      default: [],
    },
    coverNote: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    matchSnapshot: {
      type: matchSnapshotSchema,
      required: true,
    },
    recruiterNotes: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: '',
      select: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        if (ret._id) {
          ret.id = ret._id.toString();
          delete ret._id;
        }
        if (ret.jobId && ret.jobId.toString) {
          ret.jobId = ret.jobId._id ? ret.jobId._id.toString() : ret.jobId.toString();
        }
        if (ret.candidateId && ret.candidateId.toString) {
          ret.candidateId = ret.candidateId._id
            ? ret.candidateId._id.toString()
            : ret.candidateId.toString();
        }
        delete ret.__v;
        return ret;
      },
    },
  }
);

applicationSchema.index({ jobId: 1, candidateId: 1 }, { unique: true });
applicationSchema.index({ jobId: 1, 'matchSnapshot.totalScore': -1 });

export const Application = mongoose.model('Application', applicationSchema);
