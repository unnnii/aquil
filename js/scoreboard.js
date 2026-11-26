/* Heartian Hustle 3.0 — public scoreboard.
 *
 * Reads public_scoreboard(), a SECURITY DEFINER function that returns the
 * scoring rows without exposing the table. The page aggregates the rows by
 * group, ranks the eleven groups, and refreshes every 30 seconds.
 *
 * TV mode (?tv=1 or the button) hides the site chrome and gives the board the
 * whole viewport. It is deliberately layout-only: the same markup works on a
 * phone, a desktop and a vertical 1080x1920 screen.
 */
(function () {
  'use strict';

  var cfg = window.AQUIL_SUPABASE;
  var groups = window.AQUIL_GROUPS || [];
  var refreshMs = (window.AQUIL_SCOREBOARD && window.AQUIL_SCOREBOARD.refreshMs) || 30000;

  var list = document.querySelector('[data-scoreboard-list]');
  var statusEl = document.querySelector('[data-scoreboard-status]');
  var notice = document.querySelector('[data-scoreboard-notice]');
  var updatedFact = document.querySelector('[data-scoreboard-updated]');
  var updatedLine = document.querySelector('[data-scoreboard-updated-line]');
  var refreshButton = document.querySelector('[data-scoreboard-refresh]');
  var tvButton = document.querySelector('[data-scoreboard-tv]');

  if (!cfg || !list || !groups.length) { return; }

  var state = {
    rows: groups.map(function (group) {
      return { group: group, points: 0, entries: 0, updated: null, place: 0 };
    }),
    hasScores: false,
    loaded: false,
    error: false,
    lastUpdated: null
  };

  function api(path) { return cfg.url + '/rest/v1/' + path; }

  function headers() {
    return {
      apikey: cfg.key,
      Authorization: 'Bearer ' + cfg.key,
      'Content-Type': 'application/json'
    };
  }

  function fetchScores() {
    return fetch(api('rpc/public_scoreboard'), {
      method: 'POST',
      headers: headers(),
      body: '{}'
    }).then(function (response) {
      /* A 404 means the scoreboard function has not been installed yet. Show
         the eleven groups at zero rather than an error. */
      if (response.status === 404) { return []; }
      if (!response.ok) { throw new Error('scoreboard unavailable'); }
      return response.json();
    });
  }

  function aggregate(entries) {
    var byGroup = {};
    groups.forEach(function (group) {
      byGroup[group.value] = {
        group: group, points: 0, entries: 0, updated: null, place: 0
      };
    });

    (Array.isArray(entries) ? entries : []).forEach(function (entry) {
      if (!entry || !entry.group_slug) { return; }
      var row = byGroup[entry.group_slug];
      if (!row) { return; }
      row.points += Number(entry.points) || 0;
      row.entries += 1;
      if (entry.updated_at && (!row.updated || entry.updated_at > row.updated)) {
        row.updated = entry.updated_at;
      }
    });

    var rows = groups.map(function (group) { return byGroup[group.value]; });
    var hasScores = rows.some(function (row) { return row.entries > 0; });

    rows.sort(function (a, b) {
      if (b.points !== a.points) { return b.points - a.points; }
      return a.group.label.localeCompare(b.group.label, undefined, { sensitivity: 'base' });
    });

    var place = 0;
    var previous = null;
    rows.forEach(function (row, index) {
      if (row.points !== previous) {
        place = index + 1;
        previous = row.points;
      }
      row.place = place;
    });

    return { rows: rows, hasScores: hasScores };
  }

  function formatUpdatedShort(value) {
    if (!value) { return '—'; }
    var date = new Date(value);
    if (isNaN(date.getTime())) { return '—'; }
    return date.toLocaleString('en-IN', {
      day: '2-digit', month: 'short',
      hour: '2-digit', minute: '2-digit'
    });
  }

  function formatUpdated(value) {
    if (!value) { return 'Waiting for the first result'; }
    var date = new Date(value);
    if (isNaN(date.getTime())) { return 'Waiting for the first result'; }
    return date.toLocaleString('en-IN', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  }

  function setStatus(text, state) {
    if (!statusEl) { return; }
    statusEl.textContent = text;
    statusEl.setAttribute('data-state', state);
  }

  function showNotice(message) {
    if (!notice) { return; }
    notice.textContent = message || '';
    notice.hidden = !message;
  }

  function render() {
    list.textContent = '';
    list.style.setProperty('--group-count', String(state.rows.length));

    state.rows.forEach(function (row) {
      var item = document.createElement('li');
      item.className = 'scoreboard-row';
      item.setAttribute('data-group', row.group.value);
      if (state.hasScores) { item.setAttribute('data-place', String(row.place)); }

      var rank = document.createElement('span');
      rank.className = 'scoreboard-rank';
      rank.textContent = state.hasScores ? String(row.place) : '\u2014';

      var name = document.createElement('span');
      name.className = 'scoreboard-group';
      name.textContent = row.group.label;

      var points = document.createElement('span');
      points.className = 'scoreboard-points';
      points.textContent = String(row.points);
      var unit = document.createElement('span');
      unit.className = 'scoreboard-points-unit';
      unit.textContent = 'pts';
      points.appendChild(unit);

      item.appendChild(rank);
      item.appendChild(name);
      item.appendChild(points);
      item.setAttribute('aria-label',
        (state.hasScores ? 'Rank ' + row.place + '. ' : '') +
        row.group.label + ', ' + row.points + ' points');
      list.appendChild(item);
    });

    if (updatedFact) { updatedFact.textContent = formatUpdatedShort(state.lastUpdated); }
    if (updatedLine) { updatedLine.textContent = formatUpdated(state.lastUpdated); }

    if (state.error) {
      setStatus('Offline', 'offline');
    } else if (state.hasScores) {
      setStatus('Live', 'live');
    } else if (state.loaded) {
      setStatus('No scores yet', 'idle');
    }
  }

  function load(manual) {
    if (manual && refreshButton) {
      refreshButton.disabled = true;
      refreshButton.textContent = 'Refreshing\u2026';
    }

    return fetchScores().then(function (entries) {
      var result = aggregate(entries);
      state.rows = result.rows;
      state.hasScores = result.hasScores;
      state.loaded = true;
      state.error = false;
      state.lastUpdated = null;
      state.rows.forEach(function (row) {
        if (row.updated && (!state.lastUpdated || row.updated > state.lastUpdated)) {
          state.lastUpdated = row.updated;
        }
      });
      showNotice(state.hasScores
        ? ''
        : 'No points have been posted yet. The board updates automatically as results come in.');
      render();
    }).catch(function () {
      state.error = true;
      state.loaded = true;
      showNotice(state.hasScores
        ? 'Could not refresh the latest scores. Showing the last standings received.'
        : 'Live scores are not available yet. Standings will appear here once the first result is posted.');
      render();
    }).then(function () {
      if (manual && refreshButton) {
        refreshButton.disabled = false;
        refreshButton.textContent = 'Refresh';
      }
    });
  }

  /* TV mode ---------------------------------------------------------------- */

  function tvFromUrl() {
    try {
      return new URLSearchParams(window.location.search).get('tv') === '1';
    } catch (e) {
      return false;
    }
  }

  function setTv(on, requestFullscreen) {
    document.body.classList.toggle('is-tv', on);
    if (tvButton) { tvButton.textContent = on ? 'Exit TV mode' : 'TV mode'; }

    try {
      var url = new URL(window.location.href);
      if (on) { url.searchParams.set('tv', '1'); } else { url.searchParams.delete('tv'); }
      window.history.replaceState(null, '', url.pathname + url.search + url.hash);
    } catch (e) {}

    if (requestFullscreen) {
      try {
        if (on && document.documentElement.requestFullscreen) {
          document.documentElement.requestFullscreen().catch(function () {});
        } else if (!on && document.fullscreenElement && document.exitFullscreen) {
          document.exitFullscreen().catch(function () {});
        }
      } catch (e) {}
    }
  }

  if (tvButton) {
    tvButton.addEventListener('click', function () {
      setTv(!document.body.classList.contains('is-tv'), true);
    });
  }

  if (tvFromUrl()) { setTv(true, false); }

  if (refreshButton) {
    refreshButton.addEventListener('click', function () { load(true); });
  }

  var timer = null;

  function startTimer() {
    if (timer) { return; }
    timer = window.setInterval(function () { load(false); }, refreshMs);
  }

  function stopTimer() {
    if (!timer) { return; }
    window.clearInterval(timer);
    timer = null;
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      stopTimer();
    } else {
      load(false);
      startTimer();
    }
  });

  render();
  load(false);
  startTimer();
})();
