"""Discovery replay with a closed set of in-memory responses, no real HTTP or sleeps."""
import json
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from xml.sax.saxutils import escape

from src.collector.discovery import run
from discover import reading_queue


HOST = 'https://feed.invalid'
FEED = HOST + '/rss'
OTHER = HOST + '/links'
ROBOTS = HOST + '/robots.txt'
A = 'https://item.invalid/a'
B = 'https://item.invalid/b'
SEED = dict(url=FEED, kind='rss', name='甲', topic='地图', lang='中文')
DIRECTORY = dict(SEED, url=OTHER, kind='ooh', name='乙')


def rss(*pairs):
    items = ''.join(f'<item><title>{escape(title)}</title><link>{escape(url)}</link></item>'
                    for title, url in pairs)
    return f'<rss><channel>{items}</channel></rss>'.encode()


class TestDiscovery(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.folder = Path(tmp.name)
        self.configure(SEED)
        self.responses = {ROBOTS: (404, {}, b'')}
        self.calls = []
        self.delays = []

    def configure(self, *seeds):
        (self.folder/'seeds.json').write_text(json.dumps(seeds), 'utf8')

    def fetch(self, url, headers):
        self.calls.append((url, headers))
        status, result_headers, body = self.responses[url]
        return status, result_headers, body

    def poll(self, body=b'', *, status=200, headers=None, rows=()):
        self.responses[FEED] = status, headers or {}, body
        return run(self.folder, rows, True, fetch=self.fetch, wait=self.delays.append)

    def replay(self, rows=()):
        results, queue = run(self.folder, rows, False, fetch=self.fail, wait=self.fail)
        self.assertEqual(results, [])
        lines = (self.folder/'inbox.jsonl').read_text('utf8').splitlines()
        self.assertEqual([json.loads(line) for line in lines], queue)
        return queue

    def test_unchanged_200_then_304_reuses_baseline_and_fresh_validators(self):
        body = rss(('甲', A))
        modified = 'Wed, 01 Jan 2025 00:00:00 GMT'
        first, queue = self.poll(body, headers={'ETag': '"old"'})
        self.assertEqual(first[0]['new'], 1)
        self.assertEqual(self.calls, [(ROBOTS, {}), (FEED, {})])
        second, _ = self.poll(body, headers={'ETag': '"same"', 'Last-Modified': modified})
        self.assertEqual(self.calls[-1], (FEED, {'If-None-Match': '"old"'}))
        third, _ = self.poll(status=304)
        self.assertEqual(self.calls[-1], (FEED, {'If-None-Match': '"same"',
                                               'If-Modified-Since': modified}))
        for result in (second[0], third[0]):
            self.assertNotIn('items', result)
            self.assertEqual(result['total'], 1)
            for key in ('added', 'changed', 'missing', 'new'):
                self.assertEqual(result[key], 0)
        self.assertEqual(self.replay(), queue)

    def test_rename_updates_first_sources_title_without_dropping_old_items(self):
        _, original = self.poll(rss(('旧名', A), ('滑出', B)))
        results, queue = self.poll(rss(('新名', A)))
        self.assertEqual(results[0]['changed'], 1)
        self.assertEqual(results[0]['missing'], 1)
        self.assertEqual(results[0]['new'], 0)
        self.assertEqual(self.replay(), queue)
        latest = {r['url']: r for r in queue}
        self.assertEqual(latest[B], original[1])
        self.assertEqual(latest[A]['discovered'], original[0]['discovered'])
        self.assertEqual(latest[A]['name'], '新名')
        self.assertIn('新名', latest[A]['trail'])
        again, _ = self.poll(rss(('新名', A), ('滑出', B)))
        self.assertEqual((again[0]['added'], again[0]['new']), (1, 0))

    def test_failure_and_recovery_preserve_last_valid_snapshot(self):
        _, original = self.poll(rss(('甲', A)), headers={'ETag': '"a"'})
        for status, body in [(503, b''), (200, b'<rss>'), (200, rss())]:
            results, queue = self.poll(body, status=status)
            self.assertIn('error', results[0])
            self.assertEqual(queue, original)
        results, queue = self.poll(rss(('甲', A), ('乙', B)))
        self.assertEqual(self.calls[-1], (FEED, {'If-None-Match': '"a"'}))
        self.assertEqual((results[0]['added'], results[0]['new']), (1, 1))
        self.assertEqual([r['url'] for r in queue], [A, B])
        self.assertEqual(self.replay(), queue)

    def test_denied_robots_never_fetches_listing(self):
        for status, body in [(403, b''), (200, b'User-agent: *\nDisallow: /rss\n'),
                             (200, b'<html>not robots.txt</html>')]:
            self.calls.clear()
            self.responses[ROBOTS] = status, {}, body
            results, queue = self.poll(rss(('甲', A)))
            self.assertEqual(self.calls, [(ROBOTS, {})])
            self.assertIn('error', results[0])
            self.assertEqual(queue, [])

    def test_review_page_escapes_external_titles_and_rotates(self):
        self.configure(SEED, DIRECTORY)
        self.responses[OTHER] = (200, {}, b'<p class="website__intro"><a href="https://item.invalid/c">Third</a></p>')
        _, queue = self.poll(rss(('<script>danger</script>', A), ('Second', B)))
        page = reading_queue(queue)
        self.assertNotIn('<script>', page)
        self.assertLess(page.index('danger'), page.index('Third'))
        self.assertLess(page.index('Third'), page.index('Second'))
        self.assertIn('待核查线索 · 0',reading_queue([]))

    def test_empty_timeout_message_still_names_the_error(self):
        def timeout(url, headers):
            raise TimeoutError()
        results, queue = run(self.folder, [], True, fetch=timeout, wait=self.fail)
        self.assertIn('TimeoutError', results[0]['error'])
        self.assertEqual(queue, [])

    def test_rate_limits_and_no_retry_on_429(self):
        self.configure(SEED, DIRECTORY)
        self.responses[ROBOTS] = 200, {}, b'User-agent: *\nCrawl-delay: 4\nRequest-rate: 1/8\n'
        results, queue = self.poll(status=429)
        self.assertEqual(self.calls, [(ROBOTS, {}), (FEED, {})])
        self.assertEqual(self.delays, [8])
        self.assertTrue(all('error' in row for row in results))
        self.assertEqual(queue, [])

    def test_429_stops_same_host_with_other_casing_and_default_port(self):
        self.configure(SEED, dict(DIRECTORY, url='https://FEED.invalid:443/links'))
        results, _ = self.poll(status=429)
        self.assertEqual(self.calls, [(ROBOTS, {}), (FEED, {})])
        self.assertEqual(len(results), 2)
        for result in results:
            self.assertIn('429', result['error'])

    def test_dedup_provenance_reviewed_aliases_and_offline_rebuild(self):
        self.configure(SEED, DIRECTORY)
        self.responses[OTHER] = (200, {}, b'<p class="website__intro"><a href="https://item.invalid/a">Other title</a></p>')
        variant = A + '?view=map#2'
        results, queue = self.poll(rss(('首条', A), ('重复', 'https://ITEM.invalid:443/a'),
                                       ('别名', B), ('独立地图', variant)))
        self.assertEqual(self.calls, [(ROBOTS, {}), (FEED, {}), (OTHER, {})])
        self.assertEqual(self.delays, [2, 2])
        self.assertEqual((results[0]['raw'], results[0]['total'], results[1]['new']), (4, 3, 0))
        self.assertEqual(len(queue), 3)
        self.assertEqual(queue[0]['sources'], [FEED, OTHER])
        self.assertEqual(queue[0]['name'], '首条')
        self.assertTrue(all(r['check'] == '线索' and not r['selected'] and r['verified'] is None
                            for r in queue))
        reviewed = [dict(url=A, final=B, check='已读', selected=False)]
        self.assertEqual([r['url'] for r in self.replay(reviewed)], [variant])
        self.assertEqual(self.replay(), queue)
