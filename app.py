import re
import xml.etree.ElementTree as ET
import urllib.request
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

def parse_release_notes():
    req = urllib.request.Request(
        FEED_URL, 
        headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'}
    )
    with urllib.request.urlopen(req, timeout=10) as response:
        xml_data = response.read()
    
    root = ET.fromstring(xml_data)
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    
    entries = []
    for entry in root.findall('atom:entry', ns):
        title_el = entry.find('atom:title', ns)
        date_str = title_el.text if title_el is not None else "Unknown Date"
        
        link_el = entry.find('atom:link', ns)
        link_url = ""
        if link_el is not None:
            link_url = link_el.attrib.get('href', '')
        
        content_el = entry.find('atom:content', ns)
        html_content = content_el.text if content_el is not None else ""
        
        updates = []
        # Find all <h3>[Type]</h3> followed by the update content
        pattern = re.compile(r'<h3>(.*?)</h3>(.*?)(?=<h3>|$)', re.DOTALL | re.IGNORECASE)
        matches = pattern.findall(html_content)
        
        for match in matches:
            update_type = match[0].strip()
            update_html = match[1].strip()
            
            # Strip tags for plain text (for tweeting/sharing)
            clean_html = re.sub(r'<(script|style).*?>.*?</\1>', '', update_html, flags=re.DOTALL | re.IGNORECASE)
            plain_text = re.sub(r'<[^>]+>', '', clean_html)
            # Normalize whitespace
            plain_text = re.sub(r'\s+', ' ', plain_text).strip()
            
            updates.append({
                'type': update_type,
                'html': update_html,
                'text': plain_text
            })
            
        # In case the feed entry is not structured with <h3> elements
        if not updates and html_content.strip():
            plain_text = re.sub(r'<[^>]+>', '', html_content)
            plain_text = re.sub(r'\s+', ' ', plain_text).strip()
            updates.append({
                'type': 'Update',
                'html': html_content,
                'text': plain_text
            })
            
        entries.append({
            'date': date_str,
            'link': link_url,
            'updates': updates
        })
        
    return entries

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    try:
        releases = parse_release_notes()
        return jsonify({
            'success': True,
            'data': releases
        })
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

if __name__ == '__main__':
    app.run(debug=True, port=5000)
