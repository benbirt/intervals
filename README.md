# intervals

An interval timer for gym workouts on phones, at https://intervals.benbirt.io. It can be installed and works offline.

A workout is written in the link after `#`:

https://intervals.benbirt.io/#Leg+day;Warm+up+5:00,3x(Ski+1:00,Rest+0:30),Cool+down+2:00

`site/llms.txt` describes the format. `//tools/build` puts it into `index.html` for AI agents and fills in `sw.js` with the offline cache list and version. The app also includes it in the prompt it shares or copies for an AI app.

Saved workouts stay in local storage. Nothing is sent to a server and there are no analytics; browsers do not send the `#` fragment of a link to the host.

## Playback and audio

The app has two playback modes because of what Chrome on Android allows, tested on a Pixel in January 2027:

- "Screen on" uses Web Audio (`site/js/players.js`). It plays over other apps' music, but Android silences Web Audio when the phone is locked, so this mode holds a screen wake lock.
- "Pocket" plays one MP3 file through an `<audio>` element. It keeps playing while locked, but stops other apps' music.

Browser speech (`speechSynthesis`) fails when locked, so `site/sounds/` holds recorded clips for the 220 common step names in `site/js/exercises.js`. Other names use `speechSynthesis` in Screen on and only beep in Pocket, except that Pocket drops a leading or trailing count or distance before matching ("10 push-ups" says "Push ups").

`site/js/track.js` assembles the Pocket MP3 in the browser by copying frames. Every file in `site/sounds/` must be encoded as `//tools/sounds` does; `//tests:track_test` checks this.

To record the clips again after editing `site/js/exercises.js`:

```sh
nix shell nixpkgs#piper-tts nixpkgs#ffmpeg --command bazel run //tools/sounds -- <voice>.onnx
```

The clips use Piper's `en_GB` alba medium voice, trained on [University of Edinburgh data](https://datashare.ed.ac.uk/handle/10283/3270) under CC BY 4.0.

## Development

The site uses plain HTML, CSS and JavaScript modules in `site/`, with no bundler.

```sh
bazel test //...
bazel run //:serve        # http://localhost:8080/
bazel build //:public     # site as deployed, in bazel-bin/public
bazel run //tools:format
bazel run //tools:lint
```

## CI and infrastructure

`.github/workflows/ci.yml` tests pull requests and deploys `main` to GitHub Pages. `benbirt/github-infra` holds the repository settings and opens pull requests for Bazel, Bazel module and Node updates. The DNS record is in `infra/` in `benbirt/benbirt.io`.
