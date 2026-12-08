#!/usr/bin/env python3
"""SSIRO YT OS — 24/7 Autonomous YouTube Agent (GitHub Actions Worker)"""
import datetime, json, os, re, requests
from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build

try:
    from youtube_transcript_api import YouTubeTranscriptApi
except Exception:
    YouTubeTranscriptApi = None

STATE_PATH = "ssiro_daily_state.json"
PROVIDERS = [
    ("Gemini", "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", "gemini-2.5-flash", os.getenv("GEMINI_API_KEY")),
    ("Groq", "https://api.groq.com/openai/v1/chat/completions", "llama-3.3-70b-versatile", os.getenv("GROQ_API_KEY")),
    ("NVIDIA", "https://integrate.api.nvidia.com/v1/chat/completions", "meta/llama-3.3-70b-instruct", os.getenv("NVIDIA_API_KEY")),
    ("OpenRouter", "https://openrouter.ai/api/v1/chat/completions", "meta-llama/llama-3.3-70b-instruct:free", os.getenv("OPENROUTER_API_KEY")),
]


def load_daily_state():
    if os.path.exists(STATE_PATH):
        try:
            with open(STATE_PATH, "r", encoding="utf-8") as f:
                data = json.load(f)
                if isinstance(data, dict):
                    return data
        except Exception:
            pass
    return {"edited_videos": {}, "daily_counts": {}}


def save_daily_state(st):
    with open(STATE_PATH, "w", encoding="utf-8") as f:
        json.dump(st, f, ensure_ascii=False, indent=2)


def fetch_transcript_excerpt(video_id):
    if not YouTubeTranscriptApi:
        return ""
    try:
        items = YouTubeTranscriptApi.get_transcript(video_id, languages=["hi", "en"])
        return " ".join(x.get("text", "") for x in items)[:1500]
    except Exception:
        return ""


def trim_tags_to_youtube_limit(tags, max_total_chars=450, max_count=15):
    clean = []
    total = 0
    for t in tags or []:
        t_str = str(t).strip()[:30]
        if not t_str or t_str in clean:
            continue
        if total + len(t_str) + 2 > max_total_chars or len(clean) >= max_count:
            break
        clean.append(t_str)
        total += len(t_str) + 2
    return clean


def extract_json_object(raw_text):
    m = re.search(r"\{[\s\S]*\}", raw_text or "")
    if not m:
        raise ValueError("AI response did not contain a valid JSON object")
    return json.loads(m.group(0))


def ask_master_ai(prompt):
    for name, url, model, key in PROVIDERS:
        if not key:
            continue
        try:
            r = requests.post(
                url,
                headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"},
                json={"model": model, "messages": [{"role": "user", "content": prompt}], "temperature": 0.6},
                timeout=45,
            )
            r.raise_for_status()
            print(f"[Master Manager] Used {name} ({model})")
            return r.json()["choices"][0]["message"]["content"]
        except Exception as e:
            print(f"[Fallback] {name} failed: {e}")
    raise RuntimeError("No active AI provider succeeded.")


def get_youtube_service():
    creds = Credentials(
        token=None,
        refresh_token=os.environ["YT_REFRESH_TOKEN"],
        token_uri="https://oauth2.googleapis.com/token",
        client_id=os.environ["YT_CLIENT_ID"],
        client_secret=os.environ["YT_CLIENT_SECRET"],
        scopes=["https://www.googleapis.com/auth/youtube.force-ssl"],
    )
    return build("youtube", "v3", credentials=creds)


def send_telegram_alert(message_text):
    bot_token = (os.getenv("TELEGRAM_BOT_TOKEN") or "").strip()
    chat_id = (os.getenv("TELEGRAM_CHAT_ID") or "").strip()
    if not bot_token or not chat_id:
        return False
    try:
        r = requests.post(
            f"https://api.telegram.org/bot{bot_token}/sendMessage",
            json={"chat_id": chat_id, "text": str(message_text)[:3900], "disable_web_page_preview": True},
            timeout=15,
        )
        return r.ok
    except Exception as e:
        print(f"[Telegram Skip] {e}")
        return False


def main():
    yt = get_youtube_service()
    auto_pilot = os.getenv("AUTO_PILOT_MODE", "false").lower() == "true"
    daily_cap = max(1, int(os.getenv("DAILY_SAFE_CAP", "4")))
    today_key = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d")
    now_utc = datetime.datetime.now(datetime.timezone.utc)
    daily_state = load_daily_state()
    edited_today = int(daily_state["daily_counts"].get(today_key, 0))

    ch = yt.channels().list(part="contentDetails", mine=True).execute()
    if not ch.get("items"):
        raise RuntimeError("No YouTube channel found for the OAuth credentials.")
    uploads_id = ch["items"][0]["contentDetails"]["relatedPlaylists"]["uploads"]
    pl_items = yt.playlistItems().list(part="snippet", playlistId=uploads_id, maxResults=15).execute().get("items", [])
    vid_ids = [it["snippet"]["resourceId"]["videoId"] for it in pl_items if it.get("snippet", {}).get("resourceId", {}).get("videoId")]
    if not vid_ids:
        print("No uploaded videos found.")
        return

    # Fetch full video details so categoryId, tags, statistics, and publishedAt are preserved accurately
    videos = yt.videos().list(part="snippet,statistics", id=",".join(vid_ids[:50])).execute().get("items", [])
    avg_views = sum(int(v.get("statistics", {}).get("viewCount", 0)) for v in videos) / max(1, len(videos))

    report, updated = [], 0
    for v in videos:
        vid_id = v["id"]
        sn = v.get("snippet", {})
        title = sn.get("title", "")
        desc = sn.get("description", "")
        tags = sn.get("tags", [])
        category_id = sn.get("categoryId", "27")
        views = int(v.get("statistics", {}).get("viewCount", 0))
        pub_raw = sn.get("publishedAt", "")
        try:
            pub_dt = datetime.datetime.fromisoformat(pub_raw.replace("Z", "+00:00"))
            age_hrs = (now_utc - pub_dt).total_seconds() / 3600.0
        except Exception:
            age_hrs = 72.0

        # Protect <24h videos, 14-day cooldown videos, and top performers
        last_edit_iso = daily_state["edited_videos"].get(vid_id)
        if last_edit_iso:
            try:
                days_since = (now_utc - datetime.datetime.fromisoformat(last_edit_iso)).total_seconds() / 86400.0
                if days_since < 14:
                    continue
            except Exception:
                pass
        if age_hrs < 24:
            continue
        if views >= avg_views * 1.15 and len(title) >= 35 and len(desc) >= 150 and len(tags) >= 5:
            continue

        if len(desc) < 150 or len(title) < 35 or len(tags) < 5:
            transcript_hint = fetch_transcript_excerpt(vid_id)
            suggestion = ask_master_ai(
                f"Optimize this YouTube video in Hindi/Hinglish STRICT JSON ONLY (keys: title, description, tags). "
                f"Title rule: punchy high-CTR (45-85 chars), add max 1 sharp contextual symbol ONLY when high-impact/investigative (e.g. 🔍, ⚠️, 📜, ⚡, ⚔️) — NEVER smiley emojis or markdown **. "
                f"Description rule: clean scannable YouTube sections using UI symbols (🔍 Hook, 📌 Key Points, 📜 Proof/Sources, ⏱️ Chapters 00:00, 🔔 Subscribe, 4 #hashtags) — ZERO markdown **. "
                f"Title: {title} | Desc: {desc[:500]} | Transcript: {transcript_hint}"
            )
            report.append({"videoId": vid_id, "oldTitle": title, "aiSuggestion": suggestion})
            if auto_pilot and (edited_today + updated) < daily_cap:
                try:
                    parsed = extract_json_object(suggestion)
                    new_title = str(parsed.get("title") or title).strip()[:98]
                    new_desc = str(parsed.get("description") or desc).strip()[:4800]
                    new_tags = trim_tags_to_youtube_limit(parsed.get("tags") or tags)
                    yt.videos().update(
                        part="snippet",
                        body={
                            "id": vid_id,
                            "snippet": {
                                "title": new_title,
                                "description": new_desc,
                                "tags": new_tags,
                                "categoryId": category_id,
                            },
                        },
                    ).execute()
                    updated += 1
                    daily_state["edited_videos"][vid_id] = now_utc.isoformat()
                    daily_state["daily_counts"][today_key] = edited_today + updated
                except Exception as up_err:
                    print(f"[Safe Skip] {vid_id}: {up_err}")

    save_daily_state(daily_state)
    with open("ssiro_audit_report.json", "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=2)
    summary_msg = (
        f"📊 SSIRO YT OS 24x7 रिपोर्ट ({today_key})\n"
        f"• कमज़ोर SEO वीडियो मिले: {len(report)}\n"
        f"• आज ऑटो-अपडेट किए गए: {updated} (कुल {edited_today + updated}/{daily_cap})\n"
        + ("\n".join(f"  - {r['oldTitle'][:50]}" for r in report[:5]) if report else "✅ चैनल के सभी ताज़ा वीडियो अच्छी स्थिति में हैं!")
    )
    if report or updated:
        send_telegram_alert(summary_msg)
    print(f"Audit complete. Flagged {len(report)} videos, Auto-Updated {updated} (Today total: {edited_today + updated}/{daily_cap}).")


if __name__ == "__main__":
    main()
