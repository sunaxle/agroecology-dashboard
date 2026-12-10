/* Forms Library – language / funder handling. No dependencies, no network. */
(function () {
  'use strict';
  var LANGS = ['en', 'es'], FUNDERS = ['kellogg', 'bfrdp'];
  var VERSION = 'v1.0 2026-12';

  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  var params = new URLSearchParams(location.search);
  function pick(name, allowed, def) {
    var v = params.get(name);
    if (allowed.indexOf(v) < 0) v = store('forms.' + name);
    return allowed.indexOf(v) < 0 ? def : v;
  }
  var state = { lang: pick('lang', LANGS, 'en'), funder: pick('funder', FUNDERS, 'kellogg') };

  var T = {
    program: ['UTRGV Agroecology / Hub of Prosperity  ·  Sentli Center for Regenerative Agriculture', 'UTRGV Agroecología / Hub of Prosperity  ·  Sentli Center for Regenerative Agriculture'],
    place: ['Edinburg, Texas · Rio Grande Valley', 'Edinburg, Texas · Valle del Río Grande'],
    evName: ['Event name', 'Nombre del evento'], date: ['Date', 'Fecha'], loc: ['Location', 'Lugar'],
    hosted: ['Hosted by:', 'Organizado por:'], sentli: ['Sentli', 'Sentli'], utrgv: ['UTRGV', 'UTRGV'], joint: ['Joint', 'En conjunto'],
    page: ['Page ___ of ___', 'Página ___ de ___'],
    usdaTitle: ['USDA Nondiscrimination Statement', 'Declaración de no discriminación del USDA'],
    usda1: ['USDA is an equal opportunity provider, employer, and lender.', 'USDA es un proveedor, empleador y prestamista que ofrece igualdad de oportunidades.'],
    usda2: ['In accordance with Federal civil rights law and U.S. Department of Agriculture (USDA) civil rights regulations and policies, this institution is prohibited from discriminating on the basis of race, color, national origin, sex (including gender identity and sexual orientation), religious creed, disability, age, political beliefs, or reprisal or retaliation for prior civil rights activity.',
           'De acuerdo con la ley federal de derechos civiles y los reglamentos y políticas de derechos civiles del Departamento de Agricultura de los EE. UU. (USDA), esta institución tiene prohibido discriminar por motivos de raza, color, origen nacional, sexo (incluyendo identidad de género y orientación sexual), credo religioso, discapacidad, edad, creencias políticas, o represalias por actividades previas de derechos civiles.'],
    usda3: ['Full statement: https://www.usda.gov/non-discrimination-statement', 'Declaración completa (en inglés): https://www.usda.gov/non-discrimination-statement'],
    kel: ['Funded in part by the W.K. Kellogg Foundation.', 'Financiado en parte por la Fundación W.K. Kellogg.'],
    demoTitle: ['Optional demographic information', 'Información demográfica opcional'],
    demoNote: ['Voluntary: used only for required federal reporting.', 'Voluntario: se usa solamente para los informes federales requeridos.'],
    race: ['Race (check all that apply)', 'Raza (marque todas las que correspondan)'],
    raceOpts: [['American Indian or Alaska Native', 'Indio americano o nativo de Alaska'], ['Asian', 'Asiático(a)'], ['Black or African American', 'Negro(a) o afroamericano(a)'], ['Native Hawaiian or Other Pacific Islander', 'Nativo(a) de Hawái u otra isla del Pacífico'], ['White', 'Blanco(a)'], ['Prefer not to answer', 'Prefiero no responder']],
    eth: ['Ethnicity', 'Origen étnico'], ethOpts: [['Hispanic or Latino', 'Hispano o latino'], ['Not Hispanic or Latino', 'No hispano ni latino'], ['Prefer not to answer', 'Prefiero no responder']],
    sex: ['Sex', 'Sexo'], sexOpts: [['Female', 'Femenino'], ['Male', 'Masculino'], ['Prefer not to answer', 'Prefiero no responder']],
    vet: ['Veteran status', 'Condición de veterano'], vetOpts: [['Veteran', 'Veterano(a)'], ['Not a veteran', 'No soy veterano(a)'], ['Prefer not to answer', 'Prefiero no responder']]
  };

  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function t(k) { return 'data-en="' + esc(T[k][0]) + '" data-es="' + esc(T[k][1]) + '"'; }
  function cbList(opts, cls) {
    return '<ul class="cbs ' + (cls || '') + '">' + opts.map(function (o) { return '<li data-en="' + esc(o[0]) + '" data-es="' + esc(o[1]) + '"></li>'; }).join('') + '</ul>';
  }

  function buildToolbar() {
    var bar = document.createElement('div');
    bar.className = 'toolbar noprint';
    bar.innerHTML =
      '<div class="grp"><span class="lbl">Language / Idioma</span><button type="button" data-set-lang="en">English</button><button type="button" data-set-lang="es">Español</button></div>' +
      '<div class="grp"><span class="lbl">Funder / Financiador</span><button type="button" data-set-funder="kellogg">Kellogg</button><button type="button" data-set-funder="bfrdp">BFRDP</button></div>' +
      '<button type="button" class="print" data-print>🖨 Print / Imprimir</button>' +
      '<a class="btn" data-index href="index.html">← Forms Library</a>';
    document.body.insertBefore(bar, document.body.firstChild);
    bar.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-set-lang')) { state.lang = b.getAttribute('data-set-lang'); apply(); }
      else if (b.hasAttribute('data-set-funder')) { state.funder = b.getAttribute('data-set-funder'); apply(); }
      else if (b.hasAttribute('data-print')) { window.print(); }
    });
  }

  function buildHeader(host) {
    var b = document.body;
    var id = b.getAttribute('data-form-id');
    var noEvent = b.getAttribute('data-no-event') === 'true';
    var h = '<div class="prog" ' + t('program') + '></div>' +
      '<div class="small" ' + t('place') + '></div>' +
      '<div class="formtitle"><h1 data-en="' + esc(b.getAttribute('data-title-en')) + '" data-es="' + esc(b.getAttribute('data-title-es')) + '"></h1><span class="formid-top">' + esc(id) + '</span></div>';
    if (!noEvent) {
      h += '<div class="eventblock">' +
        '<div class="f"><span ' + t('evName') + '></span><span class="line"></span></div>' +
        '<div class="f"><span ' + t('date') + '></span><span class="line"></span></div>' +
        '<div class="f"><span ' + t('loc') + '></span><span class="line"></span></div>' +
        '<div class="host"><b ' + t('hosted') + '></b> ' +
        '<ul class="cbs inl" style="display:inline-flex;vertical-align:middle;margin:0 0 0 8px"><li ' + t('sentli') + '></li><li ' + t('utrgv') + '></li><li ' + t('joint') + '></li></ul></div></div>';
    }
    host.innerHTML = h;
  }

  function buildFooter(host) {
    var b = document.body, id = b.getAttribute('data-form-id');
    var h = '';
    if (b.getAttribute('data-demographics') === 'true') {
      h += '<div class="box funder-bfrdp"><h3 ' + t('demoTitle') + '></h3><p class="small"><b ' + t('demoNote') + '></b></p>' +
        '<div class="row2"><div><div class="lab" ' + t('race') + '></div>' + cbList(T.raceOpts) + '</div>' +
        '<div><div class="lab" ' + t('eth') + '></div>' + cbList(T.ethOpts) +
        '<div class="lab" ' + t('sex') + '></div>' + cbList(T.sexOpts, 'inl') +
        '<div class="lab" ' + t('vet') + '></div>' + cbList(T.vetOpts) + '</div></div></div>';
    }
    h += '<div class="box funder funder-bfrdp small"><h3 ' + t('usdaTitle') + '></h3><p ' + t('usda1') + '></p><p ' + t('usda2') + '></p><p ' + t('usda3') + '></p></div>';
    h += '<p class="funder funder-kellogg small"><b ' + t('kel') + '></b></p>';
    h += '<div class="footer"><span>' + esc(id) + ' ' + VERSION + '</span><span ' + t('page') + '></span></div>';
    host.innerHTML = h;
  }

  function expandRepeats() {
    document.querySelectorAll('[data-repeat]').forEach(function (tpl) {
      var n = parseInt(tpl.getAttribute('data-repeat'), 10) || 1;
      tpl.removeAttribute('data-repeat');
      var num = tpl.hasAttribute('data-number');
      var parent = tpl.parentNode, i, c;
      for (i = 1; i < n; i++) { c = tpl.cloneNode(true); parent.appendChild(c); }
      if (num) {
        parent.querySelectorAll('td.num').forEach(function (td, idx) { td.textContent = idx + 1; });
      }
    });
  }

  function translate() {
    document.querySelectorAll('[data-en]').forEach(function (el) {
      var v = el.getAttribute('data-' + state.lang);
      if (v === null) v = el.getAttribute('data-en');
      el.textContent = v;
    });
  }

  function syncUrl() {
    var p = new URLSearchParams(location.search);
    p.set('lang', state.lang); p.set('funder', state.funder);
    try { history.replaceState(null, '', location.pathname + '?' + p.toString()); } catch (e) {}
  }

  function apply() {
    document.documentElement.lang = state.lang;
    document.documentElement.setAttribute('data-funder', state.funder);
    store('forms.lang', state.lang); store('forms.funder', state.funder);
    translate();
    document.querySelectorAll('[data-set-lang]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-set-lang') === state.lang); });
    document.querySelectorAll('[data-set-funder]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-set-funder') === state.funder); });
    var q = '?lang=' + state.lang + '&funder=' + state.funder;
    document.querySelectorAll('a[data-form-link]').forEach(function (a) { a.setAttribute('href', a.getAttribute('data-form-link') + q); });
    document.querySelectorAll('a[data-index]').forEach(function (a) { a.setAttribute('href', 'index.html' + q); });
    var tt = document.body.getAttribute('data-title-en');
    if (tt) document.title = document.body.getAttribute('data-form-id') + ' – ' + (state.lang === 'es' ? document.body.getAttribute('data-title-es') : tt);
    syncUrl();
  }

  function init() {
    var isForm = document.body.hasAttribute('data-form-id');
    if (isForm) {
      var hh = document.getElementById('form-header'); if (hh) buildHeader(hh);
      var ff = document.getElementById('form-footer'); if (ff) buildFooter(ff);
      buildToolbar();
    } else if (document.getElementById('toolbar-slot')) {
      buildToolbar();
      var bar = document.querySelector('.toolbar');
      var ix = bar.querySelector('[data-index]'); if (ix) ix.remove();
      var pr = bar.querySelector('[data-print]'); if (pr) pr.remove();
    }
    expandRepeats();
    apply();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
