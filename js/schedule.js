/** Dates and study passages, with no page access so the tests can load it in Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.StudySchedule = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const ZONE = 'America/Los_Angeles';

  /** Today's date in Seattle, wherever the visitor is. */
  function pacificDate(now) {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone: ZONE, year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(now);
    const get = (type) => Number(parts.find((p) => p.type === type).value);
    return { year: get('year'), month: get('month'), day: get('day') };
  }

  function firstSunday(year, month) {
    const weekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
    return 1 + ((7 - weekday) % 7);
  }

  /** The gathering day counts as "next" until midnight in Seattle. */
  function nextGathering(now) {
    const today = pacificDate(now);
    let { year, month } = today;
    if (today.day > firstSunday(year, month)) {
      month += 1;
      if (month > 12) { month = 1; year += 1; }
    }
    const day = firstSunday(year, month);
    const days = Math.round((Date.UTC(year, month - 1, day) - Date.UTC(today.year, today.month - 1, today.day)) / 86400000);
    return { iso: [year, String(month).padStart(2, '0'), String(day).padStart(2, '0')].join('-'), days };
  }

  function formatDate(iso, options) {
    return new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...options }).format(new Date(iso + 'T00:00:00Z'));
  }

  function countdown(days) {
    return days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : 'In ' + days + ' days';
  }

  function passageUrl(ref, version) {
    return 'https://www.biblegateway.com/passage/?search=' + encodeURIComponent(ref) + '&version=' + encodeURIComponent(version);
  }

  /** Newest first. Throws on a mistyped entry so a test catches it before it is published. */
  function readSessions(sessions) {
    return sessions
      .map((s) => {
        const date = new Date(s.date + 'T00:00:00Z');
        if (!/^\d{4}-\d{2}-\d{2}$/.test(s.date) || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== s.date) {
          throw new Error('Not a date: ' + s.date);
        }
        if (!s.passages || !s.passages.length) throw new Error(s.date + ' has no passages');
        s.passages.forEach((p) => { if (!p.ref || !p.version) throw new Error(s.date + ' has a passage without a ref or version'); });
        return s;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }

  return { nextGathering, firstSunday, formatDate, countdown, passageUrl, readSessions };
});
