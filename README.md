# BigQuery Release Notes Insights Hub

A beautiful, premium web application built using **Python Flask** and **plain vanilla HTML, CSS, and JavaScript**. The application fetches the official BigQuery Release Notes feed, structures multiple multi-topic updates into distinct items, offers search and categorization features, and provides a custom composer to edit and share updates on X (formerly Twitter) under X's character limit.

## 🚀 Features

- **Live RSS Fetching**: Dynamically fetches the BigQuery release notes XML stream from `docs.cloud.google.com/feeds/bigquery-release-notes.xml`.
- **Intelligent parsing**: Breaks down daily multiple-update content logs into separate cards tagged by categories like **Feature**, **Announcement**, **Change**, **Issue**, and **Breaking**.
- **Metrics Dashboard**: Visual stats tallying the frequency of each update type. Clicking a metric card filters the feed instantly.
- **Dynamic Search & Filtering**: Real-time content matching and category pills for instant lookups.
- **Interactive Tweet Composer**:
  - Automatically loads the update content into an interactive draft mockup.
  - Live character ring visualization tracking the 280-character limit.
  - Quick action to auto-truncate text to the character limit with trailing ellipsis (`...`).
  - Helper toggles to toggle hashtags (`#BigQuery #GoogleCloud`) or rotate emojis.
  - Click to publish via standard X/Twitter web sharing intents.
- **Server Caching**: Implements a 1-hour cache on fetched RSS XML to optimize network payloads, while offering a manual **Refresh button** (with spinner loading status) to bypass cache on-demand.
- **Rich Aesthetics**: A modern dark-mode interface utilizing neon backdrop gradient filters, responsive flex systems, and SVG inline icons.

---

## 🛠️ Getting Started

### 1. Prerequisites
Ensure you have Python 3.8+ installed.

### 2. Run the App
Launch the Flask development server:
```powershell
python app.py
```

### 3. Open in Browser
Visit the app in your local browser at:
`http://127.0.0.1:5000`

---

## 📂 File Structure
- `app.py`: Main Flask server with RSS parser, clean plain-text stripper, and server cache rules.
- `requirements.txt`: Python package requirements.
- `templates/index.html`: Base web structure featuring dashboard metrics, search toolbar, cards container, and Tweet Composer modal.
- `static/css/style.css`: Design layout styling (animations, themes, glassmorphism, responsive grid).
- `static/js/main.js`: Main client script executing APIs, searches, filters, composer state, and notifications.
