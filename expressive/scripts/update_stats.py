"""Refresh public GitHub stats for the profile cards.

Reads the project list from ../profile.json (single source of truth),
so renaming a repo only needs one edit there. A selected repo that is
missing or renamed is skipped with a warning instead of crashing the
whole workflow; the run only fails if nothing usable could be fetched.
"""
import base64
import datetime
import json
import os
import pathlib
import sys
import time
import urllib.error
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
PROFILE = json.loads((ROOT / "profile.json").read_text())
USER = PROFILE["login"]
SELECTED = PROFILE.get("projects", {}).get("repos", [])
OVERRIDES = PROFILE.get("projects", {}).get("overrides", {})

HEADERS = {"User-Agent": "Xbibz-profile-generator", "Accept": "application/vnd.github+json"}
if os.getenv("GITHUB_TOKEN"):
    HEADERS["Authorization"] = "Bearer " + os.environ["GITHUB_TOKEN"]


def get(url, github=True, tries=3):
    headers = HEADERS if github else {"User-Agent": "Xbibz-profile-generator"}
    last = None
    for attempt in range(tries):
        try:
            req = urllib.request.Request(url, headers=headers)
            with urllib.request.urlopen(req, timeout=30) as res:
                return res.read()
        except urllib.error.HTTPError as err:
            last = err
            if err.code in (403, 429) and attempt < tries - 1:
                wait = int(err.headers.get("Retry-After", 5 * (attempt + 1)))
                print(f"rate limited on {url}, waiting {wait}s", file=sys.stderr)
                time.sleep(min(wait, 60))
                continue
            raise
        except (urllib.error.URLError, TimeoutError) as err:
            last = err
            if attempt < tries - 1:
                time.sleep(2 * (attempt + 1))
                continue
            raise
    raise last  # pragma: no cover


def api(path):
    return json.loads(get("https://api.github.com/" + path))


def all_repos():
    repos, page = [], 1
    while True:
        batch = api(f"users/{USER}/repos?per_page=100&type=owner&page={page}")
        if not isinstance(batch, list):
            raise RuntimeError("Cannot obtain repositories")
        repos.extend(batch)
        if len(batch) < 100:
            return repos
        page += 1


def contribution_days(year, now):
    """Return (days, streak, longest); fall back to previous stats on outage."""
    try:
        contrib = json.loads(get(f"https://github-contributions-api.jogruber.de/v4/{USER}?y={year}", github=False))
        days = [d for d in contrib["contributions"] if d["date"] <= now.isoformat()]
        if not days:
            raise RuntimeError("empty contribution history")
    except Exception as err:  # keep last good calendar instead of failing the job
        print(f"contributions unavailable ({err}); reusing previous calendar", file=sys.stderr)
        prev_path = ROOT / "src/data/stats.json"
        if not prev_path.exists():
            raise
        prev = json.loads(prev_path.read_text())
        return prev["days"], prev["streak"]["currentStreakCount"], prev["streak"]["longestStreakCount"], prev["contributions"]

    lookup = {d["date"]: d for d in days}
    start = now - datetime.timedelta(days=(now.weekday() + 1) % 7 + 14)
    matrix = []
    for week in range(3):
        row = []
        for weekday in range(7):
            date = start + datetime.timedelta(days=week * 7 + weekday)
            item = lookup.get(date.isoformat())
            row.append({"c": item["count"], "day": date.day, "today": date == now} if item else None)
        matrix.append(row)

    # Current streak may span New Year, so include last year's tail.
    # (Longest streak and the contribution total stay current-year only.)
    streak_days = days
    try:
        prev = json.loads(get(f"https://github-contributions-api.jogruber.de/v4/{USER}?y={year - 1}", github=False))
        streak_days = prev["contributions"] + days
    except Exception as err:
        print(f"previous-year contributions unavailable ({err}); streak is current-year only", file=sys.stderr)

    streak = 0
    for i, item in enumerate(reversed(streak_days)):
        if item["count"] > 0:
            streak += 1
        elif i == 0:
            continue  # today may simply have no contribution yet
        else:
            break
    longest = run = 0
    for item in days:
        run = run + 1 if item["count"] > 0 else 0
        longest = max(longest, run)
    return matrix, streak, longest, sum(d["count"] for d in days)


def main():
    profile = api(f"users/{USER}")
    repos = all_repos()

    langs = {}
    for repo in repos:
        if repo["fork"]:
            continue
        try:
            for key, val in api(f"repos/{USER}/{repo['name']}/languages").items():
                langs[key] = langs.get(key, 0) + val
        except Exception as err:
            print(f"languages skipped for {repo['name']}: {err}", file=sys.stderr)

    now = datetime.datetime.now(datetime.timezone.utc).date()
    matrix, streak, longest, contributions = contribution_days(now.year, now)

    by_name = {r["name"].lower(): r for r in repos}
    pins, missing = [], []
    for name in SELECTED:
        repo = by_name.get(name.lower())
        if repo is None:
            missing.append(name)
            print(f"WARNING: selected repo '{name}' not found (renamed or deleted?) — skipped", file=sys.stderr)
            continue
        override = OVERRIDES.get(name, {})
        pins.append({
            "name": repo["name"],
            "url": repo["html_url"],
            "text": override.get("text") or repo.get("description") or PROFILE["projects"].get("empty", ""),
            "fork": repo["fork"],
            "stars": repo["stargazers_count"],
            "language": repo["language"] or "",
            "topics": repo.get("topics", []),
        })
    if SELECTED and not pins:
        raise RuntimeError(f"none of the selected repos exist: {missing}")

    stats = {
        "stars": sum(r["stargazers_count"] for r in repos),
        "contributions": contributions,
        "repos": profile["public_repos"],
        "followers": profile["followers"],
        "languages": sorted(langs.items(), key=lambda x: -x[1])[:8],
        "days": matrix,
        "pins": pins,
        "streak": {"currentStreakCount": streak, "longestStreakCount": longest},
    }
    (ROOT / "src/data/stats.json").write_text(json.dumps(stats, ensure_ascii=False, indent=2) + "\n")

    avatar_url = profile.get("avatar_url") or f"https://github.com/{USER}.png?size=400"
    avatar = get(avatar_url, github=False)
    (ROOT / "src/data/avatar.json").write_text(
        json.dumps({"avatar": "data:image/jpeg;base64," + base64.b64encode(avatar).decode()}) + "\n"
    )
    print(f"Updated real public stats for {USER}: {len(pins)} projects, year {now.year}")


if __name__ == "__main__":
    main()
