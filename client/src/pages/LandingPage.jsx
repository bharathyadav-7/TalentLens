import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { Badge, Button, Card, ScoreRing } from '../components/ui';
import { useAuth } from '../context/AuthContext';

const PREVIEW_COMPONENTS = [
  { label: 'Required-skill overlap', weight: '50%', score: 80, barClass: 'bg-primary' },
  { label: 'Embedding cosine similarity', weight: '35%', score: 86, barClass: 'bg-accent' },
  { label: 'Experience fit', weight: '15%', score: 100, barClass: 'bg-secondary' },
];

const STEPS = [
  {
    step: '01',
    title: 'Upload & Review',
    description:
      'Candidates upload a PDF or DOCX (max 5 MB). We extract text in memory, never store the raw file, and let candidates edit their structured profile.',
    tone: 'primary',
  },
  {
    step: '02',
    title: 'Explainable Scoring',
    description:
      'Every match combines 50% required-skill overlap (with alias normalisation like JS = JavaScript), 35% semantic similarity, and 15% experience fit.',
    tone: 'accent',
  },
  {
    step: '03',
    title: 'Human Decisions',
    description:
      'Scores assist recruiters and never auto-reject anyone. Move applicants through Applied, Shortlisted, Interview, and Offered or Rejected with full audit history.',
    tone: 'secondary',
  },
];

const FAIRNESS_POINTS = [
  {
    title: 'Bias-free embedding inputs',
    body: 'Vectors are built strictly from skills, experience descriptions, and projects — never name, gender, age, photo, address, or college name.',
  },
  {
    title: 'Snapshot + Re-score control',
    body: 'Scores are captured on apply with a timestamp. Recruiters can explicitly trigger a Re-score when profiles or jobs change.',
  },
  {
    title: 'Private by default',
    body: 'Extracted resume text stays visible only to the candidate. Deleting an account hard-deletes profile, embeddings, applications, and history.',
  },
  {
    title: 'Single weights config',
    body: 'Matching weights live in one internal config file and are returned with every breakdown so there is zero drift or hidden tuning.',
  },
];

export function LandingPage() {
  const { user } = useAuth();
  const dashboardPath =
    user?.role === 'recruiter' ? '/recruiter/dashboard' : '/candidate/dashboard';

  return (
    <div className="space-y-20 py-4 sm:py-10">
      {/* Hero */}
      <section className="grid items-center gap-10 lg:grid-cols-12">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="space-y-6 lg:col-span-7"
        >
          <Badge tone="accent" dot>
            Transparent AI Recruitment — No Black Box
          </Badge>

          <h1 className="text-4xl font-bold leading-[1.1] tracking-tight text-text sm:text-5xl lg:text-[54px]">
            Hiring scores you can{' '}
            <span className="bg-gradient-to-r from-primary via-secondary to-accent bg-clip-text text-transparent">
              actually explain
            </span>
          </h1>

          <p className="max-w-xl text-base leading-relaxed text-muted sm:text-lg">
            TalentLens turns every candidate–job match into a clear breakdown of
            matched skills, missing skills, semantic alignment, and experience
            fit — keeping humans firmly in control of every hiring decision.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link to={user ? dashboardPath : '/register'}>
              <Button size="lg">
                {user ? 'Open dashboard' : 'Create free account'}
              </Button>
            </Link>
            {!user && (
              <Link to="/login">
                <Button variant="secondary" size="lg">
                  Sign in
                </Button>
              </Link>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-muted">
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden="true" />
              No auto-rejection
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
              No raw resume files stored
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
              Personal data excluded from scoring
            </span>
          </div>
        </motion.div>

        {/* Live Match Breakdown Preview Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="lg:col-span-5"
        >
          <Card className="space-y-5 border-glass-border-strong">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-muted">
                  Sample Match Breakdown
                </p>
                <h2 className="mt-1 text-lg font-semibold text-text">
                  Full-Stack Engineer
                </h2>
              </div>
              <ScoreRing score={85.1} size="md" label="Match" />
            </div>

            <div className="space-y-3.5">
              {PREVIEW_COMPONENTS.map((item) => (
                <div key={item.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-text">
                      {item.label}{' '}
                      <span className="text-muted">({item.weight})</span>
                    </span>
                    <span className="font-semibold tabular-nums text-text">
                      {item.score}%
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-white/10">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${item.score}%` }}
                      transition={{ duration: 0.65, delay: 0.15 }}
                      className={`h-full rounded-full ${item.barClass}`}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-2.5 border-t border-glass-border pt-4">
              <div className="flex flex-wrap gap-1.5">
                {['JavaScript', 'React', 'Node.js', 'MongoDB'].map((skill) => (
                  <Badge key={skill} tone="success" size="sm">
                    {skill}
                  </Badge>
                ))}
                <Badge tone="warning" size="sm">
                  Missing: Docker
                </Badge>
              </div>
              <p className="text-[11px] leading-relaxed text-muted">
                Computed from skills, experience descriptions, and projects
                only. Name, contact details, and college name are excluded.
              </p>
            </div>
          </Card>
        </motion.div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="scroll-mt-24 space-y-8">
        <div className="max-w-2xl space-y-2">
          <Badge tone="primary">How it works</Badge>
          <h2 className="text-2xl font-bold tracking-tight text-text sm:text-3xl">
            Three transparent steps from resume to review
          </h2>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {STEPS.map((item) => (
            <Card key={item.step} variant="interactive" className="space-y-3">
              <Badge tone={item.tone} size="sm">
                Step {item.step}
              </Badge>
              <h3 className="text-lg font-semibold text-text">{item.title}</h3>
              <p className="text-sm leading-relaxed text-muted">
                {item.description}
              </p>
            </Card>
          ))}
        </div>
      </section>

      {/* Fairness & Privacy */}
      <section id="fairness" className="scroll-mt-24 space-y-8">
        <div className="max-w-2xl space-y-2">
          <Badge tone="success">Fairness & Privacy</Badge>
          <h2 className="text-2xl font-bold tracking-tight text-text sm:text-3xl">
            Engineered to be audited, not blindly trusted
          </h2>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          {FAIRNESS_POINTS.map((point) => (
            <Card key={point.title} variant="subtle" className="space-y-2">
              <h3 className="text-base font-semibold text-text">
                {point.title}
              </h3>
              <p className="text-sm leading-relaxed text-muted">{point.body}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* Dual Role Showcase */}
      <section id="roles" className="scroll-mt-24 grid gap-6 md:grid-cols-2">
        <Card className="flex flex-col justify-between gap-6 border-accent/25">
          <div className="space-y-3">
            <Badge tone="accent">For Candidates</Badge>
            <h2 className="text-2xl font-bold text-text">
              Know exactly where you stand
            </h2>
            <ul className="space-y-2 text-sm text-muted">
              <li>• Upload PDF/DOCX resumes and edit parsed skills & projects</li>
              <li>• See your match score, reasons, and missing skills before applying</li>
              <li>• Track live application stages from Applied to Offered</li>
              <li>• Hard-delete your account, profile, embeddings, and applications anytime</li>
            </ul>
          </div>
          <div>
            <Link to="/register">
              <Button variant="accent">Join as Candidate</Button>
            </Link>
          </div>
        </Card>

        <Card className="flex flex-col justify-between gap-6 border-secondary/25">
          <div className="space-y-3">
            <Badge tone="secondary">For Recruiters</Badge>
            <h2 className="text-2xl font-bold text-text">
              Shortlist faster with full context
            </h2>
            <ul className="space-y-2 text-sm text-muted">
              <li>• Post and manage open roles with canonical required skills</li>
              <li>• Rank applicants by transparent score in Table or Kanban views</li>
              <li>• Re-score on demand with saved timestamps and full status history</li>
              <li>• Track pipeline funnel, average match scores, and skill gaps</li>
            </ul>
          </div>
          <div>
            <Link to="/register">
              <Button variant="primary">Join as Recruiter</Button>
            </Link>
          </div>
        </Card>
      </section>

      {/* Footer */}
      <footer className="border-t border-glass-border pt-6 text-center text-xs text-muted sm:flex sm:items-center sm:justify-between sm:text-left">
        <p>TalentLens — Transparent AI Recruitment Platform</p>
        <p className="mt-2 sm:mt-0">
          Scoring formula: 50% Skill Overlap · 35% Semantic Similarity · 15% Experience Fit
        </p>
      </footer>
    </div>
  );
}
