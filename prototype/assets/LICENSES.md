# Third-party assets — licence register (Prototype 0.4)

Only assets released under **CC0 1.0 Universal (public domain dedication)** are used.
No attribution is legally required; sources are recorded here for provenance and audit.
No commercial, branded or paid assets are included. Brand-like markings are not modelled.

| Shipped file(s) in `public/assets3d/` | Source asset | Source URL | Licence | Notes |
|---|---|---|---|---|
| `env/sky_1k.hdr` | Kloofendal 48d Partly Cloudy (Pure Sky), 1k HDR | https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky | CC0 1.0 | Sky background + image-based lighting |
| `textures/paint_*` | Blue Metal Plate | https://polyhaven.com/a/blue_metal_plate | CC0 1.0 | Diffuse converted to greyscale detail map (tinted at runtime) |
| `textures/container_*` | Painted Metal Shutter | https://polyhaven.com/a/painted_metal_shutter | CC0 1.0 | Greyscale detail map |
| `textures/floor_*` | Metal Plate | https://polyhaven.com/a/metal_plate | CC0 1.0 | Desaturated, brightened |
| `textures/grating_*` | Metal Grate Rusty | https://polyhaven.com/a/metal_grate_rusty | CC0 1.0 | Desaturated, brightened |
| `textures/ground_*` | Gravelly Sand | https://polyhaven.com/a/gravelly_sand | CC0 1.0 | Partially desaturated |
| `textures/pad_*` | Gravel Floor | https://polyhaven.com/a/gravel_floor | CC0 1.0 | Partially desaturated |
| `textures/concrete_*` | Concrete Floor Worn 001 | https://polyhaven.com/a/concrete_floor_worn_001 | CC0 1.0 | — |
| `props/barrel_03.glb` | Barrel 03 | https://polyhaven.com/a/barrel_03 | CC0 1.0 | Textures scaled to 512 px |
| `props/korean_fire_extinguisher_01.glb` | Korean Fire Extinguisher 01 | https://polyhaven.com/a/korean_fire_extinguisher_01 | CC0 1.0 | Textures scaled to 512 px |
| `props/propane_tank.glb` | Propane Tank | https://polyhaven.com/a/propane_tank | CC0 1.0 | Textures scaled to 512 px |
| `props/wooden_crate_01.glb` | Wooden Crate 01 | https://polyhaven.com/a/wooden_crate_01 | CC0 1.0 | Textures scaled to 512 px |
| `props/utility_box_01.glb` | Utility Box 01 | https://polyhaven.com/a/utility_box_01 | CC0 1.0 | Textures scaled to 512 px |
| `props/industrial_pastic_container.glb` | Industrial Plastic Container | https://polyhaven.com/a/industrial_pastic_container | CC0 1.0 | Source id spelling as published |
| `props/metal_jerrycan.glb` | Metal Jerrycan | https://polyhaven.com/a/metal_jerrycan | CC0 1.0 | Textures scaled to 512 px |

The surface pictures (`textures/*.ktx2`) and the pictures inside of `props/*.glb` are compressed copies for the graphics card
(1h.9d), made by `tools/pack_textures.py`. The pictures and props they are made from are in `assets/textures/` and `assets/props/`; they are not in the app.

**Program parts that read them:** the Basis Universal transcoder (Binomial LLC, https://github.com/BinomialLLC/basis_universal, licence **Apache 2.0**) as it
comes with three.js 0.170.0 in `examples/jsm/libs/basis`. One change while building: two functions that it
would write at run time are ordinary functions (`tools/basis_plain.mjs`), so that it also runs on pages with a strict security policy. The encoder `ktx2-encoder` 0.6.0 (https://github.com/gz65555/ktx2-encoder, licence MIT)
was used once to make the files; it is no part of the project or the app.

Project-generated (not third-party): `models/rig_main.glb`, `models/top_drive.glb`,
`models/rig_layout.json`, `models/detail_kit.glb` and `models/rig_details.json` (Stage 1b.1a
instanced fittings; Stage 1b.1b cable trays, tray stands, junction boxes and floodlights; Stage
1b.1c handrail posts and ladder-cage segments; Stage 1b.1d tool chests, drums, crates, pallets and
storage containers) —
produced by `tools/blender/build_rig.py` from code in this repository. All dimensions and
placements are **ILLUSTRATIVE (Class C)**; the generic valve, flange, union, pipe-stand, gauge,
cable-tray, junction-box, floodlight, light-pole and water-tank shapes do not reproduce any
manufacturer's product. Stages 1b.1b to 1b.2 added no third-party assets; the 1b.2 weathering mask,
stains, stripes, plates and signs are generated at runtime by `src/scene/weathering.js` and
`src/scene/markings.js`.

**Site assets (project-generated, not third-party):** `models/site_main.glb`, `models/site_kit.glb`,
`models/crew.glb`, `models/site_details.json` and `models/site_layout.json` are produced by
`tools/blender/build_site.py` and `tools/blender/site_mesh.py` from code in this repository (camp,
workshop, stores, vehicles, crane, choke manifold, gas separator, pits, flare, berm, crew figure).
They contain no third-party geometry or textures, no brand names, logos or readable text, and do not
reproduce any manufacturer's product. All shapes, sizes, routes and positions are
**ILLUSTRATIVE (Class C)** and carry no ratings.

**Close-up equipment models (project-generated, not third-party):** all files in `equipment/`.
`mud_pump`, `shale_shaker`, `bop_stack`, `bop_cut` and `accumulator` (`.glb` and `.json`) are produced by
`tools/blender/build_equipment_a.py` and `tools/blender/equip_solid.py`; `drawworks`, `top_drive`,
`crown_block`, `standpipe_manifold`, `tank_fittings` and `choke_manifold` by
`tools/blender/build_equipment_b.py` and `tools/blender/hero_mesh.py`; `drill_floor` by
`tools/blender/build_equipment_c.py`. Generic machines of their type: no
third-party geometry, no names or logos, no manufacturer's design, no real dimension, rating or setting.
**ILLUSTRATIVE (Class C)**.

**Geology (project-generated, not third-party):** all files in `geology/`. The twelve rock pictures and their relief
(`rocks_color.jpg`, `rocks_height.jpg`) are computed by `tools/build_rocks.py` without any photograph; `bit_pdc` and `bit_cone` by
`tools/blender/build_bits.py`. Generic bits of their type: no manufacturer's design, no names, no real dimension or rating. The place, its rocks
and all numbers are invented: **ILLUSTRATIVE (Class C)**.

**Offshore environment (project-generated, not third-party):** all files in `offshore/`. The jack-up drilling rig is produced by `tools/blender/build_jackup.py` from code in
this repository, the fixed production platform by `tools/blender/build_platform.py`, the supply vessel by `tools/blender/build_vessel.py`. A generic rig, a generic platform and a generic vessel: no third-party geometry, no names, numbers, logos or colours of a company, no copy of a unit in the reference photographs, no real dimension or rating.
**ILLUSTRATIVE (Class C)**.

**People of the simulator (partly third-party, CC0 1.0):** all files in `people/` (`people.bin`, `people_colour.webp`, `people_relief.webp`, `people_masks.webp`). Made by `tools/people/build.py`
from `src/people/looks.json`. Source of the bare body, its shape targets, its rig and its weights: MakeHuman base mesh, https://github.com/makehumancommunity/mpfb2, commit `30c159e4632ce72a6c0c6ec9650987cf432608cc`,
folder `src/mpfb/data`, licence **CC0 1.0** (`LICENSE.md`, section C, and `LICENSE.ASSETS.md`). Changes: 31 shapes mixed from the targets, joints and weights reduced to 38 bones, points reduced to three levels of
detail. Overalls, boots, helmets, gloves, hair, glasses, headsets, welding shield and all three pictures are made by code of this repository without a photograph; the overall is draped by an own cloth simulation. No
program code of MPFB is used (it has another licence). The people are invented and show nobody; the lettering "YAZ Energy" is plain type and no logo. **ILLUSTRATIVE (Class C)**.

**People of the optional game (partly third-party, CC0 1.0):** all files in `dlc/outbreak/assets/` (`people.bin`, `people_colour.webp`, `people_relief.webp`,
`people_masks.webp`); they are only in the edition with the game. Made by `dlc/outbreak/tools/people/build.py`. Source of the bare body, its shape targets, its rig and
its weights: MakeHuman base mesh, https://github.com/makehumancommunity/mpfb2, commit `30c159e4632ce72a6c0c6ec9650987cf432608cc`, folder `src/mpfb/data`, licence **CC0 1.0** (`LICENSE.md`, section C, and
`LICENSE.ASSETS.md`). Changes: the 23 shapes are mixed from the targets, joints and weights reduced to 38 bones, points reduced to three levels of detail. Overalls, boots, helmets, hair, glasses, headset
and all three pictures are made by code of this repository without a photograph; the overall is draped by an own cloth simulation. No program code of MPFB is used (it has another licence). The people are
invented and show nobody. **ILLUSTRATIVE (Class C)**.

Downloaded on 2026-12-18 via the Poly Haven public API (`api.polyhaven.com`, `dl.polyhaven.org`).
Licence reference: https://polyhaven.com/license
