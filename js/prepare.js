(function () {
  const P = window.Passages, books = window.BIBLE_BOOKS;
  const KEY = 'bible-study.notes.v1';
  const $ = (id) => document.getElementById(id);

  let study = null; // { title, passages: "Ephesians 4:29", questions, list: [{book, from, to}] }
  let note = P.readNote();
  const wide = new Set(); // passages opened out to the whole chapter

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function stored() {
    const all = JSON.parse(localStorage.getItem(KEY) || '{}');
    return all && typeof all === 'object' && !Array.isArray(all) ? all : {};
  }

  function readStored() {
    try { return stored(); } catch (_) { return {}; }
  }

  function save() {
    note.updated = new Date().toISOString();
    try {
      // Another tab may have saved a different passage since this one opened.
      const all = stored();
      if (P.isEmpty(note)) delete all[study.passages];
      else all[study.passages] = note;
      localStorage.setItem(KEY, JSON.stringify(all));
      $('saved').textContent = P.isEmpty(note) ? '' : 'Saved in this browser.';
    } catch (_) {
      $('saved').textContent = 'This browser could not save. Copy or print your notes before you close the page.';
    }
  }

  /** A script tag, unlike fetch, also works when the page is opened from a folder. */
  const loading = {};
  function loadBook(code) {
    loading[code] ||= new Promise((resolve, reject) => {
      const script = el('script');
      script.src = 'bible/' + code + '.js';
      script.onload = () => resolve(window.BIBLE['B' + code]);
      script.onerror = () => { delete loading[code]; script.remove(); reject(new Error(code)); };
      document.head.append(script);
    });
    return loading[code];
  }

  function verseText(key) {
    const [code, at] = key.split(' ');
    const [c, v] = at.split(':').map(Number);
    const chapter = window.BIBLE['B' + code]?.[c - 1];
    return chapter ? P.cut(chapter, v, v).flatMap((b) => b.verses).filter(([n]) => n === v).map(([, t]) => t).join(' ') : '';
  }

  function toggle(key) {
    if (!(key in note.verses)) note.verses[key] = '';
    else if (note.verses[key].trim() && !confirm('Remove this mark and its note?')) return;
    else delete note.verses[key];
    save();
    drawMarks();
  }

  function drawMarks() {
    document.querySelectorAll('#reader [data-v]').forEach((span) => {
      const on = span.dataset.v in note.verses;
      span.classList.toggle('is-marked', on);
      span.querySelector('button')?.setAttribute('aria-pressed', on);
    });
    const keys = Object.keys(note.verses);
    $('marked').replaceChildren(...(keys.length ? [el('h3', '', 'Verses I marked')] : []), ...keys.map((key) => {
      const [code, at] = key.split(' ');
      const spot = at.split(':').map(Number);
      const name = P.label({ book: code, from: spot, to: spot }, books);
      const box = el('div', 'prep-mark');
      const area = field(note.verses[key], 2, 'Note on ' + name, (v) => { note.verses[key] = v; });
      box.append(el('strong', '', name), el('span', '', verseText(key)), area);
      return box;
    }));
  }

  function field(value, rows, name, change) {
    const area = el('textarea');
    area.rows = rows;
    area.value = value || '';
    area.setAttribute('aria-label', name);
    area.addEventListener('input', () => { change(area.value); save(); });
    return area;
  }

  async function drawReader() {
    const now = study;
    const sections = await Promise.all(study.list.map(async (passage) => {
      const box = el('article', 'prep-passage');
      const name = P.label(passage, books);
      box.append(el('h3', '', name));
      let chapters;
      try { chapters = await loadBook(passage.book); } catch (_) {
        box.append(el('p', 'prep-error', 'This passage could not load. Check your connection and read it again.'));
        return box;
      }
      const counts = books.find(([code]) => code === passage.book)[2];
      const all = wide.has(name);
      for (let c = passage.from[0]; c <= passage.to[0]; c++) {
        const first = c === passage.from[0] ? passage.from[1] : 1;
        const last = c === passage.to[0] ? passage.to[1] : counts[c - 1];
        if (passage.to[0] > passage.from[0]) box.append(el('h4', '', 'Chapter ' + c));
        const seen = new Set();
        P.cut(chapters[c - 1], all ? 1 : first, all ? counts[c - 1] : last).forEach((block) => {
          const p = el('p', 'b-' + block.kind);
          block.verses.forEach(([v, words]) => {
            if (v === 0) return p.append(el('em', '', words));
            const span = el('span', 'v' + (all && (v < first || v > last) ? ' is-around' : ''));
            span.dataset.v = passage.book + ' ' + c + ':' + v;
            if (!seen.has(v)) {
              seen.add(v);
              const mark = el('button', 'vn', String(v));
              mark.type = 'button';
              mark.setAttribute('aria-label', 'Mark verse ' + v);
              span.append(mark, ' ');
            }
            span.append(words, ' ');
            p.append(span);
          });
          box.append(p);
        });
      }
      const partial = passage.from[1] > 1 || passage.to[1] < counts[passage.to[0] - 1];
      if (partial) {
        const more = el('button', 'prep-link', all ? 'Show only the passage' : 'Read the whole chapter');
        more.type = 'button';
        more.addEventListener('click', async () => {
          if (all) wide.delete(name); else wide.add(name);
          await drawReader();
          document.querySelectorAll('.prep-passage')[study.list.indexOf(passage)]?.querySelector('.prep-link')?.focus();
        });
        box.append(more);
      }
      return box;
    }));
    if (now !== study) return;
    $('reader').replaceChildren(...sections);
    drawMarks();
  }

  function drawNotes() {
    $('steps').replaceChildren(...P.STEPS.flatMap((step) => [
      el('h3', '', step.title), el('p', 'prep-hint', step.hint),
      field(note.notes[step.id], 4, step.title, (v) => { note.notes[step.id] = v; }),
    ]));
    $('questions').replaceChildren(...(study.questions.length ? [el('h3', '', 'Questions that came with this link')] : []), ...study.questions.flatMap((q) => [
      el('p', 'prep-question', q),
      field(note.answers[q], 3, q, (v) => { note.answers[q] = v; }),
    ]));
  }

  function open(next) {
    let list;
    try { list = P.parse(next.passages, books); } catch (error) {
      $('find-error').textContent = error.message;
      $('ref').value = next.passages;
      return false;
    }
    $('find-error').textContent = '';
    const passages = list.map((p) => P.label(p, books)).join('; ');
    study = { ...next, passages, list };
    note = P.readNote(readStored()[passages]);
    wide.clear();
    $('ref').value = passages;
    $('title').textContent = next.title || passages;
    document.title = (next.title || passages) + ' · Prepare for study';
    $('study').hidden = false;
    $('saved').textContent = P.isEmpty(note) ? '' : 'Your notes from ' + new Date(note.updated).toLocaleDateString(undefined, { dateStyle: 'medium' }) + '.';
    $('host-title').value = next.title;
    $('host-questions').value = next.questions.join('\n');
    drawNotes();
    drawReader();
    hostLink();
    suggest();
    return true;
  }

  function goTo(passages) {
    if (open({ title: '', passages, questions: [] })) history.pushState(null, '', '#read=' + encodeURIComponent(study.passages));
  }

  function fromAddress() {
    if (!location.hash || location.hash === '#main') return;
    const linked = P.decodeHash(location.hash);
    if (linked) open(linked);
    else $('find-error').textContent = 'This study link is incomplete. Ask for it again, or type the passage.';
  }

  /** Passages from the site's own list, then anything this browser has notes on. */
  function suggest() {
    const schedule = window.StudySchedule;
    const sessions = schedule.readSessions(window.MONTHLY_BIBLE_STUDY_CONFIG.sessions || []);
    const groups = sessions.slice(0, 3).map((s) => [schedule.formatDate(s.date, { month: 'long', day: 'numeric', year: 'numeric' }), s.passages.map((p) => p.ref)]);
    const mine = Object.entries(readStored()).sort((a, b) => String(b[1]?.updated).localeCompare(String(a[1]?.updated))).map(([name]) => name);
    if (mine.length) groups.push(['My notes', mine.slice(0, 12)]);
    $('suggest').replaceChildren(...groups.map(([name, refs]) => {
      const p = el('p');
      p.append(el('span', 'prep-hint', name));
      refs.forEach((ref) => {
        const b = el('button', 'prep-chip', ref);
        b.type = 'button';
        b.addEventListener('click', () => goTo(ref));
        p.append(b);
      });
      return p;
    }));
  }

  function hostLink() {
    const questions = $('host-questions').value.split('\n').map((q) => q.trim()).filter(Boolean);
    $('host-link').value = location.href.split('#')[0] + '#' + P.encodeStudy({ title: $('host-title').value.trim(), passages: study.passages, questions });
    return questions.length;
  }

  async function copy(text, button, done) {
    const label = button.dataset.label ||= button.textContent;
    try { await navigator.clipboard.writeText(text); button.textContent = done; } catch (_) { button.textContent = 'Couldn’t copy'; }
    setTimeout(() => { button.textContent = label; }, 2000);
  }

  const mySheet = () => P.sheet(study.title ? study.title + ' (' + study.passages + ')' : study.passages, study, note, verseText, books);

  $('find').addEventListener('submit', (e) => { e.preventDefault(); goTo($('ref').value); });
  $('reader').addEventListener('click', (e) => {
    const span = e.target.closest('[data-v]');
    // Selecting words to copy is not a tap.
    if (span && !String(getSelection())) toggle(span.dataset.v);
  });
  $('host-title').addEventListener('input', hostLink);
  $('host-questions').addEventListener('input', hostLink);
  $('host-link').addEventListener('focus', (e) => e.target.select());
  $('host-copy').addEventListener('click', (e) => {
    if (hostLink() > 12) { e.target.dataset.label ||= e.target.textContent; e.target.textContent = 'Only the first 12 questions fit'; }
    copy($('host-link').value, e.target, 'Link copied');
  });
  $('copy').addEventListener('click', (e) => copy(P.sheetText(mySheet()), e.target, 'Copied'));
  $('print').addEventListener('click', () => print());
  $('clear').addEventListener('click', () => {
    if (P.isEmpty(note) || !confirm('Delete your notes on ' + study.passages + '? This can’t be undone.')) return;
    note = P.readNote();
    save();
    drawNotes();
    drawMarks();
    suggest();
  });
  // Text boxes cut long notes on paper, so the printout is its own page.
  addEventListener('beforeprint', () => {
    if (!study) return;
    const { title, parts } = mySheet();
    const passage = el('div', 'sheet__passage');
    passage.append(...[...document.querySelectorAll('#reader .prep-passage')].map((n) => n.cloneNode(true)));
    passage.querySelectorAll('.prep-link').forEach((n) => n.remove());
    $('sheet').replaceChildren(el('h1', '', title), passage,
      ...parts.flatMap(([h, lines]) => [el('h2', '', h), ...lines.map((l) => el('p', 'sheet__text', l))]),
      el('p', 'sheet__foot', 'Scripture: World English Bible'));
  });
  addEventListener('hashchange', fromAddress);
  addEventListener('popstate', fromAddress);

  suggest();
  fromAddress();
})();
