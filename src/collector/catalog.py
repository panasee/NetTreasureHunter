"""Build a checked catalogue and reproducible experiment tables. No network."""
import hashlib
import json
import re
import sqlite3
from datetime import date
from collections import Counter, defaultdict
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit

ROOT = Path(__file__).resolve().parents[2]
LEVELS = ['线索', '受阻', '可达', '已读', '实测']
METHODS = ['检索', '链接', '社区', '作者', '时间', '关联', '随机']


def canonical(url):
    # Keep path case, slash, query order and fragments. A map or artwork may depend on them.
    if not isinstance(url, str) or any(c.isspace() for c in url) or '\\' in url:
        raise ValueError(f'无效地址 {url}')
    p = urlsplit(url)
    if p.scheme not in ('http', 'https') or not p.hostname or p.username is not None:
        raise ValueError(f'非公开网页地址 {url}')
    host = p.netloc.lower().removesuffix(':443' if p.scheme == 'https' else ':80')
    return urlunsplit((p.scheme, host, p.path or '/', p.query, p.fragment))


def validate(r):
    fields = 'name url source trail strategy check evidence reason'
    if 'edition' in r and (type(r['edition']) is not int or r['edition'] < 1):
        raise ValueError('期号应为正整数')
    if 'id' in r and not re.fullmatch('[0-9a-f]{16}', r['id']):
        raise ValueError('资源标识应为16位小写十六进制')
    start = date.fromisoformat(r['discovered'])
    if r['check'] != '线索' and (not r['verified'] or date.fromisoformat(r['verified']) < start):
        raise ValueError('核查日期缺失或早于发现日')
    if r['check'] == '线索' and r['verified'] is not None:
        raise ValueError('未核查线索不能标记核查日期')
    if type(r['selected']) is not bool or r['check'] not in LEVELS or r['strategy'] not in METHODS:
        raise ValueError(r['name'])
    if r['selected']:
        fields += ' zh summary tip category lang type author access limit'
        if LEVELS.index(r['check']) < 3 or not isinstance(r['tags'], list) or not r['tags']:
            raise ValueError(f"缺少核查或标签 {r['name']}")
        if not all(isinstance(t, str) and t.strip() for t in r['tags']):
            raise ValueError(r['name'])
    for key in fields.split():
        if not isinstance(r[key], str) or not r[key].strip():
            raise ValueError(f"{r['name']} 缺少 {key}")
    canonical(r['url'])
    for key in ('final', 'code'):
        if r.get(key):
            canonical(r[key])
    if r['source'].startswith(('https://','http://')):
        canonical(r['source'])


def events():
    for f in sorted((ROOT/'data/candidates').glob('*.jsonl')):
        for line, text in enumerate(f.read_text('utf-8-sig').splitlines(), 1):
            row = json.loads(text)
            validate(row)
            yield dict(row, record=f'{f.stem}:{line}')


def group_events(rows):
    # Union verified redirect aliases, including chains. Preserve every provenance row.
    parent = {}
    def find(a):
        root = parent.setdefault(a, a)
        if a != root:
            parent[a] = find(root)
        return parent[a]
    for r in rows:
        a = canonical(r['url'])
        b = canonical(r['final']) if r['final'] else a
        parent[find(a)] = find(b)
    groups = defaultdict(list)
    for r in rows:
        groups[find(canonical(r['url']))].append(r)
    return groups


def prepare(groups):
    output = []
    for url, history in groups.items():
        picked = [r for r in history if r['selected']]
        if not picked:
            continue
        if len(picked) != 1:
            raise ValueError('同一项目重复精选，请核对 '+url)
        r = picked[0]
        uid = r.get('id') or hashlib.sha256(canonical(r['url']).encode()).hexdigest()[:16]
        output.append(dict(r, id=uid, domain=urlsplit(url).hostname, canonical=url,
                           paths=[e['record'] for e in history]))
    if not output or len({r['id'] for r in output}) != len(output):
        raise ValueError('空库或重复编号')
    return output


def report(groups):
    body = ['# 累计统计（由已登记候选事件复算，另存的待核查队列不计入）','',
            '同一地址在不同策略中均保留。每行在本策略内按规范地址去重，合计重新跨策略去重。访问采用组内最高核验程度。空分母显示 —。','',
            '|策略|事件|独立入口|重复率|尝试|可读页面¹|可达率|读或测|实测|精选|精选/尝试|精选/独立|精选独有域²|',
            '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|']
    def pct(a,b):
        return f'{100*a/b:.1f}%' if b else '—'
    for m in METHODS+['合计']:
        subset = [[r for r in rows if r['strategy']==m or m=='合计'] for rows in groups.values()]
        subset = [s for s in subset if s]
        levels = [max(LEVELS.index(r['check']) for r in s) for s in subset]
        n = sum(map(len,subset))
        u = len(subset)
        tried, ok, read, tested = [sum(v>=j for v in levels) for j in range(1,5)]
        selected = [r for s in subset for r in s if r['selected']]
        other = {urlsplit(r['url']).hostname for rows in groups.values() for r in rows if r['strategy']!=m}
        unique = len({urlsplit(r['url']).hostname for r in selected}-other) if m!='合计' else '—'
        k = len(selected)
        body.append(f'|{m}|{n}|{u}|{pct(n-u,n)}|{tried}|{ok}|{pct(ok,tried)}|{read}|{tested}|{k}|{pct(k,tried)}|{pct(k,u)}|{unique}|')
    body += ['', '¹ 可达、已读、实测之和。只说明取到了页面，可能已转为广告或停放页。受阻计入尝试，未尝试不进分母。',
             '² 精选里从未在其他策略的原始 URL 出现的主机数，仅用于衡量渠道互补，不能代表个人惊喜。','',
             '## 各状态的原始事件数', '', '、'.join(f'{k} {n}' for k,n in Counter(r['check'] for rows in groups.values() for r in rows).items())]
    return '\n'.join(body)+'\n'


def snapshot(db, rows, catalog):
    with db:
        db.executescript("""
        CREATE TABLE IF NOT EXISTS event(record TEXT PRIMARY KEY, url TEXT NOT NULL, details TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS resource(id TEXT PRIMARY KEY, canonical TEXT UNIQUE, details TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS tag(resource_id TEXT REFERENCES resource(id), name TEXT, PRIMARY KEY(resource_id,name));
        CREATE INDEX IF NOT EXISTS by_tag ON tag(name);
        """)
        db.executemany("INSERT INTO event VALUES(?,?,?)",
                       [(r['record'],r['url'],json.dumps(r,ensure_ascii=False)) for r in rows])
        db.executemany("INSERT INTO resource VALUES(?,?,?)",
                       [(r['id'],r['canonical'],json.dumps(r,ensure_ascii=False)) for r in catalog])
        db.executemany("INSERT INTO tag VALUES(?,?)",[(r['id'],t) for r in catalog for t in r['tags']])
