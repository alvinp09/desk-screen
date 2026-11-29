#!/usr/bin/env python3
"""Fetch the daily KJV verse and tech news headlines into site/data/.

Runs in GitHub Actions on a schedule. Standard library only.
If a source fails, the last published copy from the live site is reused so
the screen never goes blank.
"""
import datetime as dt
import email.utils
import json
import os
import sys
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = os.path.join(ROOT, "site")
DATA = os.path.join(SITE, "data")
CONFIG = os.path.join(ROOT, "config.json")
UA = "desk-screen/1.0 (+https://github.com/features/actions)"


def get(url, timeout=20):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def live_copy(name):
    """The currently published data file, used as a fallback."""
    base = os.environ.get("LIVE_URL", "").rstrip("/")
    if not base:
        return None
    try:
        return json.loads(get(base + "/data/" + name))
    except Exception as e:  # noqa: BLE001
        print("  no live copy of %s: %s" % (name, e))
        return None


# ---------------------------------------------------------------- verse

def verse_for(ref):
    url = "https://bible-api.com/%s?translation=kjv" % urllib.parse.quote(ref)
    d = json.loads(get(url))
    text = " ".join(v["text"].strip() for v in d["verses"])
    return {"ref": d["reference"], "text": " ".join(text.split())}


def build_verses(refs):
    today = dt.datetime.now(dt.timezone.utc).date()
    old = (live_copy("verse.json") or {}).get("days", {})
    days = {}
    # Yesterday..+2 so every time zone has today's verse.
    for off in range(-1, 3):
        day = today + dt.timedelta(days=off)
        key = day.isoformat()
        ref = refs[day.toordinal() % len(refs)]
        try:
            days[key] = verse_for(ref)
        except Exception as e:  # noqa: BLE001
            print("  verse %s (%s) failed: %s" % (key, ref, e))
            if key in old:
                days[key] = old[key]
    return {"translation": "KJV", "days": days}


# ----------------------------------------------------------------- news

def _text(el, *names):
    for n in names:
        found = el.find(n)
        if found is not None and (found.text or found.get("href")):
            return (found.text or found.get("href") or "").strip()
    return ""


def _date(s):
    if not s:
        return None
    try:
        return email.utils.parsedate_to_datetime(s).astimezone(dt.timezone.utc)
    except Exception:  # noqa: BLE001
        pass
    try:
        return dt.datetime.fromisoformat(s.replace("Z", "+00:00")).astimezone(dt.timezone.utc)
    except Exception:  # noqa: BLE001
        return None


def parse_feed(raw, source, limit):
    root = ET.fromstring(raw)
    atom = "{http://www.w3.org/2005/Atom}"
    items = root.findall("./channel/item") or root.findall(atom + "entry")
    out = []
    for it in items[:limit]:
        title = _text(it, "title", atom + "title")
        link = _text(it, "link")
        if not link:
            le = it.find(atom + "link")
            link = le.get("href") if le is not None else ""
        when = _date(_text(it, "pubDate", atom + "published", atom + "updated"))
        if title:
            out.append({
                "title": " ".join(title.split()),
                "source": source,
                "link": link,
                "time": int(when.timestamp()) if when else None,
            })
    return out


def build_news(sources, per_source, total):
    items, ok = [], 0
    for s in sources:
        try:
            got = parse_feed(get(s["url"]), s["name"], per_source)
            items += got
            ok += 1
            print("  %s: %d" % (s["name"], len(got)))
        except Exception as e:  # noqa: BLE001
            print("  %s failed: %s" % (s["name"], e))
    if ok == 0:
        old = live_copy("news.json")
        if old:
            return old
    items.sort(key=lambda i: i["time"] or 0, reverse=True)
    return {"items": items[:total]}


def main():
    with open(CONFIG) as f:
        cfg = json.load(f)
    os.makedirs(DATA, exist_ok=True)

    print("verse:")
    verses = build_verses(cfg["verses"])
    print("news:")
    news = build_news(cfg["news"]["sources"], cfg["news"]["per_source"], cfg["news"]["total"])

    stamp = int(dt.datetime.now(dt.timezone.utc).timestamp())
    for name, body in (("verse.json", verses), ("news.json", news)):
        body["updated"] = stamp
        with open(os.path.join(DATA, name), "w") as f:
            json.dump(body, f, ensure_ascii=False, separators=(",", ":"))
    if not verses["days"]:
        sys.exit("no verse data at all")


if __name__ == "__main__":
    main()
