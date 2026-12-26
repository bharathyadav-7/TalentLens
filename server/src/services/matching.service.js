import { CandidateProfile } from '../models/CandidateProfile.js';
import { Job } from '../models/Job.js';
import { computeMatchWithML } from './ml.client.js';

export async function scoreCandidateForJob(
  profileDoc,
  jobDoc,
  { trigger = 'apply', persistEmbeddings = true } = {}
) {
  const needsCandVec =
    !Array.isArray(profileDoc.embedding) || profileDoc.embedding.length === 0;
  const needsJobVec =
    !Array.isArray(jobDoc.embedding) || jobDoc.embedding.length === 0;

  const mlResult = await computeMatchWithML({
    candidate: profileDoc,
    job: jobDoc,
    returnEmbeddings: persistEmbeddings && (needsCandVec || needsJobVec),
  });

  if (persistEmbeddings) {
    const writes = [];
    if (needsCandVec && mlResult.candidateEmbedding?.length > 0) {
      writes.push(
        CandidateProfile.updateOne(
          { _id: profileDoc._id },
          {
            $set: {
              embedding: mlResult.candidateEmbedding,
              embeddingModel: mlResult.modelName,
            },
          }
        )
      );
    }
    if (needsJobVec && mlResult.jobEmbedding?.length > 0) {
      writes.push(
        Job.updateOne(
          { _id: jobDoc._id },
          {
            $set: {
              embedding: mlResult.jobEmbedding,
              embeddingModel: mlResult.modelName,
            },
          }
        )
      );
    }
    if (writes.length > 0) {
      await Promise.all(writes);
    }
  }

  return {
    totalScore: mlResult.totalScore,
    components: mlResult.components,
    matchedSkills: mlResult.matchedSkills,
    missingSkills: mlResult.missingSkills,
    reasons: mlResult.reasons,
    modelName: mlResult.modelName,
    weightsVersion: mlResult.weightsVersion || '1.0.0',
    trigger,
    computedAt: new Date(),
  };
}
