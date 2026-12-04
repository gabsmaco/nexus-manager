"""NEXUS: bounded Leaguepedia Cargo refresh; preserves original competitive data.
Adapted data CC BY-SA 3.0, see DATA-CREDITS.md. No media downloads.
"""
import argparse
import datetime as dt
import json
import pathlib
import re
import time
import urllib.parse
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent
API = "https://lol.fandom.com/api.php"
SOURCE = "https://lol.fandom.com/wiki/League_of_Legends_Esports_Wiki"
PROFILE = "OverviewPage,ID,Role,RoleLast,Team,TeamLast,Country,Birthdate,Residency,IsRetired,IsPersonality,Image,Contract,IsSubstitute"
DELAY = 12
LIMIT = 100
MAX_PAGES = 8

def cargo(table, fields, where, order, group=None):
    for i in range(MAX_PAGES):
        params = dict(action="cargoquery", format="json", tables=table,
                      fields=fields, where=where, order_by=order, limit=LIMIT,
                      offset=i*LIMIT, maxlag=5)
        if group:
            params["group_by"] = group
        time.sleep(DELAY)
        req = urllib.request.Request(API+"?"+urllib.parse.urlencode(params),
            headers={"User-Agent":"NEXUS-Manager/0.4.2 (https://github.com/gabsmaco/nexus-manager; Leaguepedia research)"})
        with urllib.request.urlopen(req, timeout=30) as res:
            data = json.load(res)
        if data.get("error", {}).get("code") in ("ratelimited", "maxlag"):
            raise RuntimeError("Leaguepedia pediu pausa; lote abortado sem alterar snapshot. Não repetir automaticamente.")
        if "error" in data or not isinstance(data.get("cargoquery"), list):
            raise RuntimeError("Cargo response error: "+str(data.get("error", "invalid response")))
        rows = [row["title"] for row in data["cargoquery"]]
        yield from rows
        if len(rows) < LIMIT:
            return
    raise RuntimeError("Page budget reached; snapshot not written")

def quoted(s):
    # Restrict Cargo literals rather than interpolating arbitrary syntax.
    if any(c in s for c in ('"', "\\", "\r", "\n", "\x00")):
        raise ValueError("Unsupported page title")
    return '"'+s+'"'

def load_players():
    players = []
    for f in sorted(ROOT.glob("real-players-*.js")):
        raw = f.read_text(encoding="utf-8")
        match = re.search(r"\.push\(\.\.\.(\[.*\])\);", raw, flags=re.S)
        if not match:
            raise ValueError("Unrecognized player source: "+f.name)
        players.extend(json.loads(match.group(1)))
    return players

def load_snapshot(path):
    raw = path.read_text(encoding="utf-8")
    prefix = "window.NEXUS_LEAGUEPEDIA="
    if prefix not in raw:
        raise ValueError("Unrecognized snapshot")
    value = json.loads(raw.split(prefix, 1)[1].strip().removesuffix(";"))
    return value or {"profiles": [], "history": {}, "teams": [], "images": {}}

def refresh(args):
    path = ROOT/"leaguepedia-data.js"
    old = load_snapshot(path)
    players = load_players()
    by_id = {str(p["id"]):p for p in players}
    previous = {p["OverviewPage"]:p for p in old["profiles"]}
    history = old.get("history", {})
    attempted = set(old.get("attempted", [])) | set(previous)
    new_pages = list(dict.fromkeys(args.new_player or []))
    if new_pages:
        # elenco-0-dados: registered players missing from the catalogue (docs/dev/ROSTER-GAPS.md). Exact Leaguepedia
        # overview pages only; a page already in the catalogue is refused (use --player); the adapter adds the profile.
        if any(k in by_id for k in new_pages):
            raise ValueError("Already in the catalogue; use --player for a refresh")
        requested = new_pages
    else:
        requested = args.player or [k for k in by_id if k not in attempted][:args.limit]
    requested = list(dict.fromkeys(requested))
    if len(requested)>5 or not requested:
        print("No eligible players or batch exceeds 5")
        return
    if not new_pages and any(k not in by_id for k in requested):
        raise ValueError("Only existing exact player IDs are accepted")
    safe = []
    for k in requested:
        try:
            quoted(k)
            safe.append(k)
        except ValueError:
            print("Skipped unsupported title:", k)
    if not safe:
        return
    # Preserve exact identity; never attach a nickname-only match.
    def condition(field, values):
        return field+" IN ("+",".join(quoted(k) for k in values)+")"
    profiles = list(cargo("Players",PROFILE,condition("OverviewPage",safe),"OverviewPage"))
    found = {p["OverviewPage"]:p for p in profiles if p["OverviewPage"] in safe}
    if not found:
        raise RuntimeError("No exact profile matches; existing snapshot unchanged")
    keys = list(found)
    matches = list(cargo("ScoreboardPlayers","Link,IngameRole,Role,COUNT(DISTINCT GameId)=Games",
                         condition("Link",keys),"Link,IngameRole,Role","Link,IngameRole,Role"))
    changes = list(cargo("RosterChanges","Player,Date_Sort,Direction,Team,RolesIngame,Status,RosterChangeId",
                         condition("Player",keys),"Date_Sort DESC,RosterChangeId"))
    stamp = dt.datetime.now(dt.timezone.utc).isoformat()
    for k, p in found.items():
        p["retrievedAt"] = stamp
        previous[k] = p
        history[k] = {"matches":[m for m in matches if m["Link"]==k],
                      "changes":[c for c in changes if c["Player"]==k]}
    out = {"source":SOURCE,"license":"CC BY-SA 3.0","retrievedAt":stamp,
           "profiles":list(previous.values()),"history":history,"teams":[],"images":{},
           "attempted":sorted(attempted | set(safe))}
    print(json.dumps({"requested":len(safe),"matched":len(found),"roleGroups":len(matches),
                      "rosterChanges":len(changes),"totalProfiles":len(previous)},ensure_ascii=False))
    if args.write:
        tmp = path.with_suffix(".tmp")
        tmp.write_text("/* Leaguepedia CC BY-SA 3.0; see DATA-CREDITS.md. */\nwindow.NEXUS_LEAGUEPEDIA="+
                       json.dumps(out,ensure_ascii=True,separators=(",",":"))+";\n",encoding="utf-8")
        tmp.replace(path)

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--limit",type=int,choices=range(1,6),default=5)
    parser.add_argument("--player",action="append",help="Exact existing player ID; repeat up to 5 times")
    parser.add_argument("--new-player",action="append",help="Exact Leaguepedia page of a registered player missing from the catalogue; up to 5")
    parser.add_argument("--request",help="JSON file {\"pages\":[...]} with up to 5 exact pages (new players)")
    parser.add_argument("--write",action="store_true",help="Replace snapshot atomically after successful collection")
    a = parser.parse_args()
    if a.request:
        pages = json.loads(pathlib.Path(a.request).read_text(encoding="utf-8")).get("pages", [])
        if not isinstance(pages, list) or not pages or len(pages) > 5 or not all(isinstance(p, str) and 0 < len(p) <= 80 for p in pages):
            raise ValueError("Request must list 1-5 exact page titles")
        a.new_player = (a.new_player or []) + pages
    refresh(a)
