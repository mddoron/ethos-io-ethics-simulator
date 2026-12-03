/**
 * js/references-page.js — Page 4 (References, AI Use, and Contributions): the evidence register, the
 * declaration of AI use and who did what, all from the design spec.
 * Author: [Member Name]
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
        h('span', { class: 'ver' }, h('span', null, 'Verified by ' + e.by), h('span', { class: 'muted' }, e.where), e.second && e.second !== '—' ? h('span', { class: 'muted' }, 'Second check: ' + e.second) : null));
      rows[e.id] = row;
      return row;
    })));

  // Declaration of AI use (design spec §7) and who did what (from the spec's version log)
  const alias = { 'Jess David Doria': ['JD'], 'Sharmaine Cruz': ['Sharmaine'], 'Samuel Balmedina': ['Sam'], 'Bry Doron': ['Bry'], 'Romilton Sumawang': ['Romilton'] };
  const people = C.group.contentTeam.map(n => ({ n, team: 'Content Team' })).concat(C.group.devTeam.map(n => ({ n, team: 'Dev Team' })));
  const firstSentence = t => { const i = t.indexOf('. '); return i >= 0 ? t.slice(0, i + 1) : t; };
  const did = name => {
    const keys = alias[name] || [name.split(' ')[0]];
    const v = C.versionLog.filter(x => x.author.split(/[,(]/).map(a => a.trim()).some(a => keys.indexOf(a) >= 0));
    return v.length ? v.map(x => 'v' + x.version + ' — ' + firstSentence(x.change)) : ['[TBD]'];
  };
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
        h('span', { class: 'did' }, did(p.n).map(t => h('span', null, t)))])),
      h('p', { class: 'caption' }, 'Drawn from the design spec’s version log; confirm before submission.'))));

  if (anchor && rows[anchor]) {
    rows[anchor].classList.add('flash');
    setTimeout(() => rows[anchor].scrollIntoView({ block: 'center' }), 60);
  }
})();
