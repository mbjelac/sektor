---
name: draw-building
description: Load SGL (Sektor Graphics Language), the Sektor shape DSL (bodies, height, placement, colors, animation) into context for drawing in the scratch file. Use when asked to draw, add, move, recolor or animate 3D objects — buildings, pyramids, rings of spheres, grids of cubes — in the scratch_sektor.txt DSL. Also use when asked to add or change a building's construction (0.construction.sgl and its duration in buildings.md).
---

# draw-building

Knowledge only. Invoking this skill loads the DSL below into context and **changes nothing** —
it does not read, write or otherwise touch the scratch file. Wait for the user's actual drawing
instruction.

## SGL — Sektor Graphics Language

The DSL described here is called **SGL**, short for **Sektor Graphics Language**. Wherever "SGL"
appears — the `.sgl` files under `frontend/src/assets/` (e.g. the buildings in `buildings/<Name>/`,
the terrain elevation pieces), or the code blocks under the `## Render` headings in
`frontend/src/assets/terrain.md` — it means this language, and everything below applies to it.

### Generators

Before writing a new script to generate SGL, check `tools/sgl/generator/` — reuse or extend what
is there.

- `tools/sgl/generator/terrain/middle_elevations.py` — writes
  `../../../frontend/src/assets/terrain/temperate/elevations/forested/middle/<edge><variant>.sgl` (edge = e/n/s/w,
  variant = 0–9): for each, a whole grassy rocky outcrop with rocks piled up towards that edge,
  of which only the triangle facing that edge is kept. Fixed seed; rerunning reproduces the files.
- `tools/sgl/generator/terrain/forests.py` — writes
  `../../../frontend/src/assets/terrain/temperate/forests/<variant>.sgl` (variant = 0–9): each a
  dense forest of 178 `sph` trees on the ground (`t` z=0), centres anywhere from −50 to 50.
  One seed for all variants, so rerunning reproduces every file and adding variants keeps the
  existing ones. How it works and what to tune:
  - Tree size and colour come from `outcrop.tree_size()` / `random_tree_color()` (the same trees
    as on the elevations), each dimension grown by `SIZE_INCREASE` (2) — width 6–10, height 7–11.
  - **Touching is the point**: neighbouring crowns touch or overlap a little; a gap between
    neighbours is the exception. There is no minimum-clearance rule.
  - Placement is best-candidate: each tree tries `CANDIDATES` (12) random spots and takes the one
    with the most `room` — the gap to the nearest crown, negative when overlapping. That spreads
    trees evenly without a grid.
  - The square's edge counts as a neighbouring crown (`edge_room` = distance to edge − radius);
    without it trees pile up in the free space along the edge.
  - Density: `TREES` is sized to the area — 178 fills 100×100 so ~98% of trees touch a neighbour,
    with at most ~1.5 gap and ~5 overlap. Scale it with the area (`TREES ∝ (2·SQUARE_REACH)²`)
    when the reach changes, or gaps appear.
  - Check a result by measuring each tree's nearest-neighbour gap (touching count, largest
    gap/overlap), trees centred within 3 of an edge (~12% expected), and duplicate positions.
- `tools/sgl/generator/terrain/tropical_elevations.py` — rewrites every
  `frontend/src/assets/terrain/tropical/elevations/forested/<edge|middle>/*.sgl` from the temperate file of
  the same name: `pri5` rocks become `sph` boulders (same `s`/`t`/`r`, colour ×0.6), trees grow
  ×1.5 with colours from #3dbf00–#51ff00, and roof trees (`t` z ≥ 1) are reset onto the highest
  boulder top under them (looking at all four files of the variant), sunk 15% of their height.
  Fixed seed; rerunning reproduces the files.
- `tools/sgl/generator/terrain/polar_forests.py` — rewrites every
  `frontend/src/assets/terrain/polar/forests/<variant>.sgl` from the temperate forest of the same
  name: each tree keeps its place and width; heights 7–11 map linearly onto 10–20 (tallest twice
  the shortest), colours from #005727–#629e7d. Fixed seed; rerunning reproduces the files.
- `tools/sgl/generator/terrain/polar_elevations.py` — rewrites every
  `frontend/src/assets/terrain/polar/elevations/forested/<edge|middle>/*.sgl` from the temperate file of
  the same name: `pri5` rocks grow ×1.5–2 in height (base `t` unchanged), colour ×0.85, and each
  gets a white, `sh(90)` shiny `pri5` snow cap (2 high, 1 wider, 0.2 above the top) turned with the rock via
  `ro(0,0,−((h−2)/2+0.2))`. Half the trees are dropped, the rest narrowed ×0.6 (height kept),
  coloured #003b23–#00cc7a; roof trees are lifted onto the highest new roof under them, and
  ground trees now inside a rock are dropped. Fixed seed; rerunning reproduces the files.
- `tools/sgl/generator/terrain/desert_elevations.py` — rewrites every
  `frontend/src/assets/terrain/desert/elevations/<edge|middle>/*.sgl` from the temperate file of
  the same name: `pri5` rocks become `pyr7 f(50)` frusta, narrowed ×0.7 in `s` x and y,
  topping out at ×2 the rock's height (`s` z ×4 for the cut; `t` and `r` unchanged), colours random
  from #d1a56b–#e0b696. Half as many trees (picked from those that still have a frustum top or free
  ground under them), half the size, colours #cdd99e–#97b061; roof trees are set onto the flat top,
  and 70% of the ground trees are moved onto a random clear spot on the top of the nearest rock of
  their own file (staying on the ground when no top has room). Fixed seed; rerunning reproduces the files.
- `tools/sgl/generator/terrain/elevation_covers.py` — works **in place** on
  `frontend/src/assets/terrain/<polar|temperate|tropical>/elevations/<forested|grasslands>/<edge|middle>/*.sgl`;
  each run changes what the last one wrote. The current forested files are the original trees
  doubled twice (run `forested` twice, ×4); the grasslands ones ran `grasslands` once. `forested` doubles the trees: each gets a new tree of
  its size next to it (0.7–1.1× the two radii away, never closer than 0.5×, colour of another tree
  of the file), on the same kind of spot — open ground at the same `t` z, or a roof (pri5 roof or
  tropical boulder top) at the same height above it — and inside the file's own triangle
  (n: y ≤ −|x|, s: y ≥ |x|, e: x ≥ |y|, w: x ≤ −|y|). `grasslands` keeps each tree with chance ½.
  Rocks (pri5 without `sh(`, tropical `sph` with `r(`) are never touched. The other elevation
  generators above write/read the `forested` folders, which since then hold the doubled trees —
  rerunning them means re-copying to `grasslands` and rerunning this script.
- `tools/sgl/generator/terrain/outcrop.py` — shared helpers: random core rocks, rock palette,
  tree sizes and colours, pri5 rock geometry, placing trees on rock roofs.
- `tools/sgl/generator/park/park.py` — **the template for any park**. Prints one park (or writes
  it with `--out=<file>`); `--seed` gives another layout. Without `--pond` it is a park without
  ponds: only the ground `pri4 s(142,142,0.1) t(0,0,0) c(#5bbf5a)` and the trees. Each
  `--pond=x,y,ring_width,ring_depth[,water_width,water_depth]` adds one; the template's two are
  `--pond=-21,-25,43,43,40,40 --pond=18,13,60,70`. What it draws:
  - A pond is a green ring `cyl s(ring,0.12) h(60) c(#5bbf5a)` around a blue disc
    `cyl s(water,0.11) c(#61adff)` (water defaults to ring − 2), so the water shows only through
    the ring's hollow (0.6 × the ring).
  - Ripples: 4 per pond, `tor s(1.5,1.5,7.5) t(…,0.111) h(100) c(#ffffffff) sh(100)` with matching
    `as1(g,g,0,grow,5000,start)` and `acg1(#ffffff00,grow,5000,start)`, so a ring grows and fades
    out at once, then stays away 5 s. A `tor` is 4/3 of its `s` across, so a ripple d across is
    `s(0.75·d)` and its growth g is 0.75 × the growth in diameter; `s` height 7.5 stands the tube
    0.1 high. Random spots in the hollow, at least ¼ of its narrower width
    apart. Each ring grows only as far as its spot allows, stopping 0.5 inside the hollow's edge,
    because the ring (top 0.211) stands higher than the bank (0.12). Grow time is 3 s for a hollow
    under 30 wide and 4 s otherwise. Starts are random in 0–7 s, at least 0.7 s apart, and all
    rings on a pond share one cycle.
  - Trees: 96 `sph s(w,w,h) t(x,y,0)`, widths 3–5, heights w…2w, colours `#xxGGxx` (G 6d–f2, red
    and blue 0.13–0.2 × G). 84 stand in 14 groves (centres ≥ 17 apart, reach 7–11, crown gaps
    0.3–1.5) and 12 stand alone (≥ 6 from any other tree). No crown reaches into a pond's hollow;
    standing on its green ring is fine.
  - Every search has a limit, so a park takes well under a second: when ponds leave too little
    dry ground, it says on stderr that fewer groves or trees fit instead of searching forever.
- `tools/sgl/generator/park/park_constructions.py` — writes `<X>.construction.sgl` next to every
  park variant `<X>.sgl`: the same park, with its trees (`sph` lines) dealt at random into 10
  groups, group g getting `ashow(200·g,2000)`. Seeded by the variant number; rerun it after
  regenerating or editing any park.

- `tools/sgl/generator/agriplot/agriplot.py` — writes Agriplot variants `1`–`9` (`<n>.sgl` and
  `<n>.construction.sgl`); the hand-made `0` is left alone, and the script's layout reproduces it
  exactly. The 9 crop sections of 0.sgl each get a shade of `#1c750b` (only lightness varies, 9
  levels 15–35% dealt at random), and 2–5 random sections are rows of `s(4)` spheres instead of
  half-sunk cylinders. Constructions raise each section 2.05 at its fixed start (last 1800, so
  `duration=2200` fits all). Seeded by the variant number; rerunning reproduces the files.
- `tools/sgl/generator/composter/composter.py` — writes Composter variants `1`–`9` (`<n>.sgl`);
  `0` is left alone. A 3×3 grid of cells (centres at −31.5, 0, 31.5): one random cell holds the
  silo (Fertilizatron's small one, green band under the dome, green `#0dc200` `pri3` panel facing east), the
  others are sections of 6 half-sunk rows 30 long, 5 apart, north-south or east-west at random.
  3 random sections are blue `#2f80d8` pipes 4.6 across with `#2569b5` rings 5.2×0.6 every 5; the
  rest are rows 4 across, dark brown or dark gray, each with a yellow `pri4 s(4,4,2.5)` box 1.2 to
  a random side, standing on the floor, gliding end to end in 16 s, waiting 3 s, and back
  (`at(…,16000,3000,−lead)`), stopping 2.5 short of the row's ends. A **negative `at` start** runs
  the glide ahead by that much, so each box begins at a random point of its trip (`lead` random in
  0–38000, the whole cycle). Seeded by the variant number.
- `tools/sgl/generator/composter/composter_constructions.py` — writes `<n>.construction.sgl` next
  to every Composter variant (0–9) from its `<n>.sgl`; all starts at 0. The silo rises as on
  Fertilizatron (hollow cylinder only, base and scaffolding from the start; dome, band, panel
  left out); brown-gray sections lie 2.5 lower and rise in 640 ms, 340 ms apart in random order (boxes
  left out); each blue pipe is split into 6 cylinders 5 long, ring centre to ring centre, each
  shown with the ring at its far end, 400 ms apart along the row, all rows together; all done at
  2000, 1 s after the silo. `duration=2200`. Seeded by the variant number; rerun it after `composter.py` or any edit.
- `tools/sgl/generator/foodprocessor/foodprocessor.py` — writes FoodProcessor variants `1`–`9`
  (`<n>.sgl` and `<n>.construction.sgl`); `0` is left alone. The 4×4 modules of 0.sgl are dealt
  to random cells (3 silos, 3 chimney modules, 10 tanks with 0.sgl's greens shuffled); a silo on
  the edge turns its `pri3` panel outward (`r(a,45,90)`, a = 0 east, 90 south, 180 west, 270
  north, offset 4.575 that way), elsewhere a random side; chimney heights 20/15/11 go to random
  slots with their own steam. The thick blue pipes stay where 0.sgl has them. 40–50 sand boxes
  anywhere off the module bases, not on a pipe footprint or another box (0.3 clearance).
  Construction as 0's: rises start at 0/300/600/900 (four modules each, random), chimney tubes
  shown 20–360 ms after their rise; latest 3260 → `duration=3460`. Seeded by the variant number.
- `tools/sgl/generator/metallurgy/metallurgy.py` — writes Metallurgy variants `1`–`9` (`<n>.sgl`)
  from `0.sgl`, which is left alone and serves as the template (its first module of each kind is
  copied; blocks start with `… module at (x,y)` heading lines). A 3×3 grid of modules on blue
  bases: 4 welding, 1 storage (`inventory` heading), 2 silos, 2 grinders, dealt at random. Welding
  modules get 1–2 green rods turned ±10° off the axes but always passing under the spark, random
  length and shade, and a random spark pulse start and `ashow(d,4000,4000−d)` hide phase; grinders
  a random bulb flash start (`act`/`ash` shifted alike); storage drops 1–4 of its 6 rod layers and
  2–3 rods of the new top one. Seeded by the variant number.
- `tools/sgl/generator/metallurgy/metallurgy_constructions.py` — writes `<n>.construction.sgl`
  next to every Metallurgy variant (0–9) from its `<n>.sgl`: welding bases rise 0–600 ms, corner
  boxes 600 ms each after 100–600 ms more, then their tilted box and pyramid show; silo tubes rise in
  2 s with five lime slabs shown 200 ms apart; grinders show rim, hub, six plates and arms 200 ms
  apart; storage without rods. All done by 2000 → `duration=2200`. Seeded by 61 + the variant
  number (so 0 keeps its delays); rerun it after `metallurgy.py` or any edit.
- `tools/sgl/generator/chemworks/chemworks.py` — writes ChemWorks variants `1`–`9` (`<n>.sgl`) from
  the hand-made `0.sgl`, left alone. It only moves line groups of 0.sgl (by line-number ranges, so
  **every variant keeps 0.sgl's lines in the same places** — re-check the ranges after editing
  0.sgl): tank 1 + its dark pipe, tank 2 + its dark pipe, the frame tower + its U pipes, twin cone
  vessels and dark vessel, the big chimney + the domed tank, and each horizontal tank go to random
  spots on the central slab (bounding boxes with construction scaffolding, ≥ 0.5 apart, within
  ±21.3, biggest first, retried when stuck); the 6 auxiliary tanks are dealt to 6 of the 12 floor
  squares. Seeded by the variant number.
- `tools/sgl/generator/chemworks/chemworks_constructions.py` — writes `<n>.construction.sgl` next
  to every ChemWorks variant (0–9), picking bodies by 0.sgl's line numbers: stacks, chimney and
  auxiliary tanks grow from height 0 in 2 s (tanks 1/2 thick section, dome, then thin column),
  platforms shown as the top passes them, WaterWells scaffolding (diagonal posts around stacks and
  chimney). All done by 2000 → `duration=2200`; rerun it after `chemworks.py` or any edit.
- `tools/sgl/generator/suncatcher/suncatcher.py` — writes SunCatcher variants `1`–`9` (`<n>.sgl` and
  `<n>.construction.sgl`); the hand-made `0` is left alone. Each is 0's layout made afresh: the 49-panel
  `pri6` tiling (black `s(14.4)` panels 0.5 apart on touching `#e3d6b8` `s(14.978)` bases), 12 panels
  removed (3 per floor edge, sometimes reaching 1–2 further in, never next to the central one), the
  antenna building on a random non-central base, 10 ChildKeep bushes spread over the free floor.
  Construction as 0's: scaffolding around the building, building rises 0–200, the 36 panels rise in
  random order 25 ms apart, 100 ms each (last done 1175 → `duration=1375`). Seeded by the variant number.
- `tools/sgl/generator/robofab/robofab_constructions.py` — writes RoboFab's `0.construction.sgl`
  from its `0.sgl`: no cubes, all `at`/`ash` removed; the 20 small robots are dealt into 10 random
  groups of 2, group g shown at 200·g ms together with the row of boxes it runs on; the 4 big robots
  shown at 500/1000/1500/2000. `duration=2200`. Fixed seed; rerun it after any edit of 0.sgl.

## The working file

`scratch_sektor.txt` in the scratch folder of the **current** IntelliJ — the newest
`IntelliJIdea<version>` folder that has one. Each IntelliJ upgrade gets a new folder and the old
ones keep their stale copies, so never hard-code the version; find the file with:

```
ls -d "$HOME/Library/Application Support/JetBrains"/IntelliJIdea*/scratches/scratch_sektor.txt | sort -V | tail -1
```

Always this file, regardless of the working directory. No code in the repo parses it as source,
so it is a free-form canvas. The architect dev server (`npm run dev` in `architect/`) watches it
and puts its contents into the open architect tab's editor on every save, so what is written here
shows up there right away — no pasting needed.

One body per line. Lines that do not start with a body keyword are ignored by the parser, so
blank lines are free and are used to group related bodies (a row, an edge, a ring). Preserve
that grouping, and preserve hand-placed lines verbatim unless told otherwise.

The DSL is parsed by `shared/parseCommands.ts` and drawn by `shared/applyCommands.ts` plus
`shared/primitive/*`. When something below needs confirming, read those — they are the authority.

## Line shape

```
<body> <modifier> <modifier> ...
```

The body keyword starts the line; modifiers follow in any order.

| Body | What it is |
|---|---|
| `pyr3`…`pyr9` | pyramid on an n-gon base (`pyr` alone = `pyr4`) |
| `pri3`…`pri9` | prism on an n-gon base (`pri4` = a box) |
| `sph` | sphere / ellipsoid |
| `cyl` | cylinder |
| `con` | cone |
| `tor` | torus, lying flat |

## Modifiers

| Modifier | Meaning |
|---|---|
| `t(x,y,z)` | position — **x and y are the ground plane, z is height** |
| `s(x,y,z)` or `s(n)` | size as a percentage of the 100-unit block; the third value is the height |
| `r(a,b,c)` | rotation in degrees: **a spins about the vertical axis**, b tips about the x axis, c tips about the y axis |
| `ro(x,y,z)` | move the point `r`/`ar` turn about away from the body's centre, in the units and axes of `t` |
| `c(#rrggbb)` or `c(#rrggbbaa)` | color; alpha < ff makes it transparent |
| `h(n)` | hollow it out, 0–100 |
| `f(n)` | cut the top off a `pyr`/`con`, 0–100 |
| `sh(n)` | shine, 0–100: the body glows with its own colour (60% at 100) so faces turned from the light stay bright, and glares where the light catches it; `c(#ffffff) sh(100)` is pure white |

Position and size are in the same units: `t(24,24,3)` with `s(60,60,40)` is a body 60 units wide
standing at x=24, y=24.

`s(n)` scales all three axes alike. Scale values below 0.1 are clamped to 0.1, and `h()`/`f()` are
clamped to 100.

## Where a body actually sits

Every body's **base stands on its `t` point**, and `t` z is measured from the **top of the
ground**: `t(x,y,0)` stands a body of any height on the ground, and two bodies with the same `t` z
sit level whatever their heights. Rotation (`r`, `ar`) turns a body about its **centre**: above
`t`, halfway up the body — `0.5·s_z` up, `(1 − p/100)·0.5·s_z` for a `pyr`/`con` cut with `f(p)`,
one tube radius up for a `tor`. So a rotated body stays where it stood and spins in place, and
`r(0,180,0)` flips a body upside down without moving it. Its base is then no longer at `t` z —
the formulas below are for unrotated bodies. `ro(x,y,z)` moves the pivot off the centre — e.g. to
turn several blades about one shared hub, give each the hub's position minus its own centre. These formulas are what to compute with:

| | Height above the ground | Horizontal size |
|---|---|---|
| base of any body | `t_z` | — |
| top of `pri`/`cyl` | `t_z + s_z` | — |
| apex of `pyr`/`con` | `t_z + s_z` | — |
| top of a cut-off `pyr`/`con` with `f(p)` | `t_z + (1 − p/100)·s_z` | base width `× p/100` |
| centre of `sph` | `t_z + 0.5·s_z` | radii `0.5·s_x`, `0.5·s_y`, `0.5·s_z` |
| centre of `tor` | `t_z + tube radius·s_z/100`, tube radius `(66.67 − 0.6667·h)/2` (16.67 by default) | outer radius `0.667·s_x` |

Note `f(p)`: a **larger** p cuts **more** off, leaving a shorter body with a **wider** top.

### Footprints

Both prisms and pyramids are built on a circle of radius `0.5·s_x`, but their first vertex sits at
a different angle, so a 4-sided one of each is turned 45° from the other:

- **`pri4`** — vertices at 45°, 135°, 225°, 315°: flat sides face the axes, and the square is
  `0.707·s_x` across, **not** `s_x`. A `pri4 s(59,59,2) t(24,24,7)` reaches only to 24 ± 20.86.
- **`pyr4`** — vertices on the axes: a diamond. Add `r(45,0,0)` to spin it into a square with
  flat sides facing the axes, `0.707·s_x` across.

So a `pri4` cap and an unrotated `pyr4` below it do **not** line up. Check which one is in play
before placing anything along an edge.

## Animation

| Modifier | Meaning |
|---|---|
| `at(dx,dy,dz,dt[,pause[,start]])` | glide by (dx,dy,dz) over `dt` ms, then back, pausing `pause` ms at each end; first waits `start` ms after the building is loaded or constructed; every body with this runs **in step** |
| `atr(...)` | same arguments, but each line gets its **own random start delay** of 0–2000 ms (added to `start`), so identical bodies drift apart |
| `at1(...)` | same arguments as `at`, but **one way**: glide by (dx,dy,dz) over `dt` ms, pause `pause` ms, then jump back to the start and go again |
| `ar(d1,d2,d3,stepDelay)` | add these degrees every `stepDelay` ms — an endless spin; no start delay, so every spinning body of a building turns in step |
| `act(#color,dt1,dt2[,dt3])` | hold the base color `dt1` ms, `#color` for `dt2` ms, base again for `dt3` ms; in sync across lines |
| `acg(#color,dt[,pause[,start]])` | fade base → `#color` over `dt` ms, hold `pause` ms, fade back, hold `pause` ms, repeat; first waits `start` ms. Same phases as `at` and `ash`, so with the same numbers they run **in step** |
| `ash(v,dt,pause[,delay[,cyclePause]])` | shine `sh()` (0 without it) → `v` over `dt` ms, hold `pause` ms, back to `sh()`, hold `pause` ms, hold `cyclePause` ms more (default 0), repeat; in sync across lines. `v` below `sh()` dims. Optional `delay` ms (default 0) before it starts, at the `sh()` shine meanwhile |
| `af1(f,dt[,pause[,delay]])` | cut a `pyr`/`con`/`sph` from its `f()` (0 without it) to `f` over `dt` ms — more or less cut, whichever `f` is — hold `pause` ms, jump back to `f()` and go again; first waits `delay` ms. One way like `at1`/`as1` and in step with them; the base stays at `t`, so `f(95) af1(20,…)` grows a pyramid up from a sliver |
| `ashow(dt1,dt2[,dt3])` | hidden `dt1` ms, shown in the `c()` color for `dt2` ms, hidden again for `dt3` ms; in sync across lines. Use this, not a transparent `c()` with `act`, to hide a body for a while |

Animation advances in 20 ms steps, so anything below that is invisible. To make a crowd of
identical bodies feel alive, use `atr`, or vary a number per line (a pause, a `start` delay, an `r` angle for `ar`)
rather than emitting the same line many times.

## Constructions

A building's construction is what stands on its tile while it goes up: the SGL in
`frontend/src/assets/buildings/<Name>/0.construction.sgl`, next to the finished `0.sgl`. The
frontend draws it from the moment building starts until `duration` ms have passed (the
`## Construction` section of the building in `frontend/src/assets/buildings.md`), then switches
to `0.sgl`. All animation timings in the construction file count from the start of construction.

Whenever asked to add or change a construction, always do all of the following without being
asked separately:

1. **Start from a copy of `0.sgl`.** Copy the building's `0.sgl` (it normally matches the scratch
   file — check with a diff, and say if it does not) into `0.construction.sgl`, then edit that
   copy: remove what is not built yet, hide or bury what appears later, add scaffolding. Write the
   construction straight into the building folder, not into the scratch file. If the user does not
   name the building, find the folder whose `0.sgl` matches the scratch file.
2. **Calculate the duration.** Take the moment every animation finishes and use the latest:
   - `ashow(dt1,…)` → `dt1` (the moment the body appears);
   - `at`/`at1`/`atr`/`acg`/`acg1`/`as1`/`af1` with a start → `start + dt` (`atr` adds up to 2000 ms of
     random delay — count that in);
   - a body that is visible and still from the start → 0.

   The duration is that latest moment **plus 200 ms** (as in Gymnasium: last body shown at 2900 →
   `duration=3100`). Print the timeline (what happens when) in the report, together with the
   calculation.
3. **Update `buildings.md`.** In the building's section put (or update)

   ```
   ## Construction

   duration=<ms>
   ```

   right after the `# <Name>` heading, before `## Function`. Then run the frontend unit tests
   (`nvm use` first; `npm run test:unit` in `frontend/`) — they parse `buildings.md` and every
   construction file.

   Other keys may already stand under `## Construction` (e.g. `size=2`). They have **nothing to do
   with graphics** — not a tile footprint, not the scale of `0.sgl` — so leave them as they are and
   never draw conclusions from them about the drawing.

Conventions used by the existing constructions (WaterWells, Gymnasium, FoodProcessor, Fissionaire):

- **Scaffolding**: `#b64d07` bars, `pri4 s(2,2,h)` posts standing at `t z −1`, and
  `pri4 s(2,L,2)` / `s(L,2,2)` crossbars across the post tops, top of the bar 0.65 above the post
  top. Posts stand just outside what they surround; bigger structures get longer and higher bars,
  not thicker ones. Scaffolding is always shown immediately — no `ashow` or other delay.
- **Appearing**: `ashow(t,10000)` — hidden until `t`, then shown. Make the shown time (`dt2`) far
  longer than the duration so nothing hides again before the switch to `0.sgl`.
- **Rising out of the ground**: lower the body until its highest point is at `z −0.5` (under the
  floor slab) and give it `at(0,0,dz,dt,10000,start)` — rise `dz` over `dt` ms after `start`, then
  hold. For a rotated body, find its highest corner first.
- **Staged parts**: show segments bottom first, a fixed step apart (e.g. 400 ms), and stagger
  repeated structures by a smaller step (e.g. 200 ms) in the order the user asks.
- Bodies that are never seen during construction (animated decorations such as steam, glints)
  are left out of the construction entirely; details that belong to a part (stripes, panels on a
  tower segment) appear together with that part.

## Hard rules

- **Decimals are allowed in every numeric argument** (`t(5,5,11.5)`, `s(50.5)`, `r(0,22.5,0)`,
  `h(92.5)`, animation timings). A number is matched as `-?\d+(?:\.\d+)?`, so write `0.5`, not `.5`
  or `5.` — those make the whole modifier silently fail to match.
- Each modifier is found by scanning the line, so the **first** match wins if one appears twice.
- An unrecognised line is dropped in silence. A typo'd keyword means a missing body, not an error.

## Working practice

- **Do the arithmetic before writing lines.** Use the formulas above to check that what is being
  placed actually lands where intended — resting on a face, clearing a neighbour, inside a
  footprint — rather than eyeballing the numbers.
- **Generate repetitive geometry with a throwaway script** (rings, grids, rows) instead of typing
  out dozens of near-identical lines; then print the result back and sanity-check counts,
  duplicate positions, and the extremes.
- **Look up named references in `frontend/src/assets/buildings/`.** When the user names
  something to copy a design from (e.g. "construct a well like in WaterWells"), that name is a
  building with its own folder there, named after it. The SGL in that folder's `0.sgl` is the
  source for the reference (`0.construction.sgl` holds what stands there while it goes up) —
  read it from there and base the new drawing on it.
- **Derive intent from what is already there.** Existing bodies encode the spacing, the inset from
  an edge, the alternation rhythm and the height band being used. Measure them and match.
- Say plainly which bodies were touched and which were left alone.
- **Warn about faces that may flicker** — don't change anything for it unless asked. Two visible
  faces of different bodies lying in exactly the same plane z-fight: the surface flickers between
  them as the view turns. This happens between two opaque bodies (a bar ending flush with the top
  of the bar it stands on) and between glass and an opaque body (a closed transparent solid's flat
  bottom lying on machine tops at the same height). When what was just drawn creates such a
  contact, mention it in the report with the bodies involved and the usual remedies: shift or
  shrink one body by a hair (≈0.05–0.2), or hollow a transparent solid with `h()` so its base is
  open.
