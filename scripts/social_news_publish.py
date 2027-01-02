"""Publish newly public Tangren Daily articles using each destination's own API."""
import time
import io
import re
import json
import subprocess
from pathlib import Path
import os
from datetime import datetime, timedelta, timezone
from urllib.parse import urljoin, urlparse

import requests
from PIL import Image, ImageOps

SITE = "https://trrb.net"
X = "https://api.x.com/2"
FB = "https://graph.facebook.com/v27.0"
ENV = os.environ


class ProviderError(RuntimeError):
    """Safe provider status without request parameters or credentials."""


def request(method, url, **kwargs):
    response = requests.request(method, url, timeout=(8, 40), **kwargs)
    if not response.ok:
        if url == X + "/oauth2/token":
            try:
                code = response.json().get("error")
            except ValueError:
                code = None
            if code in ("invalid_request", "invalid_client", "invalid_grant", "unauthorized_client", "invalid_scope"):
                raise RuntimeError(f"X token exchange HTTP {response.status_code}: {code}")
        if url == X + "/tweets" and response.status_code == 402:
            # Do not print provider details, credentials, user IDs or billing links.
            try:
                body = response.json()
            except ValueError:
                body = {}
            if not isinstance(body, dict):
                body = {}
            kind = str(body.get("type", "")).rstrip("/").split("/")[-1]
            if kind not in {"credits-depleted", "usage-capped", "payment-required", "client-forbidden"}:
                kind = "unspecified"
            app = str(body.get("client_id", ""))
            print("X post 402 reason", kind, "app_id", app if app.isdigit() and len(app) <= 12 else "not-reported")
        # Provider responses and query strings can include account information.
        raise ProviderError(f"HTTP {response.status_code} at {urlparse(url).hostname}")
    return response


def db(method, path, **kwargs):
    token = ENV["SUPABASE_SERVICE_ROLE_KEY"]
    headers = {"apikey": token, "Authorization": f"Bearer {token}",
               "Prefer": kwargs.pop("prefer", "return=minimal")}
    return request(method, ENV["SUPABASE_URL"].rstrip("/") + "/rest/v1/" + path,
                   headers=headers, **kwargs)


def cover(article):
    image = urljoin(SITE, article["cover_image"] or "")
    if not article["cover_image"] or urlparse(image).scheme != "https":
        raise ValueError("Missing cover")
    headers = {"User-Agent": "TangrenDailyBot/1.0"}
    attempts = (
        (image, {"headers": headers}),
        (SITE + "/.netlify/images", {"params": {"url": image, "w": 1200, "fm": "jpg"}, "headers": headers}),
    )
    last = ValueError("Missing cover")
    for url, options in attempts:
        try:
            with request("GET", url, stream=True, **options) as response:
                data = bytearray()
                for chunk in response.iter_content(65536):
                    data.extend(chunk)
                    if len(data) > 10000000:
                        raise ValueError("Oversized cover")
            with Image.open(io.BytesIO(data)) as im:
                im = ImageOps.exif_transpose(im).convert("RGB")
                im.thumbnail((1600, 1600))
                output = io.BytesIO()
                im.save(output, "JPEG", quality=87)
                return output.getvalue()
        except Exception as error:
            last = error
    raise last


def weight(text):
    return sum(1 if ord(c) < 128 else 2 for c in text)


def reviewed_headline(article, page):
    """Only reuse the English headline of a matching reviewed newsroom article."""
    if any(page.get(k) != article.get(k) for k in ("id", "title", "publication_path", "cover_image")):
        return None
    if page.get("automation_source") not in ("rolling-hot", "rolling-us", "rolling-regular"):
        return None
    if (page.get("metadata") or {}).get("copy_gate") != "source-review-v2":
        return None
    en, sep, rest = (page.get("content") or "").strip().partition("\n\n")
    en = en.translate(str.maketrans("，：。", ",:."))
    if not sep or not rest.startswith("图为") or len(en.split()) < 3:
        return None
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9 ,.'’“”()–—:%$&-]{11,239}", en):
        return None
    if re.search(r"(?i)https?:|www\.|[a-z]\.[a-z]{2,}", en):
        return None
    return en


def caption(article, platform, allow_ai=True):
    zh = " ".join(article["title"].split())
    url = urljoin(SITE, article["publication_path"] or "")
    if not article["publication_path"] or urlparse(url).netloc != "trrb.net" or urlparse(url).path == "/":
        raise ValueError("Missing article permalink")
    request("HEAD", url, allow_redirects=True)
    en = " ".join((article["english"] or "").split())
    budget = 255 - weight(zh) if platform == "x" else 240
    if budget < 12:
        raise ValueError("Chinese headline requires editorial shortening")
    if not en or weight(en) > budget:
        if not allow_ai:
            return None
        for words in (min(14, max(2, budget // 9)), min(8, max(2, budget // 12))):
            payload = {"model": "gpt-6-luna", "max_output_tokens": 500, "reasoning": {"effort": "none"}, "store": False,
                       "instructions": f"Write a concise English news headline of at most {words} words and {budget} ASCII characters. Preserve attribution. Omit nonessential detail. Return only the headline on one line.", "input": zh}
            guarded = subprocess.run(["node", str(Path(__file__).with_name("paid-ai-request.mjs"))],
                                     input=json.dumps(payload), text=True, capture_output=True, timeout=65)
            if guarded.returncode:
                raise ProviderError("AI headline deferred by shared budget or provider failure")
            result = json.loads(guarded.stdout)
            en = " ".join(c["text"].strip() for item in result.get("output", [])
                          for c in item.get("content", []) if c.get("type") == "output_text")
            if en and weight(en) <= budget:
                break
    if not en or "\n" in en or weight(en) > budget:
        raise ValueError("Invalid English title")
    return "\n".join([zh, en, url])


def x_oauth2():
    client = ENV["X_CLIENT_ID"].strip()
    secret = ENV["X_CLIENT_SECRET"].strip()
    db("POST", "rpc/social_x_configure_client", json={"settings": {"client_id": client, "client_secret": secret}})
    identity = "web:" + client
    stored = db("POST", "rpc/social_x_read_tokens", json={}).json() or {}
    if stored.get("identity") != identity:
        raise ProviderError("X account authorization is missing for the configured publishing app")
    if stored.get("expires_at", 0) < time.time() + 300:
        result = request("POST", X + "/oauth2/token", auth=(client, secret),
                         data={"grant_type": "refresh_token",
                               "refresh_token": stored["refresh_token"]}).json()
        stored = {"identity": identity, "access_token": result["access_token"],
                  "refresh_token": result.get("refresh_token") or stored["refresh_token"],
                  "expires_at": time.time() + int(result["expires_in"])}
        db("POST", "rpc/social_x_save_tokens", json={"payload": stored})
    return {"headers": {"Authorization": "Bearer " + stored["access_token"]}}


def x_credits_empty(user_auth):
    # Only an explicit zero from the publishing payer pauses the queue.
    # If accounting is unavailable, the normal POST/402 handler still applies.
    try:
        response = requests.get(X + "/usage/credits", **user_auth,
                                timeout=(5, 8), allow_redirects=False)
        if response.status_code == 200:
            balance = response.json()["data"]["total_balance"]
            return type(balance) in (int, float) and balance == 0
    except (requests.RequestException, ValueError, KeyError, TypeError):
        pass
    return False


def delivery_pages(platform, batch):
    """The RPC returns the oldest 20 eligible stories. Claims remove them from the next page."""
    seen = set()
    while batch:
        before = len(seen)
        for row in batch:
            if row["id"] not in seen:
                seen.add(row["id"])
                yield row
        if len(seen) == before:
            raise RuntimeError("Delivery queue did not advance")
        if len(batch) < 20 or ENV.get("SOCIAL_FIRST_ONLY") == "1":
            return
        batch = db("POST", "rpc/social_sync_candidates", json={"destination": platform}).json()


def reserve_preparation(key, filters):
    # Existing queue excludes retry rows until retry_at. The exact lease timestamp
    # also fences a worker paused while getting a headline or downloading the cover.
    now = datetime.now(timezone.utc)
    lease = {"state": "retry", "retry_at": (now + timedelta(minutes=10)).isoformat()}
    owned = db("POST", "social_sync_delivery", json={**key, **lease},
               prefer="resolution=ignore-duplicates,return=representation").json()
    if not owned:
        owned = db("PATCH", "social_sync_delivery",
                   params={**filters, "state": "eq.retry", "post_id": "is.null",
                           "retry_at": "lte." + now.isoformat()},
                   json=lease, prefer="return=representation").json()
    if not owned:
        return None
    return {**filters, "state": "eq.retry", "post_id": "is.null",
            "retry_at": "eq." + owned[0]["retry_at"]}


def confirm_receipt(filters, post_id):
    if not post_id:
        raise ValueError("Missing delivery receipt")
    # Repeating the database write is safe. Never replay a provider POST here.
    for attempt in range(3):
        try:
            recorded = db("PATCH", "social_sync_delivery",
                          params={**filters, "state": "eq.sending", "post_id": "is.null"},
                          json={"state": "sent", "post_id": post_id, "retry_at": None},
                          prefer="return=representation").json()
            if not recorded:
                recorded = db("GET", "social_sync_delivery", params={
                    **filters, "state": "eq.sent", "select": "post_id"
                }).json()
            if len(recorded) != 1 or recorded[0].get("post_id") != post_id:
                raise ValueError("Delivery receipt did not match")
            return
        except (ProviderError, requests.RequestException, ValueError):
            if attempt == 2:
                raise
            time.sleep(attempt + 1)


def publish(platform, receipts=None):
    # The schedule may be woken by multiple workflows. Skip paid/provider
    # calls when a previous invocation has already drained the queue.
    started = db("GET", "social_sync_start", params={
        "platform": "eq." + platform, "select": "platform", "limit": 1
    }).json()
    articles = db("POST", "rpc/social_sync_candidates", json={"destination": platform}).json() if started else None
    if started and not articles:
        print(platform, "no eligible articles")
        return 0
    if platform == "x":
        names = ["X_API_KEY", "X_API_SECRET", "X_ACCESS_TOKEN", "X_ACCESS_TOKEN_SECRET"]
        if all(ENV.get(k) for k in ("X_CLIENT_ID", "X_CLIENT_SECRET")):
            user_auth = x_oauth2()
            if x_credits_empty(user_auth):
                raise ProviderError("X publishing balance is zero; no articles claimed. Check publishing OAuth app billing.")
        elif all(ENV.get(k) for k in names):
            from requests_oauthlib import OAuth1
            user_auth = {"auth": OAuth1(*(ENV[k] for k in names))}
        else:
            raise ProviderError("Missing X publishing credentials")
        account = request("GET", X + "/users/me", **user_auth).json()["data"]["username"]
        if account.lower() != "tangrenribao":
            raise ValueError("Unexpected X account")
    else:
        if not all(ENV.get(k) for k in ["FB_PAGE_ID", "FB_PAGE_ACCESS_TOKEN"]):
            raise ProviderError("Missing Facebook Page credentials")
        headers = {"Authorization": "Bearer " + ENV["FB_PAGE_ACCESS_TOKEN"]}
        page = request("GET", FB + "/me", headers=headers, params={"fields": "id,name"}).json()
        if page["id"] != ENV["FB_PAGE_ID"] or page["name"] != "唐人日报":
            raise ValueError("Unexpected Facebook Page")
    if articles is None:
        db("POST", "social_sync_start", json={"platform": platform},
           prefer="resolution=ignore-duplicates,return=minimal")
        articles = db("POST", "rpc/social_sync_candidates", json={"destination": platform}).json()
    errors = 0
    if platform == "x" and ENV.get("SOCIAL_FIRST_ONLY") == "1":
        articles = articles[:1]
    delivered = 0
    for article in delivery_pages(platform, articles):
        key = {"article_id": article["id"], "platform": platform}
        filters = {k: "eq." + v for k, v in key.items()}
        lease = reserve_preparation(key, filters)
        if not lease:
            continue
        submitting = False
        stage = "prepare headline"
        try:
            if not article.get("english"):
                pages = db("GET", "articles", params={
                    "id": filters["article_id"], "status": "eq.published", "visibility": "eq.public",
                    "archived_at": "is.null", "hidden_at": "is.null",
                    "select": "id,title,cover_image,publication_path,automation_source,metadata,content"
                }).json()
                if pages:
                    article["english"] = reviewed_headline(article, pages[0])
            text = caption(article, platform)
            if platform == "facebook":
                stage = "load cover"
                try:
                    photo = cover(article)
                except Exception as error:
                    photo = None
                    print(platform, article["id"], "cover unavailable", type(error).__name__)
            # Recheck visibility immediately before publication.
            stage = "verify article"
            current = db("GET", "articles", params={"id": filters["article_id"], "select": "id,title,cover_image,publication_path",
                         "status": "eq.published", "visibility": "eq.public", "hidden_at": "is.null",
                         "archived_at": "is.null", "published_at": "lte." + datetime.now(timezone.utc).isoformat()}).json()
            if not current or any(current[0][k] != article[k] for k in ("title", "cover_image", "publication_path")):
                raise ValueError("Article changed during preparation")
            # Only the still-current lease owner may cross into "sending". Once
            # the external request begins, an ambiguous outcome stays reserved.
            stage = "reserve delivery"
            reserved = db("PATCH", "social_sync_delivery", params=lease,
                          json={"state": "sending", "retry_at": None},
                          prefer="return=representation").json()
            if not reserved:
                raise ValueError("Delivery lease expired")
            if platform == "x":
                # The article URL supplies the clickable large-image card.
                stage = "publish post"
                submitting = True
                response = request("POST", X + "/tweets", **user_auth,
                                   json={"text": text})
                post_id = response.json()["data"]["id"]
            else:
                stage = "publish post"
                submitting = True
                if photo:
                    response = request("POST", FB + "/" + page["id"] + "/photos", headers=headers,
                                       files={"source": ("cover.jpg", photo, "image/jpeg")}, data={"caption": text})
                else:
                    response = request("POST", FB + "/" + page["id"] + "/feed", headers=headers,
                                       data={"message": text})
                result = response.json()
                post_id = result.get("post_id") or result["id"]
            stage = "record delivery"
            confirm_receipt(filters, post_id)
            if receipts is not None:
                receipts.append(post_id)
            delivered += 1
            print(platform, article["id"], "posted", post_id)
            # Verify the returned platform object after recording delivery.
            try:
                if platform == "x":
                    item = request("GET", X + "/tweets/" + post_id, **user_auth,
                                   params={"tweet.fields": "attachments,entities"}).json()["data"]
                    lines = item["text"].splitlines()
                    link_ok = any(u.get("expanded_url") == text.splitlines()[-1]
                                  for u in item.get("entities", {}).get("urls", []))
                    photo_ok = any(u.get("images") for u in item.get("entities", {}).get("urls", [])
                                   if u.get("expanded_url") == text.splitlines()[-1]) or "card image not reported"
                else:
                    item = request("GET", FB + "/" + post_id, headers=headers,
                                   params={"fields": "message,attachments,permalink_url"}).json()
                    lines = item.get("message", "").splitlines()
                    link_ok = lines[-1:] == text.splitlines()[-1:]
                    photo_ok = any(a.get("media", {}).get("image")
                                   for a in item.get("attachments", {}).get("data", []))
                    print("Facebook permalink", item.get("permalink_url", ""))
                print("Post verification", "titles", lines[:2] == text.splitlines()[:2],
                      "link", link_ok, "photo", photo_ok)
            except (RuntimeError, ValueError, KeyError, requests.RequestException) as error:
                print("Published post readback unavailable", type(error).__name__)
        except Exception as error:
            errors += 1
            # Only a definitive rejection of the X post can be rescheduled.
            # Ambiguous network failures and failed delivery receipts stay reserved.
            if (platform == "x" and submitting and stage == "publish post"
                    and isinstance(error, ProviderError) and str(error) == "HTTP 402 at api.x.com"):
                retry = datetime.now(timezone.utc) + timedelta(hours=6)
                db("PATCH", "social_sync_delivery",
                   params={**filters, "state": "eq.sending", "post_id": "is.null"},
                   json={"state": "retry", "retry_at": retry.isoformat()})
                print(platform, article["id"], stage, str(error), "deferred 6h; stopping batch")
                break
            # A lost final response might already represent a public post.
            if not submitting or stage == "publish post" and str(error).startswith(("HTTP 400 ", "HTTP 401 ", "HTTP 403 ", "HTTP 429 ")):
                retry = datetime.now(timezone.utc) + timedelta(minutes=30)
                guard = {**filters, "state": "eq.sending", "post_id": "is.null"} if submitting else lease
                db("PATCH", "social_sync_delivery", params=guard,
                   json={"state": "retry", "retry_at": retry.isoformat()})
            print(platform, article["id"], stage, str(error) if isinstance(error, ProviderError) or (type(error) is ValueError and str(error) in ("Invalid English title", "Missing article permalink", "Chinese headline requires editorial shortening")) else type(error).__name__)
    if errors:
        raise RuntimeError(f"{errors} deliveries require attention")
    return delivered


def publish_window(platform):
    slot = ENV.get("SOCIAL_SLOT")
    if not slot:
        return publish(platform)
    if platform not in ("x", "facebook") or not re.fullmatch(r"\d{4}-\d{2}-\d{2}-[0-7]", slot):
        raise ValueError("Invalid platform or window")
    pipeline = "social-window-" + platform
    # Window logs are metrics, not locks. The per-article rows are authoritative.
    log = {"pipeline": pipeline, "details": {"slot": slot, "run": ENV.get("GITHUB_RUN_ID")}}
    receipts = []
    try:
        count = publish(platform, receipts)
    except Exception:
        db("POST", "automation_logs", json={**log, "published": len(receipts), "failed": 1})
        raise
    if not count:
        print(platform, slot, "no new deliveries")
        return
    db("POST", "automation_logs", json={**log, "failed": 0, "published": count})
    print(platform, slot, "delivered", count)


if __name__ == "__main__":
    import sys
    publish_window(sys.argv[1])
