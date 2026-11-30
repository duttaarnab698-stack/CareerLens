# CareerLens — AI-Powered Job Market & Skill Gap Analyzer

*See beyond the job market.*

**[Open the Live Demo](https://careerlens-fawn.vercel.app/)** · [![Vercel frontend and Render API](https://img.shields.io/badge/Deployment-Vercel%20%2B%20Render-43536B)](https://careerlens-fawn.vercel.app/)

The demo explores **historical Naukri advertisements from 2015–2017**, adapted from PromptCloud under CC BY-NC-SA 4.0. Render’s free service sleeps after 15 minutes without inbound traffic. Allow about a minute for the first visit to wake it. You can preview the dashboard screenshots below while it starts. [Dataset attribution](data/processed/DATA-LICENSE.md) · [Render free-tier details](https://render.com/docs/free#spinning-down-on-idle)

CareerLens uses **Python, Pandas and PostgreSQL** to study 22,000 historical Naukri job advertisements. It explores what employers advertised, which skills appeared together within a role, and where the evidence is strong enough to compare pay. An interactive dashboard and a lightweight skill matcher let readers explore the same records.

**Start with the analysis.** The executed notebook pairs charts with business interpretations. The SQL script answers five questions independently from the cleaned data. [Exploratory analysis](notebooks/03_exploratory_data_analysis.ipynb) · [SQL queries](sql/02_analysis.sql) · [Dashboard screenshots](#dashboard-screenshots)

## Problem and objectives

An applicant comparing Data Analyst and Business Analyst roles might begin by counting keywords or averaging salaries. In this dataset, the source skills field mostly contains occupational categories, most advertisements lack comparable annual pay bands, and a single job ID can occur across different postings. Each issue changes what those calculations mean.

The project has three objectives:

- Establish one record per retained advertisement and document the denominator behind each metric.
- Compare hiring activity, experience requirements, compensation coverage and skill mentions across roles, industries and locations.
- Translate observed skill demand into an explainable comparison between a candidate’s stated skills and a historical role profile.

## Key business insights

| Historical placement track | Title-matched postings | Explicitly accept zero years | Comparable annual pay bands | Most mentioned skill |
| --- | ---: | ---: | ---: | --- |
| Data Analyst | 30 | 2 | 9 | SQL · 16 postings |
| Business Analyst | 140 | 5 | 24 | Business analysis · 45 postings |
| AI/ML | 69 | 0 | 9 | Machine learning · 42 postings |

- **SQL connects the analyst tracks.** SQL appeared in 16 of 30 Data Analyst postings, followed by Excel in 14. In the Business Analyst cohort, SQL and project management tied at 30 mentions each. This gives candidates evidence for pairing SQL with different skills depending on their target role.
- **Industry and geography shape the sample.** IT software and services accounted for 9,215 of 21,999 postings (41.9%). Bengaluru was the first-listed location in 7,983 (36.3%). Sample-wide rankings therefore give considerable weight to software employers and this location.
- **Entry-level eligibility is measurable for most records.** Of 21,883 postings with interpretable experience ranges, 2,603 accepted zero years (11.9%). This measures eligibility to apply. Hiring outcomes are unavailable.
- **Salary comparisons depend on who disclosed pay.** Only 4,622 postings (21.0%) had comparable annual bands. Their median advertised midpoint was **₹3.75 lakh per year**. The Data Analyst and AI/ML medians each rely on just nine bands.

## Dataset and preprocessing

The raw CSV contains **22,000 rows and 14 columns**. Dated advertisements span **24 January 2015 through 11 January 2017**. The raw and processed CSVs are kept locally. [PromptCloud’s Jobs on Naukri.com dataset](https://www.kaggle.com/datasets/PromptCloudHQ/jobs-on-naukricom/data)

| Cleaning decision | Result and analytical use |
| --- | --- |
| Validate record identity | Compare retained business fields, including salary, before deduplication. One identical-content pair was collapsed, leaving **21,999** postings. The unique record identifier supports joins. |
| Normalize text and geography | Decode HTML entities, remove markup, standardize whitespace and normalize common city aliases. Count one first-listed location per posting while retaining the full cleaned location. |
| Standardize experience and dates | Extract ordered minimum and maximum years. Separate zero minimum experience from missing requirements. The 23 postings without a date remain available for analyses other than time trends. |
| Extract comparable salary ranges | Parse positive, ordered annual P.A. bands in INR and compute the midpoint. Preserve the source text. Undisclosed pay, ambiguous formats and monthly pay scales retain missing annual values. |
| Separate categories from skills | Preserve the source category as `job_category`. Scan description text with a boundary-aware skill dictionary and count each skill once per posting. **10,114 postings (46.0%)** contained at least one recognized term. |

The inspection notebook profiles missing values and identifiers. The cleaning notebook validates the derived ranges and exports `data/processed/cleaned_jobs.csv`. [Data inspection](notebooks/01_data_inspection.ipynb) · [Cleaning and validation](notebooks/02_data_cleaning.ipynb)

## Exploratory data analysis

The EDA notebook uses **Pandas and NumPy** to group postings, form experience bands, calculate medians and compare role cohorts. **Matplotlib and Seaborn** visualize titles, employers, industries, locations, skills, experience, salary and monthly posting activity. Each major analysis includes an interpretation.

For example, March 2016 contributed **3,693 postings**. The monthly series also has collection gaps, so the peak supports a conclusion about the composition of the archive. Inferring seasonal hiring demand would require more consistent coverage. [Executed notebook with figures and outputs](notebooks/03_exploratory_data_analysis.ipynb)

## SQL analytics

PostgreSQL stores two tables in the `job_intelligence` schema. `jobs` has one row per posting. `job_skills` has **24,105 distinct posting–skill pairs** and a composite primary key. This distinction matters when joining tables: counting joined rows measures skill mentions and can count one advertisement several times.

| Business question | SQL technique |
| --- | --- |
| Which employers advertised most frequently? | Grouped counts and ordering |
| Which locations had the most postings accepting freshers? | Conditional aggregation with `CASE WHEN` |
| Which skills ranked highest within each placement track? | Join, CTEs and `DENSE_RANK()` with ties |
| Which cohorts exceeded the overall median advertised midpoint? | `percentile_cont`, grouped medians and a scalar subquery |
| How concentrated were dated postings by month? | Monthly grouping and a windowed sum |

[Schema and transactional CSV loader](sql/01_load.sql) · [Executable analytical queries](sql/02_analysis.sql)

## Skill gap methodology

1. **Identify the cohort.** Title patterns assign postings to Data Analyst, Business Analyst, AI/ML or Other. The matcher supports the three named placement tracks.
2. **Extract candidate skills.** Manual input and optional selectable-text PDF résumés use the project’s shared skill vocabulary. Aliases such as PostgreSQL and MySQL map to SQL.
3. **Calculate coverage.** Rank role skills by the number of postings mentioning them, breaking ties alphabetically. Coverage is the number of matched skills divided by the number in the role’s top-ten profile. For the Data Analyst cohort, entering **SQL, Excel and Python** matches three of ten skills, yielding **30%**. Missing profile skills are prioritized by posting frequency.
4. **Recommend individual postings.** Scikit-learn computes TF-IDF vectors from canonical skill lists within the track. Cosine similarity ranks up to five postings with positive overlap. Each result shows the shared skills so the ranking can be inspected.

Coverage describes overlap with a role profile. Similarity describes overlap with one advertisement. Neither score measures proficiency or predicts a job offer. [Skill vocabulary](backend/skills.py) · [Matching implementation](backend/main.py)

## Key features and technology stack

| Area | Implementation |
| --- | --- |
| Data analysis and business analytics | Python, Pandas, NumPy and Jupyter for reproducible cleaning, cohort analysis, KPI definitions and interpretation |
| SQL analytics | PostgreSQL for relational modeling, aggregation and window functions |
| Data visualization | Matplotlib and Seaborn for notebook figures, Plotly for interactive charts |
| Lightweight NLP and ML | Dictionary-based text extraction, pypdf, scikit-learn TF-IDF and cosine similarity |
| Local dashboard | FastAPI serves the cleaned data to React, JavaScript and CSS. Overview, Job Market, Skill Demand and Salary Analysis support role and location filters. Job Explorer adds search and fresher eligibility. Skill Gap Analyzer accepts skills or a résumé. |

## Dashboard screenshots

**Market overview** shows historical posting activity, geographic concentration and experience requirements.

![CareerLens overview with posting counts, a monthly trend and insights for the historical archive](docs/screenshots/overview.png)

<details>
<summary>View salary analysis for Data Analyst postings</summary>

Only nine of the 30 historical Data Analyst postings disclosed comparable annual bands. Their median advertised midpoint was ₹6.5 lakh.

![CareerLens salary dashboard filtered to Data Analyst, showing pay-band coverage, the distribution of midpoints and experience-level comparisons](docs/screenshots/salary-analysis.png)

</details>

<details>
<summary>View the Skill Gap Analyzer</summary>

![CareerLens skill coverage for a Data Analyst profile, with matched skills, learning priorities and historical posting recommendations](docs/screenshots/skill-gap.png)

</details>

## Project structure

```text
backend/                    FastAPI endpoints and shared skill vocabulary
data/raw/                   Original Naukri CSV (local)
data/processed/             Generated cleaned_jobs.csv (local)
data/external/              Reserved for external data
notebooks/
  01_data_inspection.ipynb
  02_data_cleaning.ipynb
  03_exploratory_data_analysis.ipynb
sql/
  01_load.sql
  02_analysis.sql
frontend/                   React dashboard, Plotly charts and Vite configuration
docs/screenshots/           Dashboard images
models/                     Reserved directory; matching runs in memory
requirements.txt            Python dependencies
.gitignore                  Local data, environments, secrets, caches and uploads
```

## Installation and execution

Run the following PowerShell commands from the repository root. The project has been exercised with Python 3.14, Node.js 26 and PostgreSQL 18. The notebooks and dashboard run independently of the PostgreSQL service.

**1. Prepare the data and Python environment.** Download the dataset linked above and extract `naukri_com-job_sample.csv` into `data/raw/`. Create the directory if this is a fresh checkout.

```powershell
New-Item -ItemType Directory -Force data/raw
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m ipykernel install --sys-prefix --name careerlens --display-name "CareerLens"
```

**2. Execute the notebooks in order.** Cleaning writes the CSV consumed by EDA, SQL and the dashboard. The command also saves the executed notebook outputs.

```powershell
.\.venv\Scripts\python.exe -m nbconvert --to notebook --execute --inplace --ExecutePreprocessor.kernel_name=careerlens --ExecutePreprocessor.timeout=180 notebooks/01_data_inspection.ipynb notebooks/02_data_cleaning.ipynb notebooks/03_exploratory_data_analysis.ipynb
```

**3. Build and open the dashboard.** FastAPI serves the production build and the API from one local process. Restart it after regenerating the cleaned CSV.

```powershell
npm.cmd --prefix frontend ci
npm.cmd --prefix frontend run build
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

[Open CareerLens](http://127.0.0.1:8000) · [Browse API documentation](http://127.0.0.1:8000/docs)

For frontend development, keep FastAPI running and use a second terminal. Vite proxies API requests to port 8000. [Open the development dashboard](http://127.0.0.1:5173)

```powershell
npm.cmd --prefix frontend run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

**4. Run the PostgreSQL analysis.** Start a local PostgreSQL server and make its command-line tools available on PATH. Create the database once with a role that has permission to do so. Replace `postgres` below if you use another role. Run the loader from the repository root so the client can locate the CSV. Rerunning it refreshes the two project tables in a transaction.

```powershell
createdb -U postgres job_market
psql -U postgres -d job_market -f sql/01_load.sql
psql -U postgres -d job_market -f sql/02_analysis.sql
```

## Deploy the Vercel frontend and Render API

Both deployments use this repository and the `main` branch. The Vercel project is `careerlens` with the production origin `https://careerlens-fawn.vercel.app`. The API stays at `https://careerlens-xwdq.onrender.com`.

| Vercel setting | Value |
| --- | --- |
| Root Directory / framework | `frontend` / Vite |
| Install / build / output | `npm ci` / `npm run build` / `dist` |
| Node.js | 26.x |
| Production and Preview build variable | `VITE_API_BASE_URL=https://careerlens-xwdq.onrender.com` |

Vite embeds the public API origin at build time. Use the origin without `/api`. Redeploy the frontend after changing it. Hash links such as `/#jobs` and `/#gap` work on refresh without a rewrite.

On the **existing** Render service, set `CORS_ALLOWED_ORIGINS=https://careerlens-fawn.vercel.app`. For a specific preview or custom domain, append its exact HTTPS origin separated by a comma. Unlisted origins cannot read API responses from browser JavaScript. Keep the variable empty when only using same-origin access locally. [Frontend environment example](frontend/.env.example) · [Backend environment example](backend/.env.example)

**Local development.** Leave `VITE_API_BASE_URL` empty to use the existing Vite proxy. To exercise separate origins, create `frontend/.env.local` with `VITE_API_BASE_URL=http://127.0.0.1:8000`, set `$env:CORS_ALLOWED_ORIGINS='http://127.0.0.1:5173'` in the backend PowerShell terminal, and restart both processes. Open `http://127.0.0.1:5173`.

**Migration order.** Deploy CORS support first while Render still serves the dashboard. Verify all six Vercel routes, the salary filters, and a synthetic PDF match against the Render API. Only then apply the Python-only Render build and switch the public demo link. A manually configured Render service needs the same settings in its dashboard as the Blueprint.

### Backend-only Render settings

Render serves the seven `/api/` endpoints. Set `FRONTEND_URL=https://careerlens-fawn.vercel.app` to redirect visitors using the original Render homepage to Vercel. The six page links use hash routing, so refreshing a URL such as `/#jobs` requests the same HTML entry point. PostgreSQL is only used for the standalone SQL exercises.

Use the existing free Python web service on `main`, leave Root Directory empty and run the commands below from the repository root. [Render Blueprint](render.yaml)

**Build command**

```bash
python -m pip install -r requirements-web.txt && python -c "from backend.main import dataset; assert len(dataset()) > 0"
```

**Start command**

```bash
python -m uvicorn backend.main:app --host 0.0.0.0 --port "$PORT" --workers 1
```

| Setting | Value | Purpose |
| --- | --- | --- |
| `PYTHON_VERSION` | `3.12.3` | Python version used for the Linux production check |
| `FRONTEND_URL` | `https://careerlens-fawn.vercel.app` | Redirect the original public link |
| `CORS_ALLOWED_ORIGINS` | `https://careerlens-fawn.vercel.app` | Allow requests from the production frontend |
| `OPENBLAS_NUM_THREADS` | `1` | Limits numerical-library thread overhead |
| `PORT` | Supplied by Render | Uvicorn binds the assigned public service port |
| Health check path | `/api/stats` | Exercises the dataset as well as the application |

Render needs no database credentials or API keys for this configuration. One worker shares a single cached Pandas frame across requests. The web dependency file omits Jupyter and notebook plotting packages. [Render port binding](https://render.com/docs/web-services#port-binding) · [Python versions](https://render.com/docs/python-version) · [Node versions](https://render.com/docs/node-version)

**Data availability and license.** The full raw and cleaned CSVs are Git-ignored. The repository includes a compressed, 12-column runtime projection of all 21,999 cleaned postings. FastAPI uses the full cleaned CSV when available locally and otherwise reads the tracked snapshot. It loads the data on the server, outside the static asset directory. The public portfolio uses PromptCloud’s dataset under its noncommercial, attribution and share-alike terms. The adapted data carries the same license. [Data attribution and license](data/processed/DATA-LICENSE.md)

**Local production check.** On Ubuntu 24.04 (x86-64), the built service answered all seven API routes using only the compressed snapshot. One Uvicorn worker reached approximately 180 MiB peak resident memory during sequential requests, including skill matching. Concurrent requests and large PDF uploads can use additional memory. This measurement is from a local smoke test.

To refresh the snapshot after rerunning the cleaning notebook, run this from the repository root in the project Python environment, then include the resulting gzip file with the deployment:

```sh
python -c "import pandas as pd; from backend.main import ROOT, RUNTIME_COLUMNS; d = ROOT / 'data/processed'; pd.read_csv(d / 'cleaned_jobs.csv', usecols=RUNTIME_COLUMNS, dtype=str, keep_default_na=False)[RUNTIME_COLUMNS].to_csv(d / 'dashboard_jobs.csv.gz', index=False, lineterminator=chr(10), compression={'method':'gzip','mtime':0})"
```

To reproduce the demo, open the job explorer, select Data Analyst, and enable **Fresher eligible** to find the two qualifying postings. In the skill gap analyzer, a Data Analyst profile with SQL, Excel and Python covers three of the ten profile skills (30%). [Job Explorer](https://careerlens-fawn.vercel.app/#jobs) · [Skill Gap Analyzer](https://careerlens-fawn.vercel.app/#gap)

## Dataset limitations

- The archive describes **historical advertisements from 2015–2017**. Its coverage varies by month and employer. It cannot establish current vacancies, market share or actual hires.
- First-listed geography omits secondary locations, and employer spelling variants can split counts. Conservative title rules also miss related roles advertised under other names.
- A skill mention can be incidental, and the dictionary can miss synonyms. A blank extracted list means no tracked term was found. Image-only résumés require manual skill input.
- Salary figures summarize advertised band midpoints. Disclosure is selective, particularly in the small role-specific samples, and actual compensation is unavailable.

## Future improvements

- Manually label a sample of advertisements to measure skill-extraction precision and recall by role.
- Audit ambiguous titles and employer aliases, then quantify how corrections change cohort sizes and rankings.
- Compare salary disclosure rates across industries and experience bands to identify which groups are underrepresented in compensation summaries.
