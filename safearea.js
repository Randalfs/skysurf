/* Flag iPhones that have a notch or Dynamic Island (all Face ID iPhones: short side >= 375pt and long side >= 812pt). */
(function () {
  var ua = navigator.userAgent, s = Math.min(screen.width, screen.height), l = Math.max(screen.width, screen.height);
  if ((/iPhone/.test(ua) && l >= 812) || /[?&]cutout=1/.test(location.search)) document.documentElement.classList.add('cutout');
})();
