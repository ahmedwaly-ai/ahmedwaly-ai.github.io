/* =====================================================================
   Ahmed Waly - AI Gifts Hub | Section (/s/) & Search (/all/) Controller
   - Arabic normalization (أ/إ/آ -> ا, ة -> ه, ى -> ي, ٠-٩ -> 0-9)
   - Multi-token order-independent search + optional "ال" stripping
   - Searches: video #, title, desc, keywords, section name, type, series
   - Ranking: exact video # -> all tokens in title -> rest (user sort inside)
   - Mobile filter bar auto-hides on scroll down (200ms) & returns on 12px up
     or keyboard focus (:focus-within), respects prefers-reduced-motion
   ===================================================================== */
(() => {
  'use strict';

  const PAGE_SIZE = 24;
  const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';

  function normAr(s) {
    return String(s || '')
      .toLowerCase()
      .replace(/[٠-٩]/g, (ch) => String(AR_DIGITS.indexOf(ch)))
      .replace(/[\u064B-\u065F\u0670]/g, '')
      .replace(/[أإآ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/ى/g, 'ي')
      .replace(/#/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function tokenizeQuery(raw) {
    const n = normAr(raw);
    if (!n) return [];
    return n.split(' ').filter(Boolean).map((tok) => {
      const variants = [tok];
      if (tok.startsWith('ال') && tok.length > 2) variants.push(tok.slice(2));
      return { tok, variants };
    });
  }

  function formatCount(n) {
    if (n === 0) return 'ما فيش نتايج';
    if (n === 1) return 'مهارة واحدة';
    if (n === 2) return 'مهارتين';
    if (n >= 3 && n <= 10) return `${n} مهارات`;
    return `${n} مهارة`;
  }

  function play(name) {
    if (window.AWAudio) window.AWAudio.play(name);
  }

  function initFilterBarAutoHide() {
    const bar = document.querySelector('.filter-bar');
    if (!bar) return;

    const mqMobile = window.matchMedia('(max-width: 599px)');
    let lastY = window.scrollY;
    let accumUp = 0;
    let accumDown = 0;
    let ticking = false;

    const show = () => { bar.classList.remove('is-hidden'); };
    const hide = () => {
      if (bar.contains(document.activeElement)) return;
      bar.classList.add('is-hidden');
    };

    bar.addEventListener('focusin', show);

    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        if (!mqMobile.matches) {
          show();
          lastY = window.scrollY;
          return;
        }
        const y = Math.max(0, window.scrollY);
        const dy = y - lastY;
        lastY = y;

        if (y <= 140) {
          accumUp = 0;
          accumDown = 0;
          show();
          return;
        }
        if (dy > 0) {
          accumDown += dy;
          accumUp = 0;
          if (accumDown >= 18) hide();
        } else if (dy < 0) {
          accumUp += -dy;
          accumDown = 0;
          if (accumUp >= 12) show();
        }
      });
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', () => { if (!mqMobile.matches) show(); }, { passive: true });
  }

  document.addEventListener('DOMContentLoaded', () => {
    initFilterBarAutoHide();

    const grid = document.getElementById('browse-grid');
    if (!grid) return;

    const allCards = Array.from(grid.querySelectorAll('.gift-tile'));
    const searchInput = document.getElementById('search-input');
    const clearBtn = document.getElementById('search-clear');
    const sortSel = document.getElementById('sort-select');
    const countEl = document.getElementById('results-count');
    const emptyBox = document.getElementById('empty-results');
    const moreBtn = document.getElementById('load-more-btn');
    const chips = Array.from(document.querySelectorAll('.filter-chip'));

    // Pre-index cards for blazing < 10ms search even on 300+ gifts!
    const items = allCards.map((el) => {
      const titleNorm = normAr(el.dataset.title || '');
      const fullHay = normAr([
        el.dataset.video || '',
        el.dataset.title || '',
        el.dataset.keywords || '',
        el.dataset.desc || '',
        el.dataset.sectionName || '',
        el.dataset.section || '',
        el.dataset.type || '',
        el.dataset.series || ''
      ].join(' '));
      return {
        el,
        video: Number(el.dataset.video) || 0,
        videoStr: String(Number(el.dataset.video) || ''),
        type: el.dataset.type || '',
        section: el.dataset.section || '',
        titleNorm,
        hay: fullHay
      };
    });

    // Hide empty filter chips automatically
    const typeCounts = {};
    for (const it of items) typeCounts[it.type] = (typeCounts[it.type] || 0) + 1;
    chips.forEach((chip) => {
      const t = chip.dataset.filterType;
      if (t !== 'all' && !typeCounts[t]) chip.hidden = true;
    });

    const params = new URLSearchParams(window.location.search);
    let activeType = params.get('type') || 'all';
    let activeSort = params.get('sort') || 'newest';
    let activeQuery = params.get('q') || '';
    let visibleLimit = PAGE_SIZE;

    if (searchInput) {
      searchInput.value = activeQuery;
      if (document.body.dataset.pageType === 'all' && !activeQuery) {
        setTimeout(() => searchInput.focus(), 80);
      }
    }
    if (clearBtn) clearBtn.hidden = !activeQuery;
    if (sortSel) sortSel.value = activeSort;
    chips.forEach((c) => c.classList.toggle('is-active', c.dataset.filterType === activeType));

    const saveUrl = () => {
      const np = new URLSearchParams();
      if (activeQuery) np.set('q', activeQuery);
      if (activeType !== 'all') np.set('type', activeType);
      if (activeSort !== 'newest') np.set('sort', activeSort);
      const qs = np.toString();
      const next = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
      try { history.replaceState(null, '', next); } catch {}
    };

    const cmpUserSort = (a, b) => {
      if (activeSort === 'oldest' || activeSort === 'num') return a.video - b.video;
      return b.video - a.video;
    };

    const applyFilter = ({ animate = false } = {}) => {
      const t0 = performance.now();
      const nq = normAr(activeQuery);
      const tokens = tokenizeQuery(activeQuery);
      const exactNumMatch = /^\d+$/.test(nq) ? Number(nq) : null;

      // Record FIRST positions for FLIP animation
      const firstRects = new Map();
      if (animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        for (const it of items) {
          if (!it.el.hidden) firstRects.set(it.el, it.el.getBoundingClientRect());
        }
      }

      const matchedWithTier = [];
      for (const it of items) {
        if (activeType !== 'all' && it.type !== activeType) continue;
        if (!tokens.length) {
          matchedWithTier.push({ it, tier: 2 });
          continue;
        }
        // Every token must match somewhere in item haystack (any order!)
        let allMatch = true;
        let allInTitle = true;
        let hasExactVideoToken = false;
        for (const tk of tokens) {
          const hitHay = tk.variants.some((v) => it.hay.includes(v));
          if (!hitHay) { allMatch = false; break; }
          if (!tk.variants.some((v) => it.titleNorm.includes(v))) allInTitle = false;
          if (/^\d+$/.test(tk.tok) && Number(tk.tok) === it.video) hasExactVideoToken = true;
        }
        if (!allMatch) continue;
        const tier = (exactNumMatch !== null && it.video === exactNumMatch) || hasExactVideoToken
          ? 0
          : (allInTitle ? 1 : 2);
        matchedWithTier.push({ it, tier });
      }

      matchedWithTier.sort((a, b) => {
        if (a.tier !== b.tier) return a.tier - b.tier;
        return cmpUserSort(a.it, b.it);
      });

      const matched = matchedWithTier.map((x) => x.it);
      const shown = new Set(matched.slice(0, visibleLimit));
      const frag = document.createDocumentFragment();

      for (const m of matched.slice(0, visibleLimit)) {
        m.el.hidden = false;
        frag.appendChild(m.el);
      }
      for (const it of items) {
        if (!shown.has(it)) {
          it.el.hidden = true;
          frag.appendChild(it.el);
        }
      }
      grid.appendChild(frag);

      // FLIP 320ms smooth glide
      if (firstRects.size) {
        for (const m of matched.slice(0, visibleLimit)) {
          const f = firstRects.get(m.el);
          if (!f) continue;
          const l = m.el.getBoundingClientRect();
          const dx = f.left - l.left;
          const dy = f.top - l.top;
          if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
            m.el.animate(
              [
                { transform: `translate(${dx}px, ${dy}px)` },
                { transform: 'translate(0, 0)' }
              ],
              { duration: 320, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
            );
          }
        }
      }

      if (countEl) countEl.textContent = formatCount(matched.length);
      if (emptyBox) emptyBox.hidden = matched.length > 0;
      if (moreBtn) moreBtn.hidden = matched.length <= visibleLimit;
      if (clearBtn) clearBtn.hidden = !activeQuery;

      window.__lastSearchMs = Math.round((performance.now() - t0) * 100) / 100;
    };

    let debounceTimer = null;
    if (searchInput) {
      searchInput.addEventListener('input', () => {
        activeQuery = searchInput.value;
        visibleLimit = PAGE_SIZE;
        if (clearBtn) clearBtn.hidden = !activeQuery;
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
          saveUrl();
          applyFilter({ animate: true });
        }, 120);
      });
    }

    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        activeQuery = '';
        if (searchInput) { searchInput.value = ''; searchInput.focus(); }
        visibleLimit = PAGE_SIZE;
        play('select');
        saveUrl();
        applyFilter({ animate: true });
      });
    }

    chips.forEach((chip) => {
      chip.addEventListener('click', () => {
        activeType = chip.dataset.filterType;
        visibleLimit = PAGE_SIZE;
        chips.forEach((c) => c.classList.toggle('is-active', c === chip));
        play('select');
        saveUrl();
        applyFilter({ animate: true });
      });
    });

    if (sortSel) {
      sortSel.addEventListener('change', () => {
        activeSort = sortSel.value;
        visibleLimit = PAGE_SIZE;
        play('select');
        saveUrl();
        applyFilter({ animate: true });
      });
    }

    if (moreBtn) {
      moreBtn.addEventListener('click', () => {
        visibleLimit += PAGE_SIZE;
        play('press');
        applyFilter({ animate: false });
      });
    }

    applyFilter({ animate: false });
  });
})();
