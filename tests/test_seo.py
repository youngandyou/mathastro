import json
import tempfile
import unittest
from pathlib import Path
from xml.etree import ElementTree as ET

from scripts import seo


class SeoTest(unittest.TestCase):
    base = "https://youngandyou.github.io/mathastro/"

    def test_post(self):
        page = seo.Page("""<html lang="ko"><head>
            <title>Graphs &amp; Trees – MathAstro</title>
            <meta name="author" content="Writer">
            <meta name="description" content="A &lt;/script&gt; example">
            </head><body><div class="quarto-category">Math &gt; Graphs</div>
            <p class="date">2026년 9월 2일</p><main></main></body></html>""")
        path = "posts/Graph Theory/index.html"
        url = seo.public_url(self.base + path)
        self.assertEqual(url, self.base + "posts/Graph%20Theory/")
        tags = seo.metadata(page, self.base, path, url, Path(path))
        self.assertEqual(tags.count("</script>"), 1)
        data = json.loads(tags.split('type="application/ld+json">')[1].split("</script>")[0])
        self.assertEqual(data["@type"], "BlogPosting")
        self.assertEqual(data["headline"], "Graphs & Trees")
        self.assertEqual(data["datePublished"], "2026-09-02")
        self.assertEqual(data["articleSection"], ["Math > Graphs"])
        self.assertEqual(data["author"][0]["name"], "Writer")
        self.assertEqual(data["description"], "A </script> example")

    def test_incremental_sitemap(self):
        with tempfile.TemporaryDirectory() as folder:
            file = Path(folder) / "sitemap.xml"
            paths = ["", "admin/", "firebase/ADMIN.html", "posts/A%20B/",
                     "posts/A B/index.html", "index.html", "admin/index.html"]
            entries = "".join(f"<url><loc>{self.base}{path}</loc></url>" for path in paths)
            file.write_text(f'<urlset xmlns="{seo.NS}">{entries}</urlset>')
            seo.update_sitemap(file, self.base)
            urls = [node.text for node in ET.parse(file).iter(f"{{{seo.NS}}}loc")]
            self.assertCountEqual(urls, [self.base, self.base + "posts/A%20B/"])
