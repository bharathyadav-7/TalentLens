import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { jobsApi } from '../api/jobs.api';
import { JobCard } from '../components/jobs/JobCard';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Pagination,
  Skeleton,
} from '../components/ui';

const SELECT_CLASS =
  'w-full rounded-xl border border-glass-border bg-bg-elevated px-3 py-2.5 text-sm text-text transition-colors duration-subtle focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30';

export function JobListPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [searchInput, setSearchInput] = useState(searchParams.get('q') || '');
  const [skillInput, setSkillInput] = useState(searchParams.get('skill') || '');

  const q = searchParams.get('q') || '';
  const workMode = searchParams.get('workMode') || '';
  const employmentType = searchParams.get('employmentType') || '';
  const skill = searchParams.get('skill') || '';
  const maxExp = searchParams.get('maxExp') || '';
  const sort = searchParams.get('sort') || 'newest';
  const page = Number(searchParams.get('page') || 1);

  const updateParams = (updates, resetPage = true) => {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(updates)) {
      if (value === '' || value === undefined || value === null) {
        next.delete(key);
      } else {
        next.set(key, String(value));
      }
    }
    if (resetPage) next.delete('page');
    setSearchParams(next, { replace: true });
  };

  // Debounce search and skill inputs for smooth querying
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput !== q || skillInput !== skill) {
        updateParams({ q: searchInput.trim(), skill: skillInput.trim() });
      }
    }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput, skillInput]);

  const queryParams = { q, workMode, employmentType, skill, maxExp, sort, page, limit: 9 };

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['jobs', queryParams],
    queryFn: () => jobsApi.list(queryParams),
    placeholderData: (prev) => prev,
  });

  const hasActiveFilters = Boolean(q || workMode || employmentType || skill || maxExp || sort !== 'newest');

  const resetFilters = () => {
    setSearchInput('');
    setSkillInput('');
    setSearchParams({}, { replace: true });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-text">Browse Open Jobs</h1>
          <p className="mt-1 text-sm text-muted">
            Search and filter open opportunities by role, mode, skill, and experience.
          </p>
        </div>
        {data?.pagination && (
          <p className="text-sm text-muted">
            <span className="font-semibold text-text">{data.pagination.total}</span>{' '}
            open {data.pagination.total === 1 ? 'role' : 'roles'}
            {isFetching && !isLoading ? ' · updating...' : ''}
          </p>
        )}
      </div>

      {/* Search & Filters */}
      <Card variant="subtle" className="space-y-4">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="md:col-span-5">
            <label htmlFor="job-search" className="sr-only">
              Search jobs
            </label>
            <input
              id="job-search"
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search title, company, location, or description..."
              className="w-full rounded-xl border border-glass-border bg-white/5 px-3.5 py-2.5 text-sm text-text placeholder:text-muted/80 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30"
            />
          </div>

          <div className="md:col-span-3">
            <label htmlFor="skill-filter" className="sr-only">
              Filter by skill
            </label>
            <input
              id="skill-filter"
              type="text"
              value={skillInput}
              onChange={(e) => setSkillInput(e.target.value)}
              placeholder="Skill (e.g. react, python)"
              className="w-full rounded-xl border border-glass-border bg-white/5 px-3.5 py-2.5 text-sm text-text placeholder:text-muted/80 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30"
            />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="work-mode" className="sr-only">
              Work mode
            </label>
            <select
              id="work-mode"
              value={workMode}
              onChange={(e) => updateParams({ workMode: e.target.value })}
              className={SELECT_CLASS}
            >
              <option value="">All modes</option>
              <option value="remote">Remote</option>
              <option value="hybrid">Hybrid</option>
              <option value="onsite">On-site</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="employment-type" className="sr-only">
              Employment type
            </label>
            <select
              id="employment-type"
              value={employmentType}
              onChange={(e) => updateParams({ employmentType: e.target.value })}
              className={SELECT_CLASS}
            >
              <option value="">All types</option>
              <option value="full-time">Full-time</option>
              <option value="internship">Internship</option>
              <option value="part-time">Part-time</option>
              <option value="contract">Contract</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label htmlFor="max-exp" className="text-xs text-muted">
                Max required exp:
              </label>
              <select
                id="max-exp"
                value={maxExp}
                onChange={(e) => updateParams({ maxExp: e.target.value })}
                className="rounded-lg border border-glass-border bg-bg-elevated px-2.5 py-1.5 text-xs text-text focus:border-accent focus:outline-none"
              >
                <option value="">Any</option>
                <option value="0">Fresher (0 yrs)</option>
                <option value="1">≤ 1 yr</option>
                <option value="2">≤ 2 yrs</option>
                <option value="3">≤ 3 yrs</option>
                <option value="5">≤ 5 yrs</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="sort-order" className="text-xs text-muted">
                Sort:
              </label>
              <select
                id="sort-order"
                value={sort}
                onChange={(e) => updateParams({ sort: e.target.value })}
                className="rounded-lg border border-glass-border bg-bg-elevated px-2.5 py-1.5 text-xs text-text focus:border-accent focus:outline-none"
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="exp_asc">Lowest experience</option>
                <option value="exp_desc">Highest experience</option>
              </select>
            </div>
          </div>

          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={resetFilters}>
              Reset filters
            </Button>
          )}
        </div>
      </Card>

      {/* Results */}
      {isLoading ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <Skeleton key={idx} variant="card" className="h-52" />
          ))}
        </div>
      ) : isError ? (
        <ErrorState message={error?.message} onRetry={refetch} />
      ) : data?.items?.length === 0 ? (
        <EmptyState
          title="No matching jobs found"
          description={
            hasActiveFilters
              ? 'Try clearing a filter or broadening your search query.'
              : 'No open jobs have been posted yet. Check back soon!'
          }
          actionLabel={hasActiveFilters ? 'Clear filters' : undefined}
          onAction={hasActiveFilters ? resetFilters : undefined}
        />
      ) : (
        <>
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {data.items.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </div>
          <Pagination
            pagination={data.pagination}
            onPageChange={(nextPage) => {
              updateParams({ page: nextPage }, false);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        </>
      )}
    </div>
  );
}
