\set ON_ERROR_STOP on
-- Run psql from the project root. Rebuild only these two project tables.
BEGIN;
CREATE SCHEMA IF NOT EXISTS job_intelligence;
SET LOCAL search_path TO job_intelligence;
CREATE TABLE IF NOT EXISTS jobs (
    company text, education text, experience text, industry text, job_description text,
    job_id text, job_location text, job_title text, salary text, post_date date,
    job_category text, unique_id text PRIMARY KEY, min_years integer, max_years integer,
    salary_min_inr bigint, salary_max_inr bigint, salary_mid_inr numeric,
    title_key text, role_family text, primary_location text,
    CHECK (min_years >= 0 AND max_years >= min_years),
    CHECK (salary_min_inr > 0 AND salary_max_inr >= salary_min_inr)
);
CREATE TABLE IF NOT EXISTS job_skills (
    unique_id text REFERENCES jobs, skill text, PRIMARY KEY (unique_id, skill)
);
CREATE TEMP TABLE incoming (LIKE jobs, extracted_skills text) ON COMMIT DROP;
\copy incoming FROM 'data/processed/cleaned_jobs.csv' WITH (FORMAT csv, HEADER true, ENCODING 'UTF8')
TRUNCATE job_skills, jobs;
INSERT INTO jobs SELECT company, education, experience, industry, job_description, job_id,
    job_location, job_title, salary, post_date, job_category, unique_id, min_years, max_years,
    salary_min_inr, salary_max_inr, salary_mid_inr, title_key, role_family, primary_location
FROM incoming;
INSERT INTO job_skills
SELECT unique_id, skill FROM incoming
CROSS JOIN LATERAL unnest(string_to_array(extracted_skills, '|')) AS s(skill)
WHERE skill <> '';
COMMIT;

