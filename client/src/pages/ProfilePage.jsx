import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { profileApi } from '../api/profile.api';
import {
  Badge,
  Button,
  Card,
  ErrorState,
  Input,
  Modal,
  Skeleton,
  SkillTagInput,
} from '../components/ui';
import { useToast } from '../context/ToastContext';
import { formatRelativeDate } from '../utils/formatters';

const MAX_BYTES = 5 * 1024 * 1024;
const TEXTAREA_CLASS =
  'w-full rounded-xl border border-glass-border bg-white/5 px-3.5 py-2.5 text-sm leading-relaxed text-text placeholder:text-muted/80 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30';

const EMPTY_FORM = {
  headline: '',
  summary: '',
  skills: [],
  yearsOfExperience: '0',
  education: [],
  experience: [],
  projects: [],
};

function formatBytes(bytes) {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function profileToForm(profile) {
  if (!profile) return EMPTY_FORM;
  return {
    headline: profile.headline || '',
    summary: profile.summary || '',
    skills: profile.skills || [],
    yearsOfExperience: String(profile.yearsOfExperience ?? 0),
    education: profile.education || [],
    experience: profile.experience || [],
    projects: profile.projects || [],
  };
}

export function ProfilePage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const fileInputRef = useRef(null);

  const [form, setForm] = useState(EMPTY_FORM);
  const [isDirty, setIsDirty] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [showExtractedText, setShowExtractedText] = useState(false);
  const [confirmClearResume, setConfirmClearResume] = useState(false);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['profile-me'],
    queryFn: () => profileApi.getMe(),
  });

  useEffect(() => {
    if (data && !isDirty) {
      setForm(profileToForm(data.profile));
    }
  }, [data, isDirty]);

  const uploadMutation = useMutation({
    mutationFn: (file) => profileApi.uploadResume(file),
    onSuccess: (res) => {
      setUploadError('');
      queryClient.setQueryData(['profile-me'], { profile: res.profile });
      setForm(profileToForm(res.profile));
      setIsDirty(false);
      toast({
        type: 'success',
        title: 'Resume parsed',
        message: 'Review the extracted details below and click Save Profile.',
      });
    },
    onError: (err) => {
      const msg =
        err?.message ||
        'Could not parse this resume. Please upload a readable text-based PDF or DOCX.';
      setUploadError(msg);
      toast({ type: 'error', title: 'Upload failed', message: msg });
    },
  });

  const saveMutation = useMutation({
    mutationFn: (payload) => profileApi.updateMe(payload),
    onSuccess: (res) => {
      queryClient.setQueryData(['profile-me'], { profile: res.profile });
      setForm(profileToForm(res.profile));
      setIsDirty(false);
      toast({
        type: 'success',
        title: 'Profile saved',
        message: 'Your reviewed profile is up to date.',
      });
    },
    onError: (err) => {
      toast({ type: 'error', title: 'Save failed', message: err.message });
    },
  });

  const deleteResumeMutation = useMutation({
    mutationFn: () => profileApi.deleteResume(),
    onSuccess: (res) => {
      setConfirmClearResume(false);
      setShowExtractedText(false);
      queryClient.setQueryData(['profile-me'], { profile: res.profile });
      toast({
        type: 'info',
        title: 'Resume text deleted',
        message: 'Extracted resume text and metadata were removed.',
      });
    },
    onError: (err) => {
      toast({ type: 'error', title: 'Delete failed', message: err.message });
    },
  });

  const validateAndUpload = (file) => {
    setUploadError('');
    if (!file) return;

    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.pdf') && !lower.endsWith('.docx')) {
      setUploadError('Only PDF (.pdf) and Word (.docx) files are supported.');
      return;
    }
    if (file.size === 0) {
      setUploadError('The selected file is empty.');
      return;
    }
    if (file.size > MAX_BYTES) {
      setUploadError('File exceeds the 5 MB limit. Please upload a smaller resume.');
      return;
    }

    uploadMutation.mutate(file);
  };

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setIsDirty(true);
  };

  const updateListItem = (key, idx, patch) => {
    setForm((prev) => ({
      ...prev,
      [key]: prev[key].map((item, i) => (i === idx ? { ...item, ...patch } : item)),
    }));
    setIsDirty(true);
  };

  const addListItem = (key, template) => {
    setForm((prev) => ({ ...prev, [key]: [...prev[key], template] }));
    setIsDirty(true);
  };

  const removeListItem = (key, idx) => {
    setForm((prev) => ({
      ...prev,
      [key]: prev[key].filter((_, i) => i !== idx),
    }));
    setIsDirty(true);
  };

  const handleSave = (e) => {
    e.preventDefault();
    saveMutation.mutate({
      headline: form.headline.trim(),
      summary: form.summary.trim(),
      skills: form.skills,
      yearsOfExperience: Number(form.yearsOfExperience || 0),
      education: form.education.filter(
        (ed) => ed.degree.trim() || ed.institution.trim()
      ),
      experience: form.experience.filter(
        (ex) => ex.title.trim() || ex.company.trim() || ex.description.trim()
      ),
      projects: form.projects.filter(
        (pr) => pr.title.trim() || pr.description.trim()
      ),
    });
  };

  if (isLoading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-9 w-64" />
        <Skeleton variant="card" className="h-44" />
        <Skeleton variant="card" className="h-80" />
      </div>
    );
  }

  if (isError) {
    return <ErrorState message={error?.message} onRetry={refetch} />;
  }

  const profile = data?.profile;
  const hasResume = Boolean(profile?.resumeMeta?.originalFileName);
  const needsReview = hasResume && !profile?.reviewedAt;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-text">Profile & Resume</h1>
          <p className="mt-1 text-sm text-muted">
            Upload your PDF/DOCX resume, review the extracted sections, and
            correct anything before applying.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {profile?.reviewedAt ? (
            <Badge tone="success" dot>
              Reviewed {formatRelativeDate(profile.reviewedAt)}
            </Badge>
          ) : needsReview ? (
            <Badge tone="warning" dot>
              Needs review
            </Badge>
          ) : (
            <Badge tone="neutral" dot>
              No resume yet
            </Badge>
          )}
        </div>
      </div>

      {/* Upload Card */}
      <Card className="space-y-4">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            validateAndUpload(e.dataTransfer.files?.[0]);
          }}
          className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors duration-subtle ${
            isDragging
              ? 'border-accent bg-accent/10'
              : 'border-glass-border bg-white/[0.02] hover:border-glass-border-strong'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            className="hidden"
            onChange={(e) => {
              validateAndUpload(e.target.files?.[0]);
              e.target.value = '';
            }}
          />

          <div
            className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-glass-border bg-primary/15 text-indigo-200"
            aria-hidden="true"
          >
            <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 16V4m0 0l-4 4m4-4l4 4M4 17v1a2 2 0 002 2h12a2 2 0 002-2v-1" />
            </svg>
          </div>

          <h2 className="text-base font-semibold text-text">
            {uploadMutation.isPending
              ? 'Extracting text and parsing sections...'
              : 'Drop your resume here or click to browse'}
          </h2>
          <p className="mt-1 text-xs text-muted">
            PDF or DOCX only · Max 5 MB · Raw file is never saved (only extracted text & profile).
          </p>

          <Button
            className="mt-4"
            isLoading={uploadMutation.isPending}
            onClick={() => fileInputRef.current?.click()}
          >
            {hasResume ? 'Upload new resume' : 'Select PDF / DOCX'}
          </Button>
        </div>

        {uploadError && (
          <div
            role="alert"
            className="rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-red-200"
          >
            <p className="font-semibold">Unable to read resume</p>
            <p className="mt-0.5 text-xs opacity-90">{uploadError}</p>
          </div>
        )}

        {profile?.parsingWarnings?.length > 0 && (
          <div className="rounded-xl border border-warning/35 bg-warning/10 px-4 py-3 text-xs text-amber-100">
            <p className="font-semibold">Parsing notes — please double check:</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4 opacity-90">
              {profile.parsingWarnings.map((note, idx) => (
                <li key={idx}>{note}</li>
              ))}
            </ul>
          </div>
        )}

        {hasResume && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-glass-border bg-white/[0.03] px-4 py-3 text-xs">
            <div className="space-y-0.5">
              <p className="font-medium text-text">
                {profile.resumeMeta.originalFileName}{' '}
                <span className="text-muted">
                  ({profile.resumeMeta.fileType?.toUpperCase()} ·{' '}
                  {formatBytes(profile.resumeMeta.fileSizeBytes)})
                </span>
              </p>
              <p className="text-muted">
                Parsed {formatRelativeDate(profile.resumeMeta.parsedAt)} ·
                Extracted text is private to you only
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowExtractedText((prev) => !prev)}
              >
                {showExtractedText ? 'Hide extracted text' : 'View extracted text'}
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={() => setConfirmClearResume(true)}
              >
                Remove text
              </Button>
            </div>
          </div>
        )}

        {showExtractedText && profile?.resumeExtractedText && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-text">
                Raw Extracted Text (Private — never shown to recruiters)
              </p>
              <Badge tone="accent" size="sm">
                Candidate-only
              </Badge>
            </div>
            <pre className="max-h-64 overflow-y-auto whitespace-pre-wrap rounded-xl border border-glass-border bg-bg-elevated p-4 font-mono text-xs leading-relaxed text-muted">
              {profile.resumeExtractedText}
            </pre>
          </div>
        )}
      </Card>

      {/* Review & Edit Form */}
      <form onSubmit={handleSave} className="space-y-6">
        <div className="rounded-xl border border-accent/25 bg-accent/5 px-4 py-3 text-xs leading-relaxed text-cyan-100">
          <strong>Fair-matching guarantee:</strong> Only your{' '}
          <span className="underline decoration-accent/50">skills</span>,{' '}
          <span className="underline decoration-accent/50">experience descriptions</span>, and{' '}
          <span className="underline decoration-accent/50">projects</span> are used for
          embeddings and semantic matching. Name, contact details, college/institution names,
          headline, and summary are excluded.
        </div>

        {/* Core Info */}
        <Card className="space-y-4">
          <h2 className="text-lg font-semibold text-text">Overview & Skills</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <Input
                id="headline"
                label="Headline (display only)"
                placeholder="e.g. CS Undergrad · Full-Stack Developer"
                value={form.headline}
                onChange={(e) => updateField('headline', e.target.value)}
              />
            </div>
            <Input
              id="yearsOfExperience"
              type="number"
              min="0"
              max="60"
              step="0.5"
              label="Years of experience"
              value={form.yearsOfExperience}
              onChange={(e) => updateField('yearsOfExperience', e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="summary" className="block text-sm font-medium text-text">
              Summary (display only)
            </label>
            <textarea
              id="summary"
              rows={3}
              value={form.summary}
              onChange={(e) => updateField('summary', e.target.value)}
              placeholder="Short bio or career focus..."
              className={TEXTAREA_CLASS}
            />
          </div>

          <SkillTagInput
            id="profile-skills"
            label="Skills (used in matching — aliases normalized)"
            value={form.skills}
            onChange={(skills) => updateField('skills', skills)}
            helperText="Press Enter or comma to add skills (e.g. javascript, react, node.js, python)."
          />
        </Card>

        {/* Experience */}
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-text">Experience</h2>
              <p className="text-xs text-muted">
                Descriptions contribute to semantic matching.
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                addListItem('experience', {
                  title: '',
                  company: '',
                  duration: '',
                  durationMonths: 0,
                  description: '',
                })
              }
            >
              + Add experience
            </Button>
          </div>

          {form.experience.length === 0 ? (
            <p className="text-sm text-muted">
              No experience entries yet. Add internships, jobs, or research roles.
            </p>
          ) : (
            <div className="space-y-4">
              {form.experience.map((exp, idx) => (
                <div
                  key={idx}
                  className="space-y-3 rounded-xl border border-glass-border bg-white/[0.02] p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                      Role {idx + 1}
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-red-300 hover:text-red-200"
                      onClick={() => removeListItem('experience', idx)}
                    >
                      Remove
                    </Button>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input
                      label="Title"
                      value={exp.title}
                      onChange={(e) =>
                        updateListItem('experience', idx, { title: e.target.value })
                      }
                    />
                    <Input
                      label="Company"
                      value={exp.company}
                      onChange={(e) =>
                        updateListItem('experience', idx, { company: e.target.value })
                      }
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input
                      label="Duration (text)"
                      placeholder="e.g. Jan 2024 - Dec 2024"
                      value={exp.duration}
                      onChange={(e) =>
                        updateListItem('experience', idx, { duration: e.target.value })
                      }
                    />
                    <Input
                      label="Duration (months)"
                      type="number"
                      min="0"
                      max="480"
                      value={exp.durationMonths ?? 0}
                      onChange={(e) =>
                        updateListItem('experience', idx, {
                          durationMonths: Number(e.target.value || 0),
                        })
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-sm font-medium text-text">
                      Description
                    </label>
                    <textarea
                      rows={3}
                      value={exp.description}
                      onChange={(e) =>
                        updateListItem('experience', idx, {
                          description: e.target.value,
                        })
                      }
                      className={TEXTAREA_CLASS}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Projects */}
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-text">Projects</h2>
              <p className="text-xs text-muted">
                Included in semantic matching alongside skills and experience descriptions.
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                addListItem('projects', {
                  title: '',
                  description: '',
                  technologies: [],
                })
              }
            >
              + Add project
            </Button>
          </div>

          {form.projects.length === 0 ? (
            <p className="text-sm text-muted">
              No projects added yet. Showcase academic or personal projects here.
            </p>
          ) : (
            <div className="space-y-4">
              {form.projects.map((proj, idx) => (
                <div
                  key={idx}
                  className="space-y-3 rounded-xl border border-glass-border bg-white/[0.02] p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                      Project {idx + 1}
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-red-300 hover:text-red-200"
                      onClick={() => removeListItem('projects', idx)}
                    >
                      Remove
                    </Button>
                  </div>
                  <Input
                    label="Project title"
                    value={proj.title}
                    onChange={(e) =>
                      updateListItem('projects', idx, { title: e.target.value })
                    }
                  />
                  <div className="space-y-1.5">
                    <label className="block text-sm font-medium text-text">
                      Description
                    </label>
                    <textarea
                      rows={2}
                      value={proj.description}
                      onChange={(e) =>
                        updateListItem('projects', idx, {
                          description: e.target.value,
                        })
                      }
                      className={TEXTAREA_CLASS}
                    />
                  </div>
                  <SkillTagInput
                    id={`proj-tech-${idx}`}
                    label="Technologies"
                    value={proj.technologies || []}
                    onChange={(technologies) =>
                      updateListItem('projects', idx, { technologies })
                    }
                  />
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Education (Display only) */}
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold text-text">Education</h2>
              <p className="text-xs text-muted">
                Review & display only — institution/college names never affect your match score.
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                addListItem('education', {
                  degree: '',
                  institution: '',
                  field: '',
                  year: '',
                  details: '',
                })
              }
            >
              + Add education
            </Button>
          </div>

          {form.education.length === 0 ? (
            <p className="text-sm text-muted">No education entries detected yet.</p>
          ) : (
            <div className="space-y-4">
              {form.education.map((edu, idx) => (
                <div
                  key={idx}
                  className="space-y-3 rounded-xl border border-glass-border bg-white/[0.02] p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                      Education {idx + 1}
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-red-300 hover:text-red-200"
                      onClick={() => removeListItem('education', idx)}
                    >
                      Remove
                    </Button>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input
                      label="Degree"
                      value={edu.degree}
                      onChange={(e) =>
                        updateListItem('education', idx, { degree: e.target.value })
                      }
                    />
                    <Input
                      label="Institution"
                      value={edu.institution}
                      onChange={(e) =>
                        updateListItem('education', idx, {
                          institution: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input
                      label="Field of study"
                      value={edu.field}
                      onChange={(e) =>
                        updateListItem('education', idx, { field: e.target.value })
                      }
                    />
                    <Input
                      label="Graduation year"
                      value={edu.year}
                      onChange={(e) =>
                        updateListItem('education', idx, { year: e.target.value })
                      }
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Sticky Save Bar */}
        <div className="sticky bottom-4 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-glass-border-strong bg-bg-elevated/90 px-5 py-3.5 shadow-glass backdrop-blur-xl">
          <p className="text-xs text-muted">
            {isDirty
              ? 'You have unsaved corrections.'
              : needsReview
              ? 'Confirm extracted details by clicking Save reviewed profile.'
              : 'All changes saved.'}
          </p>
          <Button type="submit" isLoading={saveMutation.isPending}>
            Save reviewed profile
          </Button>
        </div>
      </form>

      <Modal
        open={confirmClearResume}
        onClose={() => setConfirmClearResume(false)}
        title="Remove extracted resume text?"
        description="Your edited skills, experience, projects, and education remain saved."
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmClearResume(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              isLoading={deleteResumeMutation.isPending}
              onClick={() => deleteResumeMutation.mutate()}
            >
              Remove text
            </Button>
          </>
        }
      >
        <p className="text-muted">
          This permanently clears the stored extracted resume text and upload
          metadata from your profile.
        </p>
      </Modal>
    </div>
  );
}
