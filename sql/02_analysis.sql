\set ON_ERROR_STOP on
SET search_path TO job_intelligence;

-- Which employers account for the most historical advertising?
SELECT company, COUNT(*) AS postings
FROM jobs WHERE company <> 'Unknown'
GROUP BY company ORDER BY postings DESC, company LIMIT 10;

-- Where do postings explicitly accept zero years of experience?
SELECT primary_location, COUNT(*) AS postings, COUNT(min_years) AS known_ranges,
       SUM(CASE WHEN min_years = 0 THEN 1 ELSE 0 END) AS fresher_eligible
FROM jobs GROUP BY primary_location ORDER BY fresher_eligible DESC, primary_location LIMIT 10;

-- Which skills lead within each placement track, including ties?
WITH demand AS (
    SELECT j.role_family, s.skill, COUNT(*) AS mentions
    FROM jobs j JOIN job_skills s ON s.unique_id = j.unique_id
    WHERE j.role_family <> 'Other' GROUP BY j.role_family, s.skill
), ranked AS (
    SELECT demand.*, DENSE_RANK() OVER (PARTITION BY role_family ORDER BY mentions DESC) AS position
    FROM demand
)
SELECT * FROM ranked WHERE position <= 3 ORDER BY role_family, position, skill;

-- Which role cohorts have higher comparable median pay than the sample median?
SELECT role_family, COUNT(*) AS total, COUNT(salary_mid_inr) AS comparable,
       percentile_cont(0.5) WITHIN GROUP (ORDER BY salary_mid_inr) AS median_annual_inr
FROM jobs GROUP BY role_family
HAVING percentile_cont(0.5) WITHIN GROUP (ORDER BY salary_mid_inr) >
    (SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY salary_mid_inr) FROM jobs)
ORDER BY median_annual_inr DESC;

-- How concentrated are dated records in particular months?
WITH monthly AS (
    SELECT date_trunc('month', post_date)::date AS month, COUNT(*) AS postings
    FROM jobs WHERE post_date IS NOT NULL GROUP BY 1
)
SELECT month, postings, ROUND(100.0 * postings / SUM(postings) OVER (), 2) AS pct_of_dated
FROM monthly ORDER BY month;

