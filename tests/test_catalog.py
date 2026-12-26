import json
import sqlite3
import unittest
from http.client import HTTPConnection
from threading import Thread
from contextlib import closing
from tempfile import TemporaryDirectory
from pathlib import Path

import build
from src.collector.catalog import (ROOT, canonical, events, group_events, prepare,
                                   report, snapshot, validate)


class TestCatalog(unittest.TestCase):
    def setUp(self):
        self.rows = list(events())
        self.cards = json.loads((ROOT/'data/catalog/resources.json').read_text('utf8'))

    def test_identity(self):
        self.assertEqual(canonical('HTTPS://EXAMPLE.COM:443'), 'https://example.com/')
        base = 'https://miarbol.ar/trees'
        urls = [base, base+'?collection=frutales', base+'#map', base+'/',base+'?a=1&a=2']
        self.assertEqual(len(set(map(canonical,urls))),len(urls))
        for invalid in ('data:text/plain,hi','javascript:alert(1)','file:///sample','https://u:p@domain/'):
            with self.assertRaises(ValueError):
                canonical(invalid)

    def test_redirect_chain(self):
        root = self.cards[0]
        midway,end = self.cards[1]['url'],self.cards[2]['url']
        chain = [dict(root, final=midway),dict(root,url=end,final=end,selected=False),
                 dict(root,url=midway,final=end,selected=False)]
        merged = prepare(group_events(chain))
        self.assertEqual(len(merged),1)
        self.assertEqual(merged[0]['canonical'],end)
        self.assertEqual(len(merged[0]['paths']),3)
        with self.assertRaises(ValueError):
            prepare(group_events([root,root]))

    def test_evidence_and_input(self):
        for change in [dict(check='可达'),dict(tags=[]),dict(source=''),dict(verified=None),
                       dict(id='not-a-valid-id'),dict(verified='2001-01-01'),dict(evidence=' '),
                       dict(code='javascript:alert(1)')]:
            with self.assertRaises(ValueError):
                validate(dict(self.cards[0],**change))

    def test_catalog_consistency(self):
        groups = group_events(self.rows)
        guide = json.loads((ROOT/'data/catalog/routes.json').read_text('utf8'))
        self.assertEqual(self.cards,build.arrange(prepare(groups),guide))
        self.assertEqual((ROOT/'docs/counts.md').read_text('utf8'),report(groups))
        self.assertEqual((ROOT/'docs/treasures.md').read_text('utf8'),build.reading_list(self.cards))
        self.assertEqual(len(guide['优先体验']),15)
        self.assertEqual(len(guide['意外发现']),5)
        self.assertTrue(all(r['id'] not in r['related'] for r in self.cards))
        items={r['id']:r for r in self.cards}
        for r in self.cards:
            self.assertEqual(len(set(r['related'])),2)
            for x in r['related']:
                self.assertIn(r['id'],items[x]['related'])

    def test_atlas_connected_and_traceable(self):
        cards = {c['id']:c for c in self.cards}
        inverse = {'原站链接':'来源回溯','来源回溯':'原站链接'}
        for uid,card in cards.items():
            links = {e['id']:e for e in card['connections']}
            self.assertEqual(len(links),len(card['connections']))
            self.assertNotIn(uid,links)
            self.assertTrue(set(card['related']) <= links.keys())
            for target,edge in links.items():
                real = edge['kind'] not in ('主题路线','跨题联想')
                self.assertEqual(real,'proof' in edge)
                self.assertEqual(real,'verified' in edge)
                reverse=[r for r in cards[target]['connections'] if r['id']==uid]
                self.assertEqual(reverse,[dict(edge,id=uid,kind=inverse.get(edge['kind'],edge['kind']))])
        pending = [self.cards[0]['id']]
        seen = set()
        while pending:
            uid = pending.pop()
            if uid not in seen:
                seen.add(uid)
                pending.extend(e['id'] for e in cards[uid]['connections'])
        self.assertEqual(seen,cards.keys())

    def test_invalid_links_do_not_publish(self):
        edge = dict(kind='原站链接',proof=self.cards[0]['url'],note='作品页',verified='2026-12-26',
                    to='b',**{'from':'a'})
        for bad in [dict(to='a'),dict(to='missing'),dict(note=''),dict(proof='javascript:alert(1)'),
                    dict(kind='跨题联想'),dict(proof=self.cards[1]['url']),dict(verified='invalid')]:
            with self.assertRaises(ValueError):
                build.connect({'a':self.cards[0],'b':self.cards[1]},[dict(edge,**bad)])
        with self.assertRaises(ValueError):
            build.connect({'a':self.cards[0],'b':self.cards[1]},[edge,edge])

    def test_embedded_data(self):
        page=(ROOT/'build/index.html').read_text('utf8')
        data=page.split('<script id="data" type="application/json">')[1].split('</script>')[0]
        self.assertEqual(json.loads(data),self.cards)
        self.assertNotIn('<script src=',page)
        self.assertNotIn('<!-- resources -->',page)
        self.assertEqual({r['url'] for r in self.cards},{r['url'] for r in self.rows if r['selected']})

    def test_english_edition(self):
        page = (ROOT/'build/index.html').read_text('utf8')
        raw = page.split('<script id="english" type="application/json">')[1].split('</script>')[0]
        edition = json.loads(raw)
        self.assertEqual(edition, build.english_catalog(self.cards))
        self.assertEqual(set(edition['entries']), {card['id'] for card in self.cards})
        with self.assertRaisesRegex(ValueError, 'Missing English term'):
            build.english_catalog([dict(self.cards[0],tags=['missing-tag']), *self.cards[1:]])

    def test_backup_reopen(self):
        with TemporaryDirectory() as tmp, closing(sqlite3.connect(':memory:')) as db:
            snapshot(db,self.rows,self.cards)
            out=Path(tmp)/'test.sqlite'
            with closing(sqlite3.connect(out)) as other:
                db.backup(other)
            with closing(sqlite3.connect(out)) as reopened:
                self.assertEqual(reopened.execute('pragma integrity_check').fetchone(),('ok',))
                self.assertEqual(reopened.execute('pragma foreign_key_check').fetchall(),[])
                self.assertEqual(reopened.execute('select count(*) from event').fetchone(),(len(self.rows),))
                outputs=reopened.execute('select details from resource').fetchall()
                self.assertEqual({json.loads(x)['id'] for x, in outputs},{r['id'] for r in self.cards})

    def test_reader_exposes_only_site(self):
        with build.HTTPServer(('127.0.0.1',0),build.Reader) as server:
            server.page=(ROOT/'build/index.html').read_bytes()
            thread=Thread(target=server.serve_forever)
            thread.start()
            try:
                for path,status,headers in [('/',200,{}),('/data/candidates/indie.jsonl',404,{}),
                                            ('/',403,{'Host':'example.invalid'})]:
                    with closing(HTTPConnection(*server.server_address,timeout=3)) as conn:
                        conn.request('GET',path,headers=headers)
                        response=conn.getresponse()
                        self.assertEqual(response.status,status)
                        if status==200:
                            self.assertEqual(response.read(),server.page)
            finally:
                server.shutdown()
                thread.join()
