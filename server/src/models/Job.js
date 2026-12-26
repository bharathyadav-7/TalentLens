import mongoose from 'mongoose';

const salaryRangeSchema = new mongoose.Schema(
  {
    min: { type: Number, min: 0 },
    max: { type: Number, min: 0 },
    currency: { type: String, trim: true, uppercase: true, default: 'INR', maxlength: 5 },
  },
  { _id: false }
);

const jobSchema = new mongoose.Schema(
  {
    recruiterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    company: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    location: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    workMode: {
      type: String,
      enum: ['onsite', 'hybrid', 'remote'],
      default: 'remote',
      index: true,
    },
    employmentType: {
      type: String,
      enum: ['full-time', 'part-time', 'internship', 'contract'],
      default: 'full-time',
      index: true,
    },
    salaryRange: {
      type: salaryRangeSchema,
      default: undefined,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 10000,
    },
    requiredSkills: {
      type: [String],
      required: true,
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length >= 1,
        message: 'At least one required skill is needed',
      },
      index: true,
    },
    niceToHaveSkills: {
      type: [String],
      default: [],
    },
    minYearsExperience: {
      type: Number,
      default: 0,
      min: 0,
      max: 50,
    },
    status: {
      type: String,
      enum: ['draft', 'open', 'closed'],
      default: 'open',
      index: true,
    },
    embedding: {
      type: [Number],
      default: [],
      select: false,
    },
    embeddingModel: {
      type: String,
      default: 'BAAI/bge-small-en-v1.5',
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        ret.recruiterId = ret.recruiterId?.toString();
        delete ret._id;
        delete ret.__v;
        delete ret.embedding;
        return ret;
      },
    },
  }
);

jobSchema.index({ status: 1, createdAt: -1 });
jobSchema.index({ recruiterId: 1, createdAt: -1 });

export const Job = mongoose.model('Job', jobSchema);
