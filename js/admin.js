/* Heartian Hustle 3.0 — admin console.
 *
 * Username + password only. The password is checked in Postgres by
 * admin_login(), which returns a random session token. Every read goes
 * through admin_entries(), so the browser never holds a key that can read
 * the tables directly.
 */
(function () {
  'use strict';

  var cfg = window.AQUIL_SUPABASE;
  var EVENTS = window.AQUIL_ACTIVE_EVENTS || window.AQUIL_EVENTS || [];
  var ALL_EVENTS = window.AQUIL_EVENTS || [];
  var GROUPS = window.AQUIL_GROUPS || [];
  var LABELS = window.AQUIL_LABELS || {};
  if (!cfg) { return; }

  /* Scoring offers every competition except the two old unsplit slugs. The
     spot events belong here: they happen at the venue and still earn points. */
  var SCORE_EVENTS = ALL_EVENTS.filter(function (event) {
    return event.slug !== 'table-tennis' && event.slug !== 'carroms';
  });

  var TOKEN_KEY = 'aquil_admin_token';

  var loginPanel = document.querySelector('[data-admin-login]');
  var appPanel = document.querySelector('[data-admin-app]');
  var loginForm = document.querySelector('[data-login-form]');
  var loginError = document.querySelector('[data-login-error]');

  var statsBox = document.querySelector('[data-admin-stats]');
  var table = document.querySelector('[data-admin-table]');
  var countLine = document.querySelector('[data-admin-count]');
  var appError = document.querySelector('[data-admin-error]');
  var searchBox = document.querySelector('[data-admin-search]');
  var eventSelect = document.querySelector('[data-admin-event]');
  var kindSelect = document.querySelector('[data-admin-kind]');

  var scoreForm = document.querySelector('[data-score-form]');
  var scoreId = document.querySelector('[data-score-id]');
  var scoreGroup = document.querySelector('[data-score-group]');
  var scoreEvent = document.querySelector('[data-score-event]');
  var scorePoints = document.querySelector('[data-score-points]');
  var scoreNote = document.querySelector('[data-score-note]');
  var scoreError = document.querySelector('[data-score-error]');
  var scoreStatus = document.querySelector('[data-score-status]');
  var scoreCount = document.querySelector('[data-score-count]');
  var scoreTable = document.querySelector('[data-score-table]');
  var scoreSave = document.querySelector('[data-score-save]');
  var scoreCancel = document.querySelector('[data-score-cancel]');

  var state = {
    token: null,
    data: { batch: [], team: [] },
    kind: 'batch',
    event: '',
    q: '',
    sortKey: 'created_at',
    sortDir: 'desc',
    scores: [],
    scoresReady: false,
    editingScore: null
  };

  var COLUMNS = {
    batch: [
      { key: 'created_at', label: 'Received' },
      { key: 'captain', label: 'Captain' },
      { key: 'captain_roll', label: 'Roll' },
      { key: 'captain_class', label: 'Class' },
      { key: 'captain_year', label: 'Year' },
      { key: 'batch_group', label: 'Group' },
      { key: 'phone', label: 'Contact' },
      { key: 'participants', label: 'Participants' }
    ],
    team: [
      { key: 'created_at', label: 'Received' },
      { key: 'event', label: 'Event' },
      { key: 'team', label: 'Team' },
      { key: 'captain', label: 'Captain' },
      { key: 'captain_roll', label: 'Roll' },
      { key: 'captain_class', label: 'Class' },
      { key: 'captain_year', label: 'Year' },
      { key: 'team_group', label: 'Group' },
      { key: 'phone', label: 'Contact' },
      { key: 'members', label: 'Members' }
    ]
  };

  function memberText(list) {
    return (list || []).map(function (m) {
      var bits = [m && m.name];
      if (m && m.roll) { bits.push(m.roll); }
      if (m && m.course) { bits.push((LABELS.course && LABELS.course[m.course]) || m.course); }
      if (m && m.year) { bits.push((LABELS.year && LABELS.year[String(m.year)]) || m.year); }
      return bits.filter(Boolean).join(' · ');
    });
  }

  function participantText(list) {
    return (list || []).map(function (p) {
      var bits = [p && p.name];
      if (p && p.roll) { bits.push(p.roll); }
      var year = p && (p.year || p.class);
      if (year) { bits.push((LABELS.year && LABELS.year[String(year)]) || ('Year ' + year)); }
      if (p && p.event) { bits.push(label(p.event)); }
      if (p && p.ranking) { bits.push('Ranking ' + p.ranking); }
      return bits.filter(Boolean).join(' · ');
    });
  }

  function groupLabel(slug) {
    return (LABELS.group && LABELS.group[slug]) || slug;
  }

  function label(slug) {
    for (var i = 0; i < ALL_EVENTS.length; i++) {
      if (ALL_EVENTS[i].slug === slug) { return ALL_EVENTS[i].label; }
    }
    return slug;
  }

  function rpc(name, body) {
    return fetch(cfg.url + '/rest/v1/rpc/' + name, {
      method: 'POST',
      headers: {
        apikey: cfg.key,
        Authorization: 'Bearer ' + cfg.key,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    }).then(function (response) {
      return response.text().then(function (raw) {
        var data = null;
        try { data = raw ? JSON.parse(raw) : null; } catch (e) { data = null; }
        if (response.ok) { return data; }

        var message = (data && data.message) || '';
        var error = new Error(message || 'Request failed');
        error.unauthorised = message.indexOf('unauthorised') !== -1;
        error.locked = message.indexOf('locked') !== -1;
        error.setup = message.indexOf('Could not find') !== -1;
        if (error.setup) {
          error.message = 'The database is not set up yet. Run supabase/schema.sql in the SQL editor.';
        }
        throw error;
      });
    });
  }

  /* Sign in ------------------------------------------------------------- */

  function showLoginError(message) {
    if (!loginError) { return; }
    loginError.textContent = message;
    loginError.hidden = false;
  }

  function clearLoginError() {
    if (!loginError) { return; }
    loginError.hidden = true;
    loginError.textContent = '';
  }

  loginForm.addEventListener('submit', function (e) {
    e.preventDefault();
    clearLoginError();

    var button = loginForm.querySelector('button[type="submit"]');
    var username = String(loginForm.elements['username'].value || '').trim();
    var password = String(loginForm.elements['password'].value || '');

    if (!username || !password) {
      showLoginError('Enter your username and password.');
      return;
    }

    button.disabled = true;
    button.textContent = 'Signing in…';

    rpc('admin_login', { p_username: username, p_password: password })
      .then(function (token) {
        if (!token) { throw new Error('Wrong username or password.'); }
        state.token = token;
        try { sessionStorage.setItem(TOKEN_KEY, token); } catch (err) {}
        loginForm.reset();
        return load();
      })
      .catch(function (err) {
        showLoginError(err.locked
          ? 'Too many attempts. Try again in 15 minutes.'
          : (err.message || 'Could not sign in.'));
      })      .then(function () {
        button.disabled = false;
        button.textContent = 'Sign in';
      });
  });

  /* Load ---------------------------------------------------------------- */

  function showApp() {
    if (loginPanel) { loginPanel.hidden = true; }
    if (appPanel) { appPanel.hidden = false; }
  }

  function showLogin() {
    if (appPanel) { appPanel.hidden = true; }
    if (loginPanel) { loginPanel.hidden = false; }
  }

  function signOut(silent) {
    var token = state.token;
    state.token = null;
    try { sessionStorage.removeItem(TOKEN_KEY); } catch (e) {}
    if (token && !silent) {
      rpc('admin_logout', { p_token: token }).catch(function () {});
    }
    state.scores = [];
    state.scoresReady = false;
    cancelScoreEdit();
    renderScores();
    showLogin();
  }

  function load() {
    if (appError) { appError.hidden = true; }
    return rpc('admin_entries', { p_token: state.token })
      .then(function (data) {
        state.data = {
          batch: (data && data.batch) || [],
          team: (data && data.team) || []
        };
        showApp();
        render();
        return loadScores();
      })
      .catch(function (err) {
        if (err.unauthorised) {
          signOut(true);
          showLoginError('Your session expired. Sign in again.');
          return;
        }
        showApp();
        if (appError) {
          appError.textContent = 'Could not load entries. ' + (err.message || '');
          appError.hidden = false;
        }
      });
  }

  function loadScores() {
    if (scoreStatus) { scoreStatus.hidden = true; }
    return rpc('admin_scores', { p_token: state.token })
      .then(function (rows) {
        state.scores = Array.isArray(rows) ? rows : [];
        state.scoresReady = true;
        renderScores();
      })
      .catch(function (err) {
        if (err.unauthorised) {
          signOut(true);
          showLoginError('Your session expired. Sign in again.');
          return;
        }
        state.scores = [];
        state.scoresReady = false;
        renderScores();
        if (scoreStatus) {
          scoreStatus.textContent = err.setup
            ? 'Scores are not available yet. Run supabase/scoreboard.sql, then supabase/scores-admin.sql in the SQL editor.'
            : 'Could not load scores. ' + (err.message || '');
          scoreStatus.hidden = false;
        }
      });
  }

  /* Filters ------------------------------------------------------------- */

  EVENTS.forEach(function (event) {
    var option = document.createElement('option');
    option.value = event.slug;
    option.textContent = event.label;
    eventSelect.appendChild(option);
  });

  GROUPS.forEach(function (group) {
    var option = document.createElement('option');
    option.value = group.value;
    option.textContent = group.label;
    scoreGroup.appendChild(option);
  });

  SCORE_EVENTS.forEach(function (event) {
    var option = document.createElement('option');
    option.value = event.slug;
    option.textContent = event.label;
    scoreEvent.appendChild(option);
  });

  searchBox.addEventListener('input', function () {
    state.q = searchBox.value;
    render();
  });

  eventSelect.addEventListener('change', function () {
    state.event = eventSelect.value;
    if (state.event) {
      for (var i = 0; i < EVENTS.length; i++) {
        if (EVENTS[i].slug === state.event) {
          state.kind = EVENTS[i].kind === 'team' ? 'team' : 'batch';
          kindSelect.value = state.kind;
        }
      }
    }
    render();
  });

  kindSelect.addEventListener('change', function () {
    state.kind = kindSelect.value;
    render();
  });

  document.querySelector('[data-admin-reset]').addEventListener('click', function () {
    state.q = '';
    state.event = '';
    searchBox.value = '';
    eventSelect.value = '';
    render();
  });

  document.querySelector('[data-admin-refresh]').addEventListener('click', load);
  document.querySelector('[data-admin-logout]').addEventListener('click', function () { signOut(false); });

  scoreForm.addEventListener('submit', saveScore);
  scoreCancel.addEventListener('click', cancelScoreEdit);

  /* Render -------------------------------------------------------------- */

  function haystack(row) {
    var parts = Object.keys(row).map(function (key) {
      var value = row[key];
      if (key === 'members') { return memberText(value).join(' '); }
      if (key === 'participants') { return participantText(value).join(' '); }
      if (Array.isArray(value)) { return value.map(label).join(' '); }
      if (key === 'event') { return label(value); }
      return String(value == null ? '' : value);
    });

    /* Also index what the table actually shows, so "Table Tennis", "BCA"
       and "2nd year" match a row that stores a slug or a code. */
    ['captain_class', 'course', 'captain_course', 'batch_group', 'team_group', 'year', 'captain_year']
      .forEach(function (key) {
        if (row[key] !== undefined) { parts.push(cellValue(row, key)); }
      });

    return parts.join(' ').toLowerCase();
  }

  function compare(a, b) {
    var dir = state.sortDir === 'asc' ? 1 : -1;
    var av = a[state.sortKey];
    var bv = b[state.sortKey];

    if (state.sortKey === 'participants') {
      av = participantText(a.participants).join(' ');
      bv = participantText(b.participants).join(' ');
    }

    if (Array.isArray(av)) { av = av.join(', '); }
    if (Array.isArray(bv)) { bv = bv.join(', '); }
    if (av == null) { av = ''; }
    if (bv == null) { bv = ''; }

    if (state.sortKey === 'created_at') {
      return (new Date(av).getTime() - new Date(bv).getTime()) * dir;
    }
    if (typeof av === 'number' && typeof bv === 'number') {
      return (av - bv) * dir;
    }
    return String(av).localeCompare(String(bv), undefined, { numeric: true }) * dir;
  }

  function visibleRows() {
    var source = state.data[state.kind] || [];
    var q = state.q.trim().toLowerCase();

    return source.filter(function (row) {
      if (state.event) {
        if (state.kind === 'batch') {
          var playing = (row.participants || []).some(function (p) {
            return p && p.event === state.event;
          });
          if (!playing) { return false; }
        } else if (row.event !== state.event) {
          return false;
        }
      }
      return !q || haystack(row).indexOf(q) !== -1;
    }).sort(compare);
  }

  function formatDate(value) {
    if (!value) { return '—'; }
    var date = new Date(value);
    if (isNaN(date.getTime())) { return String(value); }
    return date.toLocaleString('en-IN', {
      day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'
    });
  }

  function cellValue(row, key) {
    if (key === 'created_at') { return formatDate(row.created_at); }
    if (key === 'event') { return label(row.event); }
    if (key === 'members') {
      return memberText(row.members).join('\n') || '—';
    }
    if (key === 'participants') {
      return participantText(row.participants).join('\n') || '—';
    }
    if (key === 'batch_group' || key === 'team_group') { return groupLabel(row[key]); }
    var value = row[key];
    if (value === null || value === undefined || value === '') { return '—'; }

    if (key === 'course' || key === 'captain_course') {
      return (LABELS.course && LABELS.course[value]) || String(value);
    }
    if (key === 'year' || key === 'captain_year') {
      return (LABELS.year && LABELS.year[String(value)]) || String(value);
    }
    return String(value);
  }

  function renderStats() {
    var batch = state.data.batch.length;
    var team = state.data.team.length;

    var entries = [
      { label: 'Batch entries', value: batch },
      { label: 'Team entries', value: team },
      { label: 'Total', value: batch + team }
    ];

    EVENTS.forEach(function (event) {
      var count;
      if (event.kind === 'individual') {
        count = state.data.batch.filter(function (row) {
          return (row.participants || []).some(function (p) {
            return p && p.event === event.slug;
          });
        }).length;
      } else {
        count = state.data.team.filter(function (row) {
          return row.event === event.slug;
        }).length;
      }
      entries.push({ label: event.label, value: count });
    });

    statsBox.textContent = '';
    entries.forEach(function (entry) {
      var wrap = document.createElement('div');
      var dt = document.createElement('dt');
      var dd = document.createElement('dd');
      dt.textContent = entry.label;
      dd.textContent = String(entry.value);
      wrap.appendChild(dt);
      wrap.appendChild(dd);
      statsBox.appendChild(wrap);
    });
  }

  function removeEntry(row) {
    var what = state.kind === 'team' ? 'team entry' : 'batch entry';
    var who = row.team || row.captain || 'this entry';
    if (!window.confirm('Delete the ' + what + ' from ' + who + '? This cannot be undone.')) {
      return;
    }
    rpc('admin_delete_entry', { p_token: state.token, p_kind: state.kind, p_id: row.id })
      .then(function () { return load(); })
      .catch(function (err) {
        if (err.unauthorised) {
          signOut(true);
          showLoginError('Your session expired. Sign in again.');
          return;
        }
        if (appError) {
          appError.textContent = 'Could not delete. ' + (err.message || '');
          appError.hidden = false;
        }
      });
  }

  function renderTable(rows) {
    var columns = COLUMNS[state.kind];
    table.textContent = '';

    var thead = document.createElement('thead');
    var headRow = document.createElement('tr');

    columns.forEach(function (column) {
      var th = document.createElement('th');
      th.scope = 'col';

      if (column.sortable === false) {
        th.textContent = column.label;
      } else {
        var button = document.createElement('button');
        button.type = 'button';
        button.textContent = column.label +
          (state.sortKey === column.key ? (state.sortDir === 'asc' ? ' ↑' : ' ↓') : '');
        button.addEventListener('click', function () {
          if (state.sortKey === column.key) {
            state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
          } else {
            state.sortKey = column.key;
            state.sortDir = column.key === 'created_at' ? 'desc' : 'asc';
          }
          render();
        });
        th.appendChild(button);
      }
      headRow.appendChild(th);
    });

    var removeHead = document.createElement('th');
    removeHead.scope = 'col';
    removeHead.textContent = 'Remove';
    headRow.appendChild(removeHead);

    thead.appendChild(headRow);
    table.appendChild(thead);

    var tbody = document.createElement('tbody');

    if (!rows.length) {
      var empty = document.createElement('tr');
      var cell = document.createElement('td');
      cell.colSpan = columns.length + 1;
      cell.textContent = 'No entries yet.';
      cell.className = 'hint';
      empty.appendChild(cell);
      tbody.appendChild(empty);
    } else {
      rows.forEach(function (row) {
        var tr = document.createElement('tr');

        columns.forEach(function (column) {
          var td = document.createElement('td');
          var value = cellValue(row, column.key);

          if (column.key === 'phone') {
            var link = document.createElement('a');
            link.href = 'tel:' + String(value).replace(/[^\d+]/g, '');
            link.textContent = value;
            td.appendChild(link);
          } else if (column.key === 'members' || column.key === 'participants') {
            var squad = document.createElement('span');
            squad.className = 'label';
            squad.style.whiteSpace = 'pre-line';
            squad.textContent = value;
            td.appendChild(squad);
          } else {
            td.textContent = value;
          }

          tr.appendChild(td);
        });

        var removeCell = document.createElement('td');
        var removeButton = document.createElement('button');
        removeButton.type = 'button';
        removeButton.className = 'admin-remove';
        removeButton.textContent = 'Delete';
        removeButton.addEventListener('click', function () { removeEntry(row); });
        removeCell.appendChild(removeButton);
        tr.appendChild(removeCell);

        tbody.appendChild(tr);
      });
    }

    table.appendChild(tbody);
  }

  /* Scores -------------------------------------------------------------- */

  function renderScores() {
    if (!scoreTable) { return; }

    if (scoreCount) {
      scoreCount.textContent = state.scoresReady
        ? state.scores.length + (state.scores.length === 1 ? ' result' : ' results')
        : '';
    }

    var rows = state.scores.slice().sort(function (a, b) {
      return new Date(b.updated_at || b.created_at).getTime() -
             new Date(a.updated_at || a.created_at).getTime();
    });

    scoreTable.textContent = '';

    var thead = document.createElement('thead');
    var headRow = document.createElement('tr');
    ['Saved', 'Group', 'Sport', 'Points', 'Note', 'Actions'].forEach(function (text, index) {
      var th = document.createElement('th');
      th.scope = 'col';
      th.textContent = text;
      if (index === 3) { th.className = 'num'; }
      headRow.appendChild(th);
    });
    thead.appendChild(headRow);
    scoreTable.appendChild(thead);

    var tbody = document.createElement('tbody');

    if (!rows.length) {
      var empty = document.createElement('tr');
      var cell = document.createElement('td');
      cell.colSpan = 6;
      cell.className = 'hint';
      cell.textContent = state.scoresReady
        ? 'No scores yet. Add the first result above.'
        : 'Scores have not loaded.';
      empty.appendChild(cell);
      tbody.appendChild(empty);
    } else {
      rows.forEach(function (row) {
        var tr = document.createElement('tr');

        [
          formatDate(row.updated_at || row.created_at),
          groupLabel(row.group_slug),
          label(row.event_slug)
        ].forEach(function (value) {
          var td = document.createElement('td');
          td.textContent = value;
          tr.appendChild(td);
        });

        var points = document.createElement('td');
        points.className = 'num';
        points.textContent = String(row.points);
        tr.appendChild(points);

        var note = document.createElement('td');
        note.textContent = row.note || '—';
        tr.appendChild(note);

        var actions = document.createElement('td');
        actions.className = 'admin-score-actions';

        var edit = document.createElement('button');
        edit.type = 'button';
        edit.className = 'admin-edit';
        edit.textContent = 'Edit';
        edit.addEventListener('click', function () { startScoreEdit(row); });
        actions.appendChild(edit);

        var remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'admin-remove';
        remove.textContent = 'Delete';
        remove.addEventListener('click', function () { removeScore(row); });
        actions.appendChild(remove);

        tr.appendChild(actions);
        tbody.appendChild(tr);
      });
    }

    scoreTable.appendChild(tbody);
  }

  function cancelScoreEdit() {
    state.editingScore = null;
    if (scoreForm) { scoreForm.reset(); }
    if (scoreId) { scoreId.value = ''; }
    if (scoreSave) { scoreSave.textContent = 'Add score'; }
    if (scoreCancel) { scoreCancel.hidden = true; }
    if (scoreError) {
      scoreError.hidden = true;
      scoreError.textContent = '';
    }
  }

  function startScoreEdit(row) {
    state.editingScore = row.id;
    if (scoreId) { scoreId.value = row.id; }
    if (scoreGroup) { scoreGroup.value = row.group_slug; }
    if (scoreEvent) { scoreEvent.value = row.event_slug; }
    if (scorePoints) { scorePoints.value = row.points; }
    if (scoreNote) { scoreNote.value = row.note || ''; }
    if (scoreSave) { scoreSave.textContent = 'Save changes'; }
    if (scoreCancel) { scoreCancel.hidden = false; }
    if (scoreError) { scoreError.hidden = true; }
    if (scoreForm) {
      scoreForm.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    if (scoreGroup) { scoreGroup.focus({ preventScroll: true }); }
  }

  function showScoreError(message) {
    if (!scoreError) { return; }
    scoreError.textContent = message;
    scoreError.hidden = false;
    scoreError.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function handleScoreError(err) {
    if (err.unauthorised) {
      signOut(true);
      showLoginError('Your session expired. Sign in again.');
      return;
    }
    showScoreError(err.setup
      ? 'Scores are not available yet. Run supabase/scoreboard.sql, then supabase/scores-admin.sql in the SQL editor.'
      : (err.message || 'Could not save the score.'));
  }

  function saveScore(e) {
    e.preventDefault();
    if (scoreError) { scoreError.hidden = true; }

    var group = scoreGroup.value;
    var event = scoreEvent.value;
    var raw = String(scorePoints.value || '').trim();
    var points = Number(raw);

    if (!group) { return showScoreError('Pick a group.'); }
    if (!event) { return showScoreError('Pick a sport.'); }
    if (!raw || !isFinite(points) || Math.round(points) !== points) {
      return showScoreError('Points must be a whole number.');
    }
    if (points < -1000 || points > 1000) {
      return showScoreError('Points must be between -1000 and 1000.');
    }

    var id = scoreId.value || null;
    var wasEditing = !!id;
    scoreSave.disabled = true;
    scoreSave.textContent = wasEditing ? 'Saving…' : 'Adding…';

    rpc('admin_save_score', {
      p_token: state.token,
      p_id: id,
      p_group: group,
      p_event: event,
      p_points: points,
      p_note: String(scoreNote.value || '').trim()
    })
      .then(function () {
        cancelScoreEdit();
        return loadScores();
      })
      .catch(handleScoreError)
      .then(function () {
        scoreSave.disabled = false;
        if (scoreSave.textContent === 'Saving…' || scoreSave.textContent === 'Adding…') {
          scoreSave.textContent = state.editingScore ? 'Save changes' : 'Add score';
        }
      });
  }

  function removeScore(row) {
    if (!window.confirm('Delete the ' + label(row.event_slug) + ' score for ' +
      groupLabel(row.group_slug) + '?')) {
      return;
    }

    rpc('admin_delete_score', { p_token: state.token, p_id: row.id })
      .then(function () {
        if (state.editingScore === row.id) { cancelScoreEdit(); }
        if (scoreError) { scoreError.hidden = true; }
        return loadScores();
      })
      .catch(handleScoreError);
  }

  function csv() {
    var rows = visibleRows();
    var columns = COLUMNS[state.kind];

    var lines = [columns.map(function (column) {
      return quote(column.label);
    }).join(',')];

    rows.forEach(function (row) {
      lines.push(columns.map(function (column) {
        if (column.key === 'participants') {
          return quote(participantText(row.participants).join(' | '));
        }
        if (column.key === 'event') { return quote(label(row.event)); }
        if (column.key === 'created_at') { return quote(row.created_at); }
        return quote(cellValue(row, column.key));
      }).join(','));
    });

    var blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = 'heartian-hustle-' + state.kind + '.csv';
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    // Revoking straight away cancels the download in WebKit, so let it land first.
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  function quote(value) {
    return '"' + String(value == null ? '' : value).replace(/"/g, '""') + '"';
  }

  document.querySelector('[data-admin-csv]').addEventListener('click', csv);

  function render() {
    var rows = visibleRows();
    renderStats();
    renderTable(rows);

    if (countLine) {
      var bits = [rows.length + (rows.length === 1 ? ' entry' : ' entries')];
      bits.push(state.kind === 'team' ? 'team' : 'batch');
      if (state.event) { bits.push(label(state.event)); }
      if (state.q) { bits.push('matching “' + state.q + '”'); }
      countLine.textContent = bits.join(' · ');
    }
  }

  /* Boot ---------------------------------------------------------------- */

  try { state.token = sessionStorage.getItem(TOKEN_KEY); } catch (e) { state.token = null; }

  renderScores();

  if (state.token) {
    load();
  } else {
    showLogin();
  }
})();
