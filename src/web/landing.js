(function () {
  // 1. Preserve backwards-compatible ?src=<url> and ?code=<pkce> deep links by forwarding to /app/
  var params = new URLSearchParams(window.location.search);
  if (params.has('src') || params.has('code')) {
    var target = new URL(
      './app/' + window.location.search + window.location.hash,
      window.location.href
    );
    window.location.replace(target.href);
    return;
  }

  // 2. Register or clean up Service Worker (auto-unregister on localhost unless ?sw=1)
  if ('serviceWorker' in navigator) {
    var host = window.location.hostname;
    var isLocal = host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
    var forceSw = params.get('sw') === '1';

    if (isLocal && !forceSw) {
      navigator.serviceWorker
        .getRegistrations()
        .then(function (regs) {
          return Promise.all(
            regs.map(function (r) {
              return r.unregister();
            })
          );
        })
        .catch(function () {});
    } else if (window.location.protocol === 'https:' || forceSw) {
      window.addEventListener('load', function () {
        navigator.serviceWorker
          .register('./sw.js', { scope: './', updateViaCache: 'none' })
          .catch(function () {});
      });
    }
  }
})();
