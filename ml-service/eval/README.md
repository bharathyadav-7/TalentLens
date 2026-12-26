# Offline Ranking Evaluation (Phase 7)

This folder contains the evaluation harness for comparing:
- **`keyword_only`** — 100% normalized required-skill overlap (`JS = JavaScript`, etc.)
- **`embedding_only`** — 100% cosine similarity using `BAAI/bge-small-en-v1.5` (strictly bias-free fields)
- **`combined`** — the exact production formula from `app/matching_config.json` (`50% skill overlap + 35% semantic similarity + 15% experience fit`)

No labels or results are fabricated or pre-populated. `eval_template.csv` intentionally contains **headers only**.

## 1. Create Your Hand-Labeled Dataset

Copy the empty template to a new file (keep your real labels local if they contain real resumes):

```powershell
Copy-Item eval\eval_template.csv eval\my_labels.csv
```

Fill in one row per **(job, candidate)** pair. Aim for **at least 5 candidates per job** so `Precision@5` and `NDCG@5` are meaningful.

### Column Guide

| Column | Required | Format |
| :--- | :--- | :--- |
| `job_id` | Yes | Unique ID for the job (e.g. `job-1`) |
| `job_title` | Yes | Role title |
| `job_description` | Yes | Job description text |
| `job_required_skills` | Yes | Semicolon- or comma-separated (e.g. `react;node.js;mongodb`) |
| `job_min_years` | Optional (defaults `0`) | Numeric minimum years |
| `candidate_id` | Yes | Anonymous ID (do **not** use names, college, gender, etc.) |
| `candidate_skills` | Yes | Semicolon- or comma-separated (aliases like `JS` are normalized) |
| `candidate_years` | Optional (defaults `0`) | Numeric years of experience |
| `candidate_experience_descriptions` | Optional | Multiple entries separated by `\|\|` |
| `candidate_projects` | Optional | Multiple entries separated by `\|\|`. Plain text or `Title :: Description :: tech1;tech2` |
| `relevance` | Yes | **Your hand-assigned label.** Blank cells cause an explicit error. |

### Recommended Labeling Scale
- **Binary:** `0` = Not relevant, `1` = Relevant (use `--relevant-threshold 1`)
- **Graded (best for NDCG@5):**
  - `0` = Not a fit
  - `1` = Weak / partial fit
  - `2` = Good fit (worth interviewing)
  - `3` = Strong fit
  *(Pass `--relevant-threshold 2` for Precision@5 when using the 0–3 scale.)*

## 2. Run the Evaluation

From `ml-service/`:

```powershell
# Binary labels (0 / 1)
.\.venv\Scripts\python.exe -m eval.evaluate --csv eval/my_labels.csv --k 5 --relevant-threshold 1

# Graded labels (0 / 1 / 2 / 3) + save per-job JSON breakdown
.\.venv\Scripts\python.exe -m eval.evaluate --csv eval/my_labels.csv --k 5 --relevant-threshold 2 --output-json eval/report.json
```

*(The first run downloads `BAAI/bge-small-en-v1.5` once if not already cached.)*

## 3. Metrics Explained (for Interviews)

- **Precision@5:** Out of the top 5 candidates returned by the scorer, how many met your relevance threshold? Divided by `5`.
- **NDCG@5 (Normalized Discounted Cumulative Gain):** Rewards placing stronger matches **higher** in the top 5:
  - $\text{DCG}@5 = \sum_{i=1}^{5} \frac{2^{\text{rel}_i} - 1}{\log_2(i + 1)}$
  - $\text{NDCG}@5 = \frac{\text{DCG}@5}{\text{IDCG}@5}$ where $\text{IDCG}@5$ is the DCG of your ideal human-sorted order (`0.0` worst, `1.0` perfect).
