/* =====================================================================
   Ahmed Waly - AI Gifts Hub | Main Controller
   - Strictly ONE straight elevated slab (center ±12% vh); neighbors 100% tilted
   - True 1:1 Coverflow touch/mouse drag from ANY card (including center!),
     < 8px = click, >= 8px = drag (blocks link click), inertia flick,
     circular wrap when >= 5 cards, 100% opaque depth scrim, starts at newest!
   - Both desktop AND mobile nav track scroll position + active page
   ===================================================================== */
(() => {
  'use strict';

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isTouch = window.matchMedia('(pointer: coarse)').matches;

  const VOL_ICONS = {
    on: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.364 18.364a9 9 0 0 0 0-12.728"/></svg>',
    off: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/></svg>'
  };

  function showToast(msg) {
    const el = document.getElementById('aw-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-visible');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.remove('is-visible'), 2600);
  }
  window.AWToast = showToast;

  function play(name) {
    if (window.AWAudio) window.AWAudio.play(name);
  }

  function initSoundToggle() {
    const btn = document.getElementById('sound-toggle');
    if (!btn || !window.AWAudio) return;
    const render = ({ enabled }) => {
      btn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
      btn.setAttribute('aria-label', enabled ? 'كتم الصوت' : 'تشغيل الصوت');
      const iconBox = btn.querySelector('.sound-icon');
      const label = btn.querySelector('.sound-label');
      if (iconBox) iconBox.innerHTML = enabled ? VOL_ICONS.on : VOL_ICONS.off;
      if (label) label.textContent = enabled ? 'الصوت شغّال' : 'الصوت مقفول';
    };
    render({ enabled: window.AWAudio.isEnabled() });
    window.AWAudio.onChange(render);
    btn.addEventListener('click', () => {
      window.AWAudio.toggle().then((on) => showToast(on ? 'الصوت اشتغل' : 'الصوت اتقفل'));
    });
  }

  function initSoundBindings() {
    document.addEventListener('click', (e) => {
      const target = e.target.closest('[data-sound]');
      if (!target) return;
      const snd = target.getAttribute('data-sound');
      if (snd) play(snd);
    });
  }

  /* -------------------------------------------------------------------
     Shared Scroll Spy (keeps BOTH desktop & mobile nav synchronized!)
     ------------------------------------------------------------------- */
  function initDesktopNav() {
    const nav = document.querySelector('.desktop-nav');
    const indicator = nav ? nav.querySelector('.desktop-nav-indicator') : null;
    const links = nav ? Array.from(nav.querySelectorAll('.desktop-nav-link')) : [];
    if (!nav || !indicator || !links.length) return;

    const moveTo = (el) => {
      if (!el) return;
      const navRect = nav.getBoundingClientRect();
      const elRect = el.getBoundingClientRect();
      indicator.style.width = `${elRect.width}px`;
      indicator.style.transform = `translateX(${elRect.right - navRect.right}px)`;
      indicator.style.backgroundColor = el.dataset.color || '#C2500A';
      indicator.style.boxShadow = `0 3px 0 ${el.dataset.edge || '#8F3905'}`;
    };

    const setActive = (el) => {
      if (!el) return;
      links.forEach((l) => {
        l.classList.toggle('is-active', l === el);
        if (l === el) l.setAttribute('aria-current', 'page');
        else l.removeAttribute('aria-current');
      });
      moveTo(el);
    };

    const initial = links.find((l) => l.classList.contains('is-active')) || links[0];
    requestAnimationFrame(() => moveTo(initial));
    window.addEventListener('resize', () => {
      const cur = links.find((l) => l.classList.contains('is-active')) || links[0];
      moveTo(cur);
    });

    if (document.body.dataset.pageType === 'home') {
      const sectionMap = [
        { id: 'hero', nav: 'home' },
        { id: 'sections', nav: 'sections' },
        { id: 'latest', nav: 'new' }
      ].map((it) => ({ ...it, el: document.getElementById(it.id), link: links.find((l) => l.dataset.nav === it.nav) }))
       .filter((it) => it.el && it.link);

      if (sectionMap.length > 1) {
        let ticking = false;
        window.addEventListener('scroll', () => {
          if (ticking) return;
          ticking = true;
          requestAnimationFrame(() => {
            ticking = false;
            const mid = window.scrollY + window.innerHeight * 0.42;
            let active = sectionMap[0];
            for (const it of sectionMap) {
              if (it.el.offsetTop <= mid) active = it;
            }
            if (!active.link.classList.contains('is-active')) setActive(active.link);
          });
        }, { passive: true });
      }
    }
  }

  function initMobileNav() {
    const bar = document.querySelector('.mobile-nav');
    const indicator = bar ? bar.querySelector('.mobile-nav-indicator') : null;
    const btns = bar ? Array.from(bar.querySelectorAll('.mobile-nav-btn')) : [];
    const sheet = document.getElementById('sections-sheet');
    const backdrop = document.getElementById('sheet-backdrop');
    const closeBtn = document.getElementById('sheet-close');
    if (!bar || !indicator || !btns.length) return;

    let currentIdx = Math.max(0, btns.findIndex((b) => b.classList.contains('is-active')));

    const setSlot = (idx) => {
      if (idx < 0 || idx >= btns.length) return;
      btns.forEach((b, i) => {
        b.classList.toggle('is-active', i === idx);
        if (i === idx) b.setAttribute('aria-current', 'page');
        else b.removeAttribute('aria-current');
      });
      indicator.style.transform = `translateX(${-idx * 100}%)`;
      indicator.style.backgroundColor = btns[idx].dataset.color || '#C2500A';
      indicator.style.boxShadow = `0 3px 0 ${btns[idx].dataset.edge || '#8F3905'}`;
    };

    const openSheet = () => {
      if (!sheet || !backdrop) return;
      sheet.classList.add('is-open');
      sheet.setAttribute('aria-hidden', 'false');
      backdrop.classList.add('is-open');
      document.body.style.overflow = 'hidden';
      play('open');
      if (closeBtn) closeBtn.focus();
    };

    const closeSheet = (silent = false) => {
      if (!sheet || !backdrop) return;
      sheet.classList.remove('is-open');
      sheet.setAttribute('aria-hidden', 'true');
      backdrop.classList.remove('is-open');
      document.body.style.overflow = '';
      setSlot(currentIdx);
      if (!silent) play('swipe');
    };

    btns.forEach((btn, idx) => {
      btn.addEventListener('click', (e) => {
        if (btn.dataset.nav === 'sections') {
          e.preventDefault();
          openSheet();
        } else {
          currentIdx = idx;
          setSlot(idx);
        }
      });
    });

    if (closeBtn) closeBtn.addEventListener('click', () => closeSheet());
    if (backdrop) backdrop.addEventListener('click', () => closeSheet());
    if (sheet) {
      sheet.querySelectorAll('a.sheet-card').forEach((card) => {
        card.addEventListener('click', () => {
          play('select');
          closeSheet(true);
        });
      });
    }
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && sheet && sheet.classList.contains('is-open')) closeSheet();
    });

    // Scroll spy on homepage keeps mobile bottom bar in sync!
    if (document.body.dataset.pageType === 'home') {
      const idxOf = (name) => btns.findIndex((b) => b.dataset.nav === name);
      const sectionMap = [
        { id: 'hero', idx: idxOf('home') },
        { id: 'sections', idx: idxOf('sections') },
        { id: 'latest', idx: idxOf('new') }
      ].map((it) => ({ ...it, el: document.getElementById(it.id) }))
       .filter((it) => it.el && it.idx >= 0);

      if (sectionMap.length > 1) {
        let ticking = false;
        const onScroll = () => {
          if (ticking) return;
          ticking = true;
          requestAnimationFrame(() => {
            ticking = false;
            const mid = window.scrollY + window.innerHeight * 0.42;
            let active = sectionMap[0];
            for (const it of sectionMap) {
              if (it.el.offsetTop <= mid) active = it;
            }
            if (active.idx !== currentIdx) {
              currentIdx = active.idx;
              setSlot(currentIdx);
            }
          });
        };
        window.addEventListener('scroll', onScroll, { passive: true });
      }
    }

    setSlot(currentIdx);
  }

  /* -------------------------------------------------------------------
     Stack Tilt Engine (Strictly ONE straight slab, neighbors 100% tilted!)
     ------------------------------------------------------------------- */
  function initStackTilt() {
    const wraps = Array.from(document.querySelectorAll('.slab-wrap'));
    if (!wraps.length) return;
    if (prefersReduced) {
      wraps.forEach((w) => { w.style.transform = 'none'; w.classList.remove('is-centered'); });
      return;
    }

    const baseZ = wraps.map((w, i) => Number(w.dataset.baseZ) || (wraps.length - i));
    const apply = (w, s) => {
      w.style.transform = `translate3d(${s.off.toFixed(2)}px, 0, 0) rotate(${s.rot.toFixed(2)}deg) scale(${s.scale.toFixed(3)})`;
    };

    const getTargets = () => {
      const isDesk = window.innerWidth >= 1080;
      const vh = window.innerHeight || 844;
      const vMid = vh / 2;
      let bestIdx = -1;
      let bestDist = Infinity;
      wraps.forEach((w, idx) => {
        const r = w.getBoundingClientRect();
        const d = Math.abs(r.top + r.height / 2 - vMid) / vh;
        if (d < bestDist) { bestDist = d; bestIdx = idx; }
      });

      return wraps.map((w, idx) => {
        const restTilt = parseFloat(isDesk ? w.dataset.tiltDesktop : w.dataset.tiltMobile) || 0;
        const restOff = isDesk ? (parseFloat(w.dataset.offsetDesktop) || 0) : 0;
        if (idx === bestIdx && bestDist <= 0.12) {
          w.classList.add('is-centered');
          w.style.zIndex = '20';
          return { rot: 0, off: isDesk ? restOff * 0.2 : 0, scale: 1.03 };
        }
        let sf = 0;
        if (idx === bestIdx && bestDist <= 0.19) {
          const t = (0.19 - bestDist) / 0.07;
          sf = t * t * (3 - 2 * t);
        }
        w.classList.remove('is-centered');
        w.style.zIndex = String(baseZ[idx]);
        return { rot: restTilt * (1 - sf), off: restOff * (1 - sf * 0.8), scale: 0.99 + sf * 0.04 };
      });
    };

    const cur = getTargets();
    wraps.forEach((w, i) => apply(w, cur[i]));

    let rafId = null;
    const step = () => {
      const tg = getTargets();
      let moving = false;
      for (let i = 0; i < wraps.length; i++) {
        cur[i].rot += (tg[i].rot - cur[i].rot) * 0.24;
        cur[i].off += (tg[i].off - cur[i].off) * 0.24;
        cur[i].scale += (tg[i].scale - cur[i].scale) * 0.24;
        if (Math.abs(tg[i].rot - cur[i].rot) > 0.02 || Math.abs(tg[i].scale - cur[i].scale) > 0.002) {
          moving = true;
        } else {
          cur[i] = { ...tg[i] };
        }
        apply(wraps[i], cur[i]);
      }
      rafId = moving ? requestAnimationFrame(step) : null;
    };
    const kick = () => { if (!rafId) rafId = requestAnimationFrame(step); };
    window.addEventListener('scroll', kick, { passive: true });
    window.addEventListener('resize', kick, { passive: true });
  }

  function initParallax() {
    if (prefersReduced) return;
    const layers = Array.from(document.querySelectorAll('.clay-layer, .hero-plant, .clay-sphere'));
    if (layers.length && !isTouch) {
      let tx = 0, ty = 0, cx = 0, cy = 0, raf = null;
      const tick = () => {
        cx += (tx - cx) * 0.14;
        cy += (ty - cy) * 0.14;
        layers.forEach((el) => {
          const d = parseFloat(el.dataset.depth) || 8;
          el.style.transform = `translate3d(${(cx * d).toFixed(2)}px, ${(cy * d * 0.72).toFixed(2)}px, 0)`;
        });
        raf = (Math.abs(tx - cx) > 0.004 || Math.abs(ty - cy) > 0.004) ? requestAnimationFrame(tick) : null;
      };
      window.addEventListener('pointermove', (e) => {
        tx = (e.clientX / window.innerWidth - 0.5) * 2;
        ty = (e.clientY / window.innerHeight - 0.5) * 2;
        if (!raf) raf = requestAnimationFrame(tick);
      }, { passive: true });
    }

    const orbs = [
      { el: document.querySelector('.bg-orb--orange'), y: -90, x: -24 },
      { el: document.querySelector('.bg-orb--blue'), y: 100, x: 32 },
      { el: document.querySelector('.bg-orb--purple'), y: -110, x: -28 },
      { el: document.querySelector('.bg-orb--cyan'), y: 80, x: 36 }
    ].filter((o) => o.el);

    if (orbs.length) {
      let oRaf = null;
      const upd = () => {
        oRaf = null;
        const max = Math.max(1, document.body.scrollHeight - window.innerHeight);
        const p = Math.min(1, Math.max(0, window.scrollY / max));
        for (const o of orbs) o.el.style.transform = `translate3d(${(o.x * p).toFixed(1)}px, ${(o.y * p).toFixed(1)}px, 0)`;
      };
      window.addEventListener('scroll', () => { if (!oRaf) oRaf = requestAnimationFrame(upd); }, { passive: true });
      upd();
    }
  }

  /* -------------------------------------------------------------------
     COVERFLOW (Parts A.2, A.3, A.4)
     - Starts on index 0 (newest #25!)
     - Circular wrap when >= 5 cards (balanced left & right!)
     - 1:1 drag from ANY card (even active center!), < 8px = click, >= 8px = drag
     - Inertia flick skips 2-3 cards + snap.mp3 on each card passing center!
     - 100% opaque cards + soft dark scrim depth + clean text hide on far cards
     ------------------------------------------------------------------- */
  function initCoverflows() {
    document.querySelectorAll('[data-coverflow]').forEach((wrap) => {
      const stage = wrap.querySelector('.coverflow-stage');
      const cards = Array.from(wrap.querySelectorAll('.cf-card'));
      const dots = Array.from(wrap.querySelectorAll('.cf-dot'));
      const prevBtn = wrap.querySelector('[data-cf-prev]');
      const nextBtn = wrap.querySelector('[data-cf-next]');
      if (!stage || !cards.length) return;

      const count = cards.length;
      const isCircular = count >= 5;
      // Start at 0 (newest gift!), or center if fewer than 5 cards (no wrap)
      let pos = isCircular ? 0 : Math.floor((count - 1) / 2);
      let lastSnapped = Math.round(pos);
      let dragActive = false;
      let startX = 0, startY = 0;
      let pointerId = null;
      let isHorizLock = null; // null | true | false
      let didDrag = false;
      let lastMoveX = 0, lastMoveT = 0, velocityPxPerMs = 0;
      let stepBasePos = pos;

      cards.forEach((c) => {
        c.setAttribute('draggable', 'false');
        c.querySelectorAll('img').forEach((im) => im.setAttribute('draggable', 'false'));
      });

      const stepPx = () => (window.innerWidth >= 960 ? 282 : 248) * 0.65;

      const wrapDelta = (raw) => {
        if (!isCircular) return raw;
        let d = ((raw % count) + count) % count;
        if (d > count / 2) d -= count;
        return d;
      };

      const normIdx = (n) => ((n % count) + count) % count;

      const render = (dragging = false) => {
        const sX = stepPx();
        const rounded = Math.round(pos);
        const activeIdx = isCircular ? normIdx(rounded) : Math.max(0, Math.min(count - 1, rounded));

        cards.forEach((card, i) => {
          const d = wrapDelta(i - pos);
          const absD = Math.abs(d);
          card.classList.toggle('is-dragging', dragging);

          if (absD > 2.6) {
            card.style.visibility = 'hidden';
            card.style.pointerEvents = 'none';
            card.style.zIndex = '0';
            card.dataset.dist = 'far';
            return;
          }
          card.style.visibility = 'visible';
          // In RTL, index +1 sits to the LEFT (negative X)
          const tx = -d * sX;
          const ry = Math.max(-28, Math.min(28, d * 28));
          const sc = Math.max(0.72, 1 - absD * 0.14);
          const scrim = absD < 0.2 ? 0 : (absD < 1.3 ? 0.12 : 0.22);

          card.style.setProperty('--cf-scrim', String(scrim));
          card.style.opacity = '1'; // 100% opaque — never transparent!
          card.style.pointerEvents = 'auto';
          card.style.zIndex = String(20 - Math.round(absD * 3));
          card.style.transform = `translate3d(${tx.toFixed(1)}px, ${(absD * 6).toFixed(1)}px, ${(-absD * 60).toFixed(1)}px) rotateY(${ry.toFixed(1)}deg) scale(${sc.toFixed(3)})`;
          card.dataset.dist = absD >= 1.5 ? 'far' : (absD >= 0.45 ? 'side' : 'center');
          card.setAttribute('aria-hidden', i === activeIdx ? 'false' : 'true');
          card.tabIndex = i === activeIdx ? 0 : -1;
        });

        dots.forEach((dot, i) => dot.classList.toggle('is-active', i === activeIdx));
        wrap.dataset.activeVideo = cards[activeIdx].dataset.video || '';
        wrap.dataset.activeIndex = String(activeIdx);
      };

      const checkSnapTick = (newRounded) => {
        if (newRounded !== lastSnapped) {
          lastSnapped = newRounded;
          play('snap');
        }
      };

      const snapTo = (target, withSound = true) => {
        const clamped = isCircular ? target : Math.max(0, Math.min(count - 1, target));
        if (withSound && clamped !== lastSnapped) {
          lastSnapped = clamped;
          play('snap');
        } else {
          lastSnapped = clamped;
        }
        pos = clamped;
        render(false);
      };

      // Pointer drag starting from ANY card (including center active card!)
      stage.addEventListener('pointerdown', (e) => {
        if (e.button !== undefined && e.button !== 0) return;
        dragActive = true;
        didDrag = false;
        isHorizLock = null;
        startX = e.clientX;
        startY = e.clientY;
        lastMoveX = e.clientX;
        lastMoveT = performance.now();
        velocityPxPerMs = 0;
        stepBasePos = pos;
        pointerId = e.pointerId;
      });

      stage.addEventListener('pointermove', (e) => {
        if (!dragActive || e.pointerId !== pointerId) return;
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;

        if (isHorizLock === null && (Math.abs(dx) >= 8 || Math.abs(dy) >= 8)) {
          if (Math.abs(dx) >= Math.abs(dy)) {
            isHorizLock = true;
            didDrag = true;
            try { stage.setPointerCapture(pointerId); } catch {}
          } else {
            // Vertical scroll: let page scroll freely AND suppress accidental click on link!
            isHorizLock = false;
            didDrag = true;
            dragActive = false;
            setTimeout(() => { didDrag = false; }, 160);
            return;
          }
        }

        if (isHorizLock) {
          e.preventDefault();
          const now = performance.now();
          const dt = Math.max(1, now - lastMoveT);
          velocityPxPerMs = (e.clientX - lastMoveX) / dt;
          lastMoveX = e.clientX;
          lastMoveT = now;
          // In RTL, dragging finger RIGHT (+dx) advances forward toward positive index (+d -> negative X)
          const deltaIdx = dx / stepPx();
          let nextPos = stepBasePos + deltaIdx;
          if (!isCircular) nextPos = Math.max(-0.25, Math.min(count - 0.75, nextPos));
          pos = nextPos;
          checkSnapTick(Math.round(pos));
          render(true);
        }
      });

      const endDrag = (e) => {
        if (!dragActive) return;
        dragActive = false;
        if (isHorizLock) {
          // Inertia flick: fast swipe advances 2-3 cards smoothly!
          const flickIdx = Math.round(Math.max(-3, Math.min(3, velocityPxPerMs * 1.9)));
          let target = Math.round(pos) + (Math.abs(flickIdx) >= 1 && Math.abs(pos - stepBasePos) < 1.2 ? flickIdx : 0);
          snapTo(target, true);
          try { stage.releasePointerCapture(pointerId); } catch {}
        }
        pointerId = null;
        isHorizLock = null;
        setTimeout(() => { didDrag = false; }, 120);
      };
      stage.addEventListener('pointerup', endDrag);
      stage.addEventListener('pointercancel', endDrag);

      // Click handling: < 8px opens center card OR brings side card to center; >= 8px drag NEVER opens!
      cards.forEach((card, i) => {
        card.addEventListener('click', (e) => {
          if (didDrag) {
            e.preventDefault();
            e.stopPropagation();
            return;
          }
          const activeIdx = isCircular ? normIdx(Math.round(pos)) : Math.max(0, Math.min(count - 1, Math.round(pos)));
          if (i !== activeIdx) {
            e.preventDefault();
            const d = wrapDelta(i - pos);
            snapTo(Math.round(pos + d), true);
          } else {
            play('press');
          }
        });
      });

      dots.forEach((dot, i) => dot.addEventListener('click', () => {
        const d = wrapDelta(i - pos);
        snapTo(Math.round(pos + d), true);
      }));
      if (prevBtn) prevBtn.addEventListener('click', () => snapTo(Math.round(pos) - 1, true));
      if (nextBtn) nextBtn.addEventListener('click', () => snapTo(Math.round(pos) + 1, true));

      stage.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowLeft') { e.preventDefault(); snapTo(Math.round(pos) + 1, true); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); snapTo(Math.round(pos) - 1, true); }
      });

      window.addEventListener('resize', () => render(false));
      render(false);
    });
  }

  /* Hero screen: auto-playing show of the real video artwork, linked to the section icons above it */
  function initShow() {
    const show = document.querySelector('[data-show]');
    if (!show) return;
    const slides = Array.from(show.querySelectorAll('.show-slide'));
    const ticks = Array.from(show.querySelectorAll('.show-tick'));
    const toggle = show.querySelector('[data-show-toggle]');
    const bubbles = Array.from(document.querySelectorAll('.bubble-item[data-section]'));
    const HOLD = 4600;
    let cur = 0, timer = null, userPaused = prefersReduced, hold = false, visible = true;
    show.style.setProperty('--show-hold', HOLD + 'ms');

    const mark = () => bubbles.forEach((b) => b.classList.toggle('is-live', b.dataset.section === slides[cur].dataset.section));
    const schedule = () => {
      clearTimeout(timer);
      const run = slides.length > 1 && !userPaused && !hold && visible && !document.hidden;
      show.classList.toggle('is-running', run);
      if (run) timer = setTimeout(() => go(cur + 1), HOLD);
    };
    const go = (n) => {
      const next = (n + slides.length) % slides.length;
      slides.forEach((s, i) => {
        s.classList.toggle('was-active', i === cur && i !== next);
        s.classList.toggle('is-active', i === next);
        if (i === next) { s.removeAttribute('aria-hidden'); s.removeAttribute('tabindex'); }
        else { s.setAttribute('aria-hidden', 'true'); s.tabIndex = -1; }
      });
      ticks.forEach((t, i) => {
        t.classList.toggle('is-active', i === next);
        if (i === next) t.setAttribute('aria-current', 'true'); else t.removeAttribute('aria-current');
      });
      cur = next;
      mark();
      schedule();
    };
    const syncToggle = () => {
      if (!toggle) return;
      toggle.classList.toggle('is-paused', userPaused);
      toggle.setAttribute('aria-label', userPaused ? 'شغّل العرض' : 'وقّف العرض');
    };

    ticks.forEach((t, i) => t.addEventListener('click', () => { play('snap'); go(i); }));
    if (toggle) toggle.addEventListener('click', () => { userPaused = !userPaused; hold = false; play('toggle'); syncToggle(); schedule(); });
    show.addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) { hold = true; schedule(); } });
    show.addEventListener('focusout', () => { hold = false; schedule(); });
    document.addEventListener('visibilitychange', schedule);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([en]) => { visible = en.isIntersecting; schedule(); }, { threshold: 0.2 }).observe(show);
    }
    mark(); syncToggle(); schedule();
  }

  document.addEventListener('DOMContentLoaded', () => {
    initSoundToggle();
    initShow();
    initSoundBindings();
    initDesktopNav();
    initMobileNav();
    initStackTilt();
    initParallax();
    initCoverflows();
  });
})();
