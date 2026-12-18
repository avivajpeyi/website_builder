(() => {
  for (const link of document.querySelectorAll('[data-lecture-link]')) {
    const player = document.getElementById(link.getAttribute('aria-controls'));
    const template = player?.querySelector('[data-lecture-player]');
    const mount = player?.querySelector('[data-lecture-mount]');
    if (!template?.content || !mount) continue;
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const open = player.hidden;
      player.hidden = !open;
      link.setAttribute('aria-expanded', String(open));
      link.textContent = open ? 'Close lecture' : 'Watch lecture';
      if (open) {
        player.closest('article')?.querySelector('video')?.pause();
        mount.replaceChildren(template.content.cloneNode(true));
      } else mount.replaceChildren();
    });
  }

  const frames = [...document.querySelectorAll('[data-talk-preview]')];
  if (!frames.length) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  const autoplayAllowed = () => !document.hidden && !reduced.matches &&
    !connection?.saveData && !['slow-2g', '2g', '3g'].includes(connection?.effectiveType);

  const previews = new Map();
  function pauseAuto(video, state) {
    if (!state.automatic || video.paused) return;
    state.automaticPause = true;
    video.pause();
  }
  function play(video, state, automatic) {
    if (!video.paused || state.pending || (automatic && (state.manual || video.ended))) return;
    state.automatic = automatic;
    if (!video.getAttribute('src')) video.src = video.dataset.previewSrc;
    video.muted = true;
    state.pending = true;
    video.play().catch(() => {
      // Some browsers block inline autoplay. Leave a working Play link.
      state.automatic = false;
    }).finally(() => {
      state.pending = false;
      if (state.automatic && (!autoplayAllowed() || state.visible < 0.25)) pauseAuto(video, state);
    });
  }
  function sync(video, state) {
    if (!autoplayAllowed() || state.visible < 0.25) pauseAuto(video, state);
    else if (state.visible >= 0.55) play(video, state, true);
  }
  for (const frame of frames) {
    const video = frame.querySelector('video');
    const link = frame.querySelector('a[data-preview-play]');
    const state = {visible:0, manual:false, pending:false, automatic:false, automaticPause:false};
    previews.set(video, state);
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !video.canPlayType('video/mp4')) return;
      event.preventDefault();
      state.manual = true;
      play(video, state, false);
    });
    video.addEventListener('playing', () => {
      video.controls = true;
      link.hidden = true;
    });
    video.addEventListener('pause', () => {
      if (!state.automaticPause) state.manual = true;
      state.automaticPause = false;
    });
    video.addEventListener('error', () => { link.hidden = false; });
  }
  if (!('IntersectionObserver' in window)) return;
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const state = previews.get(entry.target);
      state.visible = entry.intersectionRatio;
      sync(entry.target, state);
    }
  }, {threshold:[0, 0.25, 0.55, 1]});
  for (const video of previews.keys()) observer.observe(video);
  const update = () => { for (const [video, state] of previews) sync(video, state); };
  document.addEventListener('visibilitychange', update);
  reduced.addEventListener?.('change', update);
  connection?.addEventListener?.('change', update);
})();
