/* =====================================================================
   Ahmed Waly - AI Gifts Hub | Gift Page & Post-Download Follow Sheet
   - Instant download (ZERO gate, ZERO delay!)
   - Prompt copy for .txt / .md gifts
   - gift.mp3 then success.mp3 after 180ms
   - Confetti burst 700ms + clay hop animation
   - TikTok WebView detection + copy link helper
   - Part (B) Follow Sheet after 900ms with 7-day localStorage cooldown,
     swipe-down dismiss, Escape, outside click, and focus return!
   ===================================================================== */
(() => {
  'use strict';

  const FOLLOW_COOLDOWN_KEY = 'aw_follow_sheet_dismissed_at';
  const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function play(name) {
    if (window.AWAudio) window.AWAudio.play(name);
  }

  function toast(msg) {
    if (window.AWToast) window.AWToast(msg);
  }

  function isTikTokBrowser() {
    const ua = navigator.userAgent || '';
    return /BytedanceWebview|musical_ly|TikTok/i.test(ua);
  }

  function canAutoShowFollowSheet() {
    try {
      const raw = localStorage.getItem(FOLLOW_COOLDOWN_KEY);
      if (!raw) return true;
      return Date.now() - Number(raw) > SEVEN_DAYS_MS;
    } catch {
      return true;
    }
  }

  function markFollowSheetDismissed() {
    try {
      localStorage.setItem(FOLLOW_COOLDOWN_KEY, String(Date.now()));
    } catch {}
  }

  function launchConfetti(anchorEl) {
    if (prefersReduced) return;
    const layer = document.createElement('div');
    layer.className = 'confetti-layer';
    document.body.appendChild(layer);

    const rect = anchorEl ? anchorEl.getBoundingClientRect() : { left: window.innerWidth / 2, top: window.innerHeight / 2, width: 0, height: 0 };
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const colors = ['#FF9A3D', '#FFB020', '#4FA3FF', '#A57BF0', '#FF7FB3', '#2CC3EE', '#43CF8C'];

    for (let i = 0; i < 24; i++) {
      const bit = document.createElement('span');
      bit.className = 'confetti-bit';
      bit.style.background = colors[i % colors.length];
      bit.style.left = `${cx}px`;
      bit.style.top = `${cy}px`;
      layer.appendChild(bit);

      const angle = (Math.PI * 2 * i) / 24 + (Math.random() - 0.5) * 0.4;
      const dist = 80 + Math.random() * 140;
      const dx = Math.cos(angle) * dist;
      const dy = Math.sin(angle) * dist - 50;
      const rot = (Math.random() - 0.5) * 540;

      bit.animate(
        [
          { transform: 'translate(0, 0) rotate(0deg) scale(1)', opacity: 1 },
          { transform: `translate(${dx}px, ${dy}px) rotate(${rot}deg) scale(0.85)`, opacity: 0 }
        ],
        { duration: 700, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' }
      );
    }

    setTimeout(() => layer.remove(), 750);
  }

  function initFollowSheet(primaryBtn) {
    const sheet = document.getElementById('follow-sheet');
    const backdrop = document.getElementById('follow-backdrop');
    const closeX = document.getElementById('follow-close-x');
    const dismissBtn = document.getElementById('follow-dismiss-btn');
    const titleEl = document.getElementById('follow-title');
    const tiktokNote = document.getElementById('follow-tiktok-note');
    if (!sheet || !backdrop) return null;

    if (tiktokNote) {
      tiktokNote.hidden = !isTikTokBrowser();
    }

    const open = (customTitle) => {
      if (titleEl && customTitle) titleEl.textContent = customTitle;
      sheet.classList.add('is-open');
      sheet.setAttribute('aria-hidden', 'false');
      backdrop.classList.add('is-open');
      play('open');
      if (dismissBtn) dismissBtn.focus();
    };

    const close = (recordCooldown = true) => {
      if (!sheet.classList.contains('is-open')) return;
      sheet.classList.remove('is-open');
      sheet.setAttribute('aria-hidden', 'true');
      backdrop.classList.remove('is-open');
      play('swipe');
      if (recordCooldown) markFollowSheetDismissed();
      if (primaryBtn) primaryBtn.focus();
    };

    if (closeX) closeX.addEventListener('click', () => close(true));
    if (dismissBtn) dismissBtn.addEventListener('click', () => close(true));
    backdrop.addEventListener('click', () => close(true));

    // Clicking any platform button suppresses auto-popup for 7 days
    sheet.querySelectorAll('.follow-platform-btn').forEach((link) => {
      link.addEventListener('click', () => {
        play('press');
        markFollowSheetDismissed();
      });
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && sheet.classList.contains('is-open')) {
        close(true);
      }
    });

    // Swipe-down dismiss on mobile
    let sy = null;
    sheet.addEventListener('touchstart', (e) => {
      if (e.touches.length === 1) sy = e.touches[0].clientY;
    }, { passive: true });
    sheet.addEventListener('touchend', (e) => {
      if (sy === null) return;
      const dy = (e.changedTouches[0]?.clientY ?? sy) - sy;
      if (dy > 64) close(true);
      sy = null;
    }, { passive: true });

    return { open, close };
  }

  document.addEventListener('DOMContentLoaded', () => {
    const giftBtn = document.getElementById('gift-primary-btn');
    const copyBtn = document.getElementById('gift-copy-btn');
    const modelImg = document.getElementById('gift-cover-model');
    const tiktokBanner = document.getElementById('tiktok-banner');
    const tiktokCopyLink = document.getElementById('tiktok-copy-link');

    if (tiktokBanner && isTikTokBrowser()) {
      tiktokBanner.hidden = false;
    }

    if (tiktokCopyLink) {
      tiktokCopyLink.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(window.location.href);
          play('copy');
          toast('اللينك اتنسخ، افتحه في المتصفح.');
        } catch {
          play('error');
          toast('انسخ اللينك من شريط العنوان فوق.');
        }
      });
    }

    document.querySelectorAll('[data-gallery]').forEach((g) => {
      const track = g.querySelector('.gd-shots');
      const prev = g.querySelector('[data-g-prev]');
      const next = g.querySelector('[data-g-next]');
      const items = Array.from(track.children);
      const step = () => items.length > 1 ? Math.abs(items[1].offsetLeft - items[0].offsetLeft) : track.clientWidth;
      // RTL: scrollLeft goes from 0 (start, right) to a negative value (end, left)
      const sync = () => {
        const max = track.scrollWidth - track.clientWidth;
        const at = Math.abs(track.scrollLeft);
        prev.disabled = at < 4;
        next.disabled = at > max - 4;
        g.classList.toggle('is-static', max < 4);
      };
      const move = (dir) => {
        const n = Math.max(1, Math.floor((track.clientWidth + 12) / step()));
        track.scrollBy({ left: -dir * n * step(), behavior: prefersReduced ? 'auto' : 'smooth' });
        play('swipe');
      };
      prev.addEventListener('click', () => move(-1));
      next.addEventListener('click', () => move(1));
      track.addEventListener('scroll', sync, { passive: true });
      window.addEventListener('resize', sync);
      sync();
    });

    document.querySelectorAll('[data-copy-word]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const label = btn.querySelector('[data-copy-label]');
        try {
          await navigator.clipboard.writeText(btn.dataset.copyWord);
          play('copy');
          if (label) { label.textContent = 'اتنسخت'; setTimeout(() => { label.textContent = 'انسخها'; }, 1800); }
        } catch {
          play('error');
          toast('اكتب الكلمة بإيدك في الشات.');
        }
      });
    });

    const followSheet = initFollowSheet(giftBtn || copyBtn);

    // Download gift button (<a> with download attribute — starts immediately, ZERO blocking!)
    if (giftBtn) {
      giftBtn.addEventListener('click', () => {
        if (window.AWAudio) window.AWAudio.playGiftSequence();
        if (modelImg) {
          modelImg.classList.remove('is-hopping');
          void modelImg.offsetWidth;
          modelImg.classList.add('is-hopping');
        }
        launchConfetti(giftBtn);

        const label = giftBtn.querySelector('.gift-cta-text');
        if (label) label.textContent = 'نزلت، بالهنا!';
        giftBtn.classList.add('is-done');

        // Post-download gentle follow sheet after 900ms (never blocks download!)
        if (followSheet && canAutoShowFollowSheet()) {
          setTimeout(() => followSheet.open('المهارة نزلت!'), 900);
        }
      });
    }

    // Copy prompt button (.txt / .md gifts)
    if (copyBtn) {
      copyBtn.addEventListener('click', async () => {
        const box = document.getElementById('prompt-text-content');
        const text = box ? box.textContent : '';
        try {
          await navigator.clipboard.writeText(text);
          play('copy');
          if (modelImg) {
            modelImg.classList.remove('is-hopping');
            void modelImg.offsetWidth;
            modelImg.classList.add('is-hopping');
          }
          launchConfetti(copyBtn);
          const label = copyBtn.querySelector('.gift-cta-text');
          if (label) label.textContent = 'البرومت اتنسخ!';
          copyBtn.classList.add('is-done');
          toast('البرومت اتنسخ!');
          if (followSheet && canAutoShowFollowSheet()) {
            setTimeout(() => followSheet.open('البرومت اتنسخ!'), 900);
          }
        } catch {
          play('error');
          toast('حدد النص وانسخه يدوي.');
        }
      });
    }
  });
})();
