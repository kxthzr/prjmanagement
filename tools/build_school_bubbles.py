#!/usr/bin/env python3
"""
Turns the "MPS Parsed Content" export into bubble files for the dashboard.

  python tools/build_school_bubbles.py  <path-to-unzipped-export>  [site-folder]

Keeps ONLY: forms/files (md_drive, md_pdf, md_office) and calendars (md_calendar).
Skips: directory, images, web pages/announcements, newsletters, teacher Google Sites, external sites.
Writes: js/data/bubbles/{elementary-schools,middle-schools,high-schools,district-forms-files}.js and index.js.
Re-run any time the export changes; it overwrites those files only.
"""
import sys, re, json, glob, os, hashlib, math, csv, collections
from urllib.parse import urlparse, unquote

SRC = sys.argv[1] if len(sys.argv) > 1 else '.'
SITE = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(__file__), '..')
OUT = os.path.join(SITE, 'js/data/bubbles')

FILE_DIRS = ['md_drive', 'md_pdf', 'md_office']
SKIP_PARTS = {'gsites', 'smore', 'destiny', 'boardrecordings', 'yap', 'one-to-one', 'safari', 'schoolsearch', 'webforms', 'www'}
OK_HOSTS = ('mpsomaha.org', 'drive.google.com', 'docs.google.com', 'sites.google.com', 'forms.gle', 'calendar.google.com')
ORIGINAL_ORDER = ['human-resources', 'calendars-hours', 'activities-athletics', 'professional-development', 'technology', 'board-policies', 'student-services', 'staff-resources']
GENERATED = ['elementary-schools', 'middle-schools', 'high-schools', 'district-forms-files']

STOP = set('''about above after again also because before being below between both can could does doing done each from further have having here
into just more most much only other over same should some such than that their them then there these they this those through under until very
were what when where which while will with would your yours school schools student students parent parents millard public omaha page pages please
click form date name email phone address number following include included information required need needs must make made like year years
june july august september october november december january february march april may monday tuesday wednesday thursday friday saturday sunday
sheet sheets table document file files view drive google pdf docx xlsx'''.split())

def read(path):
    t = open(path, encoding='utf8', errors='ignore').read()
    m = re.match(r'---\r?\n(.*?)\r?\n---\r?\n?(.*)', t, re.S)
    meta, body = {}, t
    if m:
        body = m.group(2)
        for line in m.group(1).splitlines():
            if ':' in line:
                k, v = line.split(':', 1)
                meta[k.strip()] = v.strip().strip('"')
    return meta, body

def host_ok(url):
    h = (urlparse(url).hostname or '').lower()
    return any(h == o or h.endswith('.' + o) for o in OK_HOSTS)

def words(text):
    return [w for w in re.findall(r'[a-z]{4,}', text.lower()) if w not in STOP]

def clean_title(meta, body, path):
    t = (meta.get('title') or '').strip()
    m = re.search(r'^#\s+(.+)$', body, re.M)
    if (not t or re.fullmatch(r'[\w\-. ]{0,6}|[0-9a-f\-]{16,}', t)) and m:
        t = m.group(1).strip()
    t = re.sub(r'\.(pdf|docx?|xlsx?|pptx?)$', '', t, flags=re.I)
    return (t or os.path.basename(path)[:-3])[:140]

# ---- school names from manifest --------------------------------------------------------------
names = collections.defaultdict(collections.Counter)
with open(os.path.join(SRC, 'manifest.csv'), encoding='utf-8-sig') as f:
    for r in csv.DictReader(f):
        if r['source_type'] == 'md':
            names[r['source_partition']][re.sub(r'\s*-\s*Millard Public Schools.*', '', r['title'].split('|')[-1].strip())] += 1
def school_name(p):
    n = names[p].most_common(1)[0][0]
    return re.sub(r' School$', '', n) if 'Elementary' in n else n
def level(name):
    return 'elementary' if 'Elementary' in name else 'middle' if 'Middle' in name else 'high'

# ---- collect ---------------------------------------------------------------------------------
docs = []        # file docs
cals = []        # calendar docs
for part_dir in sorted(glob.glob(os.path.join(SRC, 'contexts', '*'))):
    part = os.path.basename(part_dir)
    if part in SKIP_PARTS:
        continue
    for sub in FILE_DIRS:
        for p in sorted(glob.glob(os.path.join(part_dir, sub, '*.md'))):
            meta, body = read(p)
            url = meta.get('url', '')
            if not url or not host_ok(url) or len(body.strip()) < 60:
                continue
            docs.append(dict(part=part, url=url, meta=meta, body=body, title=clean_title(meta, body, p)))
    for p in sorted(glob.glob(os.path.join(part_dir, 'md_calendar', '*.md'))):
        meta, body = read(p)
        if meta.get('url'):
            cals.append(dict(part=part, url=meta['url'], meta=meta, body=body, title=re.sub(r'\s*\(\w+\)$', '', (meta.get('title') or 'Calendar').strip())))

# dedupe by url
seen = set(); uniq = []
for d in docs:
    if d['url'] not in seen: seen.add(d['url']); uniq.append(d)
docs = uniq

# ---- keywords (TF-IDF over the body) ----------------------------------------------------------
df = collections.Counter()
for d in docs:
    d['tok'] = words(d['body'][:4000]); df.update(set(d['tok']))
N = len(docs)
def keywords(d, extra=''):
    tf = collections.Counter(d['tok'])
    score = {w: c * math.log(N / (1 + df[w])) for w, c in tf.items() if df[w] < N * 0.2}
    top = [w for w, _ in sorted(score.items(), key=lambda x: -x[1])[:10]]
    path_words = words(unquote(urlparse(d['meta'].get('linked_from', '')).path).replace('-', ' ').replace('/', ' '))
    ctype = {'pdf': 'pdf', 'gdoc': 'document', 'gsheet': 'spreadsheet', 'xlsx': 'spreadsheet', 'docx': 'document'}.get(d['meta'].get('content_type', ''), '')
    out = []
    for w in top + path_words[:4] + [ctype] + extra.split():
        if w and w not in out: out.append(w)
    return ' '.join(out)

def cal_keywords(d):
    ev = re.findall(r'^- (?:[A-Z][a-z]+ \d+(?:, [\d:]+ [AP]M to [\d:]+ [AP]M)? - )(.+)$', d['body'], re.M)
    c = collections.Counter(re.sub(r'[^a-z ]', '', e.lower()).strip() for e in ev)
    return 'calendar events dates schedule ' + ' '.join(e for e, _ in c.most_common(40) if e)

def leaf_id(prefix, url, title):
    return re.sub(r'[^a-z0-9]+', '-', f'{prefix}-{title}'.lower()).strip('-')[:56] + '-' + hashlib.sha1(url.encode()).hexdigest()[:5]

def leaf(prefix, d, extra=''):
    return {'t': d['title'], 'u': d['url'], 'k': keywords(d, extra), 'id': leaf_id(prefix, d['url'], d['title']), 'leaf': 1}

def chunk(title, leaves, size=40):
    """Very long folders are split so the page stays readable."""
    leaves = sorted(leaves, key=lambda x: x['t'].lower())
    if len(leaves) <= size + 10: return leaves
    def ch(x):
        m = re.search(r'[A-Za-z0-9]', x['t']); return (m.group(0).upper() if m and m.group(0).isalpha() else '#') if m else '#'
    return [{'t': f'{title} ({ch(c[0])} to {ch(c[-1])})' if ch(c[0]) != ch(c[-1]) else f'{title} ({ch(c[0])})', 'c': c}
            for c in (leaves[i:i + size] for i in range(0, len(leaves), size))]

# ---- schools -----------------------------------------------------------------------------------
levels = {'elementary': [], 'middle': [], 'high': []}
for part in sorted({d['part'] for d in docs} | {c['part'] for c in cals}):
    name = school_name(part)
    kids = []
    seen_c = set()
    for c in cals:
        if c['part'] == part and c['url'] not in seen_c:
            seen_c.add(c['url'])
            kids.append({'t': c['title'] if len(seen_c) > 1 or 'Calendar' in c['title'] else 'School Events Calendar',
                         'u': c['url'], 'k': cal_keywords(c) + f' {name.lower()}', 'id': leaf_id(part, c['url'], 'calendar'), 'leaf': 1})
    mine = [leaf(part, d, name.lower()) for d in docs if d['part'] == part]
    if mine:
        kids.append({'t': 'Forms & files', 'c': chunk('Files', mine, 40)} if len(mine) > 12 else None)
        if kids[-1] is None: kids.pop(); kids.extend(sorted(mine, key=lambda x: x['t'].lower()))
    if kids: levels[level(name)].append({'t': name, 'c': kids})

# ---- district (www) -----------------------------------------------------------------------------
CATS = [('Budget & Finance', r'budget|financ|audit|levy|bond|expenditure|purchas|mileage|reimburs|tax|invoice|w-?9'),
        ('Human Resources & Benefits', r'benefit|salary|compens|leave|fmla|insurance|retire|payroll|evaluat|substitute|employ|hr |staff|teacher|401|403|stipend'),
        ('Board & Policies', r'board|polic|agenda|minutes|regulation|resolution'),
        ('Transportation & Food', r'bus|transport|lunch|meal|menu|nutrition|food|route'),
        ('Student Services & Enrollment', r'enroll|student|health|immuniz|medic|special ed|iep|attendance|transcript|registration|residen|transfer|handbook'),
        ('Technology', r'technolog|device|acceptable use|chromebook|digital|software')]
def category(d):
    h = (d['title'] + ' ' + d['url']).lower()
    for name, rx in CATS:
        if re.search(rx, h): return name
    return 'Other forms & files'

www_docs, seen_w = [], set()
for sub in FILE_DIRS:
    for p in sorted(glob.glob(os.path.join(SRC, 'contexts/www', sub, '*.md'))):
        meta, body = read(p); url = meta.get('url', '')
        if url and url not in seen_w and host_ok(url) and len(body.strip()) >= 60:
            seen_w.add(url); www_docs.append(dict(part='www', url=url, meta=meta, body=body, title=clean_title(meta, body, p), tok=words(body[:4000])))
for d in www_docs: df.update(set(d['tok']))
N = len(docs) + len(www_docs)
groups = collections.defaultdict(list)
for d in www_docs: groups[category(d)].append(leaf('district', d, 'district'))
district = []
cal_w, seen_cw = [], set()
for c in cals:
    if c['part'] == 'www' and c['url'] not in seen_cw:
        seen_cw.add(c['url']); cal_w.append({'t': c['title'], 'u': c['url'], 'k': cal_keywords(c) + ' district', 'id': leaf_id('district-cal', c['url'], c['title']), 'leaf': 1})
if cal_w: district.append({'t': 'District calendars', 'c': sorted(cal_w, key=lambda x: x['t'])})
for name in [c[0] for c in CATS] + ['Other forms & files']:
    if groups[name]: district.append({'t': name, 'c': chunk(name, groups[name], 40)})

# ---- write ----------------------------------------------------------------------------------------
os.makedirs(OUT, exist_ok=True)
def write(fname, title, node):
    js = json.dumps(node, ensure_ascii=False, separators=(',', ':')).replace('},{', '},\n{')
    open(os.path.join(OUT, fname + '.js'), 'w', encoding='utf8').write(
        f'// Bubble: {title}   (GENERATED by tools/build_school_bubbles.py. Re-run the tool instead of editing by hand.)\nexport default {js};\n')
write('elementary-schools', 'Elementary Schools', {'t': 'Elementary Schools', 'c': levels['elementary']})
write('middle-schools', 'Middle Schools', {'t': 'Middle Schools', 'c': levels['middle']})
write('high-schools', 'High Schools', {'t': 'High Schools', 'c': levels['high']})
write('district-forms-files', 'District Forms & Files', {'t': 'District Forms & Files', 'c': district})

order = ORIGINAL_ORDER + GENERATED
with open(os.path.join(OUT, 'index.js'), 'w') as f:
    f.write('// Order here = order of the bubbles on the dashboard.\n')
    for s in order: f.write(f"import {s.replace('-', '_')} from './{s}.js';\n")
    f.write('\nexport const BUBBLES = [' + ', '.join(s.replace('-', '_') for s in order) + '];\nexport const BASE = \'https://www.mpsomaha.org\';\n')

tot = lambda n: 1 if n.get('leaf') else sum(tot(c) for c in n['c'])
print({k: (len(v), sum(tot(x) for x in v)) for k, v in levels.items()}, 'district', sum(tot(x) for x in district))
