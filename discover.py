"""Manual discovery. Without --fetch this only rebuilds the local review queue."""
import argparse
from collections import defaultdict
from html import escape
from itertools import zip_longest
from urllib.parse import urlsplit
from src.collector.catalog import ROOT, events
from src.collector.discovery import run


def reading_queue(queue):
    """Round robin by first source. Render only already validated HTTP(S) URLs."""
    groups = defaultdict(list)
    for row in queue:
        groups[row['source']].append(row)
    parts = ['''<!doctype html>
<html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'">
<title>待核查线索 · 互联网寻宝</title>
<style>
body{background:#f8f6ef;color:#163b42;max-width:780px;padding:4vw;margin:auto;font:16px/1.7 system-ui;overflow-wrap:anywhere}
small{color:#506665}b{color:#ae4824;letter-spacing:.12em}
h1{font:700 2rem Georgia,serif;margin:10px 0}a{color:#125360;text-decoration-thickness:1px;text-underline-offset:4px}
a:visited{color:#80556b}li{border-top:1px solid #ccd5c8;padding:14px 0}li::marker{color:#637977}
ol{padding-left:2.2em}strong{font-size:1.1rem}p{margin:6px 0 30px}
</style>
<b>INTERNET TREASURE HUNTER　 /　 INBOX</b>''',
             f'<h1>待核查线索 · {len(queue)}</h1>',
             '<p>按来源轮流展示。标题来自公开目录或订阅，目标页未经核查。点击标题将前往外站，正文和交互尚待确认。此页不计入精选或个人足迹。</p><ol>']
    for batch in zip_longest(*groups.values()):
        for r in batch:
            if r is None:
                continue
            parts.append(f"""<li><strong><a target="_blank" rel="noopener noreferrer" href="{escape(r['url'])}">{escape(r['name'])} ↗</a></strong>
<br><small>{escape(urlsplit(r['url']).netloc)}　·　{escape(r['topic'])}　·　{escape(r['discovered'])}　·　
<a href="{escape(r['source'])}" target="_blank" rel="noopener noreferrer">查看来源</a></small></li>""")
    return '\n'.join(parts)+'\n</ol></html>\n'


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--fetch', action='store_true', help='poll configured public seeds once')
    results, queue = run(ROOT/'data/discovery',list(events()),cli.parse_args().fetch)
    for row in results:
        if 'error' in row:
            print(row['name'], row['error'])
        else:
            print(row['name'], f"HTTP {row['http']} / {row['total']} 条 / 首见 {row['new']} / 变化 {row['changed']} / 滑出 {row['missing']}")
    out = ROOT/'build/inbox.html'
    out.parent.mkdir(exist_ok=True)
    out.write_text(reading_queue(queue),'utf8')
    print(f'待核查 {len(queue)} 条 → data/discovery/inbox.jsonl 和 {out}')
    if any('error' in r for r in results):
        raise SystemExit(1)
