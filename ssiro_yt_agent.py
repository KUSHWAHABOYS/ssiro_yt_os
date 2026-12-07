#!/usr/bin/env python3
"""SSIRO YT OS — 24/7 Autonomous YouTube Agent (GitHub Actions Worker)"""
import os, json, requests
from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build

PROVIDERS = [
    ("Gemini", "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", "gemini-2.0-flash", os.getenv("GEMINI_API_KEY")),
    ("Groq", "https://api.groq.com/openai/v1/chat/completions", "llama-3.3-70b-versatile", os.getenv("GROQ_API_KEY")),
    ("NVIDIA", "https://integrate.api.nvidia.com/v1/chat/completions", "meta/llama-3.3-70b-instruct", os.getenv("NVIDIA_API_KEY")),
    ("OpenRouter", "https://openrouter.ai/api/v1/chat/completions", "meta/llama-3.3-70b-instruct:free", os.getenv("OPENROUTER_API_KEY")),
]

def ask_master_ai(prompt):
    for name, url, model, key in PROVIDERS:
        if not key:
            continue
        try:
            r = requests.post(url, headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"},
                              json={"model": model, "messages": [{"role": "user", "content": prompt}], "temperature": 0.6}, timeout=45)
            r.raise_for_status()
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
        scopes=["https://www.googleapis.com/auth/youtube.force-ssl"]
    )
    return build("youtube", "v3", credentials=creds)

def main():
    yt = get_youtube_service()
    auto_pilot = os.getenv("AUTO_PILOT_MODE", "false").lower() == "true"
    safe_cap = int(os.getenv("DAILY_SAFE_CAP", "4"))
    ch = yt.channels().list(part="contentDetails", mine=True).execute()
    uploads_id = ch["items"][0]["contentDetails"]["relatedPlaylists"]["uploads"]
    items = yt.playlistItems().list(part="snippet", playlistId=uploads_id, maxResults=10).execute()["items"]
    report, updated = [], 0
    for it in items:
        vid_id = it["snippet"]["resourceId"]["videoId"]
        title = it["snippet"]["title"]
        desc = it["snippet"]["description"]
        if len(desc) < 120 or len(title) < 28:
            suggestion = ask_master_ai(
                f"Optimize this YouTube video in Hindi/Hinglish JSON (keys: title, description, tags). Title: {title} | Desc: {desc}"
            )
            report.append({"videoId": vid_id, "oldTitle": title, "aiSuggestion": suggestion})
            if auto_pilot and updated < safe_cap:
                try:
                    clean = suggestion.strip().removeprefix("```json").removesuffix("```").strip()
                    parsed = json.loads(clean)
                    yt.videos().update(part="snippet", body={"id": vid_id, "snippet": {
                        "title": parsed.get("title", title)[:98],
                        "description": parsed.get("description", desc),
                        "tags": parsed.get("tags", [])[:15],
                        "categoryId": it["snippet"].get("categoryId", "27")
                    }}).execute()
                    updated += 1
                except Exception as up_err:
                    print(f"[Safe Skip] {vid_id}: {up_err}")
    with open("ssiro_audit_report.json", "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=2)
    print(f"Audit complete. Flagged {len(report)} videos, Auto-Updated {updated}.")

if __name__ == "__main__":
    main()
