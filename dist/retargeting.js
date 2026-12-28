'use strict';

(() => {
  const section = document.getElementById('retargeting');
  const pair = section.querySelector('.mapping-pair');
  const video = document.getElementById('mapping-video');
  const hint = section.querySelector('.mapping-hint');
  const label = hint.querySelector('span');
  const views = [...pair.querySelectorAll('canvas')];
  const contexts = views.map(canvas => canvas.getContext('2d'));
  const fingers = ['thumb', 'index', 'middle', 'ring', 'little'];
  const colors = ['#ff9578', '#ffce65', '#6ae1c6', '#83bdff', '#c1a2ff'];
  const action = matchMedia('(hover: hover)').matches ? 'Hover over' : 'Tap';
  const prompt = action + ' a finger to explore the mapping';
  const width = views[0].width, height = views[0].height;
  const fps = 25;
  let points, shapes, valid;
  let frame = 0, selected = -1;

  // The top row shows the complete mapping. The bottom row has the same
  // performance without tint, so selection needs neither a seek nor another decoder.
  function surface(side, digit) {
    const path = new Path2D();
    for (const polygon of shapes[frame][side][digit]) {
      path.moveTo(polygon[0], polygon[1]);
      for (let i = 2; i < polygon.length; i += 2) path.lineTo(polygon[i], polygon[i + 1]);
      path.closePath();
    }
    return path;
  }

  function tip(side, digit, t) {
    const i = ((t * 2 + side) * 10 + digit) * 2;
    return [points[i] / 16, points[i + 1] / 16];
  }

  function trace(ctx, side) {
    const tracked = t => valid[2 * t + Math.floor(selected / 5)];
    if (!tracked(frame)) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = colors[selected % 5];
    ctx.shadowColor = '#08101a90';
    ctx.shadowBlur = 2;
    for (let t = Math.max(1, frame - 8); t <= frame; t++) {
      if (!tracked(t) || !tracked(t - 1)) continue;
      ctx.beginPath();
      ctx.moveTo(...tip(side, selected, t - 1));
      ctx.lineTo(...tip(side, selected, t));
      ctx.lineWidth = 3;
      ctx.globalAlpha = (t - frame + 9) * .092;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(...tip(side, selected, frame), 12, 0, Math.PI * 2);
    ctx.strokeStyle = '#192332b0';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = '#fafcff';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  }

  function draw(time) {
    if (video.readyState < 2 || video.seeking) return;
    frame = Math.round(time * fps);
    contexts.forEach((ctx, side) => {
      const row = n => ctx.drawImage(video, side * width, n * height, width, height, 0, 0, width, height);
      if (selected < 0 || !shapes[frame]) return row(0);
      row(1);
      ctx.save();
      ctx.clip(surface(side, selected));
      row(0);
      ctx.restore();
      trace(ctx, side);
    });
  }

  // Wait for both the mapping data and visible playback, not just page load.
  let visible = false, demonstrated = false, timer;
  function guide() {
    if (!visible || document.hidden || video.paused) {
      clearTimeout(timer);
      if (hint.classList.contains('demo')) {
        hint.classList.remove('demo');
        select(-1);
      }
      return;
    }
    if (!shapes || demonstrated) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      demonstrated = true;
      hint.classList.add('demo');
      selected = 6; // Right index finger, shared by the two views.
      draw(frame / fps);
      timer = setTimeout(() => {
        hint.classList.remove('demo');
        select(-1);
      }, 1500);
    }, 1000);
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= .55;
    guide();
  }, { threshold: .55 }).observe(pair);
  video.addEventListener('playing', guide);
  video.addEventListener('pause', guide);
  document.addEventListener('visibilitychange', guide);

  function select(digit) {
    if (digit === selected) return;
    selected = digit;
    label.textContent = digit < 0 ? prompt :
      (digit < 5 ? 'Left ' : 'Right ') + fingers[digit % 5] + (digit % 5 ? ' finger' : '');
    hint.style.color = digit < 0 ? '' : colors[digit % 5];
    draw(frame / fps);
  }

  function interact(digit, tap = false) {
    // Moving over empty keys should not cancel the preview.
    if (!demonstrated && digit < 0) return;
    if (hint.classList.contains('demo')) {
      if (digit < 0 && !tap) return;
      hint.classList.remove('demo');
      selected = -1;
      if (digit < 0) draw(frame / fps);
    }
    clearTimeout(timer);
    demonstrated = true;
    select(tap && digit === selected ? -1 : digit);
  }

  function hit(event, side) {
    if (!shapes?.[frame]) return -1;
    const bounds = views[side].getBoundingClientRect();
    const x = (event.clientX - bounds.left) * width / bounds.width;
    const y = (event.clientY - bounds.top) * height / bounds.height;
    let distance = event.pointerType === 'touch' ? 63 : 46;
    let closest = -1;
    for (let d = 0; d < 10; d++) {
      const [u, v] = tip(side, d, frame);
      const delta = Math.hypot(x - u, y - v);
      if (delta < distance) { distance = delta; closest = d; }
    }
    if (distance < 10) return closest;
    for (let d = 0; d < 10; d++) {
      if (contexts[side].isPointInPath(surface(side, d), x, y)) return d;
    }
    return closest;
  }

  views.forEach((canvas, side) => {
    canvas.addEventListener('pointermove', event => {
      if (event.pointerType !== 'touch') interact(hit(event, side));
    });
    canvas.addEventListener('pointerleave', event => {
      if (event.pointerType !== 'touch') interact(-1);
    });
    canvas.addEventListener('click', event => {
      if (event.pointerType !== 'touch' && !event.sourceCapabilities?.firesTouchEvents) return;
      interact(hit(event, side), true);
    });
  });

  // The page's playback observer starts and stops this silent loop with visibility.
  video.addEventListener('loadeddata', () => draw(video.currentTime));
  video.addEventListener('seeked', () => draw(video.currentTime));
  if (video.requestVideoFrameCallback) {
    const next = (_, metadata) => {
      draw(metadata.mediaTime);
      video.requestVideoFrameCallback(next);
    };
    video.requestVideoFrameCallback(next);
  } else {
    let animation;
    function tick() {
      draw(Math.floor(video.currentTime * fps) / fps);
      if (!video.paused) animation = requestAnimationFrame(tick);
    }
    video.addEventListener('play', tick);
    video.addEventListener('pause', () => cancelAnimationFrame(animation));
  }

  // Load interaction data separately. The color mapping plays even without it.
  const near = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    near.disconnect();
    pair.classList.add('near');
    if (!matchMedia('(prefers-reduced-motion: no-preference)').matches) return;
    fetch('assets/retargeting/fingers.json')
      .then(response => response.json())
      .then(data => {
        const bytes = encoded => Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
        points = new Uint16Array(bytes(data.points).buffer);
        valid = bytes(data.valid);
        shapes = data.shapes;
        label.textContent = prompt;
        hint.classList.add('ready');
        guide();
      })
      .catch(() => { hint.classList.remove('ready'); });
  }, { rootMargin: '420px 0px' });
  near.observe(pair);
})();
