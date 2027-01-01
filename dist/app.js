'use strict';

// Shared by the main player and the synchronized hardware recordings.
const playbackBuffer = (() => {
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  const connection = navigator.connection;
  const economical = () => connection?.saveData || /2g/.test(connection?.effectiveType);
  const mayPrefetch = () => !document.hidden && !economical() && motion.matches;
  function bufferedAhead(video) {
    const ranges = video.buffered;
    for (let i = 0; i < ranges.length; i++) {
      if (ranges.start(i) <= video.currentTime && video.currentTime <= ranges.end(i)) {
        return ranges.end(i) - video.currentTime;
      }
    }
    return 0;
  }

  return { motion, connection, economical, mayPrefetch, bufferedAhead };
})();

(() => {
  const $ = id => document.getElementById(id);
  const feature = $('feature');
  let clip = $('clip');
  // Keep the next decoder off the page. Promote it directly instead of requesting its URL twice.
  let standby = clip.cloneNode(false);
  standby.removeAttribute('id');
  const gallery = document.querySelector('.gallery-player');
  const { motion, connection, economical, mayPrefetch, bufferedAhead } = playbackBuffer;
  const theater = $('theater');
  const camera = document.querySelector('.camera');
  const clock = seconds => Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
  const play = video => video.play().catch(() => { /* Native or custom play remains available. */ });

  // Only one performance should be audible or decoding while the user scrolls.
  const videos = [...document.querySelectorAll('video'), standby];
  const pausedByUser = new Set();
  const visible = new Map();
  let attemptSound = true;
  let blockedSound = false;
  const audible = v => !v.muted && v.volume > 0;

  function claimSound(source) {
    if (source === standby || !audible(source)) return;
    attemptSound = false;
    blockedSound = false;
    for (const other of videos) {
      if (other !== source) other.muted = true;
    }
    updateControls();
  }

  async function startFeature() {
    attemptSound = false;
    try {
      await feature.play();
    } catch (error) {
      if (error.name !== 'NotAllowedError' || theater.open || feature.muted) return;
      blockedSound = true;
      feature.muted = true;
      updateControls();
      if (visible.get(feature) >= 0.55) play(feature);
    }
  }
  // A play() call may dismiss the browser poster well before a frame is painted.
  const intro = $('round-loop');
  const playIntro = $('play-intro');
  const heroCover = camera.querySelector('.cover');
  function revealOnFrame(video, cover) {
    const reveal = () => { cover.hidden = true; };
    if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(reveal);
    else video.addEventListener('loadeddata', reveal, { once: true });
  }
  const introCover = $('ww-demo').querySelector('.cover');
  revealOnFrame(intro, introCover);
  revealOnFrame(feature, heroCover);
  intro.addEventListener('error', () => { introCover.hidden = false; });

  // Only fetch the stacked views on request. Keep the timestamp and audio settings.
  function useDual(src, time) {
    if (feature.getAttribute('src') === src) return;
    // Keep the current close-up visible while the other angle is loading.
    if (!theater.open && !feature.classList.contains('dual') && feature.readyState >= 2 && !feature.error) {
      const freeze = document.createElement('canvas');
      freeze.width = feature.videoWidth;
      freeze.height = feature.videoHeight;
      freeze.getContext('2d').drawImage(feature, 0, 0);
      freeze.className = 'cover';
      camera.append(freeze);
      const release = () => {
        freeze.remove();
        feature.removeEventListener('error', release);
      };
      feature.addEventListener('loadeddata', release, { once: true });
      feature.addEventListener('error', release, { once: true });
    }
    feature.preload = 'auto';
    feature.classList.add('dual');
    feature.src = src;
    feature.currentTime = time;
  }
  function recoverFeature() {
    const { dual, full } = feature.dataset;
    const current = feature.getAttribute('src');
    if (current === full) {
      heroCover.hidden = false;
      return;
    }
    useDual(current === dual ? full : dual, feature.currentTime);
    if (motion.matches && (visible.get(feature) >= .55 || theater.open)) play(feature);
  }
  feature.addEventListener('error', recoverFeature);
  feature.querySelector('source:last-child').addEventListener('error', recoverFeature);
  function startIntro() {
    playIntro.hidden = true;
    intro.play().catch(error => {
      if (error.name === 'NotAllowedError') playIntro.hidden = false;
    });
  }
  playIntro.hidden = motion.matches;
  playIntro.onclick = startIntro;
  intro.addEventListener('pause', () => {
    if (!motion.matches) playIntro.hidden = false;
  });
  const auto = new IntersectionObserver(entries => {
    if (theater.open) return;
    for (const entry of entries) {
      const target = entry.target === camera ? feature : entry.target === gallery ? clip : entry.target;
      visible.set(target, entry.intersectionRatio);
      if (entry.intersectionRatio === 0) {
        target.pause();
        if (target === clip) clearStandby();
      }
    }
    if (!motion.matches) return;
    // The explainer takes priority when it and the comparison share a screen.
    const introVisible = entries.some(e => e.target === intro && e.intersectionRatio >= .35);
    if (introVisible && intro.paused && !document.hidden) {
      startIntro();
      return;
    }
    if (videos.some(v => !v.paused)) return;
    for (const [video, ratio] of visible) {
      if (ratio < (video === intro ? .35 : .55) || video.ended || pausedByUser.has(video)) continue;
      if (video === feature && attemptSound) {
        startFeature();
        break;
      }
      if (video.muted) {
        if (video === intro) startIntro();
        else play(video);
        break;
      }
    }
  }, {threshold: [0, .35, .55]});

  for (const video of videos) {
    video.addEventListener('volumechange', () => claimSound(video));
    video.addEventListener('play', () => {
      if (video === standby) return;
      claimSound(video);
      pausedByUser.delete(video);
      // The two muted hardware views are one synchronized player.
      const pair = video.closest('#comparison');
      videos.filter(v => v !== video && !pair?.contains(v)).forEach(v => v.pause());
    });
    video.addEventListener('pause', () => {
      if (video === standby || video === $('round-loop')) return;
      const bounds = (video === feature && !theater.open ? camera : video).getBoundingClientRect();
      if (!video.ended && bounds.top < innerHeight && bounds.bottom > 0) pausedByUser.add(video);
    });
  }

  function toggle() {
    if (feature.paused) play(feature);
    else feature.pause();
  }
  function updateControls() {
    const playing = !feature.paused;
    $('toggle').querySelector('use').setAttribute('href', playing ? '#pause' : '#play');
    $('toggle').setAttribute('aria-label', playing ? 'Pause' : 'Play');
    const sound = audible(feature);
    const volume = $('volume');
    volume.querySelector('use').setAttribute('href', sound ? '#sound' : '#silent');
    volume.querySelector('span').textContent = sound ? 'Sound on' : blockedSound ? 'Tap for sound' : 'Sound off';
    volume.classList.toggle('prompt', blockedSound && !sound);
    volume.title = sound ? 'Mute' : 'Turn sound on';
    volume.setAttribute('aria-label', volume.title);
  }

  const wave = $('wave');
  const seek = $('seek');
  const ctx = wave.getContext('2d');
  function draw() {
    const duration = feature.duration || Number(seek.max);
    const now = feature.currentTime;
    seek.max = duration;
    seek.value = now;
    seek.setAttribute('aria-valuetext', clock(now) + ' of ' + clock(duration));
    $('elapsed').textContent = clock(now);
    $('duration').textContent = clock(duration);
    const width = wave.clientWidth;
    const height = wave.clientHeight;
    const ratio = devicePixelRatio;
    wave.width = width * ratio;
    wave.height = height * ratio;
    ctx.scale(ratio, ratio);
    const boundary = width * now / duration;
    const data = window.waveform;
    for (let x = 0; x < width; x += 3) {
      const level = Math.max(2, height * data[Math.floor(x / width * data.length)] / 100);
      ctx.fillStyle = x <= boundary ? '#b0d9ff' : '#626770';
      ctx.fillRect(x, (height - level) / 2, 1.6, level);
    }
    ctx.fillStyle = '#dcefff';
    ctx.fillRect(boundary, 0, 2, height);
  }
  new ResizeObserver(draw).observe(wave);
  seek.oninput = () => { feature.currentTime = Number(seek.value); draw(); };
  feature.ontimeupdate = feature.onloadedmetadata = draw;
  feature.onplay = feature.onpause = feature.onvolumechange = updateControls;
  $('toggle').onclick = toggle;
  $('volume').onclick = () => {
    feature.muted = audible(feature);
    if (!feature.muted) {
      if (!feature.volume) feature.volume = 1;
      play(feature);
    }
  };
  $('angle').onclick = () => {
    const front = camera.classList.toggle('front');
    if (front && !feature.classList.contains('dual')) {
      const resume = !feature.paused;
      useDual(feature.dataset.dual, feature.currentTime);
      if (resume) play(feature);
    }
    $('angle').title = front ? 'Switch to close-up' : 'Switch to front view';
    $('angle').querySelector('span').textContent = $('angle').title;
    $('angle').setAttribute('aria-label', $('angle').title);
  };

  // Expand retains playback position. Full video explicitly requests the master.
  function expand(restart) {
    feature.poster = 'assets/preview/minute-waltz.webp';
    $('screen').append(feature);
    theater.showModal();
    feature.controls = true;
    feature.loop = false;
    if (!feature.classList.contains('dual') || restart) {
      useDual(restart ? feature.dataset.full : feature.dataset.dual, restart ? 0 : feature.currentTime);
    }
    if (restart) {
      feature.currentTime = 0;
      feature.muted = false;
    }
    play(feature);
  }
  // Keep the paper section in sync with the author order, affiliations and links above.
  const summary = document.querySelector('.paper-summary');
  const byline = document.querySelector('#authors .authors').cloneNode(true);
  const affiliations = document.querySelector('#authors .affiliations').cloneNode(true);
  for (const logo of affiliations.querySelectorAll('img')) logo.replaceWith(logo.alt);
  const notes = document.querySelector('#authors .author-notes').cloneNode(true);
  const resources = document.querySelector('.intro .actions').cloneNode(true);
  resources.querySelector('#watch').remove();
  resources.querySelector('use[href="#code-icon"]').setAttribute('href', '#github-icon');
  const paperStatus = resources.querySelector('button:disabled small');
  if (paperStatus) paperStatus.textContent = 'Soon';
  summary.append(byline, affiliations, notes, resources);

  $('watch').onclick = () => expand(true);
  $('enlarge').onclick = () => expand(false);
  feature.onclick = () => { if (!theater.open) toggle(); };
  $('close').onclick = () => theater.close();
  theater.onclick = event => { if (event.target === theater) theater.close(); };
  theater.onclose = () => {
    const resume = !feature.paused;
    camera.append(feature);
    feature.controls = false;
    feature.loop = true;
    if (resume) play(feature);
  };
  feature.controls = false;
  updateControls();
  draw();
  // Jump straight to deep links. A smooth initial scroll starts every video it passes.
  if (location.hash && location.hash !== '#performance') {
    document.documentElement.style.scrollBehavior = 'auto';
    window.addEventListener('load', () => requestAnimationFrame(() => {
      document.documentElement.style.removeProperty('scroll-behavior');
      auto.observe(camera);
    }), { once: true });
  } else {
    if (mayPrefetch()) feature.preload = 'auto';
    auto.observe(camera);
  }
  auto.observe(intro);

  // Native iframe lazy loading reaches several screens ahead on fast connections.
  // Ignore sections crossed briefly during smooth anchor navigation.
  function onApproach(element, margin, load) {
    let timer;
    const observer = new IntersectionObserver(([entry]) => {
      clearTimeout(timer);
      if (entry.isIntersecting) timer = setTimeout(() => {
        observer.disconnect();
        load();
      }, 180);
    }, { rootMargin: '0px 0px ' + margin + 'px 0px' });
    observer.observe(element);
  }
  const demo = $('hand-demo');
  function loadDemo() {
    if (demo.hasAttribute('src')) return;
    const poster = demo.parentElement.querySelector('picture');
    const mobile = poster.querySelector('source');
    const image = poster.querySelector('img');
    mobile.srcset = mobile.dataset.srcset;
    image.src = image.dataset.src;
    demo.addEventListener('load', () => {
      const panel = demo.parentElement;
      if (demo.contentDocument?.querySelector('#notes button')) {
        panel.removeAttribute('aria-busy');
      } else {
        panel.querySelector('[role="status"]').textContent = 'Interactive demo unavailable';
      }
    }, { once:true });
    demo.src = demo.dataset.src;
  }
  onApproach(demo, 1050, loadDemo);
  function warmIntro() {
    if (!mayPrefetch()) return;
    feature.removeEventListener('timeupdate', afterOpening);
    intro.preload = 'auto';
  }
  // Prime the real player, so the decoded frames are reused on arrival.
  // Protect the opening performance first. Deep links skip that queue.
  function afterOpening() {
    if (feature.currentTime >= 2 && bufferedAhead(feature) >= 6) warmIntro();
  }
  if (!location.hash || location.hash === '#performance') {
    feature.addEventListener('timeupdate', afterOpening);
  }
  if (location.hash === '#learning' || location.hash === '#world-model') warmIntro();
  onApproach($('world-model'), 420, warmIntro);
  onApproach(intro, 1400, warmIntro);
  for (const link of document.querySelectorAll('a[href="#learning"],a[href="#world-model"]')) {
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      warmIntro();
      if (link.hash === '#world-model') loadDemo();
      // Jump directly, so passing over the gallery doesn't start a second stream.
      document.documentElement.style.scrollBehavior = 'auto';
      requestAnimationFrame(() => document.documentElement.style.removeProperty('scroll-behavior'));
    });
  }
  auto.observe($('mapping-video'));

  const list = window.repertoire;
  const seen = [];
  const zeroShot = [];
  let order = [];
  const playlist = document.querySelector('.playlist');
  const reel = document.querySelector('.reel');
  const numberOf = n => String(n).padStart(2, '0');
  let index = 0;

  // Crop the opposite camera from the same decoded frame. Never seek or start a second player.
  const views = document.querySelectorAll('.views button');
  const swap = $('swap-camera');
  const preview = swap.querySelector('canvas');
  const previewContext = preview.getContext('2d');
  function drawPreview() {
    if (clip.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
    const height = clip.videoWidth * preview.height / preview.width;
    const y = reel.dataset.view === 'front' ? 0 : clip.videoHeight - height;
    previewContext.drawImage(clip, 0, y, clip.videoWidth, height, 0, 0, preview.width, preview.height);
  }
  function bindClip(video) {
    const drawActive = () => { if (video === clip) drawPreview(); };
    if (video.requestVideoFrameCallback) {
      function onFrame() {
        drawActive();
        video.requestVideoFrameCallback(onFrame);
      }
      video.requestVideoFrameCallback(onFrame);
    } else {
      let animation;
      function onFrame() {
        drawActive();
        if (!video.paused) animation = requestAnimationFrame(onFrame);
      }
      video.addEventListener('play', onFrame);
      video.addEventListener('pause', () => cancelAnimationFrame(animation));
    }
    video.addEventListener('loadeddata', drawActive);
    video.addEventListener('seeked', drawActive);
    video.addEventListener('timeupdate', () => {
      if (video !== clip) return;
      const progress = video.duration ? 100 * video.currentTime / video.duration : 0;
      playlist.style.setProperty('--progress', progress + '%');
      planNext();
    });
    video.addEventListener('playing', () => {
      if (video === clip) playlist.classList.add('playing');
    });
    for (const event of ['pause', 'waiting', 'emptied']) {
      video.addEventListener(event, () => {
        if (video === clip) playlist.classList.remove('playing');
      });
    }
    video.addEventListener('waiting', () => {
      if (video === clip) clearStandby();
    });
    video.addEventListener('ended', () => {
      if (video === clip && autoplay()) select(adjacent(1));
    });
  }

  function showCamera(view) {
    reel.dataset.view = view;
    for (const button of views) button.setAttribute('aria-pressed', button.dataset.view === view);
    swap.title = view === 'front' ? 'Switch to side view' : 'Switch to front view';
    swap.setAttribute('aria-label', swap.title);
    drawPreview();
  }
  for (const button of views) button.onclick = () => showCamera(button.dataset.view);
  swap.onclick = () => showCamera(reel.dataset.view === 'front' ? 'side' : 'front');

  const continuous = $('continuous');
  const autoplay = () => continuous.getAttribute('aria-checked') === 'true';
  function setContinuous(on) {
    continuous.setAttribute('aria-checked', String(on));
  }
  setContinuous(motion.matches);
  continuous.onclick = () => {
    setContinuous(!autoplay());
    if (autoplay()) planNext();
    else clearStandby();
  };

  const query = $('query');
  const lookup = $('lookup');
  const normalize = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const terms = list.map(entry => normalize([entry.title, entry.credit, entry.label, entry.badge].join(' ')));

  function centerPiece() {
    const row = playlist.children[index];
    if (!row || row.hidden) return;
    const height = row.getBoundingClientRect().height;
    const before = Math.floor((Math.round(playlist.clientHeight / height) - 1) / 2);
    playlist.scrollTop = row.offsetTop - before * height;
  }
  function filterPieces() {
    const term = normalize(query.value.trim());
    [...playlist.children].forEach((row, i) => { row.hidden = !order.includes(i) || !terms[i].includes(term); });
    $('empty').hidden = !!playlist.querySelector('button:not([hidden])');
    playlist.scrollTop = 0;
  }
  function search(open) {
    query.hidden = !open;
    $('index-title').hidden = open;
    lookup.setAttribute('aria-expanded', open);
    lookup.setAttribute('aria-label', open ? 'Close search' : 'Search repertoire');
    if (open) {
      query.focus();
    } else {
      query.value = '';
      filterPieces();
      centerPiece();
      lookup.focus({ preventScroll: true });
    }
  }
  lookup.onclick = () => search(query.hidden);
  query.oninput = filterPieces;
  query.onkeydown = event => {
    if (event.isComposing) return;
    const first = playlist.querySelector('button:not([hidden])');
    if (event.key === 'Enter') {
      event.preventDefault();
      first?.click();
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      first?.focus();
    }
  };
  document.querySelector('.program').onkeydown = event => {
    if (event.key === 'Escape' && !query.hidden) {
      event.preventDefault();
      search(false);
    }
  };

  // Search narrows the displayed rows. The active collection controls playback.
  const adjacent = step => order[(order.indexOf(index) + step + order.length) % order.length];
  const previous = document.querySelector('.browse .prev');
  const next = document.querySelector('.browse .next');
  previous.onclick = () => select(adjacent(-1));
  next.onclick = () => select(adjacent(1));

  let hoverTimer;
  function cancelHint() {
    clearTimeout(hoverTimer);
    hoverTimer = null;
  }
  function clearStandby() {
    cancelHint();
    if (!standby.hasAttribute('src')) return;
    standby.preload = 'none';
    standby.removeAttribute('poster');
    standby.removeAttribute('src');
    standby.load();
  }

  // Only one speculative request per selection. Never replace it on incidental mouse movement.
  function prepare(entry) {
    if (!mayPrefetch() || !autoplay() || clip.paused || clip.readyState < 3 || !(visible.get(clip) > 0) ||
        entry === list[index] || standby.hasAttribute('src')) return;
    const remaining = clip.duration - clip.currentTime;
    if (bufferedAhead(clip) < Math.min(8, remaining - 0.1)) return;
    standby.muted = true;
    standby.preload = 'auto';
    standby.src = entry.video;
  }
  function planNext() {
    if (!hoverTimer && clip.currentTime >= 1) prepare(list[adjacent(1)]);
  }
  function hint(entry) {
    cancelHint();
    if (entry === list[index] || standby.hasAttribute('src')) return;
    hoverTimer = setTimeout(() => {
      hoverTimer = null;
      prepare(entry);
    }, 450);
  }

  function loadClip(entry) {
    cancelHint();
    if (standby.getAttribute('src') !== entry.video || standby.error ||
        document.fullscreenElement === clip || clip.webkitDisplayingFullscreen) {
      clearStandby();
      if (clip.hasAttribute('src')) clip.poster = entry.poster;
      clip.src = entry.video;
      return;
    }

    // Keep the buffered bytes and decoded first frame, even if the request is still in flight.
    const old = clip;
    clip = standby;
    standby = old;
    visible.set(clip, visible.get(old));
    visible.delete(old);
    pausedByUser.delete(clip);
    old.pause();
    old.removeAttribute('id');
    clip.id = 'clip';
    clip.volume = old.volume;
    clip.muted = old.muted;
    clip.playbackRate = old.playbackRate;
    if (clip.readyState < 2) clip.poster = entry.poster;
    old.replaceWith(clip);
    clearStandby();
  }

  function select(i, start = true) {
    index = i;
    const entry = list[index];
    previewContext.clearRect(0, 0, preview.width, preview.height);
    if (start || clip.hasAttribute('src')) swap.querySelector('img').src = entry.poster;
    playlist.classList.remove('playing');
    loadClip(entry);
    showCamera(order.indexOf(index) % 2 === 0 ? 'front' : 'side');
    $('sustain-note').textContent = entry.sustain
      ? 'Sustain added in post using the policy’s pedal signal.'
      : '';
    clip.setAttribute('aria-label', [entry.title, entry.label].filter(Boolean).join(' · '));
    updatePosition();
    [...playlist.children].forEach((row, i) => row.setAttribute('aria-pressed', i === index));
    playlist.style.setProperty('--progress', '0%');
    if (query.hidden) centerPiece();
    if (start) play(clip);
  }
  function updatePosition() {
    const position = order.indexOf(index) + 1;
    $('position').textContent = numberOf(position) + ' / ' + numberOf(order.length);
    $('position').setAttribute('aria-label', list[index].title + ', ' + position + ' of ' + order.length);
    previous.title = list[adjacent(-1)].title;
    next.title = list[adjacent(1)].title;
  }
  function changeCollection(collection) {
    if (collection === order || !collection.length) return;
    clearStandby();
    order = collection;
    playlist.style.setProperty('--count', order.length);
    $('performances').classList.toggle('single', order.length === 1);
    $('seen').setAttribute('aria-pressed', order === seen);
    $('zero-shot').setAttribute('aria-pressed', order === zeroShot);
    query.value = '';
    filterPieces();
    select(order[0], !clip.paused);
  }
  list.forEach((entry, i) => {
    const button = document.createElement('button');
    button.title = [entry.title, entry.credit, entry.label, entry.badge].filter(Boolean).join(' · ');
    button.setAttribute('aria-label', button.title);
    button.setAttribute('aria-controls', 'clip');
    const title = document.createElement('strong');
    const name = document.createElement('span');
    name.textContent = entry.title;
    title.append(name);
    if (entry.badge) {
      const badge = document.createElement('span');
      badge.className = 'piece-badge';
      badge.textContent = entry.badge;
      title.append(badge);
    }
    const subtitle = document.createElement('span');
    subtitle.textContent = entry.credit;
    subtitle.className = 'composer';
    const number = document.createElement('small');
    const group = entry.badge === 'Zero-shot' ? zeroShot : seen;
    group.push(i);
    number.textContent = numberOf(group.length);
    const meter = document.createElement('span');
    meter.className = 'meter';
    meter.setAttribute('aria-hidden', 'true');
    for (let bar = 0; bar < 4; bar++) meter.append(document.createElement('i'));
    button.append(number, meter, title, subtitle);
    button.onclick = () => {
      select(i);
      if (!query.hidden) search(false);
    };
    button.onkeydown = event => {
      const rows = [...playlist.querySelectorAll('button:not([hidden])')];
      const pos = rows.indexOf(button);
      const dest = { ArrowUp: pos - 1, ArrowLeft: pos - 1, ArrowDown: pos + 1,
        ArrowRight: pos + 1, Home: 0, End: rows.length - 1 }[event.key];
      if (dest === undefined) return;
      event.preventDefault();
      const target = rows[(dest + rows.length) % rows.length];
      target.focus({ preventScroll: true });
      select([...playlist.children].indexOf(target));
      if (!query.hidden) centerPiece();
    };
    button.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse') hint(entry);
    });
    button.addEventListener('pointerleave', cancelHint);
    playlist.append(button);
  });
  if (!list.length) {
    $('performances').hidden = true;
    document.querySelector('nav a[href="#gallery"]').hidden = true;
    document.querySelector('.skip').href = '#learning';
    document.querySelector('.skip').textContent = 'Skip to RL demo';
    return;
  }
  for (const [id, collection] of [['seen', seen], ['zero-shot', zeroShot]]) {
    const button = $(id);
    button.querySelector('span').textContent = collection.length;
    button.disabled = !collection.length;
    button.onclick = () => changeCollection(collection);
  }

  bindClip(clip);
  bindClip(standby);
  changeCollection(seen.length ? seen : zeroShot);
  // Keep whole rows visible as the adjacent video changes size.
  new ResizeObserver(() => {
    const rows = Math.max(2, Math.round(playlist.clientHeight / (innerWidth < 950 ? 62 : 72)));
    playlist.style.setProperty('--rows', rows);
    centerPiece();
  }).observe(playlist);
  // Start the first request while the reader is approaching the gallery.
  function warmGallery() {
    if (!swap.querySelector('img').hasAttribute('src')) {
      clip.poster = swap.querySelector('img').src = list[index].poster;
    }
    if (mayPrefetch() && feature.paused && clip.readyState === 0 && gallery.getBoundingClientRect().top < innerHeight + 160) clip.preload = 'auto';
  }
  onApproach(gallery, 320, warmGallery);
  document.querySelector('nav a[href="#gallery"]').addEventListener('click', warmGallery);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearStandby();
    else planNext();
  });
  connection?.addEventListener?.('change', () => {
    if (economical()) clearStandby();
  });
  let touch;
  reel.addEventListener('touchstart', e => {
    const point = e.touches[0];
    touch = e.target === clip && point.clientY < clip.getBoundingClientRect().bottom - 52 ? point : null;
  }, {passive: true});
  reel.addEventListener('touchend', e => {
    if (!touch || order.length < 2) return;
    const dx = e.changedTouches[0].clientX - touch.clientX;
    const dy = e.changedTouches[0].clientY - touch.clientY;
    if (Math.abs(dx) > Math.max(50, Math.abs(dy) * 2)) select(adjacent(-Math.sign(dx)));
  });
  auto.observe(gallery);
})();

(() => {
  const entry = document.getElementById('bibtex-entry');
  const text = entry.textContent.trim();
  if (!text) return;
  const copy = document.getElementById('bib-copy');
  const label = copy.querySelector('span');
  let reset;
  copy.hidden = false;
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(text);
      label.textContent = 'Copied';
    } catch {
      window.getSelection().selectAllChildren(entry);
      label.textContent = 'Copy manually';
    }
    clearTimeout(reset);
    reset = setTimeout(() => { label.textContent = 'Copy'; }, 2400);
  };
})();
