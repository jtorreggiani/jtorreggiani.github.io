/* The worked vertical throw: v0 = 20 m/s, g = 10 m/s², flight = 4 s. */
(function () {
  'use strict';
  const figure = document.querySelector('[data-ball-flight]');
  if (!figure) return;
  const labels = JSON.parse(document.getElementById('knowledge-animation-labels')?.textContent || '{}');
  const t = text => labels[text] || text;
  const field = name => figure.querySelector('[data-flight-' + name + ']');
  const still = figure.querySelector('img');
  const live = field('live');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let time = 0, running = false, last = null, frame;
  function draw() {
    const height = 20 * time - 5 * time * time;
    const velocity = 20 - 10 * time;
    const y = 300 - height * 10;
    field('ball').setAttribute('cy', y);
    field('velocity').setAttribute('d', `M260 ${y}v${-velocity * 4}`);
    field('velocity').style.display = Math.abs(velocity) < 0.001 ? 'none' : '';
    field('acceleration').setAttribute('d', `M340 ${y}v70`);
    field('v-label').setAttribute('y', y + 7);
    field('v-label').textContent = Math.abs(velocity) < 0.001 ? 'v = 0' : 'v';
    field('a-label').setAttribute('y', y + 36);
    field('readout').textContent = `t = ${time.toFixed(2)} s · v = ${velocity.toFixed(1)} m/s · a = −10 m/s² (${t('up is positive')})`;
  }
  function pause() {
    running = false;
    cancelAnimationFrame(frame);
    last = null;
    field('play').textContent = time >= 4 ? t('Replay animation') : t('Play animation');
  }
  function tick(now) {
    if (!running) return;
    if (last !== null) {
      const next = Math.min(4, time + Math.min((now - last) / 1000, 0.05));
      // Render the exact apex for one frame, without a fictitious dwell there.
      time = time < 2 && next >= 2 ? 2 : next;
    }
    last = now;
    draw();
    if (time >= 4) { pause(); return; }
    frame = requestAnimationFrame(tick);
  }
  function play() {
    if (time >= 4) time = 0;
    still.hidden = true;
    live.removeAttribute('hidden');
    running = true;
    last = null;
    field('play').textContent = t('Pause animation');
    draw();
    frame = requestAnimationFrame(tick);
  }
  function snapshots() {
    pause();
    live.setAttribute('hidden', '');
    still.hidden = false;
  }
  field('play').addEventListener('click', () => running ? pause() : play());
  field('restart').addEventListener('click', () => {
    pause();
    time = 0;
    if (reduced.matches) snapshots();
    else play();
  });
  field('static').addEventListener('click', snapshots);
  reduced.addEventListener('change', snapshots);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  field('controls').hidden = false;
  draw();
  // Static first, including for reduced motion. Animation always needs a click.
})();
