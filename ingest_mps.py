
import os
import sys
import hashlib
from urllib.parse import urljoin, urlparse, urldefrag

import requests
import mysql.connector
from mysql.connector import Error
from bs4 import BeautifulSoup


# =====================================================
# CONFIGURATION
# =====================================================


START_URL = "https://www.mpsomaha.org/"

ALLOWED_DOMAIN = "mpsomaha.org"

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/130.0.0.0 Safari/537.36"
    ),
    "Accept": (
        "text/html,application/xhtml+xml,"
        "application/xml;q=0.9,*/*;q=0.8"
    ),
    "Accept-Language": "en-US,en;q=0.9",
}

DB_CONFIG = {
    "host": os.getenv("MPS_DB_HOST", "localhost"),
    "user": os.getenv("MPS_DB_USER", ""),
    "password": os.getenv("MPS_DB_PASSWORD", ""),
    "database": "mps_information_tree",
    "port": int(os.getenv("MPS_DB_PORT", "3306")),
    "connection_timeout": 10,
}


# =====================================================
# DATABASE CONNECTION
# =====================================================

def get_connection():
    """Connect to the local MPS MySQL database."""

    if not DB_CONFIG["user"] or not DB_CONFIG["password"]:
        raise ValueError(
            "Missing MPS_DB_USER or MPS_DB_PASSWORD. "
            "Set your database environment variables first."
        )

    return mysql.connector.connect(**DB_CONFIG)


def get_site_id():
    """Find the district site ID instead of assuming it is 1."""

    connection = get_connection()

    try:
        cursor = connection.cursor()

        cursor.execute("""
            SELECT site_id
            FROM source_sites
            WHERE base_url = %s
              AND site_type = 'district'
              AND is_active = TRUE
        """, ("https://www.mpsomaha.org/",))

        rows = cursor.fetchall()
        cursor.close()

        if not rows:
            raise ValueError(
                "The active Millard Public Schools site "
                "was not found in source_sites."
            )

        if len(rows) > 1:
            raise ValueError(
                "Multiple matching district records found. "
                "Please check source_sites."
            )

        return rows[0][0]

    finally:
        connection.close()


# =====================================================
# RESOURCE CLASSIFICATION
# =====================================================

def classify_resource(url):
    """Return a resource type allowed by the MySQL schema."""

    path = urlparse(url).path.lower()

    if path.endswith(".pdf"):
        return "pdf"

    if path.endswith((".doc", ".docx", ".odt")):
        return "document"

    if path.endswith((".xls", ".xlsx", ".csv")):
        return "spreadsheet"

    if path.endswith((".html", ".htm")):
        return "webpage"

    if "form" in path:
        return "form"

    # Treat extensionless URLs as webpages.
    if not path.split("/")[-1].count("."):
        return "webpage"

    return "other"


# =====================================================
# URL VALIDATION
# =====================================================

def is_allowed_mps_url(url):
    """Allow only HTTP(S) URLs on the MPS domain or subdomains."""

    parsed = urlparse(url)
    host = (parsed.hostname or "").lower()

    return (
        parsed.scheme in ("http", "https")
        and (
            host == ALLOWED_DOMAIN
            or host.endswith("." + ALLOWED_DOMAIN)
        )
    )


# =====================================================
# DISCOVER LINKS
# =====================================================

def discover_links(page_url):
    """Retrieve one HTML page and collect its direct links."""

    print(f"Fetching page: {page_url}", flush=True)

    response = requests.get(
        page_url,
        headers=HEADERS,
        timeout=20,
    )

    response.raise_for_status()

    content_type = response.headers.get(
        "Content-Type", ""
    ).lower()

    if "html" not in content_type:
        raise ValueError(
            "Expected an HTML page, but received "
            f"Content-Type: {content_type}"
        )

    soup = BeautifulSoup(response.text, "html.parser")
    discovered = {}

    for link in soup.find_all("a", href=True):
        url = urljoin(page_url, link["href"])
        url, _ = urldefrag(url)

        if not is_allowed_mps_url(url):
            continue

        # Ignore links with no visible title.
        title = link.get_text(" ", strip=True)

        if not title:
            continue

        # Identical URLs on this page are collected once.
        discovered[url] = {
            "title": title[:300],
            "resource_type": classify_resource(url),
        }

    return discovered


# =====================================================
# SAVE RESOURCES
# =====================================================

def save_resources(resources, site_id):
    """Insert discovered resources, updating existing URL hashes."""

    if not resources:
        print("No resources to save.", flush=True)
        return

    connection = get_connection()

    try:
        cursor = connection.cursor()

        sql = """
            INSERT INTO resources (
                site_id,
                title,
                resource_type,
                resource_url,
                url_hash,
                approval_status,
                is_active
            )
            VALUES (%s, %s, %s, %s, %s, 'pending', TRUE)
            ON DUPLICATE KEY UPDATE
                title = VALUES(title),
                resource_type = VALUES(resource_type),
                site_id = VALUES(site_id)
        """

        rows = []

        for url, info in resources.items():
            # SHA-256 hash used by the unique url_hash index.
            url_hash = hashlib.sha256(
                url.encode("utf-8")
            ).hexdigest()

            rows.append((
                site_id,
                info["title"],
                info["resource_type"],
                url,
                url_hash,
            ))

        cursor.executemany(sql, rows)
        connection.commit()

        print(
            f"Successfully processed {len(rows)} resource links.",
            flush=True
        )

    except Exception:
        connection.rollback()
        raise

    finally:
        connection.close()


# =====================================================
# MAIN PROGRAM
# =====================================================

def main():
    print("MPS Information Tree crawler starting.", flush=True)

    # Confirm the database works before requesting the website.
    site_id = get_site_id()
    print(f"Using source site ID: {site_id}", flush=True)

    resources = discover_links(START_URL)

    print(
        f"\nDiscovered {len(resources)} unique links.\n",
        flush=True
    )

    # Preview a maximum of 10 links.
    for url, info in list(resources.items())[:10]:
        print(f"Title: {info['title']}")
        print(f"Type:  {info['resource_type']}")
        print(f"URL:   {url}")
        print("-" * 60)

    if not resources:
        print(
            "No links discovered. Skipping database insert.",
            flush=True
        )
        return

    # Save only after discovery completes successfully.
    save_resources(resources, site_id)

    print("Crawler finished.", flush=True)


if __name__ == "__main__":
    try:
        main()
    except (Error, requests.RequestException, ValueError) as error:
        print(
            f"\nCrawler failed: {type(error).__name__}: {error}",
            file=sys.stderr,
            flush=True
        )
        sys.exit(1)
