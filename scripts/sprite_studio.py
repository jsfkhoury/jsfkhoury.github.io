"""Local, pinned Three.js studio used only to bake browser-ready art assets."""
import base64
from contextlib import contextmanager
import hashlib
import io
import os
import tarfile
from urllib.request import urlopen

from playwright.sync_api import sync_playwright

THREE = "https://registry.npmjs.org/three/-/three-0.170.0.tgz"
INTEGRITY = "FQK+LEpYc0fBD+J8g6oSEyyNzjp+Q7Ks1C568WWaoMRLW+TkNNWmenWeGgJjV105Gd+p/2ql1ZcjYvNiPZBhuQ=="


@contextmanager
def studio(html, *, modules=()):
    local_modules = {module.name: module for module in modules}
    with urlopen(THREE, timeout=30) as response:
        archive = response.read()
    if hashlib.sha512(archive).digest() != base64.b64decode(INTEGRITY):
        raise ValueError("Unexpected Three.js archive")
    with tarfile.open(fileobj=io.BytesIO(archive)) as lib, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROME_PATH"),
                                     args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        page = browser.new_page()

        def serve(route):
            path = route.request.url.removeprefix("http://sprite-studio.test/")
            if not path:
                route.fulfill(path=html, content_type="text/html")
            elif path in local_modules:
                route.fulfill(path=local_modules[path], content_type="application/javascript")
            elif path.startswith("three/") and path.endswith(".js"):
                route.fulfill(body=lib.extractfile("package/" + path[6:]).read(),
                              content_type="application/javascript")
            else:
                route.abort()

        page.route("**/*", serve)
        try:
            page.goto("http://sprite-studio.test/")
            yield page
        finally:
            browser.close()
