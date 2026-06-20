# BigQuery Release Notes Insights Hub

A modern, high-performance web dashboard that parses, displays, and publishes official Google Cloud BigQuery release updates to social media. Built using **Python Flask** and **Vanilla HTML/CSS/JavaScript**, this application transforms daily updates into structured, searchable cards with a built-in mock Tweet Composer.

---

## 🌟 Key Features

*   **Live RSS Fetching & In-Memory Caching**: Dynamically streams XML from Google's CDN, caching it in-memory for 1 hour to prevent API throttling and ensure fast loads.
*   **Intelligent Section Parsing**: Automatically splits combined daily release logs into separate, isolated updates based on header dividers.
*   **Category Classification**: Tags and visualizes updates with semantic colors based on type: `Feature`, `Announcement`, `Change`, `Issue`, or `Breaking`.
*   **Interactive Metrics Dashboard**: Clickable metrics cards instantly filter updates by category.
*   **Real-time Search & Filter Pills**: Multi-option filtering with real-time text matching, instant sorting, and debounced typing inputs to keep search performance smooth.
*   **Social Tweet Composer & Optimization**:
    *   Pre-composed templates that structure updates with custom emojis.
    *   Real-time character count tracking with circular SVG progress rings.
    *   One-click **Auto-Truncate** to shrink updates cleanly to X/Twitter's 280-character limit.
    *   Helper buttons to cycle emojis and toggle tags (`#BigQuery #GoogleCloud`).
    *   Web Intent Integration to compose and post directly to X.
*   **Premium Visuals & Interactions**: Fluid animations, subtle glassmorphic textures, customized typography (`Inter` & `Outfit`), and a responsive grid layout.

---

## 🏗️ Architecture Flow

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Frontend as Browser UI (main.js)
    participant Backend as Flask App (app.py)
    participant Google as Google Cloud Feed (XML)
    
    User->>Frontend: Clicks "Refresh"
    Frontend->>Frontend: Sets loading states
    Frontend->>Backend: HTTP GET /api/releases?refresh=true
    Backend->>Google: Fetch RSS Atom Feed
    Google-->>Backend: XML Response Stream
    Backend->>Backend: Parse with ElementTree & split updates
    Backend->>Backend: Update in-memory cache
    Backend-->>Frontend: 200 OK (JSON Payload)
    Frontend->>Frontend: Compute stats & render cards
    Frontend-->>User: Update complete, display success toast
```

---

## 📁 File Structure

```text
bq-releases-notes/
├── app.py                # Main Flask server, RSS XML fetcher, and memory cache system
├── requirements.txt      # Python package dependencies
├── templates/
│   └── index.html        # Dashboard core structure and Modal HTML
└── static/
    ├── css/
    │   └── style.css     # Premium styling, variables, glassmorphism, and responsive grids
    └── js/
        └── main.js       # Client state machine, debounced search, composition logic, and UI bindings
```

---

## 🚀 Getting Started

### 1. Prerequisites
Ensure you have Python 3.8+ installed.

### 2. Installation
Clone the repository and install the dependencies:
```bash
pip install -r requirements.txt
```

### 3. Running the Server
Run the Flask development server:
```bash
python app.py
```
By default, the application runs on [http://127.0.0.1:5000](http://127.0.0.1:5000).

---

## 🛠️ How to Use

### 🔍 Search & Filtering
*   Type keywords into the search bar at the top to filter cards dynamically by date, tag, or content snippet.
*   Click any of the **Category Pills** (e.g., *Breaking*, *Features*) or click a **Metric Card** in the header to filter to that category.
*   Use the sort selector to toggle between newest and oldest updates.

### 🐦 Tweeting Updates
1.  Locate the update card you wish to share and click **Tweet Update**.
2.  The **Draft Tweet** modal opens with a pre-configured template.
3.  Use the helper buttons:
    *   **Auto-Truncate**: Automatically shrinks the description to fit under the 280-character limit.
    *   **#Hashtags**: Add or remove `#BigQuery #GoogleCloud`.
    *   **Emoji**: Cycle through relevant header emojis.
4.  Verify character status (indicated by the color-changing SVG circular progress ring).
5.  Click **Post to X** to open the Twitter share screen, or click **Copy Text** to save it to your clipboard.
