import json
import sys
from functools import partial
from urllib.parse import urlsplit

TIMEOUT_SECONDS = 8
MAX_HTML_CHARS = 1_000_000


def pin(url, addresses):
    from curl_cffi import CurlOpt
    from curl_cffi.requests import Session
    from scrapling.engines import static

    if not hasattr(static, "CurlSession"):
        raise RuntimeError("This Scrapling version cannot be pinned")
    target = urlsplit(url)
    port = target.port or (443 if target.scheme == "https" else 80)
    entry = f"{target.hostname}:{port}:{addresses}"
    static.CurlSession = partial(Session, curl_options={CurlOpt.RESOLVE: [entry]})


def read(url, addresses):
    from scrapling.fetchers import Fetcher

    pin(url, addresses)
    page = Fetcher.get(url, impersonate="chrome", timeout=TIMEOUT_SECONDS, retries=1, follow_redirects=False)
    headers = {str(key).lower(): str(value) for key, value in dict(page.headers or {}).items()}
    body = page.body
    html = body.decode(page.encoding or "utf-8", "replace") if isinstance(body, bytes) else str(body)
    return {
        "url": str(page.url),
        "status": int(page.status),
        "location": headers.get("location", ""),
        "contentType": headers.get("content-type", ""),
        "title": page.css("title::text").get() or "",
        "html": html[:MAX_HTML_CHARS],
    }


def main():
    if len(sys.argv) != 3:
        result = {"error": "Give one URL and its checked addresses"}
    else:
        try:
            result = read(sys.argv[1], sys.argv[2])
        except ImportError:
            result = {"error": "Scrapling is not installed"}
        except Exception as error:
            result = {"error": type(error).__name__}
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stdout.write(json.dumps(result, ensure_ascii=False))


main()
