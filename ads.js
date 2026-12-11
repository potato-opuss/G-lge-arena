(function () {
  var TEST_MODE = true;
  var INTERSTITIAL_ID = 'ca-app-pub-3940256099942544/1033173712';
  var REWARDED_ID = 'ca-app-pub-3940256099942544/5224354917';

  var AdMob = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.AdMob;

  var intReady = false, rewReady = false;
  var rewardCb = null, failCb = null, afterIntCb = null;

  function emit(name, detail) {
    try { document.dispatchEvent(new CustomEvent(name, { detail: detail || {} })); } catch (e) {}
  }
  function markButtons() {
    var list = document.querySelectorAll('[data-ad]');
    for (var i = 0; i < list.length; i++) {
      var t = list[i].getAttribute('data-ad');
      var ready = t === 'rewarded' ? rewReady : t === 'interstitial' ? intReady : false;
      list[i].setAttribute('data-ad-ready', ready ? 'true' : 'false');
    }
  }

  function prepareInt() {
    if (!AdMob) return;
    AdMob.prepareInterstitial({ adId: INTERSTITIAL_ID, isTesting: TEST_MODE })
      .then(function () { intReady = true; markButtons(); })
      .catch(function () { intReady = false; markButtons(); setTimeout(prepareInt, 30000); });
  }
  function prepareRew() {
    if (!AdMob) return;
    AdMob.prepareRewardVideoAd({ adId: REWARDED_ID, isTesting: TEST_MODE })
      .then(function () { rewReady = true; markButtons(); emit('ad:ready', { type: 'rewarded' }); })
      .catch(function () { rewReady = false; markButtons(); setTimeout(prepareRew, 30000); });
  }
  function giveReward() {
    if (rewardCb) { var f = rewardCb; rewardCb = null; failCb = null; f(); }
  }

  if (AdMob) {
    AdMob.initialize({ initializeForTesting: TEST_MODE }).then(function () {
      AdMob.addListener('interstitialAdDismissed', function () {
        intReady = false; markButtons(); prepareInt();
        if (afterIntCb) { var f = afterIntCb; afterIntCb = null; f(); }
      });
      AdMob.addListener('onRewardedVideoAdReward', giveReward);
      AdMob.addListener('onRewardedVideoAdDismissed', function () {
        rewReady = false; markButtons(); prepareRew();
      });
      prepareInt();
      prepareRew();
    }).catch(function () {});
  }

  window.GameAds = {
    isRewardedReady: function () { return rewReady; },
    isInterstitialReady: function () { return intReady; },
    showRewarded: function (onReward, onFail) {
      if (!AdMob || !rewReady) { if (onFail) onFail(); return false; }
      rewReady = false; markButtons();
      rewardCb = onReward; failCb = onFail || null;
      AdMob.showRewardVideoAd()
        .then(function () { giveReward(); })
        .catch(function () {
          rewardCb = null;
          var f = failCb; failCb = null;
          prepareRew();
          if (f) f();
        });
      return true;
    },
    showInterstitial: function (onDone) {
      if (!AdMob || !intReady) { if (onDone) onDone(); return false; }
      var done = false;
      var finish = function () { if (done) return; done = true; afterIntCb = null; if (onDone) onDone(); };
      afterIntCb = finish;
      intReady = false; markButtons();
      AdMob.showInterstitial().catch(finish);
      setTimeout(finish, 120000);
      return true;
    }
  };

  document.addEventListener('click', function (e) {
    var el = e.target && e.target.closest ? e.target.closest('[data-ad]') : null;
    if (!el) return;
    var type = el.getAttribute('data-ad');
    var reward = el.getAttribute('data-reward') || '';
    if (type === 'rewarded') {
      window.GameAds.showRewarded(
        function () { emit('ad:rewarded', { reward: reward, button: el }); },
        function () { emit('ad:unavailable', { reward: reward, button: el }); }
      );
    } else if (type === 'interstitial') {
      window.GameAds.showInterstitial(function () { emit('ad:interstitial-done', { button: el }); });
    }
  });

  markButtons();
  setInterval(markButtons, 2000);
})();
