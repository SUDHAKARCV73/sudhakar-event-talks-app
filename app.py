import os
import re
import html
import time
import urllib.request
import xml.etree.ElementTree as ET
from flask import Flask, render_template, jsonify, request

app = Flask(__name__)

# Global cache for release notes
# Structure: { "timestamp": float, "data": dict }
FEED_CACHE = {
    "timestamp": 0,
    "data": None
}
CACHE_DURATION = 3600  # 1 hour in seconds
FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

def clean_html_to_text(html_content):
    """
    Converts HTML content into clean plain text for sharing.
    Replaces common tags with clean formats and strips others.
    """
    # Replace inline code tags with markdown code backticks
    text = re.sub(r'<code>(.*?)</code>', r'`\1`', html_content)
    # Replace bold tags
    text = re.sub(r'<strong>(.*?)</strong>', r'\1', text)
    text = re.sub(r'<b>(.*?)</b>', r'\1', text)
    # Convert absolute/relative links into "Text (URL)" format
    text = re.sub(r'<a[^>]*href=["\'](.*?)["\'][^>]*>(.*?)</a>', r'\2 (\1)', text)
    # Remove all other HTML tags
    text = re.sub(r'<[^>]+>', '', text)
    # Unescape HTML entities (e.g., &amp; -> &, &lt; -> <)
    text = html.unescape(text)
    # Clean up whitespace
    text = re.sub(r'\s+', ' ', text).strip()
    return text

def parse_entry_content(content_html):
    """
    Parses the HTML content of an entry to split it into categorized sub-updates.
    Returns a list of dicts: [{'category': str, 'html': str, 'text': str}]
    """
    if not content_html:
        return []
    
    # Split content by <h3> headers to capture different sections in the same day
    parts = re.split(r'(<h3>.*?</h3>)', content_html)
    
    items = []
    
    # If there is content before the first h3, label it as General
    first_part = parts[0].strip()
    if first_part:
        items.append({
            'category': 'General',
            'html': first_part,
            'text': clean_html_to_text(first_part)
        })
        
    for i in range(1, len(parts), 2):
        h3_tag = parts[i]
        content_part = parts[i+1] if i+1 < len(parts) else ""
        
        # Extract category name from <h3>Category</h3>
        category_match = re.search(r'<h3>(.*?)</h3>', h3_tag)
        category = category_match.group(1).strip() if category_match else "General"
        
        items.append({
            'category': category,
            'html': content_part.strip(),
            'text': clean_html_to_text(content_part.strip())
        })
        
    return items

def fetch_and_parse_feed():
    """
    Fetches the Atom feed from Google Cloud and parses it.
    """
    req = urllib.request.Request(
        FEED_URL, 
        headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'}
    )
    
    with urllib.request.urlopen(req, timeout=15) as response:
        xml_data = response.read()
        
    root = ET.fromstring(xml_data)
    
    # Atom namespaces
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    
    feed_title_elem = root.find('atom:title', ns)
    feed_title = feed_title_elem.text if feed_title_elem is not None else "BigQuery Release Notes"
    
    feed_updated_elem = root.find('atom:updated', ns)
    feed_updated = feed_updated_elem.text if feed_updated_elem is not None else ""
    
    entries = []
    for entry in root.findall('atom:entry', ns):
        title_elem = entry.find('atom:title', ns)
        date_str = title_elem.text if title_elem is not None else "Unknown Date"
        
        entry_id_elem = entry.find('atom:id', ns)
        entry_id = entry_id_elem.text if entry_id_elem is not None else ""
        
        updated_elem = entry.find('atom:updated', ns)
        updated_str = updated_elem.text if updated_elem is not None else ""
        
        # Look for alternate link first
        link_elem = entry.find("atom:link[@rel='alternate']", ns)
        if link_elem is None:
            link_elem = entry.find("atom:link", ns)
            
        link_href = link_elem.get('href') if link_elem is not None else ""
        
        content_elem = entry.find('atom:content', ns)
        content_html = content_elem.text if content_elem is not None else ""
        
        updates = parse_entry_content(content_html)
        
        entries.append({
            'date': date_str,
            'id': entry_id,
            'updated': updated_str,
            'link': link_href,
            'updates': updates
        })
        
    return {
        'feed_title': feed_title,
        'last_updated': feed_updated,
        'entries': entries
    }

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    global FEED_CACHE
    
    # Check if we should bypass cache
    bypass_cache = request.args.get('refresh', 'false').lower() == 'true'
    current_time = time.time()
    
    if bypass_cache or not FEED_CACHE["data"] or (current_time - FEED_CACHE["timestamp"] > CACHE_DURATION):
        try:
            parsed_data = fetch_and_parse_feed()
            FEED_CACHE["data"] = parsed_data
            FEED_CACHE["timestamp"] = current_time
            return jsonify({
                "status": "success",
                "source": "network",
                "data": parsed_data
            })
        except Exception as e:
            # If fetch fails but we have cached data, fall back to cache
            if FEED_CACHE["data"]:
                return jsonify({
                    "status": "warning",
                    "message": f"Network fetch failed, serving stale cache. Error: {str(e)}",
                    "source": "cache_fallback",
                    "data": FEED_CACHE["data"]
                })
            else:
                return jsonify({
                    "status": "error",
                    "message": f"Failed to fetch release notes: {str(e)}",
                    "source": "error"
                }), 500
    else:
        return jsonify({
            "status": "success",
            "source": "cache",
            "data": FEED_CACHE["data"]
        })

if __name__ == '__main__':
    app.run(debug=True, port=5000)
