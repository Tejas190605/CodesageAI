"""Controlled 25-scenario deterministic static code-review engine for CodeSage AI public demo."""

import ast
import re
from typing import Any, Dict, List

DEMO_SCENARIOS: List[Dict[str, Any]] = [
    # Group 1: Correctness & Type Issues (5)
    {"id": "CS-01", "repo": "acme/auth-service", "category": "Correctness & Types", "language": "python", "file": "auth/tokens.py", "title": "Missing Return Type & Mutable Default Arg", "code": "def append_scope(scope, scopes=[]):\n    scopes.append(scope)\n    return scopes\n", "fixed": "def append_scope(scope: str, scopes: list[str] | None = None) -> list[str]:\n    items = list(scopes) if scopes is not None else []\n    items.append(scope)\n    return items\n"},
    {"id": "CS-02", "repo": "acme/auth-service", "category": "Correctness & Types", "language": "python", "file": "auth/session.py", "title": "Identity Check with '==' Against None", "code": "def is_expired(expires_at):\n    if expires_at == None:\n        return True\n    return False\n", "fixed": "def is_expired(expires_at: int | None) -> bool:\n    if expires_at is None:\n        return True\n    return False\n"},
    {"id": "CS-03", "repo": "acme/billing-api", "category": "Correctness & Types", "language": "typescript", "file": "src/invoice.ts", "title": "Implicit 'any' Parameter in Tax Calc", "code": "export function calcTax(amount: any, rate: number) {\n  return amount * rate;\n}\n", "fixed": "export function calcTax(amount: number, rate: number): number {\n  return Number((amount * rate).toFixed(2));\n}\n"},
    {"id": "CS-04", "repo": "acme/billing-api", "category": "Correctness & Types", "language": "python", "file": "billing/totals.py", "title": "Float Precision Used for Currency Sum", "code": "def sum_cents(items):\n    total = 0.0\n    for item in items:\n        total += float(item)\n    return total\n", "fixed": "from decimal import Decimal\n\ndef sum_cents(items: list[str]) -> Decimal:\n    return sum((Decimal(item) for item in items), Decimal('0.00'))\n"},
    {"id": "CS-05", "repo": "acme/web-portal", "category": "Correctness & Types", "language": "javascript", "file": "src/format.js", "title": "Loose Equality Coercion Bug", "code": "export function isAdminRole(roleId) {\n  return roleId == 1;\n}\n", "fixed": "export function isAdminRole(roleId) {\n  return Number(roleId) === 1;\n}\n"},
    # Group 2: Maintainability & Code Quality (5)
    {"id": "CS-06", "repo": "acme/web-portal", "category": "Maintainability", "language": "python", "file": "app/handlers.py", "title": "Deeply Nested Conditional Branching", "code": "def route_ticket(t):\n    if t:\n        if t.get('active'):\n            if t.get('priority') == 'high':\n                if t.get('owner'):\n                    return 'escalate'\n    return 'queue'\n", "fixed": "def route_ticket(t: dict) -> str:\n    if not t or not t.get('active'):\n        return 'queue'\n    if t.get('priority') == 'high' and t.get('owner'):\n        return 'escalate'\n    return 'queue'\n"},
    {"id": "CS-07", "repo": "acme/data-pipeline", "category": "Maintainability", "language": "python", "file": "etl/loader.py", "title": "Magic Retry Count & Timeout Constants", "code": "def fetch_batch(client):\n    for _ in range(7):\n        res = client.get(timeout=42)\n        if res:\n            return res\n", "fixed": "MAX_RETRIES = 3\nREQUEST_TIMEOUT_SEC = 10\n\ndef fetch_batch(client) -> object | None:\n    for _ in range(MAX_RETRIES):\n        res = client.get(timeout=REQUEST_TIMEOUT_SEC)\n        if res:\n            return res\n    return None\n"},
    {"id": "CS-08", "repo": "acme/data-pipeline", "category": "Maintainability", "language": "python", "file": "etl/transform.py", "title": "Dead Code After Unconditional Return", "code": "def normalize_code(code: str) -> str:\n    return code.strip().upper()\n    cleaned = code.replace('-', '')\n    return cleaned\n", "fixed": "def normalize_code(code: str) -> str:\n    return code.strip().replace('-', '').upper()\n"},
    {"id": "CS-09", "repo": "acme/ml-scorer", "category": "Maintainability", "language": "javascript", "file": "src/logger.js", "title": "Leftover Debug Console Output", "code": "export function trackScore(score) {\n  console.log('DEBUG raw score:', score);\n  return score >= 0.8;\n}\n", "fixed": "export function trackScore(score) {\n  return Number(score) >= 0.8;\n}\n"},
    {"id": "CS-10", "repo": "acme/ml-scorer", "category": "Maintainability", "language": "python", "file": "scorer/features.py", "title": "Missing Docstring & Unused Variable", "code": "def build_vector(rows):\n    unused_meta = len(rows)\n    return [r['val'] for r in rows]\n", "fixed": "def build_vector(rows: list[dict]) -> list[float]:\n    \"\"\"Extract numeric feature vector from input rows.\"\"\"\n    return [float(r['val']) for r in rows]\n"},
    # Group 3: Error Handling & Reliability (5)
    {"id": "CS-11", "repo": "acme/billing-api", "category": "Error Handling", "language": "python", "file": "billing/webhook.py", "title": "Bare Except Swallowing Exceptions", "code": "def parse_webhook(raw):\n    try:\n        return raw['event']\n    except:\n        return None\n", "fixed": "def parse_webhook(raw: dict) -> str | None:\n    try:\n        return str(raw['event'])\n    except (KeyError, TypeError):\n        return None\n"},
    {"id": "CS-12", "repo": "acme/data-pipeline", "category": "Error Handling", "language": "python", "file": "etl/storage.py", "title": "File Handle Opened Without Context Manager", "code": "def read_manifest(path: str) -> str:\n    f = open(path, 'r')\n    data = f.read()\n    return data\n", "fixed": "def read_manifest(path: str) -> str:\n    with open(path, 'r', encoding='utf-8') as f:\n        return f.read()\n"},
    {"id": "CS-13", "repo": "acme/auth-service", "category": "Error Handling", "language": "python", "file": "auth/http_client.py", "title": "External HTTP Call Without Timeout", "code": "import requests\ndef fetch_jwks(url: str):\n    return requests.get(url).json()\n", "fixed": "import requests\ndef fetch_jwks(url: str) -> dict:\n    resp = requests.get(url, timeout=5)\n    resp.raise_for_status()\n    return resp.json()\n"},
    {"id": "CS-14", "repo": "acme/web-portal", "category": "Error Handling", "language": "typescript", "file": "src/api.ts", "title": "Unchecked Fetch Response Status", "code": "export async function loadProfile(url: string) {\n  const res = await fetch(url);\n  return res.json();\n}\n", "fixed": "export async function loadProfile(url: string): Promise<unknown> {\n  const res = await fetch(url);\n  if (!res.ok) throw new Error(`HTTP ${res.status}`);\n  return res.json();\n}\n"},
    {"id": "CS-15", "repo": "acme/ml-scorer", "category": "Error Handling", "language": "python", "file": "scorer/divide.py", "title": "Unprotected Division by Zero Risk", "code": "def precision_ratio(tp: int, total: int) -> float:\n    return tp / total\n", "fixed": "def precision_ratio(tp: int, total: int) -> float:\n    return (tp / total) if total > 0 else 0.0\n"},
    # Group 4: Performance & Resource Usage (5)
    {"id": "CS-16", "repo": "acme/data-pipeline", "category": "Performance", "language": "python", "file": "etl/joins.py", "title": "Quadratic O(n^2) Membership Lookup", "code": "def find_matches(ids, allowed_list):\n    return [x for x in ids if x in list(allowed_list)]\n", "fixed": "def find_matches(ids: list[str], allowed_list: list[str]) -> list[str]:\n    allowed_set = set(allowed_list)\n    return [x for x in ids if x in allowed_set]\n"},
    {"id": "CS-17", "repo": "acme/billing-api", "category": "Performance", "language": "python", "file": "billing/report.py", "title": "String Concatenation Inside Loop", "code": "def render_csv(rows):\n    out = ''\n    for r in rows:\n        out += str(r) + '\\n'\n    return out\n", "fixed": "def render_csv(rows: list[str]) -> str:\n    return '\\n'.join(str(r) for r in rows)\n"},
    {"id": "CS-18", "repo": "acme/ml-scorer", "category": "Performance", "language": "python", "file": "scorer/matcher.py", "title": "Re-compiling Regex Inside Function Call", "code": "import re\ndef extract_ids(lines):\n    return [re.compile(r'ID-\\d+').findall(l) for l in lines]\n", "fixed": "import re\n_ID_RE = re.compile(r'ID-\\d+')\ndef extract_ids(lines: list[str]) -> list[list[str]]:\n    return [_ID_RE.findall(line) for line in lines]\n"},
    {"id": "CS-19", "repo": "acme/web-portal", "category": "Performance", "language": "python", "file": "app/queries.py", "title": "Unbounded SELECT * Without LIMIT", "code": "def list_events(cursor):\n    return cursor.execute('SELECT * FROM audit_events').fetchall()\n", "fixed": "def list_events(cursor, limit: int = 100):\n    return cursor.execute('SELECT id, event_type FROM audit_events LIMIT ?', (limit,)).fetchall()\n"},
    {"id": "CS-20", "repo": "acme/auth-service", "category": "Performance", "language": "python", "file": "auth/cache.py", "title": "Unbounded Global Dict Cache", "code": "_CACHE = {}\ndef get_cached(k, loader):\n    if k not in _CACHE:\n        _CACHE[k] = loader(k)\n    return _CACHE[k]\n", "fixed": "from functools import lru_cache\n\n@lru_cache(maxsize=512)\ndef get_cached(k: str) -> str:\n    return k\n"},
    # Group 5: Secure Coding & Input Validation (5)
    {"id": "CS-21", "repo": "acme/billing-api", "category": "Security", "language": "python", "file": "billing/queries.py", "title": "SQL Injection via f-string Interpolation", "code": "def fetch_user(cursor, user_id):\n    query = f\"SELECT * FROM users WHERE id = {user_id}\"\n    return cursor.execute(query)\n", "fixed": "def fetch_user(cursor, user_id: int) -> object:\n    return cursor.execute('SELECT id, email FROM users WHERE id = ?', (user_id,))\n"},
    {"id": "CS-22", "repo": "acme/data-pipeline", "category": "Security", "language": "python", "file": "etl/runner.py", "title": "Command Injection via subprocess shell=True", "code": "import subprocess\ndef run_export(target):\n    subprocess.run(f'tar -cf out.tar {target}', shell=True)\n", "fixed": "import subprocess\ndef run_export(target: str) -> None:\n    subprocess.run(['tar', '-cf', 'out.tar', target], check=True)\n"},
    {"id": "CS-23", "repo": "acme/ml-scorer", "category": "Security", "language": "python", "file": "scorer/deser.py", "title": "Unsafe eval() Execution on Untrusted Input", "code": "def eval_rule(expr: str):\n    return eval(expr)\n", "fixed": "import ast\ndef eval_rule(expr: str) -> object:\n    return ast.literal_eval(expr)\n"},
    {"id": "CS-24", "repo": "acme/auth-service", "category": "Security", "language": "python", "file": "auth/hash.py", "title": "Weak MD5 Password/Token Digest", "code": "import hashlib\ndef hash_token(secret: str) -> str:\n    return hashlib.md5(secret.encode()).hexdigest()\n", "fixed": "import hashlib\ndef hash_token(secret: str) -> str:\n    return hashlib.sha256(secret.encode('utf-8')).hexdigest()\n"},
    {"id": "CS-25", "repo": "acme/web-portal", "category": "Security", "language": "javascript", "file": "src/banner.js", "title": "DOM XSS via innerHTML Assignment", "code": "export function renderBanner(el, msg) {\n  el.innerHTML = msg;\n}\n", "fixed": "export function renderBanner(el, msg) {\n  el.textContent = String(msg);\n}\n"},
]


def run_deterministic_analysis(code: str, filename: str = "sample.py") -> List[Dict[str, Any]]:
    """Run real deterministic pattern + Python AST checks against submitted code."""
    findings: List[Dict[str, Any]] = []
    lines = code.splitlines()

    patterns = [
        ("CS-SEC-001", "high", r"f[\"'].*SELECT\s+.*\{", "Potential SQL injection via f-string interpolation; use parameterized queries."),
        ("CS-SEC-002", "high", r"shell\s*=\s*True", "Avoid shell=True in subprocess calls; pass an argument list instead."),
        ("CS-SEC-003", "high", r"\beval\s*\(", "Avoid eval() on untrusted strings; use ast.literal_eval or explicit parsing."),
        ("CS-SEC-004", "high", r"hashlib\.md5\(", "Weak MD5 digest detected; use SHA-256 or argon2/bcrypt for secrets."),
        ("CS-SEC-005", "high", r"\.innerHTML\s*=", "Potential DOM XSS via innerHTML; assign textContent instead."),
        ("CS-REL-001", "medium", r"except\s*:", "Bare except catches SystemExit/KeyboardInterrupt; catch specific exceptions."),
        ("CS-REL-002", "medium", r"requests\.(get|post)\([^)]*\)", "Verify external HTTP call sets an explicit timeout and checks response status."),
        ("CS-PERF-001", "medium", r"SELECT\s+\*\s+FROM", "Avoid unbounded SELECT *; project explicit columns and enforce a LIMIT."),
        ("CS-QUAL-001", "low", r"console\.log\(", "Remove debug console.log statement before production merge."),
        ("CS-TYPE-001", "low", r":\s*any\b", "Avoid implicit/explicit 'any' type; declare a concrete TypeScript type."),
        ("CS-BUG-001", "medium", r"==\s*None\b", "Use 'is None' instead of '==' for None identity comparison."),
        ("CS-BUG-002", "medium", r"def\s+\w+\([^)]*=\s*\[\s*\]", "Mutable default list argument shared across calls; default to None."),
        ("CS-REL-003", "medium", r"^\s*(?!with\b).*\bopen\s*\(", "Open file handles with a 'with' context manager to guarantee deterministic cleanup."),
    ]

    for idx, line in enumerate(lines, start=1):
        for rule_id, sev, regex, msg in patterns:
            if re.search(regex, line):
                if rule_id == "CS-REL-002" and "timeout=" in line:
                    continue
                if rule_id == "CS-REL-003" and re.search(r"^\s*with\b", line):
                    continue
                findings.append({
                    "rule_id": rule_id,
                    "severity": sev,
                    "file": filename,
                    "line": idx,
                    "message": msg,
                    "source": "deterministic_static_rule",
                })
        if filename.endswith((".js", ".jsx", ".ts", ".tsx")) and re.search(r"(?<![=!<>])==(?!=)", line):
            findings.append({
                "rule_id": "CS-BUG-003",
                "severity": "medium",
                "file": filename,
                "line": idx,
                "message": "Use strict equality ('===') in JavaScript/TypeScript to avoid type coercion bugs.",
                "source": "deterministic_static_rule",
            })

    if filename.endswith((".js", ".jsx", ".ts", ".tsx")) and "fetch(" in code and ".ok" not in code:
        findings.append({
            "rule_id": "CS-REL-004",
            "severity": "medium",
            "file": filename,
            "line": 1,
            "message": "Verify fetch() response.ok before parsing JSON to handle non-2xx HTTP responses.",
            "source": "deterministic_static_rule",
        })

    if filename.endswith(".py"):
        try:
            tree = ast.parse(code)
            for node in ast.walk(tree):
                if isinstance(node, ast.FunctionDef):
                    if node.returns is None:
                        findings.append({
                            "rule_id": "CS-TYPE-002",
                            "severity": "low",
                            "file": filename,
                            "line": node.lineno,
                            "message": f"Missing return type annotation on function '{node.name}'.",
                            "source": "deterministic_ast_check",
                        })
                    for i, stmt in enumerate(node.body[:-1]):
                        if isinstance(stmt, ast.Return):
                            findings.append({
                                "rule_id": "CS-QUAL-002",
                                "severity": "medium",
                                "file": filename,
                                "line": node.body[i + 1].lineno,
                                "message": f"Unreachable dead code after return statement in '{node.name}'.",
                                "source": "deterministic_ast_check",
                            })
                            break
                    has_div = any(isinstance(sub, ast.BinOp) and isinstance(sub.op, ast.Div) for sub in ast.walk(node))
                    has_guard = any(isinstance(sub, (ast.If, ast.IfExp, ast.Try)) for sub in ast.walk(node))
                    if has_div and not has_guard:
                        findings.append({
                            "rule_id": "CS-REL-005",
                            "severity": "medium",
                            "file": filename,
                            "line": node.lineno,
                            "message": f"Unprotected division in '{node.name}'; guard against zero divisor.",
                            "source": "deterministic_ast_check",
                        })
        except SyntaxError as exc:
            findings.append({
                "rule_id": "CS-SYNTAX-001",
                "severity": "high",
                "file": filename,
                "line": exc.lineno or 1,
                "message": f"Python syntax error: {exc.msg}",
                "source": "deterministic_ast_check",
            })

    return findings
