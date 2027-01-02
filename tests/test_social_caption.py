import importlib.util
import json
from pathlib import Path
from types import SimpleNamespace
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('publisher', Path(__file__).resolve().parents[1] / 'scripts/social_news_publish.py')
publisher = importlib.util.module_from_spec(spec)
spec.loader.exec_module(publisher)

class CaptionTests(unittest.TestCase):
    def article(self, english=None):
        return {'id':'fixture','title':'纽约法院批准未成年被告回家候审由母亲监管','publication_path':'/a/fixture','english':english}

    @patch.object(publisher, 'request')
    @patch.object(publisher.subprocess, 'run')
    def test_bounded_title_uses_no_reasoning_and_preserves_attribution(self, run, request):
        def generated(*args, **kwargs):
            body = json.loads(kwargs['input'])
            self.assertEqual(body['model'], 'gpt-6-luna')
            self.assertEqual(body['reasoning'], {'effort':'none'})
            self.assertEqual(body['max_output_tokens'], 500)
            self.assertFalse(body['store'])
            return SimpleNamespace(returncode=0,stdout=json.dumps({'status':'completed','output':[{'content':[{'type':'output_text','text':'NY court releases minor defendant to mother supervision'}]}]}))
        run.side_effect=generated
        value=publisher.caption(self.article(), 'x')
        self.assertEqual(value.splitlines()[0], self.article()['title'])
        self.assertEqual(value.splitlines()[1], 'NY court releases minor defendant to mother supervision')
        self.assertEqual(value.splitlines()[2], 'https://trrb.net/a/fixture')
        self.assertEqual(run.call_count,1)

    @patch.object(publisher, 'request')
    @patch.object(publisher.subprocess, 'run')
    def test_existing_english_and_offline_preview_never_call_ai(self, run, request):
        self.assertIn('Court releases minor',publisher.caption(self.article('Court releases minor'), 'facebook'))
        self.assertIsNone(publisher.caption(self.article(), 'x', allow_ai=False))
        run.assert_not_called()

    @patch.object(publisher, 'request')
    @patch.object(publisher.subprocess, 'run')
    def test_budget_denial_stops_caption_without_retry(self, run, request):
        run.return_value=SimpleNamespace(returncode=1, stdout='')
        with self.assertRaises(publisher.ProviderError):publisher.caption(self.article(), 'x')
        self.assertEqual(run.call_count,1)

    @patch.object(publisher, 'request')
    @patch.object(publisher.subprocess, 'run')
    def test_invalid_or_oversized_output_never_becomes_a_post(self, run, request):
        for reply in ['', 'long '*200]:
            run.return_value=SimpleNamespace(returncode=0,stdout=json.dumps({'output':[{'content':[{'type':'output_text','text':reply}]}]}))
            with self.assertRaisesRegex(ValueError,'Invalid English title'):publisher.caption(self.article(), 'x')

class SocialWindowTests(unittest.TestCase):
    @patch.object(publisher, 'db')
    def test_multiple_pages_without_duplicates(self, db):
        rows = [{"id": i} for i in range(24)]
        db.return_value.json.return_value = rows[19:]
        self.assertEqual(list(publisher.delivery_pages("x", rows[:20])), rows)
        db.assert_called_once()

    @patch.dict(publisher.ENV, FB_PAGE_ID="1", FB_PAGE_ACCESS_TOKEN="fixture")
    @patch.object(publisher, 'request')
    @patch.object(publisher, 'db')
    def test_publisher_paginates_and_checks_ownership(self, db, request):
        request.return_value.json.return_value = {"id":"1","name":"唐人日报"}
        batches = iter([[{"id": str(i)} for i in range(20)], [{"id":"last"}]])
        def fixture(method, path, **kwargs):
            data = next(batches) if path == "rpc/social_sync_candidates" else ([{}] if path=="social_sync_start" else [])
            return SimpleNamespace(json=lambda:data)
        db.side_effect = fixture
        self.assertEqual(publisher.publish("facebook"),0)
        self.assertEqual(sum(c.args[0]=="POST" and c.args[1]=="social_sync_delivery" for c in db.call_args_list),21)
        request.assert_called_once()

    @patch.dict(publisher.ENV, SOCIAL_SLOT="2026-12-29-0")
    @patch.object(publisher, 'publish')
    @patch.object(publisher, 'db')
    def test_receipts_per_platform(self, db, publish):
        publish.return_value = 0
        publisher.publish_window("x")
        db.assert_not_called()  # a race on an empty queue is not a completion
        publish.return_value = 24
        publisher.publish_window("facebook")
        receipt = db.call_args.kwargs["json"]
        self.assertEqual((receipt["pipeline"], receipt["published"], receipt["failed"]), ("social-window-facebook", 24, 0))
        # Previously completed slots can still deliver fresh articles.
        publish.return_value = 1
        publisher.publish_window("facebook")
        self.assertEqual(db.call_args.kwargs["json"]["published"], 1)

        def partial(platform, receipts):
            receipts.extend(["p1", "p2"])
            raise RuntimeError("offline")

        publish.side_effect = partial
        with self.assertRaises(RuntimeError):
            publisher.publish_window("x")
        self.assertEqual(db.call_args.kwargs["json"]["failed"], 1)
        self.assertEqual(db.call_args.kwargs["json"]["published"], 2)

    @patch.object(publisher, "db")
    def test_only_expired_unposted_preparations_are_reclaimable(self, db):
        key = {"platform": "x", "article_id": "one"}
        filters = {k: "eq." + v for k, v in key.items()}
        row = {"retry_at": "2027-01-02T02:03:04+00:00"}
        db.side_effect = [SimpleNamespace(json=lambda: []), SimpleNamespace(json=lambda: [row])]
        lease = publisher.reserve_preparation(key, filters)
        self.assertEqual(db.call_args_list[0].kwargs["json"]["state"], "retry")
        guard = db.call_args_list[1].kwargs["params"]
        self.assertEqual(guard["state"], "eq.retry")
        self.assertEqual(guard["post_id"], "is.null")
        self.assertTrue(guard["retry_at"].startswith("lte."))
        self.assertEqual(lease, {**filters, "state": "eq.retry", "post_id": "is.null",
                                "retry_at": "eq." + row["retry_at"]})

    @patch.object(publisher.time, "sleep")
    @patch.object(publisher, "db")
    def test_lost_receipt_retries_only_the_database(self, db, sleep):
        db.side_effect = [publisher.requests.Timeout(), SimpleNamespace(json=lambda: []),
                          SimpleNamespace(json=lambda: [{"post_id": "p1"}])]
        publisher.confirm_receipt({"article_id": "eq.one", "platform": "eq.x"}, "p1")
        self.assertEqual([call.args[0] for call in db.call_args_list], ["PATCH", "PATCH", "GET"])
        self.assertEqual(db.call_args_list[0].kwargs["params"]["state"], "eq.sending")

    @patch.dict(publisher.ENV, FB_PAGE_ID="1", FB_PAGE_ACCESS_TOKEN="fixture")
    @patch.object(publisher, "cover", return_value=b"mock")
    @patch.object(publisher, "caption", return_value="Test")
    @patch.object(publisher, "request")
    @patch.object(publisher, "db")
    def test_ambiguous_submission_never_returns_to_retry(self, db, request, caption, cover):
        article = {"id": "one", "title": "Test", "english": "Test", "publication_path": "/news/test", "cover_image": "cover"}
        def fixture(method, path, **kwargs):
            if path in ("rpc/social_sync_candidates", "articles"):
                value = [article]
            elif path == "social_sync_delivery":
                value = [kwargs["json"]]
            else:
                value = [{"platform": "facebook"}]
            return SimpleNamespace(json=lambda: value)
        db.side_effect = fixture
        request.side_effect = [SimpleNamespace(json=lambda: {"id": "1", "name": "唐人日报"}), publisher.requests.Timeout()]
        with self.assertRaisesRegex(RuntimeError, "1 deliveries"):
            publisher.publish("facebook")
        self.assertEqual([c.kwargs["json"]["state"] for c in db.call_args_list if c.args[1] == "social_sync_delivery"],
                         ["retry", "sending"])
        self.assertEqual([c.args[0] for c in request.call_args_list], ["GET", "POST"])


if __name__=='__main__':unittest.main()
