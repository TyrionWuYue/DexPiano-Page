'use strict';

(() => {
  const $ = id => document.getElementById(id);
  const { mayPrefetch, bufferedAhead } = playbackBuffer;
  const sessions = window.rlSessions;
  const stage = $('comparison'), selector = $('rl-piece'), grid = $('heatmap');
  const base = $('reference'), trial = $('trial'), pair = [base, trial];
  const dialog = $('case-study'), film = $('film');
  const canvases = [...stage.querySelectorAll('canvas')];
  const cursor = document.createElement('i');
  const number = n => String(n).padStart(2, '0');
  const label = n => 'R' + number(n);
  const pct = (x, digits = 2) => x.toFixed(digits) + '%';
  const change = (x, digits = 2) => (x > 0 ? '+' : x < 0 ? '−' : '') +
    (digits ? Math.abs(x).toFixed(digits) + ' pp' : Math.abs(x));
  const score = ([t, p, m]) => 200 * t / (2 * t + p + m);
  let session, index, passage, hover, activeCell, overlay, previousFrame;
  // The opening clips run from the highlighted passage to the end of the take.
  // Heatmap cells, MIDI frames and all public times stay on the original clock.
  let clipStart = 0, targetTime = 0;
  const failedOpenings = new Set();
  let visible = false, loaded = false, pending = false, generation = 0;
  let autoplay = !matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Project the color strip for each camera frame onto the visible key faces.
  // White key boundaries fan out from C4. Black keys occlude the whites behind them.
  function keyboard(camera) {
    const {first,last,width,height,back,front,blackTop,halfWidth} = camera;
    const sharp = k => [1,3,6,8,10].includes((k + 21) % 12);
    const edge = ([a,b,c], n) => a - b*n + c*n*n;
    const whiteMask = new Path2D();
    whiteMask.rect(0,0,width,height);
    let white = 0, black = 0;
    for (let k = first; k < 39; k++) if (!sharp(k)) white--;
    const faces = [];
    for (let k = first; k <= last; k++) {
      const path = new Path2D(), raised = sharp(k);
      if (raised) {
        const top = camera.blackBack[black], bottom = camera.blackFront[black++];
        path.moveTo(top-halfWidth, blackTop);
        path.lineTo(top+halfWidth, blackTop);
        path.lineTo(bottom+halfWidth, front);
        path.lineTo(bottom-halfWidth, front);
        path.closePath();
        whiteMask.addPath(path);
      } else {
        path.moveTo(edge(camera.whiteBack,white+1)+1, back);
        path.lineTo(edge(camera.whiteBack,white)-1, back);
        path.lineTo(edge(camera.whiteFront,white)-1, front);
        path.lineTo(edge(camera.whiteFront,white+1)+1, front);
        path.closePath();
        white++;
      }
      faces.push({raised, path});
    }
    const contexts = canvases.map(canvas => {
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      const inks = ['255,65,52','44,240,140'].map(rgb => {
        const gradient = ctx.createLinearGradient(0,back,0,front);
        for (const [stop,alpha] of [[0,.08],[.44,.3],[.8,.79],[.97,.96],[1,1]]) {
          gradient.addColorStop(stop, 'rgba(' + rgb + ',' + alpha + ')');
        }
        return gradient;
      });
      return {ctx, inks};
    });
    const strip = new Image();
    let pixels;
    strip.onload = () => {
      if (camera !== session.camera) return;
      const atlas = document.createElement('canvas');
      atlas.width = strip.width;
      atlas.height = strip.height;
      const pen = atlas.getContext('2d');
      pen.drawImage(strip,0,0);
      pixels = pen.getImageData(0,0,strip.width,strip.height).data;
      if (loaded && !pending) draw(clipStart + base.currentTime, true);
    };
    // Fetch the overlay on approach, before the two recordings start decoding.
    const lights = session.lights;
    return frame => {
      if (!strip.src && (near || frame >= 0)) strip.src = lights;
      for (const {ctx} of contexts) ctx.clearRect(0,0,width,height);
      if (!pixels || frame < 0) return;
      // Each recording has its own MIDI comparison, including Round 0.
      const row = Math.min(frame, strip.height-1)*strip.width;
      contexts.forEach(({ctx,inks},view) => {
        const offset = row + (view === 0 ? 0 : index)*faces.length;
        for (let key = 0; key < faces.length; key++) {
          const pos = (offset+key)*4;
          if (!pixels[pos+3]) continue;
          const {raised,path} = faces[key];
          const good = pixels[pos+1] > pixels[pos];
          ctx.save();
          if (!raised) ctx.clip(whiteMask,'evenodd');
          ctx.fillStyle = inks[Number(good)];
          ctx.fill(path);
          ctx.clip(path);
          ctx.fillStyle = good ? '#58ffa5' : '#ff7262';
          ctx.fillRect(0,front-7,width,7);
          ctx.restore();
        }
      });
    };
  }

  function graph() {
    const chart = $('curve'), w = chart.clientWidth, h = chart.clientHeight;
    if (!w || !session) return;
    const points = session.history, stops = session.checkpoints, current = stops[index];
    const low = Math.floor(Math.min(...points)), high = Math.ceil(Math.max(...points));
    const fs = w < 395 ? 11 : 13, left = fs*3.5, floor = h-fs*1.95;
    const x = i => left + (w-left-13)*i/(points.length-1);
    const y = v => 9 + (floor-9)*(high-v)/(high-low);
    const path = points.map((v,i) => x(i)+','+y(v)).join(' ');
    chart.innerHTML = `<g font-size="${fs}" fill="#a6b0be">
      ${[low,Math.round((low+high)/2),high].map(v => `<path d="M${left-6} ${y(v)}H${w-4}" stroke="#303237" stroke-width="1"/><text x="0" y="${y(v)+fs*.33}">${v}%</text>`).join('')}
      ${stops.map(n => `<text x="${x(n)}" y="${h-4}" text-anchor="middle" fill="${n===current?'white':'#a6b0be'}">${n}</text>`).join('')}
      <path d="M${x(current)} ${y(points[current])}V${floor}" stroke="#8fc7fc" stroke-dasharray="3 3"/>
      <polyline points="${path}" fill="none" stroke="#acd9ff" stroke-width="2.4"/>
      ${points.map((v,k) => `<circle cx="${x(k)}" cy="${y(v)}" r="${stops.includes(k)?3.6:2.5}" fill="${stops.includes(k)?'#c0e3ff':'#8eaac1'}"><title>${label(k)} · ${pct(v)}</title></circle>`).join('')}
      <circle cx="${x(current)}" cy="${y(points[current])}" r="5.3" fill="white" stroke="#447aa3" stroke-width="3" pointer-events="none"/></g>`;
  }

  function report() {
    const a = session.metrics.rounds[0], b = session.metrics.rounds[index];
    const n = session.checkpoints[index];
    $('initial-f1').textContent = pct(a.f1,1);
    $('trial-f1').textContent = pct(b.f1,1);
    $('trial-round').textContent = 'Round ' + number(n);
    $('totals').textContent = pct(a.f1) + ' → ' + pct(b.f1);
    $('delta').textContent = change(b.f1 - a.f1);
    $('pair').textContent = 'R00 → ' + label(n);
    const metrics = [['Precision','precision'],['Recall','cov'],['Off-target frames','fp'],['Missed frames','fn']];
    $('metrics').innerHTML = metrics.map(([title,key],i) => {
      const format = i < 2 ? pct : String;
      const d = b[key]-a[key], improved = i < 2 ? d >= 0 : d <= 0;
      return `<dt>${title}</dt><dd>${format(a[key])} → ${format(b[key])}</dd><dd style="color:var(--${improved?'good':'bad'})">${change(d,i<2?2:0)}</dd>`;
    }).join('');
    graph();
  }

  function describe(i,p) {
    const row = session.metrics.segments[p], t = session.passageSeconds;
    const a = score(row[0]), b = score(row[i]);
    return { time:p*t+'–'+(p+1)*t+' s', a, b, delta:b-a };
  }
  function summary(i,p) {
    const {time,a,b,delta} = describe(i,p);
    const prefix = hover && i !== index ? label(session.checkpoints[i]) + ' · ' : '';
    $('passage-change').innerHTML = `${prefix}${time} &nbsp; ${pct(a,1)} → ${pct(b,1)}<b style="color:var(--${delta < 0?'bad':'good'})">${change(delta,1)}</b>`;
  }
  function selectPassage(p) {
    passage = p;
    if (activeCell) {
      activeCell.setAttribute('aria-pressed','false');
      activeCell.tabIndex = -1;
      activeCell.parentNode.classList.remove('active');
    }
    const row = grid.children[index-1];
    row.classList.add('active');
    activeCell = row.children[p+1];
    activeCell.setAttribute('aria-pressed','true');
    activeCell.tabIndex = 0;
    if (!hover) summary(index,p);
  }
  function heatmap() {
    const cols = session.metrics.segments.length;
    grid.style.setProperty('--columns',cols);
    grid.replaceChildren();
    activeCell = hover = null;
    session.checkpoints.forEach((n,i) => {
      if (!i) return;
      const row = document.createElement('div');
      row.className = 'heat-row';
      row.innerHTML = '<span>'+label(n)+'</span>';
      for (let p=0; p<cols; p++) {
        const cell = document.createElement('button');
        const {time,delta} = describe(i,p);
        const color = delta < 0 ? '#ec806c' : '#77dcb9';
        cell.style.setProperty('--tile',`color-mix(in srgb,${color} ${Math.min(100,Math.abs(delta)*100/16)}%,#2b343d)`);
        cell.tabIndex = -1;
        cell.setAttribute('aria-label',label(n)+', '+time+', '+change(delta,1));
        cell.setAttribute('aria-pressed','false');
        cell.onpointerenter = e => {
          if (e.pointerType === 'mouse') { hover=cell; summary(i,p); }
        };
        cell.onpointerleave = () => { hover=null; summary(index,passage); };
        cell.onclick = () => {
          autoplay = true;
          seek(i,p*session.passageSeconds);
          if (stage.getBoundingClientRect().top < 0) stage.scrollIntoView({block:'center'});
        };
        cell.onkeydown = e => {
          const offset = {ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowDown:[1,0],ArrowUp:[-1,0]}[e.key];
          if (!offset) return;
          e.preventDefault();
          const [di,dp] = offset;
          if (p+dp>=0 && p+dp<cols && i+di>0 && i+di<session.videos.length)
            grid.children[i-1+di].children[p+1+dp].focus();
        };
        row.append(cell);
      }
      grid.append(row);
    });
    grid.append(cursor);
    $('time-ticks').innerHTML = Array.from({length:6},(_,n) => '<span>'+session.duration*n/5+(n===5?'s':'')+'</span>').join('');
  }

  function draw(time, force=false) {
    const {camera,duration,passageSeconds,metrics} = session;
    const frame = Math.max(0,Math.round((time+camera.offset)*camera.fps));
    if (!force && previousFrame === frame) return;
    previousFrame = frame;
    overlay(frame);
    const p = Math.min(metrics.segments.length-1,Math.floor(time/passageSeconds));
    if (p !== passage) selectPassage(p);
    cursor.style.left = Math.min(100,100*time/duration)+'%';
  }

  const stop = () => {
    pair.forEach(v => v.pause());
    trial.playbackRate = 1;
  };
  const ready = () => pair.every(v => !v.seeking && v.readyState >= 2);
  function controls() {
    const paused = preferIntro || !autoplay || (loaded && !pending && base.paused);
    stage.toggleAttribute('data-paused',paused);
    stage.setAttribute('aria-label',paused?'Play synchronized recordings':'Pause synchronized recordings');
  }
  // When both sections fit on screen, let the explanation play first.
  const intro = $('round-loop');
  let preferIntro = false;
  function resume() {
    controls();
    if (preferIntro || !autoplay || pending || !visible || dialog.open || document.hidden || !ready()) return;
    const token = generation;
    Promise.all(pair.map(v => v.play())).catch(e => {
      if (token !== generation || e.name === 'AbortError') return;
      autoplay = false;
      stop();
      controls();
    });
  }
  // Both streams need a little runway, especially after a mid-file seek.
  // Some mobile browsers cap preload, so never wait indefinitely for more data.
  let bufferTimer;
  function settle(force=false) {
    if (!pending || !loaded || !ready()) return;
    if (!force && autoplay && pair.some(v =>
      bufferedAhead(v) < Math.min(clipStart ? .55 : 1.2, v.duration - v.currentTime - .05))) {
      bufferTimer ??= setTimeout(() => {
        bufferTimer = undefined;
        settle(true);
      }, 1400);
      return;
    }
    clearTimeout(bufferTimer);
    bufferTimer = undefined;
    pending = false;
    stage.removeAttribute('aria-busy');
    if (near) showStudyPoster();
    draw(clipStart + base.currentTime,true);
    resume();
  }
  function seek(i,time, prefetch=false) {
    clearTimeout(bufferTimer);
    bufferTimer = undefined;
    generation++;
    stop();
    pending = true;
    stage.setAttribute('aria-busy','true');
    overlay(-1);
    hover = null;
    index = i;
    selectPassage(Math.min(session.metrics.segments.length-1,Math.floor(time/session.passageSeconds)));
    report();
    cursor.style.left = time*100/session.duration+'%';
    targetTime = time;
    if (!visible && !loaded && !prefetch) return;
    loaded = true;
    const opening = i === session.videos.length - 1 && time >= session.start && !failedOpenings.has(session);
    clipStart = opening ? session.opening.origin : 0;
    const sources = opening ? session.opening.videos : [session.videos[0],session.videos[i]];
    const localTime = Math.max(0, time - clipStart);
    pair.forEach((v,n) => {
      v.preload = 'auto';
      if (!opening) v.removeAttribute('poster');
      if (v.getAttribute('src') !== sources[n] || v.error) {
        v.src = sources[n];
        if (localTime) v.currentTime = localTime;
      } else {
        v.currentTime = localTime;
      }
    });
    controls();
    settle();
  }
  // A pair has one clock. Both files can signal 'ended', even after the next seek starts.
  function advance() {
    if (pending || !pair.some(v => v.ended)) return;
    seek(index+1 < session.videos.length ? index+1 : 1,0);
  }
  for (const v of pair) {
    v.onended = advance;
    v.onplay = v.onpause = controls;
    v.onseeked = v.onloadeddata = v.oncanplay = v.onprogress = () => settle();
    v.onwaiting = () => {
      if (pending || !autoplay || v.paused || v.readyState >= 3 || v.ended) return;
      targetTime = clipStart + base.currentTime;
      pending = true;
      stop();
      settle();
    };
    v.onerror = () => {
      if (!v.error) return;
      if (clipStart) {
        failedOpenings.add(session);
        const time = pending ? targetTime : clipStart + base.currentTime;
        seek(index, time, true);
        return;
      }
      stop();
      pending = autoplay = false;
      showStudyPoster();
      stage.removeAttribute('aria-busy');
      controls();
    };
  }
  function tick(_,metadata) {
    if (!pending && !base.paused && ready()) {
      const time = clipStart + base.currentTime;
      const drift = trial.currentTime - base.currentTime;
      if (Math.abs(drift) > .15 && time < session.duration - .2) {
        seek(index,time);
      } else {
        // Ease out small clock differences without discarding decoded frames.
        const rate = drift > .04 ? .96 : drift < -.04 ? 1.04 :
          Math.abs(drift) < .015 ? 1 : trial.playbackRate;
        if (trial.playbackRate !== rate) trial.playbackRate = rate;
        draw(clipStart + (metadata?.mediaTime ?? base.currentTime));
      }
    }
    if (base.requestVideoFrameCallback) base.requestVideoFrameCallback(tick);
    else requestAnimationFrame(tick);
  }
  stage.onclick = () => {
    autoplay = stage.hasAttribute('data-paused');
    if (!autoplay) stop();
    else if (!loaded) seek(index,targetTime);
    else if (pair.some(v => v.error)) seek(index,passage*session.passageSeconds);
    else resume();
    controls();
  };
  // An explicit choice in the comparison always takes precedence.
  $('rounds').addEventListener('click', () => { preferIntro = false; }, true);
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.target === intro) preferIntro = entry.intersectionRatio >= .35;
      else visible = entry.intersectionRatio >= .32;
    }
    if (preferIntro) {
      stop();
      controls();
      return;
    }
    if (!visible) stop();
    else {
      showPosters();
      if (!loaded) seek(index,targetTime);
      else resume();
    }
  },{threshold:[0,.32,.35]});
  observer.observe(intro);
  observer.observe(stage);

  // Load just the two short opening clips. Protect the preceding animation first.
  let near = false;
  function warmPair() {
    if (!near || loaded || !mayPrefetch() || dialog.open) return;
    const remaining = (intro.duration || Infinity) - intro.currentTime;
    if ((preferIntro || !intro.paused) && bufferedAhead(intro) < Math.min(10, remaining - .1)) return;
    seek(index,targetTime,true);
  }
  new IntersectionObserver(([entry]) => {
    near = entry.isIntersecting;
    if (near) {
      // Let both visibility observers decide which player owns this frame first.
      requestAnimationFrame(() => {
        if (!preferIntro || intro.readyState >= 3) showPosters();
        warmPair();
      });
    }
  }, {rootMargin:'0px 0px 1050px 0px'}).observe(stage);
  intro.addEventListener('canplay', () => { if (near) showPosters(); }, { once: true });
  intro.addEventListener('progress', warmPair);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { stop(); film.pause(); }
    else resume();
  });
  function openStudy() {
    showStudyPoster();
    stop();
    if (!dialog.open) dialog.showModal();
    film.src = session.study.video;
    film.muted = true;
    film.play().catch(() => {});
  }
  $('case-link').onclick = openStudy;
  $('practice-case').onclick = openStudy;
  dialog.querySelector('button').onclick = () => dialog.close();
  dialog.onclick = e => { if (e.target === dialog) dialog.close(); };
  dialog.onclose = () => {
    film.pause();
    if (location.hash.endsWith('-case') || location.hash==='#case-study')
      history.replaceState(history.state,'','#'+session.id);
    resume();
  };
  const help = document.querySelector('.metric-help');
  document.addEventListener('click',e => { if (!help.contains(e.target)) help.open = false; });
  document.addEventListener('keydown',e => { if (e.key === 'Escape') help.open = false; });

  function showPosters() {
    if (!mayPrefetch() || (loaded && !pending)) showStudyPoster();
    if (!loaded || clipStart) {
      pair.forEach((v,n) => {
        if (v.getAttribute('poster') !== session.opening.posters[n]) v.poster = session.opening.posters[n];
      });
    }
  }
  function showStudyPoster() {
    if (film.getAttribute('poster') !== session.study.poster) {
      document.querySelector('.thumbnail').style.backgroundImage = 'url('+session.study.poster+')';
      film.poster = session.study.poster;
    }
  }
  function select(s) {
    if (session === s) return;
    stop();
    loaded = false;
    clipStart = 0;
    session = s;
    $('rounds').dataset.piece = s.id;
    for (const button of selector.children) button.setAttribute('aria-pressed',button.id === s.id);
    if (near) showPosters();
    for (const caption of stage.querySelectorAll('small')) caption.textContent = 'Micro-F1 · '+s.duration+' s';
    $('case-piece').textContent = s.piece;
    $('case-caption').textContent = s.study.caption;
    document.querySelector('.case-label small').textContent = s.study.length;
    film.setAttribute('aria-label',s.piece+' · '+s.study.caption);
    heatmap();
    overlay = keyboard(s.camera);
    seek(s.videos.length-1,s.start);
  }
  for (const s of sessions) {
    const button = document.createElement('button');
    button.id = s.id;
    button.textContent = s.piece;
    button.setAttribute('aria-controls','comparison heatmap case-study');
    button.onclick = () => {
      if (session === s) return;
      autoplay = true;
      select(s);
      history.replaceState(history.state,'','#'+s.id);
    };
    selector.append(button);
  }
  function route() {
    const hash = location.hash.slice(1);
    // Keep the original Case Study permalink tied to Minute Waltz.
    const target = hash === 'case-study' ? 'minute-waltz-case' : hash;
    const linked = sessions.find(s => target === s.id || target === s.id+'-case');
    const study = linked && target.endsWith('-case');
    if (!study && dialog.open) dialog.close();
    if (linked || !session) select(linked || sessions[0]);
    if (study) {
      $('rounds').scrollIntoView();
      openStudy();
    }
  }
  route();
  window.addEventListener('hashchange',route);
  new ResizeObserver(graph).observe($('curve'));
  tick();
})();
