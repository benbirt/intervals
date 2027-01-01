# intervals

This repository will become an interval timer for gym workouts on phones, at https://intervals.benbirt.io. For now the site is only a test page that finds out which audio a phone keeps playing while locked; the timer will replace it.

The page plays a 2, 10 or 45 minute workout of spoken steps and countdown beeps through either an `<audio>` element or Web Audio. It can also try the browser's live speech (`speechSynthesis`) halfway through each step. The log records audio drift, late page timers and live speech results in local storage, with a copy button. Nothing is sent anywhere.

## Layout

The site uses plain HTML, CSS and JavaScript modules, with no bundler. Modules in `site/js/`:

- `track.js` builds the steps and the audio as one block of samples.
- `players.js` implements the two playback modes.
- `app.js` runs the page.

## Commands

```sh
bazel test //...
bazel run //:serve        # http://localhost:8080/
bazel build //:public     # site as deployed, in bazel-bin/public
bazel run //tools:format
bazel run //tools:lint
```

## CI and infrastructure

`.github/workflows/ci.yml` tests pull requests and deploys `main` to GitHub Pages. `benbirt/github-infra` holds the repository settings and opens pull requests for Bazel, Bazel module and Node updates. The DNS record is in `infra/` in `benbirt/benbirt.io`.

## Voice clips

`site/clips/*.mp3` were generated with Piper 1.8.0 and its `en_GB` alba medium voice, trained on [University of Edinburgh data](https://datashare.ed.ac.uk/handle/10283/3270) under CC BY 4.0.
