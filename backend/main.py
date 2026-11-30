"""Local read-only analytics API. Run from the repository root with uvicorn."""
from collections import Counter
from functools import lru_cache
from io import BytesIO
import os
from pathlib import Path

import numpy as np
import pandas as pd
from fastapi import FastAPI, File, Form, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse
from fastapi.staticfiles import StaticFiles
from pypdf import PdfReader
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from .skills import TARGETS, candidate_skills

ROOT = Path(__file__).resolve().parents[1]
RUNTIME_COLUMNS = ["unique_id", "company", "industry", "job_title", "title_key",
                   "role_family", "primary_location", "min_years", "max_years",
                   "post_date", "salary_mid_inr", "extracted_skills"]
app = FastAPI(title="CareerLens", description="AI-Powered Job Market & Skill Gap Analytics. See beyond the job market.", version="1.0")

origins = [value.strip().rstrip("/") for value in os.getenv("CORS_ALLOWED_ORIGINS", "").split(",") if value.strip()]
if any("*" in origin for origin in origins):
    raise ValueError("CORS_ALLOWED_ORIGINS requires explicit frontend origins.")
if origins:
    app.add_middleware(
        CORSMiddleware, allow_origins=origins, allow_methods=["GET", "POST"],
        allow_headers=["Content-Type"], allow_credentials=False,
    )

@lru_cache(maxsize=1)
def dataset():
    path = ROOT / "data/processed/cleaned_jobs.csv"
    if not path.exists():
        path = ROOT / "data/processed/dashboard_jobs.csv.gz"
    if not path.is_file():
        raise HTTPException(503, "Missing dashboard dataset. Restore the runtime snapshot or run notebook 02.")
    return pd.read_csv(path, usecols=RUNTIME_COLUMNS).assign(
            extracted_skills=lambda d: d.extracted_skills.fillna(""))

def subset(role, location=""):
    d = dataset()
    if role:
        d = d[d.role_family.eq(role)]
    if location:
        d = d[d.primary_location.eq(location)]
    return d

def counts(series, limit=10):
    return {str(k): int(v) for k, v in series.value_counts().head(limit).items()}

def demand(d):
    return Counter(s for row in d.extracted_skills for s in row.split("|") if s)

@app.get("/api/stats")
def stats(role: str = "", location: str = ""):
    d = subset(role, location)
    dates = d.post_date.dropna()
    return dict(total=len(d), companies=int(d.loc[d.company.ne("Unknown"),"company"].nunique()),
                freshers=int(d.min_years.eq(0).sum()), known_experience=int(d.min_years.count()),
                skill_count=len(demand(d)), salary_count=int(d.salary_mid_inr.count()),
                first=dates.min() if len(dates) else None, last=dates.max() if len(dates) else None,
                roles=list(TARGETS)+["Other"], locations=sorted(dataset().primary_location.dropna().unique()))

@app.get("/api/market")
def market(role: str = "", location: str = ""):
    d = subset(role, location)
    dates = pd.to_datetime(d.post_date.dropna())
    months = dates.dt.to_period("M").value_counts()
    if len(months):
        months = months.reindex(pd.period_range(months.index.min(), months.index.max(), freq="M"), fill_value=0)
    return dict(titles=counts(d.title_key), companies=counts(d.company[d.company.ne("Unknown")]),
                industries=counts(d.industry[d.industry.ne("Unknown")]), locations=counts(d.primary_location),
                months={str(k):int(v) for k,v in months.items()})

@app.get("/api/skills")
def skills(role: str = "", location: str = ""):
    d = subset(role, location)
    return dict(demand=dict(demand(d).most_common()), covered=int(d.extracted_skills.ne("").sum()), total=len(d))

@app.get("/api/salary")
def salary(role: str = "", location: str = ""):
    d = subset(role, location)
    paid = d.dropna(subset=["salary_mid_inr"]).copy()
    mid = paid.salary_mid_inr / 100000
    bands = pd.cut(mid, [0,2,5,10,20,np.inf], labels=["Up to 2","2–5","5–10","10–20","Over 20"])
    experience = pd.cut(paid.min_years, [-np.inf,0,2,5,np.inf], labels=["0","1–2","3–5","6+"])
    def grouped(keys):
        return {str(k):dict(median=round(float(v.median()),2),n=len(v)) for k,v in mid.groupby(keys,observed=True)}
    return dict(total=len(d), comparable=len(mid), median=round(float(mid.median()),2) if len(mid) else None,
                distribution={str(k):int(v) for k,v in bands.value_counts(sort=False).items()},
                roles=grouped(paid.role_family), experience=grouped(experience))

DISPLAY = ["unique_id","job_title","company","primary_location","min_years","max_years","extracted_skills","salary_mid_inr","post_date"]

def records(d):
    return d[DISPLAY].astype(object).where(d[DISPLAY].notna(), None).to_dict("records")

@app.get("/api/jobs")
def jobs(q: str = "", role: str = "", location: str = "", fresher: bool = False,
         offset: int = Query(0, ge=0), limit: int = Query(20, ge=1, le=100)):
    d = subset(role, location)
    if fresher:
        d = d[d.min_years.eq(0)]
    if q.strip():
        mask = d[["job_title","company","extracted_skills"]].apply(
            lambda col: col.str.contains(q.strip(), case=False, regex=False, na=False)).any(axis=1)
        d = d[mask]
    return dict(total=len(d), items=records(d.iloc[offset:offset+limit]))

def matching(role, candidate):
    if role not in TARGETS:
        raise HTTPException(422, "Select a supported placement track.")
    d = subset(role)
    frequencies = demand(d)
    profile = [s for s,_ in sorted(frequencies.items(), key=lambda item: (-item[1],item[0]))[:10]]
    existing = [s for s in profile if s in candidate]
    missing = [s for s in profile if s not in candidate]
    docs = d[d.extracted_skills.ne("")]
    recommendations = []
    if len(docs) and candidate:
        vectorizer = TfidfVectorizer(tokenizer=lambda x: x.split("|"), token_pattern=None, lowercase=False)
        matrix = vectorizer.fit_transform(docs.extracted_skills)
        score = cosine_similarity(vectorizer.transform(["|".join(candidate)]), matrix)[0]
        for i in np.argsort(-score, kind="stable")[:5]:
            if score[i] <= 0:
                break
            row = docs.iloc[i]
            recommendations.append(dict(title=row.job_title, company=row.company, location=row.primary_location,
                similarity=round(float(score[i]),3), shared=sorted(set(row.extracted_skills.split("|")) & set(candidate))))
    return dict(recognized=candidate, existing=existing, missing=missing, target_size=len(profile),
                match=round(100*len(existing)/len(profile),1) if profile else None, cohort=len(d),
                learning=[dict(skill=s, postings=frequencies[s]) for s in missing], recommendations=recommendations)

@app.post("/api/skill-gap")
def skill_gap(role: str = Form(...), skills: str = Form(""), resume: UploadFile | None = File(None)):
    text = skills
    if resume and resume.filename:
        content = resume.file.read(5_000_001)
        if len(content)>5_000_000:
            raise HTTPException(413, "Choose a PDF smaller than 5 MB.")
        try:
            reader = PdfReader(BytesIO(content))
            extracted = "\n".join(page.extract_text() or "" for page in reader.pages)
        except Exception as error:
            raise HTTPException(422, "Choose a readable, unlocked PDF.") from error
        if not extracted.strip():
            raise HTTPException(422, "No selectable text was found. Enter skills manually.")
        text += "\n" + extracted
    if not text.strip():
        raise HTTPException(422, "Enter skills or attach a text-based PDF.")
    return matching(role, candidate_skills(text))

@app.get("/api/recommendations")
def recommendations(role: str, skills: str):
    return matching(role, candidate_skills(skills))["recommendations"]

dist = ROOT / "frontend/dist"
frontend_url = os.getenv("FRONTEND_URL", "").strip().rstrip("/")
if frontend_url:
    @app.get("/", include_in_schema=False)
    def dashboard():
        return RedirectResponse(frontend_url + "/", status_code=307)
elif dist.is_dir():
    app.mount("/", StaticFiles(directory=dist, html=True), name="dashboard")

