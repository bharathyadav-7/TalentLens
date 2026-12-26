import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { jobsApi } from '../api/jobs.api';
import {
  Button,
  Card,
  ErrorState,
  Input,
  Skeleton,
  SkillTagInput,
} from '../components/ui';
import { useToast } from '../context/ToastContext';

const INITIAL_FORM = {
  title: '',
  company: '',
  location: '',
  workMode: 'remote',
  employmentType: 'full-time',
  minYearsExperience: '0',
  salaryMin: '',
  salaryMax: '',
  currency: 'INR',
  description: '',
  requiredSkills: [],
  niceToHaveSkills: [],
  status: 'open',
};

const SELECT_CLASS =
  'w-full rounded-xl border border-glass-border bg-bg-elevated px-3.5 py-2.5 text-sm text-text transition-colors duration-subtle focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30';

export function JobFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});

  const {
    data: existingData,
    isLoading: loadingExisting,
    isError: loadError,
    error: loadErrObj,
  } = useQuery({
    queryKey: ['job', id],
    queryFn: () => jobsApi.getById(id),
    enabled: isEdit,
  });

  useEffect(() => {
    if (isEdit && existingData?.job) {
      const j = existingData.job;
      setForm({
        title: j.title || '',
        company: j.company || '',
        location: j.location || '',
        workMode: j.workMode || 'remote',
        employmentType: j.employmentType || 'full-time',
        minYearsExperience: String(j.minYearsExperience ?? 0),
        salaryMin: j.salaryRange?.min !== undefined ? String(j.salaryRange.min) : '',
        salaryMax: j.salaryRange?.max !== undefined ? String(j.salaryRange.max) : '',
        currency: j.salaryRange?.currency || 'INR',
        description: j.description || '',
        requiredSkills: j.requiredSkills || [],
        niceToHaveSkills: j.niceToHaveSkills || [],
        status: j.status || 'open',
      });
    }
  }, [isEdit, existingData]);

  const mutation = useMutation({
    mutationFn: (payload) =>
      isEdit ? jobsApi.update(id, payload) : jobsApi.create(payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['jobs'] });
      queryClient.invalidateQueries({ queryKey: ['my-jobs'] });
      queryClient.invalidateQueries({ queryKey: ['job', res.job.id] });
      toast({
        type: 'success',
        title: isEdit ? 'Job updated' : 'Job created',
        message: `"${res.job.title}" saved as ${res.job.status}.`,
      });
      navigate(`/jobs/${res.job.id}`);
    },
    onError: (err) => {
      if (Array.isArray(err.details)) {
        const mapped = {};
        for (const item of err.details) {
          mapped[item.field] = item.message;
        }
        setErrors(mapped);
      }
      toast({
        type: 'error',
        title: isEdit ? 'Could not update job' : 'Could not create job',
        message: err.message,
      });
    },
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const errs = {};

    if (form.title.trim().length < 3) errs.title = 'Title must be at least 3 characters';
    if (form.company.trim().length < 2) errs.company = 'Company is required';
    if (form.location.trim().length < 2) errs.location = 'Location is required';
    if (form.description.trim().length < 20) {
      errs.description = 'Description must be at least 20 characters';
    }
    if (form.requiredSkills.length < 1) {
      errs.requiredSkills = 'Add at least one required skill';
    }
    const minSal = form.salaryMin === '' ? undefined : Number(form.salaryMin);
    const maxSal = form.salaryMax === '' ? undefined : Number(form.salaryMax);
    if (minSal !== undefined && maxSal !== undefined && maxSal < minSal) {
      errs['salaryRange.max'] = 'Max salary must be greater than or equal to min salary';
    }

    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }

    const payload = {
      title: form.title.trim(),
      company: form.company.trim(),
      location: form.location.trim(),
      workMode: form.workMode,
      employmentType: form.employmentType,
      minYearsExperience: Number(form.minYearsExperience || 0),
      description: form.description.trim(),
      requiredSkills: form.requiredSkills,
      niceToHaveSkills: form.niceToHaveSkills,
      status: form.status,
      salaryRange:
        minSal !== undefined || maxSal !== undefined
          ? {
              ...(minSal !== undefined ? { min: minSal } : {}),
              ...(maxSal !== undefined ? { max: maxSal } : {}),
              currency: form.currency,
            }
          : null,
    };

    mutation.mutate(payload);
  };

  if (isEdit && loadingExisting) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton variant="card" className="h-96" />
      </div>
    );
  }

  if (isEdit && (loadError || !existingData?.isOwner)) {
    return (
      <ErrorState
        title="Cannot edit job"
        message={
          loadErrObj?.message || 'You can only edit jobs that you created.'
        }
        onRetry={() => navigate('/recruiter/dashboard')}
      />
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            to="/recruiter/dashboard"
            className="text-sm text-muted hover:text-text"
          >
            ← Back to dashboard
          </Link>
          <h1 className="mt-2 text-3xl font-bold text-text">
            {isEdit ? 'Edit Job Posting' : 'Post a New Job'}
          </h1>
          <p className="mt-1 text-sm text-muted">
            Required skills carry 50% of the transparent match score.
          </p>
        </div>
      </div>

      <Card padding="lg">
        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              id="title"
              name="title"
              label="Job title"
              placeholder="e.g. Full-Stack Developer"
              value={form.title}
              onChange={handleChange}
              error={errors.title}
              required
            />
            <Input
              id="company"
              name="company"
              label="Company"
              placeholder="e.g. TalentLens Labs"
              value={form.company}
              onChange={handleChange}
              error={errors.company}
              required
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              id="location"
              name="location"
              label="Location"
              placeholder="e.g. Bengaluru or Remote"
              value={form.location}
              onChange={handleChange}
              error={errors.location}
              required
            />

            <div className="space-y-1.5">
              <label htmlFor="workMode" className="block text-sm font-medium text-text">
                Work mode
              </label>
              <select
                id="workMode"
                name="workMode"
                value={form.workMode}
                onChange={handleChange}
                className={SELECT_CLASS}
              >
                <option value="remote">Remote</option>
                <option value="hybrid">Hybrid</option>
                <option value="onsite">On-site</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="employmentType" className="block text-sm font-medium text-text">
                Employment type
              </label>
              <select
                id="employmentType"
                name="employmentType"
                value={form.employmentType}
                onChange={handleChange}
                className={SELECT_CLASS}
              >
                <option value="full-time">Full-time</option>
                <option value="internship">Internship</option>
                <option value="part-time">Part-time</option>
                <option value="contract">Contract</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <Input
              id="minYearsExperience"
              name="minYearsExperience"
              type="number"
              min="0"
              max="50"
              step="0.5"
              label="Min exp (yrs)"
              value={form.minYearsExperience}
              onChange={handleChange}
              error={errors.minYearsExperience}
            />
            <Input
              id="salaryMin"
              name="salaryMin"
              type="number"
              min="0"
              label="Min salary (opt)"
              placeholder="600000"
              value={form.salaryMin}
              onChange={handleChange}
              error={errors['salaryRange.min']}
            />
            <Input
              id="salaryMax"
              name="salaryMax"
              type="number"
              min="0"
              label="Max salary (opt)"
              placeholder="1200000"
              value={form.salaryMax}
              onChange={handleChange}
              error={errors['salaryRange.max']}
            />
            <div className="space-y-1.5">
              <label htmlFor="status" className="block text-sm font-medium text-text">
                Status
              </label>
              <select
                id="status"
                name="status"
                value={form.status}
                onChange={handleChange}
                className={SELECT_CLASS}
              >
                <option value="open">Open (published)</option>
                <option value="draft">Draft (hidden)</option>
                <option value="closed">Closed</option>
              </select>
            </div>
          </div>

          <SkillTagInput
            id="requiredSkills"
            label="Required skills"
            value={form.requiredSkills}
            onChange={(skills) => {
              setForm((prev) => ({ ...prev, requiredSkills: skills }));
              setErrors((prev) => ({ ...prev, requiredSkills: undefined }));
            }}
            helperText="Press Enter or comma to add. Used directly in the 50% required-skill overlap score."
            error={errors.requiredSkills}
          />

          <SkillTagInput
            id="niceToHaveSkills"
            label="Nice-to-have skills (optional)"
            value={form.niceToHaveSkills}
            onChange={(skills) =>
              setForm((prev) => ({ ...prev, niceToHaveSkills: skills }))
            }
            helperText="Shown for context only — excluded from the 50% required-skill overlap."
          />

          <div className="space-y-1.5">
            <label htmlFor="description" className="block text-sm font-medium text-text">
              Job description
            </label>
            <textarea
              id="description"
              name="description"
              rows={7}
              value={form.description}
              onChange={handleChange}
              placeholder="Describe the responsibilities, impact, and engineering environment..."
              className={`w-full rounded-xl border bg-white/5 px-3.5 py-2.5 text-sm leading-relaxed text-text placeholder:text-muted/80 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30 ${
                errors.description ? 'border-danger/70' : 'border-glass-border'
              }`}
              required
            />
            {errors.description && (
              <p className="text-xs text-red-300" role="alert">
                {errors.description}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-glass-border pt-4">
            <Link to="/recruiter/dashboard">
              <Button variant="ghost" type="button">
                Cancel
              </Button>
            </Link>
            <Button type="submit" isLoading={mutation.isPending}>
              {isEdit ? 'Save changes' : 'Publish job'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
