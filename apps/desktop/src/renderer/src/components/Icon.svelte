<script lang="ts" module>
  // Line icons drawn on a 24 × 24 grid with a 2 px stroke (Lucide-style shapes, drawn here so the
  // app needs no icon package). Add a shape here before using a new name.
  const PATHS = {
    home: 'M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z',
    play: 'M7 4v16l13-8z',
    pause: 'M8 5v14M16 5v14',
    list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
    map: 'M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14',
    clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2',
    trend: 'M3 17l6-6 4 4 8-8M14 7h7v7',
    sliders: 'M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0.01M16 4v4M10 10v4M18 16v4',
    bike: 'M5.5 13.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM18.5 13.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM5.5 17 9 9h6l3.5 8M9 9l3 8 3-8M13 6h2',
    run: 'M13 2.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM8 21l3-6 3 3v-5l-4-3-3 4M14 10l3 3h3',
    walk: 'M12 2.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zM10 21l2-7 3 3v4M12 14l-1-5-3 3v3M11 9l4 2',
    gym: 'M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12',
    swim: 'M2 18c2 0 2-1.5 4-1.5s2 1.5 4 1.5 2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5M8 14l4-7 4 3M15 5.5a1.5 1.5 0 1 0 0-.01',
    activity: 'M3 12h4l3-8 4 16 3-8h4',
    heart: 'M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.3 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z',
    zap: 'M13 2 4 14h7l-1 8 9-12h-7z',
    mountain: 'M3 20 9.5 8l4 7 2.5-4 5 9z',
    flame:
      'M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-3.5 2.5-5 .5 2 2 2.5 2.5 2.5C12 8 11 6 12 3z',
    trophy:
      'M8 4h8v5a4 4 0 0 1-8 0zM8 6H4v1a3 3 0 0 0 4 3M16 6h4v1a3 3 0 0 1-4 3M12 13v4M8 21h8M9 17h6',
    calendar: 'M4 6h16v15H4zM4 10h16M8 3v5M16 3v5',
    refresh: 'M21 12a9 9 0 0 1-15.5 6.2M3 12a9 9 0 0 1 15.5-6.2M18 3v4h-4M6 21v-4h4',
    download: 'M12 4v11M7 10l5 5 5-5M4 20h16',
    upload: 'M12 20V9M7 14l5-5 5 5M4 4h16',
    search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4',
    back: 'M15 6l-6 6 6 6',
    chevron: 'M9 6l6 6-6 6',
    close: 'M6 6l12 12M18 6 6 18',
    plus: 'M12 5v14M5 12h14',
    minus: 'M5 12h14',
    check: 'M5 12.5 10 17 19 7',
    trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
    star: 'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z',
    target: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 11.5v1',
    bluetooth: 'M7 7l10 10-5 5V2l5 5L7 17',
    gamepad:
      'M6 8h12a4 4 0 0 1 4 4v1a3 3 0 0 1-5.4 1.8L15 13H9l-1.6 1.8A3 3 0 0 1 2 13v-1a4 4 0 0 1 4-4zM7 10.5v3M5.5 12h3M16 11h.01M18 13h.01',
    world:
      'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9z',
    skip: 'M6 5l9 7-9 7zM18 5v14',
    stop: 'M6 6h12v12H6z',
    edit: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
    file: 'M6 3h8l4 4v14H6zM14 3v4h4',
    folder: 'M3 6h6l2 2h10v11H3z',
    link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
    info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 8h.01',
    alert: 'M12 4 2.5 20h19zM12 10v4M12 17h.01',
    user: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21a8 8 0 0 1 16 0',
    gauge: 'M4 18a8 8 0 1 1 16 0M12 18l4-6',
    layers: 'M12 3 2 8l10 5 10-5zM2 13l10 5 10-5M2 17.5l10 5 10-5',
  } as const

  export type IconName = keyof typeof PATHS
</script>

<script lang="ts">
  let {
    name,
    size = 18,
    label,
    filled = false,
  }: {
    name: IconName
    size?: number | string
    /** Gives the icon a name for screen readers; without it the icon is decoration. */
    label?: string
    /** Fill the shape (play, heart) instead of stroking it. */
    filled?: boolean
  } = $props()
</script>

<svg
  class="icon"
  width={size}
  height={size}
  viewBox="0 0 24 24"
  fill={filled ? 'currentColor' : 'none'}
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
  role={label ? 'img' : undefined}
  aria-label={label}
  aria-hidden={label ? undefined : 'true'}
>
  <path d={PATHS[name]} />
</svg>

<style>
  .icon {
    flex: none;
    display: inline-block;
    vertical-align: middle;
  }
</style>
