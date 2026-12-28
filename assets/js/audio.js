/* =====================================================================
   Ahmed Waly - AI Gifts Hub | Official Audio Engine (10 local MP3s)
   Zero old packs, zero pack switching, loads strictly AFTER first touch.
   Events: press, select, snap, swipe, open, gift, success, copy, toggle, error
   ===================================================================== */
(() => {
  'use strict';

  const STORAGE_ENABLED_KEY = 'aw_sound_enabled';

  const VOLUMES = {
    press: 0.35,
    select: 0.30,
    snap: 0.20,
    swipe: 0.25,
    open: 0.30,
    gift: 0.35,
    success: 0.35,
    copy: 0.30,
    toggle: 0.35,
    error: 0.22
  };

  const SOUND_NAMES = Object.keys(VOLUMES);
  const MIN_GAP_MS = 45;
  const MAX_CONCURRENT = 4;

  const scriptEl = document.currentScript;
  const basePath = scriptEl && scriptEl.dataset && scriptEl.dataset.audioBase
    ? scriptEl.dataset.audioBase
    : './assets/audio';

  class AWAudioEngine {
    constructor() {
      this.ctx = null;
      this.enabled = this._readEnabled();
      this.buffers = new Map();
      this.loading = null;
      this.unlocked = false;
      this.lastPlayTime = 0;
      this.activeVoices = 0;
      this.listeners = new Set();
      this.eventLog = []; // Real runtime trace for verification
    }

    _readEnabled() {
      try {
        const raw = localStorage.getItem(STORAGE_ENABLED_KEY);
        if (raw === '0' || raw === 'false') return false;
        return true;
      } catch {
        return true;
      }
    }

    isEnabled() {
      return this.enabled;
    }

    onChange(cb) {
      this.listeners.add(cb);
      return () => this.listeners.delete(cb);
    }

    _emit() {
      for (const cb of this.listeners) {
        try { cb({ enabled: this.enabled }); } catch {}
      }
    }

    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    async unlock() {
      if (this.unlocked) return;
      const ctx = this.ensureContext();
      if (!ctx) return;
      this.unlocked = true;
      await this.preloadAll();
    }

    async preloadAll() {
      if (this.loading) return this.loading;
      const ctx = this.ensureContext();
      if (!ctx) return;

      this.loading = Promise.all(
        SOUND_NAMES.map(async (name) => {
          if (this.buffers.has(name)) return;
          try {
            const url = `${basePath}/${name}.mp3`;
            const res = await fetch(url, { cache: 'force-cache' });
            if (!res.ok) return;
            const arr = await res.arrayBuffer();
            const buf = await ctx.decodeAudioData(arr);
            this.buffers.set(name, buf);
          } catch {
            // Site works cleanly without audio
          }
        })
      );
      return this.loading;
    }

    async toggle() {
      const next = !this.enabled;
      this.enabled = next;
      try {
        localStorage.setItem(STORAGE_ENABLED_KEY, next ? '1' : '0');
      } catch {}
      await this.unlock();
      // Play single official toggle.mp3 on both ON and OFF
      this._playInternal('toggle', true);
      this._emit();
      return next;
    }

    async play(name) {
      if (!this.enabled) return false;
      if (!SOUND_NAMES.includes(name)) return false;
      if (!this.unlocked) {
        await this.unlock();
      }
      return this._playInternal(name, false);
    }

    // Special sequence for "خد الهدية": gift.mp3 then success.mp3 after 180ms
    async playGiftSequence() {
      if (!this.enabled) return false;
      if (!this.unlocked) {
        await this.unlock();
      }
      this._playInternal('gift', false);
      setTimeout(() => {
        if (this.enabled) {
          this._playInternal('success', false, true);
        }
      }, 180);
      return true;
    }

    _playInternal(name, force = false, bypassGap = false) {
      if (!force && !this.enabled) return false;
      const now = performance.now();
      if (!bypassGap && now - this.lastPlayTime < MIN_GAP_MS) return false;
      if (this.activeVoices >= MAX_CONCURRENT) return false;

      const ctx = this.ensureContext();
      if (!ctx) return false;

      const file = `${name}.mp3`;
      const buffer = this.buffers.get(name);
      this.eventLog.push({ event: name, file, vol: VOLUMES[name], t: Math.round(now) });
      if (this.eventLog.length > 60) this.eventLog.shift();

      if (!buffer) {
        this.preloadAll().then(() => {
          const loaded = this.buffers.get(name);
          if (loaded && (force || this.enabled) && this.activeVoices < MAX_CONCURRENT) {
            this._triggerBuffer(ctx, loaded, VOLUMES[name] ?? 0.30);
          }
        });
        return false;
      }

      this.lastPlayTime = now;
      this._triggerBuffer(ctx, buffer, VOLUMES[name] ?? 0.30);
      return true;
    }

    _triggerBuffer(ctx, buffer, volume) {
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      source.buffer = buffer;

      // Random pitch variation ±4%
      source.playbackRate.value = 0.96 + Math.random() * 0.08;
      gain.gain.value = volume;

      source.connect(gain);
      gain.connect(ctx.destination);

      this.activeVoices += 1;
      source.onended = () => {
        this.activeVoices = Math.max(0, this.activeVoices - 1);
        source.disconnect();
        gain.disconnect();
      };

      try {
        source.start(0);
      } catch {
        this.activeVoices = Math.max(0, this.activeVoices - 1);
      }
    }
  }

  const engine = new AWAudioEngine();
  window.AWAudio = engine;

  const firstGestureUnlock = () => {
    engine.unlock();
    window.removeEventListener('pointerdown', firstGestureUnlock, true);
    window.removeEventListener('keydown', firstGestureUnlock, true);
  };
  window.addEventListener('pointerdown', firstGestureUnlock, { capture: true, passive: true });
  window.addEventListener('keydown', firstGestureUnlock, { capture: true, passive: true });
})();
