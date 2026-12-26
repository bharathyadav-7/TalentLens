from pydantic import BaseModel, ConfigDict, Field


class EducationItem(BaseModel):
    degree: str = ""
    institution: str = ""
    field: str = ""
    year: str = ""
    details: str = ""


class ExperienceItem(BaseModel):
    title: str = ""
    company: str = ""
    duration: str = ""
    durationMonths: int = 0
    description: str = ""


class ProjectItem(BaseModel):
    title: str = ""
    description: str = ""
    technologies: list[str] = Field(default_factory=list)


class ParsedResumeResponse(BaseModel):
    fileType: str
    pageCount: int
    extractedText: str
    summary: str = ""
    skills: list[str] = Field(default_factory=list)
    yearsOfExperience: float = 0.0
    education: list[EducationItem] = Field(default_factory=list)
    experience: list[ExperienceItem] = Field(default_factory=list)
    projects: list[ProjectItem] = Field(default_factory=list)
    warnings: list[str] = Field(default_factory=list)


class CandidateExperienceForEmbed(BaseModel):
    # Extra fields (like company/dates) are silently ignored for fairness
    model_config = ConfigDict(extra="ignore")
    description: str = ""


class CandidateProjectForEmbed(BaseModel):
    model_config = ConfigDict(extra="ignore")
    title: str = ""
    description: str = ""
    technologies: list[str] = Field(default_factory=list)


class CandidateEmbedRequest(BaseModel):
    # Only bias-free fields are accepted here — extra fields are silently ignored
    model_config = ConfigDict(extra="ignore")
    skills: list[str] = Field(default_factory=list)
    experience: list[CandidateExperienceForEmbed] = Field(default_factory=list)
    projects: list[CandidateProjectForEmbed] = Field(default_factory=list)


class JobEmbedRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")
    title: str = ""
    description: str = ""
    requiredSkills: list[str] = Field(default_factory=list)


class EmbedResponse(BaseModel):
    embedding: list[float]
    modelName: str
    textLength: int


class MatchCandidateInput(BaseModel):
    model_config = ConfigDict(extra="ignore")
    skills: list[str] = Field(default_factory=list)
    yearsOfExperience: float = 0.0
    experience: list[CandidateExperienceForEmbed] = Field(default_factory=list)
    projects: list[CandidateProjectForEmbed] = Field(default_factory=list)
    embedding: list[float] | None = None


class MatchJobInput(BaseModel):
    model_config = ConfigDict(extra="ignore")
    title: str = ""
    description: str = ""
    requiredSkills: list[str] = Field(default_factory=list)
    minYearsExperience: float = 0.0
    embedding: list[float] | None = None


class MatchRequest(BaseModel):
    candidate: MatchCandidateInput
    job: MatchJobInput
    returnEmbeddings: bool = False


class MatchResponse(BaseModel):
    totalScore: float
    components: dict
    matchedSkills: list[str]
    missingSkills: list[str]
    reasons: list[str]
    modelName: str
    weightsVersion: str
    candidateEmbedding: list[float] | None = None
    jobEmbedding: list[float] | None = None
