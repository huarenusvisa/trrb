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

if __name__=='__main__':unittest.main()
