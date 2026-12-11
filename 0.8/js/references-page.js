/**
 * js/references-page.js — Page 4 (References, AI Use, and Contributions): the evidence register, the
 * declaration of AI use and who did what, all from the design spec.
 * Author: Dev Team (Romilton Sumawang, Michael Doron). Built with Claude (Anthropic); see the AI-use declaration on Page 4.
 */
(function () {
  'use strict';
  const E = window.Ethos, M = E.M, C = E.C, h = E.h;
  const app = document.getElementById('app');
  const anchor = E.anchor();

  const back = E.backLink();
  if (back) app.appendChild(back);
  app.append(h('div', { class: 'kicker' }, 'Sources, AI use, who did what'),
    h('h1', { class: 'h-page', style: { marginBottom: '36px' } }, 'References, AI Use, and Contributions'));

  // Evidence register
  const verified = M.evidence.filter(e => e.by && e.by !== '[TBD]').length;
  const rows = {};
  app.appendChild(h('section', { 'aria-labelledby': 'ev-h' },
    h('div', { class: 'bar-head' }, h('h2', { class: 'title sm', id: 'ev-h' }, 'Evidence register'),
      h('span', { class: 'note' }, M.evidence.length + ' sources · APA style · ' + verified + ' verified by a member')),
    M.evidence.map(e => {
      const toVerify = e.by === '[TBD]' || /\[TBD\]/.test(e.where);
      const used = e.rules && e.rules !== 'none' ? 'Used in ' + e.rules + (e.also ? '; also ' + e.also : '') : (e.also ? 'Used in ' + e.also : 'Context source');
      const row = h('div', { class: 'ev-row', id: e.id },
        h('span', { class: 'eid' }, e.id),
        h('span', null, h('span', { class: 'cite' }, e.cite, toVerify ? h('span', { class: 'new' }, 'TO VERIFY') : null), e.use ? h('span', { class: 'use' }, e.use) : null, h('span', { class: 'rules' }, used)),
        h('span', { class: 'ver' }, h('span', null, 'Verified by ' + e.by), h('span', { class: 'muted' }, e.where),
          // §3.8 "Second check": shown once a second member is named ("—" means one member checked it)
          e.second && e.second !== '—' ? h('span', { class: 'muted' }, 'Second check: ' + e.second) : null));
      rows[e.id] = row;
      return row;
    })));

  // Declaration of AI use (design spec §7) and who did what (from the spec's version log)
  const alias = { 'Jess David Doria': ['JD'], 'Sharmaine Cruz': ['Sharmaine'], 'Samuel Balmedina': ['Sam'], 'Michael Bernard Bryan Doron': ['Bry', 'Michael'], 'Bry Doron': ['Bry', 'Michael'], 'Romilton Sumawang': ['Romilton'] };
  const people = C.group.contentTeam.map(n => ({ n, team: 'Content Team' })).concat(C.group.devTeam.map(n => ({ n, team: 'Dev Team' })));
  // First sentence of a log note: ends at ". " + capital letter outside brackets, so "(NPC Circular No. 2023-04 …)" stays whole
  const sentences = t => {
    const out = [];
    let depth = 0, from = 0;
    for (let i = 0; i < t.length - 2; i++) {
      const c = t[i];
      if (c === '(' || c === '[') depth++;
      else if ((c === ')' || c === ']') && depth > 0) depth--;
      else if (c === '.' && !depth && t[i + 1] === ' ' && /[A-Z]/.test(t[i + 2])) { out.push(t.slice(from, i + 1)); from = i + 2; }
    }
    return out.concat(t.slice(from));
  };
  // Authors joined by "," worked on the whole entry, so each gets its first sentence. Authors on separate lines of the
  // author cell (kept as "Sam / Michael") each wrote their own paragraph of the change, in the same order: the first
  // author gets the first paragraph, the last author the last one. Each part shows its first sentence.
  const authors = x => x.author.replace(/\([^)]*\)/g, '').split(/[,/]/).map(a => a.trim()).filter(Boolean);
  const partOf = (x, keys) => {
    const au = authors(x), i = au.findIndex(a => keys.indexOf(a) >= 0);
    let ps = x.change.split('\n').map(p => p.trim()).filter(Boolean);
    if (x.author.indexOf('/') < 0 || au.length < 2) return sentences(ps[0] || '')[0];
    if (ps.length < au.length) ps = sentences(ps.join(' '));  // no paragraph breaks: fall back to sentences
    return sentences(i === au.length - 1 ? ps[ps.length - 1] : ps[i])[0];
  };
  const did = name => {
    const keys = alias[name] || [name.split(' ')[0]];
    const v = C.versionLog.filter(x => authors(x).some(a => keys.indexOf(a) >= 0));
    // A part that repeats a line of the member's own summary (OWN, below) is shown once, in the summary.
    const said = ((typeof OWN !== 'undefined' && OWN[name]) ? OWN[name].lines : []).map(l => l.replace(/\s+/g, ' ').replace(/\.$/, ''));
    const out = v.map(x => {
      const part = partOf(x, keys);
      return said.indexOf(part.replace(/\s+/g, ' ').replace(/\.$/, '')) >= 0 ? null : 'v' + x.version + ' — ' + part;
    }).filter(Boolean);
    return out.length || said.length ? out : ['[TBD]'];
  };
  // A member's own summary of their contributions, shown before their version-log entries. The same lines are in the
  // spec's §8.5 version log (v0.8); change both together. Other members can be added the same way.
  const OWN = {
    'Romilton Sumawang': {
      lines: [
        'Conceived, designed and built three website mock-ups (Proposals A–C) and gathered the team’s feedback to choose a direction.',
        'Reviewed the design spec against the brief, logged every review point in a tracker, led the fixes in the spec (v0.7) and applied them to the Proposal D draft.',
        'Building on both, conceived, designed and built the Proposal D website and handed it to Michael Doron to host on GitHub Pages.'],
      note: 'AI-assisted (Claude); see the Declaration of AI use.' },
    'Michael Bernard Bryan Doron': {
      lines: [
        'Built the testing suite that checks each version of the site against the design spec: its test cases, its usability requirements, and whether every lever follows the scoring formula.',
        'Reviewed the review points in the v0.7 document and ran the test cases against the 0.7 site, which shaped v0.7.1.',
        'Published each version of the pages, from the mock-ups to the latest build, to the GitHub repository and checked that every page loads as expected.'],
      note: 'The testing suite was AI-assisted (Claude); see the Declaration of AI use.' },
  };
  const own = name => (OWN[name] ? OWN[name].lines.map(t => h('span', { class: 'own' }, t))
    .concat(OWN[name].note ? [h('span', { class: 'own-note' }, OWN[name].note)] : []) : []);
  app.appendChild(h('div', { class: 'split' },
    h('section', { class: 'ai', 'aria-labelledby': 'ai-h' },
      h('h2', { id: 'ai-h', style: { margin: 0, font: '500 26px/1.1 var(--serif)', borderBottom: '2px solid var(--ink)', paddingBottom: '10px' } }, 'Declaration of AI use'),
      h('div', { class: 'g3 head', 'aria-hidden': 'true' }, h('span', null, 'Tool'), h('span', null, 'How and why'), h('span', null, 'How we verified')),
      C.aiUse.map(a => h('div', { class: 'g3 row' }, h('span', null, a.tool), h('span', null, a.task), h('span', null, a.verified))),
      h('p', { class: 'caption' }, 'The simulator itself uses no AI: every score comes from the published rules on How the Model Works.')),
    h('section', { class: 'who', 'aria-labelledby': 'who-h' },
      h('h2', { id: 'who-h', style: { margin: 0, font: '500 26px/1.1 var(--serif)', borderBottom: '2px solid var(--ink)', paddingBottom: '10px' } }, 'Who did what'),
      h('div', { class: 'who-grid' }, people.map(p => [
        h('span', null, p.n, h('span', { class: 'team' }, p.team)),
        h('span', { class: 'did' }, own(p.n), did(p.n).map(t => h('span', null, t)))])),
      h('p', { class: 'caption' }, 'Each member’s own summary where given, then their entries in the design spec’s version log. Confirm before submission.'))));

  if (anchor && rows[anchor]) {
    rows[anchor].classList.add('flash');
    setTimeout(() => rows[anchor].scrollIntoView({ block: 'center' }), 60);
  }
})();
