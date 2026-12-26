"""Poll explicitly configured public feeds. Never follow a candidate link automatically."""
import json
import time
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from html import unescape
from http.client import HTTPException
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urljoin, urlsplit
from urllib.request import Request, build_opener, HTTPRedirectHandler
from urllib.robotparser import RobotFileParser

from .catalog import canonical, validate
from .seeds import blog_links

AGENT = 'InternetTreasureHunter'
MAX_BYTES = 4 * 1024 * 1024


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None  # changes of origin/path require review of the new site's rules


def request(url, headers):
    req = Request(url, headers={'User-Agent': AGENT+'/0.2', **headers})
    try:
        response = build_opener(NoRedirect()).open(req, timeout=15)
    except HTTPError as error:
        with error:
            return error.code, error.headers, b''
    with response:
        data = response.read(MAX_BYTES+1)
        if len(data) > MAX_BYTES:
            raise ValueError('响应超过 4 MiB，停止解析')
        return response.status, response.headers, data


def policy(source, fetch):
    status, _, body = fetch(urljoin(source, '/robots.txt'), {})
    rules = RobotFileParser()
    if status in (404, 410):
        rules.allow_all = True
    elif status == 200:
        text = body.decode('utf-8-sig')
        if '<html' in text.lower() or '<!doctype html' in text.lower():
            raise ValueError('robots.txt 返回了 HTML')
        rules.parse(text.splitlines())
    else:
        raise ValueError(f'robots.txt HTTP {status}，停止该站')
    rate = rules.request_rate(AGENT)
    delay = max(2, rules.crawl_delay(AGENT) or 0, rate.seconds/rate.requests if rate and rate.requests else 0)
    return rules, delay, status


def parse_listing(kind, body):
    if kind == 'ooh':
        pairs = blog_links(body.decode('utf-8-sig'))
    elif kind == 'rss':
        if b'<!DOCTYPE' in body.upper() or b'<!ENTITY' in body.upper():
            raise ValueError('不接受带文档类型或实体声明的订阅')
        root = ET.fromstring(body.decode('utf-8-sig'))
        pairs = [(e.findtext('title'),e.findtext('link')) for e in root.findall('./channel/item')]
    else:
        raise ValueError('无此解析器 '+kind)
    if not pairs:
        raise ValueError('没有识别到条目，保留上次成功快照')
    items = {}
    for name, raw in pairs:
        if not name or not name.strip() or not raw:
            raise ValueError('条目缺标题或链接')
        url = raw.strip()
        items.setdefault(canonical(url), {'name':' '.join(name.split()), 'url':url})
    return list(items.values()), len(pairs)


def restore(history):
    previous = {}
    seen = set()
    for file in sorted(history.glob('*.json')):
        run = json.loads(file.read_text('utf8'))
        for entry in run['sources']:
            if 'error' in entry:
                continue
            key = entry['url']
            if 'items' in entry:
                seen.update(canonical(i['url']) for i in entry['items'])
            previous[key] = {**previous.get(key,{}), **entry}
            if 'items' not in previous[key]:
                raise ValueError('缺少基线快照 '+str(file))
    return previous, seen


def collect(seeds, previous, known, fetch=request, wait=time.sleep):
    """Keep a failed source's last good state. Distinguish source additions from global novelty."""
    rules, blocked = {}, {}
    seen = set(known)
    results = []
    for seed in seeds:
        url = seed['url']
        host = urlsplit(canonical(url)).netloc
        prior = previous.get(url)
        result = dict(seed)
        results.append(result)
        started = time.monotonic()
        try:
            if host in blocked:
                raise ValueError('本站本轮已停止：'+blocked[host])
            if host not in rules:
                rules[host] = policy(url,fetch)
            robot, delay, result['robots'] = rules[host]
            if not robot.can_fetch(AGENT, url):
                raise ValueError('robots.txt 不允许该路径')
            wait(delay)
            conditional = {}
            if prior and prior['kind']==seed['kind']:
                if prior.get('etag'):
                    conditional['If-None-Match'] = prior['etag']
                if prior.get('modified'):
                    conditional['If-Modified-Since'] = prior['modified']
            status, headers, body = fetch(url,conditional)
            result.update(http=status, bytes=len(body))
            if status == 304 and conditional:
                items, raw = prior['items'], prior['raw']
            elif status == 200:
                items, raw = parse_listing(seed['kind'], body)
                result.update(etag=headers.get('ETag'), modified=headers.get('Last-Modified'))
            else:
                raise ValueError(f'HTTP {status}，本轮不重试')
            before = {canonical(i['url']):i for i in prior['items']} if prior else {}
            after = {canonical(i['url']):i for i in items}
            if before != after:
                result['items'] = items
            result.update(raw=raw, total=len(after), added=len(after.keys()-before.keys()),
                          missing=len(before.keys()-after.keys()),
                          changed=sum(before[k]!=after[k] for k in before.keys() & after.keys()),
                          new=len(after.keys()-seen))
            seen.update(after)
        except (OSError, HTTPException, ValueError, ET.ParseError) as e:
            result['error'] = f'{type(e).__name__}: {e}'
            blocked.setdefault(host, result['error'])
        result['seconds'] = round(time.monotonic()-started,3)
    return results


def pending(seeds, history, known):
    """Replay first sightings so a short RSS window cannot silently drop unreviewed work."""
    queue = {}
    active = {s['url'] for s in seeds}
    for path in sorted(history.glob('*.json')):
        run = json.loads(path.read_text('utf8'))
        for source in run['sources']:
            if source['url'] not in active:
                continue
            for item in source.get('items',[]):
                key = canonical(item['url'])
                if key in known:
                    continue
                name = unescape(item['name']) if source['kind']=='rss' else item['name']
                trail = source['name']+' → '+name
                if key not in queue:
                    row = dict(name=name, url=item['url'], discovered=run['started'][:10], verified=None, final=None,
                               source=source['url'], strategy='链接', check='线索', selected=False,
                               trail=trail, topic=source['topic'],
                               lang=source['lang'], evidence='仅获取来源标题与链接，原站内容待核查',
                               reason='待人工核查', sources=[])
                    queue[key] = row
                elif source['url'] == queue[key]['source']:
                    queue[key].update(name=name, trail=trail)
                validate(queue[key])
                if source['url'] not in queue[key]['sources']:
                    queue[key]['sources'].append(source['url'])
    return list(queue.values())


def read_seeds(folder):
    seeds = json.loads((folder/'seeds.json').read_text('utf8'))
    urls = set()
    for s in seeds:
        url = canonical(s['url'])
        if not url.startswith('https://') or url in urls or s['kind'] not in ('rss','ooh'):
            raise ValueError('种子须为唯一 HTTPS 地址且类型明确 '+url)
        if not all(s[k].strip() for k in ('name','lang','topic')):
            raise ValueError('种子元数据不完整 '+url)
        urls.add(url)
    if not seeds:
        raise ValueError('没有配置种子')
    return seeds


def run(folder: Path, rows, online, fetch=request, wait=time.sleep):
    seeds = read_seeds(folder)
    known = {canonical(url) for r in rows for url in (r['url'],r['final']) if url}
    history = folder/'runs'
    previous, seen = restore(history)
    results = []
    if online:
        start = datetime.now(timezone.utc)
        results = collect(seeds,previous,known|seen,fetch,wait)
        record = dict(started=start.isoformat(), finished=datetime.now(timezone.utc).isoformat(),
                      sources=results)
        history.mkdir(exist_ok=True)
        file = history/(start.strftime('%Y%m%dT%H%M%S%fZ')+'.json')
        with file.open('x',encoding='utf8') as out:
            json.dump(record,out,ensure_ascii=False,indent=2)
            out.write('\n')
    queue = pending(seeds,history,known)
    (folder/'inbox.jsonl').write_text(''.join(json.dumps(r,ensure_ascii=False)+'\n' for r in queue),'utf8')
    return results, queue
