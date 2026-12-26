"""Rebuild the offline edition from checked observations. Python >=3.10."""
import argparse
import json
import sqlite3
import webbrowser
from contextlib import closing
from datetime import date
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from src.collector.catalog import ROOT, canonical, events, group_events, prepare, report, snapshot


class Reader(BaseHTTPRequestHandler):
    """Expose only the finished document, never the workspace or its private data."""
    def do_GET(self):
        if self.headers.get('Host') != f'127.0.0.1:{self.server.server_port}':
            return self.send_error(403)
        if self.path not in ('/', '/index.html'):
            return self.send_error(404)
        self.send_response(200)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Frame-Options', 'DENY')
        self.send_header('Content-Length', str(len(self.server.page)))
        self.end_headers()
        self.wfile.write(self.server.page)


def serve(output, launch):
    with HTTPServer(('127.0.0.1', 18743), Reader) as server:
        server.page = output.read_bytes()
        address = 'http://127.0.0.1:18743/'
        print(address, '  Ctrl+C to stop', flush=True)
        if launch:
            webbrowser.open(address)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print('Stopped.')


def connect(lookup, edges):
    """Mirror navigation, retaining which page actually links to the other."""
    seen = set()
    for card in lookup.values():
        card['connections'] = []
    for edge in edges:
        a, b, kind = (edge[k] for k in ('from','to','kind'))
        pair = frozenset((a,b))
        if a == b or pair in seen or not pair <= lookup.keys() or not edge['note'].strip():
            raise ValueError(f'无效或重复关系 {a} / {b}')
        seen.add(pair)
        entry = dict(kind=kind, note=edge['note'])
        if kind == '跨题联想':
            if 'proof' in edge or 'verified' in edge:
                raise ValueError('编辑联想不能标注为原站事实')
        elif kind in ('原站链接','同一作者','同一档案','同刊作品'):
            entry.update(proof=canonical(edge['proof']),verified=date.fromisoformat(edge['verified']).isoformat())
            if kind=='原站链接' and entry['proof'] not in {canonical(lookup[a]['url']),lookup[a]['canonical']}:
                raise ValueError('直链证据须为来源作品页')
        else:
            raise ValueError('未定义的关系 '+kind)
        lookup[a]['connections'].append(dict(entry,id=lookup[b]['id']))
        if kind == '原站链接':
            entry['kind'] = '来源回溯'
        lookup[b]['connections'].append(dict(entry,id=lookup[a]['id']))
    for card in lookup.values():
        direct = {c['id'] for c in card['connections']}
        for uid in card['related']:
            if uid not in direct:
                card['connections'].append(dict(id=uid,kind='主题路线',note=card['route']))


def arrange(catalog, guide):
    lookup = {r['record']: r for r in catalog}
    order = []
    routes = guide['路线']
    for label in ['优先体验','意外发现']:
        for key in guide[label]:
            if key in order:
                raise ValueError('专题重复 '+key)
            lookup[key]['pick'] = label
            order.append(key)
    assigned = set()
    for title, path in routes.items():
        if len(path)<3:
            raise ValueError('路线至少要有三站 '+title)
        for i, key in enumerate(path):
            if key in assigned:
                raise ValueError('首版主路线重复 '+key)
            assigned.add(key)
            r = lookup[key]
            r['route'] = title
            r['related'] = [lookup[path[j % len(path)]]['id'] for j in (i+1,i-1)]
    if assigned != lookup.keys():
        raise ValueError('请为新精选配置路线 '+str(lookup.keys()-assigned))
    connect(lookup,guide['关联'])
    for i in range(max(map(len,routes.values()))):
        for path in routes.values():
            if i < len(path) and path[i] not in order:
                order.append(path[i])
    return [lookup[k] for k in order]


def latest(cards):
    return max(r.get('edition',1) for r in cards)


def reading_list(cards):
    edition = latest(cards)
    md = [f'# 互联网寻宝 · 第 {edition} 期精选图册','','链接指向原站。每条的证据、来源及未测范围可在离线网站查看。每项只列一次，专题优先归组。']
    for label in ['本期新到','优先体验','意外发现','继续漫游']:
        group = [r for r in cards if r.get('pick')==label or
                 ('pick' not in r and label==('本期新到' if r.get('edition',1)==edition else '继续漫游'))]
        if not group:
            continue
        md.extend(['',f'## {label} · {len(group)}',''])
        for r in group:
            status = '实测' if r['check']=='实测' else '已读，未实测'
            md.append(f"1. [{r['zh']} · {r['name']}](<{r['canonical']}>)（{r['lang']}，{status}） {r['tip']}")
    return '\n'.join(md)+'\n'


def english_catalog(cards):
    data = ROOT/'data/catalog'
    terms = json.loads((data/'terms.en.json').read_text('utf8'))
    entries = json.loads((data/'entries.en.json').read_text('utf8'))
    ids = {card['id'] for card in cards}
    if set(entries) != ids:
        missing = [(card['id'],card['name']) for card in cards if card['id'] not in entries]
        raise ValueError(f'English catalog mismatch. Missing {missing}, extra {set(entries)-ids}')
    fields = {'title','summary','reason','tip','limit','access','trail','evidence','author'}
    for card in cards:
        item = entries[card['id']]
        if set(item) != fields or not all(isinstance(x,str) and x.strip() for x in item.values()):
            raise ValueError('Invalid English entry for '+card['id'])
        labels = [card[k] for k in ('category','type','lang','route','strategy')] + card['tags']
        for edge in card['connections']:
            labels.extend((edge['kind'],edge['note']))
        for key in labels:
            if not terms.get(key,'').strip():
                raise ValueError('Missing English term: '+key)
    return dict(entries=entries,terms=terms)


def build(export=None):
    rows = list(events())
    groups = group_events(rows)
    data = ROOT/'data/catalog'
    cards = arrange(prepare(groups), json.loads((data/'routes.json').read_text('utf8')))
    with closing(sqlite3.connect(':memory:')) as db:
        db.execute('PRAGMA foreign_keys=ON')
        snapshot(db, rows, cards)
        if export is not None:
            target = Path(export).resolve()
            with target.open('xb'):
                pass
            with closing(sqlite3.connect(target)) as dest:
                db.backup(dest)
    site = ROOT/'src/site'
    html = (site/'index.html').read_text('utf8')
    html = html.replace('<!-- edition -->', f'{latest(cards):02d}')
    for name in ('style.css','coast.svg','art.js','library.js','atlas.js','app.js'):
        html = html.replace('<!-- '+name+' -->',(site/name).read_text('utf8'))
    payload = json.dumps(cards,ensure_ascii=False,indent=2)
    html = html.replace('<!-- resources -->',payload.replace('<',r'\u003c'))
    english = json.dumps(english_catalog(cards),ensure_ascii=False)
    html = html.replace('<!-- english -->',english.replace('<',r'\u003c'))
    out = ROOT/'build/index.html'
    out.parent.mkdir(exist_ok=True)
    out.write_text(html,'utf8')
    (data/'resources.json').write_text(payload+'\n','utf8')
    (ROOT/'docs/treasures.md').write_text(reading_list(cards),'utf8')
    (ROOT/'docs/counts.md').write_text(report(groups),'utf8')
    print(f'{len(rows)} events / {len(groups)} unique / {len(cards)} picks -> {out}')
    return out


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--open',action='store_true')
    parser.add_argument('--serve',action='store_true', help='foreground reader on loopback only')
    parser.add_argument('--export', help='new SQLite snapshot file')
    args = parser.parse_args()
    output = build(args.export)
    if args.serve:
        serve(output,args.open)
    elif args.open:
        webbrowser.open(output.as_uri())
