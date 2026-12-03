"""Build the site's data files from the design specification (.docx).

Every word and number the site shows about the model comes from the design doc. Run this after the
doc changes, then reload the pages:

    python tools/extract_from_docx.py "path/to/Credit Scoring Ethics Simulator - Design Specification v0.7.docx"

Writes js/model-data.js (the model) and js/content-data.js (page text). Standard library only (Python 3.8+).
The script stops with an error if the doc's structure or its numbers don't add up, so a bad edit can't
silently reach the site.
"""
import json
import os
import re
import sys
import zipfile
from xml.etree import ElementTree as ET

W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.dirname(HERE)


# ---------- read the .docx into blocks: ('h', level, text) | ('p', text) | ('li', text) | ('t', rows) ----------
def _text(p):
    out = []
    for x in p.iter():
        if x.tag == W + 't':
            out.append(x.text or '')
        elif x.tag == W + 'tab':
            out.append('\t')
        elif x.tag in (W + 'br', W + 'cr'):
            out.append('\n')
    return ''.join(out)


def _style(p):
    ppr = p.find(W + 'pPr')
    if ppr is None:
        return '', False
    s = ppr.find(W + 'pStyle')
    return (s.get(W + 'val') if s is not None else ''), ppr.find(W + 'numPr') is not None


def _cell(tc):
    paras = []
    for p in tc.iter(W + 'p'):
        t = _text(p).strip()
        if t:
            paras.append(t)
    return paras


def read_blocks(path):
    root = ET.fromstring(zipfile.ZipFile(path).read('word/document.xml'))
    out = []

    def walk(node):
        for el in node:
            if el.tag == W + 'p':
                t = _text(el).strip()
                style, is_list = _style(el)
                shaded = el.find(W + 'pPr/' + W + 'shd') is not None
                if not t:
                    continue
                if style.startswith('Heading') and style[-1].isdigit():
                    out.append(('h', int(style[-1]), t))
                elif is_list:
                    out.append(('li', t))
                elif shaded:
                    out.append(('code', t))
                else:
                    out.append(('p', t))
            elif el.tag == W + 'tbl':
                out.append(('t', [[_cell(tc) for tc in tr.findall(W + 'tc')] for tr in el.findall(W + 'tr')]))
            elif el.tag == W + 'sdt':
                c = el.find(W + 'sdtContent')
                if c is not None:
                    walk(c)

    walk(root.find(W + 'body'))
    return out


def fail(msg):
    sys.exit('extract_from_docx: ' + msg)


class Doc:
    def __init__(self, blocks):
        self.b = blocks

    def section(self, prefix):
        """Blocks after the heading that starts with `prefix`, up to the next heading of the same or higher level."""
        for i, b in enumerate(self.b):
            if b[0] == 'h' and b[2].startswith(prefix):
                lvl, out = b[1], []
                for x in self.b[i + 1:]:
                    if x[0] == 'h' and x[1] <= lvl:
                        break
                    out.append(x)
                return out
        fail('heading not found: ' + prefix)

    @staticmethod
    def tables(sec):
        return [x[1] for x in sec if x[0] == 't']

    @staticmethod
    def kind(sec, k):
        return [x[1] for x in sec if x[0] == k]


def txt(cell):
    return ' '.join(cell)


def clean(t):
    """Remove the doc's internal notes (tracker IDs, [VERIFY] and section cross-references) from text shown on the site."""
    t = re.sub(r'\s*\[VERIFY[^\]]*\]', '', t)
    t = re.sub(r'\[TBD:[^\]]*\]', '[TBD]', t)
    t = re.sub(r'\s*\((?:[A-Z]{1,2}-\d{2}(?:\s*[–-]\s*[A-Z]{1,2}-\d{2})?(?:,\s*)?)+\)', '', t)
    t = re.sub(r'\s*\((?:see )?§[^)]*\)', '', t)
    t = re.sub(r',\s*§\d+(?:\.\d+)*', '', t)
    t = re.sub(r';[^;.]*§\d+(?:\.\d+)*', '', t)  # a clause that only points to a doc section, e.g. "; see §6"
    t = re.sub(r'\s{2,}', ' ', t).strip()
    return t


def num(s):
    s = s.strip().replace('−', '-').replace('+', '')
    return int(s) if s else 0


# ---------- extraction ----------
def extract(path):
    D = Doc(read_blocks(path))
    K = ['access', 'fairness', 'accountability', 'privacy', 'sustainability', 'viability', 'security']
    content, model = {}, {}

    # §0 group details
    sec0 = D.section('0. Document control')
    li0 = Doc.kind(sec0, 'li')
    def after(label):
        for t in li0:
            if t.startswith(label):
                return t[len(label):].strip()
        fail('group detail missing: ' + label)
    content['group'] = {
        'name': after('Group name:'),
        'contentTeam': [x.strip() for x in after('Content Team:').split(',')],
        'devTeam': [x.strip() for x in after('Dev Team:').split(',')],
        'repository': clean(after('GitHub repository (public):')),
        'pagesUrl': clean(after('GitHub Pages URL:')),
        'videoUrl': '',          # paste the YouTube embed URL here (or in the doc) when the video is ready
    }
    hdr = Doc.kind(D.b, 'p')[:1]
    content['docTitle'] = 'Credit Scoring Ethics Simulator – Design Specification'
    m = re.search(r'Design Specification (v[\d.]+)', ' '.join(x[1] if x[0] != 't' and x[0] != 'h' else (x[2] if x[0] == 'h' else '') for x in D.b[:3]))
    content['version'] = m.group(1) if m else 'v?'
    dl = next((x[1] for x in D.b[:4] if x[0] == 'p' and 'December' in x[1]), '')
    content['docDate'] = clean(dl.split('·')[0]) if dl else ''

    # §1 problem description
    content['intro'] = clean(Doc.kind(D.section('1. Problem Description'), 'p')[0])
    content['scenario'] = clean(Doc.kind(D.section('1.1 '), 'p')[0])
    sig = [clean(p) for p in Doc.kind(D.section('1.2 '), 'p')]
    if len(sig) != 2:
        fail('§1.2 should have two paragraphs')
    p2 = sig[1]
    try:
        a, b, c = p2.index('Because credit scoring'), p2.index('Locally,'), p2.index('Lenders must therefore')
    except ValueError:
        fail('§1.2 second paragraph changed shape; update the split in extract_from_docx.py')
    content['significance'] = {
        'lead': {'figure': '50%', 'text': sig[0]},
        'facts': [{'figure': '26', 'text': p2[:a].strip()}, {'figure': '5(b)', 'text': p2[a:b].strip()}, {'figure': '11765', 'text': p2[b:c].strip()}],
        'closing': p2[c:].strip(),
    }
    st = Doc.tables(D.section('1.3 '))[0]
    def split_name(s):
        m2 = re.match(r'(.+?) \((.+)\)$', s)
        return (m2.group(1), m2.group(2)) if m2 else (s, '')
    content['stakeholders'] = [dict(zip(['name', 'sub'], split_name(txt(r[0]))), want=txt(r[1]), risk=txt(r[2]), indicators=clean(txt(r[3]))) for r in st[1:]]
    note = Doc.kind(D.section('1.3 '), 'p')
    content['stakeholderNote'] = clean(note[0].split('. ')[0] + '.') if note else ''
    s14 = D.section('1.4 ')
    gq = next(p for p in Doc.kind(s14, 'p') if p.startswith('Guiding question'))
    content['guidingQuestion'] = clean(gq.split(':', 1)[1].strip())
    content['tensions'] = [clean(t) for t in Doc.kind(s14, 'li')]
    s15 = D.section('1.5 Scope')
    seq, cur, lists = [], None, {'in': [], 'out': []}
    for x in s15:
        if x[0] == 'p' and x[1].startswith('In scope'):
            cur = 'in'
        elif x[0] == 'p' and x[1].startswith('Out of scope'):
            cur = 'out'
        elif x[0] == 'p' and x[1].startswith('Disclaimer for the site'):
            content['disclaimer'] = clean(x[1].split(':', 1)[1])
            cur = None
        elif x[0] == 'h':
            cur = None
        elif x[0] == 'li' and cur:
            lists[cur].append(clean(x[1]))
    content['inScope'], content['outScope'] = lists['in'], lists['out']
    content['assumptions'] = [clean(t) for t in Doc.kind(D.section('1.5.1 '), 'li')]
    content['missingPerspectives'] = [clean(t) for t in Doc.kind(D.section('1.5.2 '), 'li')]
    dims = Doc.tables(D.section('1.6 '))[0]
    content['dimensions'] = [{'requirement': txt(r[0]), 'how': clean(txt(r[1])), 'indicators': txt(r[2]), 'topic': clean(txt(r[3])), 'rules': clean(txt(r[4]))} for r in dims[1:]]
    content['dimensionsNote'] = clean(Doc.kind(D.section('1.6 '), 'p')[0])
    content['topic1'] = [clean(t) for t in Doc.kind(D.section('1.7.1 '), 'li')]
    lens_t = Doc.tables(D.section('1.7.2 '))[0]
    content['lensTable'] = [{'lens': txt(r[0]), 'question': txt(r[1]), 'applied': txt(r[2]), 'reading': clean(txt(r[3]))} for r in lens_t[1:]]
    content['lensNote'] = clean(Doc.kind(D.section('1.7.2 '), 'p')[0])
    cm = Doc.tables(D.section('1.7.3 '))
    content['conceptsDrive'] = [{'topic': txt(r[0]), 'concept': txt(r[1]), 'where': clean(txt(r[2]))} for r in cm[0][1:]]
    content['conceptsFraming'] = [{'topic': txt(r[0]), 'concept': txt(r[1]), 'how': clean(txt(r[2]))} for r in cm[1][1:]]
    c79 = Doc.tables(D.section('1.7.4 '))[0]
    content['concepts79'] = [{'topic': txt(r[0]), 'concept': txt(r[1]), 'source': clean(txt(r[2])), 'where': clean(txt(r[3]))} for r in c79[1:]]

    # §3.2 decisions, starting policy, option check
    s32 = D.section('3.2 Decision variables')
    dec_t = Doc.tables(s32)[0]
    start_t = Doc.tables(s32)[1]
    oc_t = Doc.tables(D.section('3.2.1 '))[0]
    NOUN = {'dataSources': 'the data used', 'modelType': 'the model type', 'explanation': 'the explanations', 'humanReview': 'human oversight',
            'fairnessPolicy': 'the fairness safeguards', 'retraining': 'retraining and hosting', 'dataRetention': 'data retention', 'consentFlow': 'the consent flow'}
    decisions = []
    for r in dec_t[1:]:
        did, key = txt(r[0]), txt(r[1])
        opts = []
        for p in r[3]:
            k, lab = p.split(':', 1)
            opts.append({'key': k.strip(), 'label': lab.strip()})
        decisions.append({'id': did, 'key': key, 'label': txt(r[2]), 'noun': NOUN.get(key, key), 'lens': txt(r[5]), 'def': txt(r[4]), 'options': opts})
    DKEY = {d['id']: d['key'] for d in decisions}
    for r in start_t[1:]:
        did = txt(r[0]).split(' ')[0]
        next(d for d in decisions if d['id'] == did)['defaultWhy'] = clean(txt(r[2]))
    rule_of = {}
    for r in oc_t[1:]:
        did = txt(r[0]); m2 = re.match(r'(.+) \((R\d\d)\)$', txt(r[1]))
        d = next(x for x in decisions if x['id'] == did)
        idx = sum(1 for k in rule_of if rule_of[k][0] == did)
        o = d['options'][idx]
        o['short'], o['rule'], o['hint'] = m2.group(1), m2.group(2), txt(r[2])
        rule_of[m2.group(2)] = (did, o['key'])
    sp = [p for p in Doc.kind(s32, 'p') if p.startswith('The default option of every decision')]
    content['startingPolicyIntro'] = clean(sp[0]) if sp else ''
    ss = [p for p in Doc.kind(s32, 'p') if p.startswith('Starting scores (T0)')]
    content['startingScores'] = clean(ss[0]) if ss else ''

    # §3.3 indicators and bands
    s33 = D.section('3.3 ')
    ind_t, band_t = Doc.tables(s33)[0], Doc.tables(s33)[1]
    ABBR = {'access': 'Access', 'fairness': 'Fair', 'accountability': 'Acct', 'privacy': 'Priv', 'sustainability': 'Sust', 'viability': 'Viab', 'security': 'Sec'}
    res_hdr = [txt(c) for c in Doc.tables(D.section('3.10 '))[2][0]][1:8]
    model['indicators'] = [{'id': txt(r[0]), 'key': txt(r[1]), 'label': txt(r[2]), 'short': res_hdr[i], 'abbr': ABBR[txt(r[1])], 'tip': txt(r[3]), 'dim': txt(r[4]), 'zero': txt(r[5]), 'hundred': txt(r[6])} for i, r in enumerate(ind_t[1:])]
    if [i['key'] for i in model['indicators']] != K:
        fail('indicator order changed; the engine expects ' + ', '.join(K))
    model['bands'] = [{'band': txt(r[0]), 'range': txt(r[1]), 'meaning': clean(txt(r[2]))} for r in band_t[1:]]
    content['privacySecurityNote'] = clean(next(p for p in Doc.kind(s33, 'p') if p.startswith('Privacy and Security')))
    content['dataDesignIntro'] = clean(Doc.kind(D.section('3. Data Design'), 'p')[0])

    # §3.5 formula and scales
    s35 = D.section('3.5 ')
    ps = Doc.kind(s35, 'p')
    content['formulaText'] = clean(ps[0])
    content['weightsHow'] = clean(next(p for p in ps if p.startswith('How weights are set')).split('.', 1)[1].strip()) if any(p.startswith('How weights are set') for p in ps) else ''
    content['confidenceHow'] = clean(next(p for p in ps if p.startswith('Evidence confidence')).split('.', 1)[1].strip()) if any(p.startswith('Evidence confidence') for p in ps) else ''
    content['invalidInput'] = clean(next(p for p in ps if p.startswith('Invalid input')).split(':', 1)[1].strip())
    wt, ct = Doc.tables(s35)
    model['weights'] = [{'w': txt(r[0]), 'level': txt(r[1]), 'use': txt(r[2])} for r in wt[1:]]
    model['confidence'] = [{'c': txt(r[0]), 'name': txt(r[1]), 'use': txt(r[2])} for r in ct[1:]]

    # §3.6 matrix + cards, §3.7 interactions + cards
    SHORT = {i['short']: i['key'] for i in model['indicators']}
    SHORT.update({'Acct.': 'accountability', 'Sust.': 'sustainability', 'Viab.': 'viability'})
    mat = Doc.tables(D.section('3.6 Main-effect rule matrix'))[0]
    mh = [txt(c) for c in mat[0]]
    rules = []
    for r in mat[1:]:
        rid = txt(r[0]); did, o = [x.strip() for x in txt(r[1]).split('=')]
        fx = {SHORT[mh[j]]: num(txt(r[j])) for j in range(2, 9) if num(txt(r[j]))}
        rules.append({'id': rid, 'd': DKEY[did], 'o': o, 'fx': fx, 'conf': txt(r[9]), 'ev': [e.strip() for e in txt(r[10]).split(',')]})
    it = Doc.tables(D.section('3.7 Interaction rules'))[0]
    inters = []
    for r in it[1:]:
        when = {}
        for cond in (txt(r[2]), txt(r[3])):
            m2 = re.match(r'(D\d) = (.+)', cond)
            when[DKEY[m2.group(1)]] = [x.strip() for x in m2.group(2).split(' or ')]
        fx = {}
        for part in txt(r[4]).split(','):
            name, v = part.strip().rsplit(' ', 1)
            fx[SHORT[name]] = num(v)
        inters.append({'id': txt(r[0]), 'pair': txt(r[1]), 'when': when, 'fx': fx, 'mech': clean(txt(r[5])), 'conf': txt(r[6]), 'ev': [e.strip() for e in txt(r[7]).split(',')]})

    def cards(prefix):
        out, cur = {}, None
        for x in D.section(prefix):
            if x[0] == 'h' and x[1] == 4:
                m2 = re.match(r'((?:R|X)\d+[ab]?) – (.+) \(([^)]*)\)$', x[2])
                if not m2:
                    fail('card heading not understood: ' + x[2])
                cur = out[m2.group(1)] = {'title': m2.group(2), 'w': []}
            elif cur is not None and x[0] == 't' and txt(x[1][0][0]) == 'Indicator':
                for r in x[1][1:]:
                    cur['w'].append({'ind': SHORT[txt(r[0])], 'level': txt(r[1]), 'delta': num(txt(r[2])) if txt(r[2]) not in ('0', '') else 0, 'why': clean(txt(r[3]))})
            elif cur is not None and x[0] == 'p':
                t = x[1]
                for lab, key in (('Mechanism (why):', 'mech'), ('Course concepts:', 'concepts'), ('Rule-specific assumption:', 'assume'), ('Triggering conditions:', 'trigger')):
                    if t.startswith(lab):
                        cur[key] = clean(t[len(lab):])
                if t.startswith('Evidence:'):
                    cur['ev'] = re.findall(r'E\d\d', t)
                if t.startswith('Confidence:'):
                    cur['conf'] = re.search(r'Confidence: ([ABC])', t).group(1)
                    fm = re.search(r'· (Legal (?:caution|note)): (.+) \((E\d\d)\)$', t)
                    cur['flag'] = {'type': fm.group(1), 'text': fm.group(2), 'ev': fm.group(3)} if fm else None
        return out

    rc, xc = cards('3.6.1 '), cards('3.7.1 ')
    for r in rules:
        c = rc.get(r['id']) or fail('no card for ' + r['id'])
        nz = {w['ind']: w['delta'] for w in c['w'] if w['delta']}
        if nz != r['fx']:
            fail(r['id'] + ': card weights differ from the matrix')
        if set(c['ev']) != set(r['ev']) or c['conf'] != r['conf']:
            fail(r['id'] + ': card evidence or confidence differs from the matrix')
        r.update(title=c['title'], mech=c['mech'], w=c['w'], concepts=c['concepts'], assume=c['assume'], flag=c['flag'])
    for x in inters:
        c = xc.get(x['id']) or fail('no card for ' + x['id'])
        nz = {w['ind']: w['delta'] for w in c['w'] if w['delta']}
        if nz != x['fx']:
            fail(x['id'] + ': card weights differ from the interaction table')
        x.update(title=c['title'], mechLong=c['mech'], w=c['w'], concepts=c['concepts'], assume=c['assume'])
    model['rules'], model['interactions'] = rules, inters

    # §3.8 evidence
    ev_t = Doc.tables(D.section('3.8 '))[0]
    evidence = []
    for r in ev_t[1:]:
        eid = txt(r[0]).split(' ')[0]
        use = txt(r[2])
        m2 = re.match(r'(.*?)\s*Rules?: (.*?)(?:; also (.*))?\.?$', use)
        claim, rlist, also = (m2.group(1), m2.group(2), m2.group(3)) if m2 else (use, '', None)
        if also:
            also = re.sub(r',?\s*§[\d.]+', '', clean(also)).strip(' ,;.')
            if also and also.rstrip('.') in clean(claim):
                also = ''
        evidence.append({'id': eid, 'isNew': '(new)' in txt(r[0]), 'cite': txt(r[1]), 'use': clean(claim), 'rules': rlist.strip(' .'), 'also': also or '',
                         'by': txt(r[3]), 'where': clean(txt(r[4])) or '[TBD]', 'second': clean(txt(r[5]))})
    model['evidence'] = evidence
    EV = {e['id'] for e in evidence}
    for x in rules + inters:
        for e in x['ev']:
            if e not in EV:
                fail(x['id'] + ' cites ' + e + ', which is not in the evidence register')

    # §3.9 explanation rules
    s39 = D.section('3.9 ')
    t39 = Doc.tables(s39)
    sentences = {}
    for r in t39[0][1:]:
        k, s = txt(r[0]), txt(r[1])
        if k.endswith('(interaction)'):
            sentences[k.split(' ')[0]] = s
        else:
            did, short = [x.strip() for x in k.split('=', 1)]
            d = next(x for x in decisions if x['id'] == did)
            o = next(o for o in d['options'] if o['short'] == short)
            sentences[d['key'] + '.' + o['key']] = s
    want = {d['key'] + '.' + o['key'] for d in decisions for o in d['options']} | {x['id'] for x in inters}
    if set(sentences) != want:
        fail('§3.9 needs one sentence per option and per interaction cell')
    model['sentences'] = sentences
    model['lensRules'] = [{'lens': txt(r[0]), 'q': txt(r[1]), 'rule': clean(txt(r[2]))} for r in t39[1][1:]]
    DUTY_TESTS = {  # the "Met when" text in §3.9, written as conditions the engine can check
        'D5 is not "Accuracy only"': {'dec': 'fairnessPolicy', 'not': ['accuracyOnly']},
        'D3 is not "No reasons produced"': {'dec': 'explanation', 'not': ['none']},
        'D4 is not "Fully automated"': {'dec': 'humanReview', 'not': ['none']},
        'D1 is not behavioral data and D7 is "Deleted after 5 years"': {'all': [{'dec': 'dataSources', 'not': ['altBehavioral']}, {'dec': 'dataRetention', 'is': ['minimal']}]},
        'D8 is "Granular opt-in"': {'dec': 'consentFlow', 'is': ['granular']},
        'D6 is not "Weekly · on-premise (Philippine grid)"': {'dec': 'retraining', 'not': ['weeklyGrid']},
    }
    duties = []
    for r in t39[2][1:]:
        cond = txt(r[2])
        if cond not in DUTY_TESTS:
            fail('duty condition changed in the doc; update DUTY_TESTS: ' + cond)
        duties.append({'id': txt(r[0]), 'text': txt(r[1]), 'cond': cond, 'test': DUTY_TESTS[cond]})
    model['duties'] = duties
    p39 = Doc.kind(s39, 'p')
    model['explainRules'] = {k: clean(next(p for p in p39 if p.startswith(lab)).split('.', 1)[1].strip()) for k, lab in
                             (('why', 'Why the scores changed'), ('who', 'Who gains, who loses'), ('tradeoff', 'The trade-off'), ('lenses', 'Lens readings'), ('flags', 'Legal flags'), ('hint', 'Hint'))}

    # §3.10 presets and traces
    s310 = D.section('3.10 ')
    cfg = Doc.tables(s310)[0]
    presets = []
    for r in cfg[1:]:
        name, tag = txt(r[1]).split(' · ', 1)
        presets.append({'key': txt(r[0]), 'name': name, 'tag': tag, 'd': {DKEY['D%d' % i]: txt(r[1 + i]) for i in range(1, 9)},
                        'inter': [] if txt(r[10]) == 'none' else [x.strip() for x in txt(r[10]).split(',')]})
    model['presets'] = presets
    res = Doc.tables(s310)[2]
    model['traceScores'] = {txt(r[0]): {K[j]: int(txt(r[1 + j])) for j in range(7)} for r in res[1:]}

    # §4.2 tests (expected values are checked by tests/engine-tests.html)
    tests = Doc.tables(D.section('4.2 '))[0]
    content['tests'] = [{'id': txt(r[0]), 'category': txt(r[1]), 'input': txt(r[2]), 'expected': txt(r[3]), 'inter': txt(r[4])} for r in tests[1:]]

    # §7 AI use, §8 retired and version log
    ai = Doc.tables(D.section('7. '))[0]
    content['aiUse'] = [{'tool': clean(txt(r[0])), 'task': clean(txt(r[1])), 'verified': clean(txt(r[2]))} for r in ai[1:]]
    content['retired'] = [{'id': txt(r[0]), 'what': txt(r[1]), 'why': clean(txt(r[2]))} for r in Doc.tables(D.section('8.3 '))[0][1:]]
    content['versionLog'] = [{'version': txt(r[0]), 'date': txt(r[1]), 'author': txt(r[2]), 'change': clean(txt(r[3]))} for r in Doc.tables(D.section('8.4 '))[0][1:]]

    # ---------- sanity: recompute the published traces from the published rules ----------
    def calc(d):
        raw = {k: 50 for k in K}
        for r in rules:
            if d[r['d']] == r['o']:
                for k, v in r['fx'].items():
                    raw[k] += v
        for x in inters:
            if all(d[k] in v for k, v in x['when'].items()):
                for k, v in x['fx'].items():
                    raw[k] += v
        return {k: max(0, min(100, raw[k])) for k in K}
    for p in presets:
        if calc(p['d']) != model['traceScores'][p['key']]:
            fail('trace %s in §3.10 does not match the rule tables' % p['key'])

    model['decisions'] = decisions
    model['meta'] = {'baseline': 50, 'min': 0, 'max': 100, 'source': '%s %s' % (content['docTitle'], content['version']), 'docDate': content['docDate']}
    return model, content


def write_js(path, var, obj, source):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    body = json.dumps(obj, ensure_ascii=False, indent=1)
    with open(path, 'w', encoding='utf-8') as f:
        f.write('/**\n * %s — generated by tools/extract_from_docx.py from:\n *   %s\n * Do not edit by hand: change the design doc, then re-run the script.\n */\n' % (os.path.basename(path), source))
        f.write('window.%s = %s;\n' % (var, body))


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    src = sys.argv[1]
    model, content = extract(src)
    name = os.path.basename(src)
    write_js(os.path.join(SITE, 'js', 'model-data.js'), 'ETHOS_MODEL', model, name)
    write_js(os.path.join(SITE, 'js', 'content-data.js'), 'ETHOS_CONTENT', content, name)
    print('model: %d decisions, %d rules, %d interaction cells, %d sources, %d presets' % (len(model['decisions']), len(model['rules']), len(model['interactions']), len(model['evidence']), len(model['presets'])))
    print('wrote js/model-data.js and js/content-data.js')
