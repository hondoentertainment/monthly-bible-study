/**
 * Edit these values for your ministry — no build step required.
 */
window.MONTHLY_BIBLE_STUDY_CONFIG = {
  /** Your Partiful event or profile link */
  partifulUrl: 'https://partiful.com/e/69cSAoPoO7TdA2RClIDq?',
  /**
   * Study passages, in any order. Add one entry after each gathering.
   * `text` is optional: without it the page links to the passage instead.
   */
  sessions: [
    {
      date: '2026-05-03',
      passages: [
        {
          ref: '1 Thessalonians 5:11',
          version: 'NIV',
          text: 'Therefore encourage one another and build each other up, just as in fact you are doing.',
        },
        {
          ref: 'Ephesians 4:29',
          version: 'NIV',
          text: 'Do not let any unwholesome talk come out of your mouths, but only what is helpful for building others up according to their needs, that it may benefit those who listen.',
        },
      ],
    },
  ],
  /** Photo gallery: local images bundled under /images/. */
  galleryPhotos: [
    {
      src: 'images/green-lake-community-01.png',
      caption: 'Community gathering at Green Lake',
      alt: 'Large group smiles together outdoors on grass at Green Lake Park, sunny day with lake and trees in the background.',
    },
    {
      src: 'images/green-lake-community-02.png',
      caption: 'Green Lake picnic & fellowship',
      alt: 'Friends gathered on blankets in the shade near Green Lake, relaxing and catching up.',
    },
  ],
};
