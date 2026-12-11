(function () {
  var TEST_MODE = true;
  var INTERSTITIAL_ID = 'ca-app-pub-3940256099942544/1033173712';
  var REWARDED_ID = 'ca-app-pub-3940256099942544/5224354917';
  var AD_EVERY_N_RUNS = 2;
  var BONUS_DMG = 1.5;
  var BONUS_HP = 150;
  var BONUS_SPEED = 1.2;

  var AdMob = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.AdMob;
  if (!AdMob) return;

  var intReady = false, rewReady = false;
  var rewardCb = null, afterIntCb = null;
  var runs = 0, reviveUsed = false, reviving = false, bonusArmed = false;

  function prepareInt() {
    AdMob.prepareInterstitial({ adId: INTERSTITIAL_ID, isTesting: TEST_MODE })
      .then(function () { intReady = true; })
      .catch(function () { intReady = false; setTimeout(prepareInt, 30000); });
  }
  function prepareRew() {
    AdMob.prepareRewardVideoAd({ adId: REWARDED_ID, isTesting: TEST_MODE })
      .then(function () { rewReady = true; refreshUi(); })
      .catch(function () { rewReady = false; refreshUi(); setTimeout(prepareRew, 30000); });
  }
  function toast(msg) {
    var d = document.createElement('div');
    d.textContent = msg;
    d.style.cssText = 'position:fixed;top:14%;left:50%;transform:translateX(-50%);z-index:99999;background:rgba(0,0,0,.88);color:#fde047;border:2px solid #fde047;border-radius:12px;padding:10px 16px;font:800 14px sans-serif;text-align:center;pointer-events:none;max-width:90%';
    document.body.appendChild(d);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 4500);
  }
  function giveReward() {
    if (rewardCb) { var f = rewardCb; rewardCb = null; f(); }
  }

  AdMob.initialize({ initializeForTesting: TEST_MODE }).then(function () {
    AdMob.addListener('interstitialAdDismissed', function () {
      intReady = false; prepareInt();
      if (afterIntCb) { var f = afterIntCb; afterIntCb = null; f(); }
    });
    AdMob.addListener('onRewardedVideoAdReward', giveReward);
    AdMob.addListener('onRewardedVideoAdDismissed', function () {
      rewReady = false; refreshUi(); prepareRew();
    });
    prepareInt();
    prepareRew();
  }).catch(function () {});

  function showRewarded(onReward) {
    if (!rewReady) return;
    rewReady = false; refreshUi();
    rewardCb = onReward;
    AdMob.showRewardVideoAd()
      .then(function () { giveReward(); })
      .catch(function () { rewardCb = null; prepareRew(); });
  }

  var modal = document.getElementById('gameOverModal');
  var startBtn = document.getElementById('startBtn');
  var restartBtn = document.getElementById('restartBtn');
  var victoryBtn = document.getElementById('victoryRestartBtn');
  if (!modal || !startBtn || !restartBtn) return;

  var reviveBtn = document.createElement('button');
  reviveBtn.className = 'gameover-retry-btn';
  reviveBtn.style.marginBottom = '10px';
  reviveBtn.textContent = '\uD83D\uDCFA REKLAM \u0130ZLE \u2192 CANLAN';
  reviveBtn.style.display = 'none';
  restartBtn.parentNode.insertBefore(reviveBtn, restartBtn);

  var bonusBtn = document.createElement('button');
  bonusBtn.className = 'menu-sub-btn';
  bonusBtn.style.width = '100%';
  bonusBtn.style.display = 'none';
  startBtn.parentNode.appendChild(bonusBtn);

  function refreshUi() {
    var gameOverOpen = !modal.classList.contains('hidden');
    reviveBtn.style.display = (gameOverOpen && !reviveUsed && rewReady) ? '' : 'none';
    if (bonusArmed) {
      bonusBtn.style.display = '';
      bonusBtn.textContent = '\u2714 G\u00DC\u00C7L\u00DC BA\u015ELANGI\u00C7 HAZIR';
    } else {
      bonusBtn.style.display = rewReady ? '' : 'none';
      bonusBtn.textContent = '\uD83D\uDCFA REKLAM \u0130ZLE: G\u00DC\u00C7L\u00DC BA\u015ELANGI\u00C7';
    }
  }

  reviveBtn.addEventListener('click', function () {
    showRewarded(function () {
      reviveUsed = true; reviving = true;
      modal.classList.add('hidden');
      player.hp = player.maxHp;
      player.iFrames = 3;
      for (var i = enemies.length - 1; i >= 0; i--) {
        var e = enemies[i];
        if (!e.isBoss && Math.hypot(e.x - player.x, e.y - player.y) < 450) enemies.splice(i, 1);
      }
      enemyProjectiles.length = 0;
      actionButtons.style.display = 'flex';
      gameState = 'playing';
      updateHud();
      setTimeout(function () { reviving = false; refreshUi(); }, 0);
      toast('\u2764 CANLANDIN!');
    });
  });

  bonusBtn.addEventListener('click', function () {
    if (bonusArmed) return;
    showRewarded(function () {
      bonusArmed = true; refreshUi();
      toast('\u2714 G\u00FC\u00E7l\u00FC ba\u015Flang\u0131\u00E7 haz\u0131r! Oyuna ba\u015Flay\u0131nca aktif olacak.');
    });
  });

  var origResetGame = resetGame;
  resetGame = function () {
    origResetGame.apply(this, arguments);
    if (bonusArmed) {
      bonusArmed = false;
      player.dmgMult *= BONUS_DMG;
      player.maxHp = BONUS_HP;
      player.hp = BONUS_HP;
      player.speed = player.speed * BONUS_SPEED;
      updateHud();
      refreshUi();
      toast('\u26A1 G\u00DC\u00C7L\u00DC BA\u015ELANGI\u00C7 AKT\u0130F: +%50 hasar, +%50 can, +%20 h\u0131z');
    }
  };

  function interceptRestart(btn) {
    if (!btn) return;
    btn.addEventListener('click', function (e) {
      runs++;
      if (runs % AD_EVERY_N_RUNS === 0 && intReady) {
        e.stopImmediatePropagation();
        var done = false;
        var go = function () {
          if (done) return; done = true;
          startGame();
        };
        afterIntCb = go;
        intReady = false;
        AdMob.showInterstitial().catch(go);
        setTimeout(go, 120000);
      }
    }, true);
  }
  interceptRestart(restartBtn);
  interceptRestart(victoryBtn);

  var wasHidden = modal.classList.contains('hidden');
  new MutationObserver(function () {
    var hidden = modal.classList.contains('hidden');
    if (hidden && !wasHidden && !reviving) reviveUsed = false;
    wasHidden = hidden;
    refreshUi();
  }).observe(modal, { attributes: true, attributeFilter: ['class'] });

  refreshUi();
})();
