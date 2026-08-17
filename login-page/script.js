/* ============================================================================
   AURELIA — Premium animated login page
   ----------------------------------------------------------------------------
   01. Setup & helpers
   02. Text splitting (character / word reveal)
   03. Background particles
   04. Card settle (release the entrance animation)
   05. Pointer parallax + 3D card tilt
   06. Password visibility + Caps Lock hint
   07. Validation
   08. Button ripple
   09. Submit flow (loading → done → success)
   10. Confetti
   11. Remember me + forgot password
   ========================================================================== */

(() => {
  'use strict';

  /* ==========================================================================
     01. SETUP & HELPERS
     ========================================================================== */
  const $  = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

  const root         = document.documentElement;
  const card         = $('#card');
  const cardSurface  = $('#cardSurface');
  const form         = $('#loginForm');
  const emailInput   = $('#email');
  const passInput    = $('#password');
  const toggleBtn    = $('#togglePassword');
  const capsHint     = $('#caps-hint');
  const rememberBox  = $('#remember');
  const forgotLink   = $('#forgot');
  const submitBtn    = $('#submitBtn');
  const statusLine   = $('#formStatus');
  const successPanel = $('#success');
  const resetBtn     = $('#resetDemo');
  const particlesBox = $('#particles');
  const confettiBox  = $('#confetti');

  const motionQuery  = window.matchMedia('(prefers-reduced-motion: reduce)');
  const hoverQuery   = window.matchMedia('(hover: hover) and (pointer: fine)');

  const calm      = () => motionQuery.matches;
  const canHover  = () => hoverQuery.matches;
  const clamp     = (v, min, max) => Math.min(max, Math.max(min, v));
  const rand      = (min, max) => min + Math.random() * (max - min);
  const STORE_KEY = 'aurelia.login.email';

  /** localStorage can throw (private mode, file:// in some browsers). */
  const store = {
    get(k)      { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v)   { try { localStorage.setItem(k, v); }    catch { /* ignore */ } },
    remove(k)   { try { localStorage.removeItem(k); }    catch { /* ignore */ } }
  };

  /** Add a class and strip it once its animation finishes (with a safety net). */
  function playOnce(el, className, fallbackMs = 900) {
    el.classList.remove(className);
    void el.offsetWidth;                       // force reflow so it can replay
    el.classList.add(className);
    const done = () => {
      el.classList.remove(className);
      el.removeEventListener('animationend', done);
    };
    el.addEventListener('animationend', done);
    setTimeout(done, fallbackMs);
  }

  let state = 'idle';                          // idle | loading | success


  /* ==========================================================================
     02. TEXT SPLITTING
     The heading is split per character and the subtitle per word; each unit
     gets an --i index that CSS turns into a staggered rise-out-of-blur.
     ========================================================================== */
  function splitText(el) {
    const mode = el.dataset.split;
    const text = el.textContent.trim();
    if (!text) return;

    // Preserve the readable string for assistive tech before shredding it.
    el.setAttribute('aria-label', text);

    const units = mode === 'words' ? text.split(/(\s+)/) : Array.from(text);
    const frag  = document.createDocumentFragment();
    let index   = 0;

    units.forEach((unit) => {
      const span = document.createElement('span');
      span.className = 'split';
      if (/^\s+$/.test(unit)) {
        span.classList.add('split--space');
        span.setAttribute('aria-hidden', 'true');
      } else {
        span.textContent = unit;
      }
      span.style.setProperty('--i', index++);
      frag.appendChild(span);
    });

    el.textContent = '';
    el.appendChild(frag);
  }

  $$('[data-split]').forEach(splitText);


  /* ==========================================================================
     03. BACKGROUND PARTICLES
     Tiny dots that drift upward forever, each with its own size, tint, speed,
     sway and negative delay so the field looks already in motion on load.
     ========================================================================== */
  const PARTICLE_TINTS = [
    'rgba(158,138,242,.60)',
    'rgba(126,176,255,.58)',
    'rgba(249,168,212,.52)',
    'rgba(134,223,242,.58)',
    'rgba(255,255,255,.85)'
  ];

  function buildParticles() {
    if (!particlesBox || calm()) return;
    particlesBox.textContent = '';

    const wide  = window.innerWidth > 720;
    const count = wide ? 38 : 18;
    const frag  = document.createDocumentFragment();

    for (let i = 0; i < count; i++) {
      const dot  = document.createElement('span');
      const size = rand(2, 6.5);
      const dur  = rand(15, 32);

      dot.className = 'particle';
      dot.style.width  = `${size.toFixed(1)}px`;
      dot.style.height = `${size.toFixed(1)}px`;
      dot.style.left   = `${rand(-2, 102).toFixed(2)}%`;
      dot.style.setProperty('--p-color', PARTICLE_TINTS[(Math.random() * PARTICLE_TINTS.length) | 0]);
      dot.style.setProperty('--p-dur', `${dur.toFixed(1)}s`);
      dot.style.setProperty('--p-delay', `${(-Math.random() * dur).toFixed(1)}s`);
      dot.style.setProperty('--p-sway', `${rand(-70, 70).toFixed(0)}px`);
      dot.style.setProperty('--p-opacity', rand(0.32, 0.85).toFixed(2));
      if (size > 4.6) dot.style.filter = 'blur(1px)';

      frag.appendChild(dot);
    }
    particlesBox.appendChild(frag);
  }

  buildParticles();

  // Rebuild on significant resize so density stays right after a rotation.
  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(buildParticles, 400);
  });


  /* ==========================================================================
     04. CARD SETTLE
     Once the entrance finishes, drop the animation + residual blur filter so
     text renders crisply and the tilt transform is unobstructed.
     ========================================================================== */
  cardSurface.addEventListener('animationend', (e) => {
    if (e.animationName === 'card-in') cardSurface.classList.add('is-settled');
  });
  // Safety net in case the animation never fires (tab backgrounded, etc.).
  setTimeout(() => cardSurface.classList.add('is-settled'), 2200);


  /* ==========================================================================
     05. POINTER PARALLAX + 3D CARD TILT
     One rAF loop drives: background orbs/particles (via --mx/--my on :root)
     and the card's rotateX/rotateY plus its shadow offset.
     ========================================================================== */
  const MAX_TILT = 4;              // degrees, per the ±4deg brief
  let pointer = { x: 0, y: 0, active: false };
  let frame   = null;

  function applyPointer() {
    frame = null;

    // --- Background parallax: normalised viewport position, -1 → 1 ---
    const nx = clamp((pointer.x / window.innerWidth  - 0.5) * 2, -1, 1);
    const ny = clamp((pointer.y / window.innerHeight - 0.5) * 2, -1, 1);
    root.style.setProperty('--mx', nx.toFixed(3));
    root.style.setProperty('--my', ny.toFixed(3));

    // --- Card tilt: normalised against a region wider than the card, so the
    //     effect eases off naturally as the pointer moves away. ---
    const r  = card.getBoundingClientRect();
    const cx = clamp((pointer.x - (r.left + r.width  / 2)) / (r.width  * 0.85), -1, 1);
    const cy = clamp((pointer.y - (r.top  + r.height / 2)) / (r.height * 0.85), -1, 1);

    const ry =  cx * MAX_TILT;     // horizontal pointer → rotate on Y
    const rx = -cy * MAX_TILT;     // vertical pointer   → rotate on X

    card.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
    card.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
    card.style.setProperty('--sx', `${(-cx * 16).toFixed(1)}px`);
    card.style.setProperty('--sy', `${(-cy * 12).toFixed(1)}px`);
  }

  function resetPointer() {
    pointer.active = false;
    root.style.setProperty('--mx', '0');
    root.style.setProperty('--my', '0');
    card.style.setProperty('--rx', '0deg');
    card.style.setProperty('--ry', '0deg');
    card.style.setProperty('--sx', '0px');
    card.style.setProperty('--sy', '0px');
  }

  function onPointerMove(e) {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.active = true;
    if (frame === null) frame = requestAnimationFrame(applyPointer);
  }

  function enablePointerFx() {
    if (calm() || !canHover()) return;
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerleave', resetPointer);
    window.addEventListener('blur', resetPointer);
  }

  function disablePointerFx() {
    window.removeEventListener('pointermove', onPointerMove);
    document.removeEventListener('pointerleave', resetPointer);
    window.removeEventListener('blur', resetPointer);
    resetPointer();
  }

  enablePointerFx();

  // Respect a live change of the OS motion / pointer settings.
  const onEnvChange = () => { disablePointerFx(); enablePointerFx(); buildParticles(); };
  motionQuery.addEventListener?.('change', onEnvChange);
  hoverQuery.addEventListener?.('change', onEnvChange);


  /* ==========================================================================
     06. PASSWORD VISIBILITY + CAPS LOCK
     ========================================================================== */
  toggleBtn.addEventListener('click', () => {
    const showing = passInput.type === 'text';
    const start   = passInput.selectionStart;
    const end     = passInput.selectionEnd;

    passInput.type = showing ? 'password' : 'text';
    toggleBtn.setAttribute('aria-pressed', String(!showing));
    toggleBtn.setAttribute('aria-label', showing ? 'Show password' : 'Hide password');

    // Keep the caret where the user left it after the type swap.
    passInput.focus({ preventScroll: true });
    try { passInput.setSelectionRange(start, end); } catch { /* type change quirk */ }
  });

  function updateCaps(e) {
    const on = typeof e.getModifierState === 'function' && e.getModifierState('CapsLock');
    capsHint.classList.toggle('is-on', Boolean(on));
  }
  passInput.addEventListener('keydown', updateCaps);
  passInput.addEventListener('keyup', updateCaps);
  passInput.addEventListener('blur', () => capsHint.classList.remove('is-on'));


  /* ==========================================================================
     07. VALIDATION
     ========================================================================== */
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/;

  const RULES = {
    email: (value) => {
      const v = value.trim();
      if (!v) return 'Email address is required';
      if (!EMAIL_RE.test(v)) return 'Please enter a valid email address';
      return '';
    },
    password: (value) => {
      if (!value) return 'Password is required';
      if (value.length < 6) return 'Password must be at least 6 characters';
      return '';
    }
  };

  const fieldOf = (input) => input.closest('.field');

  function showError(input, message) {
    const field = fieldOf(input);
    field.classList.add('has-error');
    field.querySelector('[data-msg]').textContent = message;
    input.setAttribute('aria-invalid', 'true');
  }

  function clearError(input) {
    const field = fieldOf(input);
    if (!field.classList.contains('has-error')) return;
    field.classList.remove('has-error');
    input.removeAttribute('aria-invalid');
    // Leave the text in place until the collapse finishes, then blank it.
    setTimeout(() => {
      if (!field.classList.contains('has-error')) {
        field.querySelector('[data-msg]').textContent = '';
      }
    }, 450);
  }

  function validate(input, { shake = false } = {}) {
    const message = RULES[input.name](input.value);
    if (message) {
      showError(input, message);
      if (shake) playOnce(fieldOf(input), 'is-shaking', 600);
      return false;
    }
    clearError(input);
    return true;
  }

  [emailInput, passInput].forEach((input) => {
    input.addEventListener('input', () => {
      clearError(input);
      setStatus('');
    });
    // Only nag on blur if something was actually typed.
    input.addEventListener('blur', () => {
      if (input.value.trim()) validate(input);
    });
  });

  /** tone: '' | 'error' | 'success' — colour comes from CSS, not inline styles. */
  function setStatus(text, tone = '') {
    statusLine.textContent = text;
    statusLine.classList.toggle('is-visible', Boolean(text));
    if (tone) statusLine.setAttribute('data-tone', tone);
    else statusLine.removeAttribute('data-tone');
  }


  /* ==========================================================================
     08. BUTTON RIPPLE
     ========================================================================== */
  function spawnRipple(x, y) {
    if (calm()) return;
    const r    = submitBtn.getBoundingClientRect();
    const size = Math.max(r.width, r.height) * 2.2;
    const ink  = document.createElement('span');

    ink.className = 'ripple';
    ink.style.width  = `${size}px`;
    ink.style.height = `${size}px`;
    ink.style.left   = `${x - r.left}px`;
    ink.style.top    = `${y - r.top}px`;

    submitBtn.appendChild(ink);
    ink.addEventListener('animationend', () => ink.remove());
    setTimeout(() => ink.remove(), 900);
  }

  submitBtn.addEventListener('pointerdown', (e) => {
    if (state !== 'idle') return;
    spawnRipple(e.clientX, e.clientY);
  });

  // Keyboard activation (Enter/Space) reports detail 0 — ripple from the centre.
  submitBtn.addEventListener('click', (e) => {
    if (e.detail !== 0 || state !== 'idle') return;
    const r = submitBtn.getBoundingClientRect();
    spawnRipple(r.left + r.width / 2, r.top + r.height / 2);
  });


  /* ==========================================================================
     09. SUBMIT FLOW
     invalid → shake  |  valid → loading (1.5s) → done tick → success panel
     ========================================================================== */
  function lockForm(locked) {
    submitBtn.disabled = locked;
    toggleBtn.disabled = locked;
    rememberBox.disabled = locked;
    [emailInput, passInput].forEach((i) => { i.readOnly = locked; });
    form.setAttribute('aria-busy', String(locked));
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (state !== 'idle') return;

    const emailOk = validate(emailInput, { shake: true });
    const passOk  = validate(passInput,  { shake: true });

    if (!emailOk || !passOk) {
      setStatus('Please fix the highlighted fields.', 'error');
      (emailOk ? passInput : emailInput).focus({ preventScroll: true });
      return;
    }

    state = 'loading';
    lockForm(true);
    submitBtn.classList.add('is-loading');
    setStatus('Verifying your credentials…');

    // Remember-me persistence (demo: email only, never the password).
    if (rememberBox.checked) store.set(STORE_KEY, emailInput.value.trim());
    else store.remove(STORE_KEY);

    const holdMs = calm() ? 400 : 1500;

    setTimeout(() => {
      submitBtn.classList.remove('is-loading');
      submitBtn.classList.add('is-done');
      setStatus('Signed in successfully', 'success');

      setTimeout(() => {
        state = 'success';
        card.classList.add('is-success');
        successPanel.setAttribute('aria-hidden', 'false');
        fireConfetti();
        setTimeout(() => resetBtn.focus({ preventScroll: true }), calm() ? 60 : 1600);
      }, calm() ? 200 : 620);
    }, holdMs);
  });

  /* --- Return the demo to its initial state -------------------------------- */
  resetBtn.addEventListener('click', () => {
    card.classList.remove('is-success');
    successPanel.setAttribute('aria-hidden', 'true');
    submitBtn.classList.remove('is-done', 'is-loading');
    lockForm(false);
    setStatus('');
    passInput.value = '';
    passInput.type = 'password';
    toggleBtn.setAttribute('aria-pressed', 'false');
    toggleBtn.setAttribute('aria-label', 'Show password');
    confettiBox.textContent = '';
    state = 'idle';
    setTimeout(() => passInput.focus({ preventScroll: true }), 260);
  });


  /* ==========================================================================
     10. CONFETTI
     Each piece is three nested elements: X drift (linear), Y arc (up then
     down, two easings) and spin — so no two transforms ever collide.
     ========================================================================== */
  const CONFETTI_COLORS = ['#c9b8ff', '#a5cdff', '#ffc9e6', '#96e2f4', '#ffe6a7', '#8fe3c4', '#ffffff'];

  function burst(count, spread, originY) {
    const r    = card.getBoundingClientRect();
    const ox   = r.left + r.width / 2;
    const oy   = r.top + r.height * originY;
    const frag = document.createDocumentFragment();

    for (let i = 0; i < count; i++) {
      const piece = document.createElement('span');
      const arc   = document.createElement('i');
      const chip  = document.createElement('b');
      const round = Math.random() < 0.35;

      piece.className = 'conf';
      piece.style.setProperty('--ox', `${ox}px`);
      piece.style.setProperty('--oy', `${oy}px`);
      piece.style.setProperty('--tx', `${rand(-spread, spread).toFixed(0)}px`);
      piece.style.setProperty('--dur', `${rand(1.5, 2.6).toFixed(2)}s`);
      piece.style.setProperty('--delay', `${rand(0, 0.28).toFixed(2)}s`);

      arc.style.setProperty('--ty', `${rand(-330, -140).toFixed(0)}px`);

      const w = rand(6, 11);
      chip.style.setProperty('--w', `${w.toFixed(1)}px`);
      chip.style.setProperty('--h', `${(round ? w : w * rand(1.1, 1.9)).toFixed(1)}px`);
      chip.style.setProperty('--br', round ? '50%' : '2px');
      chip.style.setProperty('--col', CONFETTI_COLORS[(Math.random() * CONFETTI_COLORS.length) | 0]);
      chip.style.setProperty('--rot', `${rand(-900, 900).toFixed(0)}deg`);
      chip.style.setProperty('--rotx', `${rand(-720, 720).toFixed(0)}deg`);

      arc.appendChild(chip);
      piece.appendChild(arc);
      frag.appendChild(piece);
    }

    confettiBox.appendChild(frag);
  }

  function fireConfetti() {
    if (calm()) return;
    confettiBox.textContent = '';
    burst(70, 260, 0.42);
    setTimeout(() => burst(38, 380, 0.34), 260);
    setTimeout(() => { if (state === 'success') confettiBox.textContent = ''; }, 3400);
  }


  /* ==========================================================================
     11. REMEMBER ME + FORGOT PASSWORD
     ========================================================================== */
  const savedEmail = store.get(STORE_KEY);
  if (savedEmail) {
    emailInput.value = savedEmail;
    rememberBox.checked = true;
  }

  rememberBox.addEventListener('change', () => {
    if (!rememberBox.checked) store.remove(STORE_KEY);
  });

  forgotLink.addEventListener('click', (e) => {
    e.preventDefault();
    if (state !== 'idle') return;
    playOnce(forgotLink, 'is-pinged', 700);
    setStatus('Password reset is not available in this demo.');
    setTimeout(() => {
      if (state === 'idle' && statusLine.textContent.startsWith('Password reset')) setStatus('');
    }, 3200);
  });
})();
