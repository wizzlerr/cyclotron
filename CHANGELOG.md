# Changelog

## Unreleased

## 0.9.1 (2026-12-18)

**New**

- Home fits the window without scrolling: today's pick on the left (choices and reasons beside
  the workouts), this week's plan on the right. On 4K screens it scales up, on a 13" MacBook it
  scales down to fit.
- 12 new flat and rolling routes: Longchamp, Bois de Vincennes and the Vallée de Chevreuse
  (Paris); the Amstel, Waterland, the Oosterschelde barrier and the South Limburg hills
  (Netherlands); Richmond Park and the Thames Valley (London); Bruges – Sluis, the Leie and the
  Flemish Ardennes (Belgium).
- Effort on the Today card: seven steps from "Much easier" to "Much harder" than your level for
  the type, or type a workout level (1–10). Your form still picks the type and can still suggest
  rest.
- A new look: darker, calmer screens with one bright accent, new fonts and icons, stat tiles on
  Home, History, Progress and the ride pages. Your Ride screen layout and its colours stay as
  they were.
- History shows your Garmin activities too, grouped by month, with a sport filter and search.
  Garmin rides you didn't record in Cyclotron come in as full rides (power curve, FTP, levels)
  from their original files; runs, walks and gym sessions show as simple entries. Settings →
  Garmin has "Import all history" to pull every activity once.
- Progress has much more: totals against the period before, FTP over the year, a training
  calendar with your streak, new power bests, records, aerobic efficiency and drift, and hours
  by sport.

**Fixed**

- Flat routes no longer show an average grade of "-0.0 %".
- The FTP estimate no longer reads low when you ride intervals: it now uses every best effort
  from 3 minutes up instead of only the best 20 minutes, and it never suggests lowering your
  FTP (it suggests a test instead).
- Both halves of a Zwift Click v2 can be connected at once: the second used to replace the first,
  because the controller's address was lost and both halves have the same name. Controllers are
  now told apart by address.
- Settings → Controllers shows each unit's state: connected or reconnecting, battery, presses
  received, and a warning when a unit sends status but no presses (newer Click v2 firmware can
  stop sending presses).
- Remembered devices (trainer, heart-rate strap, controllers) connect by themselves when the app
  starts, and a controller that fell asleep reconnects by itself when you wake it.
- Controllers are disconnected cleanly when you disconnect them or close the app.
- A press on one Click v2 half no longer counts on the other half too (Windows can deliver one
  unit's notifications to both).
- A controller that reports on its own and then goes quiet for 30 s is reconnected, even when
  Windows doesn't report the drop.
- Outside the Ride screen, Y and Z step through the buttons and A starts the highlight, so a
  controller without a D-pad (a Click v2's right half) can get around the app.
- The device picker hides unnamed and "Unknown or Unsupported Device" entries by default.
- "Save diagnostic report" works again (it failed silently), and the report now lists the
  connected controllers.

## 0.8.0 (2026-11-26)

**Fixed**

- Zwift Click connections are back to how they were up to v0.6.1: the keep-alive added in
  v0.7.0 (RideOn re-sent every 3 s) is removed, since it made the connection worse. A Click that
  sleeps still reconnects when you press a button.

**Changed**

- The whole Ride screen is now editable, not just the number tiles: the workout profile, live
  chart, route profile, route map and virtual world are panels you can move, resize, lock, remove
  and add back ("Add a chart or panel…"). Your current tiles are kept and the panels are put
  under them, as before. The screen still fits the window.
- The layout editor has its own tab, Settings → Ride screen, with the tile settings beside the
  tiles. Tiles show sample numbers while you edit, so you can see how they will look before a
  ride.
- Tiles keep their place on a grid and close up any gaps. Dropping a tile on another swaps them;
  dragging one down moves the tiles below up into its place.

**Added**

- Target cadence as a tile value: the cadence of the current workout step (when the step has
  one), e.g. "88 / 95 rpm". The default cadence tile shows it.
- "Colour by how close you are to the target": a tile showing power or cadence tints green on
  target, amber when near and red when off, fading between them (on by default for the cadence
  tile).
- Tile names are centred under their numbers, and numbers keep a fixed width (three digits for
  watts, H:MM:SS for ride times), so they no longer jump left and right or change size as digits
  come and go.
- Lock a tile (the padlock on the tile, or "Locked in place") so nothing moves it while you
  rearrange the others.
- A tile can show as many numbers as you like (up to 12), each in its own colour, and the numbers
  can be reordered.
- Left, centre or right alignment per tile.
- Workout step texts as tile values: the step now ("Steady 80 % · 3/8"), its target ("80 %"), the
  repeat ("3/8") and the next step, each with its own colour and sized by the tile.
- Chart panels have their own look: background, text colour and size, axes, axis titles, FTP
  line, legend, and the "Next in …" line under the workout profile (show/hide, colour, size).
- Optional tile animation: numbers roll to the new value, numbers pulse when they change, or the
  tile glows in its zone colour (off when the system asks for reduced motion).
- "Simulate ride" in the layout editor plays a made-up interval workout through your tiles, charts
  and route (1×, 5× or 20× speed); "As on the bike" hides the editing marks.

## 0.7.0 (2026-11-18)

**Added**

- Edit the Ride screen tiles: "Edit layout" on the Ride screen lets you drag tiles around, resize
  them from the corner, and click one to choose up to three numbers (any power, heart rate,
  cadence, speed, time, ride total or route number), its background and number colours. Your
  current tiles are kept. The same editor is in Settings → Ride, so no trainer or ride is needed.

**Fixed**

- A workout on a point-to-point route that outlasts the route no longer jumps you back to the
  start: you turn round at the end and ride the road back, with the grade reversed. The virtual
  world's gradient signs show the climbs in the direction you're riding.
- Zwift Click v2 / Ride controllers no longer disconnect after about a minute without presses
  (the app now keeps them awake, like Zwift does).

**Changed**

- Recommended workouts catch up with you faster: your first few workouts of each type set your
  level, "felt easy" raises it clearly, and a long break lowers it by at most two levels. Free
  rides, route rides and imported rides (e.g. Zwift workouts) now count for your levels too,
  going back a year. Import your old Zwift or MyWhoosh FIT files in History to get picks that
  match what you rode there. When no library workout is within half a level of yours, a
  workout is made to measure.
- Workouts you import or build are typed by their main work: three sweet spot blocks with a few
  short surges are sweet spot, not anaerobic.
- Imported rides keep their laps.
- Settings → Controllers shows each connected controller's Bluetooth address, and the device
  picker hides controllers that are already connected, so the second Click is easier to find.

## 0.6.1 (2026-11-10)

**Changed**

- "Send rides as a Garmin device": the Garmin copy is now saved with every ride as
  `<ride>_garmin.fit` next to the FIT file (no `garmin` folder), and "Send to Garmin" selects it.

## 0.6.0 (2026-11-02)

**Changed**

- Ride buttons moved to the side bar: big and always in the same place. Start / Resume are
  green, Skip yellow, End red. Intensity, World and Mute are there too, and they stay while you
  look at another screen mid-ride.
- Pick what each Zwift controller button does on the Ride screen (Settings → Devices →
  Controllers): start/pause, skip, end (press twice), + / −, ERG, mute, world or nothing.
- Combined ride tiles: power / target, average power | NP, and one time tile with the interval
  time left (blue), elapsed and total. Your tile choice is moved over automatically.
- Louder beeps.

**Fixed**

- Zwift Click v2: the − button raised the power instead of lowering it. Controller buttons now
  follow Zwift: the left side is −, the right side +.
- Controller + / − in a workout now moves the target by exactly 1 W per press (it was 1 %, so
  1 or 2 W depending on rounding).

## 0.5.0 (2026-11-02)

**New**

- Settings → Connections → Garmin: "Send rides as a Garmin device" (off by default). Garmin
  Connect gives training load only to rides from Garmin devices or partner apps; with this on,
  "Send to Garmin" hands over a copy of the FIT file that says Garmin Edge 830, with training
  effect fields, in a `garmin` folder next to the ride's file. Garmin then works out the ride's
  exercise load and counts it in short-term load. Sending a ride again doesn't hit "already
  uploaded" (delete the old one in Connect first).
- **Pick the workout type on the Today card**: Auto (the app decides) or any type, e.g. what your
  running watch suggests when you ride instead of a run. Your form still sets how hard it is.
  Time can now be any number of minutes (say 23 or 51), and easy rides fill that time exactly.
- **Variants of the recommended workout**: up to five ways to ride the same thing (e.g. 3×6 min,
  2×8 min, 1×12 min at threshold), about equally hard, as buttons on the Today card. Workouts
  made for you also rotate: intervals you rode in the last two weeks give way to a different set.
- **intervals.icu**: connect with your API key (Settings → Connections). Send rides to intervals.icu
  by hand or automatically, and ride the workouts planned on your intervals.icu calendar from the
  new "Planned on intervals.icu" card on Home. Rides of a planned workout are matched to it.
  A workout planned for today becomes the Today recommendation (with easier and shorter options),
  resting heart rate, HRV and sleep from intervals.icu count toward readiness, and the card shows
  when the FTP differs between the two, with a button to copy it either way.
- **Settings in tabs**: Devices, Profile, Ride, Connections and App, instead of one long page.
  Links such as "Devices" on the Ride screen open the right tab.
- **Your data** (Settings → Profile): export everything to one backup file, import it (on this or
  another computer), or delete all data. Service keys aren't in the backup; FIT files are never
  deleted.

## 0.4.0 (2026-10-23)

Cyclotron now runs on Linux too: Windows, macOS and Linux installers are on the release page.

**New**

- **Linux** (x64): an AppImage for any distro, which updates itself on restart, and a `.deb` for
  Ubuntu, Debian and Mint. Bluetooth goes through BlueZ.

**Fixed**

- Connecting a device with Bluetooth turned off (or no adapter) now says Bluetooth isn't
  available, instead of silently doing nothing.

**Docs**

- The README has a download link at the top with a table of which file to pick, and explains
  what Cyclotron is and isn't: a training app, not a Zwift or MyWhoosh replacement.

**Known limits**

- Linux and macOS builds haven't been tried with a trainer yet; reports are welcome.
- On Ubuntu 24.04 and later the AppImage may not start (AppArmor): use the `.deb`.
- The installers aren't code-signed: Windows SmartScreen warns, choose More info → Run anyway.

## 0.3.0 (2026-10-23)

The first installer on the Releases page. Windows 10/11, tested on a Wahoo KICKR CORE 2. The
macOS build is included but untested.

**Training**

- Structured ERG workouts: 47 built-in workouts with levels 1–10, a workout builder and Zwift
  `.zwo` import.
- A recommended workout for today, from your fitness, fatigue and form, recent rides and how
  hard workouts felt, with an explanation, plus an easier and a shorter option.
- A weekly plan over your training days, with planned vs done load.
- FTP ramp test and 20-minute test, with FTP history.

**Riding**

- Trainer control over Bluetooth FTMS: ERG, resistance mode, free ride, grade on routes;
  automatic reconnect. Trainers with only a Cycling Power service connect read-only.
- Heart rate from a BLE strap or relayed by the trainer.
- 22 built-in routes (Alpe d'Huez, Mont Ventoux, Stelvio, flat loops…) and GPX import; rides
  are saved as virtual rides with GPS.
- An optional low-poly 3D view of the route.
- Zwift Play and Click controllers: drive the whole app from the handlebars.
- Live metrics (power, NP, IF, TSS, zones, calories), a live chart and countdown beeps.
- Start a route anywhere and ride it in reverse: pick the direction and the start kilometre (or
  click the profile or the route map) before riding. The map shows where you start and which way
  you go. A loop started part-way goes all the way round.

**After the ride**

- Every ride saved locally and as a FIT file; crashed or interrupted rides can be continued.
- History, ride details and a Progress screen (fitness/fatigue/form, power curve, zones).
- Garmin Connect (your own Personal API key): other activities and wellness feed the
  recommendations; "Send to Garmin" uploads a ride.
- Strava upload with your own API app, by hand or automatically.

**App**

- English and Polish.
- Automatic updates on Windows (Settings → About).
- Diagnostic report for bug reports (Settings → Problem?).

**Known limits**

- The installer isn't code-signed: Windows SmartScreen warns, choose More info → Run anyway.
- Only the KICKR CORE 2 has been tested; reports from other FTMS trainers are welcome.
- macOS build not tested
