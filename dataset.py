"""Validate a user-supplied JSON file and prepare only the fields the UI uses."""
import hashlib
import json
import re


def text(value):
    return isinstance(value, str) and bool(value.strip())


def reference(value, label):
    if (not isinstance(value, dict) or not text(value.get("filename"))
            or type(value.get("page")) is not int or value["page"] < 1):
        raise ValueError(f"{label} needs a filename and a positive integer page")
    return {"filename": value["filename"], "page": value["page"]}


def prepare(raw):
    data = json.loads(raw)
    if not isinstance(data, dict) or not isinstance(data.get("modules"), dict):
        raise ValueError("Expected a modules object and a questions array")
    modules = data["modules"]
    if not all(re.fullmatch("[0-9]{2}", k) and text(v) for k, v in modules.items()):
        raise ValueError("Each module needs a two-digit code and a name")
    rows = data.get("questions")
    if not isinstance(rows, list) or not 1 <= len(rows) <= 1000:
        raise ValueError("Supply between 1 and 1,000 questions")

    index = {code: [] for code in modules}
    seen = set()
    questions = []
    for n, row in enumerate(rows, start=1):
        if not isinstance(row, dict):
            raise ValueError(f"Question {n} must be an object")
        q = {}
        for field in ("id", "module", "question", "topic", "explanation",
                      "difficulty", "correct_answer"):
            if not text(row.get(field)):
                raise ValueError(f"Question {n} needs text for {field}")
            q[field] = row[field]
        code, key = q["module"], q["id"]
        if (code not in modules or not re.fullmatch(f"M{code}-[0-9]{{3}}", key)
                or key in seen):
            raise ValueError(f"Question {n} has an invalid module or duplicate/invalid ID")
        seen.add(key)
        index[code].append(key)
        if q["difficulty"] not in ("Easy", "Medium", "Hard"):
            raise ValueError(f"{key} needs Easy, Medium or Hard difficulty")
        if q["correct_answer"] not in ("A", "B", "C", "D"):
            raise ValueError(f"{key} needs an answer key from A to D")
        for field in ("options", "option_explanations"):
            items = row.get(field)
            if not isinstance(items, list) or len(items) != 4 or not all(map(text, items)):
                raise ValueError(f"{key} needs four strings in {field}")
            q[field] = items
        if len({opt.strip().casefold() for opt in q["options"]}) != 4:
            raise ValueError(f"{key} needs distinct options")
        if "learning_objective" in row:
            if not text(row["learning_objective"]):
                raise ValueError(f"{key} needs text for learning_objective")
            q["learning_objective"] = row["learning_objective"]
        if "source" in row:
            q["source"] = reference(row["source"], key)
        if "additional_sources" in row:
            if not isinstance(row["additional_sources"], list):
                raise ValueError(f"{key} needs an array for additional_sources")
            q["additional_sources"] = [reference(x, key) for x in row["additional_sources"]]
        questions.append(q)
    if not all(index.values()):
        raise ValueError("Each declared module needs at least one question")

    payload = {"modules": modules, "questions": questions, "moduleIndex": index}
    payload["version"] = hashlib.sha256(json.dumps(payload, sort_keys=True).encode()).hexdigest()
    return json.dumps(payload).encode()
