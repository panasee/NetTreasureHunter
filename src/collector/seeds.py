"""Extract discovery events from local copies of the two public directories."""
import html
import json
import random
import re
import sys
from pathlib import Path

TOPICS = ("uncategorizable/completionists", "society/psychogeography",
          "humanities/geography", "science/earth-science", "recreation/food-and-drink",
          "uncategorizable", "humanities/language", "technology/hardware",
          "society/death-graves", "arts/architecture")


def blog_links(text):
    links = re.findall(r'<p class="website__intro">\s*<a href="(https?://[^"]+)">([^<]+)</a>', text)
    if not links:
        raise ValueError('没有识别到目录条目')
    return [(html.unescape(title), html.unescape(url)) for url, title in links]


def extract(folder):
    for topic in TOPICS:
        page = folder / topic.split("/")[-1]
        for title, url in blog_links(page.read_text('utf8')):
            yield title, url, "https://ooh.directory/blogs/"+topic+"/", "链接", "ooh.directory → "+topic
    clubs = re.findall(r'<a class="site" [^>]*href="(https?://[^"]+)">([^<]+)</a>', (folder/"512kb.club").read_text("utf8"))
    for url, title in random.Random(20261226).sample(clubs, 110):
        yield html.unescape(title), html.unescape(url), "https://512kb.club/", "随机", "512KB Club → 固定种子 20261226 无放回抽样"


if __name__ == "__main__":
    for name, url, source, strategy, trail in extract(Path(sys.argv[1])):
        print(json.dumps(dict(name=name, url=url, source=source, trail=trail, strategy=strategy,
                         check="线索", final=None, evidence="仅从目录取得外链，未核查目标页", selected=False,
                         reason="待核查，目录收录不作为推荐证据"), ensure_ascii=False))
