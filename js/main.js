(function () {
  const cfg = window.MONTHLY_BIBLE_STUDY_CONFIG || {
    partifulUrl: 'https://partiful.com/e/69cSAoPoO7TdA2RClIDq?',
    galleryPhotos: [],
  };
  const schedule = window.StudySchedule;

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  /** Next gathering */
  const next = schedule.nextGathering(new Date());
  document.querySelectorAll('[data-next-date]').forEach(function (time) {
    time.dateTime = next.iso;
    time.textContent = schedule.formatDate(next.iso, { weekday: 'long', month: 'long', day: 'numeric' });
  });
  document.querySelectorAll('[data-next-count]').forEach(function (node) {
    node.textContent = schedule.countdown(next.days);
  });
  document.querySelectorAll('[data-next]').forEach(function (node) {
    node.hidden = false;
  });

  /** Study passages */
  const passagesRoot = document.getElementById('verses-covered');
  schedule.readSessions(cfg.sessions || []).forEach(function (session) {
    const section = el('section', 'study-session');
    const heading = el('h3', 'study-session__date');
    const time = el('time', '', schedule.formatDate(session.date, { month: 'long', day: 'numeric', year: 'numeric' }));
    time.dateTime = session.date;
    heading.id = 'study-' + session.date;
    heading.append(time);
    section.setAttribute('aria-labelledby', heading.id);
    section.append(heading);
    session.passages.forEach(function (passage, i) {
      const url = schedule.passageUrl(passage.ref, passage.version);
      const quote = el('blockquote', 'verse' + (i ? ' verse--secondary' : ''));
      quote.cite = url;
      if (passage.text) quote.append(el('p', 'verse__text', '“' + passage.text + '”'));
      const footer = el('footer', 'verse__ref');
      const link = el('a', '', passage.ref + ' (' + passage.version + ')');
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      footer.append(link);
      const prepare = el('a', 'verse__prepare', 'Read and take notes');
      prepare.href = 'prepare.html#read=' + encodeURIComponent(passage.ref);
      prepare.setAttribute('aria-label', 'Read and take notes on ' + passage.ref);
      footer.append(' · ', prepare);
      quote.append(footer);
      section.append(quote);
    });
    passagesRoot.append(section);
  });

  /** Sync all Partiful links from config */
  document.querySelectorAll('a.partiful-invite').forEach(function (a) {
    a.href = cfg.partifulUrl || a.href;
  });

  /** Mobile navigation */
  const toggle = document.querySelector('.nav__toggle');
  const navList = document.getElementById('nav-panel');
  if (toggle && navList) {
    toggle.addEventListener('click', function () {
      const open = navList.classList.toggle('nav__list--open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    navList.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        if (window.matchMedia('(max-width: 767px)').matches) {
          navList.classList.remove('nav__list--open');
          toggle.setAttribute('aria-expanded', 'false');
        }
      });
    });
  }

  /** Photo gallery */
  const galleryRoot = document.getElementById('photo-gallery');
  const lightbox = document.getElementById('lightbox');
  const lbImg = lightbox && lightbox.querySelector('.lightbox__img');
  const lbCaption = lightbox && lightbox.querySelector('.lightbox__caption');
  const lbClose = lightbox && lightbox.querySelector('.lightbox__close');

  let lightboxOpener = null;

  function openLightbox(item, opener) {
    if (!lightbox || !lbImg || !lbCaption) return;
    lbImg.src = item.src;
    lbImg.alt = item.alt || '';
    lbCaption.textContent = item.caption || '';
    lightbox.hidden = false;
    document.body.style.overflow = 'hidden';
    lightboxOpener = opener;
    lbClose.focus();
  }

  function closeLightbox() {
    if (!lightbox) return;
    lightbox.hidden = true;
    lbImg.removeAttribute('src');
    document.body.style.overflow = '';
    if (lightboxOpener) lightboxOpener.focus();
  }

  if (galleryRoot && cfg.galleryPhotos && cfg.galleryPhotos.length) {
    cfg.galleryPhotos.forEach(function (item, i) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'photo-tile';
      btn.setAttribute('aria-label', 'View photo: ' + (item.caption || 'Image ' + (i + 1)));

      const img = document.createElement('img');
      img.src = item.src;
      img.alt = item.alt || '';
      img.loading = 'lazy';
      img.decoding = 'async';
      img.width = 400;
      img.height = 300;

      const cap = document.createElement('span');
      cap.className = 'photo-tile__cap';
      cap.textContent = item.caption || '';

      btn.appendChild(img);
      btn.appendChild(cap);
      btn.addEventListener('click', function () {
        openLightbox(item, btn);
      });
      galleryRoot.appendChild(btn);
    });
  }

  if (lbClose) {
    lbClose.addEventListener('click', closeLightbox);
  }
  if (lightbox) {
    lightbox.addEventListener('click', function (e) {
      if (e.target === lightbox) closeLightbox();
    });
  }
  document.addEventListener('keydown', function (e) {
    if (!lightbox || lightbox.hidden) return;
    if (e.key === 'Escape') closeLightbox();
    // Close is the only control in the dialog, so Tab stays on it.
    if (e.key === 'Tab') {
      e.preventDefault();
      lbClose.focus();
    }
  });
})();
