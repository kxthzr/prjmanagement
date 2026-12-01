#!/usr/bin/env python3
"""
Turns the "MPS Parsed Content" export into bubble files for the dashboard.

  python tools/build_school_bubbles.py  <path-to-unzipped-export>  [site-folder]

Keeps ONLY: forms/files (md_drive, md_pdf, md_office) and calendars (md_calendar).
Skips: directory, images, web pages/announcements, newsletters, teacher Google Sites, external sites.
Writes: js/data/bubbles/generated/*.js and index.js (topic bubbles, Schools, Calendars).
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
    if part in SKIP_PARTS - {'www'}:
        continue
    for sub in (FILE_DIRS if part != 'www' else []):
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
        if title.startswith('Series'):
            m = re.match(r'[\d.,]+', x['t'].strip()); return m.group(0).strip('.,')[:6] if m else '#'
        m = re.search(r'[A-Za-z0-9]', x['t']); return (m.group(0).upper() if m and m.group(0).isalpha() else '#') if m else '#'
    return [{'t': f'{title} ({ch(c[0])} to {ch(c[-1])})' if ch(c[0]) != ch(c[-1]) else f'{title} ({ch(c[0])})', 'c': c}
            for c in (leaves[i:i + size] for i in range(0, len(leaves), size))]

# ---- classification --------------------------------------------------------------------------------
# Every district file is filed under ONE topic bubble. Rules run top to bottom; first match wins.
TOPICS = [
    ('budget-finance',      r'budget|\bafr\b|intent to award|p-?card|cost sheet|\bwan\b|bonds|act fund|fund disb|audit|financ|levy|\bbond\b|expenditure|purchas|invoice|mileage|reimburs|\bw-?9\b|vendor|\bbids?\b|\brfp\b|property tax|valuation'),
    ('board-policies',      r'agenda|minutes|approval of|meeting packet|committee meeting|special meeting|board (meeting|packet|of education)|\bpolic(y|ies)\b|regulation|resolution|bylaw|\bboard\b'),
    ('human-resources',     r'benefit|wellness|eyemed|vision|pharm|clinic|hospital|indemn|hipaa|\bwex\b|cvs|urgent|immediate care|emergency room|screening|premium|eye360|cancer|\bhsa\b|insurab|supplemental pay|hourly|\bppo\b|\bsbc\b|supplemental life|marketplace|pay schedule|cobra|\bhsa\b|\bfsa\b|dental|salary|compens|\bleave\b|fmla|insurance|retire|payroll|evaluat|substitute|employ|hiring|certificated|classified|negotiat|stipend|401|403\(?b|tuition reimb|\bw-?4\b|job description|\bhr\b'),
    ('technology',          r'technolog|device|acceptable use|chromebook|digital|software|password|helpdesk|ipad|wi-?fi|network|data privacy|cyber|one-to-one|1:1'),
    ('activities-athletics',r'athlet|spectator|\bsports?\b|activit|booster|eligib|football|basketball|cheer|dance|\bband\b|choir|theat|\bclub|swim|golf|tennis|track|wrestl|volleyball|softball|baseball|soccer|\bnsaa\b|physical exam'),
    ('professional-development', r'professional development|framework|icoach|\bplc\b|organizer|observation|orientation|strategic planning|smart goals|scoring matrix|vocabulary|comprehension|feedback tool|induction|\bmim\b|training|workshop|curriculum|instruction|assessment|standards|literacy|mentor|coaching|\bpd\b|learning|teaching|syllab'),
    ('student-services',    r'supply|supplies|course description|brochure|kindergarten|high ability|summer school|early dismissal|round-?up|montessori|scholarship|career academy|early college|enroll|registration|student|health|immuniz|medic|special ed|\biep\b|\b504\b|attendance|transcript|residen|transfer|handbook|\bbus\b|transport|lunch|meal|menu|nutrition|food|counsel|safety|bully|disciplin|homeless|mckinney|\bell\b|\besl\b|family|parent|vaccin|nurse|abuse|release of'),
    ('calendars-hours',     r'calendar|bell schedule|school hours|early out|no school|holiday'),
]
def norm(l): return (l['t'] + ' ' + l['u'].rsplit('/', 1)[-1]).lower().replace('_', ' ').replace('-', ' ')
POLICY_NO = re.compile(r'^(\d{4}\.\d|[13-9]\d{3}\b|10,\d{3})')   # board policy numbers like 5470.1 or 1235 (2xxx without a dot is ambiguous with years)
def topic_of(d):
    if POLICY_NO.match(d['title'].strip()): return 'board-policies'
    h = (d['title'] + ' ' + d['url'].rsplit('/', 1)[-1]).lower().replace('_', ' ').replace('-', ' ')
    for name, rx in TOPICS:
        if re.search(rx, h): return name
    return 'staff-resources'

SUBS = {
 'budget-finance': [('Budget documents', r'budget'), ('Audits & financial reports', r'audit|financ|expenditure'), ('Levy, bond & property tax', r'levy|bond|tax|valuation'),
                    ('Purchasing, bids & vendors', r'purchas|bid|rfp|vendor|invoice|w 9'), ('Mileage & reimbursement forms', r'mileage|reimburs')],
 'board-policies': [('Board agendas & packets', r'agenda|packet'), ('Board minutes', r'minutes'), ('Policies & regulations', r'^\d{4}|^10 ?\d{3}|polic|regulation|bylaw'), ('Resolutions', r'resolution')],
 'human-resources': [('Wellness, vision & medical plans', r'wellness|vision|eyemed|pharm|clinic|hospital|indemn|hipaa|wex|cvs|urgent|immediate care|emergency room|screening|premium|eye360|cancer|hsa|insurab'), ('Benefits & insurance', r'benefit|insurance|401|403|retire'), ('Pay, salary & stipends', r'salary|compens|payroll|stipend'), ('Leave & absences', r'leave|fmla|absence'),
                     ('Evaluation', r'evaluat'), ('Hiring & job descriptions', r'hiring|employ|job|certificated|classified|substitute'), ('Negotiated agreements', r'negotiat|agreement|contract')],
 'technology': [('Policies & acceptable use', r'acceptable|polic|privacy|cyber'), ('Devices & one-to-one', r'device|chromebook|ipad|one to one|1:1'), ('Accounts & passwords', r'password|account|login|helpdesk')],
 'activities-athletics': [('Athletics & sports forms', r'athlet|sport|eligib|physical|nsaa|football|basketball|volleyball|wrestl|swim|golf|tennis|track|soccer|softball|baseball'),
                          ('Fine arts', r'band|choir|theat|music|dance|art'), ('Clubs & boosters', r'club|booster')],
 'professional-development': [('Frameworks & curriculum', r'framework|curriculum|instruction|standards|literacy|learning|teaching'), ('Coaching & observation tools', r'icoach|plc|organizer|observation|feedback|smart goals|scoring|coach'), ('Assessment', r'assess|test'), ('Training & workshops', r'training|workshop|pd|mentor|coach')],
 'student-services': [('School supply lists', r'suppl'), ('Programs, courses & brochures', r'course description|brochure|kindergarten|high ability|summer school|montessori|steam|career academy|early college|round up|framework'), ('Enrollment & registration', r'enroll|registration|residen|transfer|transcript'), ('Health & nursing', r'health|immuniz|medic|nurse|vaccin'),
                      ('Special education & supports', r'special ed|iep|504|\bell\b|esl|counsel|homeless|mckinney'), ('Transportation & food', r'bus|transport|lunch|meal|menu|nutrition|food'),
                      ('Safety & conduct', r'safety|bully|disciplin|abuse|handbook'), ('Attendance', r'attendance')],
 'calendars-hours': [('Printable calendars', r'calendar'), ('Hours & schedules', r'hours|schedule|early out|no school|holiday')],
 'staff-resources': [('Volunteers & visitors', r'volunteer|visitor|background'), ('Facility use & travel', r'facility|facilities|travel|rental|use account'), ('Ads & communications', r'\bad\b|ads|advert|color ad|bookmark|brochure|flyer|logo')],
}

def year_of(l):
    m = re.search(r'(20[0-3]\d)', l['t']) or re.search(r'(20[0-3]\d)', l['u'])
    return m.group(1) if m else None

def listing(label, items, topic=None):
    items = sorted(items, key=lambda x: x['t'].lower())
    if len(items) <= 50: return items
    if label.startswith('Policies'):                              # board policies: one folder per policy series (1000s, 2000s ...)
        g = collections.defaultdict(list)
        for l in items:
            m = re.match(r'(\d)', l['t'].strip().replace(',', '')); g[(m.group(1) + '000') if m else 'Other'].append(l)
        return [{'t': f'Policy series {k}s' if k != 'Other' else 'Other policies', 'c': g[k] if len(g[k]) <= 50 else chunk(f'Series {k}', g[k], 40)} for k in sorted(g)]
    if topic in ('board-policies', 'budget-finance'):          # long meeting/budget lists: one folder per year, newest first, old years in an archive
        g = collections.defaultdict(list)
        for l in items: g[year_of(l) or 'Undated'].append(l)
        def yf(y): return {'t': f'{label}: {y}', 'c': g[y] if len(g[y]) <= 50 else chunk(f'{label} {y}', g[y], 40)}
        recent = [y for y in sorted(g, reverse=True) if y == 'Undated' or int(y) >= 2020]
        old = [y for y in sorted(g, reverse=True) if y != 'Undated' and int(y) < 2020]
        out = [yf(y) for y in recent]
        if old: out.append({'t': f'{label}: archive ({old[-1]} to {old[0]})', 'c': [yf(y) for y in old]})
        return out
    return chunk(label, items, 40)

def organise(topic, leaves):
    subs, rest = [], list(leaves)
    for name, rx in SUBS[topic]:
        mine = [l for l in rest if re.search(rx, norm(l))]
        if not mine: continue
        rest = [l for l in rest if l not in mine]
        subs.append({'t': name, 'c': listing(name, mine, topic)})
    if rest:
        label = 'More forms & files' if subs else 'Forms & files'
        subs.append({'t': label, 'c': listing(label, rest, topic)})
    return subs

# ---- district files -> topic bubbles ----------------------------------------------------------------
www_docs, seen_w = [], set()
for sub in FILE_DIRS:
    for p in sorted(glob.glob(os.path.join(SRC, 'contexts/www', sub, '*.md'))):
        meta, body = read(p); url = meta.get('url', '')
        if url and url not in seen_w and host_ok(url) and len(body.strip()) >= 60:
            seen_w.add(url); www_docs.append(dict(part='www', url=url, meta=meta, body=body, title=clean_title(meta, body, p), tok=words(body[:4000])))
for d in www_docs: df.update(set(d['tok']))
N = len(docs) + len(www_docs)
by_topic = collections.defaultdict(list)
for d in www_docs: by_topic[topic_of(d)].append(leaf('district', d, 'district'))

def cal_leaf(c, prefix):
    return {'t': c['title'], 'u': c['url'], 'k': cal_keywords(c) + ' ' + prefix, 'id': leaf_id(prefix + '-cal', c['url'], c['title']), 'leaf': 1}

# ---- calendars: level -> school -> calendar ---------------------------------------------------------
cal_levels = {'elementary': [], 'middle': [], 'high': []}
seen_c = set()
for part in sorted({c['part'] for c in cals if c['part'] != 'www'}):
    name = school_name(part); kids = []
    for c in cals:
        if c['part'] == part and c['url'] not in seen_c:
            seen_c.add(c['url']); kids.append(cal_leaf(c, name.lower() + ' ' + part))
    if kids:
        if len(kids) == 1: kids[0]['t'] = f'{name}: events calendar'
        cal_levels[level(name)].append({'t': name, 'c': kids})
dc = {}
for c in cals:
    if c['part'] == 'www' and c['url'] not in seen_c:
        seen_c.add(c['url']); dc[c['url']] = cal_leaf(c, 'district')
district_cals = sorted({x['t']: x for x in dc.values()}.values(), key=lambda x: x['t'])

# ---- schools: level -> school -> forms ----------------------------------------------------------------
SCHOOL_SUBS = [('Registration, fees & supplies', r'regist|enroll|fee|suppl|form|waiver|permission|consent'),
               ('Handbooks, policies & guides', r'handbook|polic|guide|expect|procedure|manual|plan'),
               ('Activities & athletics', r'athlet|sport|activit|club|band|choir|theat|cheer|dance|coach'),
               ('Lunch, bus & transportation', r'lunch|menu|bus|transport|pickup|drop ?off|carpool|pick up'),
               ('Schedules & hours', r'schedule|bell|hours|calendar|early out|conference')]
school_levels = {'elementary': [], 'middle': [], 'high': []}
for part in sorted({d['part'] for d in docs}):
    name = school_name(part)
    mine = [leaf(part, d, name.lower() + ' ' + part) for d in docs if d['part'] == part]
    if not mine: continue
    if len(mine) <= 15: kids = sorted(mine, key=lambda x: x['t'].lower())
    else:
        kids, rest = [], mine
        for sname, rx in SCHOOL_SUBS:
            hit = [l for l in rest if re.search(rx, norm(l))]
            if hit:
                rest = [l for l in rest if l not in hit]
                kids.append({'t': sname, 'c': listing(sname, hit)})
        if rest: kids.append({'t': 'Other forms & files', 'c': listing('Other', rest)})
    school_levels[level(name)].append({'t': name, 'c': kids})

# ---- write ----------------------------------------------------------------------------------------------
GEN = os.path.join(OUT, 'generated'); os.makedirs(GEN, exist_ok=True)
for f in glob.glob(os.path.join(GEN, '*.js')): os.remove(f)
for old in ['elementary-schools', 'middle-schools', 'high-schools', 'district-forms-files']:
    try: os.remove(os.path.join(OUT, old + '.js'))
    except FileNotFoundError: pass

def write(fname, comment, node):
    js = json.dumps(node, ensure_ascii=False, separators=(',', ':')).replace('},{', '},\n{')
    open(os.path.join(GEN, fname + '.js'), 'w', encoding='utf8').write(
        f'// {comment}\n// GENERATED by tools/build_school_bubbles.py. Re-run the tool instead of editing by hand.\nexport default {js};\n')

for topic in ['human-resources', 'board-policies', 'student-services', 'activities-athletics', 'technology', 'professional-development', 'staff-resources']:
    write(topic, f'Extra district forms and files for the {topic} bubble', {'add': organise(topic, by_topic[topic])})
cal_add = [{'t': 'Elementary School Calendars', 'c': cal_levels['elementary']}, {'t': 'Middle School Calendars', 'c': cal_levels['middle']}, {'t': 'High School Calendars', 'c': cal_levels['high']}]
if district_cals: cal_add.append({'t': 'District calendars (incl. translations)', 'c': district_cals})
cal_add += organise('calendars-hours', by_topic['calendars-hours'])
write('calendars-hours', 'Extra calendars: level -> school -> calendar', {'wrap': 'District-wide hours, closings & info', 'add': cal_add})
write('budget-finance', 'Bubble: Budget & Finance', {'t': 'Budget & Finance', 'c': organise('budget-finance', by_topic['budget-finance'])})
write('schools', 'Bubble: Schools (level -> school -> forms)', {'t': 'Schools', 'c': [
    {'t': 'Elementary Schools', 'c': school_levels['elementary']}, {'t': 'Middle Schools', 'c': school_levels['middle']}, {'t': 'High Schools', 'c': school_levels['high']}]})

ORIGINALS = ['calendars-hours', 'human-resources', 'board-policies', 'student-services', 'activities-athletics', 'technology', 'professional-development', 'staff-resources']
ORDER = ['calendars-hours', 'schools', 'human-resources', 'budget-finance', 'board-policies', 'student-services', 'activities-athletics', 'technology', 'professional-development', 'staff-resources']
v = lambda s_: s_.replace('-', '_')
lines = ['// Order here = order of the bubbles on the dashboard.',
         '// Hand-made bubbles live in this folder; generated additions live in ./generated/ (see tools/build_school_bubbles.py).']
for s_ in ORIGINALS: lines += [f"import {v(s_)} from './{s_}.js';", f"import {v(s_)}_extra from './generated/{s_}.js';"]
for s_ in ['schools', 'budget-finance']: lines.append(f"import {v(s_)} from './generated/{s_}.js';")
lines += ['', '// Adds generated folders to a hand-made bubble. If "wrap" is set, the hand-made links are tucked into one folder first.',
          'const merge = (orig, x) => ({ ...orig, c: x.wrap ? [{ t: x.wrap, c: orig.c }, ...x.add] : [...orig.c, ...x.add] });', '', 'export const BUBBLES = [']
lines += [f"  merge({v(s_)}, {v(s_)}_extra)," if s_ in ORIGINALS else f"  {v(s_)}," for s_ in ORDER]
lines += ['];', "export const BASE = 'https://www.mpsomaha.org';", '']
open(os.path.join(OUT, 'index.js'), 'w').write('\n'.join(lines))

def tot(n): return 1 if n.get('leaf') else sum(tot(c) for c in n['c'])
print('topic file counts:', {k: len(x) for k, x in by_topic.items()})
print('calendars:', {k: (len(x), sum(tot(i) for i in x)) for k, x in cal_levels.items()}, 'district', len(district_cals))
print('schools:', {k: (len(x), sum(tot(i) for i in x)) for k, x in school_levels.items()})
