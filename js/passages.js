/** Reading references, notes and study links, with no page access so the tests can load it in Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Passages = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const SHORT = {
    PSA: 'ps pss psalm', PRO: 'pr prv', ECC: 'qoh', SNG: 'sos song songofsongs canticles', JDG: 'jdg jdgs', JHN: 'jn jhn',
    PHP: 'php phil', PHM: 'phm philem', JAS: 'jas jm', JUD: 'jud', MAT: 'mt', MRK: 'mk mrk', LUK: 'lk', EZK: 'ezk', JOL: 'jl',
    '1TH': '1th 1thes', '2TH': '2th 2thes', '1JN': '1jn 1jhn', '2JN': '2jn 2jhn', '3JN': '3jn 3jhn', '1PE': '1pt', '2PE': '2pt',
    '1TI': '1tm', '2TI': '2tm', DEU: 'dt', EXO: 'ex', LEV: 'lv', NUM: 'nm nb', GEN: 'gn', ROM: 'rm', HEB: 'hb', DAN: 'dn', TIT: 'ti',
    '1SA': '1sm', '2SA': '2sm', '1KI': '1kgs', '2KI': '2kgs', REV: 'rv apocalypse revelations', NAM: 'na', HAB: 'hb', OBA: 'ob', ACT: 'ac',
  };
  const plain = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

  function findBook(raw, books) {
    const text = plain(raw.trim().replace(/^(iii|ii|i|third|second|first|3rd|2nd|1st)\s+/i, (_, n) =>
      ({ i: 1, ii: 2, iii: 3, first: 1, second: 2, third: 3, '1st': 1, '2nd': 2, '3rd': 3 })[n.toLowerCase()] + ' '));
    if (!text) return null;
    const exact = books.find(([code, name]) => plain(name) === text || (SHORT[code] || '').split(' ').includes(text));
    if (exact) return exact;
    const starts = books.filter(([, name]) => plain(name).startsWith(text));
    // "Jo" could be Joshua, Job, Joel, Jonah or John, so it is not guessed.
    return starts.length === 1 && text.length > 1 ? starts[0] : null;
  }

  /** "Eph 4:25-32, 5:1; Psalm 1" to passages. Throws an Error with wording for the visitor. */
  function parse(input, books) {
    const passages = [];
    let book = null;
    for (const part of input.replace(/[–—]/g, '-').split(/[;\n]/)) {
      if (!part.trim()) continue;
      const [, name, numbers] = part.trim().match(/^((?:[1-3]\s*)?[a-z][^\d]*?)?\s*(\d.*)?$/i) || [];
      if (name) {
        book = findBook(name, books);
        if (!book) throw new Error('“' + name.trim() + '” isn’t a book I can place. Try the full name, such as “Ephesians 4:29”.');
      }
      if (!book) throw new Error('Start with a book, such as “Ephesians 4:29”.');
      const [code, title, counts] = book;
      const only = counts.length === 1;
      if (!numbers) {
        if (!only) throw new Error('Add a chapter, such as “' + title + ' 1”.');
        passages.push({ book: code, from: [1, 1], to: [1, counts[0]] });
        continue;
      }
      let chapter = only ? 1 : null, verses = only && !numbers.includes(':');
      for (const piece of numbers.split(',')) {
        const m = piece.replace(/\s/g, '').replace(/\./g, ':').match(/^(?:(\d+):)?(\d+)[a-z]?(?:-(?:(\d+):)?(\d+)[a-z]?)?$/);
        if (!m) throw new Error('I can’t read “' + piece.trim() + '”. Try “' + title + ' 1:1-5”.');
        let [, c1, n1, c2, n2] = m.map((x) => (x === undefined ? null : Number(x)));
        let from, to;
        if (c1 || verses) {
          chapter = c1 || chapter;
          verses = true;
          from = [chapter, n1];
          to = n2 ? [c2 || chapter, n2] : from;
          chapter = to[0];
        } else {
          from = [n1, 1];
          const last = n2 && !c2 ? n2 : c2 || n1;
          to = [last, c2 ? n2 : counts[last - 1]];
        }
        for (const [c, v] of [from, to]) {
          if (!counts[c - 1]) throw new Error(title + ' has ' + counts.length + (only ? ' chapter.' : ' chapters.'));
          if (!v || v > counts[c - 1]) throw new Error((only ? title : (title === 'Psalms' ? 'Psalm' : title) + ' ' + c) + ' has ' + counts[c - 1] + ' verses in this translation.');
        }
        if (to[0] < from[0] || (to[0] === from[0] && to[1] < from[1])) throw new Error('“' + piece.trim() + '” runs backward.');
        if (to[0] - from[0] > 4) throw new Error('That is more than five chapters. Pick a shorter passage to study closely.');
        passages.push({ book: code, from, to });
      }
    }
    if (!passages.length) throw new Error('Type a passage, such as “Ephesians 4:29”.');
    if (passages.length > 12) throw new Error('That is more than 12 passages. Try fewer at a time.');
    return passages;
  }

  function label(passage, books) {
    const [, title, counts] = books.find(([code]) => code === passage.book);
    const name = title === 'Psalms' ? 'Psalm' : title;
    const [c1, v1] = passage.from, [c2, v2] = passage.to;
    const whole = v1 === 1 && v2 === counts[c2 - 1];
    if (whole) return counts.length === 1 ? name : name + ' ' + c1 + (c2 > c1 ? '-' + c2 : '');
    const end = c2 > c1 ? '-' + c2 + ':' + v2 : v2 > v1 ? '-' + v2 : '';
    return name + ' ' + (counts.length === 1 ? '' : c1 + ':') + v1 + end;
  }

  /** The blocks of one chapter, cut to the verses from and to. A Psalm's heading is verse 0. */
  function cut(blocks, from, to) {
    return blocks.flatMap(([kind, ...cells]) => {
      const verses = [];
      for (let i = 0; i < cells.length; i += 2) {
        if (cells[i] <= to && (cells[i] >= from || (cells[i] === 0 && from === 1))) verses.push([cells[i], cells[i + 1]]);
      }
      return verses.length ? [{ kind, verses }] : [];
    });
  }

  // A study link holds the passages and the host's questions after the "#", which browsers do not
  // send to the server.
  function encodeStudy(study) {
    const bytes = new TextEncoder().encode(JSON.stringify({ p: study.passages, t: study.title || undefined, q: study.questions }));
    return 'study=' + btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

  /** Reads "#study=…" or "#read=Ephesians 4:29". Returns null when the link is cut or damaged. */
  function decodeHash(hash) {
    const [, kind, value] = hash.match(/^#?(study|read)=(.+)$/) || [];
    try {
      if (kind === 'read') return { title: '', passages: text(decodeURIComponent(value), 300), questions: [] };
      const bytes = Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
      const data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
      const questions = (Array.isArray(data.q) ? data.q : []).map((q) => text(q, 400)).filter(Boolean).slice(0, 12);
      return text(data.p, 300) ? { title: text(data.t, 100), passages: text(data.p, 300), questions } : null;
    } catch (_) {
      return null;
    }
  }

  const STEPS = [
    { id: 'see', title: 'What does it say?', hint: 'Who is speaking, and to whom? What repeats? What surprises you?' },
    { id: 'mean', title: 'What did it mean to them?', hint: 'What came just before? What was the first audience facing?' },
    { id: 'live', title: 'What will I do with it?', hint: 'One thing, this month, that someone else could notice.' },
    { id: 'ask', title: 'What do I want to ask the group?', hint: 'What you don’t understand is a good thing to bring.' },
  ];

  /** One study's notes from storage, with anything unexpected left out. */
  function readNote(value) {
    const note = { notes: {}, verses: {}, answers: {}, updated: '' };
    if (!value || typeof value !== 'object') return note;
    for (const { id } of STEPS) if (typeof value.notes?.[id] === 'string') note.notes[id] = value.notes[id];
    for (const [key, v] of Object.entries(value.verses || {})) if (/^[1-3]?[A-Z]{2,3} \d+:\d+$/.test(key) && typeof v === 'string') note.verses[key] = v;
    for (const [key, v] of Object.entries(value.answers || {})) if (typeof v === 'string') note.answers[key] = v;
    if (typeof value.updated === 'string') note.updated = value.updated;
    return note;
  }

  const isEmpty = (note) => !Object.keys(note.verses).length && ![...Object.values(note.notes), ...Object.values(note.answers)].some((v) => v.trim());

  /** The sheet to bring: [heading, lines] pairs, leaving out what is blank. */
  function sheet(title, study, note, verseText, books) {
    const parts = [];
    const marked = Object.keys(note.verses);
    if (marked.length) {
      parts.push(['Verses I marked', marked.map((key) => {
        const [code, at] = key.split(' ');
        const [c, v] = at.split(':').map(Number);
        const words = verseText(key);
        return label({ book: code, from: [c, v], to: [c, v] }, books) + (words ? ' “' + words + '”' : '') + (note.verses[key].trim() ? '\n' + note.verses[key].trim() : '');
      })]);
    }
    for (const step of STEPS) if (note.notes[step.id]?.trim()) parts.push([step.title, [note.notes[step.id].trim()]]);
    study.questions.forEach((q) => { if (note.answers[q]?.trim()) parts.push([q, [note.answers[q].trim()]]); });
    return { title, parts };
  }

  const sheetText = ({ title, parts }) => [title, ...parts.map(([h, lines]) => h + '\n' + lines.join('\n\n')), 'Scripture: World English Bible'].join('\n\n') + '\n';

  return { STEPS, findBook, parse, label, cut, encodeStudy, decodeHash, readNote, isEmpty, sheet, sheetText };
});
