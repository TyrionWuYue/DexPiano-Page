'use strict';

(() => {
  const $ = id => document.getElementById(id);
  const play = v => v.play().catch(e => {
    if (v === $('trial') && e.name !== 'AbortError') $('status').textContent = 'Press play to resume.';
  });
  const film = $('film');
  const selector = $('rl-piece');
  const sessions = window.rlSessions;
  let videos, piece, span, duration, data, last;
  const video = $('trial');
  const num = i => String(i).padStart(2, '0');
  const label = i => 'R' + num(i);
  const range = j => j * span + '–' + Math.min(duration, (j + 1) * span) + ' s';
  const pct = v => v.toFixed(2) + '%';
  const signed = v => (v > 0 ? '+' : '') + v;
  const pp = v => signed(v.toFixed(2)) + ' pp';
  const score = ([tp, fp, fn]) => 200 * tp / (2 * tp + fp + fn);
  const button = (title, text, action) => {
    const el = document.createElement('button');
    el.title = title;
    el.textContent = text;
    el.setAttribute('aria-label', title);
    el.onclick = action;
    return el;
  };
  const add = (parent, tag, text, name = '') => {
    const el = document.createElement(tag);
    el.textContent = text;
    el.className = name;
    parent.append(el);
    return el;
  };

  let round;
  let loaded = -1;
  let position;
  let mode = '';
  let animation;
  let activeRow;
  const reference = () => $('baseline').value === 'first' ? 0 : Math.max(0, round - 1);
  const passage = () => Math.min(Math.floor(position / span), Math.ceil(duration / span) - 1);
  const held = () => mode === 'A' || mode === 'B';

  function indicate() {
    $('status').textContent = (mode ? mode + ' · ' : '') + label(loaded) + ' · ' + range(passage());
    if (!data) return;
    if (activeRow) activeRow.classList.remove('current');
    activeRow = $('heatmap').children[1 + passage()];
    activeRow.classList.add('current');
    $('cell-info').textContent = activeRow.children[1 + loaded].title;
  }

  function load(i, start) {
    cancelAnimationFrame(animation);
    if (loaded !== i) {
      loaded = i;
      video.src = videos[i];
      video.setAttribute('aria-label', piece + ' · ' + label(i));
    }
    video.currentTime = position;
    indicate();
    if (start) play(video);
  }

  function choose(i, time = position, start = !video.paused) {
    mode = '';
    round = i;
    position = time >= duration ? 0 : time;
    load(round, start);
    update();
  }

  // Keep the same two-second window while changing recordings.
  function run(which) {
    if (mode === which || (held() && which === 'A')) {
      video.pause();
      choose(round, position, false);
      return;
    }
    position = passage() * span;
    mode = which;
    if (mode === 'Tour') round = 0;
    load(mode === 'A' ? reference() : round, true);
    update();
  }
  function check() {
    cancelAnimationFrame(animation);
    if (!mode) return;
    if (video.seeking || (!video.ended && video.currentTime < position + span)) {
      if (!video.paused) animation = requestAnimationFrame(check);
      return;
    }
    if (mode === 'A') {
      mode = 'B';
      load(round, true);
    } else if (mode === 'Tour' && round < last) {
      load(++round, true);
    } else {
      video.pause();
      choose(round, position, false);
      return;
    }
    update();
  }
  video.onplaying = video.onended = check;
  video.ontimeupdate = () => {
    if (mode || video.seeking || !video.readyState) return;
    const old = passage();
    position = video.currentTime;
    if (old !== passage()) indicate();
  };
  video.onerror = () => {
    mode = '';
    $('status').textContent = 'Recording unavailable. Choose another round.';
    update();
  };
  $('ab').onclick = () => run('A');
  $('sweep').onclick = () => run('Tour');
  $('baseline').onchange = () => choose(round);
  $('round').onchange = e => choose(Number(e.target.value));
  $('back').onclick = () => choose(round - 1);
  $('forward').onclick = () => choose(round + 1);

  function revealColumn() {
    if (!data || !activeRow) return;
    const viewport = document.querySelector('.map-scroll');
    const cell = activeRow.children[1 + loaded];
    const x = cell.offsetLeft - viewport.scrollLeft;
    if (x < 75 || x > viewport.clientWidth - 30) {
      viewport.scrollLeft = cell.offsetLeft - viewport.clientWidth / 2;
    }
  }
  function update() {
    const ref = reference();
    $('round').value = round;
    $('back').disabled = round === 0;
    $('forward').disabled = round === last;
    $('ab').disabled = !round || mode === 'Tour';
    $('ab').textContent = held() ? 'Stop A/B' : 'Replay A/B';
    $('sweep').textContent = mode === 'Tour' ? 'Stop tour' : 'Follow passage';
    for (const el of document.querySelectorAll('[data-round]')) {
      el.setAttribute('aria-pressed', Number(el.dataset.round) === loaded);
    }
    if (!data) return;
    const a = data.rounds[ref], b = data.rounds[round];
    $('score').textContent = pct(b.f1);
    $('delta').textContent = round ? pp(b.f1 - a.f1) + ' vs. ' + label(ref) : 'Baseline';
    $('delta').className = b.f1 < a.f1 ? 'loss' : '';
    $('chart').style.setProperty('--played', 100 * (round + .5) / videos.length + '%');
    $('pair').textContent = round ? label(ref) + ' → ' + label(round) : 'Baseline';
    $('metrics').replaceChildren();
    for (const [name, key] of [['Precision','precision'], ['Recall','cov'], ['Off-target frames','fp'], ['Missed frames','fn']]) {
      const count = key === 'fp' || key === 'fn';
      const fmt = count ? String : pct;
      const diff = b[key] - a[key];
      add($('metrics'), 'dt', name);
      add($('metrics'), 'dd', (round ? fmt(a[key]) + ' → ' : '') + fmt(b[key]));
      add($('metrics'), 'dd', round ? (count ? signed(diff) : pp(diff)) : '—',
        diff === 0 ? '' : (count ? diff < 0 : diff > 0) ? 'gain' : 'loss');
    }
    revealColumn();
  }

  function plot(rounds) {
    const initial = rounds[0].f1, final = rounds[last].f1;
    add($('finish'), 'small', 'Micro-F1');
    add($('finish'), 'span', pct(initial) + ' → ' + pct(final));
    add($('finish'), 'b', pp(final - initial));
    const low = Math.floor(Math.min(...rounds.map(r => r.f1)));
    const high = Math.max(low + 1, Math.ceil(Math.max(...rounds.map(r => r.f1))));
    [high, (high + low) / 2, low].forEach(n => add($('axis'), 'span', n + '%'));
    const points = rounds.map((r, i) => [100 * (i + .5) / rounds.length, 100 * (high - r.f1) / (high - low)]);
    const svg = '<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">' +
      '<polyline points="' + points.join(' ') + '" vector-effect="non-scaling-stroke"/></svg>';
    $('chart').innerHTML = svg + svg;
    points.forEach((point, i) => {
      const dot = button(label(i) + ' · ' + pct(rounds[i].f1), i % 5 ? '' : i, () => choose(i));
      dot.style.setProperty('--y', point[1] + '%');
      dot.dataset.round = i;
      $('chart').append(dot);
    });
  }

  function heatmap({ rounds, segments }) {
    const map = $('heatmap');
    map.style.setProperty('--n', rounds.length);
    const improved = segments.filter(row => score(row[last]) > score(row[0])).length;
    $('improved').textContent = improved + ' of ' + segments.length + ' improved from R00 to ' + label(last);
    const header = add(map, 'div', '', 'map-row labels');
    add(header, 'span', 'Time');
    rounds.forEach((_, i) => {
      const el = button('Select ' + label(i), num(i), () => choose(i));
      el.dataset.round = i;
      header.append(el);
    });
    add(header, 'span', 'R00 → ' + label(last));
    add(header, 'span', 'Change');
    const totals = rounds.map(r => [r.tp,r.fp,r.fn]);
    [...segments, totals].forEach((counts, j) => {
      const full = j === segments.length;
      const time = full ? 'Full' : range(j);
      const row = add(map, 'div', '', 'map-row' + (full ? ' totals' : ''));
      const start = full ? 0 : j * span;
      function jump(i) {
        choose(i, start, true);
        const deck = document.querySelector('.deck');
        if (deck.getBoundingClientRect().top < 0) deck.scrollIntoView({block: 'center'});
      }
      row.append(button('Play ' + time, time, () => jump(round)));
      const first = score(counts[0]), final = score(counts[last]);
      counts.forEach((c, i) => {
        const value = score(c), delta = value - first;
        const info = [label(i),time,pct(value),pp(delta),c[1] + ' off-target',c[2] + ' missed'].join(' · ');
        const el = button(info, '', () => jump(i));
        el.className = 'cell';
        el.dataset.round = i;
        el.onfocus = el.onpointerenter = () => { $('cell-info').textContent = info; };
        el.onblur = el.onpointerleave = indicate;
        el.style.setProperty('--amount', Math.min(100, Math.abs(delta) * 100 / 12) + '%');
        el.style.setProperty('--ink', delta >= 0 ? '#007964' : '#df664a');
        row.append(el);
      });
      add(row,'span',pct(first) + ' → ' + pct(final));
      add(row,'b',pp(final - first),final < first ? 'loss' : 'gain');
    });
  }

  function setStudy(study) {
    film.pause();
    film.muted = true;
    film.ontimeupdate = null;
    film.removeAttribute('src');
    film.removeAttribute('poster');
    $('chapters').replaceChildren();
    $('case-study').hidden = $('case-link').hidden = !study;
    if (!study) {
      film.load();
      return;
    }
    $('case-piece').textContent = 'Case study · ' + piece;
    $('case-title').textContent = study.title;
    $('case-copy').textContent = study.text;
    $('case-caption').textContent = study.caption;
    film.setAttribute('aria-label', piece + ' · ' + study.title);
    if (study.poster) film.poster = study.poster;
    film.src = study.video;
    const chapters = study.chapters || [];
    $('chapters').hidden = !chapters.length;
    for (const { label, at } of chapters) {
      $('chapters').append(button(label, label, () => {
        film.currentTime = at;
        if (at === 0) film.muted = false;
        play(film);
      }));
    }
    film.ontimeupdate = () => {
      const active = chapters.findLastIndex(c => c.at <= film.currentTime + 0.01);
      [...$('chapters').children].forEach((b, i) => b.setAttribute('aria-pressed', i === active));
    };
  }

  function selectSession(session) {
    cancelAnimationFrame(animation);
    video.pause();
    mode = '';
    loaded = -1;
    activeRow = null;
    $('baseline').value = 'first';
    for (const id of ['round', 'takes', 'finish', 'axis', 'chart', 'metrics', 'heatmap', 'cell-info', 'improved']) {
      $(id).replaceChildren();
    }

    ({ videos, piece, duration, passageSeconds: span, metrics: data } = session);
    last = videos.length - 1;
    if (session.poster) video.poster = session.poster;
    else video.removeAttribute('poster');
    setStudy(session.study);
    $('session-info').textContent = [session.composer, last + ' updates', duration + ' s per trial'].filter(Boolean).join(' · ');
    videos.forEach((_, i) => {
      $('round').add(new Option('Round ' + num(i), i));
      if (i % 5 === 0 || i === last) {
        const btn = button('Play ' + label(i), label(i), () => choose(i, position, true));
        btn.dataset.round = i;
        $('takes').append(btn);
      }
    });
    if (data && (data.rounds.length !== videos.length ||
        data.segments.length !== Math.ceil(duration / span) ||
        data.segments.some(row => row.length !== videos.length))) {
      console.warn('Metrics do not match the recordings for ' + piece);
      data = null;
    }
    document.querySelectorAll('.measured').forEach(el => { el.hidden = !data; });
    document.querySelector('.instruction').textContent =
      'Switch rounds at the same instant or use Follow passage to replay a ' + span + '-second passage through all ' + last + ' updates.';
    if (data) {
      plot(data.rounds);
      heatmap(data);
    }
    choose(last, session.start ?? 0, false);
  }

  sessions.forEach((s, i) => selector.add(new Option(s.piece, i)));
  selector.onchange = () => selectSession(sessions[selector.selectedIndex]);
  selectSession(sessions[selector.selectedIndex]);
  new ResizeObserver(revealColumn).observe(document.querySelector('.map-scroll'));
})();
