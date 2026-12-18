# Cyclotron

**A free, open-source indoor cycling trainer for your desktop: structured ERG workouts, a workout
recommended for today, virtual routes with a simple 3D view, FTP tests and FIT export, without a
subscription.**

Cyclotron connects to a smart trainer and a heart rate strap over Bluetooth and runs your
workouts in ERG mode: the trainer sets the resistance, you pedal. Every day it suggests a workout
that fits your training load and weekly plan, and tells you why.

### [⬇ Download the latest version](https://github.com/wizzlerr/cyclotron/releases/latest)

On the release page, open **Assets** and pick the file for your computer:

| Your computer         | Download                         |
| --------------------- | -------------------------------- |
| Windows 10/11         | `Cyclotron-Setup-<version>.exe`  |
| Mac                   | `Cyclotron-<version>.dmg`        |
| Linux (any distro)    | `Cyclotron-<version>.AppImage`   |
| Ubuntu, Debian, Mint  | `cyclotron_<version>_amd64.deb`  |

Then see [Install](#install) for the first start. No account or sign-up needed.

![Cyclotron: home, workouts, routes, a ride on the Lac d'Annecy loop, progress and history](docs/images/demo.gif)

> **Status: early (v0.3).** It is used for real rides on a Wahoo KICKR CORE 2 on Windows. Other
> FTMS trainers should work but haven't been tested. macOS and Linux builds are produced by CI
> but not yet tried with a trainer. Expect rough edges.

## What Cyclotron is (and isn't)

Cyclotron is **not a replacement for Zwift or MyWhoosh**. There are no other riders, no races, no
group rides, no avatars and no game. It is for riders who don't want to pay for Zwift, don't need
a virtual world or a community, and just want to train: pick a good workout, ride it in ERG, see
the numbers, and keep the history.

That is also why the 3D world is simple and low-poly. On the bike the screen is mostly a set of
indicators (power, heart rate, cadence, what's next), and the world is optional scenery behind
them. Keeping it light means Cyclotron runs smoothly on old laptops and cheap mini PCs, with no
gaming graphics card needed. You can turn the world off completely in Settings.

## Features

- **Recommended workouts**: a pick for today from your fitness, fatigue and form, recent rides,
  how hard workouts felt and your per-type levels, plus an easier and a shorter option. Each pick
  explains itself. Workouts can be generated to fit your level and the time you have.
- **Weekly plan**: hard, easy and long days spread over your training days, with planned vs done
  load and missed days.
- **Trainer control over Bluetooth FTMS**: ERG (target power), resistance mode, free ride,
  automatic reconnect, remembered devices. Trainers with only a Cycling Power service connect
  read-only. Heart rate from a BLE strap or relayed by the trainer.
- **Workouts**: 47 built-in workouts (recovery, endurance, tempo, sweet spot, threshold, VO2max,
  anaerobic) with levels 1–10, filters and favourites, a workout builder, and import of Zwift
  `.zwo` files.
- **Workout player**: pause, skip, intensity ±1/±5 %, countdown beeps (adjustable volume),
  next-step preview, and a live chart of power, target and heart rate.
- **Live metrics**: 3 s/10 s power, zones, average, Normalized Power, IF, TSS, calories, W/kg,
  interval average. You choose which tiles appear.
- **FTP tests**: ramp test (stops itself when you can't hold the target) and 20-minute test. The
  result can update your FTP, and every change is kept in an FTP history.
- **Virtual routes**: 22 built-in routes: climbs such as Alpe d'Huez, Mont Ventoux, Stelvio,
  Galibier, Tourmalet, Gavia, Mortirolo, Zoncolan, Angliru and Sa Calobra, and flat rides such as
  the Afsluitdijk, the Belgian coast, Regent's Park and Lac d'Annecy. You can import your own GPX.
  The trainer follows the grade (scaled by a difficulty setting), speed comes from a physics
  model, and the ride is saved as a virtual ride with GPS. You can also ride a workout on a route.
- **3D world**: an optional low-poly view of the route with terrain, trees, hairpins and gradient
  signs on climbs. Deliberately simple, so it runs on slow computers too.
- **Progress**: fitness/fatigue/form chart, power curve, time in zones per week, FTP estimate,
  and ride details with charts and laps.
- **Zwift Play and Click controllers**: drive the whole app from the handlebars: the D-pad moves a
  highlight, A presses it, + / − change the watts, and the Ride screen shows which button does
  what. Both halves of a Zwift Play connect at once.
- **Garmin Connect** (optional): imports your other activities (runs, rides outside) into your
  training load, and sleep, HRV and resting heart rate into the daily recommendation. Rides go to
  Garmin with one click.
- **Strava** (optional): upload rides by hand or automatically after each ride.
- **intervals.icu** (optional): upload rides, ride the workouts planned on your intervals.icu
  calendar, and use its resting heart rate, HRV and sleep for readiness.
- **Recording and export**: every ride is saved locally and written as a **FIT file** with laps.
  FIT files from other apps can be imported into your history.
- **Safe recording**: if the app or PC crashes mid-ride, you can continue the ride or save what
  was recorded on the next start. A long sleep or freeze pauses the ride instead of skipping
  ahead.
- **Offline and private**: no account and no cloud. Everything stays on your computer in one SQLite
  database; Garmin, Strava and intervals.icu keys are stored encrypted. Settings → Profile →
  Your data exports everything to one backup file, restores it, or deletes it all.
- **Windows, macOS and Linux**. **English and Polish**, automatic updates (Windows and the Linux
  AppImage), a diagnostic report for bug reports, and a
  **simulated trainer** for trying the app without a bike.

![Ride screen with the 3D world on a route](docs/images/ride.png)

![A workout in progress: live tiles, the workout profile and the live power and heart rate chart](docs/images/ride-workout.png)

![Home: today's recommendation and the weekly plan](docs/images/home.png)

![Workout library](docs/images/workouts.png)

![Workout builder with nested repeats and a live profile](docs/images/builder.png)

![Routes](docs/images/routes.png)

![Choosing a workout for a route, with the start point and direction](docs/images/route-picker.png)

![Ride details: power, heart rate, power curve and time in zones](docs/images/ride-detail.png)

![History: rides and Garmin activities, grouped by month](docs/images/history.png)

![Progress: totals, FTP over the year, fitness, fatigue and form](docs/images/progress.png)

## How it compares

|         | Cyclotron                                       | Zwift                          | Auuki                              |
| ------- | ----------------------------------------------- | ------------------------------ | ---------------------------------- |
| Price   | Free, open source                               | Subscription                   | Free, open source                  |
| Runs as | Desktop app (Windows, macOS, Linux)             | Desktop/mobile app             | Web app in the browser             |
| Focus   | Structured training, recommendations, FTP tests | Virtual worlds, racing, social | Structured training in the browser |
| World   | Simple 3D view of real routes                   | Full 3D worlds, other riders   | None                               |

If you prefer a browser app, [Auuki](https://github.com/dvmarinoff/Auuki) is a great project.
Cyclotron is a desktop app instead: it runs fully offline, keeps every ride in a local database,
and is built around structured training and choosing the right workout for the day.

## Install

Download the file for your computer from the
[latest release](https://github.com/wizzlerr/cyclotron/releases/latest) (under **Assets**).

- **Windows 10/11**: run `Cyclotron-Setup-<version>.exe`. The installer is not code-signed yet, so
  SmartScreen warns: choose **More info → Run anyway**. Later versions install themselves on
  restart (Settings → App → Updates).
- **macOS**: open the `.dmg` and drag Cyclotron to Applications. The app is unsigned, so the first
  time you right-click it and choose **Open**. Allow Bluetooth when asked. The app tells you when a
  new version is out; download it from the Releases page.
- **Linux** (x64):
  - **Ubuntu, Debian, Mint**: install the `.deb` (double-click it, or
    `sudo apt install ./cyclotron_<version>_amd64.deb`) and start Cyclotron from the app menu. The
    app tells you when a new version is out.
  - **Any distro**: make the `.AppImage` executable (`chmod +x Cyclotron-*.AppImage`) and run it.
    It updates itself on restart. On Ubuntu 24.04 and later the AppImage may not start because
    of AppArmor; use the `.deb` there.
  - Bluetooth goes through BlueZ, which desktop distros include. If connecting says Bluetooth is
    not available, check `systemctl status bluetooth` and `bluetoothctl power on`. Your data is
    in `~/.config/Cyclotron`.

You need a computer with Bluetooth Low Energy (most laptops; on desktops a USB BLE dongle works).
Keep it within a few metres of the trainer: connecting through walls is slow and unreliable.

## Quick start

1. **Settings → Profile**: enter your FTP (or run an FTP test first), weight and max heart rate.
2. **Settings → Devices**: connect your trainer and strap. Cyclotron remembers
   them and reconnects on its own next time.
3. **Settings → Profile → Training**: your weekly hours, training days and goal, for the plan and the
   recommendations.
4. **Home**: pick how much time you have and press **Ride** on today's workout. Or choose any
   workout in **Workouts**, a route in **Routes**, or **Free ride**.
5. After the ride, the summary shows your laps and stats. The FIT file is in
   `Documents/Cyclotron` (change it in Settings).

### Garmin Connect

Settings → Connections → Garmin Connect: paste a Personal API key (from Garmin's developer portal). Cyclotron then reads
your other activities and daily wellness data every few hours. Wellness signals are used only
when the watch is worn all day. To send a ride to Garmin, press **Send to Garmin** in the ride
summary: it opens Garmin's import page and the FIT file.

### Strava

Strava needs your own API application: create one at
[strava.com/settings/api](https://www.strava.com/settings/api) with `localhost` as the
authorization callback domain, then paste its Client ID and Client Secret in Settings → Connections → Strava and
press **Connect**. Rides can then be uploaded from the summary, or automatically.

### intervals.icu

Settings → Connections → intervals.icu: paste the API key from intervals.icu → Settings →
Developer Settings. Rides can then be uploaded from the summary, or automatically. A ride of a
planned workout is matched to it on your calendar.

How it works with Cyclotron's own recommendations:

- A ride planned for **today** on intervals.icu becomes the Today recommendation, with easier and
  shorter options. Only your readiness can suggest rest that day; Cyclotron's training days and
  weekly hours don't.
- On days with nothing planned, and once you've ridden the planned workout, Cyclotron recommends as
  usual. Planned runs, strength and other sports don't count.
- The "This week" card always shows Cyclotron's own plan.
- Resting heart rate, HRV and sleep from intervals.icu count toward readiness, together with
  Garmin's if it's connected.
- FTP is never synced automatically: the intervals.icu card shows both and copies it either way.

### Zwift controllers

Settings → Devices → Controllers → **Add controller…**, then pick the controller in the list. A Zwift Play is
two devices with the same name: add both. Each one is shown with the last 4 characters of its
address (for example "Zwift Play 0523"), and the card has a tester that shows every press.
Don't pick your trainer: the KICKR CORE 2 also offers the Zwift service, and Cyclotron refuses it.

| Button                                  | Does                                                              |
| --------------------------------------- | ----------------------------------------------------------------- |
| D-pad                                   | Moves the highlight between tabs, buttons and settings            |
| A                                       | Presses the highlighted item                                      |
| B                                       | Closes a dialog or clears the highlight                           |
| + / − (side buttons, Click, paddles)    | ERG ±10 W, workout intensity ±1 %, resistance ±5 %                |
| Ride screen, nothing highlighted: A     | Start, pause, resume                                              |
| Ride screen, nothing highlighted: B     | ERG on/off in a free ride                                         |
| Ride screen: Y / Z                      | Mute the beeps / show or hide the 3D world                        |

On the Ride screen the highlight fades after 5 seconds, so A goes back to start/pause, and each
control shows its button as a coloured badge.

### Problems?

Settings → App → Problem? saves a diagnostic report (app log and Bluetooth trace, no keys or tokens)
that you can attach to a [GitHub issue](https://github.com/wizzlerr/cyclotron/issues).

## Supported hardware

| Device                        | Status                                                               |
| ----------------------------- | -------------------------------------------------------------------- |
| Wahoo KICKR CORE 2            | Tested (FTMS, firmware 3.5.11): ERG, resistance, grade               |
| Other FTMS smart trainers     | Should work (Tacx, Elite, Saris, Wahoo, …); reports welcome          |
| Cycling Power only (CPS)      | Read-only: power, cadence and speed, no control                      |
| BLE heart rate straps         | Standard Heart Rate service (tested with a Polar H10)                |
| Zwift Play / Ride / Click     | Zwift Play (both halves) and Click tested; Ride from the protocol    |
| ANT+ only devices             | Not supported                                                        |

## Build from source

Requirements: [Node.js](https://nodejs.org/) 24+ and [pnpm](https://pnpm.io/) 12+.

```sh
pnpm install
pnpm dev          # run the app with hot reload
pnpm test         # unit tests (Vitest)
pnpm typecheck
pnpm lint
pnpm dist         # Windows installer → apps/desktop/dist/
pnpm --filter @cyclotron/desktop dist:mac     # macOS .dmg (run on a Mac)
pnpm --filter @cyclotron/desktop dist:linux   # Linux AppImage + .deb (run on Linux)
```

### Releasing

Work happens on `development`, which is merged into `master` for a release. Write changes under
`## Unreleased` in [CHANGELOG.md](CHANGELOG.md) as you go, then on `master`:

```sh
pnpm release patch            # or minor / major / an exact version like 1.0.0
pnpm release minor --dry-run  # checks and shows what would happen, changes nothing
```

`scripts/release.mjs` bumps the version in `apps/desktop/package.json`, dates the Unreleased
section, commits "Release vX.Y.Z", tags it and pushes `master` and the tag together, then merges
`master` back into `development`. It stops before changing anything if you're not on `master`,
have uncommitted changes, are behind GitHub, the tag exists or the release notes are empty
(`--no-push` keeps everything local).

The tag starts GitHub Actions (`.github/workflows/release.yml`), which builds the Windows,
macOS and Linux installers into a draft release with the CHANGELOG notes; publish the draft when it's ready.
Code signing switches on when the signing secrets are set.

## Project layout

```
packages/core     Pure TypeScript: BLE parsing, workout model and player, training math,
                  recommendations, weekly plan, routes and world geometry, FIT encoding
                  and decoding. No I/O, fully unit-tested.
apps/desktop      Electron + Svelte 5 app (electron-vite). Main process: SQLite, files,
                  Bluetooth device picker, Garmin, Strava, updates. Renderer: UI, trainer
                  control, recording, 3D world (Three.js).
```

The design and its decisions (with the alternatives that were rejected) are in
[DESIGN.md](DESIGN.md). The roadmap with task IDs is in [BACKLOG.md](BACKLOG.md).

## Roadmap

- **Mac and Linux testing with a trainer**, and signed builds for Windows and macOS.
- **Self-hosted sync server** and **cloud-folder sync** between computers: planned, built when
  there is demand.

## Route data

The built-in routes are generated by `scripts/build-routes.mjs` from open data: road geometry ©
[OpenStreetMap](https://www.openstreetmap.org/copyright) contributors (ODbL 1.0), routed with
[OSRM](https://project-osrm.org/), and elevation from EU-DEM v1.1 via
[OpenTopoData](https://www.opentopodata.org/), produced using Copernicus data and information
funded by the European Union.

## Contributing

Issues and pull requests are welcome; see [CONTRIBUTING.md](CONTRIBUTING.md) for what a pull
request needs and what the review checks. Please open pull requests against `development`, and add a
line under `## Unreleased` in CHANGELOG.md for anything a rider would notice. Trainer and
controller compatibility reports (model, firmware, what worked) are especially useful. Before
sending code:

```sh
pnpm test && pnpm typecheck && pnpm lint && pnpm format:check
```

Keep `packages/core` free of I/O and covered by tests. User-facing text goes in both English and
Polish (`apps/desktop/src/renderer/src/i18n/messages/`).

## Disclaimer

Cyclotron is an independent project, not affiliated with Zwift, Wahoo, Garmin, Strava or any other
company named here. Their names are trademarks of their owners. Ride safely and within your limits.

## License

[GNU Affero General Public License v3.0](LICENSE) or later. You may use, change and share
Cyclotron as long as the source of your version stays available under the same license.
