# Heli-Harvest — Asset Credits Registry

> **Status:** Draft credits file — kept in `docs/CREDITS.md` until ready to wire into the in-game Credits screen.
>
> **How to update:** Whenever a new 3D model, environment pack, texture, or audio file is added to Heli-Harvest, run the `asset-credits` skill **before** re-exporting `.glb` files from Blender (Blender's glTF exporter strips original Sketchfab `asset.extras` author/license/URL metadata).

---

## 1. Playable Helicopter 3D Models (12 Aircraft)

| In-Game Name | Airframe / Base Model | Repo Asset(s) | Source Platform | Author | License | Source URL / Notes |
| --- | --- | --- | --- | --- | --- | --- |
| **Robin** | Robinson R22 | `assets/r22.glb` | Sketchfab | **George888** *(candidate — confirm)* | *[License TBD]* | Sketchfab "R22" by George888 (free downloadable exterior) |
| **Blue Jay** | Westland-Bell 47G Sioux AH.1 | `assets/liveries/bluejay_*.glb` | Sketchfab | **mgg8** (`https://sketchfab.com/mgg8`) | **CC0-1.0** (`http://creativecommons.org/publicdomain/zero/1.0/`) | `https://sketchfab.com/3d-models/westland-bell-47g-sioux-ah1-cfbd38d7111c4097b7e79c80c4bb2946` |
| **Kestrel** | Service Helicopter 1A | `assets/service_heli_1a.fbx`, `assets/service_heli_1a_diffuse.png`, `assets/liveries/kestrel_*.glb` | Sketchfab / itch.io *(TBD)* | *[Author TBD — check download history]* | *[License TBD]* | No public search match for filename `service_heli_1a.fbx` |
| **Sparrow** | MD 500 / Hughes 500 | `assets/sparrow.glb`, `assets/liveries/sparrow_*.glb` | Sketchfab | **Nick** ("Huges 500 Helicopter") or **Mylom** ("md-500-defender-helicopter") *(confirm)* | *[License TBD]* | Blender re-export stripped glTF `extras` |
| **Peregrine** | MH-6 / AH-6 Little Bird | `assets/peregrine.glb`, `assets/liveries/peregrine_*.glb` | Sketchfab | **MirzaArrafiERV_45** / **AnirudhRao** / **karmy2k** / **ALI1388** *(confirm — SketchUp source w/ German mat names `GELB`, `HECK1`)* | *[License TBD]* | Blender re-export stripped glTF `extras` |
| **Phoenix** | Airbus-Helicopter S365 Dauphin | `assets/phoenix.glb`, `assets/liveries/phoenix_*.glb` | Sketchfab | **helijah** (`https://sketchfab.com/helijah`) | **CC-BY-4.0** (`http://creativecommons.org/licenses/by/4.0/`) | `https://sketchfab.com/3d-models/airbus-helicopter-s365-dauphin-43d8641e790c45cbb698773cbc9ad51c` |
| **Raven** | UH-1N Twin Huey | `assets/raven.glb`, `assets/liveries/raven_*.glb` | Sketchfab | **Pavluha (`klopikc`)** or **helijah** *(confirm — 3ds Max material `wire_224086086` suggests Pavluha)* | *[License TBD]* | Upgraded to UH-1N Twin Huey in `6e92561` |
| **Gull** | HAL ALH Dhruv | `assets/liveries/gull_*.glb` | Sketchfab | **Ankur (`@anx450z`)** *(likely match — confirm)* | *[License TBD]* | Sketchfab "ALH Dhruv Helicopter" by Ankur (`@anx450z`) |
| **Paladin** | SH-60B Seahawk Helicopter | `assets/liveries/paladin_*.glb` | Sketchfab | **Muhamad Mirza Arrafi** (`https://sketchfab.com/nazidefenseforceofficial`) | **CC-BY-4.0** (`http://creativecommons.org/licenses/by/4.0/`) | `https://sketchfab.com/3d-models/sh-60b-seahawk-helicopter-558373489bc145e292342efbe4b982ed` |
| **Albatross** | Airbus-Helicopter S365 Dauphin | `assets/liveries/albatross_*.glb` | Sketchfab | **helijah** (`https://sketchfab.com/helijah`) | **CC-BY-4.0** (`http://creativecommons.org/licenses/by/4.0/`) | `https://sketchfab.com/3d-models/airbus-helicopter-s365-dauphin-43d8641e790c45cbb698773cbc9ad51c` |
| **Panther** | Sud-Aviation SA340/341/342 Gazelle | `assets/liveries/panther_*.glb` | Sketchfab | **helijah** (`https://sketchfab.com/helijah`) | **SKETCHFAB Standard** (`https://sketchfab.com/licenses`) | `https://sketchfab.com/3d-models/sud-aviation-sa340341342-gazelle-75904aac2782461a9179edf21654e622` |
| **Spark** | Jetson ONE Flying Sports Car | `assets/liveries/spark_*.glb` | Sketchfab | **VTX** (`https://sketchfab.com/VTX_car`) | **CC-BY-NC-SA-4.0** (`http://creativecommons.org/licenses/by-nc-sa/4.0/`) | `https://sketchfab.com/3d-models/jetson-one-flying-sports-car-9d597607a50a4cad86f184f7d6c7ae17` |

---

## 2. Custom Helicopter Liveries (62 Assets)

| Asset Group | Repo Path | Author | License / Notes |
| --- | --- | --- | --- |
| Custom Paint Shop Liveries (62 `.glb` files across Robin, Blue Jay, Kestrel, Sparrow, Peregrine, Phoenix, Raven, Gull, and Paladin) | `assets/liveries/*.glb` | **David G. / Heli-Harvest** (authored in Blender) | Original custom paint textures & cel-shaded hub/fuselage prep built atop the base helicopter models above |

---

## 3. Environment, Vehicle & Wildlife 3D Packs (8 Packs)

| Asset Name | Repo Path | Source Platform | Author | License | Source URL / Notes |
| --- | --- | --- | --- | --- | --- |
| **Low-Poly Forest Pack** | `assets/forest_pack.glb` | itch.io | *[Author TBD — check itch.io library; contains `treeRoundTopSnow`, `treeRound`, `treeBlob`, `treeTall`]* | *[License TBD]* | itch.io |
| **AmiPolyGon Forest Pack** (`Free Stylized Low Poly Forest & Nature Pack`) | `assets/forest_pack_amipolygon.glb` | itch.io | **AmiPolygon (Pawel)** | Free / *[confirm license on itch.io page]* | itch.io — 38 stylized low-poly forest & nature assets |
| **Temperate Forest Pack** | `assets/forest_pack_temperate.glb` | itch.io | **FoliMesh** *(candidate — "Temperate Forest Pack", confirm; texture `T_Trees_temp_climate`)* | *[License TBD]* | itch.io |
| **Forest Undergrowth Pack** | `assets/forest_pack_undergrowth.glb` | itch.io | **Free Game Assets** ("Free Shrubs Flowers and Mushrooms") or **Squibbls** ("Free-Forest Props") *(confirm; texture `Ekfs_bush_map`)* | *[License TBD]* | itch.io |
| **Farm Animals Pack** (`Farm animals set` — Chicken, Cow, Duck, Pig, Sheep) | `assets/farm_animals.glb` | itch.io | **vertexcat** *(strong match — exact 5 animals)* | **CC0** *(confirm)* | itch.io — "Farm animals set" by vertexcat |
| **Traffic / Highway Vehicles Pack** | `assets/traffic_pack.glb` | itch.io | **EH98** ("Low Poly City Traffic Pack — 12 Stylized Vehicles") *(strong match — 12 vehicles; confirm)* | *[License TBD]* | Contains 12 vehicles (`FoodVan`, `GarbageTruck`, `HatchBack`, `Jeep`, `Muscle`, `PoliceCar`, `Sedan`, `SUV`, `Tanker`, `Taxi`, `Truck`, `Van`) |
| **UTV Ranger** (`2018 Polaris RANGER Diesel Crew - Sage Green`) | `assets/utv_ranger.glb` | Sketchfab | **geyges** (`https://sketchfab.com/geyges`) | **SKETCHFAB Standard** (`https://sketchfab.com/licenses`) | `https://sketchfab.com/3d-models/2018-polaris-ranger-diesel-crew-sage-green-5af3bfa335ca4be79f4c80256b42c9b3` |
| **UTV RZR** (`Polaris RZR XP Turbo S (2018)`) | `assets/utv_rzr.glb` | Sketchfab | **geyges** (`https://sketchfab.com/geyges`) | **SKETCHFAB Standard** (`https://sketchfab.com/licenses`) | `https://sketchfab.com/3d-models/polaris-rzr-xp-turbo-s-2018-16bd24ab0498467bb246e64291b142ca` |
| **Rigged Ground Crew Workers** (`Ultimate Modular Men & Women — Worker` + `CharacterArmature` Animations) | `assets/crew/worker_male.glb`, `assets/crew/worker_female.glb` | Quaternius / GitHub (`trebeljahr/quaternius-showcase`) | **Quaternius** (`https://quaternius.com/`) | **CC0-1.0** (`http://creativecommons.org/publicdomain/zero/1.0/`) | `https://quaternius.com/` — CC0 rigged low-poly male & female workers with 8 skeletal animations (`Idle`, `Walk`, `Run`, `Wave`, `Cheer`, `Duck`, `Yes`, `Interact`) |

---

## 4. Audio, Music & Voice Acting (50 Clips)

| Asset / Group | Repo Path | Source Platform | Author | License | Source URL / Notes |
| --- | --- | --- | --- | --- | --- |
| **Title Screen Music** ("Backcountry Daytrip") | `assets/audio/title_backcountry_daytrip.mp3` | Suno | **David G. / OneDadStudios** | Made with Suno | `https://suno.com/song/ec7dde6b-ec18-4ca3-add0-534a1a9fe49d` |
| **Musical Helipads Music** ("Filtered Key Launch") | `assets/audio/helipads_filtered_key_launch.mp3` | Suno | **David G. / OneDadStudios** | Made with Suno | `https://suno.com/song/c1a07e97-b204-4eeb-94b8-4d3bfd3eba3b` |
| **Musical Helipads Music** | `assets/audio/theme_helipads.mp3` | Original | **OneDadStudios** (composed and rendered in code by Claude) | Original / All Rights Reserved | Mellow beat, electric piano, A minor. No samples or loops |
| **Helicopter Rotor Sound Pack** | `assets/audio/heli_rotor_pack.mp3` | *[Source TBD]* | *[Author TBD]* | *[License TBD]* | *[URL / notes TBD]* |
| **Bullseye SFX** | `assets/audio/bullseye.mp3` | *[Source TBD]* | *[Author TBD]* | *[License TBD]* | *[URL / notes TBD]* |
| **Cha-Ching Payout SFX** | `assets/audio/cha_ching.mp3` | *[Source TBD]* | *[Author TBD]* | *[License TBD]* | *[URL / notes TBD]* |
| **Flight Controller Radio Voice Lines** (34 clips) | `assets/radio/01_welcome.m4a` – `34_team_cropdust_intro.m4a` | Original | **David G.** | Original / All Rights Reserved | Tutorial, shift briefings, solo & multiplayer minigame intros/outros |
| **Ground Crew Radio Callouts** (12 clips) | `assets/radio/crew_bullseye_1..4.m4a`, `crew_delivered_1..4.m4a`, `crew_hooked_1..4.m4a` | Original | **David G.** | Original / All Rights Reserved | Live tree hook, delivery, and bullseye callouts |

---

## 5. UI, Branding & Procedural Art

| Asset / System | Repo Path | Author | License / Notes |
| --- | --- | --- | --- |
| **Heli-Harvest Title Emblem** | `assets/heli_harvest_emblem.png` | **David G. / Heli-Harvest** | Original game branding |
| **Procedural World, Buildings, Hangar, Cockpits, Crops & Cel-Shaded VFX** | `js/world.js`, `js/hangar.js`, `js/cockpit.js`, `js/vfx.js` | **David G. / Heli-Harvest** | Original Three.js procedural geometry, canvas textures & cel-shading |

---

## 6. Third-Party Libraries & Fonts

| Library / Font | Version | Source | License |
| --- | --- | --- | --- |
| **Three.js** (`three.min.js`, `fflate.min.js`, `FBXLoader.js`, `GLTFLoader.js`, `Reflector.js`) | `0.147.0` | `https://threejs.org/` | **MIT License** |
| **PeerJS** (`peerjs.min.js`) | `1.5.4` | `https://peerjs.com/` | **MIT License** |
| **Montserrat** (Google Fonts) | Web Font | `https://fonts.google.com/specimen/Montserrat` | **SIL Open Font License 1.1** |
| **Oswald** (Google Fonts) | Web Font | `https://fonts.google.com/specimen/Oswald` | **SIL Open Font License 1.1** |

---

## 7. Unconfirmed / Queued Downloads (Reference Only — Not Yet Assigned Above)

These original Sketchfab `.glb` files were found in `C:\Users\David\Downloads` with intact `asset.extras` metadata. If any of these is the source of one of the `TBD` models above—or gets onboarded later—move its row into Section 1:

| Download Filename | Sketchfab Title | Author | License | Source URL |
| --- | --- | --- | --- | --- |
| `helicopter.glb` | Helicopter | **mohamed ouartassi** (`https://sketchfab.com/mohamedouartassi`) | **CC-BY-4.0** (`http://creativecommons.org/licenses/by/4.0/`) | `https://sketchfab.com/3d-models/helicopter-1172f6d424964e6388068076738be429` |
| `boeing_ch-47_chinook.glb` | Boeing CH-47 Chinook | **drcrazzie** (`https://sketchfab.com/drcrazzie`) | **CC-BY-4.0** (`http://creativecommons.org/licenses/by/4.0/`) | `https://sketchfab.com/3d-models/boeing-ch-47-chinook-1346cdc687954f74b52e3aaa6d920b3e` |
