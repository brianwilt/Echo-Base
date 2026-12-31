"""Check the public site without generating traffic to any ski or weather service."""
from datetime import datetime, timezone
import json
import os
from pathlib import Path
from subprocess import run
from time import sleep
from urllib.request import urlopen

from mountains import MAP_ONLY, POINTS

RESORTS = {"snowbowl", "park-city", "deer-valley", "vail", *POINTS}
STALE_MINUTES = 12 * 60
# Allow 20 minutes for an hourly job to start, collect and deploy.
RECOVERY_MINUTES = 80
TITLE = "Echo Base · publication or conditions need attention"


def age(stamp, now):
    return (now - datetime.fromisoformat(stamp)).total_seconds() / 60


def check(summary, now, warn=print):
    rows = summary["resorts"]
    if set(rows) != RESORTS:
        raise ValueError("Resort roster is incomplete")
    elapsed = age(summary.get("fullAt", summary["fetchedAt"]), now)
    problems = []
    if elapsed >= STALE_MINUTES:
        problems.append(f"Last publication was {int(elapsed)} minutes ago.")
    if elapsed < -5:
        problems.append("Invalid publication clock.")
    for name in sorted(rows):
        row = rows[name]
        for kind in ("report", "forecast"):
            if kind == "report" and name in MAP_ONLY:
                continue
            minutes = age(row[kind+"Checked"], now)
            # A single timeout with a recent backup is a warning, not an incident.
            if row[kind+"Saved"]:
                warn(f"::warning::{name} {kind} is using saved data.")
            if elapsed < STALE_MINUTES and (minutes >= STALE_MINUTES or minutes < -5):
                problems.append(f"{name} {kind} has no recent successful check ({int(minutes)} min).")
    return problems, elapsed > RECOVERY_MINUTES


def read_site(base, now, expected=None):
    for attempt in range(3):
        try:
            suffix = f"?check={int(now.timestamp())}-{attempt}"
            with urlopen(base + "/api/resorts.json" + suffix, timeout=10) as response:
                summary = json.load(response)
            if expected and age(summary["fetchedAt"], expected) > 0:
                raise ValueError("Deployment has not reached Pages")
            with urlopen(base + "/index.html" + suffix, timeout=10) as response:
                html = response.read().decode()
            if 'id="terrain-canvas"' not in html or 'id="map-revisions">{}</script>' in html:
                raise ValueError("Missing app shell or terrain metadata")
            return check(summary, now)
        except (OSError, ValueError, KeyError, TypeError) as exc:
            print(f"Site check {attempt+1} failed ({type(exc).__name__})")
            if attempt < 2:
                sleep(12)
    return ["Public site, latest build or resort summary could not be verified."], True


def gh(*args, data=None):
    result = run(["gh", "api", *args, *(["--input", "-"] if data is not None else [])],
                 input=json.dumps(data) if data is not None else None, text=True, check=True,
                 capture_output=True, timeout=30)
    return json.loads(result.stdout) if result.stdout.strip() else None


def incident(repo, problems, link):
    # Only touch issues created by this workflow. No source responses, private data or keys.
    issues = gh(f"repos/{repo}/issues?state=all&creator=github-actions%5Bbot%5D&sort=updated&per_page=100")
    item = next((i for i in issues if i['title'] == TITLE and i['user']['login'] == 'github-actions[bot]'
                 and 'pull_request' not in i), None)
    endpoint = f"repos/{repo}/issues"
    if problems:
        body = "Latest check\n\n" + "\n".join("- " + p for p in problems) + f"\n\n[Workflow log]({link})"
        details = dict(title=TITLE, body=body)
        if not item:
            gh(endpoint, data={**details, "assignees": [repo.split('/')[0]]})
        elif item["state"] == "closed" or item["body"] != body:
            gh(endpoint + "/" + str(item["number"]), "--method", "PATCH", data={**details, "state":"open"})
    elif item and item["state"] == "open":
        gh(endpoint + "/" + str(item["number"]), "--method", "PATCH", data={"state":"closed", "state_reason":"completed"})


def recover(repo, now):
    # Only the independent scheduled check may dispatch, never a failed publish.
    runs = gh(f"repos/{repo}/actions/workflows/pages.yml/runs?branch=main&per_page=10")["workflow_runs"]
    for job in runs:
        if job.get("display_title") == "Check lift disruptions":
            continue
        if job["event"] != "pull_request" and (job["status"] != "completed" or age(job["created_at"], now) < 9):
            return
    gh(f"repos/{repo}/actions/workflows/pages.yml/dispatches", data={"ref":"main"})
    print("Requested one catch-up publication.")


def main():
    repo = os.environ["GITHUB_REPOSITORY"]
    owner, project = repo.split("/")
    now = datetime.now(timezone.utc)
    event = json.loads(Path(os.environ["GITHUB_EVENT_PATH"]).read_text())
    publish = event.get("workflow_run")
    expected = None
    if publish and publish["conclusion"] == "success" and publish.get("display_title") != "Check lift disruptions":
        expected = datetime.fromisoformat(publish["run_started_at"])
    problems, late = read_site(f"https://{owner}.github.io/{project}", now, expected)
    if publish and publish['conclusion'] != 'success':
        problems.append("The publishing workflow did not complete successfully.")
    if problems:
        print("::error::" + " ".join(problems))
    else:
        print("Public site and condition snapshots checked.")
    link = f"https://github.com/{repo}/actions/runs/{os.environ['GITHUB_RUN_ID']}"
    incident(repo, problems, link)
    if late and not publish:
        recover(repo, now)
    if problems:
        raise SystemExit(1)


if __name__ == '__main__':
    main()
