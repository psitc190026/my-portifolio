// ============================================
//  Theme toggle (dark default, remembers choice)
// ============================================
const themeToggle = document.querySelector('.theme-toggle');
const root = document.documentElement;

function getTheme() {
  const attr = root.getAttribute('data-theme');
  if (attr === 'light' || attr === 'dark') return attr;
  try {
    const stored = localStorage.getItem('theme');
    if (stored === 'light' || stored === 'dark') return stored;
  } catch (e) {}
  return 'dark';
}

function applyThemeIcon(theme) {
  if (!themeToggle) return;
  // show the icon of the mode you'll switch TO
  themeToggle.textContent = theme === 'dark' ? '☀️' : '🌙';
  themeToggle.setAttribute('aria-label',
    theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
  themeToggle.setAttribute('aria-pressed', theme === 'light' ? 'true' : 'false');
}

function setTheme(theme) {
  const next = theme === 'light' ? 'light' : 'dark';
  root.setAttribute('data-theme', next);
  root.style.colorScheme = next;
  try { localStorage.setItem('theme', next); } catch (e) {}
  applyThemeIcon(next);
}

// Apply immediately (head script may have set light already)
setTheme(getTheme());

if (themeToggle) {
  themeToggle.addEventListener('click', (e) => {
    e.preventDefault();
    setTheme(getTheme() === 'light' ? 'dark' : 'light');
  });
}

// ============================================
//  Mobile nav toggle
// ============================================
const toggle = document.querySelector('.menu-toggle');
const navLinks = document.querySelector('.nav-links');

if (toggle && navLinks) {
  const setMenu = (open) => {
    toggle.classList.toggle('open', open);
    navLinks.classList.toggle('open', open);
    document.body.classList.toggle('menu-open', open);
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  };

  toggle.addEventListener('click', () => {
    setMenu(!navLinks.classList.contains('open'));
  });

  // close menu when a link is clicked
  navLinks.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', () => setMenu(false));
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') setMenu(false);
  });

  window.addEventListener('resize', () => {
    if (window.innerWidth > 720) setMenu(false);
  });
}

// ============================================
//  Scroll reveal (IntersectionObserver)
// ============================================
const revealEls = document.querySelectorAll('.reveal');
const showAll = () => revealEls.forEach(el => el.classList.add('visible'));

if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.01, rootMargin: '0px 0px 80px 0px' });

  revealEls.forEach(el => observer.observe(el));
} else {
  showAll();
}

// ============================================
//  Animated stat counters
// ============================================
const counters = document.querySelectorAll('.num[data-count]');

const runCounter = (el) => {
  const target = parseInt(el.dataset.count, 10);
  const suffix = el.dataset.suffix || '';
  let current = 0;
  const step = Math.max(1, Math.ceil(target / 60));

  const tick = () => {
    current += step;
    if (current >= target) {
      el.textContent = target + suffix;
    } else {
      el.textContent = current + suffix;
      requestAnimationFrame(tick);
    }
  };
  tick();
};

if ('IntersectionObserver' in window) {
  const counterObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        runCounter(entry.target);
        counterObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.5 });

  counters.forEach(c => counterObserver.observe(c));
} else {
  counters.forEach(c => { c.textContent = c.dataset.count + (c.dataset.suffix || ''); });
}

// ============================================
//  Playground filter tabs
// ============================================
const pgFilters = document.querySelectorAll('.pg-filter');

if (pgFilters.length) {
  const panels = document.querySelectorAll('.pg-panel');
  pgFilters.forEach(filter => {
    filter.addEventListener('click', () => {
      const target = filter.dataset.target;
      pgFilters.forEach(f => f.classList.remove('active'));
      filter.classList.add('active');
      panels.forEach(p => {
        p.classList.toggle('active', p.dataset.panel === target);
      });
      // let the canvas re-measure if we just revealed it
      window.dispatchEvent(new Event('resize'));
    });
  });
}

// ============================================
//  Work page category filters
//  "All work" keeps the normal layout; other filters
//  narrow both sections and hide any that end up empty.
//  The choice is kept in the URL (e.g. work.html#mobile).
// ============================================
const workFilters = document.querySelectorAll('.work-filter');

if (workFilters.length) {
  const workItems = document.querySelectorAll('.work-section [data-categories]');
  const workSections = document.querySelectorAll('.work-section');
  const status = document.getElementById('workFilterStatus');
  const valid = Array.from(workFilters).map((f) => f.dataset.filter);

  const applyFilter = (value, updateUrl) => {
    if (!valid.includes(value)) value = 'all';

    workFilters.forEach((f) => {
      const on = f.dataset.filter === value;
      f.classList.toggle('active', on);
      f.setAttribute('aria-pressed', on ? 'true' : 'false');
    });

    let visible = 0;
    workItems.forEach((item) => {
      const cats = (item.dataset.categories || '').split(/\s+/);
      const show = value === 'all' || cats.includes(value);
      item.classList.toggle('is-hidden', !show);
      if (show) {
        visible += 1;
        item.classList.add('visible');
      }
    });

    workSections.forEach((section) => {
      const any = section.querySelector('[data-categories]:not(.is-hidden)');
      section.classList.toggle('is-hidden', !any);
    });

    if (status) {
      const label = document.querySelector(`.work-filter[data-filter="${value}"]`);
      const name = label ? label.firstChild.textContent.trim() : '';
      status.textContent = value === 'all' ? '' : `${name}: showing ${visible} ${visible === 1 ? 'project' : 'projects'}`;
    }

    if (updateUrl) {
      const url = value === 'all' ? window.location.pathname + window.location.search : '#' + value;
      history.replaceState(null, '', url);
    }
  };

  workFilters.forEach((filter) => {
    filter.addEventListener('click', () => applyFilter(filter.dataset.filter, true));
  });

  const fromHash = window.location.hash.replace('#', '');
  if (fromHash) applyFilter(fromHash, false);
}

// ============================================
//  Reaction Test — wait for green, click fast
// ============================================
const reactionBox = document.getElementById('reactionBox');

if (reactionBox) {
  const rxText = document.getElementById('reactionText');
  const rxLast = document.getElementById('rxLast');
  const rxBest = document.getElementById('rxBest');

  let state = 'idle';   // idle | waiting | go
  let startTime = 0;
  let timer = null;
  let best = null;

  try {
    const stored = localStorage.getItem('rxBest');
    if (stored) { best = parseInt(stored, 10); rxBest.textContent = best; }
  } catch (e) {}

  function arm() {
    state = 'waiting';
    reactionBox.className = 'reaction waiting';
    rxText.textContent = 'Wait for green…';
    const delay = 1200 + Math.random() * 2600;
    timer = setTimeout(() => {
      state = 'go';
      reactionBox.className = 'reaction go';
      rxText.textContent = 'CLICK!';
      startTime = performance.now();
    }, delay);
  }

  reactionBox.addEventListener('click', () => {
    if (state === 'idle') {
      arm();
    } else if (state === 'waiting') {
      // clicked too soon
      clearTimeout(timer);
      state = 'idle';
      reactionBox.className = 'reaction tooearly';
      rxText.textContent = 'Too soon! Click to try again';
    } else if (state === 'go') {
      const ms = Math.round(performance.now() - startTime);
      state = 'idle';
      reactionBox.className = 'reaction';
      rxLast.textContent = ms;
      if (best === null || ms < best) {
        best = ms;
        rxBest.textContent = best;
        try { localStorage.setItem('rxBest', String(best)); } catch (e) {}
        rxText.textContent = `${ms} ms — new best! Click to go again`;
      } else {
        rxText.textContent = `${ms} ms — click to go again`;
      }
    }
  });
}

// ============================================
//  Sketchpad — interactive doodle canvas
// ============================================
const canvas = document.getElementById('sketch');

if (canvas) {
  const ctx = canvas.getContext('2d');
  const hint = document.getElementById('sketchHint');
  const counter = document.getElementById('strokeCount');
  const clearBtn = document.getElementById('sketchClear');
  const swatches = document.querySelectorAll('.swatch');

  let drawing = false;
  let strokes = 0;
  let penColor = '#2b2b2b';
  let dpr = Math.max(1, window.devicePixelRatio || 1);

  // size the canvas to its display box, accounting for pixel density
  function resizeCanvas() {
    const prev = document.createElement('canvas');
    prev.width = canvas.width;
    prev.height = canvas.height;
    if (canvas.width) prev.getContext('2d').drawImage(canvas, 0, 0);

    const rect = canvas.getBoundingClientRect();
    dpr = Math.max(1, window.devicePixelRatio || 1);
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3;
    // restore previous drawing (scaled)
    if (prev.width) {
      ctx.drawImage(prev, 0, 0, prev.width, prev.height, 0, 0, rect.width, rect.height);
    }
  }
  resizeCanvas();

  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resizeCanvas, 200);
  });

  function pos(e) {
    const rect = canvas.getBoundingClientRect();
    const point = e.touches ? e.touches[0] : e;
    return { x: point.clientX - rect.left, y: point.clientY - rect.top };
  }

  function start(e) {
    e.preventDefault();
    drawing = true;
    strokes++;
    counter.textContent = strokes + (strokes === 1 ? ' stroke' : ' strokes');
    if (hint && !hint.classList.contains('hidden')) hint.classList.add('hidden');
    const p = pos(e);
    ctx.strokeStyle = penColor;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    // dot for a single click
    ctx.lineTo(p.x + 0.1, p.y + 0.1);
    ctx.stroke();
  }

  function move(e) {
    if (!drawing) return;
    e.preventDefault();
    const p = pos(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }

  function end() { drawing = false; }

  canvas.addEventListener('mousedown', start);
  canvas.addEventListener('mousemove', move);
  window.addEventListener('mouseup', end);
  canvas.addEventListener('touchstart', start, { passive: false });
  canvas.addEventListener('touchmove', move, { passive: false });
  canvas.addEventListener('touchend', end);

  swatches.forEach(sw => {
    sw.addEventListener('click', () => {
      penColor = sw.dataset.color;
      swatches.forEach(s => s.classList.remove('active'));
      sw.classList.add('active');
    });
  });

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      strokes = 0;
      counter.textContent = '0 strokes';
      if (hint) hint.classList.remove('hidden');
    });
  }
}

// ============================================
//  Magnetic buttons — subtle pull toward cursor
// ============================================
document.querySelectorAll('.btn').forEach(btn => {
  const strength = 14;
  btn.addEventListener('mousemove', (e) => {
    const rect = btn.getBoundingClientRect();
    const mx = e.clientX - (rect.left + rect.width / 2);
    const my = e.clientY - (rect.top + rect.height / 2);
    btn.style.transform = `translate(${(mx / rect.width) * strength}px, ${(my / rect.height) * strength}px)`;
  });
  btn.addEventListener('mouseleave', () => {
    btn.style.transform = '';
  });
});

// ============================================
//  Guess the Hex — mini game
// ============================================
const hexSwatch = document.getElementById('hexSwatch');

if (hexSwatch) {
  const optionEls = Array.from(document.querySelectorAll('.hex-option'));
  const scoreEl = document.getElementById('hexScore');
  const streakEl = document.getElementById('hexStreak');
  const bestEl = document.getElementById('hexBest');
  const feedback = document.getElementById('hexFeedback');

  let score = 0;
  let streak = 0;
  let best = 0;
  let answer = '';
  let locked = false;

  try { best = parseInt(localStorage.getItem('hexBest') || '0', 10) || 0; } catch (e) {}
  bestEl.textContent = best;

  const pad = (n) => n.toString(16).padStart(2, '0');
  const toHex = (r, g, b) => ('#' + pad(r) + pad(g) + pad(b)).toUpperCase();
  const rand = (n) => Math.floor(Math.random() * n);
  const clamp = (v) => Math.max(0, Math.min(255, v));

  function makeColor() { return [rand(256), rand(256), rand(256)]; }

  // perturb a colour so distractors are close but distinguishable
  function perturb([r, g, b]) {
    const shift = () => (rand(2) ? 1 : -1) * (30 + rand(60));
    return [clamp(r + shift()), clamp(g + shift()), clamp(b + shift())];
  }

  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = rand(i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function newRound() {
    locked = false;
    const correct = makeColor();
    answer = toHex(...correct);
    hexSwatch.style.background = answer;
    hexSwatch.classList.remove('correct', 'wrong');

    // build unique options
    const opts = new Set([answer]);
    let guard = 0;
    while (opts.size < 3 && guard++ < 50) opts.add(toHex(...perturb(correct)));
    while (opts.size < 3) opts.add(toHex(...makeColor()));

    const list = shuffle(Array.from(opts));
    optionEls.forEach((btn, i) => {
      btn.textContent = list[i];
      btn.disabled = false;
      btn.classList.remove('right', 'wrong');
    });
  }

  function confetti() {
    const colors = ['#e63329', '#2563eb', '#16a34a', '#eab308', '#ff4a3d', '#a855f7'];
    const rect = hexSwatch.getBoundingClientRect();
    const originX = rect.left + rect.width / 2;
    const originY = rect.top + rect.height / 2;

    for (let i = 0; i < 40; i++) {
      const piece = document.createElement('div');
      piece.className = 'confetti-piece';
      piece.style.background = colors[rand(colors.length)];
      piece.style.left = originX + 'px';
      piece.style.top = originY + 'px';
      document.body.appendChild(piece);

      const angle = Math.random() * Math.PI * 2;
      const velocity = 120 + Math.random() * 220;
      const dx = Math.cos(angle) * velocity;
      const dy = Math.sin(angle) * velocity - 120;
      const rot = (Math.random() * 720 - 360) + 'deg';

      piece.animate([
        { transform: 'translate(0,0) rotate(0)', opacity: 1 },
        { transform: `translate(${dx}px, ${dy + 320}px) rotate(${rot})`, opacity: 0 }
      ], { duration: 900 + Math.random() * 500, easing: 'cubic-bezier(0.22,1,0.36,1)' });

      setTimeout(() => piece.remove(), 1500);
    }
  }

  function choose(btn) {
    if (locked) return;
    locked = true;
    const pick = btn.textContent;

    if (pick === answer) {
      const gained = 10 + streak * 2;
      score += gained;
      streak += 1;
      if (streak > best) {
        best = streak;
        try { localStorage.setItem('hexBest', String(best)); } catch (e) {}
        bestEl.textContent = best;
      }
      btn.classList.add('right');
      hexSwatch.classList.add('correct');
      feedback.textContent = `Nailed it! +${gained} points 🎉`;
      feedback.className = 'hex-feedback good';
      confetti();
    } else {
      streak = 0;
      btn.classList.add('wrong');
      hexSwatch.classList.add('wrong');
      optionEls.forEach(b => { if (b.textContent === answer) b.classList.add('right'); });
      feedback.textContent = `Nope — it was ${answer}`;
      feedback.className = 'hex-feedback bad';
    }

    scoreEl.textContent = score;
    streakEl.textContent = streak;
    optionEls.forEach(b => (b.disabled = true));
    setTimeout(newRound, 1200);
  }

  optionEls.forEach(btn => btn.addEventListener('click', () => choose(btn)));
  newRound();
}

// ============================================
//  Contact form (works with Web3Forms on any host)
//  Uses AJAX submit so the visitor stays on the page
// ============================================
const form = document.querySelector('.contact-form');

if (form) {
  const submitBtn = form.querySelector('button[type="submit"]');
  const originalBtnText = submitBtn ? submitBtn.innerHTML : '';

  form.addEventListener('submit', (e) => {
    e.preventDefault();

    const data = Object.fromEntries(new FormData(form).entries());

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.innerHTML = 'Sending…';
    }

    fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(data)
    })
      .then((res) => res.json())
      .then((json) => {
        if (json.success) {
          const success = document.querySelector('.form-success');
          if (success) success.classList.add('show');
          form.reset();
        } else {
          alert(json.message || 'Something went wrong — please email me directly.');
        }
      })
      .catch((err) => {
        alert('Something went wrong — please try again or email me directly.');
        console.error(err);
      })
      .finally(() => {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = originalBtnText;
        }
      });
  });
}


// ============================================
//  Landing page interactions
//  Spotlight + grid glow, 3D screenshot tilt,
//  word-by-word headline, card glow, step highlight.
//  All off for reduced-motion; pointer effects only
//  on devices with a mouse or trackpad.
// ============================================
(function () {
  const hero = document.querySelector('.hero-bleed');
  if (!hero) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  // Headline: reveal word by word, keeping the <em> styling
  const title = hero.querySelector('.hero-title');
  if (title && !reduceMotion) {
    let i = 0;
    const wrapWords = (node) => {
      Array.from(node.childNodes).forEach((child) => {
        if (child.nodeType === Node.TEXT_NODE) {
          const frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
            const span = document.createElement('span');
            span.className = 'word';
            span.style.setProperty('--i', i++);
            span.textContent = part;
            frag.appendChild(span);
          });
          child.replaceWith(frag);
        } else if (child.nodeType === Node.ELEMENT_NODE) {
          wrapWords(child);
        }
      });
    };
    title.setAttribute('aria-label', title.textContent.trim());
    wrapWords(title);
    title.querySelectorAll('.word').forEach((w) => w.setAttribute('aria-hidden', 'true'));
    title.classList.add('is-split');
  }

  // "How I work" steps light up as they reach the middle of the screen
  const steps = document.querySelectorAll('.focus-item');
  if (steps.length && 'IntersectionObserver' in window) {
    const stepObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => entry.target.classList.toggle('is-active', entry.isIntersecting));
    }, { rootMargin: '-40% 0px -40% 0px' });
    steps.forEach((s) => stepObserver.observe(s));
  }

  if (reduceMotion || !finePointer) return;

  // Spotlight and grid glow follow the pointer; the screenshot tilts toward it
  const shot = hero.querySelector('.hero-shot');
  let frame = null;
  let last = null;

  const update = () => {
    frame = null;
    if (!last) return;
    const r = hero.getBoundingClientRect();
    hero.style.setProperty('--mx', (last.x - r.left) + 'px');
    hero.style.setProperty('--my', (last.y - r.top) + 'px');

    if (shot) {
      const s = shot.getBoundingClientRect();
      const dx = (last.x - (s.left + s.width / 2)) / (r.width / 2);
      const dy = (last.y - (s.top + s.height / 2)) / (r.height / 2);
      const clamp = (v) => Math.max(-1, Math.min(1, v));
      shot.style.setProperty('--ry', (clamp(dx) * 8).toFixed(2) + 'deg');
      shot.style.setProperty('--rx', (clamp(-dy) * 6).toFixed(2) + 'deg');
      shot.style.setProperty('--sx', ((last.x - s.left) / s.width * 100).toFixed(1) + '%');
      shot.style.setProperty('--sy', ((last.y - s.top) / s.height * 100).toFixed(1) + '%');
    }
  };

  hero.addEventListener('pointermove', (e) => {
    last = { x: e.clientX, y: e.clientY };
    hero.classList.add('is-pointer');
    if (!frame) frame = requestAnimationFrame(update);
  });

  hero.addEventListener('pointerleave', () => {
    hero.classList.remove('is-pointer');
    last = null;
    if (shot) {
      shot.style.setProperty('--rx', '0deg');
      shot.style.setProperty('--ry', '0deg');
    }
  });

  // Project cards: a soft glow follows the cursor
  document.querySelectorAll('.project-card').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--cx', (e.clientX - r.left) + 'px');
      card.style.setProperty('--cy', (e.clientY - r.top) + 'px');
    });
  });
})();

// ============================================
//  Case study images: tap to enlarge
//  Opens a full-screen viewer; on phones the image is
//  shown wider than the screen so it can be panned and
//  pinch-zoomed. Closes with ×, Escape, Back or a tap
//  outside the image.
// ============================================
(function () {
  const images = document.querySelectorAll('.case-gallery figure img');
  if (!images.length) return;

  const box = document.createElement('div');
  box.className = 'lightbox';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-label', 'Enlarged image');
  box.innerHTML =
    '<div class="lightbox-bar"><span class="lightbox-caption"></span>' +
    '<button type="button" class="lightbox-close" aria-label="Close">×</button></div>' +
    '<div class="lightbox-stage"></div>' +
    '<p class="lightbox-tip">Drag to look around · pinch to zoom</p>';
  document.body.appendChild(box);

  const stage = box.querySelector('.lightbox-stage');
  const big = document.createElement('img');
  big.alt = '';
  const caption = box.querySelector('.lightbox-caption');
  const closeBtn = box.querySelector('.lightbox-close');
  const tip = box.querySelector('.lightbox-tip');
  let opener = null;

  const isPhone = () => window.matchMedia('(max-width: 720px)').matches;

  const open = (img) => {
    opener = img;
    if (!big.parentNode) stage.appendChild(big);
    big.src = img.currentSrc || img.src;
    big.alt = img.alt || '';
    const cap = img.closest('figure')?.querySelector('figcaption');
    caption.textContent = cap ? cap.textContent.split(' — ')[0] : '';
    const wide = img.naturalWidth >= img.naturalHeight * 0.9;
    box.classList.toggle('is-phone', isPhone() && wide);
    tip.hidden = !(isPhone() && wide);
    box.classList.add('open');
    document.body.classList.add('menu-open');
    stage.scrollTop = 0;
    stage.scrollLeft = 0;
    history.pushState({ lightbox: true }, '');
    closeBtn.focus({ preventScroll: true });
  };

  const close = (fromHistory) => {
    if (!box.classList.contains('open')) return;
    box.classList.remove('open');
    document.body.classList.remove('menu-open');
    if (!fromHistory && history.state && history.state.lightbox) history.back();
    if (opener) opener.focus({ preventScroll: true });
  };

  images.forEach((img) => {
    const fig = img.closest('figure');
    if (fig && !fig.querySelector('.zoom-hint')) {
      const hint = document.createElement('span');
      hint.className = 'zoom-hint';
      hint.setAttribute('aria-hidden', 'true');
      hint.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>';
      fig.appendChild(hint);
    }
    img.setAttribute('tabindex', '0');
    img.setAttribute('role', 'button');
    img.setAttribute('aria-label', (img.alt ? img.alt + ' — ' : '') + 'enlarge image');
    img.addEventListener('click', () => open(img));
    img.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(img); }
    });
  });

  closeBtn.addEventListener('click', () => close(false));
  stage.addEventListener('click', (e) => {
    if (e.target === stage || (!box.classList.contains('is-phone') && e.target === big)) close(false);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(false); });
  window.addEventListener('popstate', () => close(true));
})();
