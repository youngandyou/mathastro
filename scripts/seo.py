"""Add static search and sharing metadata to Quarto's rendered HTML."""

import json
import os
import xml.etree.ElementTree as ET
from datetime import datetime
from html import escape
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import quote, unquote, urljoin, urlsplit


SITE = "MathAstro"
INTERNAL = {"admin/index.html", "firebase/ADMIN.html"}
NS = "http://www.sitemaps.org/schemas/sitemap/0.9"


def public_url(url):
    # Directory URLs match Quarto canonical links, including GitHub Pages' prefix.
    if url.endswith("/index.html"):
        url = url[:-len("index.html")]
    return quote(url, safe=":/%")


class Page(HTMLParser):
    """Read Quarto metadata without reserializing the page, math or scripts."""

    def __init__(self, html):
        super().__init__()
        self.meta = {}
        self.authors = []
        self.sections = []
        self.images = []
        self.title = ""
        self.canonical = ""
        self.capture = None
        self.main = False
        self.feed(html.partition("</main>")[0])

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "html":
            self.lang = attrs.get("lang", "ko")
        elif tag == "meta":
            name = attrs.get("name")
            if name:
                self.meta[name] = attrs.get("content", "")
                if name == "author":
                    self.authors.append({"@type": "Person", "name": self.meta[name]})
        elif tag == "link" and attrs.get("rel") == "canonical":
            self.canonical = attrs["href"]
            self.canonical_tag = self.get_starttag_text()
        elif (tag == "title" or "quarto-category" in attrs.get("class", "").split()
              or (tag == "p" and not self.main and attrs.get("class") == "date")):
            self.capture = tag
            self.parts = []
        elif tag == "main":
            self.main = True
        elif self.main and tag == "img" and attrs.get("src"):
            self.images.append(attrs["src"])

    def handle_data(self, data):
        if self.capture:
            self.parts.append(data)

    def handle_endtag(self, tag):
        if tag == self.capture:
            self.capture = None
            value = "".join(self.parts).strip()
            if tag == "title":
                self.title = value.removesuffix(" – " + SITE)
            elif tag == "p":
                # Pandoc omits dcterms.date when the visible date is localized.
                if "dcterms.date" not in self.meta and self.lang == "ko":
                    try:
                        published = datetime.strptime(value, "%Y년 %m월 %d일")
                    except ValueError:
                        return  # A custom date format must not break the build.
                    self.meta["dcterms.date"] = published.date().isoformat()
            elif value:
                self.sections.append(value)


def metadata(page, base, path, url, file):
    if path in INTERNAL:
        return '<meta name="robots" content="noindex">'

    post = path.startswith("posts/")
    site = {"@type": "WebSite", "@id": base + "#website", "url": base,
            "name": SITE, "inLanguage": ["ko", "en"]}
    publisher = {"@type": "Organization", "name": SITE, "url": base}
    description = page.meta.get("description") or page.title
    data = {
        "@context": "https://schema.org",
        "@type": "AboutPage" if path == "about.html" else "WebPage",
        "name": page.title, "url": url, "description": description,
        "inLanguage": page.lang, "isPartOf": site, "publisher": publisher,
    }
    if path == "index.html":
        data = {"@context": "https://schema.org", **site,
                "description": description, "publisher": publisher}
    if post:
        data.update({"@type": "BlogPosting", "headline": page.title,
                     "mainEntityOfPage": url})
        if page.authors:
            data["author"] = page.authors
        if page.meta.get("dcterms.date"):
            data["datePublished"] = page.meta["dcterms.date"]
        if page.sections:
            data["articleSection"] = page.sections

    social = {
        "og:site_name": SITE, "og:title": page.title + " – " + SITE,
        "og:url": url, "og:description": description,
        "og:type": "article" if post else "website",
        "og:locale": "ko_KR" if page.lang == "ko" else "en_US",
    }
    if post:
        for src in page.images:
            image = urlsplit(src)
            local = Path(unquote(image.path))
            if (not image.scheme and not image.netloc and not local.is_absolute()
                    and local.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"}
                    and (file.parent / local).is_file()):
                social["og:image"] = data["image"] = urljoin(url, quote(image.path, safe="/%"))
                break

    tags = [f'<meta property="{key}" content="{escape(value)}">' for key, value in social.items()]
    if not page.meta.get("description"):
        tags.append(f'<meta name="description" content="{escape(description)}">')
    # A literal closing script tag in a title must never terminate the JSON block.
    payload = json.dumps(data, ensure_ascii=False).replace("<", r"\u003c")
    tags.append(f'<script type="application/ld+json">{payload}</script>')
    return "\n".join(tags)


def update_sitemap(file, base):
    ET.register_namespace("", NS)
    tree = ET.parse(file)
    root = tree.getroot()
    excluded = {public_url(base + name) for name in INTERNAL}
    seen = set()
    # Partial renders can add index.html alongside an existing directory URL.
    for item in reversed(list(root)):
        loc = item.find(f"{{{NS}}}loc")
        url = public_url(loc.text)
        if url in seen or url in excluded:
            root.remove(item)
        else:
            loc.text = url
            seen.add(url)
    tree.write(file, encoding="utf-8", xml_declaration=True)


def main():
    output = Path(os.environ["QUARTO_PROJECT_OUTPUT_DIR"]).resolve()
    files = os.environ["QUARTO_PROJECT_OUTPUT_FILES"].splitlines()
    # Quarto generates this from website.site-url, even on partial renders.
    robots = (output / "robots.txt").read_text(encoding="utf-8")
    base = next(line.split(None, 1)[1].removesuffix("sitemap.xml")
                for line in robots.splitlines() if line.startswith("Sitemap:"))
    for name in files:
        file = Path(name).resolve()
        if file.suffix != ".html":
            continue
        path = file.relative_to(output).as_posix()
        html = file.read_text(encoding="utf-8")
        if "</head>" not in html:  # Quarto writes empty HTML stubs for drafts.
            continue
        page = Page(html)
        url = public_url(base + path)
        if not page.canonical or public_url(page.canonical) != url:
            raise ValueError(f"Unexpected canonical URL for {path}: {page.canonical}")
        head = f'<link rel="canonical" href="{url}">\n' + metadata(page, base, path, url, file)
        file.write_text(html.replace(page.canonical_tag, head, 1), encoding="utf-8")
    update_sitemap(output / "sitemap.xml", base)


if __name__ == "__main__":
    main()
