"""Shared, boundary-aware vocabulary for advertisements and candidate profiles."""
import re

ALIASES = {
    "SQL": ["sql", "mysql", "postgresql", "t-sql", "pl/sql", "sql server"],
    "Excel": ["excel", "ms excel", "spreadsheets"],
    "Python": ["python"], "Tableau": ["tableau"], "Power BI": ["power bi", "powerbi"],
    "R": ["r programming", "rstudio", "r language"], "SAS": ["sas"], "SPSS": ["spss"],
    "Statistics": ["statistics", "statistical analysis"], "VBA": ["vba"],
    "Data visualization": ["data visualization", "data visualisation"],
    "Requirements gathering": ["requirements gathering", "requirement gathering", "requirements elicitation"],
    "Business analysis": ["business analysis"], "Process mapping": ["process mapping", "bpmn"],
    "Stakeholder management": ["stakeholder management"], "Agile": ["agile", "scrum"],
    "Jira": ["jira"], "UML": ["uml"], "ETL": ["etl"], "Data warehousing": ["data warehouse", "data warehousing"],
    "Machine learning": ["machine learning"], "Deep learning": ["deep learning"],
    "NLP": ["natural language processing", "nlp"], "Pandas": ["pandas"], "NumPy": ["numpy"],
    "Scikit-learn": ["scikit-learn", "sklearn"], "Hadoop": ["hadoop"], "Spark": ["apache spark", "pyspark"],
    "Java": ["java"], "JavaScript": ["javascript", "js"], "C++": ["c++"], "C#": ["c#"],
    "HTML": ["html", "html5"], "CSS": ["css", "css3"], "PHP": ["php"], ".NET": [".net", "dotnet"],
    "Linux": ["linux"], "Git": ["git", "github"], "AWS": ["aws", "amazon web services"],
    "SAP": ["sap"], "Accounting": ["accounting"], "Tally": ["tally"],
    "SEO": ["seo", "search engine optimization"], "Digital marketing": ["digital marketing"],
    "Project management": ["project management"], "Financial analysis": ["financial analysis"],
}
LOOKUP = {alias.casefold(): skill for skill, aliases in ALIASES.items() for alias in aliases}
PATTERN = re.compile(r"(?<![\w])(?:" + "|".join(map(re.escape, sorted(LOOKUP, key=len, reverse=True))) + r")(?![\w])", re.I)

def extract_skills(text):
    found = {LOOKUP[m.group().casefold()] for m in PATTERN.finditer(text)}
    if re.search(r"(?:^|[,;|\n])\s*R\s*(?:$|[,;|\n])", text):
        found.add("R")
    return sorted(found)

TARGETS = {
    "Data Analyst": r"\bdata[\s-]+analysts?\b",
    "Business Analyst": r"\bbusiness[\s-]+analysts?\b",
    "AI/ML": r"\b(?:machine learning|deep learning|artificial intelligence|data scien(?:tists?|ce)|nlp|AI|ML)\b",
}

def role_family(title):
    # LAP/HL/ML lists lending products in the source, including mortgage loans.
    title = re.sub(r"\blap\s*/\s*hl\s*/\s*ml\b", "", title, flags=re.I)
    return next((name for name, pattern in TARGETS.items() if re.search(pattern, title, re.I)), "Other")

def candidate_skills(text):
    # Also accept exact dictionary labels typed as a list, including Spark and R.
    labels = {skill.casefold(): skill for skill in ALIASES}
    entries = (part.strip().casefold() for part in re.split(r"[,;|\n]", text))
    return sorted(set(extract_skills(text)) | {labels[part] for part in entries if part in labels})

def description_skills(text):
    # Exclude employer profiles and site navigation. Keep requirements and Keyskills.
    body = re.split(r"company profile\s*:|view contact details", text, maxsplit=1, flags=re.I)[0]
    return extract_skills(body)

