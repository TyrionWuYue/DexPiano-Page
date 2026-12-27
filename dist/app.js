'use strict';

(() => {
  const $ = id => document.getElementById(id);
  const feature = $('feature');
  const clip = $('clip');
  const theater = $('theater');
  const recording = $('recording');
  const camera = document.querySelector('.camera');
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  const clock = seconds => Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
  const play = video => video.play().catch(() => { /* Native or custom play remains available. */ });

  // Only one performance should be audible or decoding while the user scrolls.
  const videos = [...document.querySelectorAll('video')];
  const pausedByUser = new Set();
  const visible = new Map();
  let attemptSound = true;
  let blockedSound = false;
  const audible = v => !v.muted && v.volume > 0;

  function claimSound(source) {
    if (!audible(source)) return;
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
  const auto = new IntersectionObserver(entries => {
    if (theater.open || recording.open) return;
    for (const entry of entries) {
      const target = entry.target === camera ? feature : entry.target;
      visible.set(target, entry.intersectionRatio);
      if (entry.intersectionRatio === 0) target.pause();
    }
    if (!motion.matches || videos.some(v => !v.paused)) return;
    for (const [video, ratio] of visible) {
      if (ratio < 0.55 || video.ended || pausedByUser.has(video)) continue;
      if (video === feature && attemptSound) {
        startFeature();
        break;
      }
      if (video.muted) {
        play(video);
        break;
      }
    }
  }, {threshold: [0, 0.55]});

  for (const video of videos) {
    video.addEventListener('volumechange', () => claimSound(video));
    video.addEventListener('play', () => {
      claimSound(video);
      pausedByUser.delete(video);
      videos.filter(v => v !== video).forEach(v => v.pause());
    });
    video.addEventListener('pause', () => {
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
    $('angle').title = front ? 'Switch to close-up' : 'Switch to front view';
    $('angle').querySelector('span').textContent = $('angle').title;
    $('angle').setAttribute('aria-label', $('angle').title);
  };

  // Use the same element in the dialog to preserve the buffered film.
  function expand(restart) {
    $('screen').append(feature);
    theater.showModal();
    feature.controls = true;
    feature.loop = false;
    if (restart) {
      feature.currentTime = 0;
      feature.muted = false;
    }
    play(feature);
  }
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
  auto.observe(camera);
  auto.observe($('film'));
  const trial = $('trial');
  new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) trial.pause();
  }).observe(trial);

  const list = window.repertoire;
  const playlist = document.querySelector('.playlist');
  const reel = document.querySelector('.reel');
  const chooser = $('choose-piece');
  const numberOf = n => String(n).padStart(2, '0');
  $('piece-count').textContent = list.length;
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
  if (clip.requestVideoFrameCallback) {
    function onFrame() {
      drawPreview();
      clip.requestVideoFrameCallback(onFrame);
    }
    clip.requestVideoFrameCallback(onFrame);
  } else {
    let animation;
    function onFrame() {
      drawPreview();
      animation = requestAnimationFrame(onFrame);
    }
    clip.addEventListener('play', onFrame);
    clip.addEventListener('pause', () => cancelAnimationFrame(animation));
  }
  clip.addEventListener('loadeddata', drawPreview);
  clip.addEventListener('seeked', drawPreview);

  function showCamera(view) {
    reel.dataset.view = view;
    for (const button of views) button.setAttribute('aria-pressed', button.dataset.view === view);
    swap.title = view === 'front' ? 'Switch to side view' : 'Switch to front view';
    swap.setAttribute('aria-label', swap.title);
    drawPreview();
  }
  for (const button of views) button.onclick = () => showCamera(button.dataset.view);
  swap.onclick = () => showCamera(reel.dataset.view === 'front' ? 'side' : 'front');
  chooser.onchange = () => select(chooser.selectedIndex);

  const continuous = $('continuous');
  function setContinuous(on) {
    continuous.setAttribute('aria-checked', String(on));
  }
  setContinuous(motion.matches);
  continuous.onclick = () => setContinuous(continuous.getAttribute('aria-checked') !== 'true');

  function centerThumbnail() {
    const current = playlist.children[index];
    playlist.scrollTo({
      left: current.offsetLeft - (playlist.clientWidth - current.offsetWidth) / 2,
      behavior: motion.matches ? 'smooth' : 'instant',
    });
  }
  const item = i => list[(i + list.length) % list.length];
  function select(i, start = true) {
    index = (i + list.length) % list.length;
    const entry = list[index];
    $('open-recording').hidden = !entry.full;
    $('open-recording').querySelector('span').textContent = entry.partial ? 'Partial take' : 'Full video';
    previewContext.clearRect(0, 0, preview.width, preview.height);
    swap.querySelector('img').src = entry.poster;
    clip.poster = entry.poster;
    clip.src = entry.video;
    clip.setAttribute('aria-label', [entry.title, entry.label].filter(Boolean).join(' · '));
    chooser.selectedIndex = index;
    $('position').textContent = numberOf(index + 1) + ' / ' + numberOf(list.length);
    $('piece').textContent = entry.title;
    $('credit').textContent = [entry.credit, entry.label].filter(Boolean).join(' · ');
    for (const [direction, step] of [['prev', -1], ['next', 1]]) {
      const other = item(index + step);
      document.querySelector('.side.' + direction + ' img').src = other.poster;
      for (const button of document.querySelectorAll('.' + direction)) {
        button.onclick = () => select(index + step);
        button.title = [other.title, other.label].filter(Boolean).join(' · ');
      }
    }
    [...playlist.children].forEach((b, n) => b.setAttribute('aria-pressed', n === index));
    centerThumbnail();
    if (start) play(clip);
  }
  list.forEach((entry, i) => {
    chooser.add(new Option(numberOf(i + 1) + '  ' + entry.title + ' — ' + entry.credit, i));
    const button = document.createElement('button');
    button.setAttribute('aria-label', [entry.title, entry.label].filter(Boolean).join(' · '));
    button.title = [entry.title, entry.credit, entry.label].filter(Boolean).join(' · ');
    const thumb = document.createElement('img');
    thumb.loading = 'lazy';
    thumb.alt = '';
    thumb.src = entry.poster;
    const title = document.createElement('strong');
    title.textContent = entry.title;
    const subtitle = document.createElement('span');
    subtitle.textContent = entry.credit;
    const number = document.createElement('small');
    number.textContent = numberOf(i + 1);
    button.append(thumb, number, title, subtitle);
    button.onclick = () => select(i);
    button.onkeydown = event => {
      const dest = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: list.length - 1 }[event.key];
      if (dest === undefined) return;
      event.preventDefault();
      select(dest);
      playlist.children[index].focus({ preventScroll: true });
    };
    playlist.append(button);
  });
  if (list.length < 2) $('performances').classList.add('single');
  if (!list.length) {
    $('performances').hidden = true;
    document.querySelector('nav a[href="#gallery"]').hidden = true;
    document.querySelector('.skip').href = '#learning';
    document.querySelector('.skip').textContent = 'Skip to RL demo';
    return;
  }
  // The full recording loads only on demand. Keep the excerpt buffered at its exact position.
  const full = $('full-clip');
  let resumeClip, wasMuted;
  $('open-recording').onclick = () => {
    const entry = list[index];
    resumeClip = !clip.paused;
    wasMuted = clip.muted;
    clip.pause();
    $('recording-title').textContent = entry.title;
    $('recording-note').textContent = entry.partial
      ? 'This recording ends at a protective stop.'
      : 'Gallery excerpt starts at ' + clock(entry.start) + '.';
    full.src = entry.full;
    full.muted = false;
    recording.showModal();
    play(full);
  };
  $('close-recording').onclick = () => recording.close();
  recording.onclick = event => { if (event.target === recording) recording.close(); };
  full.onerror = () => {
    $('recording-note').textContent = 'Recording unavailable. Close to return to the excerpt.';
  };
  recording.onclose = () => {
    full.pause();
    clip.muted = wasMuted || full.muted;
    full.removeAttribute('src');
    full.load();
    if (resumeClip) play(clip);
  };
  select(0, false);
  new ResizeObserver(centerThumbnail).observe(playlist);
  clip.onended = () => {
    if (continuous.getAttribute('aria-checked') === 'true') select(index + 1);
  };
  let touch;
  reel.addEventListener('touchstart', e => {
    const point = e.touches[0];
    touch = e.target === clip && point.clientY < clip.getBoundingClientRect().bottom - 52 ? point : null;
  }, {passive: true});
  reel.addEventListener('touchend', e => {
    if (!touch || list.length < 2) return;
    const dx = e.changedTouches[0].clientX - touch.clientX;
    const dy = e.changedTouches[0].clientY - touch.clientY;
    if (Math.abs(dx) > Math.max(50, Math.abs(dy) * 2)) select(index - Math.sign(dx));
  });
  auto.observe(clip);
})();
