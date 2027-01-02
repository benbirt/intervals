# intervals

An interval timer for gym workouts on phones, at https://intervals.benbirt.io. It can be installed and works offline.

A workout is written in the link after `#`:

https://intervals.benbirt.io/#Leg+day;Warm+up+5:00,3x(Ski+1:00,Rest+0:30),Cool+down+2:00

`site/llms.txt` describes the format. `//tools/build` puts it into `index.html` for AI agents and fills in `sw.js` with the offline cache list and version. The app also includes it in the prompt it shares or copies for an AI app.

Workouts are never sent to a server: saved ones stay in local storage, and browsers do not send the `#` fragment of a link to the host. For what the deployed site counts, see [Usage analytics](#usage-analytics).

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

## Usage analytics

The deployed site counts visits with PostHog's EU cloud in cookieless mode, storing nothing in the browser. `benbirt/flip7-scorecard`, pinned in `MODULE.bazel`, provides the `analytics.js` client and the development server. A visit counts only at `intervals.benbirt.io`, and not for automated browsers, Do Not Track or Global Privacy Control, so local runs and forks are not counted. Events go to a PostHog project shared with Ben's other sites, told apart by host.

The events sent are `$pageview` and the four in `site/js/analytics_events.js`:

- `workout_started` and `workout_finished`: `mode`, `minutes`, `steps`
- `workout_saved`: `minutes`, `steps`
- `prompt_sent`: `method`, `change`

Titles, step names and requests to AI apps are never sent. The client removes the page title and everything after `#` from every event because both hold the workout; `//tests:analytics_test` checks this. PostHog adds browser details such as browser, OS, screen size, language, time zone and referrer.

### Dashboard

The "Intervals usage" dashboard in PostHog project 306168 is defined in `posthog/insights.ts` and applied with OpenTofu through `rules_tofu`, using the query builders and module from `benbirt/posthog`. The `Event` type in `insights.ts` is hand-written and must be kept in sync with `site/js/analytics_events.js`.

Locally, `posthog/run.sh` reads keys from KDE Wallet:

```sh
bazel build //posthog           # validate without credentials
posthog/run.sh check-queries    # check queries against PostHog
posthog/run.sh plan             # preview changes
posthog/run.sh apply            # apply changes to PostHog
```

`.github/workflows/posthog.yml` checks queries and plans on pull requests, applies on `main` and checks daily for drift.

State lives in the Cloudflare R2 bucket `intervals-tofu-state`, created by `github/state.tf` in `benbirt/github-infra`. The Cloudflare account token `intervals-tofu` has Object Read & Write on that bucket only; its ID is in `posthog/run.sh` and `.github/workflows/posthog.yml` and changes if the token is replaced. Repository secrets `CLOUDFLARE_API_TOKEN` (the `intervals-tofu` token) and `POSTHOG_API_KEY` are set for both Actions and Dependabot.

## CI and infrastructure

`.github/workflows/ci.yml` tests pull requests and deploys `main` to GitHub Pages. `benbirt/github-infra` holds the repository settings and opens pull requests for Bazel, Bazel module and Node updates. The DNS record is in `infra/` in `benbirt/benbirt.io`.
