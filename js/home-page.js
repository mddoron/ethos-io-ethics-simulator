/**
 * js/home-page.js — Page 1 (Home): group, scenario overview, stakeholders, tensions and the video.
 * All text comes from js/content-data.js (generated from the design spec).
 * Author: Dev Team (Romilton Sumawang, Michael Doron). Built with Claude (Anthropic); see the AI-use declaration on Page 4.
 */
(function () {
  'use strict';
  const E = window.Ethos, C = E.C, h = E.h;
  const app = document.getElementById('app');
  const kicker = (t, extra) => h('div', { class: 'kicker', style: extra }, t);
  const g = C.group;

  // Hero: the case file
  const lines = (arr) => arr.map((x, i) => [i ? h('br') : null, x]);
  app.appendChild(h('section', { class: 'hero' },
    h('div', { class: 'hero-main' },
      kicker('Case file · Credit scoring'),
      h('h1', { class: 'h-display' }, 'Who gets credit when a lender lets an AI decide?'),
      h('p', { class: 'lede' }, C.intro),
      h('div', { class: 'btn-row' },
        h('a', { class: 'btn btn-dark', href: 'simulator.html' }, 'Try the simulator →'),
        h('a', { class: 'btn btn-line', href: 'model.html' }, 'How the model works'))),
    h('aside', { class: 'file-card', 'aria-label': 'File details' },
      h('div', { class: 'head' }, h('strong', null, 'File details'), h('span', { class: 'draft' }, 'FINAL ' + C.version)),
      h('div', { class: 'file-grid' },
        h('span', { class: 'k' }, 'Group'), h('span', null, g.name),
        // F-H1: the full names of all members, as §0 writes them (left out while the spec still has a placeholder)
        g.fullNames && g.fullNames.indexOf('[TBD') < 0 ? [h('span', { class: 'k' }, 'Members'), h('span', null, g.fullNames)] : null,
        h('span', { class: 'k' }, 'Content team'), h('span', null, lines(g.contentTeam)),
        h('span', { class: 'k' }, 'Dev team'), h('span', null, lines(g.devTeam)),
        h('span', { class: 'k' }, 'Lender'), h('span', null, 'Ethos.io, a fictional Philippine digital bank'),
        h('span', { class: 'k' }, 'Decision'), h('span', null, 'Approve or decline a small personal or micro-business loan'),
        h('span', { class: 'k' }, 'Repository'), h('span', null, g.repository || '[TBD]')))));

  // Exhibit A: the video (F-H3). Paste any YouTube link (watch, youtu.be, shorts or embed) into the design doc's group
  // details, or into videoUrl in content-data.js. YouTube only plays /embed/ links inside a page, so other forms are
  // turned into one here; a link that isn't YouTube is used as it is.
  const embedUrl = u => {
    const m = /(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/|v\/)|youtu\.be\/)([\w-]{11})/.exec(u || '');
    return m ? 'https://www.youtube.com/embed/' + m[1] : u;
  };
  const video = g.videoUrl
    ? h('div', { class: 'video' }, h('iframe', { src: embedUrl(g.videoUrl.trim()), title: 'Ethos.io walkthrough video', allow: 'accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture', allowfullscreen: true, loading: 'lazy' }))
    : h('div', { class: 'video', role: 'img', 'aria-label': 'Walkthrough video' }, 'Ethos.io · walkthrough video');
  app.appendChild(h('section', { class: 'exhibit' },
    h('div', { class: 'exhibit-side' }, h('span', { class: 'kicker' }, 'Exhibit A'), h('span', { class: 't' }, 'The walkthrough video'), h('span', { class: 's' }, 'A 10–12 minute walk through the simulator.')),
    video));

  // 1.1 Scenario and guiding question
  app.appendChild(h('section', { class: 'ruled' },
    h('div', { class: 'col-wide' }, kicker('1.1 The scenario', { marginBottom: '14px' }), h('p', { style: { margin: 0 } }, C.scenario)),
    h('div', { class: 'col-narrow' }, kicker('Guiding question', { marginBottom: '14px' }), h('p', { class: 'quote-lg' }, '“' + C.guidingQuestion + '”'))));

  // 1.2 Societal significance
  const sg = C.significance;
  app.appendChild(h('section', { class: 'section' },
    kicker('1.2 Societal significance'),
    h('div', { class: 'lead-fig' }, h('div', { class: 'fig', 'aria-hidden': 'true' }, sg.lead.figure), h('p', null, sg.lead.text)),
    h('div', { class: 'facts' }, sg.facts.map(f => h('div', { class: 'fact' }, h('div', { class: 'fig', 'aria-hidden': 'true' }, f.figure), h('p', null, f.text)))),
    h('p', { class: 'closing' }, sg.closing)));

  // 1.3 Stakeholders: parties to the case
  app.appendChild(h('section', { class: 'section' },
    kicker('1.3 Stakeholders'),
    h('h2', { class: 'h-section' }, 'Parties to the case'),
    h('div', { class: 'grid4 grid-head', 'aria-hidden': 'true' }, h('span', null, 'Stakeholder'), h('span', null, 'What they want'), h('span', null, 'What they risk'), h('span', null, 'Indicators that track their concerns')),
    C.stakeholders.map(s => h('div', { class: 'grid4 grid-row' },
      h('span', null, h('span', { class: 'name' }, s.name), s.sub ? h('span', { class: 'sub' }, s.sub) : null),
      h('span', null, s.want),
      h('span', { class: 'it' }, s.risk),
      h('span', { class: 'inds' }, s.indicators))),
    h('p', { class: 'caption' }, C.stakeholderNote)));

  // 1.4 Problem framing: tensions, each with a brief to try in the Simulator
  app.appendChild(h('section', { class: 'tension-wrap' },
    h('div', null, kicker('1.4 Problem framing'), h('h2', { class: 'h-section', style: { marginBottom: 0 } }, 'Core tensions the model must show')),
    h('ol', { class: 'tensions' }, C.tensions.map((t, i) => {
      const n = String(i + 1).padStart(2, '0');
      return h('li', null, h('span', { class: 'n' }, n), h('span', null, t), h('a', { class: 'btn-tag', href: 'simulator.html#brief=' + (i + 1) }, 'Brief ' + n + ' →'));
    }))));
})();
