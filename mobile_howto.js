/* Phone-only help text: swaps the keyboard/mouse instructions in #howTo and the Controls key list
   for touch instructions. Does nothing unless touch.js has put class "touch" on <html>.
   Idempotent, works with elements created later (MutationObserver), touches no game logic. */
(function () {
  if (!document.documentElement.classList.contains('touch')) return;

  var HOW_TOUCH =
    '<p><b>Drag anywhere</b> to steer and look. Wide, smooth curves keep your speed; sharp jerks lose it.</p>' +
    '<div class="m-steps">' +
      '<div><kbd>SENS −</kbd><span>slower steering</span></div>' +
      '<div><kbd>SENS +</kbd><span>faster steering</span></div>' +
      '<div><kbd>RESPAWN</kbd><span>back on the track</span></div>' +
      '<div><kbd>RESTART</kbd><span>start the run over</span></div>' +
      '<div><kbd>II</kbd><span>pause</span></div>' +
    '</div>';

  var KEYS_TOUCH =
    '<div><kbd>Drag</kbd>steer &amp; look</div>' +
    '<div><kbd>SENS</kbd>steering speed</div>' +
    '<div><kbd>RESPAWN</kbd>back on track</div>' +
    '<div><kbd>RESTART</kbd>new run</div>' +
    '<div><kbd>II</kbd>pause</div>';

  function swap(el, html) {
    if (!el || el.dataset.mhTouch === '1') return;
    el.innerHTML = html;
    el.dataset.mhTouch = '1';
  }

  function apply() {
    swap(document.getElementById('howTo'), HOW_TOUCH);
    var keys = document.querySelectorAll('.mn-keys');
    for (var i = 0; i < keys.length; i++) swap(keys[i], KEYS_TOUCH);
  }

  apply();
  if (document.body) {
    new MutationObserver(apply).observe(document.body, { childList: true, subtree: true });
  } else {
    document.addEventListener('DOMContentLoaded', function () {
      apply();
      new MutationObserver(apply).observe(document.body, { childList: true, subtree: true });
    });
  }
})();
