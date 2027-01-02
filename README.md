# Christian Dance Community Monthly Bible Study

The site for the Little Red Hen Chapter, which meets on the first Sunday of every month at 4 PM Pacific. Live at [monthly-bible-study.vercel.app](https://monthly-bible-study.vercel.app).

The page works out the next first Sunday by itself, using the date in Seattle. **Add to calendar** gives visitors `gatherings.ics`, which repeats every month.

**Prepare for study** (`prepare.html`) opens any passage in the Bible. Visitors read it in context, tap verses to mark them, write notes under four questions, and print a sheet to bring. Notes stay in their browser. A host can add questions and copy a link that opens the same study for everyone. The questions travel in the part of the address after `#`, so nothing is stored on a server.

## Updating it

Everything that changes is in `js/config.js`.

| To | Change |
| --- | --- |
| Point to a new invite | `partifulUrl`, and the same address in `index.html`, which visitors without JavaScript use |
| Add the passages from a gathering | A new entry in `sessions`: the date, then each passage's `ref` and `version`. `text` is optional |
| Add a photo | Put the file in `images/` and add its `src`, `caption` and `alt` to `galleryPhotos` |

Run `npm test` afterwards. It catches a mistyped date, a missing photo and a photo with no description.

If the day or time changes for good, update `js/schedule.js`, `gatherings.ics` and the wording in `index.html`. For a one-time change, use the Partiful invite. The page tells visitors to check it.

## The Bible text

`bible/` holds the [World English Bible](https://worldenglish.bible), which is in the public domain, one file for each book. `tools/build_bible.py` makes the files and says where the source is. Footnotes are left out.

## Run it

It is a static page with no build step.

```sh
npm start            # http://localhost:8000
npm ci
npm test
npx playwright install chromium
npm run test:e2e
```

Set `CHROMIUM_PATH` to use a Chromium you already have. `tools/recolor_little_red_hen.py` made the logo and is not needed to run the site.
