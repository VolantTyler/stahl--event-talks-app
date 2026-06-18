from flask import Flask, jsonify, render_template
import urllib.request
import xml.etree.ElementTree as ET
import re
from datetime import datetime

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
ATOM_NS = "http://www.w3.org/2005/Atom"


def strip_html(html_text):
    """Strip HTML tags to get plain text for tweet preview."""
    clean = re.sub(r"<[^>]+>", " ", html_text)
    clean = re.sub(r"\s+", " ", clean).strip()
    return clean


def extract_categories(html_content):
    """Extract category headings (h3 tags) from HTML content."""
    categories = re.findall(r"<h3[^>]*>(.*?)</h3>", html_content, re.IGNORECASE)
    return list(set(categories))


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/releases")
def get_releases():
    try:
        req = urllib.request.Request(
            FEED_URL,
            headers={
                "User-Agent": "Mozilla/5.0 (compatible; BQ-Release-Notes-App/1.0)"
            },
        )
        with urllib.request.urlopen(req, timeout=15) as response:
            xml_data = response.read()

        root = ET.fromstring(xml_data)
        entries = []

        for entry in root.findall(f"{{{ATOM_NS}}}entry"):
            title_el = entry.find(f"{{{ATOM_NS}}}title")
            id_el = entry.find(f"{{{ATOM_NS}}}id")
            updated_el = entry.find(f"{{{ATOM_NS}}}updated")
            content_el = entry.find(f"{{{ATOM_NS}}}content")
            link_el = entry.find(f"{{{ATOM_NS}}}link[@rel='alternate']")

            title = title_el.text if title_el is not None else "Unknown Date"
            entry_id = id_el.text if id_el is not None else ""
            updated_str = updated_el.text if updated_el is not None else ""
            html_content = content_el.text if content_el is not None else ""
            link = link_el.get("href") if link_el is not None else ""

            # Parse updated date for display
            try:
                dt = datetime.fromisoformat(updated_str.replace("Z", "+00:00"))
                updated_display = dt.strftime("%B %d, %Y")
            except Exception:
                updated_display = updated_str

            plain_text = strip_html(html_content)
            categories = extract_categories(html_content)

            entries.append(
                {
                    "id": entry_id,
                    "title": title,
                    "updated": updated_display,
                    "updated_raw": updated_str,
                    "html_content": html_content,
                    "plain_text": plain_text[:280],
                    "link": link,
                    "categories": categories,
                }
            )

        return jsonify({"success": True, "entries": entries, "count": len(entries)})

    except Exception as e:
        return jsonify({"success": False, "error": str(e)}), 500


if __name__ == "__main__":
    app.run(debug=True, port=5000)
