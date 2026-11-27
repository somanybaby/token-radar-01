// Token Radar dashboard: a static page over window.RADAR (data.js beside it).
// No fetch, no network, no framework. Views: board, detail per protocol,
// already-trading list, and the method. Hash routes: #/board, #/live,
// #/method, #/detail/<slug>, #/filter/<category>.

(function () {
  'use strict';

  var main = document.getElementById('board');
  var statsBox = document.getElementById('masthead-stats');
  var data = window.RADAR;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function money(n) {
    if (n == null || !isFinite(n)) return '—';
    var abs = Math.abs(n);
    if (abs >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (abs >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (abs >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
    return '$' + Math.round(n);
  }

  function pct(v, digits) {
    if (v == null || !isFinite(v)) return '—';
    var d = digits == null ? 1 : digits;
    return (v > 0 ? '+' : '') + v.toFixed(d) + '%';
  }

  function ageText(days) {
    if (days == null) return '—';
    if (days >= 365) return (days / 365).toFixed(1) + 'y';
    return days + 'd';
  }

  function changeCell(v) {
    if (v == null) return '<span class="flat">—</span>';
    var cls = v > 0 ? 'up' : v < 0 ? 'down' : 'flat';
    return '<span class="' + cls + '">' + pct(v) + '</span>';
  }

  function chainChips(chains) {
    return chains.map(function (c) { return '<span class="chip">' + esc(c) + '</span>'; }).join('');
  }

  if (!data || !Array.isArray(data.rows)) {
    main.innerHTML = '<div class="card"><h2>Data missing</h2><p>This page reads its data from data.js beside it. Open it from the entry folder, where data.js sits next to dashboard/.</p></div>';
    main.setAttribute('aria-busy', 'false');
    window.__shotReady = true;
    return;
  }

  var rows = data.rows;
  var live = data.live || [];
  var bySlug = {};
  rows.forEach(function (r) { bySlug[r.slug] = r; });
  var maxImplied = rows.length ? rows[0].implied_value_usd : 1;

  var categories = [];
  var chainSet = {};
  rows.forEach(function (r) {
    if (r.category && categories.indexOf(r.category) === -1) categories.push(r.category);
    r.chains.forEach(function (c) { chainSet[c] = true; });
  });
  categories.sort();
  var chains = Object.keys(chainSet).sort();

  var state = { q: '', category: '', chain: '', watchlistOnly: false, sort: 'rank' };
  // The watchlist flag rides on the row itself.
  function isWatch(r) {
    return r.on_watchlist === true;
  }

  function setTab(name) {
    document.querySelectorAll('.tabs a').forEach(function (a) {
      if (a.getAttribute('data-tab') === name) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
  }

  function filteredRows() {
    var q = state.q.trim().toLowerCase();
    var out = rows.filter(function (r) {
      if (state.category && r.category !== state.category) return false;
      if (state.chain && r.chains.indexOf(state.chain) === -1) return false;
      if (state.watchlistOnly && !isWatch(r)) return false;
      if (q && r.name.toLowerCase().indexOf(q) === -1 && r.slug.toLowerCase().indexOf(q) === -1) return false;
      return true;
    });
    var s = state.sort;
    out.sort(function (a, b) {
      if (s === 'implied') return b.implied_value_usd - a.implied_value_usd;
      if (s === 'tvl') return b.tvl_usd - a.tvl_usd;
      if (s === 'growth') return (b.change_7d == null ? -Infinity : b.change_7d) - (a.change_7d == null ? -Infinity : a.change_7d);
      if (s === 'age') return (b.age_days == null ? -1 : b.age_days) - (a.age_days == null ? -1 : a.age_days);
      return a.rank - b.rank;
    });
    return out;
  }

  function rowHtml(r) {
    var w = Math.max(2, Math.round((r.implied_value_usd / maxImplied) * 100));
    return '<tr data-slug="' + esc(r.slug) + '" tabindex="0">' +
      '<td><span class="rank">#' + r.rank + '</span>' + (isWatch(r) ? ' <span class="watch">WATCHLIST</span>' : '') + '</td>' +
      '<td><span class="proto-name">' + esc(r.name) + '</span><br><span class="proto-slug">' + esc(r.slug) + '</span></td>' +
      '<td>' + esc(r.category || '—') + '</td>' +
      '<td>' + chainChips(r.chains.slice(0, 3)) + (r.chains.length > 3 ? '<span class="chip">+' + (r.chains.length - 3) + '</span>' : '') + '</td>' +
      '<td class="num">' + money(r.tvl_usd) + '</td>' +
      '<td class="num">' + changeCell(r.change_7d) + '</td>' +
      '<td class="num">' + ageText(r.age_days) + '</td>' +
      '<td class="num"><strong>' + money(r.implied_value_usd) + '</strong><span class="iv-bar"><i style="width:' + w + '%"></i></span></td>' +
      '</tr>';
  }

  function boardView() {
    setTab('board');
    var list = filteredRows();
    var opts = function (items, current, allLabel) {
      var h = '<option value="">' + esc(allLabel) + '</option>';
      items.forEach(function (v) {
        h += '<option value="' + esc(v) + '"' + (v === current ? ' selected' : '') + '>' + esc(v) + '</option>';
      });
      return h;
    };
    var sortOpts = [['rank', 'Rank'], ['implied', 'Implied value'], ['tvl', 'TVL'], ['growth', '7-day change'], ['age', 'Age']]
      .map(function (o) { return '<option value="' + o[0] + '"' + (state.sort === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; })
      .join('');
    var body = list.map(rowHtml).join('');
    main.innerHTML =
      '<section class="card" aria-label="Filters">' +
        '<div class="controls">' +
          '<div><label for="q">Search</label><input id="q" type="search" placeholder="Name or slug" value="' + esc(state.q) + '"></div>' +
          '<div><label for="cat">Category</label><select id="cat">' + opts(categories, state.category, 'All categories') + '</select></div>' +
          '<div><label for="chain">Chain</label><select id="chain">' + opts(chains, state.chain, 'All chains') + '</select></div>' +
          '<div><label for="sort">Sort by</label><select id="sort">' + sortOpts + '</select></div>' +
          '<label class="check"><input id="watch" type="checkbox"' + (state.watchlistOnly ? ' checked' : '') + '> Watchlist only</label>' +
        '</div>' +
        '<p class="result-line">Showing ' + list.length + ' of ' + rows.length + ' ranked protocols &middot; ' + data.watchlist_size + ' on the watchlist, ' + data.early_size + ' early finds below the floor &middot; snapshot ' + esc(data.as_of) + '</p>' +
      '</section>' +
      '<section class="card" aria-label="Ranked board">' +
        (list.length ? '<table class="board"><thead><tr><th>Rank</th><th>Protocol</th><th>Category</th><th>Chains</th><th class="num">TVL</th><th class="num">7d</th><th class="num">Age</th><th class="num">Implied value</th></tr></thead><tbody>' + body + '</tbody></table>'
          : '<p class="empty">No protocol matches these filters. Clear the search or pick another category.</p>') +
      '</section>';
    bindControls();
    bindRows();
  }

  function driversText(r) {
    var parts = [];
    parts.push('TVL ' + money(r.tvl_usd) + ' on ' + r.chains.length + (r.chains.length === 1 ? ' chain' : ' chains'));
    if (r.change_7d != null) parts.push('7-day TVL ' + pct(r.change_7d) + (r.change_7d >= 20 ? ', the fastest growth near the top of the board' : r.change_7d < 0 ? ', shrinking over the last week' : ''));
    if (r.age_days != null) parts.push(r.age_days >= 1095 ? 'tracked for over 3 years, the full maturity weight' : 'tracked for ' + ageText(r.age_days));
    else parts.push('no listing date in the snapshot, so the model assumes one year of age');
    return 'Rank #' + r.rank + ' because: ' + parts.join('; ') + '.';
  }

  function detailView(slug) {
    var r = bySlug[slug];
    if (!r) {
      main.innerHTML = '<div class="card"><h2>Not on the board</h2><p>No ranked protocol has the slug &ldquo;' + esc(slug) + '&rdquo;. <a href="#/board">Back to the board</a></p></div>';
      setTab('board');
      return;
    }
    setTab('board');
    var base = Math.round(r.tvl_usd * data.model.base_multiple);
    function frow(label, value, mult, barPct) {
      return '<tr><td>' + label + '</td><td class="bar-cell"><span class="fbar"><i style="width:' + Math.max(2, Math.min(100, barPct)) + '%"></i></span></td><td class="num">' + value + '</td></tr>';
    }
    var steps = r.farm_steps.map(function (s) {
      var m = s.match(/^(.*?) Cost: (.*?)\. Time: (.*?)\.?$/);
      if (!m) return '<li>' + esc(s) + '</li>';
      return '<li>' + esc(m[1]) + '<br><span class="cost">Cost: ' + esc(m[2]) + ' &middot; Time: ' + esc(m[3]) + '</span></li>';
    }).join('');
    main.innerHTML =
      '<p><a class="back" href="#/board">&larr; Back to the board</a></p>' +
      '<section class="card" aria-label="Protocol detail">' +
        '<div class="detail-head"><h2>' + esc(r.name) + '</h2><span class="muted">Rank #' + r.rank + (isWatch(r) ? ' &middot; <span class="watch">WATCHLIST</span>' : '') + '</span></div>' +
        '<p class="muted small">' + esc(r.slug) + ' &middot; ' + esc(r.category || 'Uncategorised') + ' &middot; ' + chainChips(r.chains) + '</p>' +
        '<dl class="stat-grid">' +
          '<div class="stat"><dt>Implied value</dt><dd>' + money(r.implied_value_usd) + '</dd></div>' +
          '<div class="stat"><dt>TVL</dt><dd>' + money(r.tvl_usd) + '</dd></div>' +
          '<div class="stat"><dt>7-day change</dt><dd>' + (r.change_7d == null ? '—' : pct(r.change_7d)) + '</dd></div>' +
          '<div class="stat"><dt>Tracked since</dt><dd>' + esc(r.listed_at || '—') + ' <small>(' + ageText(r.age_days) + ')</small></dd></div>' +
        '</dl>' +
        '<p>' + esc(driversText(r)) + '</p>' +
        '<h3>How the implied value is built</h3>' +
        '<table class="factors"><thead><tr><th>Factor</th><th></th><th class="num">Value</th></tr></thead><tbody>' +
          frow('Base: TVL &times; ' + data.model.base_multiple, money(base), 0, (base / maxImplied) * 100) +
          frow('Growth multiplier (7d ' + pct(r.change_7d == null ? 0 : r.change_7d) + ')', '&times;' + r.growth_multiplier.toFixed(2), 0, (r.growth_multiplier / 1.6) * 100) +
          frow('Maturity multiplier (' + ageText(r.age_days) + ')', '&times;' + r.maturity_multiplier.toFixed(2), 0, (r.maturity_multiplier / 1.6) * 100) +
          frow('Breadth multiplier (' + r.chains.length + (r.chains.length === 1 ? ' chain' : ' chains') + ')', '&times;' + r.breadth_multiplier.toFixed(2), 0, (r.breadth_multiplier / 1.6) * 100) +
          '<tr><td><strong>Implied value</strong></td><td></td><td class="num"><strong>' + money(r.implied_value_usd) + '</strong></td></tr>' +
        '</tbody></table>' +
        '<h3>Farm plan: six steps</h3>' +
        '<ol class="steps">' + steps + '</ol>' +
        '<p class="muted small">The plan is generated from this protocol&rsquo;s own record (category, chains, TVL, age). It claims no points program and no airdrop: check the protocol&rsquo;s own page for one, and never pay to claim.</p>' +
      '</section>';
  }

  function liveView() {
    setTab('live');
    var body = live.map(function (p) {
      return '<tr><td><span class="proto-name">' + esc(p.name) + '</span><br><span class="proto-slug">' + esc(p.slug) + '</span></td>' +
        '<td>' + esc(p.category || '—') + '</td>' +
        '<td>' + chainChips(p.chains.slice(0, 3)) + '</td>' +
        '<td class="num">' + money(p.tvl_usd) + '</td>' +
        '<td class="num">' + changeCell(p.change_7d) + '</td>' +
        '<td class="num"><strong>' + money(p.mcap_usd) + '</strong></td></tr>';
    }).join('');
    main.innerHTML =
      '<section class="card"><h2>Already trading</h2>' +
      '<p>The ' + live.length + ' largest protocols in the snapshot that already have a token, by market cap. They are not ranked: a token that trades has a market price, so the board shows the market&rsquo;s own value instead of a model&rsquo;s. They are here so the board&rsquo;s implied values can be read against real ones.</p>' +
      '<table class="board"><thead><tr><th>Protocol</th><th>Category</th><th>Chains</th><th class="num">TVL</th><th class="num">7d</th><th class="num">Market cap</th></tr></thead><tbody>' + body + '</tbody></table></section>';
  }

  function methodView() {
    setTab('method');
    var m = data.model;
    main.innerHTML =
      '<section class="card"><h2>How the model works</h2>' +
      '<p>The board ranks ' + rows.length + ' pre-token protocols from a single sealed snapshot of every protocol DefiLlama tracks, fetched ' + esc(data.as_of) + '. A protocol is pre-token when the snapshot records no market cap, no CoinGecko id and no symbol for it. The watchlist (' + data.watchlist_size + ' protocols at or above the $' + (data.floor_usd / 1e6).toFixed(0) + 'M floor) is the floor, never the ceiling: ' + data.early_size + ' more pre-token protocols below the floor are ranked alongside it.</p>' +
      '<div class="formula">implied = max(1, round(<br>&nbsp;&nbsp;tvl &times; ' + m.base_multiple + '&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;# base<br>&nbsp;&nbsp;&times; (1 + clamp(change_7d, ' + m.growth_floor + ', ' + m.growth_cap + ') / 100 &times; ' + m.growth_weight + ') &nbsp;&nbsp;# growth<br>&nbsp;&nbsp;&times; (' + m.maturity_floor + ' + min(age_days, ' + m.maturity_days + ') / ' + m.maturity_days + ' &times; ' + m.maturity_range + ') &nbsp;# maturity<br>&nbsp;&nbsp;&times; (1 + ' + m.breadth_per_chain + ' &times; min(chains, ' + m.breadth_max_chains + ')) &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;# breadth<br>))</div>' +
      '<h3>Constants</h3>' +
      '<table class="constants"><tbody>' +
      '<tr><td>Base multiple (TVL &rarr; value)</td><td class="num">' + m.base_multiple + '</td></tr>' +
      '<tr><td>Growth weight, clamped 7-day change</td><td class="num">' + m.growth_weight + ', ' + m.growth_floor + '% to ' + m.growth_cap + '%</td></tr>' +
      '<tr><td>Maturity floor and range, over days</td><td class="num">' + m.maturity_floor + ' + ' + m.maturity_range + ', ' + m.maturity_days + ' days</td></tr>' +
      '<tr><td>Unknown listing age assumed</td><td class="num">' + m.unknown_age_days + ' days</td></tr>' +
      '<tr><td>Breadth per chain, up to chains</td><td class="num">' + m.breadth_per_chain + ', ' + m.breadth_max_chains + '</td></tr>' +
      '</tbody></table>' +
      '<h3>What counts as a wrapped or staked product (left out)</h3>' +
      '<p>A protocol is not ranked when its category is Bridge, Canonical Bridge, Liquid Staking, Liquid Restaking, Restaked BTC or CEX, when its name ends in a version marker (V2, 2.0 and the like), when its name carries a whole word wrapped, staked or staking, or when its name begins with an exchange&rsquo;s name. A wrapped or staked product of a token that already trades is not a protocol still waiting on a launch of its own.</p>' +
      '<h3>What the numbers are not</h3>' +
      '<p>An implied value is the model&rsquo;s estimate from TVL, growth, age and reach in one snapshot. It is not a prediction that a token will launch, what it will list at, or that any airdrop will happen. A farm plan is a generic set of steps derived from a protocol&rsquo;s category and size; it is not a promise of eligibility or of a reward.</p>' +
      '<div class="note"><strong>Read the board against the market:</strong> the Already trading tab lists the largest tokenised protocols by market cap. A pre-token protocol whose implied value sits far above the market caps of live protocols in its own category is the board disagreeing with the market &mdash; treat that as a flag to look closer, not as a bargain.</div>' +
      '</section>';
  }

  function renderStats() {
    var top = rows[0];
    statsBox.innerHTML =
      '<div><dt>Protocols ranked</dt><dd>' + rows.length + '</dd></div>' +
      '<div><dt>Watchlist</dt><dd>' + data.watchlist_size + '</dd></div>' +
      '<div><dt>Top implied value</dt><dd>' + money(top ? top.implied_value_usd : 0) + '</dd></div>' +
      '<div><dt>Snapshot</dt><dd>' + esc(data.as_of) + '</dd></div>';
  }

  function bindControls() {
    var q = document.getElementById('q');
    var cat = document.getElementById('cat');
    var chain = document.getElementById('chain');
    var sort = document.getElementById('sort');
    var watch = document.getElementById('watch');
    if (q) q.addEventListener('input', function () { state.q = q.value; boardView(); var nq = document.getElementById('q'); nq.focus(); nq.setSelectionRange(nq.value.length, nq.value.length); });
    if (cat) cat.addEventListener('change', function () { state.category = cat.value; boardView(); });
    if (chain) chain.addEventListener('change', function () { state.chain = chain.value; boardView(); });
    if (sort) sort.addEventListener('change', function () { state.sort = sort.value; boardView(); });
    if (watch) watch.addEventListener('change', function () { state.watchlistOnly = watch.checked; boardView(); });
  }

  function bindRows() {
    main.querySelectorAll('tbody tr[data-slug]').forEach(function (tr) {
      tr.addEventListener('click', function () { location.hash = '#/detail/' + tr.getAttribute('data-slug'); });
      tr.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); location.hash = '#/detail/' + tr.getAttribute('data-slug'); }
      });
    });
  }

  function route() {
    var h = location.hash || '#/board';
    var m;
    if ((m = h.match(/^#\/detail\/(.+)$/))) { detailView(decodeURIComponent(m[1])); }
    else if ((m = h.match(/^#\/filter\/(.+)$/))) {
      state.category = decodeURIComponent(m[1]);
      state.q = ''; state.chain = ''; state.watchlistOnly = false; state.sort = 'rank';
      boardView();
    }
    else if (h === '#/live') liveView();
    else if (h === '#/method') methodView();
    else boardView();
    main.setAttribute('aria-busy', 'false');
    window.__shotReady = true;
  }

  renderStats();
  window.addEventListener('hashchange', route);
  route();
})();
