(function () {
  const {
    World,
    getTerrainHeight,
    getRiverZ,
    createDetailedSpruceMesh,
    TREE_TYPES,
    WORLD_RADIUS,
    HIGHWAY_X,
    TRUCK_POS,
    TRUCK_DROP_POS,
    FUEL_TRUCK_POS,
    FUEL_PAD_CENTER,
    HELI_START_POS,
    DROP_RINGS,
    isInsideOrchardMask,
    isInsideOrchardPond,
    getMapState
  } = window.WorldModule;

  const INVERT_Y_KEY = 'heli_invert_cam_y_v1';
  const KEY_OVERLAY_STORAGE = 'heli_key_overlay_v1';
  const HELI_MODEL_STORAGE = 'heli_model_v1';
  const KID_MODE_STORAGE = 'heli_kid_mode_v1';
  const GAMEPAD_BINDS_STORAGE = 'heli_gamepad_binds_v1';
  const CAREER_STORAGE = 'heli_career_v1';
  const PROFILES_STORAGE = 'heli_profiles_v1';
  const MAX_PROFILES = 3;

  const HELI_CATALOG = [
    {
      id: 'r22',
      name: 'Robin',
      price: 0,
      speed: 65,
      load: 60,
      handling: 88,
      abilityTitle: 'Agile Trainer · $0 Maintenance',
      abilityDesc: 'Light and easy to fly, so it suits new pilots. Fuel is cheap and there are no maintenance or crash repair bills.',
      fuelBurnMult: 1.0,
      fuelCostPerTank: 400,
      operatingCost: 0,
      crashRepairCost: 0,
      payoutMult: 1.0,
      speedMult: 1.0,
      maxCapacity: 1,
      handlingMult: 1.0
    },
    {
      id: 'bluejay',
      name: 'Blue Jay',
      price: 0,
      speed: 68,
      load: 66,
      handling: 86,
      abilityTitle: 'Rock-Steady Hover Assist',
      abilityDesc: 'Settles into a hover by itself at low speed, which makes hooking trees easier. No maintenance or crash repair bills.',
      fuelBurnMult: 0.938,
      fuelCostPerTank: 400,
      operatingCost: 0,
      crashRepairCost: 0,
      hoverDampMult: 1.55,
      payoutMult: 1.0,
      speedMult: 1.0,
      maxCapacity: 1,
      handlingMult: 1.02
    },
    {
      id: 'service1a',
      name: 'Kestrel',
      price: 45000,
      speed: 82,
      load: 74,
      handling: 86,
      abilityTitle: '+25% Shift Pay',
      abilityDesc: 'Adds 25% to your pay at the end of every shift. A full tank also lasts longer than on the Robin.',
      fuelBurnMult: 0.882,
      fuelCostPerTank: 600,
      operatingCost: 800,
      crashRepairCost: 2000,
      payoutMult: 1.25,
      speedMult: 1.12,
      maxCapacity: 1,
      handlingMult: 1.0
    },
    {
      id: 'panther',
      name: 'Panther',
      price: 75000,
      speed: 95,
      load: 78,
      handling: 98,
      abilityTitle: '+35% Bullseye Drop Bonus',
      abilityDesc: 'Drop a tree right in the trailer and the bullseye bonus pays 35% more. Very quick to turn.',
      fuelBurnMult: 0.833,
      fuelCostPerTank: 600,
      operatingCost: 200,
      crashRepairCost: 3000,
      bullseyeBonusMult: 1.35,
      payoutMult: 1.0,
      speedMult: 1.18,
      maxCapacity: 1,
      handlingMult: 1.14,
      isLarge: false
    },
    {
      id: 'littlebird',
      name: 'Peregrine',
      price: 120000,
      speed: 92,
      load: 84,
      handling: 94,
      abilityTitle: 'Smart Line · 2× Fast Winch · +20% Pay',
      abilityDesc: 'The hook is magnetic and pulls itself onto trees. The rope reels in and out twice as fast, and shifts pay 20% more.',
      fuelBurnMult: 0.789,
      fuelCostPerTank: 600,
      operatingCost: 500,
      crashRepairCost: 4500,
      winchSpeedMult: 2.0,
      payoutMult: 1.20,
      speedMult: 1.14,
      maxCapacity: 1,
      handlingMult: 1.06
    },
    {
      id: 'md500',
      name: 'Sparrow',
      price: 195000,
      speed: 88,
      load: 88,
      handling: 86,
      abilityTitle: '2 Trees · Smart Line',
      abilityDesc: 'Carries 2 trees at once, and a full pair pays 25% more. The magnetic hook pulls itself onto trees.',
      fuelBurnMult: 0.750,
      fuelCostPerTank: 2400,
      operatingCost: 2000,
      crashRepairCost: 7000,
      payoutMult: 1.0,
      speedMult: 1.10,
      maxCapacity: 2,
      handlingMult: 0.96
    },
    {
      id: 'phoenix',
      name: 'Phoenix',
      price: 285000,
      speed: 91,
      load: 92,
      handling: 82,
      abilityTitle: '2 Trees · Long Line · +25% Wider Drop Zone',
      abilityDesc: 'Carries 2 trees on a longer rope, and a full pair pays 25% more. The drop zone is 25% wider, so near misses still count.',
      fuelBurnMult: 0.714,
      fuelCostPerTank: 2000,
      operatingCost: 2200,
      crashRepairCost: 9500,
      dropZoneForgiveMult: 1.25,
      payoutMult: 1.05,
      speedMult: 1.12,
      maxCapacity: 2,
      handlingMult: 0.90,
      isLarge: true
    },
    {
      id: 'albatross',
      name: 'Albatross',
      price: 340000,
      speed: 99,
      load: 94,
      handling: 90,
      abilityTitle: '2 Trees · 2× Water & Spray Tank',
      abilityDesc: 'Carries 2 trees at once. Holds twice the water for fires and twice the spray for crops, so you refill half as often.',
      fuelBurnMult: 0.682,
      fuelCostPerTank: 1800,
      operatingCost: 2000,
      crashRepairCost: 12000,
      tankCapMult: 2.0,
      payoutMult: 1.10,
      speedMult: 1.24,
      maxCapacity: 2,
      handlingMult: 1.00,
      isLarge: true
    },
    {
      id: 'gull',
      name: 'Gull',
      price: 450000,
      speed: 94,
      load: 98,
      handling: 84,
      abilityTitle: '3 Trees · Agile Smart Line',
      abilityDesc: 'Carries 3 trees at once, and a full load pays 50% more. The magnetic hook pulls itself onto trees.',
      fuelBurnMult: 0.652,
      fuelCostPerTank: 3400,
      operatingCost: 4200,
      crashRepairCost: 15000,
      payoutMult: 1.05,
      speedMult: 1.14,
      maxCapacity: 3,
      handlingMult: 0.88,
      isLarge: true
    },
    {
      id: 'uh60',
      name: 'Raven',
      price: 550000,
      speed: 90,
      load: 100,
      handling: 68,
      abilityTitle: '3 Trees · Reinforced Crash-Resistant Skids',
      abilityDesc: 'Carries 3 trees at once, and a full load pays 50% more. Tough skids survive hard landings that would wreck others.',
      fuelBurnMult: 0.625,
      fuelCostPerTank: 1800,
      operatingCost: 2500,
      crashRepairCost: 17500,
      armoredSkids: true,
      payoutMult: 1.10,
      speedMult: 1.10,
      maxCapacity: 3,
      handlingMult: 0.74,
      isLarge: true
    },
    {
      id: 'paladin',
      name: 'Paladin',
      price: 750000,
      speed: 98,
      load: 100,
      handling: 86,
      abilityTitle: '4 Trees · Smart Line · Long Range · +25% Pay',
      abilityDesc: 'Carries 4 trees at once, and a full load pays 75% more. Magnetic hook, the longest range on fuel, bigger water and spray tanks, and 25% more shift pay.',
      fuelBurnMult: 0.600,
      fuelCostPerTank: 6400,
      operatingCost: 6500,
      crashRepairCost: 20000,
      tankCapMult: 1.5,
      payoutMult: 1.25,
      speedMult: 1.18,
      maxCapacity: 4,
      handlingMult: 0.92,
      isLarge: true
    },
    {
      id: 'spark',
      name: 'Spark',
      price: 1250000,
      speed: 100,
      load: 55,
      handling: 100,
      abilityTitle: 'Electric Power · Zero Fuel · Hyper-Agile · +35% Pay',
      abilityDesc: 'Runs on electricity, so it never needs fuel. The fastest and quickest to turn, with no maintenance bills and 35% more shift pay.',
      fuelBurnMult: 0,
      fuelCostPerTank: 0,
      operatingCost: 0,
      crashRepairCost: 0,
      payoutMult: 1.35,
      speedMult: 1.32,
      maxCapacity: 1,
      handlingMult: 1.24
    }
  ];

  const LIVERY_CATALOG = {
    r22: [
      {
        id: 'stock',
        name: 'Factory Stock',
        price: 0,
        colors: ['#f8fafc', '#dc2626', '#1e293b'],
        url: 'assets/r22.glb'
      },
      {
        id: 'alpine_tour',
        name: 'Alpine Flight School',
        price: 1500,
        colors: ['#f8fafc', '#38bdf8', '#dc2626'],
        url: 'assets/liveries/r22_alpine_tour.glb?v=7'
      },
      {
        id: 'outback_mustering',
        name: 'Outback Rancher',
        price: 1500,
        colors: ['#f3e6c8', '#b4441f', '#e9a93a'],
        url: 'assets/liveries/r22_outback_mustering.glb?v=21'
      },
      {
        id: 'county_sar',
        name: 'Lifeguard Patrol',
        price: 2000,
        colors: ['#facc15', '#dc2626', '#f8fafc'],
        url: 'assets/liveries/r22_county_sar.glb?v=7'
      },
      {
        id: 'pacific_forestry',
        name: 'Retro 70s Sunset',
        price: 2000,
        colors: ['#faf5ec', '#ea580c', '#78350f'],
        url: 'assets/liveries/r22_pacific_forestry.glb?v=7'
      },
      {
        id: 'glacier_apex',
        name: 'Electric Brushstroke',
        price: 4500,
        flagship: true,
        colors: ['#f8fafc', '#06b6d4', '#f97316'],
        url: 'assets/liveries/r22_glacier_apex.glb?v=7'
      },
      {
        id: 'obsidian_sovereign',
        name: 'Inferno Flames',
        price: 5000,
        flagship: true,
        colors: ['#0f1116', '#f97316', '#facc15'],
        url: 'assets/liveries/r22_obsidian_sovereign.glb?v=7'
      }
    ],
    spark: [
      { id: 'stock',        name: 'Formula Electric',   price: 0,    colors: ['#f8fafc', '#18181b', '#22d3ee'], url: 'assets/liveries/spark_formula_electric.glb?v=2' },
      { id: 'volt_yellow',  name: 'High-Voltage Racer', price: 1200, colors: ['#facc15', '#111318', '#f8fafc'], url: 'assets/liveries/spark_volt_yellow.glb?v=2' },
      { id: 'scuderia',     name: 'Scuderia Rosso',     price: 1800, flagship: true, colors: ['#dc2626', '#f8fafc', '#eab308'], url: 'assets/liveries/spark_scuderia.glb?v=2' },
      { id: 'mint_cyber',   name: 'Hyper Mint Cyber',   price: 2400, flagship: true, colors: ['#2dd4bf', '#f8fafc', '#18181b'], url: 'assets/liveries/spark_mint_cyber.glb?v=2' },
      { id: 'miami_outrun', name: 'Miami Outrun',       price: 3000, flagship: true, colors: ['#2e1065', '#ec4899', '#f97316'], url: 'assets/liveries/spark_miami_outrun.glb?v=2' },
      { id: 'torn_circuit', name: 'Torn Circuit',       price: 3600, flagship: true, colors: ['#f8fafc', '#0284c7', '#22d3ee'], url: 'assets/liveries/spark_torn_circuit.glb?v=2' },
      { id: 'supernova',    name: 'Solar Supernova',    price: 4500, flagship: true, colors: ['#111318', '#f59e0b', '#ec4899'], url: 'assets/liveries/spark_supernova.glb?v=2' }
    ],
    service1a: [
      { id: 'stock',          name: 'Classic Racing',    price: 0,    colors: ['#f8fafc', '#1e3a8a', '#dc2626'], url: 'assets/liveries/kestrel_stock.glb?v=7' },
      { id: 'timberline',     name: 'Alpine Rescue',     price: 1800, colors: ['#ea580c', '#f8fafc', '#334155'], url: 'assets/liveries/kestrel_timberline.glb?v=7' },
      { id: 'coast_guard',    name: 'Pacific Charter',   price: 2000, colors: ['#f8fafc', '#0f2347', '#38bdf8'], url: 'assets/liveries/kestrel_coast_guard.glb?v=7' },
      { id: 'aero_chrono',    name: 'Checkered Airshow', price: 3500, flagship: true, colors: ['#facc15', '#111318', '#dc2626'], url: 'assets/liveries/kestrel_aero_chrono.glb?v=7' },
      { id: 'cascade_summit', name: 'Emerald Prism',     price: 4000, flagship: true, colors: ['#10b981', '#6ee7b7', '#1f2937'], url: 'assets/liveries/kestrel_cascade_summit.glb?v=7' },
      { id: 'cyber_topo',     name: 'Neon Prism',        price: 4500, flagship: true, colors: ['#0c1018', '#22d3ee', '#ec4899'], url: 'assets/liveries/kestrel_cyber_topo.glb?v=7' },
      { id: 'stealth_viper',  name: 'Torn Crimson',      price: 5000, flagship: true, colors: ['#f8fafc', '#dc2626', '#18181b'], url: 'assets/liveries/kestrel_stealth_viper.glb?v=7' },
      { id: 'magma_phoenix',  name: 'Cosmic Nebula',     price: 5500, flagship: true, colors: ['#0f0a1f', '#ec4899', '#38bdf8'], url: 'assets/liveries/kestrel_magma_phoenix.glb?v=7' }
    ],
    md500: [
      { id: 'stock',            name: 'Air Ambulance',     price: 0,    colors: ['#facc15', '#dc2626', '#f8fafc'], url: 'assets/liveries/sparrow_alpine_med.glb?v=7' },
      { id: 'emerald_exec',     name: 'Logging Forestry',  price: 2200, colors: ['#14532d', '#facc15', '#faf5ec'], url: 'assets/liveries/sparrow_emerald_exec.glb?v=7' },
      { id: 'sakura_drift',     name: 'Dynamic Swooshes',  price: 3800, flagship: true, colors: ['#f8fafc', '#14b8a6', '#f97316'], url: 'assets/liveries/sparrow_sakura_drift.glb?v=7' },
      { id: 'arctic_aurora',    name: 'Vintage Aviation',  price: 4200, flagship: true, colors: ['#8e1b2c', '#f6ead0', '#d9a63a'], url: 'assets/liveries/sparrow_arctic_aurora.glb?v=21' },
      { id: 'blueprint',        name: 'Topo & Mountain',   price: 4600, flagship: true, colors: ['#1f5b3a', '#d8c08a', '#6fa06a'], url: 'assets/liveries/sparrow_blueprint.glb?v=21' },
      { id: 'honeycomb_carbon', name: 'Splatter Graffiti', price: 5200, flagship: true, colors: ['#f8fafc', '#ec4899', '#22d3ee'], url: 'assets/liveries/sparrow_honeycomb_carbon.glb?v=7' },
      { id: 'synthwave',        name: 'Storm Voltage',     price: 6000, flagship: true, colors: ['#14284f', '#2f9df0', '#f2fbff'], url: 'assets/liveries/sparrow_synthwave.glb?v=21' }
    ],
    littlebird: [
      { id: 'stock',            name: 'Police Air Support', price: 0,    colors: ['#111827', '#f8fafc', '#d4a024'], url: 'assets/liveries/peregrine_pacific_charter.glb?v=7' },
      { id: 'highland_ranger',  name: 'Army Military Camo', price: 2500, colors: ['#3f4f28', '#8c7a5b', '#1f2419'], url: 'assets/liveries/peregrine_highland_ranger.glb?v=7' },
      { id: 'falcon_wings',     name: 'Tech Hexagon',       price: 4200, flagship: true, colors: ['#111318', '#06b6d4', '#22d3ee'], url: 'assets/liveries/peregrine_falcon_wings.glb?v=7' },
      { id: 'dazzle_maritime',  name: 'Carbon & Orange',    price: 4800, flagship: true, colors: ['#18181b', '#f97316', '#f8fafc'], url: 'assets/liveries/peregrine_dazzle_maritime.glb?v=7' },
      { id: 'circuit_board',    name: 'Torn Voltage',       price: 5400, flagship: true, colors: ['#111318', '#facc15', '#f59e0b'], url: 'assets/liveries/peregrine_circuit_board.glb?v=7' },
      { id: 'canyon_sunset',    name: 'Aurora Borealis',    price: 5800, flagship: true, colors: ['#0f172a', '#10b981', '#8b5cf6'], url: 'assets/liveries/peregrine_canyon_sunset.glb?v=7' },
      { id: 'crimson_samurai',  name: 'Retro Synthwave',    price: 6500, flagship: true, colors: ['#2e1065', '#ec4899', '#22d3ee'], url: 'assets/liveries/peregrine_crimson_samurai.glb?v=7' }
    ],
    phoenix: [
      { id: 'stock',            name: 'Metropolitan Fire',   price: 0,    colors: ['#dc2626', '#facc15', '#f8fafc'], url: 'assets/liveries/phoenix_skycrane.glb?v=7' },
      { id: 'northern_cargo',   name: 'Tundra Survey',       price: 3000, colors: ['#facc15', '#18181b', '#f8fafc'], url: 'assets/liveries/phoenix_northern_cargo.glb?v=7' },
      { id: 'firebird_plume',   name: 'Overlapping Streaks', price: 5000, flagship: true, colors: ['#f4f7fa', '#2479d0', '#16336f'], url: 'assets/liveries/phoenix_firebird_plume.glb?v=21' },
      { id: 'tiger_meet',       name: 'Industrial Hazard',   price: 5500, flagship: true, colors: ['#f5b81c', '#1b1e23', '#2f343b'], url: 'assets/liveries/phoenix_tiger_meet.glb?v=21' },
      { id: 'glacier_fracture', name: 'Solar Flare',         price: 6000, flagship: true, colors: ['#f9b233', '#ef6a1f', '#c92a1a'], url: 'assets/liveries/phoenix_glacier_fracture.glb?v=21' },
      { id: 'acid_hazard',      name: 'Tiger Meet',          price: 6500, flagship: true, colors: ['#f97316', '#111115', '#fef3c7'], url: 'assets/liveries/phoenix_acid_hazard.glb?v=7' },
      { id: 'royal_emerald',    name: 'Fluid Tribal',        price: 7500, flagship: true, colors: ['#f5f3ee', '#d0202a', '#1d1d22'], url: 'assets/liveries/phoenix_royal_emerald.glb?v=21' }
    ],
    uh60: [
      { id: 'stock',          name: 'Cascade Forestry', price: 0,    colors: ['#f8fafc', '#dc2626', '#d4a024'], url: 'assets/liveries/raven_forestry_huey.glb' },
      { id: 'heritage_olive', name: 'Heritage Olive',   price: 3500, colors: ['#3e4c2b', '#facc15', '#0f2347'], url: 'assets/liveries/raven_heritage_olive.glb' },
      { id: 'midnight_raven', name: 'Midnight Raven',   price: 5500, flagship: true, colors: ['#0a0a12', '#4338ca', '#38bdf8'], url: 'assets/liveries/raven_midnight_raven.glb' },
      { id: 'shark_digital',  name: 'Desert Shark',     price: 6500, flagship: true, colors: ['#d6b88d', '#991b1b', '#2c2520'], url: 'assets/liveries/raven_shark_digital.glb?v=7' },
      { id: 'retro_rally',    name: 'Extreme Flame',    price: 7000, flagship: true, colors: ['#0f172a', '#dc2626', '#facc15'], url: 'assets/liveries/raven_retro_rally.glb?v=7' },
      { id: 'lava_cracks',    name: 'Arctic Patrol',    price: 7500, flagship: true, colors: ['#f8fafc', '#475569', '#ea580c'], url: 'assets/liveries/raven_lava_cracks.glb?v=7' },
      { id: 'timber_ridge',   name: 'Timber Ridge',     price: 8500, flagship: true, colors: ['#14532d', '#f59e0b', '#1e3a5f'], url: 'assets/liveries/raven_timber_ridge.glb' }
    ],
    panther: [
      { id: 'stock',        name: 'Olive Scout',        price: 0,    colors: ['#4b5332', '#eab308', '#1f2419'], url: 'assets/liveries/panther_olive_scout.glb?v=2' },
      { id: 'desert_storm', name: 'Desert Storm',       price: 3400, colors: ['#d6b88d', '#7c5c3e', '#ea580c'], url: 'assets/liveries/panther_desert_storm.glb?v=2' },
      { id: 'backcountry',  name: 'Alpine Backcountry', price: 4800, flagship: true, colors: ['#14532d', '#f8fafc', '#f97316'], url: 'assets/liveries/panther_backcountry.glb?v=2' },
      { id: 'carbon_lime',  name: 'Torn Carbon Volt',   price: 5600, flagship: true, colors: ['#18181b', '#84cc16', '#facc15'], url: 'assets/liveries/panther_carbon_lime.glb?v=2' },
      { id: 'circuit',      name: 'Tricolore Airshow',  price: 6200, flagship: true, colors: ['#f8fafc', '#1d4ed8', '#dc2626'], url: 'assets/liveries/panther_circuit.glb?v=2' },
      { id: 'stealth_hex',  name: 'Cyber Stealth',      price: 7000, flagship: true, colors: ['#111318', '#06b6d4', '#22d3ee'], url: 'assets/liveries/panther_stealth_hex.glb?v=2' },
      { id: 'cosmic',       name: 'Black Panther',      price: 7800, flagship: true, colors: ['#0f0a1a', '#7c3aed', '#eab308'], url: 'assets/liveries/panther_cosmic.glb?v=2' }
    ],
    gull: [
      { id: 'stock',           name: 'Offshore Transport', price: 0,    colors: ['#e8641c', '#f6f7f8', '#182a4d'], url: 'assets/liveries/gull_coastal_utility.glb?v=21' },
      { id: 'timber_warden',   name: 'Luxury Corporate',   price: 3800, colors: ['#d6be96', '#0f2347', '#b45309'], url: 'assets/liveries/gull_timber_warden.glb?v=7' },
      { id: 'origami_prism',   name: 'Oceanic Wave',       price: 5800, flagship: true, colors: ['#f5fafb', '#149a9f', '#123c66'], url: 'assets/liveries/gull_origami_prism.glb?v=21' },
      { id: 'velocity_stripe', name: 'Geometric Polygon',  price: 6800, flagship: true, colors: ['#f4f7fa', '#2f8fe0', '#1c4fb4'], url: 'assets/liveries/gull_velocity_stripe.glb?v=21' },
      { id: 'pacific_horizon', name: 'Retro Gradient',     price: 7400, flagship: true, colors: ['#f59e0b', '#ec4899', '#6d28d9'], url: 'assets/liveries/gull_pacific_horizon.glb?v=7' },
      { id: 'seagull_racing',  name: 'White Marble Gold',  price: 8000, flagship: true, colors: ['#f7f4ec', '#cf9a2b', '#24262c'], url: 'assets/liveries/gull_seagull_racing.glb?v=21' },
      { id: 'kinetic_vector',  name: 'Kinetic Vector',     price: 9000, flagship: true, colors: ['#1b1d26', '#28c8e8', '#f03a86'], url: 'assets/liveries/gull_kinetic_vector.glb?v=21' }
    ],
    bluejay: [
      { id: 'stock',         name: 'Blue Jay Classic', price: 0,    colors: ['#1d63b8', '#f8fafc', '#d4a024'], url: 'assets/liveries/bluejay_bluejay_classic.glb?v=7' },
      { id: 'mash_olive',    name: 'Field Medic 47',   price: 1200, colors: ['#536337', '#f4efe0', '#dc2626'], url: 'assets/liveries/bluejay_mash_olive.glb?v=8' },
      { id: 'malibu_surf',   name: 'Sunset Cruiser',   price: 2800, flagship: true, colors: ['#1fa79a', '#f8efdc', '#f26a3d'], url: 'assets/liveries/bluejay_malibu_surf.glb?v=21' },
      { id: 'airshow_stunt', name: 'Golden Hornet',    price: 3400, flagship: true, colors: ['#facc15', '#111318', '#f8fafc'], url: 'assets/liveries/bluejay_airshow_stunt.glb?v=7' },
      { id: 'riveted_brass', name: 'Steampunk Copper', price: 4000, flagship: true, colors: ['#b8622c', '#e3b04b', '#9a4c22'], url: 'assets/liveries/bluejay_riveted_brass.glb?v=21' },
      { id: 'nordic_frost',  name: 'Glacier Shatter',  price: 4600, flagship: true, colors: ['#f8fafc', '#38bdf8', '#1e3a8a'], url: 'assets/liveries/bluejay_nordic_frost.glb?v=7' },
      { id: 'neon_mirage',   name: 'Torn Plasma',      price: 5200, flagship: true, colors: ['#1e1b4b', '#22d3ee', '#ec4899'], url: 'assets/liveries/bluejay_neon_mirage.glb?v=7' }
    ],
    albatross: [
      { id: 'stock',          name: 'Maritime Rescue',    price: 0,    colors: ['#f8fafc', '#dc2626', '#1e3a8a'], url: 'assets/liveries/albatross_maritime_rescue.glb' },
      { id: 'med_exec',       name: 'Mediterranean Exec', price: 3600, colors: ['#faf5ec', '#1d4ed8', '#94a3b8'], url: 'assets/liveries/albatross_med_exec.glb' },
      { id: 'heliski_alpine', name: 'Heli-Ski Alpine',    price: 5200, flagship: true, colors: ['#f8fafc', '#2563eb', '#f97316'], url: 'assets/liveries/albatross_heliski_alpine.glb' },
      { id: 'alpine_moonrise',name: 'Alpine Moonrise',    price: 6000, flagship: true, colors: ['#1e293b', '#93c5fd', '#14532d'], url: 'assets/liveries/albatross_alpine_moonrise.glb' },
      { id: 'black_gold',     name: 'Black & Gold Apex',  price: 6800, flagship: true, colors: ['#111318', '#eab308', '#f8fafc'], url: 'assets/liveries/albatross_black_gold.glb' },
      { id: 'torn_glacier',   name: 'Torn Glacier',       price: 7600, flagship: true, colors: ['#0f172a', '#22d3ee', '#f8fafc'], url: 'assets/liveries/albatross_torn_glacier.glb' },
      { id: 'prism_wildfire', name: 'Prismatic Wildfire', price: 8500, flagship: true, colors: ['#2c1038', '#f26a2e', '#e0337c'], url: 'assets/liveries/albatross_prism_wildfire.glb?v=21' }
    ],
    paladin: [
      { id: 'stock',            name: 'Naval Grey',       price: 0,    colors: ['#7f8c98', '#56626e', '#b3bec7'], url: 'assets/liveries/paladin_naval_slate.glb?v=21' },
      { id: 'alpine_amber',     name: 'U.S. Coast Guard', price: 4200, colors: ['#ea580c', '#f8fafc', '#1e3a8a'], url: 'assets/liveries/paladin_alpine_amber.glb?v=13' },
      { id: 'knight_herald',    name: 'Digital Camo',     price: 6200, flagship: true, colors: ['#334155', '#64748b', '#93c5fd'], url: 'assets/liveries/paladin_knight_herald.glb?v=13' },
      { id: 'abyssal_sonar',    name: 'Deep Sea Squadron', price: 7200, flagship: true, colors: ['#1d4ed8', '#22d3ee', '#cbd5e1'], url: 'assets/liveries/paladin_abyssal_sonar.glb?v=13' },
      { id: 'desert_sandstorm', name: 'Torn Carbon',      price: 7800, flagship: true, colors: ['#34383e', '#86cc2e', '#f1f3f0'], url: 'assets/liveries/paladin_desert_sandstorm.glb?v=21' },
      { id: 'copper_forge',     name: 'Magma Striker',    price: 8600, flagship: true, colors: ['#2b2422', '#ee5a1c', '#b3241a'], url: 'assets/liveries/paladin_copper_forge.glb?v=21' }
    ]
  };

  function makeDefaultCareer() {
    return {
      bank: 0,
      totalEarnings: 0,
      totalTrees: 0,
      ownedHelis: ['r22', 'bluejay'],
      selectedHeli: 'r22',
      ownedLiveries: { r22: ['stock'], bluejay: ['stock'], spark: ['stock'], service1a: ['stock'], md500: ['stock'], littlebird: ['stock'], phoenix: ['stock'], uh60: ['stock'], panther: ['stock'], gull: ['stock'], albatross: ['stock'], paladin: ['stock'] },
      selectedLiveries: { r22: 'stock', bluejay: 'stock', spark: 'stock', service1a: 'stock', md500: 'stock', littlebird: 'stock', phoenix: 'stock', uh60: 'stock', panther: 'stock', gull: 'stock', albatross: 'stock', paladin: 'stock' },
      debugUnlockAll: false,
      debugAuthed: false,
      tutorialCompleted: false,
      inputSetupDone: false,
      flightModeSetupDone: false,
      options: {
        volume: 0.85,
        dialogueVolume: 1.0,
        sfxVolume: 1.0,
        musicVolume: 1.0,
        invertCamY: false,
        kidMode: false,
        flightMode: 'acro',
        assistsEnabled: true,
        keyOverlayEnabled: false
      }
    };
  }

  function sanitizeCareer(saved) {
    const def = makeDefaultCareer();
    if (saved && typeof saved === 'object') {
      if (typeof saved.bank === 'number') def.bank = Math.max(0, Math.round(saved.bank));
      if (typeof saved.totalEarnings === 'number') def.totalEarnings = Math.max(0, Math.round(saved.totalEarnings));
      if (typeof saved.totalTrees === 'number') def.totalTrees = Math.max(0, Math.round(saved.totalTrees));
      if (Array.isArray(saved.ownedHelis) && saved.ownedHelis.length > 0) {
        def.ownedHelis = Array.from(new Set(['r22', 'bluejay', ...saved.ownedHelis]));
      }
      if (saved.ownedLiveries && typeof saved.ownedLiveries === 'object') {
        for (const heliId of Object.keys(LIVERY_CATALOG)) {
          const validIds = new Set(LIVERY_CATALOG[heliId].map((l) => l.id));
          const arr = Array.isArray(saved.ownedLiveries[heliId]) ? saved.ownedLiveries[heliId] : [];
          // Dragon Scale left the shop: refund it once (the id drops out of the save here)
          if (heliId === 'paladin' && arr.includes('valkyrie_plume') && saved.debugUnlockAll !== true) def.bank += 9500;
          def.ownedLiveries[heliId] = Array.from(new Set(['stock', ...arr.filter((id) => validIds.has(id))]));
        }
      }
      if (saved.debugUnlockAll === true) {
        def.debugUnlockAll = true;
        def.ownedHelis = Array.from(new Set([...def.ownedHelis, ...HELI_CATALOG.map((h) => h.id)]));
        for (const heliId of Object.keys(LIVERY_CATALOG)) {
          def.ownedLiveries[heliId] = LIVERY_CATALOG[heliId].map((l) => l.id);
        }
      }
      if (saved.selectedLiveries && typeof saved.selectedLiveries === 'object') {
        for (const heliId of Object.keys(LIVERY_CATALOG)) {
          const sel = saved.selectedLiveries[heliId];
          const ownedList = def.ownedLiveries[heliId] || ['stock'];
          if (typeof sel === 'string' && ownedList.includes(sel)) {
            def.selectedLiveries[heliId] = sel;
          }
        }
      }
      if (typeof saved.selectedHeli === 'string' && def.ownedHelis.includes(saved.selectedHeli)) {
        def.selectedHeli = saved.selectedHeli;
      }
      if (saved.debugAuthed === true) {
        def.debugAuthed = true;
      }
      if (saved.tutorialCompleted === true) {
        def.tutorialCompleted = true;
      }
      if (typeof saved.inputSetupDone === 'boolean') {
        def.inputSetupDone = saved.inputSetupDone;
      } else if (saved.tutorialCompleted === true || def.totalTrees > 0 || def.totalEarnings > 0) {
        def.inputSetupDone = true;
      }
      if (typeof saved.flightModeSetupDone === 'boolean') {
        def.flightModeSetupDone = saved.flightModeSetupDone;
      } else if (saved.tutorialCompleted === true || def.totalTrees > 0 || def.totalEarnings > 0) {
        def.flightModeSetupDone = true;
      }
      if (saved.options && typeof saved.options === 'object') {
        if (typeof saved.options.volume === 'number' && !Number.isNaN(saved.options.volume)) {
          def.options.volume = Math.max(0, Math.min(1, saved.options.volume));
        }
        if (typeof saved.options.dialogueVolume === 'number' && !Number.isNaN(saved.options.dialogueVolume)) {
          def.options.dialogueVolume = Math.max(0, Math.min(1, saved.options.dialogueVolume));
        }
        if (typeof saved.options.sfxVolume === 'number' && !Number.isNaN(saved.options.sfxVolume)) {
          def.options.sfxVolume = Math.max(0, Math.min(1, saved.options.sfxVolume));
        }
        if (typeof saved.options.musicVolume === 'number' && !Number.isNaN(saved.options.musicVolume)) {
          def.options.musicVolume = Math.max(0, Math.min(1, saved.options.musicVolume));
        }
        if (typeof saved.options.invertCamY === 'boolean') def.options.invertCamY = saved.options.invertCamY;
        if (typeof saved.options.kidMode === 'boolean') def.options.kidMode = saved.options.kidMode;
        if (saved.options.flightMode === 'acro' || saved.options.flightMode === 'arcade' || saved.options.flightMode === 'kid') {
          def.options.flightMode = saved.options.flightMode;
          def.options.kidMode = def.options.flightMode === 'kid';
        } else {
          def.options.flightMode = def.options.kidMode ? 'kid' : 'acro';
        }
        if (typeof saved.options.assistsEnabled === 'boolean') def.options.assistsEnabled = saved.options.assistsEnabled;
        if (typeof saved.options.keyOverlayEnabled === 'boolean') def.options.keyOverlayEnabled = saved.options.keyOverlayEnabled;
      }
    }
    return def;
  }

  function loadProfileStore() {
    try {
      const raw = JSON.parse(localStorage.getItem(PROFILES_STORAGE) || 'null');
      if (raw && Array.isArray(raw.slots)) {
        const slots = [];
        for (let i = 0; i < MAX_PROFILES; i++) {
          const s = raw.slots[i];
          if (s && typeof s === 'object' && typeof s.name === 'string' && s.name.trim()) {
            slots.push({ name: s.name.trim().slice(0, 20), career: sanitizeCareer(s.career) });
          } else {
            slots.push(null);
          }
        }
        let activeSlot = typeof raw.activeSlot === 'number' ? raw.activeSlot : -1;
        if (activeSlot < 0 || activeSlot >= MAX_PROFILES || !slots[activeSlot]) {
          activeSlot = slots.findIndex((s) => Boolean(s));
        }
        return { activeSlot, slots };
      }
    } catch (_) {}

    // One-time migration from legacy single-save career into Pilot 1
    let migrated = makeDefaultCareer();
    try {
      const old = JSON.parse(localStorage.getItem(CAREER_STORAGE) || 'null');
      if (old && typeof old === 'object') migrated = sanitizeCareer(old);
    } catch (_) {}
    const store = {
      activeSlot: 0,
      slots: [{ name: 'Pilot 1', career: migrated }, null, null]
    };
    try {
      localStorage.setItem(PROFILES_STORAGE, JSON.stringify(store));
    } catch (_) {}
    return store;
  }

  const DEFAULT_GAMEPAD_BINDS = {
    regular: {
      pitch: { type: 'axis', index: 1, dir: -1, label: 'Pitch Forward / Back' },
      roll: { type: 'axis', index: 0, dir: 1, label: 'Roll Left / Right' },
      yawAxis: { type: 'axis', index: -1, dir: 1, label: 'Yaw Stick' }, // index -1 = off, use the two Yaw buttons
      collAxis: { type: 'axis', index: -1, dir: 1, label: 'Collective Stick' }, // index -1 = off, use Collective Up / Down
      freeCam: { type: 'stick', index: -1, label: 'Free Cam Stick' }, // look around with a spare stick: index = first axis of the pair, -1 = off
      collUp: { type: 'btn', index: 7, label: 'Collective Up' },
      collDown: { type: 'btn', index: 6, label: 'Collective Down' },
      yawLeft: { type: 'btn', index: 4, label: 'Yaw Left' },
      yawRight: { type: 'btn', index: 5, label: 'Yaw Right' },
      ropeDrop: { type: 'btn', index: 0, label: 'Deploy Rope / Drop Tree' },
      camera: { type: 'btn', index: 3, label: 'Swap Camera' },
      assists: { type: 'btn', index: 2, label: 'Toggle Flight Assists' },
      centerCam: { type: 'btn', index: 1, label: 'Center Camera' },
      lights: { type: 'btn', index: 12, label: 'Landing Lights' },
      pause: { type: 'btn', index: 9, label: 'Pause Menu' }
    },
    kid: {
      fwdBack: { type: 'axis', index: 1, dir: -1, label: 'Fly Forward / Back' },
      turn: { type: 'axis', index: 0, dir: -1, label: 'Coordinated Turn' },
      freeCam: { type: 'stick', index: -1, label: 'Free Cam Stick' },
      takeoffLand: { type: 'btn', index: 3, label: 'Auto Take Off / Land' },
      ropeDrop: { type: 'btn', index: 0, label: 'Lower Rope / Drop Tree' },
      camera: { type: 'btn', index: 2, label: 'Swap Camera' },
      pause: { type: 'btn', index: 9, label: 'Pause Menu' }
    }
  };

  // Flight axes: picked from a list or by moving the stick. The hint says which way to push so the direction comes out right.
  const WILDFIRE_CHANCE = 0.12; // per new shift, never two shifts in a row or in a pilot's first two
  const COW_ESCAPE_CHANCE = 0.35; // per cattle job
  const COW_ESCAPE_COUNT = 3;
  const COW_ESCAPE_PAY = 1500; // each, on top of the job

  const GP_STICK_ROWS = {
    pitch: 'Push the pitch stick FORWARD',
    roll: 'Push the roll stick RIGHT',
    yawAxis: 'Push the yaw stick RIGHT',
    collAxis: 'Push the collective stick UP',
    fwdBack: 'Push the stick FORWARD',
    turn: 'Push the stick LEFT'
  };
  const GP_AXIS_REPLACES = { yawLeft: 'yawAxis', yawRight: 'yawAxis', collUp: 'collAxis', collDown: 'collAxis' };

  // Is this stick (axis pair) already doing another job? Then free cam can't have it.
  function gpStickInUse(modeBinds, first) {
    return Object.keys(modeBinds).some((k) => {
      const b = modeBinds[k];
      if (b.type !== 'axis' || (b.index !== first && b.index !== first + 1)) return false;
      const by = GP_AXIS_REPLACES[k];
      return !(by && modeBinds[by] && modeBinds[by].index >= 0); // replaced by a stick, so not active
    });
  }

  // Endpoints: where full stick is on this axis (bind.lo / bind.hi, -1..1 when not set)
  function gpEnds(b) {
    const lo = Number.isFinite(b.lo) ? b.lo : -1;
    const hi = Number.isFinite(b.hi) ? b.hi : 1;
    // Sticks rest at 0. If the whole travel is on one side of 0, the middle of the travel is the rest point instead.
    return { lo, hi, mid: lo < -0.15 && hi > 0.15 ? 0 : (lo + hi) / 2 };
  }
  function gpScaleAxis(b, v) {
    if (b.lo === undefined && b.hi === undefined) return v;
    const e = gpEnds(b);
    const span = v >= e.mid ? e.hi - e.mid : e.mid - e.lo;
    return THREE.MathUtils.clamp((v - e.mid) / Math.max(0.05, span), -1, 1);
  }

  function cloneDefaultGamepadBinds() {
    return JSON.parse(JSON.stringify(DEFAULT_GAMEPAD_BINDS));
  }

  function loadGamepadBinds() {
    const def = cloneDefaultGamepadBinds();
    try {
      const saved = JSON.parse(localStorage.getItem(GAMEPAD_BINDS_STORAGE) || 'null');
      if (saved && saved.regular && saved.kid) {
        for (const mode of ['regular', 'kid']) {
          for (const key of Object.keys(def[mode])) {
            if (saved[mode][key]) {
              def[mode][key] = Object.assign({}, def[mode][key], saved[mode][key]);
            }
          }
        }
      }
    } catch (_) {}
    return def;
  }

  const KEYBOARD_BINDS_STORAGE = 'heli_kb_binds_v1';
  const DEFAULT_KB_BINDS = {
    pitchFwd: 'KeyW',
    pitchBack: 'KeyS',
    rollLeft: 'KeyA',
    rollRight: 'KeyD',
    yawLeft: 'KeyQ',
    yawRight: 'KeyE',
    collUp: 'ShiftLeft',
    collDown: 'ControlLeft',
    ropeDrop: 'Space',
    releaseOnly: 'KeyF',
    camera: 'KeyC',
    centerCam: 'KeyV',
    lights: 'KeyL',
    assists: 'KeyT',
    mute: 'KeyM'
  };
  const KB_ACTION_LIST = [
    { key: 'pitchFwd', label: 'Pitch Forward' },
    { key: 'pitchBack', label: 'Pitch Back' },
    { key: 'rollLeft', label: 'Roll Left' },
    { key: 'rollRight', label: 'Roll Right' },
    { key: 'yawLeft', label: 'Yaw Left' },
    { key: 'yawRight', label: 'Yaw Right' },
    { key: 'collUp', label: 'Collective Up' },
    { key: 'collDown', label: 'Collective Down' },
    { key: 'ropeDrop', label: 'Rope / Drop' },
    { key: 'releaseOnly', label: 'Release Load' },
    { key: 'camera', label: 'Cycle Camera' },
    { key: 'centerCam', label: 'Center Camera' },
    { key: 'lights', label: 'Landing Lights' },
    { key: 'assists', label: 'Assists / Kid Lift' },
    { key: 'mute', label: 'Mute Audio' }
  ];

  function loadKeyboardBinds() {
    const def = Object.assign({}, DEFAULT_KB_BINDS);
    try {
      const saved = JSON.parse(localStorage.getItem(KEYBOARD_BINDS_STORAGE) || 'null');
      if (saved && typeof saved === 'object') {
        for (const k of Object.keys(DEFAULT_KB_BINDS)) {
          if (typeof saved[k] === 'string' && saved[k].length > 0) {
            def[k] = saved[k];
          }
        }
      }
    } catch (_) {}
    return def;
  }

  function formatKeyCode(code) {
    if (!code) return '---';
    if (code.startsWith('Key')) return code.slice(3);
    if (code.startsWith('Digit')) return code.slice(5);
    if (code.startsWith('Numpad')) return 'Num' + code.slice(6);
    const map = {
      ShiftLeft: 'L-Shift', ShiftRight: 'R-Shift',
      ControlLeft: 'L-Ctrl', ControlRight: 'R-Ctrl',
      AltLeft: 'L-Alt', AltRight: 'R-Alt',
      ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
      Space: 'Space', Enter: 'Enter', Tab: 'Tab', Backspace: 'Bksp',
      Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']',
      Backslash: '\\', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/'
    };
    return map[code] || code;
  }

  function isPlayStationGamepad(pad) {
    if (!pad || !pad.id) return false;
    return /054c|dualshock|dualsense|wireless controller|playstation|ps4|ps5|05c4|09cc|0ce6|0df2|0ba0/i.test(pad.id);
  }

  // Normalizes PS4 DualShock 4 & PS5 DualSense raw Windows DirectInput/Bluetooth layouts into Standard Gamepad axes & buttons!
  function normalizeGamepadState(pad) {
    if (!pad) return { axes: [], btns: [], isPS: false, remapped: false };
    const isPS = isPlayStationGamepad(pad);
    const rawAxes = pad.axes ? Array.from(pad.axes) : [];
    const rawBtns = pad.buttons ? Array.from(pad.buttons) : [];

    // Already standard-mapped (USB/modern Chromium/DS4Windows/Steam Input): pass straight through!
    if (pad.mapping === 'standard' || !isPS) {
      return { axes: rawAxes, btns: rawBtns, isPS, remapped: false };
    }

    // Raw Sony DirectInput/HID (common on Windows Bluetooth for PS4 DualShock 4 & PS5 DualSense!)
    const mkBtn = (pressed, value) => ({ pressed: Boolean(pressed), value: typeof value === 'number' ? value : (pressed ? 1 : 0) });
    const rb = (idx) => {
      const b = rawBtns[idx];
      if (!b) return mkBtn(false, 0);
      const v = typeof b.value === 'number' ? b.value : (b.pressed ? 1 : 0);
      return mkBtn(Boolean(b.pressed || v > 0.5), v);
    };

    // Axes: LX=0, LY=1, RX=2, RY=5 (axes 3 & 4 are L2/R2 analog -1..+1 on Windows DualShock 4 / DualSense HID!)
    const lx = rawAxes[0] || 0;
    const ly = rawAxes[1] || 0;
    const rx = rawAxes[2] || 0;
    const ry = rawAxes.length >= 6 ? (rawAxes[5] || 0) : (rawAxes[3] || 0);
    const stdAxes = [lx, ly, rx, ry];

    // Analog L2/R2 triggers (-1.0 released -> +1.0 full press), combined with digital fallback buttons 6/7
    const l2Dig = rb(6);
    const r2Dig = rb(7);
    let l2Val = l2Dig.value;
    let r2Val = r2Dig.value;
    if (rawAxes.length >= 5) {
      const aL2 = THREE.MathUtils.clamp(((rawAxes[3] !== undefined ? rawAxes[3] : -1) + 1) * 0.5, 0, 1);
      const aR2 = THREE.MathUtils.clamp(((rawAxes[4] !== undefined ? rawAxes[4] : -1) + 1) * 0.5, 0, 1);
      // Only adopt analog trigger axis if it isn't stuck neutral at exactly 0.5 when untouched
      if (Math.abs(rawAxes[3]) > 0.02 || l2Dig.pressed) l2Val = Math.max(l2Dig.pressed ? 1 : 0, aL2);
      if (Math.abs(rawAxes[4]) > 0.02 || r2Dig.pressed) r2Val = Math.max(r2Dig.pressed ? 1 : 0, aR2);
    }

    // D-pad Hat Switch on rawAxes[9] (Windows DirectInput POV hat: -1=Up, -0.43=Right, +0.14=Down, +0.71=Left, >1.1=Neutral)
    let dUp = false, dDown = false, dLeft = false, dRight = false;
    if (rawAxes.length >= 10 && Math.abs(rawAxes[9]) <= 1.05) {
      const h = rawAxes[9];
      if (h < -0.85 || h > 0.85) dUp = true;
      if (h > -0.85 && h < -0.02) dRight = true;
      if (h > -0.25 && h < 0.55) dDown = true;
      if (h > 0.30 && h <= 1.05) dLeft = true;
    } else if (rawBtns.length >= 16) {
      dUp = rb(12).pressed;
      dDown = rb(13).pressed;
      dLeft = rb(14).pressed;
      dRight = rb(15).pressed;
    }

    // Standard Gamepad button order:
    // 0:Cross(A), 1:Circle(B), 2:Square(X), 3:Triangle(Y), 4:L1, 5:R1, 6:L2, 7:R2,
    // 8:Share/Create, 9:Options, 10:L3, 11:R3, 12:Up, 13:Down, 14:Left, 15:Right, 16:PS, 17:Touchpad
    const stdBtns = [
      rb(1),
      rb(2),
      rb(0),
      rb(3),
      rb(4),
      rb(5),
      mkBtn(l2Val > 0.25 || l2Dig.pressed, l2Val),
      mkBtn(r2Val > 0.25 || r2Dig.pressed, r2Val),
      rb(8),
      rb(9),
      rb(10),
      rb(11),
      mkBtn(dUp, dUp ? 1 : 0),
      mkBtn(dDown, dDown ? 1 : 0),
      mkBtn(dLeft, dLeft ? 1 : 0),
      mkBtn(dRight, dRight ? 1 : 0),
      rb(12),
      rb(13)
    ];
    return { axes: stdAxes, btns: stdBtns, isPS: true, remapped: true };
  }

  function renderXboxIconHtml(bind) {
    if (!bind) return '';
    const isPS = window.__hhGpStyle === 'playstation';
    if (bind.type === 'axis') {
      const map = {
        0: `<span class="xb-icon xb-stick">${isPS ? 'L3' : 'LS'} &harr;</span>`,
        1: `<span class="xb-icon xb-stick">${isPS ? 'L3' : 'LS'} &#8597;</span>`,
        2: `<span class="xb-icon xb-stick">${isPS ? 'R3' : 'RS'} &harr;</span>`,
        3: `<span class="xb-icon xb-stick">${isPS ? 'R3' : 'RS'} &#8597;</span>`
      };
      return map[bind.index] || `<span class="xb-icon xb-stick">AX${bind.index}</span>`;
    }
    const btnMap = isPS
      ? {
          0: '<span class="xb-icon xb-x">&#10005;</span>',
          1: '<span class="xb-icon xb-b">&#9711;</span>',
          2: '<span class="xb-icon xb-a">&#9633;</span>',
          3: '<span class="xb-icon xb-y">&#9651;</span>',
          4: '<span class="xb-icon xb-bumper">L1</span>',
          5: '<span class="xb-icon xb-bumper">R1</span>',
          6: '<span class="xb-icon xb-trigger">L2</span>',
          7: '<span class="xb-icon xb-trigger">R2</span>',
          8: '<span class="xb-icon xb-menu">SH</span>',
          9: '<span class="xb-icon xb-menu">OPT</span>',
          10: '<span class="xb-icon xb-stick">L3</span>',
          11: '<span class="xb-icon xb-stick">R3</span>',
          12: '<span class="xb-icon xb-dpad">D-&uarr;</span>',
          13: '<span class="xb-icon xb-dpad">D-&darr;</span>',
          14: '<span class="xb-icon xb-dpad">D-&larr;</span>',
          15: '<span class="xb-icon xb-dpad">D-&rarr;</span>'
        }
      : {
          0: '<span class="xb-icon xb-a">A</span>',
          1: '<span class="xb-icon xb-b">B</span>',
          2: '<span class="xb-icon xb-x">X</span>',
          3: '<span class="xb-icon xb-y">Y</span>',
          4: '<span class="xb-icon xb-bumper">LB</span>',
          5: '<span class="xb-icon xb-bumper">RB</span>',
          6: '<span class="xb-icon xb-trigger">LT</span>',
          7: '<span class="xb-icon xb-trigger">RT</span>',
          8: '<span class="xb-icon xb-menu">&#10697;</span>',
          9: '<span class="xb-icon xb-menu">&#9776;</span>',
          10: '<span class="xb-icon xb-stick">L3</span>',
          11: '<span class="xb-icon xb-stick">R3</span>',
          12: '<span class="xb-icon xb-dpad">D-&uarr;</span>',
          13: '<span class="xb-icon xb-dpad">D-&darr;</span>',
          14: '<span class="xb-icon xb-dpad">D-&larr;</span>',
          15: '<span class="xb-icon xb-dpad">D-&rarr;</span>'
        };
    return btnMap[bind.index] || `<span class="xb-icon xb-bumper">B${bind.index}</span>`;
  }

  // three r147 bug: with shadow maps off, a shadow-casting SpotLight still opens the shadowmap_vertex block, which then
  // reads directional/point shadow uniforms that are only declared under USE_SHADOWMAP. Guard those loops so that every
  // lit shader compiles on Low, whatever lights exist or are added later.
  if (THREE.ShaderChunk && THREE.ShaderChunk.shadowmap_vertex) {
    THREE.ShaderChunk.shadowmap_vertex = THREE.ShaderChunk.shadowmap_vertex.replace(
      /#if (NUM_(?:DIR|POINT)_LIGHT_SHADOWS > 0)(?!\s*\|\|)/g,
      '#if defined( USE_SHADOWMAP ) && $1'
    );
  }

  class Game {
    constructor() {
      this.canvas = document.getElementById('game-canvas');
      this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
      const savedQ = localStorage.getItem('hh_gfx_quality');
      this._gfxUserPinned = Boolean(savedQ);
      this.gfxQuality = savedQ || this._detectOptimalQuality();
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.02;
      this.renderer.outputEncoding = THREE.sRGBEncoding;

      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.3, 9500);

      // Defer heavy world construction to staged async loader so browser never freezes on startup!
      this.world = new World(this.scene, true);
      this.heli = null;
      this.audio = new window.SoundEngine();

      this.keys = {};
      this.mouseDragging = false;
      this.freeLookEnabled = localStorage.getItem('hh_freelook_enabled') !== '0';
      this.gamepadEnabled = localStorage.getItem('hh_gamepad_enabled') !== '0';
      this._gpNavCooldown = 0;
      this._gpFocusedEl = null;
      this._radioRawCaption = '';
      this.started = false;
      this.readyToLaunch = false;
      this.paused = false;
      this.cameraMode = 0; // 0: Chase, 1: Cockpit, 2: Wide Follow
      this.camZoomMult = 1.0; // Mousewheel 3rd-person zoom multiplier (0.45x .. 2.4x)
      this.cockpitFov = null; // Mousewheel cockpit FOV override (45 .. 120 deg; null = model default)
      this.assistsEnabled = true;
      this.profileStore = loadProfileStore();
      const activeProf =
        this.profileStore.activeSlot >= 0 ? this.profileStore.slots[this.profileStore.activeSlot] : null;
      this.career = activeProf ? activeProf.career : makeDefaultCareer();
      window.__DEBUG_UNLOCK_ALL = Boolean(this.career.debugUnlockAll);
      this.invertCamY = localStorage.getItem(INVERT_Y_KEY) === '1';
      this.keyOverlayEnabled = localStorage.getItem(KEY_OVERLAY_STORAGE) === '1';
      this.heliModel = this.career.selectedHeli || 'r22';
      const savedFlightMode = localStorage.getItem('hh_flight_mode');
      const legacyKid = localStorage.getItem(KID_MODE_STORAGE) === '1';
      this.flightMode = ['acro', 'arcade', 'kid'].includes(savedFlightMode)
        ? savedFlightMode
        : (legacyKid ? 'kid' : 'acro');
      this.kidMode = this.flightMode === 'kid';
      this.flightModeModalOpen = false;
      this._tutorialModeChosenThisRun = false;
      this.shiftBasePay = 0;
      this.shiftBonusPay = 0;
      this.shiftMissPay = 0;
      this.shiftFuelCost = 0;
      this.refuelCostAccum = 0;
      this.shiftEndingRTB = false;
      this.endShiftFading = false;
      this.padOrbitActive = false;
      this.padOrbitAngle = 0.65;
      this.hangarActive = false;
      // Indoor hangar (home base) scene + orbit camera state
      this.hangarEnv = null;
      this._hangarIndoor = false;
      this._hangarDrag = false;
      this._hgYaw = 0.42;
      this._hgYawCur = 0.42;
      this._hgPitch = 0.2;
      this._hgPitchCur = 0.2;
      this._hgZoom = 1.0;
      this._hgZoomCur = 1.0;
      this.hangarIdx = 0;
      this.hangarReturnTo = 'pause';
      this._hangarBackup = null;
      this.kidAirborne = false;
      this.kidYaw = Math.PI / 2;
      this.kidPitch = 0;
      this.kidRoll = 0;
      this.gpBinds = loadGamepadBinds();
      this.kbBinds = loadKeyboardBinds();
      const savedScheme = localStorage.getItem('hh_control_scheme');
      this.controlScheme = ['controller', 'keyboard', 'keyboard_mouse'].includes(savedScheme)
        ? savedScheme
        : (this.gamepadEnabled ? 'controller' : 'keyboard');
      this.gamepadEnabled = this.controlScheme === 'controller';
      this.mouseControlEnabled = this.controlScheme === 'keyboard_mouse';
      const savedMouseMode = localStorage.getItem('hh_mouse_flight_mode');
      this.mouseFlightMode = savedMouseMode === 'rifle' ? 'rifle' : 'traditional';
      this.mouseInvertX = localStorage.getItem('hh_mouse_invert_x') === '1';
      this.mouseInvertY = localStorage.getItem('hh_mouse_invert_y') === '1';
      this.mouseInput = { x: 0, y: 0 };
      const savedPitchSens = parseFloat(localStorage.getItem('hh_pitch_sens'));
      const savedRollSens = parseFloat(localStorage.getItem('hh_roll_sens'));
      this.pitchSens = (!Number.isNaN(savedPitchSens) && savedPitchSens >= 0.25 && savedPitchSens <= 2.0) ? savedPitchSens : 1.0;
      this.rollSens = (!Number.isNaN(savedRollSens) && savedRollSens >= 0.25 && savedRollSens <= 2.0) ? savedRollSens : 1.0;
      const loadSens = (key) => {
        const v = parseFloat(localStorage.getItem(key));
        return v >= 0.25 && v <= 2.0 ? v : 1.0;
      };
      this.yawSens = loadSens('hh_yaw_sens');
      this.collSens = loadSens('hh_coll_sens');
      this.gpConnected = false;
      this.gpName = '';
      this.gpPrevBtns = [];
      this.gpModalOpen = false;
      this.kbModalOpen = false;
      this.kbListening = null;
      this.optionsModalOpen = false;
      this.activeOptionsTab = 'main';
      this.gpModalTab = 'regular';
      this.gpListening = null;
      this.gpInput = {
        pitch: 0,
        roll: 0,
        yaw: 0,
        coll: 0,
        camX: 0,
        camY: 0,
        kidFwd: 0,
        kidTurn: 0,
        kidAlt: 0
      };
      this.keyOverlayEls = {};

      // Free camera look state (independent of helicopter rotation in third-person!)
      this.camWorldYaw = Math.PI / 2;
      this.camYawOffset = 0;
      this.camPitchOffset = 0;
      this.wasPointerLocked = false;
      this.cameraEnabledOnce = false;

      this.targetAltitude = 1.72;
      this.bumpCooldown = 0;
      this.washTimer = 0;
      this.dropCooldown = 0;
      this.gpsHudAccum = 0;
      this.fuelHudAccum = 0;
      this.lastClockStr = '';
      this.selectedTree = null;
      this.activeTeam = null;
      this.fallingTrees = [];
      this.score = 0;
      this.treesLoaded = 0;
      this.runActive = false;
      this.runElapsed = 0;

      // Full 9-Minute Workday Cycle (540s real-time: 05:45 AM Dawn -> 07:45 PM Sunset Dusk)
      // Plus optional 4-minute solo night overtime (240s) at 1.5x pay!
      this.DAY_DURATION_SEC = 540;
      this.OVERTIME_DURATION_SEC = 240;
      this.overtimeActive = false;
      this.overtimeUsedThisShift = false;
      this.overtimeElapsed = 0;
      this.shiftEndedEarly = false;
      this.dayElapsed = 0;
      this.dayComplete = false;
      this.dropStats = { bullseye: 0, close: 0, outer: 0, miss: 0 };

      // Interactive First-Tree Flight Tutorial State (only plays on new profiles until completed!)
      this.tutorialPending = !Boolean(this.career && this.career.tutorialCompleted);
      this.tutorialActive = false;
      this.tutorialModalOpen = false;
      this.tutorialFrozen = false;
      this.introCutsceneActive = false;
      this.introCutsceneTime = 0;
      this._radioCapHideTimer = null;
      this._radioNextTimer = null;
      this._radioCapToken = 0;
      this._radioPlaying = false;
      this._radioCurrentClip = null;
      this._radioQueue = [];
      this.tutorialStep = 'takeoff';
      this.tutStepTimer = 0;
      this.tutPitchAccum = 0;
      this.tutRollAccum = 0;
      this.tutYawAccum = 0;
      this.tutTreeDropped = false;
      this.tutDropDelay = 0;
      this.tutRefuelDone = false;

      // Instant Replay System (12-Second Rolling Ring Buffer + 3 Cinematic Cameras + 0.5x Slow-Mo)
      this.REPLAY_MAX_SEC = 12.0;
      this.REPLAY_SAMPLE_DT = 1 / 30;
      this.replayFrames = [];
      this.replayRecordAccum = 0;
      this.replayRecordClock = 0;
      this.replayActive = false;
      this.replayTime = 0;
      this.replayDuration = 0;
      this.replayCamIdx = 0; // 0: Fuel Tech POV, 1: Tail Boom, 2: Tripod (12m), 3: Gameplay Cam, 4: Free Drone
      this.replaySlowMo = false;
      this.replayPaused = false;
      this.replayHudHidden = false;
      this.replaySimTime = 0;
      this.replayTripodPos = new THREE.Vector3();
      this.dronePos = new THREE.Vector3();
      this.droneYaw = 0;
      this.dronePitch = -0.18;
      this.replayScrubbing = false;
      this.replaySlungMeshes = null;
      this.replayFallingPool = [];
      this.npcCamFov = 58;
      this.npcCamLook = new THREE.Vector3();
      this.npcLastDropPos = new THREE.Vector3();
      this.npcDropLinger = 0;
      this._liveBackup = null;
      this._rPosA = new THREE.Vector3();
      this._rPosB = new THREE.Vector3();
      this._rQuatA = new THREE.Quaternion();
      this._rQuatB = new THREE.Quaternion();
      this._rHookA = new THREE.Vector3();
      this._rHookB = new THREE.Vector3();
      this._rCamPos = new THREE.Vector3();
      this._rCamLook = new THREE.Vector3();
      this._rCamUp = new THREE.Vector3();

      this.camPos = new THREE.Vector3(0, 8, -18);
      this.camLook = new THREE.Vector3(0, 2, 4);
      this.camLookDir = new THREE.Vector3(0, 0, 1);
      this.chaseHeading = new THREE.Vector3(0, 0, 1);
      this.lastTime = performance.now();

      this._bindUI();
      this._initAsync();
    }

    async _initAsync() {
      const elPlayLbl = document.getElementById('btn-play-label');
      const btnPlay = document.getElementById('btn-play-launch');
      const elLoading = document.getElementById('loading-screen');
      this.elLoading = elLoading;

      const setProg = (pct) => {
        if (elPlayLbl && pct < 100) {
          elPlayLbl.textContent = `Loading ${Math.round(pct)}%`;
        }
      };
      const tick = () => new Promise((r) => setTimeout(r, 14));

      await this.world.buildAsync(setProg);

      this.vfx = typeof window.VfxSystem === 'function' ? new window.VfxSystem(this.scene) : null;
      if (this.world) this.world.vfx = this.vfx;

      setProg(84, 'Assembling helicopters & glass avionics...');
      await tick();
      this.heli = new window.Helicopter(this.scene);
      this._applyEquippedLivery(this.heliModel);
      this.heli.setModel(this.heliModel);
      this._syncFuelTruckForModel(this.heliModel);

      setProg(91, 'Charting aerial topographic MFD map...');
      await tick();
      this._buildTopoMapCanvas();
      this._bindInput();
      this._resetFlight();
      this._updateDayClockHud();

      setProg(96, 'Pre-compiling WebGL shaders & shadow maps...');
      await tick();
      if (window.prewarmHeliShaders) {
        window.prewarmHeliShaders(this.renderer, this.scene, this.camera);
      }
      // Pre-build & pre-compile indoor Hangar (INCLUDING Reflector mirror pass + heli lights!) behind the loading screen
      const hangarEnvBoot = this._ensureHangarEnv();
      if (hangarEnvBoot && this.heli && this.heli.root) {
        try {
          // Temporarily mount heli into hangar scene so exact light counts (Nav/Strobe/Beacon/Search) match!
          this.scene.remove(this.heli.root);
          hangarEnvBoot.scene.add(this.heli.root);
          if (window.prewarmHeliShaders && !hangarEnvBoot._heliShadersPrewarmed) {
            hangarEnvBoot._heliShadersPrewarmed = true;
            // doRender=true triggers BOTH the main Hangar pass AND the Reflector mirror pass!
            window.prewarmHeliShaders(this.renderer, hangarEnvBoot.scene, this.camera, true);
          } else {
            this.renderer.render(hangarEnvBoot.scene, this.camera);
          }
          hangarEnvBoot.scene.remove(this.heli.root);
          this.scene.add(this.heli.root);
        } catch (_) {
          if (this.heli.root.parent !== this.scene) this.scene.add(this.heli.root);
        }
      }
      // Pre-compile all materials & render 2 warm-up frames behind loading screen -> ZERO first-frame lag spike!
      this.world.update(0.016, 0, this.heli.position, 0.0);
      this.heli.updateVisuals(0.016, 0, FUEL_PAD_CENTER.y, FUEL_PAD_CENTER.y, this.world.lowLightFactor);
      this._updateCamera(0.016);
      this._updateGps(0, FUEL_PAD_CENTER.y);
      this._renderFuelGauge(0, false);
      this.renderer.compile(this.scene, this.camera);
      this._updateTargetHudMarker();
      this.renderer.render(this.scene, this.camera);
      await tick();
      this._updateTargetHudMarker();
      this.renderer.render(this.scene, this.camera);

      setProg(100, '');
      this.readyToLaunch = true;
      window.dispatchEvent(new Event('resize'));
      this._initMenuDroneShow();
      if (elLoading) elLoading.classList.add('live-drone');
      ['score-wrap', 'mfd-wrap', 'fuel-wrap', 'key-overlay'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.classList.add('hidden');
      });

      // Optional 4-view orthographic/telephoto studio inspection sheet via ?inspect=md500 or ?inspect=littlebird
      const inspectParam = new URLSearchParams(window.location.search).get('inspect');
      if (inspectParam === 'md500') {
        this._renderMd500InspectionSheet();
        return;
      } else if (inspectParam === 'littlebird') {
        this._renderLittleBirdOverlaySheet();
        return;
      } else if (inspectParam === 'uh60') {
        this._renderUH60OverlaySheet();
        return;
      } else if (inspectParam === 'world') {
        this._renderWorldInspectionSheet();
        return;
      }

      const elFsPopup = document.getElementById('fs-prompt-popup');
      const btnFsEnable = document.getElementById('btn-fs-prompt-enable');
      const btnFsClose = document.getElementById('btn-fs-prompt-close');
      const elCamHint = document.getElementById('cam-click-hint');
      this.elCamHint = elCamHint;
      this.elTutBanner = document.getElementById('tutorial-banner');
      this.elTutStepLbl = document.getElementById('tut-step-lbl');
      this.elTutText = document.getElementById('tut-text');
      this.elTutSub = document.getElementById('tut-sub');
      this.elTutPopup = document.getElementById('tutorial-popup-modal');
      this.elTutPopStep = document.getElementById('tut-pop-step');
      this.elTutPopTitle = document.getElementById('tut-pop-title');
      this.elTutPopSub = document.getElementById('tut-pop-sub');
      this.elRadioCapBox = document.getElementById('radio-caption-box');
      this.elRadioCapChan = document.getElementById('radio-cap-chan');
      this.elRadioCapText = document.getElementById('radio-cap-text');
      this.elRadioCapSkip = document.getElementById('radio-cap-skip');
      this._fuelTechGreeted = false;
      this.elTutModal = document.getElementById('tutorial-complete-modal');
      this.elMfdWrap = document.getElementById('mfd-wrap');
      this.elFuelWrap = document.getElementById('fuel-wrap');

      const btnTutNext = document.getElementById('btn-tut-next');
      if (btnTutNext) {
        btnTutNext.addEventListener('click', (e) => {
          e.stopPropagation();
          this._onTutorialPopupNext();
        });
      }
      const btnTutPopSkip = document.getElementById('btn-tut-pop-skip');
      if (btnTutPopSkip) {
        btnTutPopSkip.addEventListener('click', (e) => {
          e.stopPropagation();
          this._skipTutorial();
        });
      }

      const btnSkipTut = document.getElementById('btn-skip-tut');
      if (btnSkipTut) {
        btnSkipTut.addEventListener('click', (e) => {
          e.stopPropagation();
          this._skipTutorial();
        });
      }
      const btnTutStartShift = document.getElementById('btn-tut-start-shift');
      if (btnTutStartShift) {
        btnTutStartShift.addEventListener('click', (e) => {
          e.stopPropagation();
          this._finishTutorialAndStartShift();
        });
      }
      const btnTutPractice = document.getElementById('btn-tut-practice');
      if (btnTutPractice) {
        btnTutPractice.addEventListener('click', (e) => {
          e.stopPropagation();
          this._restartTutorialWithNewTree();
        });
      }

      const showCamHintAfterFs = () => {
        if (elFsPopup) elFsPopup.classList.add('hidden');
        if (this.mp && this.mp.active && this.mp.inShift) {
          if (elCamHint && document.pointerLockElement !== this.canvas && !this.gpConnected) {
            elCamHint.classList.remove('hidden');
          }
          return;
        }
        if (this.tutorialPending && !this.tutorialActive) {
          this._startTutorial();
        } else {
          this._startNewDay();
          if (elCamHint && document.pointerLockElement !== this.canvas && !this.gpConnected) {
            elCamHint.classList.remove('hidden');
          }
        }
      };

      if (btnFsEnable) {
        btnFsEnable.addEventListener('click', async (e) => {
          e.stopPropagation();
          await this.toggleFullscreen();
          showCamHintAfterFs();
          // Also immediately lock mouse free-cam inside the same user gesture (Keyboard mode only)
          if (this.started && !this.paused && this.freeLookEnabled && !this.gpConnected) {
            this.cameraEnabledOnce = true;
            this._requestCanvasPointerLock();
          }
        });
      }
      if (btnFsClose) {
        btnFsClose.addEventListener('click', (e) => {
          e.stopPropagation();
          showCamHintAfterFs();
        });
      }

      // Fresh-Account Onboarding: Keyboard vs. Xbox Controller modal buttons
      const btnInputKb = document.getElementById('btn-input-keyboard');
      const btnInputXbox = document.getElementById('btn-input-xbox');
      const btnInputWaitBack = document.getElementById('btn-input-wait-back');
      if (btnInputKb) {
        btnInputKb.addEventListener('click', (e) => {
          e.stopPropagation();
          this.gamepadEnabled = false;
          this.freeLookEnabled = true;
          try {
            localStorage.setItem('hh_gamepad_enabled', '0');
            localStorage.setItem('hh_freelook_enabled', '1');
          } catch (_) {}
          this.gpConnected = false;
          this._clearGpMenuFocus();
          if (this.career) {
            this.career.inputSetupDone = true;
            this._saveCareer();
          }
          this._syncPauseToggleLabels();
          this._syncControlsLegendUi();
          this._syncKidModeUi();
          this._refreshRadioCaptionDisplay();
          this._closeInputSetupModal();
          if (this.career && !this.career.flightModeSetupDone) {
            this._openFlightModeOnboardingModal();
          } else {
            this._proceedAfterInputSetup();
          }
        });
      }
      if (btnInputXbox) {
        btnInputXbox.addEventListener('click', (e) => {
          e.stopPropagation();
          this.gamepadEnabled = true;
          this.freeLookEnabled = false;
          try {
            localStorage.setItem('hh_gamepad_enabled', '1');
            localStorage.setItem('hh_freelook_enabled', '0');
          } catch (_) {}
          this._syncPauseToggleLabels();
          // Check immediately if an Xbox / USB controller is already connected
          const pads = navigator.getGamepads ? navigator.getGamepads() : [];
          let hasPad = Boolean(this.gpConnected);
          if (!hasPad) {
            for (let i = 0; i < pads.length; i++) {
              if (pads[i] && pads[i].connected) {
                hasPad = true;
                break;
              }
            }
          }
          if (hasPad) {
            this._closeInputSetupModal();
            this._gpNavCooldown = 0.35;
            this._openGamepadModal(true);
          } else {
            const chooseEl = document.getElementById('input-setup-choose');
            const waitEl = document.getElementById('input-setup-wait');
            if (chooseEl) chooseEl.classList.add('hidden');
            if (waitEl) waitEl.classList.remove('hidden');
            this._waitingForOnboardingPad = true;
          }
        });
      }
      if (btnInputWaitBack) {
        btnInputWaitBack.addEventListener('click', (e) => {
          e.stopPropagation();
          this._waitingForOnboardingPad = false;
          const chooseEl = document.getElementById('input-setup-choose');
          const waitEl = document.getElementById('input-setup-wait');
          if (waitEl) waitEl.classList.add('hidden');
          if (chooseEl) chooseEl.classList.remove('hidden');
        });
      }

      if (btnPlay) {
        btnPlay.disabled = false;
        if (elPlayLbl) elPlayLbl.textContent = 'Play';

        // Title Screen Music + bottom-center Mute button
        const btnTitleMusicMute = document.getElementById('btn-title-music-mute');
        const syncTitleMusicBtn = () => {
          if (!btnTitleMusicMute) return;
          const muted = Boolean(this.audio && this.audio.titleMusicMuted);
          btnTitleMusicMute.textContent = muted ? '🔇 Muted' : '🔊 Music';
          btnTitleMusicMute.classList.toggle('muted', muted);
        };
        syncTitleMusicBtn();
        if (btnTitleMusicMute) {
          btnTitleMusicMute.addEventListener('click', (e) => {
            e.stopPropagation();
            if (this.audio && this.audio.toggleTitleMusicMute) {
              this.audio.toggleTitleMusicMute();
              syncTitleMusicBtn();
            }
          });
        }
        if (this.audio && this.audio.startTitleMusic) {
          this.audio.startTitleMusic();
        }

        // Main Menu "Select Pilot" inline profile switcher + Create / Delete Confirmation modals
        const titleMainControls = document.getElementById('title-main-controls');
        const titleProfileControls = document.getElementById('title-profile-controls');
        const btnSelectPilot = document.getElementById('btn-select-pilot');
        const btnProfileBack = document.getElementById('btn-profile-back');
        const profileCreateModal = document.getElementById('profile-create-modal');
        const profileNameInput = document.getElementById('profile-name-input');
        const profileCreateMsg = document.getElementById('profile-create-msg');
        const btnProfileCreateConfirm = document.getElementById('btn-profile-create-confirm');
        const btnProfileCreateCancel = document.getElementById('btn-profile-create-cancel');
        const profileDeleteModal = document.getElementById('profile-delete-modal');
        const profileDeleteDesc = document.getElementById('profile-delete-desc');
        const btnProfileDeleteConfirm = document.getElementById('btn-profile-delete-confirm');
        const btnProfileDeleteCancel = document.getElementById('btn-profile-delete-cancel');

        this._pendingCreateSlot = -1;
        this._pendingDeleteSlot = -1;

        const openProfileSelect = () => {
          this._renderProfileSlots();
          if (titleMainControls) titleMainControls.classList.add('hidden');
          if (titleProfileControls) titleProfileControls.classList.remove('hidden');
        };
        const closeProfileSelect = () => {
          if (titleProfileControls) titleProfileControls.classList.add('hidden');
          if (titleMainControls) titleMainControls.classList.remove('hidden');
          this._syncBankLabels();
        };
        this._openProfileSelect = openProfileSelect;
        this._closeProfileSelect = closeProfileSelect;

        this._openCreateProfileModal = (slotIdx) => {
          this._pendingCreateSlot = slotIdx;
          if (profileNameInput) profileNameInput.value = `Pilot ${slotIdx + 1}`;
          if (profileCreateMsg) profileCreateMsg.textContent = '';
          if (profileCreateModal) profileCreateModal.classList.remove('hidden');
          if (profileNameInput) {
            setTimeout(() => {
              profileNameInput.focus();
              profileNameInput.select();
            }, 20);
          }
        };

        this._openDeleteProfileModal = (slotIdx) => {
          const slot = this.profileStore.slots[slotIdx];
          if (!slot) return;
          this._pendingDeleteSlot = slotIdx;
          if (profileDeleteDesc) {
            profileDeleteDesc.innerHTML = `Are you sure you want to delete <strong>${slot.name}</strong> ($${slot.career.bank.toLocaleString()} bank, ${slot.career.totalTrees} trees) and all of its progress? This cannot be undone.`;
          }
          if (profileDeleteModal) profileDeleteModal.classList.remove('hidden');
        };

        if (btnSelectPilot) {
          btnSelectPilot.classList.remove('hidden');
          btnSelectPilot.addEventListener('click', (e) => {
            e.stopPropagation();
            if (!this.readyToLaunch) return;
            openProfileSelect();
          });
        }
        const btnTitleOptions = document.getElementById('btn-title-options');
        if (btnTitleOptions) {
          btnTitleOptions.classList.remove('hidden');
          btnTitleOptions.addEventListener('click', (e) => {
            e.stopPropagation();
            if (!this.readyToLaunch) return;
            this._openOptionsModal();
          });
        }
        const btnTitleCredits = document.getElementById('btn-title-credits');
        const creditsModal = document.getElementById('credits-modal');
        const btnCreditsClose = document.getElementById('btn-credits-close');
        const closeCreditsModal = () => {
          if (creditsModal) creditsModal.classList.add('hidden');
        };
        if (btnTitleCredits && creditsModal) {
          btnTitleCredits.addEventListener('click', (e) => {
            e.stopPropagation();
            creditsModal.classList.remove('hidden');
          });
        }
        if (btnCreditsClose) {
          btnCreditsClose.addEventListener('click', (e) => {
            e.stopPropagation();
            closeCreditsModal();
          });
        }
        if (creditsModal) {
          creditsModal.addEventListener('click', (e) => {
            if (e.target === creditsModal) closeCreditsModal();
          });
          window.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && !creditsModal.classList.contains('hidden')) {
              e.stopPropagation();
              closeCreditsModal();
            }
          });
        }
        this._initMultiplayerUI();
        if (btnProfileBack) {
          btnProfileBack.addEventListener('click', (e) => {
            e.stopPropagation();
            closeProfileSelect();
          });
        }
        const commitCreateProfile = () => {
          const idx = this._pendingCreateSlot;
          if (idx < 0 || idx >= MAX_PROFILES) return;
          const name = profileNameInput ? profileNameInput.value.trim() : '';
          if (!name) {
            if (profileCreateMsg) profileCreateMsg.textContent = 'Please enter a pilot name.';
            return;
          }
          this.profileStore.slots[idx] = { name: name.slice(0, 20), career: makeDefaultCareer() };
          this._switchProfile(idx);
          if (profileCreateModal) profileCreateModal.classList.add('hidden');
          this._renderProfileSlots();
          closeProfileSelect();
        };
        if (btnProfileCreateConfirm) {
          btnProfileCreateConfirm.addEventListener('click', (e) => {
            e.stopPropagation();
            commitCreateProfile();
          });
        }
        if (btnProfileCreateCancel) {
          btnProfileCreateCancel.addEventListener('click', (e) => {
            e.stopPropagation();
            if (profileCreateModal) profileCreateModal.classList.add('hidden');
          });
        }
        if (profileNameInput) {
          profileNameInput.addEventListener('keydown', (e) => {
            e.stopPropagation();
            if (e.key === 'Enter') commitCreateProfile();
            if (e.key === 'Escape' && profileCreateModal) profileCreateModal.classList.add('hidden');
          });
        }
        if (btnProfileDeleteConfirm) {
          btnProfileDeleteConfirm.addEventListener('click', (e) => {
            e.stopPropagation();
            const idx = this._pendingDeleteSlot;
            if (idx >= 0 && idx < MAX_PROFILES) {
              this.profileStore.slots[idx] = null;
              if (this.profileStore.activeSlot === idx) {
                const nextIdx = this.profileStore.slots.findIndex((s) => Boolean(s));
                if (nextIdx >= 0) {
                  this._switchProfile(nextIdx);
                } else {
                  this.profileStore.activeSlot = -1;
                  this.career = makeDefaultCareer();
                  window.__DEBUG_UNLOCK_ALL = false;
                  this.debugAuthed = Boolean(this.career && this.career.debugAuthed);
                  this.heliModel = 'r22';
                  if (this.heli) this.heli.setModel('r22');
                  this._syncFuelTruckForModel('r22');
                  this._saveProfileStore();
                }
              } else {
                this._saveProfileStore();
              }
              this._renderProfileSlots();
              this._syncBankLabels();
            }
            if (profileDeleteModal) profileDeleteModal.classList.add('hidden');
          });
        }
        if (btnProfileDeleteCancel) {
          btnProfileDeleteCancel.addEventListener('click', (e) => {
            e.stopPropagation();
            if (profileDeleteModal) profileDeleteModal.classList.add('hidden');
          });
        }

        // Pause Menu Developer Debug (Per-Profile Isolation!)
        const btnPauseDebug = document.getElementById('btn-pause-debug');
        const debugModal = document.getElementById('debug-modal');
        const debugPwView = document.getElementById('debug-pw-view');
        const debugToolsView = document.getElementById('debug-tools-view');
        const debugInput = document.getElementById('debug-pw-input');
        const debugMsg = document.getElementById('debug-pw-msg');
        const debugToolsMsg = document.getElementById('debug-tools-msg');
        const dbgPilotReadout = document.getElementById('dbg-pilot-readout');
        const dbgBankReadout = document.getElementById('dbg-bank-readout');
        const btnDebugSubmit = document.getElementById('btn-debug-submit');
        const btnDebugCancel = document.getElementById('btn-debug-cancel');
        const btnDbgAddCash = document.getElementById('btn-dbg-add-cash');
        const btnDbgUnlockAll = document.getElementById('btn-dbg-unlock-all');
        const btnDbgResetProg = document.getElementById('btn-dbg-reset-prog');
        const btnDbgDone = document.getElementById('btn-dbg-done');
        this.debugAuthed = Boolean(this.career && this.career.debugAuthed);

        const syncDebugUi = () => {
          if (dbgPilotReadout) {
            dbgPilotReadout.textContent = this._getActiveProfileName();
          }
          if (dbgBankReadout) {
            dbgBankReadout.textContent = `$${(this.career ? this.career.bank : 0).toLocaleString()}`;
          }
          if (btnPauseDebug) {
            btnPauseDebug.classList.toggle('unlocked', Boolean(this.debugAuthed));
            btnPauseDebug.textContent = this.debugAuthed ? 'Debug Menu' : 'Debug';
          }
        };
        this._syncDebugUi = syncDebugUi;
        const showDebugView = (authed) => {
          if (debugPwView) debugPwView.classList.toggle('hidden', authed);
          if (debugToolsView) debugToolsView.classList.toggle('hidden', !authed);
          syncDebugUi();
        };

        if (btnPauseDebug) {
          syncDebugUi();
          btnPauseDebug.addEventListener('click', (e) => {
            e.stopPropagation();
            if (!debugModal) return;
            if (debugInput) debugInput.value = '';
            if (debugMsg) debugMsg.textContent = '';
            if (debugToolsMsg) debugToolsMsg.textContent = '';
            showDebugView(this.debugAuthed);
            debugModal.classList.remove('hidden');
            if (!this.debugAuthed && debugInput) setTimeout(() => debugInput.focus(), 20);
          });
        }
        const tryDebugAuth = () => {
          const val = debugInput ? debugInput.value.trim() : '';
          if (val === 'possum89') {
            this.debugAuthed = true;
            if (this.career) {
              this.career.debugAuthed = true;
              this._saveCareer();
            }
            if (debugMsg) debugMsg.textContent = '';
            if (debugToolsMsg) debugToolsMsg.textContent = `Debug access granted for ${this._getActiveProfileName()}.`;
            showDebugView(true);
          } else if (debugMsg) {
            debugMsg.textContent = 'Incorrect password.';
            debugMsg.classList.remove('ok');
          }
        };
        if (btnDebugSubmit) {
          btnDebugSubmit.addEventListener('click', (e) => {
            e.stopPropagation();
            tryDebugAuth();
          });
        }
        if (btnDebugCancel) {
          btnDebugCancel.addEventListener('click', (e) => {
            e.stopPropagation();
            if (debugModal) debugModal.classList.add('hidden');
          });
        }
        if (btnDbgDone) {
          btnDbgDone.addEventListener('click', (e) => {
            e.stopPropagation();
            if (debugModal) debugModal.classList.add('hidden');
          });
        }
        if (btnDbgAddCash) {
          btnDbgAddCash.addEventListener('click', (e) => {
            e.stopPropagation();
            this.career.bank += 10000;
            this._saveCareer();
            this._syncBankLabels();
            syncDebugUi();
            this.audio.init();
            this.audio.playChaChing();
            if (debugToolsMsg) debugToolsMsg.textContent = `+$10,000 added to ${this._getActiveProfileName()}! (Bank: $${this.career.bank.toLocaleString()})`;
          });
        }
        const btnDbgFreeCam = document.getElementById('btn-dbg-freecam');
        if (btnDbgFreeCam) {
          btnDbgFreeCam.addEventListener('click', (e) => {
            e.stopPropagation();
            if (debugModal) debugModal.classList.add('hidden');
            this._toggleFreeCam();
          });
        }
        const btnDbgCowRoundup = document.getElementById('btn-dbg-cow-roundup');
        if (btnDbgCowRoundup) {
          btnDbgCowRoundup.addEventListener('click', (e) => {
            e.stopPropagation();
            if (debugModal) debugModal.classList.add('hidden');
            this._startCowRoundupMode();
          });
        }
        const btnDbgSupplyDrop = document.getElementById('btn-dbg-supply-drop');
        if (btnDbgSupplyDrop) {
          btnDbgSupplyDrop.addEventListener('click', (e) => {
            e.stopPropagation();
            if (debugModal) debugModal.classList.add('hidden');
            this._startSupplyDropMode();
          });
        }
        const btnDbgCropDust = document.getElementById('btn-dbg-crop-dust');
        if (btnDbgCropDust) {
          btnDbgCropDust.addEventListener('click', (e) => {
            e.stopPropagation();
            if (debugModal) debugModal.classList.add('hidden');
            this._startCropDustMode();
          });
        }
        const btnDbgWildfire = document.getElementById('btn-dbg-wildfire');
        if (btnDbgWildfire) {
          btnDbgWildfire.addEventListener('click', (e) => {
            e.stopPropagation();
            if (debugModal) debugModal.classList.add('hidden');
            this._startWildfireMode();
          });
        }
        const btnDbgCourse = document.getElementById('btn-dbg-course');
        if (btnDbgCourse) {
          btnDbgCourse.addEventListener('click', (e) => {
            e.stopPropagation();
            if (debugModal) debugModal.classList.add('hidden');
            this._startCourseMode('sp_time_trial');
          });
        }
        const btnDbgTowerStack = document.getElementById('btn-dbg-tower-stack');
        if (btnDbgTowerStack) {
          btnDbgTowerStack.addEventListener('click', (e) => {
            e.stopPropagation();
            if (debugModal) debugModal.classList.add('hidden');
            this._startTowerStackMode({ slotIdx: 0, isSolo: true });
          });
        }
        const btnDbgCowDarts = document.getElementById('btn-dbg-cow-darts');
        if (btnDbgCowDarts) {
          btnDbgCowDarts.addEventListener('click', (e) => {
            e.stopPropagation();
            if (debugModal) debugModal.classList.add('hidden');
            this._startSoloCowDartsMode();
          });
        }
        const btnDbgMusicalPads = document.getElementById('btn-dbg-musical-pads');
        if (btnDbgMusicalPads) {
          btnDbgMusicalPads.addEventListener('click', (e) => {
            e.stopPropagation();
            if (debugModal) debugModal.classList.add('hidden');
            this._startMusicalPadsMode({ slotIdx: 0, extraLives: 2, isSolo: true });
          });
        }
        const btnWfAlertOk = document.getElementById('btn-wf-alert-ok');
        if (btnWfAlertOk) {
          btnWfAlertOk.addEventListener('click', (e) => {
            e.stopPropagation();
            const alertModal = document.getElementById('wildfire-alert-modal');
            if (alertModal) alertModal.classList.add('hidden');
            this.wfAlertOpen = false;
            this.paused = false;
          });
        }
        const btnJobHangar = document.getElementById('btn-job-hangar');
        if (btnJobHangar) {
          btnJobHangar.addEventListener('click', (e) => {
            e.stopPropagation();
            this._closeJobBoard();
            this._openHangar('jobs');
          });
        }
        const btnJobMenu = document.getElementById('btn-job-main-menu');
        if (btnJobMenu) {
          btnJobMenu.addEventListener('click', (e) => {
            e.stopPropagation();
            this._returnToMainMenu();
          });
        }
        const btnCowHangar = document.getElementById('btn-cow-hangar');
        if (btnCowHangar) {
          btnCowHangar.addEventListener('click', (e) => {
            e.stopPropagation();
            const cowModal = document.getElementById('cow-result-modal');
            if (cowModal) cowModal.classList.add('hidden');
            this._openHangar('cow');
          });
        }
        const btnCowNext = document.getElementById('btn-cow-next');
        if (btnCowNext) {
          btnCowNext.addEventListener('click', (e) => {
            e.stopPropagation();
            const cowModal = document.getElementById('cow-result-modal');
            if (cowModal) cowModal.classList.add('hidden');
            this.cowRoundupMode = false;
            this.cowRoundupDone = false;
            this.cowRoundupCompletedThisShift = false;
            if (this.world) {
              this.world.clearCowRoundup();
              this.world._setHarvestPropsVisible(true);
            }
            this._startNewDay(false);
          });
        }
        const btnCowMainMenu = document.getElementById('btn-cow-main-menu');
        if (btnCowMainMenu) {
          btnCowMainMenu.addEventListener('click', (e) => {
            e.stopPropagation();
            const cowModal = document.getElementById('cow-result-modal');
            if (cowModal) cowModal.classList.add('hidden');
            this._returnToMainMenu();
          });
        }
        const btnSupHangar = document.getElementById('btn-sup-hangar');
        if (btnSupHangar) {
          btnSupHangar.addEventListener('click', (e) => {
            e.stopPropagation();
            const supModal = document.getElementById('supply-result-modal');
            if (supModal) supModal.classList.add('hidden');
            this._openHangar('supply');
          });
        }
        const btnSupNext = document.getElementById('btn-sup-next');
        if (btnSupNext) {
          btnSupNext.addEventListener('click', (e) => {
            e.stopPropagation();
            const supModal = document.getElementById('supply-result-modal');
            if (supModal) supModal.classList.add('hidden');
            this.supplyDropMode = false;
            this.supplyDropDone = false;
            this.supplyDropCompletedThisShift = false;
            this.stormWind = null;
            this._stormGust = null;
            this._activeWindVec = null;
            this.fallingSupplies = [];
            this._forceMapRegenNextShift = true;
            if (this.world) {
              this.world.clearSupplyDrop();
              this.world._setHarvestPropsVisible(true);
            }
            this._startNewDay(false);
          });
        }
        const btnSupMainMenu = document.getElementById('btn-sup-main-menu');
        if (btnSupMainMenu) {
          btnSupMainMenu.addEventListener('click', (e) => {
            e.stopPropagation();
            const supModal = document.getElementById('supply-result-modal');
            if (supModal) supModal.classList.add('hidden');
            this._returnToMainMenu();
          });
        }
        const btnCdHangar = document.getElementById('btn-cd-hangar');
        if (btnCdHangar) {
          btnCdHangar.addEventListener('click', (e) => {
            e.stopPropagation();
            const cdModal = document.getElementById('cropdust-result-modal');
            if (cdModal) cdModal.classList.add('hidden');
            this._openHangar('cropdust');
          });
        }
        const btnCdNext = document.getElementById('btn-cd-next');
        if (btnCdNext) {
          btnCdNext.addEventListener('click', (e) => {
            e.stopPropagation();
            const cdModal = document.getElementById('cropdust-result-modal');
            if (cdModal) cdModal.classList.add('hidden');
            this._teardownAllMinigames();
            this._startNewDay();
          });
        }
        const btnCdMainMenu = document.getElementById('btn-cd-main-menu');
        if (btnCdMainMenu) {
          btnCdMainMenu.addEventListener('click', (e) => {
            e.stopPropagation();
            const cdModal = document.getElementById('cropdust-result-modal');
            if (cdModal) cdModal.classList.add('hidden');
            this._returnToMainMenu();
          });
        }
        const btnWfHangar = document.getElementById('btn-wf-hangar');
        if (btnWfHangar) {
          btnWfHangar.addEventListener('click', (e) => {
            e.stopPropagation();
            const wfModal = document.getElementById('wildfire-result-modal');
            if (wfModal) wfModal.classList.add('hidden');
            this._openHangar('wildfire');
          });
        }
        const btnWfHarvest = document.getElementById('btn-wf-harvest');
        if (btnWfHarvest) {
          btnWfHarvest.addEventListener('click', (e) => {
            e.stopPropagation();
            this._exitWildfireMode(false);
          });
        }
        const btnWfMainMenu = document.getElementById('btn-wf-main-menu');
        if (btnWfMainMenu) {
          btnWfMainMenu.addEventListener('click', (e) => {
            e.stopPropagation();
            this._returnToMainMenu();
          });
        }
        if (btnDbgUnlockAll) {
          btnDbgUnlockAll.addEventListener('click', (e) => {
            e.stopPropagation();
            this.career.debugUnlockAll = true;
            this.career.ownedHelis = Array.from(
              new Set([...this.career.ownedHelis, ...HELI_CATALOG.map((h) => h.id)])
            );
            this.career.ownedLiveries = this.career.ownedLiveries || {};
            for (const heliId of Object.keys(LIVERY_CATALOG)) {
              this.career.ownedLiveries[heliId] = LIVERY_CATALOG[heliId].map((l) => l.id);
            }
            window.__DEBUG_UNLOCK_ALL = true;
            this._saveCareer();
            this._syncBankLabels();
            syncDebugUi();
            this.audio.init();
            this.audio.playChaChing();
            if (debugToolsMsg) debugToolsMsg.textContent = `All aircraft & liveries unlocked for ${this._getActiveProfileName()}!`;
          });
        }
        if (btnDbgResetProg) {
          btnDbgResetProg.addEventListener('click', (e) => {
            e.stopPropagation();
            this.career = makeDefaultCareer();
            window.__DEBUG_UNLOCK_ALL = false;
            this.heliModel = 'r22';
            if (this.heli) {
              this._applyEquippedLivery('r22');
              this.heli.setModel('r22');
            }
            this._syncFuelTruckForModel('r22');
            this._saveCareer();
            this._syncBankLabels();
            syncDebugUi();
            if (debugToolsMsg) debugToolsMsg.textContent = `${this._getActiveProfileName()} reset to $0.`;
          });
        }
        if (debugInput) {
          debugInput.addEventListener('keydown', (e) => {
            e.stopPropagation();
            if (e.key === 'Enter') tryDebugAuth();
            if (e.key === 'Escape' && debugModal) debugModal.classList.add('hidden');
          });
        }
        this._syncBankLabels();
        btnPlay.addEventListener('click', () => {
          if (!this.readyToLaunch) return;
          if (this.profileStore.activeSlot < 0 || !this.profileStore.slots[this.profileStore.activeSlot]) {
            if (this._openProfileSelect) this._openProfileSelect();
            return;
          }
          if (this._needsFreshMapOnPlay) {
            this._teardownAllMinigames();
            this._regenerateWorldMap();
            this._needsFreshMapOnPlay = false;
            this._mapRegeneratedForSession = true;
          }
          this.started = true;
          this.paused = false;
          this.wasPointerLocked = false;
          if (this.elPauseMenu) this.elPauseMenu.classList.add('hidden');
          if (this.menuDroneGroup) this.menuDroneGroup.visible = false;
          this.audio.init();
          if (elLoading) elLoading.classList.add('fade-out');
          // Play opens the indoor hangar (after first-time Keyboard / Xbox setup on fresh profiles)
          if (this.career && !this.career.inputSetupDone) {
            this._openInputSetupModal();
          } else if (this.career && !this.career.flightModeSetupDone) {
            this._openFlightModeOnboardingModal();
          } else {
            this._proceedAfterInputSetup();
          }
          this._syncKidModeUi();
          this.lastTime = performance.now();
        });
      } else {
        this.started = true;
      }

      // Dev-only Cockpit Lab: ?cockpit=<heliId>&look=<yawDeg>,<pitchDeg>&cam=<mode>
      const cockpitLabId = new URLSearchParams(window.location.search).get('cockpit');
      if (cockpitLabId) this._startCockpitLab(cockpitLabId);

      // Secret code-only QA test harness (no UI exposed) for automated shift & minigame regression testing
      window.__HH_TEST__ = {
        getState: () => {
          const mode = this.wildfireMode
            ? 'wildfire'
            : this.cowRoundupMode
              ? 'cow'
              : this.supplyDropMode
                ? 'supply'
                : 'normal';
          const btnEnd = document.getElementById('btn-end-shift');
          const tgtEl = document.getElementById('hud-tgt-marker');
          const tgtLbl = tgtEl ? tgtEl.querySelector('.hud-tgt-label') : null;
          const modals = [
            'summary-modal',
            'cow-result-modal',
            'supply-result-modal',
            'cropdust-result-modal',
            'wildfire-result-modal',
            'pause-menu',
            'options-modal',
            'hangar-overlay',
            'loading-screen'
          ].filter((id) => {
            const el = document.getElementById(id);
            if (!el) return false;
            return id === 'loading-screen' ? !el.classList.contains('fade-out') : !el.classList.contains('hidden');
          });
          return {
            mode,
            started: this.started,
            paused: this.paused,
            dayComplete: this.dayComplete,
            shiftEndingRTB: this.shiftEndingRTB,
            introCutsceneActive: this.introCutsceneActive,
            introCutsceneKind: this.introCutsceneKind,
            shiftCount: this.career ? this.career.shiftCount || 0 : 0,
            lastShiftWasMinigame: Boolean(this.career && this.career.lastShiftWasMinigame),
            bank: this.career ? this.career.bank || 0 : 0,
            heliModel: this.heliModel,
            season: (this.world && this.world.mapState && this.world.mapState.season) || null,
            worldStormMode: Boolean(this.world && this.world.stormMode),
            worldWildfireMode: Boolean(this.world && this.world.wildfireMode),
            hasStormWind: Boolean(this.stormWind || this._activeWindVec),
            fuel: this.heli ? Math.round(this.heli.fuel * 10) / 10 : null,
            onGround: Boolean(this.heli && this.heli.onGround),
            heliY: this.heli ? Math.round(this.heli.position.y * 10) / 10 : 0,
            agl: this.heli
              ? Math.round((this.heli.position.y - this._getGroundSurfaceHeight(this.heli.position.x, this.heli.position.z)) * 10) / 10
              : 0,
            distPad: this.heli ? Math.round(Math.hypot(this.heli.position.x - FUEL_PAD_CENTER.x, this.heli.position.z - FUEL_PAD_CENTER.z) * 10) / 10 : 0,
            score: this.score,
            loadedText: this.elLoaded ? this.elLoaded.textContent : '',
            clockPhase: this.elDayPhase ? this.elDayPhase.textContent : '',
            clockTime: this.elDayClock ? this.elDayClock.textContent : '',
            gpsMode: this.elGpsMode ? this.elGpsMode.textContent : '',
            tgtVisible: Boolean(tgtEl && !tgtEl.classList.contains('hidden')),
            tgtLabel: tgtLbl ? tgtLbl.textContent : '',
            endShiftDisabled: Boolean(btnEnd && btnEnd.disabled),
            activeModals: modals
          };
        },
        skipCutscene: () => {
          if (this.introCutsceneActive) {
            this.introCutsceneActive = false;
            this.introCutsceneKind = null;
            this._hideRadioCaption();
          }
          if (this.tutorialActive || this.tutorialPending) {
            this._skipTutorial();
          }
        },
        completeObjective: () => {
          if (this.introCutsceneActive) {
            this.introCutsceneActive = false;
            this.introCutsceneKind = null;
            this._hideRadioCaption();
          }
          if (this.wildfireMode && this.world && this.world.wildfireState) {
            const st = this.world.wildfireState;
            if (Array.isArray(st.trees)) {
              for (const t of st.trees) {
                if (t.state === 'burning') {
                  t.state = 'wet';
                  t.fireIntensity = 0;
                }
              }
            }
            st.burningCount = 0;
            st.spreadFrontCount = 0;
            st.status = 'won';
            this.wfWinDialoguePlayed = true;
            this.wfAwaitingLanding = true;
            this.shiftEndingRTB = true;
            return { ok: true, mode: 'wildfire' };
          }
          if (this.cowRoundupMode && this.world) {
            const cows = this.world.cowRoundupCows || [];
            const ft = this.world.cowFarmerTarget;
            for (const c of cows) {
              if (!c.collected) {
                c.collected = true;
                if (c.mesh && c.mesh.parent) c.mesh.parent.remove(c.mesh);
                if (ft && this.world.placeReturnedCow) {
                  this.world.placeReturnedCow(ft.centerX + (Math.random() - 0.5) * 16, ft.centerZ + (Math.random() - 0.5) * 16);
                }
              }
            }
            this.cowReturned = this.cowTotal || cows.length;
            this.cowRoundupDone = true;
            this.cowRoundupCompletedThisShift = true;
            this.shiftEndingRTB = true;
            if (this.elLoaded) this.elLoaded.textContent = `${this.cowReturned}/${this.cowTotal} COWS`;
            return { ok: true, mode: 'cow', delivered: this.cowReturned };
          }
          if (this.supplyDropMode && this.world) {
            const crates = this.world.supplyCrates || [];
            for (const cr of crates) {
              cr.pickedUp = true;
              if (cr.mesh && cr.mesh.parent) cr.mesh.parent.remove(cr.mesh);
              if (cr.ring && cr.ring.parent) cr.ring.parent.remove(cr.ring);
            }
            const cabins = this.world.supplyCabins || [];
            for (const cab of cabins) {
              if (!cab.delivered) {
                this.world.placeDeliveredSupplyCrate(cab, cab.x, cab.z);
              }
            }
            this.supplyDelivered = this.supplyTotal || cabins.length;
            this.supplyDropDone = true;
            this.supplyDropCompletedThisShift = true;
            this.shiftEndingRTB = true;
            if (this.elLoaded) this.elLoaded.textContent = `${this.supplyDelivered}/${this.supplyTotal} FARMS`;
            return { ok: true, mode: 'supply', delivered: this.supplyDelivered };
          }
          // Normal Harvest shift: credit a couple delivered trees and end shift cleanly
          this.treesLoaded += 2;
          this.score += 1400;
          this.shiftBasePay = (this.shiftBasePay || 0) + 1000;
          this.shiftBonusPay = (this.shiftBonusPay || 0) + 400;
          this._syncScoreHud();
          this._triggerEndShiftRadio();
          return { ok: true, mode: 'normal', treesLoaded: this.treesLoaded };
        }
      };

      this.lastTime = performance.now();
      requestAnimationFrame((t) => this._loop(t));
    }

    _startCockpitLab(id) {
      const q = new URLSearchParams(window.location.search);
      this.heliModel = id;
      this.heli.setModel(id);
      this._syncFuelTruckForModel(id);
      this.tutorialPending = false;
      this.started = true;
      this.paused = false;
      if (this.menuDroneGroup) this.menuDroneGroup.visible = false;
      if (this.elLoading) this.elLoading.style.display = 'none';
      ['fs-prompt-popup', 'cam-click-hint', 'key-overlay'].forEach((elId) => {
        const el = document.getElementById(elId);
        if (el) el.classList.add('hidden');
      });
      this.cameraMode = q.has('cam') ? Number(q.get('cam')) : 1;
      const look = (q.get('look') || '0,0').split(',').map(Number);
      const parseVec = (key) => (q.has(key) ? new THREE.Vector3(...q.get(key).split(',').map(Number)) : null);
      this._cockpitLab = {
        yaw: THREE.MathUtils.degToRad(look[0] || 0),
        pitch: THREE.MathUtils.degToRad(look[1] || 0),
        ext: parseVec('ext'),
        at: parseVec('at') || new THREE.Vector3(0, 0, 0),
        eye: parseVec('eye'),
        fov: q.has('fov') ? Number(q.get('fov')) : null
      };
      if (q.has('day')) this.dayElapsed = this.DAY_DURATION_SEC * Number(q.get('day'));
      if (q.has('alt')) {
        this.heli.position.y += Number(q.get('alt'));
        this._cockpitLab.holdPos = this.heli.position.clone();
      }
      if (q.has('rope')) this.heli.ropeLowered = true;
      if (q.has('dump')) {
        setTimeout(() => this._cockpitLabDump(), Number(q.get('dump')) || 12000);
      }
    }

    _cockpitLabDump() {
      const pre = document.createElement('pre');
      pre.id = 'lab-log';
      const lines = [];
      const grp = this.heli.models[this.heli.modelId].group;
      const inv = new THREE.Matrix4().copy(this.heli.bodyTiltGroup.matrixWorld).invert();
      const v = new THREE.Vector3();
      grp.updateMatrixWorld(true);
      grp.traverse((o) => {
        if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
        if (o.userData && o.userData._isCelOutline) return;
        const pos = o.geometry.attributes.position;
        const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
        const b = new THREE.Box3();
        for (let i = 0; i < pos.count; i++) b.expandByPoint(v.fromBufferAttribute(pos, i).applyMatrix4(m));
        const mats = (Array.isArray(o.material) ? o.material : [o.material]).map((mm) => `${mm.type}:${mm.name}:${mm.transparent ? 'T' + mm.opacity.toFixed(2) : ''}`);
        const f = (x) => x.toFixed(2);
        lines.push(`${o.name} vis=${o.visible} verts=${pos.count} min=${f(b.min.x)},${f(b.min.y)},${f(b.min.z)} max=${f(b.max.x)},${f(b.max.y)},${f(b.max.z)} ${mats.join('|')}`);
      });
      pre.textContent = 'LABDUMP\n' + lines.join('\n') + '\nEND';
      document.body.appendChild(pre);
    }

    _bindUI() {
      this.elPauseMenu = document.getElementById('pause-menu');
      this.elGpsCanvas = document.getElementById('gps-canvas');
      this.gpsCtx = this.elGpsCanvas ? this.elGpsCanvas.getContext('2d') : null;
      this.elGpsMode = document.getElementById('gps-mode');
      this.elGpsDist = document.getElementById('gps-dist');
      this.elGpsHdg = document.getElementById('gps-hdg');
      this.elGpsAlt = document.getElementById('gps-alt');
      this.elGpsSpd = document.getElementById('gps-spd');
      this.elMfdScreen = document.getElementById('mfd-screen');
      this.gpsZoomSteps = [220, 380, 580, 880];
      this.gpsZoomIdx = 1;
      this._needsFreshMapOnPlay = false;
      this._mapRegeneratedForSession = false;
      this._hasPlayedFirstShift = false;
      this.mfdBrtSteps = [1.0, 0.82, 0.64];
      this.mfdBrtIdx = 0;
      this.elScore = document.getElementById('hud-score');
      this.elLoaded = document.getElementById('hud-loaded');
      this.elDayPhase = document.getElementById('hud-day-phase');
      this.elDayClock = document.getElementById('hud-day-clock');
      this.elCrashBanner = document.getElementById('crash-banner');
      this.elCrashTitle = document.getElementById('crash-title');
      this.elRunBox = document.getElementById('run-timer-box');
      this.elRunDivider = document.getElementById('run-timer-divider');
      this.elRunTime = document.getElementById('hud-run-time');
      this.elDropToastWrap = document.getElementById('drop-toast-wrap');
      this.elSummaryModal = document.getElementById('day-summary-modal');
      this.elFadeCurtain = document.getElementById('fade-curtain');
      this.elRadioBanner = document.getElementById('radio-banner');
      this.elHangarOverlay = document.getElementById('hangar-overlay');

      const btnHangar = document.getElementById('btn-hangar');
      this.elBtnHangar = btnHangar;
      this.elHangarBtnWrap = document.getElementById('hangar-btn-wrap');
      if (btnHangar) {
        btnHangar.addEventListener('click', (e) => {
          e.stopPropagation();
          if (!this.dayComplete && !this._isLandedOnHelipad()) return;
          this._openHangar('pause');
        });
      }
      const btnInvHangar = document.getElementById('btn-inv-hangar');
      if (btnInvHangar) {
        btnInvHangar.addEventListener('click', (e) => {
          e.stopPropagation();
          this._openHangar('invoice');
        });
      }
      const btnInvMainMenu = document.getElementById('btn-inv-main-menu');
      if (btnInvMainMenu) {
        btnInvMainMenu.addEventListener('click', (e) => {
          e.stopPropagation();
          this._returnToMainMenu();
        });
      }
      const btnHangarBack = document.getElementById('btn-hangar-back');
      if (btnHangarBack) {
        btnHangarBack.addEventListener('click', (e) => {
          e.stopPropagation();
          this._closeHangar();
        });
      }
      const btnHangarStart = document.getElementById('btn-hangar-start');
      if (btnHangarStart) {
        btnHangarStart.addEventListener('click', (e) => {
          e.stopPropagation();
          this._launchShiftFromHangar();
        });
      }
      const btnHangarPrev = document.getElementById('btn-hangar-prev');
      if (btnHangarPrev) {
        btnHangarPrev.addEventListener('click', (e) => {
          e.stopPropagation();
          this._stepHangar(-1);
        });
      }
      const btnHangarNext = document.getElementById('btn-hangar-next');
      if (btnHangarNext) {
        btnHangarNext.addEventListener('click', (e) => {
          e.stopPropagation();
          this._stepHangar(1);
        });
      }
      const btnHangarTest = document.getElementById('btn-hangar-test');
      if (btnHangarTest) {
        btnHangarTest.addEventListener('click', (e) => {
          e.stopPropagation();
          this._startTestFlight();
        });
      }
      const btnHangarAction = document.getElementById('btn-hangar-action');
      if (btnHangarAction) {
        btnHangarAction.addEventListener('click', (e) => {
          e.stopPropagation();
          this._onHangarAction();
        });
      }
      const btnLiveryBuy = document.getElementById('btn-livery-buy');
      if (btnLiveryBuy) {
        btnLiveryBuy.addEventListener('click', (e) => {
          e.stopPropagation();
          this._buyPreviewedLivery();
        });
      }
      this._syncBankLabels();

      const chkInvertY = document.getElementById('chk-invert-y');
      const chkKidMode = document.getElementById('chk-kid-mode');
      const chkAssists = document.getElementById('chk-assists');
      const chkKeyOverlay = document.getElementById('chk-key-overlay');
      const rngMasterVol = document.getElementById('rng-master-vol');
      const elOptVolVal = document.getElementById('opt-vol-val');
      const rngDialogueVol = document.getElementById('rng-dialogue-vol');
      const elOptDialogueVolVal = document.getElementById('opt-dialogue-vol-val');
      const rngSfxVol = document.getElementById('rng-sfx-vol');
      const elOptSfxVolVal = document.getElementById('opt-sfx-vol-val');
      const rngMusicVol = document.getElementById('rng-music-vol');
      const elOptMusicVolVal = document.getElementById('opt-music-vol-val');
      this.elChkInvertY = chkInvertY;
      this.elChkKidMode = chkKidMode;
      this.elChkAssists = chkAssists;
      this.elChkKeyOverlay = chkKeyOverlay;
      this.elRngMasterVol = rngMasterVol;
      this.elOptVolVal = elOptVolVal;
      this.elRngDialogueVol = rngDialogueVol;
      this.elOptDialogueVolVal = elOptDialogueVolVal;
      this.elRngSfxVol = rngSfxVol;
      this.elOptSfxVolVal = elOptSfxVolVal;
      this.elRngMusicVol = rngMusicVol;
      this.elOptMusicVolVal = elOptMusicVolVal;
      if (rngMasterVol) {
        rngMasterVol.addEventListener('input', (e) => {
          const pct = Math.max(0, Math.min(100, Number(e.target.value) || 0));
          this.masterVolume = pct / 100;
          if (elOptVolVal) elOptVolVal.textContent = `${Math.round(pct)}%`;
          if (this.audio && this.audio.setVolume) this.audio.setVolume(this.masterVolume);
          this._saveProfileOptions();
        });
      }
      if (rngDialogueVol) {
        rngDialogueVol.addEventListener('input', (e) => {
          const pct = Math.max(0, Math.min(100, Number(e.target.value) || 0));
          this.dialogueVolume = pct / 100;
          if (elOptDialogueVolVal) elOptDialogueVolVal.textContent = `${Math.round(pct)}%`;
          if (this.audio && this.audio.setDialogueVolume) this.audio.setDialogueVolume(this.dialogueVolume);
          this._saveProfileOptions();
        });
      }
      if (rngSfxVol) {
        rngSfxVol.addEventListener('input', (e) => {
          const pct = Math.max(0, Math.min(100, Number(e.target.value) || 0));
          this.sfxVolume = pct / 100;
          if (elOptSfxVolVal) elOptSfxVolVal.textContent = `${Math.round(pct)}%`;
          if (this.audio && this.audio.setSfxVolume) this.audio.setSfxVolume(this.sfxVolume);
          this._saveProfileOptions();
        });
      }
      if (rngMusicVol) {
        rngMusicVol.addEventListener('input', (e) => {
          const pct = Math.max(0, Math.min(100, Number(e.target.value) || 0));
          this.musicVolume = pct / 100;
          if (elOptMusicVolVal) elOptMusicVolVal.textContent = `${Math.round(pct)}%`;
          if (this.audio && this.audio.setMusicVolume) this.audio.setMusicVolume(this.musicVolume);
          this._saveProfileOptions();
        });
      }
      const selGfxQuality = document.getElementById('sel-gfx-quality');
      if (selGfxQuality) {
        selGfxQuality.value = this.gfxQuality || 'high';
        selGfxQuality.addEventListener('change', (e) => {
          e.stopPropagation();
          this._applyGraphicsQuality(selGfxQuality.value, true);
        });
      }
      this._applyGraphicsQuality(this.gfxQuality || 'high');
      this.elKidDock = document.getElementById('kid-dock');
      this.btnKidTakeoff = document.getElementById('btn-kid-takeoff');
      this.btnKidRope = document.getElementById('btn-kid-rope');
      if (chkKidMode) {
        chkKidMode.checked = this.kidMode;
        chkKidMode.addEventListener('change', (e) => {
          this._setFlightMode(e.target.checked ? 'kid' : 'acro');
        });
      }
      if (this.btnKidTakeoff) {
        this.btnKidTakeoff.addEventListener('click', (e) => {
          e.stopPropagation();
          this._toggleKidTakeoff();
        });
      }
      if (this.btnKidRope) {
        this.btnKidRope.addEventListener('click', (e) => {
          e.stopPropagation();
          if (!this.started || this.paused || this.replayActive || !this.heli || this.wildfireMode) return;
          this.audio.init();
          if (!this.heli.ropeLowered) {
            this.heli.deployRope();
          } else if (this.heli.carriedTrees.length > 0 && this.dropCooldown <= 0) {
            this._dropCarriedTree();
          } else if (this.heli.carriedTrees.length === 0 && this.dropCooldown <= 0) {
            this.heli.retractRope();
          }
          this._syncKidModeUi();
        });
      }
      this.elControlsMini = document.getElementById('controls-mini-box');
      this.elGpModal = document.getElementById('gamepad-modal');
      this.elGpBindList = document.getElementById('gp-bind-list');
      this.elGpStatusDot = document.getElementById('gp-status-dot');
      this.elGpModalDot = document.getElementById('gp-modal-dot');
      this.elGpModalName = document.getElementById('gp-modal-name');
      this.elGpListenNote = document.getElementById('gp-listen-note');
      this.elGpTabReg = document.getElementById('gp-tab-regular');
      this.elGpTabKid = document.getElementById('gp-tab-kid');

      const btnPauseFreeCam = document.getElementById('btn-pause-freecam');
      if (btnPauseFreeCam) {
        btnPauseFreeCam.addEventListener('click', (e) => {
          e.stopPropagation();
          this.freeLookEnabled = !this.freeLookEnabled;
          try { localStorage.setItem('hh_freelook_enabled', this.freeLookEnabled ? '1' : '0'); } catch (_) {}
          if (!this.freeLookEnabled) {
            this.mouseDragging = false;
            this.wasPointerLocked = false;
            if (this.elCamHint) this.elCamHint.classList.add('hidden');
            if (document.pointerLockElement === this.canvas && document.exitPointerLock) {
              try { document.exitPointerLock(); } catch (_) {}
            }
          }
          this._syncPauseToggleLabels();
        });
      }
      const btnPauseXbox = document.getElementById('btn-pause-xbox');
      if (btnPauseXbox) {
        btnPauseXbox.addEventListener('click', (e) => {
          e.stopPropagation();
          this.gamepadEnabled = !this.gamepadEnabled;
          try { localStorage.setItem('hh_gamepad_enabled', this.gamepadEnabled ? '1' : '0'); } catch (_) {}
          if (!this.gamepadEnabled) {
            this.gpConnected = false;
            this._clearGpMenuFocus();
          }
          this._syncPauseToggleLabels();
          this._syncControlsLegendUi();
          this._syncKidModeUi();
          this._refreshRadioCaptionDisplay();
        });
      }
      this._syncPauseToggleLabels();

      const btnGpBindings = document.getElementById('btn-gp-bindings');
      if (btnGpBindings) {
        btnGpBindings.addEventListener('click', (e) => {
          e.stopPropagation();
          this._openGamepadModal();
        });
      }
      document.querySelectorAll('[data-opt-tab]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          this._setOptionsTab(btn.getAttribute('data-opt-tab'));
        });
      });
      const btnOptFlightMode = document.getElementById('btn-opt-flight-mode');
      if (btnOptFlightMode) {
        btnOptFlightMode.addEventListener('click', (e) => {
          e.stopPropagation();
          const order = ['acro', 'arcade', 'kid'];
          const next = order[(order.indexOf(this.flightMode || 'acro') + 1) % order.length];
          this._setFlightMode(next);
        });
      }
      const wireFmBtn = (id, mode) => {
        const b = document.getElementById(id);
        if (!b) return;
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          this._setFlightMode(mode);
          this._tutorialModeChosenThisRun = true;
          if (this.career) {
            this.career.flightModeSetupDone = true;
            this._saveCareer();
          }
          const wasOnboarding = Boolean(this._flightModeOnboardingFlow);
          this._flightModeOnboardingFlow = false;
          this.flightModeModalOpen = false;
          const modal = document.getElementById('flight-mode-modal');
          if (modal) modal.classList.add('hidden');
          if (wasOnboarding) {
            this._proceedAfterInputSetup();
          } else {
            this._startTutorial(true);
          }
        });
      };
      wireFmBtn('btn-fm-acro', 'acro');
      wireFmBtn('btn-fm-arcade', 'arcade');
      wireFmBtn('btn-fm-kid', 'kid');

      const btnOptInputMode = document.getElementById('btn-opt-input-mode');
      if (btnOptInputMode) {
        btnOptInputMode.addEventListener('click', (e) => {
          e.stopPropagation();
          const order = ['controller', 'keyboard', 'keyboard_mouse'];
          const idx = order.indexOf(this.controlScheme || 'controller');
          this.controlScheme = order[(idx + 1) % order.length];
          this.gamepadEnabled = this.controlScheme === 'controller';
          this.mouseControlEnabled = this.controlScheme === 'keyboard_mouse';
          this.mouseInput.x = 0;
          this.mouseInput.y = 0;
          try {
            localStorage.setItem('hh_control_scheme', this.controlScheme);
            localStorage.setItem('hh_gamepad_enabled', this.gamepadEnabled ? '1' : '0');
          } catch (_) {}
          if (!this.gamepadEnabled) {
            this.gpConnected = false;
            this._clearGpMenuFocus();
          }
          this._syncPauseToggleLabels();
          this._syncControlsLegendUi();
          this._syncKidModeUi();
          this._refreshRadioCaptionDisplay();
        });
      }
      const selMouseMode = document.getElementById('sel-mouse-mode');
      if (selMouseMode) {
        selMouseMode.value = this.mouseFlightMode;
        selMouseMode.addEventListener('change', (e) => {
          this.mouseFlightMode = e.target.value === 'rifle' ? 'rifle' : 'traditional';
          try { localStorage.setItem('hh_mouse_flight_mode', this.mouseFlightMode); } catch (_) {}
          this._syncControlsLegendUi();
        });
      }
      const chkMouseInvX = document.getElementById('chk-mouse-invert-x');
      if (chkMouseInvX) {
        chkMouseInvX.checked = Boolean(this.mouseInvertX);
        chkMouseInvX.addEventListener('change', (e) => {
          this.mouseInvertX = Boolean(e.target.checked);
          try { localStorage.setItem('hh_mouse_invert_x', this.mouseInvertX ? '1' : '0'); } catch (_) {}
        });
      }
      const chkMouseInvY = document.getElementById('chk-mouse-invert-y');
      if (chkMouseInvY) {
        chkMouseInvY.checked = Boolean(this.mouseInvertY);
        chkMouseInvY.addEventListener('change', (e) => {
          this.mouseInvertY = Boolean(e.target.checked);
          try { localStorage.setItem('hh_mouse_invert_y', this.mouseInvertY ? '1' : '0'); } catch (_) {}
        });
      }
      const rngPitchSens = document.getElementById('rng-pitch-sens');
      const elPitchSensVal = document.getElementById('opt-pitch-sens-val');
      if (rngPitchSens) {
        const initPct = Math.round((this.pitchSens || 1.0) * 100);
        rngPitchSens.value = String(initPct);
        if (elPitchSensVal) elPitchSensVal.textContent = `${initPct}%`;
        rngPitchSens.addEventListener('input', (e) => {
          const pct = Math.max(25, Math.min(200, Number(e.target.value) || 100));
          this.pitchSens = pct / 100;
          if (elPitchSensVal) elPitchSensVal.textContent = `${Math.round(pct)}%`;
          try { localStorage.setItem('hh_pitch_sens', String(this.pitchSens)); } catch (_) {}
        });
      }
      const rngRollSens = document.getElementById('rng-roll-sens');
      const elRollSensVal = document.getElementById('opt-roll-sens-val');
      if (rngRollSens) {
        const initPct = Math.round((this.rollSens || 1.0) * 100);
        rngRollSens.value = String(initPct);
        if (elRollSensVal) elRollSensVal.textContent = `${initPct}%`;
        rngRollSens.addEventListener('input', (e) => {
          const pct = Math.max(25, Math.min(200, Number(e.target.value) || 100));
          this.rollSens = pct / 100;
          if (elRollSensVal) elRollSensVal.textContent = `${Math.round(pct)}%`;
          try { localStorage.setItem('hh_roll_sens', String(this.rollSens)); } catch (_) {}
        });
      }
      for (const [name, prop] of [['yaw', 'yawSens'], ['coll', 'collSens']]) {
        const rng = document.getElementById(`rng-${name}-sens`);
        const lab = document.getElementById(`opt-${name}-sens-val`);
        if (!rng) continue;
        rng.value = String(Math.round(this[prop] * 100));
        if (lab) lab.textContent = `${rng.value}%`;
        rng.addEventListener('input', () => {
          const pct = Math.max(25, Math.min(200, Number(rng.value) || 100));
          this[prop] = pct / 100;
          if (lab) lab.textContent = `${Math.round(pct)}%`;
          try { localStorage.setItem(`hh_${name}_sens`, String(this[prop])); } catch (_) {}
        });
      }
      this.elKbModal = document.getElementById('keyboard-modal');
      this.elKbBindList = document.getElementById('kb-bind-list');
      const btnKbBindings = document.getElementById('btn-kb-bindings');
      if (btnKbBindings) {
        btnKbBindings.addEventListener('click', (e) => {
          e.stopPropagation();
          this._openKeyboardModal();
        });
      }
      const btnKbClose = document.getElementById('btn-kb-close');
      if (btnKbClose) {
        btnKbClose.addEventListener('click', (e) => {
          e.stopPropagation();
          this._closeKeyboardModal();
        });
      }
      const btnKbReset = document.getElementById('btn-kb-reset');
      if (btnKbReset) {
        btnKbReset.addEventListener('click', (e) => {
          e.stopPropagation();
          this.kbBinds = Object.assign({}, DEFAULT_KB_BINDS);
          this.kbListening = null;
          try { localStorage.setItem(KEYBOARD_BINDS_STORAGE, JSON.stringify(this.kbBinds)); } catch (_) {}
          this._renderKeyboardBindList();
          this._syncControlsLegendUi();
        });
      }
      const btnGpClose = document.getElementById('btn-gp-close');
      if (btnGpClose) {
        btnGpClose.addEventListener('click', (e) => {
          e.stopPropagation();
          this._closeGamepadModal();
        });
      }
      const btnGpEnds = document.getElementById('btn-gp-ends');
      if (btnGpEnds) btnGpEnds.addEventListener('click', (e) => { e.stopPropagation(); this._toggleGpEndsEdit(!this.gpEndsEdit); });
      const btnGpEndsReset = document.getElementById('btn-gp-ends-reset');
      if (btnGpEndsReset) btnGpEndsReset.addEventListener('click', (e) => { e.stopPropagation(); this._resetGpEnds(); });
      const btnGpReset = document.getElementById('btn-gp-reset');
      if (btnGpReset) {
        btnGpReset.addEventListener('click', (e) => {
          e.stopPropagation();
          this.gpBinds = cloneDefaultGamepadBinds();
          this.gpListening = null;
          localStorage.setItem(GAMEPAD_BINDS_STORAGE, JSON.stringify(this.gpBinds));
          this._renderGamepadBindList();
          this._syncControlsLegendUi();
          this._syncControlsLegendUi();
          this._syncKidModeUi();
        });
      }
      if (this.elGpTabReg) {
        this.elGpTabReg.addEventListener('click', () => {
          this.gpModalTab = 'regular';
          this._gpReach = [];
          this.gpListening = null;
          this._renderGamepadBindList();
        });
      }
      if (this.elGpTabKid) {
        this.elGpTabKid.addEventListener('click', () => {
          this.gpModalTab = 'kid';
          this._gpReach = [];
          this.gpListening = null;
          this._renderGamepadBindList();
        });
      }
      window.addEventListener('gamepadconnected', (e) => {
        if (e && e.gamepad && typeof e.gamepad.index === 'number') {
          // Immediately latch onto newly connected Xbox/PS4/PS5 controllers!
          if (e.gamepad.mapping === 'standard' || isPlayStationGamepad(e.gamepad) || this.activePadIndex === undefined) {
            this.activePadIndex = e.gamepad.index;
          }
          window.__hhGpStyle = isPlayStationGamepad(e.gamepad) ? 'playstation' : 'xbox';
        }
        this._syncControlsLegendUi();
        if (this.gpModalOpen) this._renderGamepadBindList();
      });
      window.addEventListener('gamepaddisconnected', (e) => {
        if (e && e.gamepad && this.activePadIndex === e.gamepad.index) {
          this.activePadIndex = undefined;
        }
        this._syncControlsLegendUi();
        if (this.gpModalOpen) this._renderGamepadBindList();
      });
      this._syncControlsLegendUi();
      this._syncKidModeUi();
      this.elKeyOverlay = document.getElementById('key-overlay');
      if (this.elKeyOverlay) {
        this.elKeyOverlay.classList.toggle('hidden', !this.keyOverlayEnabled);
        this.elKeyOverlay.querySelectorAll('.ko-key[data-key]').forEach((el) => {
          this.keyOverlayEls[el.getAttribute('data-key')] = el;
        });
      }

      chkInvertY.checked = this.invertCamY;
      chkAssists.checked = this.assistsEnabled;
      if (chkKeyOverlay) {
        chkKeyOverlay.checked = this.keyOverlayEnabled;
        chkKeyOverlay.addEventListener('change', (e) => {
          this.keyOverlayEnabled = e.target.checked;
          localStorage.setItem(KEY_OVERLAY_STORAGE, this.keyOverlayEnabled ? '1' : '0');
          if (this.elKeyOverlay) {
            this.elKeyOverlay.classList.toggle('hidden', !this.keyOverlayEnabled);
          }
          this._syncKeyOverlay();
          this._saveProfileOptions();
        });
      }

      chkInvertY.addEventListener('change', (e) => {
        this.invertCamY = e.target.checked;
        localStorage.setItem(INVERT_Y_KEY, this.invertCamY ? '1' : '0');
        this._saveProfileOptions();
      });

      chkAssists.addEventListener('change', (e) => {
        this.assistsEnabled = e.target.checked;
        this.targetAltitude = this.heli.position.y;
        this._saveProfileOptions();
      });

      this._applyProfileOptions();

      this.elReplayHud = document.getElementById('replay-hud');
      this.elReplayCamName = document.getElementById('replay-cam-name');
      this.elReplaySlowPill = document.getElementById('replay-slow-pill');
      this.elReplayPausedPill = document.getElementById('replay-paused-pill');
      this.elReplayTripodHint = document.getElementById('replay-tripod-hint');
      this.elReplayDroneHint = document.getElementById('replay-drone-hint');
      this.elReplayFill = document.getElementById('replay-progress-fill');
      this.elReplayTrack = document.getElementById('replay-track');
      this.elReplayTimeCur = document.getElementById('replay-time-cur');
      this.elReplayTimeDur = document.getElementById('replay-time-dur');
      this.btnReplayPlayPause = document.getElementById('btn-replay-playpause');
      this.btnReplay = document.getElementById('btn-replay');
      this.elScoreWrap = document.getElementById('score-wrap');

      if (this.btnReplayPlayPause) {
        this.btnReplayPlayPause.addEventListener('click', (e) => {
          e.stopPropagation();
          this.replayPaused = !this.replayPaused;
          this._syncReplayHudLabels();
        });
      }
      if (this.elReplayTrack) {
        const scrubFromEvent = (e) => {
          const rect = this.elReplayTrack.getBoundingClientRect();
          if (rect.width <= 0) return;
          const frac = THREE.MathUtils.clamp((e.clientX - rect.left) / rect.width, 0, 1);
          this.replayTime = frac * Math.max(0.01, this.replayDuration - 0.01);
          this.npcDropLinger = 0;
        };
        this.elReplayTrack.addEventListener('mousedown', (e) => {
          e.stopPropagation();
          this.replayScrubbing = true;
          scrubFromEvent(e);
        });
        window.addEventListener('mousemove', (e) => {
          if (this.replayActive && this.replayScrubbing) {
            scrubFromEvent(e);
          }
        });
        window.addEventListener('mouseup', () => {
          this.replayScrubbing = false;
        });
      }

      if (this.btnReplay) {
        this.btnReplay.addEventListener('click', () => {
          this._enterReplay();
        });
      }
      const btnExitReplay = document.getElementById('btn-exit-replay');
      if (btnExitReplay) {
        btnExitReplay.addEventListener('click', (e) => {
          e.stopPropagation();
          this._exitReplay();
        });
      }
      this.btnReplayToggleKeys = document.getElementById('btn-replay-toggle-keys');
      this.btnReplayHideHud = document.getElementById('btn-replay-hide-hud');
      this.btnReplayShowHud = document.getElementById('btn-replay-show-hud');
      if (this.btnReplayToggleKeys) {
        this.btnReplayToggleKeys.addEventListener('click', (e) => {
          e.stopPropagation();
          this._setReplayKeysVisible(!this.replayKeysVisible);
        });
      }
      if (this.btnReplayHideHud) {
        this.btnReplayHideHud.addEventListener('click', (e) => {
          e.stopPropagation();
          this._setReplayHudHidden(true);
        });
      }
      if (this.btnReplayShowHud) {
        this.btnReplayShowHud.addEventListener('click', (e) => {
          e.stopPropagation();
          this._setReplayHudHidden(false);
        });
      }

      this.elOptionsModal = document.getElementById('options-modal');
      const btnOptions = document.getElementById('btn-options');
      if (btnOptions) {
        btnOptions.addEventListener('click', (e) => {
          e.stopPropagation();
          this._openOptionsModal();
        });
      }
      const btnOptionsClose = document.getElementById('btn-options-close');
      if (btnOptionsClose) {
        btnOptionsClose.addEventListener('click', (e) => {
          e.stopPropagation();
          this._closeOptionsModal();
        });
      }
      const btnMainMenu = document.getElementById('btn-main-menu');
      if (btnMainMenu) {
        btnMainMenu.addEventListener('click', (e) => {
          e.stopPropagation();
          this._returnToMainMenu();
        });
      }

      document.getElementById('btn-fullscreen').addEventListener('click', () => this.toggleFullscreen());
      const btnEndShift = document.getElementById('btn-end-shift');
      if (btnEndShift) {
        btnEndShift.addEventListener('click', () => {
          if (this.testFlight) {
            this.setPaused(false);
            this._endTestFlight();
            return;
          }
          const inWildfire = Boolean(this.wildfireMode);
          const inPayoutMinigame = Boolean(this.cowRoundupMode || this.supplyDropMode || this.cropDustMode);
          const strandedOutOfFuel = Boolean(this.heli && (this.heli.fuelEmpty || this.heli.fuel <= 0.05) && this.heli.onGround);
          if (inWildfire && !strandedOutOfFuel) return;
          this.setPaused(false);
          if (inPayoutMinigame) {
            this._beginEndShiftFadeToInvoice();
          } else if (inWildfire && strandedOutOfFuel) {
            if (this.wfAwaitingLanding && !this.wfResultShown) {
              this.wfAwaitingLanding = false;
              this.shiftEndingRTB = false;
              this.wfResultShown = true;
              this._showWildfireResult(true, true);
            } else {
              this._showDropToast('OUT OF FUEL — MISSION FAILED ($0)', 'miss');
              if (this.career) {
                this.career.shiftCount = (this.career.shiftCount || 0) + 1;
                this.career.lastShiftWasMinigame = true;
                this._saveCareer();
              }
              this._startNewDay();
            }
          } else if (this.heli && (this.heli.fuelEmpty || this.heli.fuel <= 0.05) && !this._isLandedOnHelipad()) {
            this.shiftEndedEarly = true;
            this._showDropToast('OUT OF FUEL — ENDING SHIFT', 'miss');
            this._beginEndShiftFadeToInvoice();
          } else {
            this.shiftEndedEarly = true;
            this._triggerEndShiftRadio();
          }
        });
      }
      document.getElementById('btn-resume').addEventListener('click', () => {
        this.setPaused(false);
        this._relockCameraIfEnabled();
      });
      document.getElementById('btn-reset').addEventListener('click', () => {
        if (this.optionsModalOpen) this._closeOptionsModal();
        if (this.testFlight) this._resetFlight(); // still just a test
        else this._startNewDay();
        this.setPaused(false);
      });
      const btnNewDay = document.getElementById('btn-new-day');
      if (btnNewDay) {
        btnNewDay.addEventListener('click', () => {
          this._startNewDay();
        });
      }
      const btnFlyOvertime = document.getElementById('btn-fly-overtime');
      if (btnFlyOvertime) {
        btnFlyOvertime.addEventListener('click', () => {
          this._startOvertimeShift();
        });
      }

      // Interactive green-lit MFD bezel buttons
      const bindMfdBtn = (id, fn) => {
        const el = document.getElementById(id);
        if (el) {
          el.addEventListener('click', (e) => {
            e.stopPropagation();
            fn();
          });
        }
      };
      bindMfdBtn('mfd-zoom-in', () => {
        this.gpsZoomIdx = Math.max(0, this.gpsZoomIdx - 1);
      });
      bindMfdBtn('mfd-zoom-out', () => {
        this.gpsZoomIdx = Math.min(this.gpsZoomSteps.length - 1, this.gpsZoomIdx + 1);
      });
      bindMfdBtn('mfd-gain-btn', () => {
        this.gpsZoomIdx = (this.gpsZoomIdx + 1) % this.gpsZoomSteps.length;
      });
      bindMfdBtn('mfd-brt-btn', () => {
        this.mfdBrtIdx = (this.mfdBrtIdx + 1) % this.mfdBrtSteps.length;
        if (this.elMfdScreen) {
          this.elMfdScreen.style.filter = `brightness(${this.mfdBrtSteps[this.mfdBrtIdx]})`;
        }
      });
      bindMfdBtn('mfd-cam-btn', () => {
        this.cameraMode = (this.cameraMode + 1) % 3;
        const fwd = this.heli.getLocalForward();
        this.camWorldYaw = Math.atan2(fwd.x, fwd.z);
        this.camYawOffset = 0;
        this.camPitchOffset = 0;
      });
      bindMfdBtn('mfd-assist-btn', () => {
        this.assistsEnabled = !this.assistsEnabled;
        chkAssists.checked = this.assistsEnabled;
        this.targetAltitude = this.heli.position.y;
      });
      bindMfdBtn('mfd-mute-btn', () => {
        this.audio.setMuted(!this.audio.muted);
      });

      // Digital Round Aviation Fuel Gauge (Bottom-Right)
      this.fuelCanvas = document.getElementById('fuel-gauge-canvas');
      this.fuelCtx = this.fuelCanvas ? this.fuelCanvas.getContext('2d') : null;
      this.elFuelScreen = document.getElementById('fuel-screen');
      this.elFuelLed = document.getElementById('fuel-led');
      this.elFuelAckBtn = document.getElementById('fuel-ack-btn');
      this.fuelUnitGals = true;
      this.fuelAlarmAck = false;
      this.fuelAlarmTimer = 0;
      this.fuelBrtSteps = [1.0, 0.82, 0.64];
      this.fuelBrtIdx = 0;
      this.isRefueling = false;
      this.refuelCrewState = 'idle';

      bindMfdBtn('fuel-ack-btn', () => {
        this.fuelAlarmAck = !this.fuelAlarmAck;
      });
      bindMfdBtn('fuel-unit-btn', () => {
        this.fuelUnitGals = !this.fuelUnitGals;
      });
      bindMfdBtn('fuel-brt-btn', () => {
        this.fuelBrtIdx = (this.fuelBrtIdx + 1) % this.fuelBrtSteps.length;
        if (this.elFuelScreen) {
          this.elFuelScreen.style.filter = `brightness(${this.fuelBrtSteps[this.fuelBrtIdx]})`;
        }
      });
    }

    _renderMd500InspectionSheet() {
      const elLoading = document.getElementById('loading-screen');
      if (elLoading) elLoading.classList.add('hidden');
      this.paused = true;
      this.started = false;
      this.heli.setModel('md500');
      this.heli.position.set(0, 60, 0);
      this.heli.quaternion.set(0, 0, 0, 1);
      this.heli.updateVisuals(0, 0, 0, 0, 0);
      this.heli.root.position.copy(this.heli.position);
      this.heli.root.quaternion.set(0, 0, 0, 1);
      this.heli.bodyTiltGroup.quaternion.set(0, 0, 0, 1);
      this.heli.ropeGroup.visible = false;
      if (this.heli.hoverReticle) this.heli.hoverReticle.visible = false;
      if (this.heli.rotorBlurDisc) this.heli.rotorBlurDisc.visible = false;
      this.world.update(0, 0, this.heli.position, 0.48);

      const out = document.createElement('canvas');
      out.width = 1200;
      out.height = 900;
      out.style.cssText =
        'position:fixed;inset:0;width:100vw;height:100vh;object-fit:contain;background:#0f172a;z-index:9999;';
      document.body.appendChild(out);
      const ctx = out.getContext('2d');
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, out.width, out.height);

      // Telephoto 26° FOV so Front/Side/Top match orthographic blueprint proportions cleanly!
      const prevFov = this.camera.fov;
      this.camera.fov = 26;
      this.camera.aspect = 600 / 450;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(600, 450, false);

      const views = [
        {
          label: 'FRONT (compare Blueprint Top-Left)',
          pos: [0, 60.15, 16.5],
          look: [0, 60.1, 0.0],
          up: [0, 1, 0],
          x: 0,
          y: 0
        },
        {
          label: 'SIDE (compare Blueprint Top-Right)',
          pos: [-18.5, 60.15, -1.25],
          look: [0, 60.1, -1.25],
          up: [0, 1, 0],
          x: 600,
          y: 0
        },
        {
          label: 'TOP (compare Blueprint Bottom-Left)',
          pos: [0, 81.0, -1.2],
          look: [0, 60.0, -1.2],
          up: [0, 0, -1],
          x: 0,
          y: 450
        },
        {
          label: '3/4 ISOMETRIC (compare Blueprint Bottom-Right)',
          pos: [-12.5, 67.0, 9.5],
          look: [0, 59.95, -1.0],
          up: [0, 1, 0],
          x: 600,
          y: 450
        }
      ];

      for (const v of views) {
        this.camera.up.set(v.up[0], v.up[1], v.up[2]);
        this.camera.position.set(v.pos[0], v.pos[1], v.pos[2]);
        this.camera.lookAt(v.look[0], v.look[1], v.look[2]);
        this._updateTargetHudMarker();
      this.renderer.render(this.scene, this.camera);
        ctx.drawImage(this.canvas, v.x, v.y, 600, 450);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.strokeRect(v.x + 1, v.y + 1, 598, 448);
        ctx.fillStyle = 'rgba(15,23,42,0.82)';
        ctx.fillRect(v.x + 10, v.y + 10, 330, 26);
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 13px monospace';
        ctx.fillText(v.label, v.x + 18, v.y + 27);
      }

      this.camera.fov = prevFov;
      this.camera.updateProjectionMatrix();
    }

    _renderLittleBirdOverlaySheet() {
      const elLoading = document.getElementById('loading-screen');
      if (elLoading) elLoading.classList.add('hidden');
      this.paused = true;
      this.started = false;
      this.heli.setModel('littlebird');
      this.heli.position.set(0, 60, 0);
      this.heli.quaternion.set(0, 0, 0, 1);
      this.heli.updateVisuals(0, 0, 0, 0, 0);
      this.heli.root.position.copy(this.heli.position);
      this.heli.root.quaternion.set(0, 0, 0, 1);
      this.heli.bodyTiltGroup.quaternion.set(0, 0, 0, 1);
      this.heli.ropeGroup.visible = false;
      if (this.heli.hoverReticle) this.heli.hoverReticle.visible = false;
      if (this.heli.rotorBlurDisc) this.heli.rotorBlurDisc.visible = false;
      this.world.update(0, 0, this.heli.position, 0.48);

      // Hide world clutter during 1:1 orthographic studio panels; composite black-ink blueprint on top with 'multiply'!
      const prevBg = this.scene.background;
      const prevFog = this.scene.fog;
      const hiddenChildren = [];
      for (const ch of this.scene.children) {
        if (ch !== this.heli.root && !ch.isLight) {
          if (ch.visible) {
            ch.visible = false;
            hiddenChildren.push(ch);
          }
        }
      }
      this.scene.background = new THREE.Color(0xffffff);
      this.scene.fog = null;

      const out = document.createElement('canvas');
      out.width = 1200;
      out.height = 900;
      out.style.cssText =
        'position:fixed;inset:0;width:100vw;height:100vh;object-fit:contain;background:#ffffff;z-index:9999;';
      document.body.appendChild(out);
      const ctx = out.getContext('2d');

      const renderAll = (bpImg) => {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, 1200, 900);

        const qw = 600;
        const qh = 450;
        this.renderer.setSize(qw, qh, false);

        // 1:1 True Orthographic Panels with exact blueprint ink overlaid via 'multiply'
        // Calibrated to blueprint's exact pixels-per-meter (~36.5 px/m) so ALL 3 views lock 1:1!
        const orthoPanels = [
          {
            label: '1:1 OVERLAY — RIGHT SIDE VIEW',
            // Right Side View (nose LEFT, tail RIGHT): x=188..672 (484px), y=45..222 (177px)
            crop: [188, 38, 488, 195],
            halfH: 3.15,
            pos: [18, 60.05, -1.08],
            look: [0, 60.05, -1.08],
            up: [0, 1, 0],
            x: 0,
            y: 0
          },
          {
            label: '1:1 OVERLAY — FRONT VIEW',
            // Front View: x=675..1000, y=42..248
            crop: [675, 42, 326, 206],
            halfH: 1.96,
            pos: [0, 60.06, 18],
            look: [0, 60.06, 0],
            up: [0, 1, 0],
            x: 600,
            y: 0
          },
          {
            label: '1:1 OVERLAY — TOP VIEW',
            // Top View (nose LEFT, tail RIGHT): calibrated to match hub-to-hub 1:1!
            crop: [182, 412, 498, 262],
            halfH: 5.55,
            pos: [0, 82, -1.95],
            look: [0, 60, -1.95],
            up: [1, 0, 0],
            x: 0,
            y: 450
          }
        ];

        for (const p of orthoPanels) {
          // 1. Render true Orthographic 3D Little Bird onto pure white studio backdrop
          const aspect = qw / qh;
          const oCam = new THREE.OrthographicCamera(
            -p.halfH * aspect,
            p.halfH * aspect,
            p.halfH,
            -p.halfH,
            0.1,
            200
          );
          oCam.up.set(p.up[0], p.up[1], p.up[2]);
          oCam.position.set(p.pos[0], p.pos[1], p.pos[2]);
          oCam.lookAt(p.look[0], p.look[1], p.look[2]);
          this.renderer.render(this.scene, oCam);

          ctx.save();
          ctx.globalAlpha = 0.72;
          ctx.drawImage(this.canvas, p.x, p.y, qw, qh);
          ctx.restore();

          // 2. Overlay razor-sharp black blueprint ink directly on top via 'multiply'!
          if (bpImg) {
            const [sx, sy, sw, sh] = p.crop;
            const scale = Math.min((qw - 16) / sw, (qh - 36) / sh);
            const dw = sw * scale;
            const dh = sh * scale;
            const dx = p.x + (qw - dw) * 0.5;
            const dy = p.y + 24 + (qh - 28 - dh) * 0.5;
            ctx.save();
            ctx.globalCompositeOperation = 'multiply';
            ctx.drawImage(bpImg, sx, sy, sw, sh, dx, dy, dw, dh);
            ctx.restore();
          }

          ctx.strokeStyle = '#0284c7';
          ctx.lineWidth = 2;
          ctx.strokeRect(p.x + 1, p.y + 1, qw - 2, qh - 2);
          ctx.fillStyle = 'rgba(15,23,42,0.88)';
          ctx.fillRect(p.x + 8, p.y + 8, 280, 24);
          ctx.fillStyle = '#f8fafc';
          ctx.font = 'bold 12px monospace';
          ctx.fillText(p.label, p.x + 16, p.y + 24);
        }

        // Bottom-Right Quadrant: Clean solid 3/4 Beauty Render in the Oregon valley!
        for (const ch of hiddenChildren) ch.visible = true;
        this.scene.background = prevBg;
        this.scene.fog = prevFog;
        this.camera.fov = 26;
        this.camera.aspect = qw / qh;
        this.camera.updateProjectionMatrix();
        this.camera.up.set(0, 1, 0);
        this.camera.position.set(11.5, 66.2, 8.8);
        this.camera.lookAt(0, 60.0, -0.8);
        this._updateTargetHudMarker();
      this.renderer.render(this.scene, this.camera);
        ctx.drawImage(this.canvas, 600, 450, qw, qh);
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 2;
        ctx.strokeRect(601, 451, qw - 2, qh - 2);
        ctx.fillStyle = 'rgba(15,23,42,0.88)';
        ctx.fillRect(608, 458, 280, 24);
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 12px monospace';
        ctx.fillText('CLEAN 3/4 BEAUTY VIEW', 616, 474);
      };

      const bpImg = new Image();
      bpImg.onload = () => renderAll(bpImg);
      bpImg.onerror = () => renderAll(null);
      bpImg.src = 'assets/littlebird_bp.jpg';
    }

    /**
     * 1:1 Orthographic Blueprint Overlay Inspection Sheet for the UH-60 Black Hawk (?inspect=uh60).
     * Renders the 3D UH-60 directly underneath the exact 3-view Sikorsky UH-60 blueprint ink
     * (Left Side, Front, Top) plus a 3/4 Perspective Hero view in the 4th quadrant!
     */
    _renderUH60OverlaySheet() {
      const elLoading = document.getElementById('loading-screen');
      if (elLoading) elLoading.classList.add('hidden');
      this.paused = true;
      this.started = false;
      this.heli.setModel('uh60');
      this.heli.models.uh60.group.scale.setScalar(1.0);
      this.heli.models.uh60.group.position.y = 0;
      this.heli._hangarStatic = true;
      this.heli.position.set(0, 60, 0);
      this.heli.quaternion.set(0, 0, 0, 1);
      if (this.heli.mainRotor) this.heli.mainRotor.rotation.y = 0.0;
      this.heli.updateVisuals(0, 0, 0, 0, 0);
      this.heli.root.position.copy(this.heli.position);
      this.heli.root.quaternion.copy(this.heli.quaternion);
      this.heli.ropeGroup.visible = false;
      if (this.heli.rotorBlurDisc) this.heli.rotorBlurDisc.visible = false;
      if (this.heli.hoverReticle) this.heli.hoverReticle.visible = false;

      // Studio lighting so every contour is crisp under the blueprint ink
      this.scene.add(new THREE.AmbientLight(0xffffff, 1.35));
      const keyL = new THREE.DirectionalLight(0xffffff, 1.25);
      keyL.position.set(16, 26, 20);
      this.scene.add(keyL);
      const fillL = new THREE.DirectionalLight(0xdbeafe, 0.75);
      fillL.position.set(-18, -8, -14);
      this.scene.add(fillL);

      for (const ch of this.scene.children) {
        if (ch !== this.heli.root && !ch.isLight) ch.visible = false;
      }
      this.scene.background = new THREE.Color(0xffffff);
      this.scene.fog = null;

      const out = document.createElement('canvas');
      out.width = 1280;
      out.height = 880;
      out.style.cssText =
        'position:fixed;inset:0;width:100vw;height:100vh;object-fit:contain;background:#ffffff;z-index:9999;';
      document.body.appendChild(out);
      const ctx = out.getContext('2d');

      const renderAll = (bpImg) => {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, 1280, 880);

        const qw = 640;
        const qh = 440;
        this.renderer.setSize(qw, qh, false);

        // Calibrated to uh60_blueprint.jpg (640x362) — locked 1:1 to ground line & fuselage centerline!
        const orthoPanels = [
          {
            label: '1:1 OVERLAY — LEFT SIDE VIEW',
            // Left Side View (nose LEFT, tail RIGHT): x=92..576 (484px), y=214..356 (142px)
            crop: [92, 214, 484, 142],
            halfH: 4.55,
            pos: [24, 60.28, -1.68],
            look: [0, 60.28, -1.68],
            up: [0, 1, 0],
            x: 0,
            y: 0,
            rotorYaw: 0.0
          },
          {
            label: '1:1 OVERLAY — FRONT VIEW',
            // Front View: x=344..628 (284px), y=26..170 (144px)
            crop: [344, 26, 284, 144],
            halfH: 2.38,
            pos: [-0.88, 60.28, 24],
            look: [-0.88, 60.28, 0],
            up: [0, 1, 0],
            x: 640,
            y: 0,
            rotorYaw: 0.42
          },
          {
            label: '1:1 OVERLAY — TOP VIEW',
            // Top View (nose LEFT, tail RIGHT): x=6..468 (462px), y=8..302 (294px)
            crop: [6, 8, 462, 294],
            halfH: 4.45,
            pos: [-1.18, 86, -1.85],
            look: [-1.18, 60, -1.85],
            up: [-1, 0, 0],
            x: 0,
            y: 440,
            rotorYaw: -0.24
          }
        ];

        for (const p of orthoPanels) {
          if (this.heli.mainRotor) this.heli.mainRotor.rotation.y = p.rotorYaw;
          const aspect = qw / qh;
          const oCam = new THREE.OrthographicCamera(
            -p.halfH * aspect,
            p.halfH * aspect,
            p.halfH,
            -p.halfH,
            0.1,
            200
          );
          oCam.up.set(p.up[0], p.up[1], p.up[2]);
          oCam.position.set(p.pos[0], p.pos[1], p.pos[2]);
          oCam.lookAt(p.look[0], p.look[1], p.look[2]);
          this.renderer.render(this.scene, oCam);

          ctx.save();
          ctx.globalAlpha = 0.72;
          ctx.drawImage(this.canvas, p.x, p.y, qw, qh);
          ctx.restore();

          if (bpImg) {
            const [sx, sy, sw, sh] = p.crop;
            const scale = Math.min((qw - 20) / sw, (qh - 36) / sh);
            const dw = sw * scale;
            const dh = sh * scale;
            const dx = p.x + (qw - dw) * 0.5;
            const dy = p.y + (qh - dh) * 0.5;
            ctx.save();
            ctx.globalCompositeOperation = 'multiply';
            ctx.drawImage(bpImg, sx, sy, sw, sh, dx, dy, dw, dh);
            ctx.restore();
          }

          ctx.strokeStyle = '#cbd5e1';
          ctx.lineWidth = 2;
          ctx.strokeRect(p.x, p.y, qw, qh);
          ctx.fillStyle = 'rgba(15,23,42,0.88)';
          ctx.fillRect(p.x + 10, p.y + 10, 260, 26);
          ctx.fillStyle = '#38bdf8';
          ctx.font = 'bold 12px Consolas, monospace';
          ctx.fillText(p.label, p.x + 18, p.y + 27);
        }

        // 4th Quadrant: 3/4 Perspective Hero Beauty View
        if (this.heli.mainRotor) this.heli.mainRotor.rotation.y = 0.42;
        const pCam = new THREE.PerspectiveCamera(36, qw / qh, 0.1, 200);
        pCam.position.set(-9.8, 63.2, 7.6);
        pCam.lookAt(0, 59.8, -1.4);
        this.renderer.render(this.scene, pCam);
        ctx.drawImage(this.canvas, 640, 440, qw, qh);
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 2;
        ctx.strokeRect(640, 440, qw, qh);
        ctx.fillStyle = 'rgba(15,23,42,0.88)';
        ctx.fillRect(650, 450, 260, 26);
        ctx.fillStyle = '#facc15';
        ctx.font = 'bold 12px Consolas, monospace';
        ctx.fillText('3/4 HERO PERSPECTIVE — UH-60', 658, 467);
      };

      const bpImg = new Image();
      bpImg.onload = () => renderAll(bpImg);
      bpImg.onerror = () => renderAll(null);
      bpImg.src = 'assets/uh60_blueprint.jpg';
    }

    /**
     * 4-View Aerial World Inspection Contact Sheet (?inspect=world)
     * Captures: (1) Highway, Traffic & Ranch Compound, (2) Orchard, Forest & Cascade Mountains,
     * (3) River, Bridge, Dock & Autumn Shoreline, (4) High Aerial Valley Overview!
     */
    _renderWorldInspectionSheet() {
      const elLoading = document.getElementById('loading-screen');
      if (elLoading) elLoading.classList.add('hidden');
      ['score-wrap', 'mfd-wrap', 'fuel-wrap', 'key-overlay'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.classList.add('hidden');
      });
      this.paused = true;
      this.started = false;
      this.world.update(1.2, 4.5, new THREE.Vector3(60, 40, 0), 0.78);

      const out = document.createElement('canvas');
      out.width = 1280;
      out.height = 880;
      out.style.cssText =
        'position:fixed;inset:0;width:100vw;height:100vh;object-fit:contain;background:#0f172a;z-index:9999;';
      document.body.appendChild(out);
      const ctx = out.getContext('2d');
      const qw = 640;
      const qh = 440;
      this.renderer.setSize(qw, qh, false);

      const views = [
        { label: '1. HIGHWAY, TRAFFIC & RANCH COMPOUND', pos: [-56, 36, 48], look: [18, 6, -48], x: 0, y: 0 },
        { label: '2. ORCHARD, FOREST & CASCADE PEAKS', pos: [-22, 46, 8], look: [260, 26, -32], x: 640, y: 0 },
        { label: '3. RIVER, BRIDGE, DOCK & AUTUMN SHORE', pos: [-44, 28, -210], look: [85, 4, -150], x: 0, y: 440 },
        { label: '4. HIGH AERIAL VALLEY OVERVIEW', pos: [-110, 128, 125], look: [140, 12, -25], x: 640, y: 440 }
      ];

      for (const v of views) {
        const cam = new THREE.PerspectiveCamera(54, qw / qh, 0.5, 5500);
        cam.position.set(v.pos[0], v.pos[1], v.pos[2]);
        cam.lookAt(v.look[0], v.look[1], v.look[2]);
        this.renderer.render(this.scene, cam);
        ctx.drawImage(this.canvas, v.x, v.y, qw, qh);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 2;
        ctx.strokeRect(v.x, v.y, qw, qh);
        ctx.fillStyle = 'rgba(15,23,42,0.84)';
        ctx.fillRect(v.x + 10, v.y + 10, 320, 24);
        ctx.fillStyle = '#fde68a';
        ctx.font = 'bold 12px Consolas, monospace';
        ctx.fillText(v.label, v.x + 18, v.y + 26);
      }
    }

    _bindInput() {
      window.addEventListener('resize', () => {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
      });

      window.addEventListener('keydown', (e) => {
        const code = e.code;
        if (this.kbModalOpen && this.kbListening) {
          e.preventDefault();
          e.stopPropagation();
          if (code !== 'Escape') {
            this.kbBinds[this.kbListening] = code;
            try { localStorage.setItem(KEYBOARD_BINDS_STORAGE, JSON.stringify(this.kbBinds)); } catch (_) {}
          }
          this.kbListening = null;
          this._renderKeyboardBindList();
          this._syncControlsLegendUi();
          return;
        }
        // Complete keybind isolation while typing in Multiplayer VHF Chat!
        if (this.elMpChatInput && document.activeElement === this.elMpChatInput) {
          if (code === 'Enter' || code === 'NumpadEnter') {
            e.preventDefault();
            e.stopPropagation();
            const txt = this.elMpChatInput.value.trim();
            if (txt && this.mp && this.mp.active) {
              this.mp.sendChatMessage(txt);
            }
            this.elMpChatInput.value = '';
            this.elMpChatInput.blur();
            if (this.started && !this.paused) this._relockCameraIfEnabled();
          } else if (code === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            this.elMpChatInput.value = '';
            this.elMpChatInput.blur();
            if (this.started && !this.paused) this._relockCameraIfEnabled();
          }
          return;
        }
        const activeTag = document.activeElement && document.activeElement.tagName;
        const typingInField = activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT';
        // Press Enter in Multiplayer (Hangar Waiting Room or In-Flight) to start typing in VHF Chat!
        if (
          !typingInField &&
          (code === 'Enter' || code === 'NumpadEnter') &&
          !e.repeat &&
          this.mp &&
          this.mp.active &&
          this.elMpChatInput &&
          this.elMpChatWrap &&
          !this.elMpChatWrap.classList.contains('hidden')
        ) {
          e.preventDefault();
          this.keys = {};
          this._syncKeyOverlay();
          this.elMpChatWrap.classList.remove('idle');
          this.elMpChatWrap.classList.add('typing');
          if (document.pointerLockElement === this.canvas && document.exitPointerLock) {
            document.exitPointerLock();
          }
          this.elMpChatInput.focus();
          return;
        }
        if (
          !typingInField &&
          (
            [
              'Space',
              'ShiftLeft',
              'ShiftRight',
              'ControlLeft',
              'ControlRight',
              'ArrowUp',
              'ArrowDown',
              'ArrowLeft',
              'ArrowRight',
              'F11'
            ].includes(code) ||
            (code === 'Escape' && document.fullscreenElement) ||
            (this.started && !this.paused && (e.ctrlKey || e.metaKey || e.altKey) && [
              'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyZ', 'KeyR', 'KeyF', 'KeyP', 'KeyC', 'KeyV', 'KeyL'
            ].includes(code))
          )
        ) {
          e.preventDefault();
        }
        this.keys[code] = true;
        this._syncKeyOverlay();
        this.audio.init();

        // Hangar Showroom Keyboard Navigation
        if (this.hangarActive) {
          if (!e.repeat) {
            if (code === 'Escape' || code === 'KeyP') this._closeHangar();
            else if (code === 'ArrowLeft') this._stepHangar(-1);
            else if (code === 'ArrowRight') this._stepHangar(1);
          }
          return;
        }

        // Instant Replay Controls: Left/Right swap 5 cameras, Up relocates Tripod, F aims Drone, Space Slow-Mo, H/K HUD/Keys, Esc exits!
        if (this.replayActive) {
          if (!e.repeat) {
            const numCams = 5;
            if (code === 'Escape' || code === 'KeyP') {
              this._exitReplay();
            } else if (code === 'ArrowRight') {
              this.replayCamIdx = (this.replayCamIdx + 1) % numCams;
              if (this.replayCamIdx === 2) this._randomizeReplayTripod(this.heli.position);
              if (this.replayCamIdx === 4) this._initDroneCam(this.heli.position);
              this._syncReplayHudLabels();
            } else if (code === 'ArrowLeft') {
              this.replayCamIdx = (this.replayCamIdx + numCams - 1) % numCams;
              if (this.replayCamIdx === 2) this._randomizeReplayTripod(this.heli.position);
              if (this.replayCamIdx === 4) this._initDroneCam(this.heli.position);
              this._syncReplayHudLabels();
            } else if (code === 'ArrowUp' && this.replayCamIdx === 2) {
              this._randomizeReplayTripod(this.heli.position);
              this._showDropToast('TRIPOD RELOCATED');
            } else if (code === 'KeyF' && this.replayCamIdx === 4) {
              this._aimDroneAt(this.heli.position);
            } else if (code === 'Space') {
              this.replaySlowMo = !this.replaySlowMo;
              this._syncReplayHudLabels();
            } else if (code === 'KeyH') {
              this._setReplayHudHidden(!this.replayHudHidden);
            } else if (code === 'KeyK') {
              this._setReplayKeysVisible(!this.replayKeysVisible);
            }
          }
          return;
        }

        // Free Cam mode: record movement keys cleanly without triggering helicopter inputs (Escape exits Free Cam or opens Pause if eliminated in Musical Helipads)
        if (this.freeCamActive) {
          if (code === 'Escape' && !e.repeat) {
            if (!(this.musicalPadsMode && this.mpadsLocalEliminated)) {
              this._toggleFreeCam(false);
              return;
            }
          } else {
            this.keys[code] = true;
            return;
          }
        }

        if ((code === 'Escape' || code === 'KeyP') && !e.repeat) {
          if (this.inputSetupOpen) {
            const waitV = document.getElementById('input-setup-wait');
            if (waitV && !waitV.classList.contains('hidden')) {
              const btnBack = document.getElementById('btn-input-wait-back');
              if (btnBack) btnBack.click();
            }
            return;
          }
          const elFs = document.getElementById('fs-prompt-popup');
          if (elFs && !elFs.classList.contains('hidden')) {
            const btnFsC = document.getElementById('btn-fs-prompt-close');
            if (btnFsC) btnFsC.click();
            return;
          }
          if (this.kbModalOpen) {
            this._closeKeyboardModal();
            return;
          }
          if (this.gpModalOpen) {
            this._closeGamepadModal();
            return;
          }
          if (this.optionsModalOpen) {
            this._closeOptionsModal();
            return;
          }
          const elDbg = document.getElementById('debug-modal');
          if (elDbg && !elDbg.classList.contains('hidden')) {
            elDbg.classList.add('hidden');
            if (this.elPauseMenu && this.started && this.paused) this.elPauseMenu.classList.remove('hidden');
            return;
          }
          if (!this.started || this.dayComplete || this.tutorialModalOpen || this.hangarActive) return;
          this.setPaused(!this.paused);
          return;
        }
        const elFsOpen = document.getElementById('fs-prompt-popup');
        const fsBlocked = Boolean(elFsOpen && !elFsOpen.classList.contains('hidden'));
        if (
          !this.started ||
          this.paused ||
          this.dayComplete ||
          this.tutorialModalOpen ||
          this.inputSetupOpen ||
          this.flightModeModalOpen ||
          this.gpModalOpen ||
          this.kbModalOpen ||
          this.optionsModalOpen ||
          fsBlocked
        ) return;

        if (e.ctrlKey && e.altKey && e.shiftKey && !e.repeat && window.__HH_TEST__) {
          if (code === 'F9') {
            window.__HH_TEST__.completeObjective();
            return;
          }
          if (code === 'F8') {
            window.__HH_TEST__.skipCutscene();
            return;
          }
        }

        if (code === 'KeyK' && !e.repeat && (this.tutorialActive || this.introCutsceneActive)) {
          if (this.introCutsceneActive && this.introCutsceneKind) {
            this._skipActiveIntroCutscene(false);
          } else {
            this._skipTutorial();
          }
          return;
        }

        if (this._isKbCode(code, 'ropeDrop') && !e.repeat) {
          // In Multiplayer (or Solo Cow Darts), pressing Space while crashed respawns you cleanly at your helipad!
          if (((this.mp && this.mp.active && this.mp.inShift) || this.cowDartsSolo) && this.heli && this.heli.crashed) {
            this._respawnAtMpPad();
            return;
          }
          if (this.cropDustMode || this.musicalPadsMode || this.courseMode) {
            // Spacebar is held to spray crops in Crop Dusting mode (no rope!)
            return;
          }
          if (this.wildfireMode) {
            if (!this.heli.ropeLowered) {
              this.heli.deployRope();
            } else if ((this.wfBucketFill || 0) <= 0.02 && this.dropCooldown <= 0) {
              this.heli.retractRope();
            }
          } else if (!this.heli.ropeLowered) {
            this.heli.deployRope();
          } else if (this.heli.carriedTrees.length > 0 && this.dropCooldown <= 0) {
            this._dropCarriedTree();
          } else if (this.heli.carriedTrees.length === 0 && this.dropCooldown <= 0) {
            this.heli.retractRope();
          }
          if (this.kidMode) this._syncKidModeUi();
        } else if (this._isKbCode(code, 'releaseOnly') && !e.repeat) {
          if (this.heli.carriedTrees.length > 0 && this.dropCooldown <= 0) {
            this._dropCarriedTree();
          }
        } else if (this._isKbCode(code, 'camera') && !e.repeat) {
          this.cameraMode = (this.cameraMode + 1) % 3;
          const fwd = this.heli.getLocalForward();
          this.camWorldYaw = Math.atan2(fwd.x, fwd.z);
          this.camYawOffset = 0;
          this.camPitchOffset = 0;
        } else if (this._isKbCode(code, 'centerCam') && !e.repeat) {
          const fwd = this.heli.getLocalForward();
          this.camWorldYaw = Math.atan2(fwd.x, fwd.z);
          this.camYawOffset = 0;
          this.camPitchOffset = 0;
        } else if (this._isKbCode(code, 'assists') && !e.repeat) {
          if (this.kidMode) {
            this._toggleKidTakeoff();
          } else {
            this.assistsEnabled = !this.assistsEnabled;
            document.getElementById('chk-assists').checked = this.assistsEnabled;
            this.targetAltitude = this.heli.position.y;
          }
        } else if (this._isKbCode(code, 'lights') && !e.repeat) {
          this.heli.landingLightsOn = !this.heli.landingLightsOn;
          this._showDropToast(
            this.heli.landingLightsOn ? 'LANDING LIGHTS: ON' : 'LANDING LIGHTS: OFF'
          );
        } else if (this._isKbCode(code, 'mute') && !e.repeat) {
          this.audio.setMuted(!this.audio.muted);
        }
      });

      window.addEventListener('keyup', (e) => {
        this.keys[e.code] = false;
        this._syncKeyOverlay();
      });

      window.addEventListener('blur', () => {
        this.keys = {};
        this._syncKeyOverlay();
        this.mouseDragging = false;
      });

      // Mouse free-look: click canvas for pointer lock, or drag with mouse button (also aims Free Drone Cam in Replay!)
      this.canvas.addEventListener('mousedown', (e) => {
        if (this.replayActive) {
          if (this.replayCamIdx === 4 && (e.button === 0 || e.button === 2)) {
            this.mouseDragging = true;
          }
          return;
        }
        // Indoor hangar: click + drag orbits the camera around the aircraft
        if (this.hangarActive || this._mpPreviewActive) {
          if ((this._hangarIndoor || this._mpPreviewActive) && (e.button === 0 || e.button === 2)) this._hangarDrag = true;
          return;
        }
        if (!this.started || this.paused || this.tutorialModalOpen || this.tutorialFrozen || this.inputSetupOpen || this.gpModalOpen) return;
        const fsPop = document.getElementById('fs-prompt-popup');
        if (fsPop && !fsPop.classList.contains('hidden')) return;
        this.audio.init();
        this.cameraEnabledOnce = true;
        if (this.elCamHint) this.elCamHint.classList.add('hidden');
        if (this.tutorialPending && !this.tutorialActive) {
          this._startTutorial();
        }
        const isMpSpec = Boolean(
          (this.cowDartsMode && this.cdPhase === 'flying' && this.mp && this.cdActivePlayerId && this.cdActivePlayerId !== this.mp.localId) ||
          (this.courseMode === 'time_trial' && this.coursePhase === 'flying' && this.mp && this.courseActivePlayerId && this.courseActivePlayerId !== this.mp.localId) ||
          (this.courseMode === 'race' && this.coursePhase === 'finished' && this.mp)
        );
        if ((this.freeLookEnabled || isMpSpec) && (e.button === 0 || e.button === 2)) {
          this.mouseDragging = true;
          this._requestCanvasPointerLock();
        }
      });

      this.canvas.addEventListener('click', (e) => {
        if (this.hangarActive) return;
        if (!this.started || this.paused || this.tutorialModalOpen || this.tutorialFrozen || this.replayActive || this.inputSetupOpen || this.gpModalOpen) return;
        const fsPop = document.getElementById('fs-prompt-popup');
        if (fsPop && !fsPop.classList.contains('hidden')) return;
        this.cameraEnabledOnce = true;
        if (this.elCamHint) this.elCamHint.classList.add('hidden');
        if (this.freeLookEnabled) this._requestCanvasPointerLock();
      });

      this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

      window.addEventListener('mouseup', () => {
        this.mouseDragging = false;
        this._hangarDrag = false;
      });

      // Mousewheel zoom in/out during gameplay: 3rd-person zooms camera distance; Cockpit adjusts FOV (45°..120°)
      window.addEventListener(
        'wheel',
        (e) => {
          // Indoor hangar: scroll wheel zooms the orbit camera (ignored over the hangar menu card)
          if ((this.hangarActive && this._hangarIndoor) || (this._mpPreviewActive && this.mp && this.mp._hangarEnv)) {
            if (e.target && e.target.closest && e.target.closest('.hangar-bottom-card, .mp-card, .mp-chat-wrap')) return;
            if (Math.abs(e.deltaY) < 0.01) return;
            e.preventDefault();
            this._hgZoom = THREE.MathUtils.clamp(this._hgZoom * (e.deltaY > 0 ? 1.08 : 1 / 1.08), 0.55, 1.45);
            return;
          }
          if (
            !this.started ||
            this.paused ||
            this.hangarActive ||
            this.dayComplete ||
            this.replayActive ||
            this.introCutsceneActive ||
            this.optionsModalOpen ||
            this.gpModalOpen ||
            this.tutorialModalOpen
          ) {
            return;
          }
          if (Math.abs(e.deltaY) < 0.01) return;
          e.preventDefault();
          const dir = Math.sign(e.deltaY);
          const isSpectating = Boolean(
            (this.cowDartsMode && this.cdPhase === 'flying' && this.mp && this.cdActivePlayerId && this.cdActivePlayerId !== this.mp.localId) ||
            (this.courseMode === 'time_trial' && this.coursePhase === 'flying' && this.mp && this.courseActivePlayerId && this.courseActivePlayerId !== this.mp.localId) ||
            (this.courseMode === 'race' && this.coursePhase === 'finished' && this.mp)
          );
          if (isSpectating) {
            this.cdSpecDist = THREE.MathUtils.clamp(this.cdSpecDist * (dir > 0 ? 1.10 : 1 / 1.10), 7.5, 65.0);
            return;
          }
          if (this.cameraMode === 1) {
            const curFov = this.cockpitFov !== null ? this.cockpitFov : this.camera.fov || 74;
            this.cockpitFov = THREE.MathUtils.clamp(curFov + dir * 4, 45, 120);
          } else {
            this.camZoomMult = THREE.MathUtils.clamp(
              this.camZoomMult * (dir > 0 ? 1.09 : 1 / 1.09),
              0.45,
              2.4
            );
          }
        },
        { passive: false }
      );

      window.addEventListener('mousemove', (e) => {
        if (this._hangarDrag && ((this.hangarActive && this._hangarIndoor) || this._mpPreviewActive)) {
          this._hgYaw -= e.movementX * 0.0065;
          this._hgPitch = THREE.MathUtils.clamp(this._hgPitch + e.movementY * 0.0045, -0.05, 0.95);
          return;
        }
        const isSpectating = Boolean(
          (this.cowDartsMode && this.cdPhase === 'flying' && this.mp && this.cdActivePlayerId && this.cdActivePlayerId !== this.mp.localId) ||
          (this.courseMode === 'time_trial' && this.coursePhase === 'flying' && this.mp && this.courseActivePlayerId && this.courseActivePlayerId !== this.mp.localId) ||
          (this.courseMode === 'race' && this.coursePhase === 'finished' && this.mp)
        );
        if (isSpectating) {
          if (this.mouseDragging || document.pointerLockElement === this.canvas) {
            this.cdSpecYaw -= e.movementX * 0.0055;
            this.cdSpecPitch = THREE.MathUtils.clamp(this.cdSpecPitch + e.movementY * 0.0045, 0.06, 1.25);
          }
          return;
        }
        if (this.replayActive) {
          if (this.replayCamIdx === 4 && this.mouseDragging && !this.replayScrubbing) {
            const dSens = 0.0032;
            const ySign = this.invertCamY ? -1 : 1;
            this.droneYaw -= e.movementX * dSens;
            this.dronePitch = THREE.MathUtils.clamp(
              this.dronePitch - e.movementY * dSens * ySign,
              -1.45,
              1.45
            );
          }
          return;
        }
        if (this.paused) return;
        const locked = document.pointerLockElement === this.canvas;
        if (!locked && !this.mouseDragging) return;

        // Keyboard + Mouse Flight Control: steer with mouse unless Left Alt is held for momentary Free Look!
        if (this.mouseControlEnabled && this.started && !this.keys['AltLeft']) {
          const mSens = 0.012;
          const xSign = this.mouseInvertX ? -1 : 1;
          const ySignM = this.mouseInvertY ? 1 : -1;
          this.mouseInput.x = THREE.MathUtils.clamp(this.mouseInput.x + e.movementX * mSens * xSign, -1, 1);
          this.mouseInput.y = THREE.MathUtils.clamp(this.mouseInput.y + e.movementY * mSens * ySignM, -1, 1);
          return;
        }

        const sens = 0.0028;
        const ySign = this.invertCamY ? -1 : 1;
        if (this.cameraMode === 1) {
          this.camYawOffset -= e.movementX * sens;
        } else {
          this.camWorldYaw -= e.movementX * sens;
        }
        this.camPitchOffset = THREE.MathUtils.clamp(
          this.camPitchOffset + e.movementY * sens * ySign,
          -0.95,
          1.15
        );
      });

      document.addEventListener('pointerlockchange', () => {
        const locked = document.pointerLockElement === this.canvas;
        if (
          this.wasPointerLocked &&
          !locked &&
          !this.paused &&
          !this.tutorialModalOpen &&
          !this.tutorialFrozen &&
          !this.dayComplete &&
          !this.replayActive
        ) {
          // Pressing Esc while pointer-locked exits lock -> open pause menu
          this.setPaused(true);
        }
        this.wasPointerLocked = locked;
      });

      document.addEventListener('fullscreenchange', () => {
        const inFs = Boolean(document.fullscreenElement);
        const btnFs = document.getElementById('btn-fullscreen');
        if (btnFs) {
          btnFs.textContent = inFs ? 'Exit Fullscreen' : 'Fullscreen (Locks Ctrl+W)';
        }
        if (inFs) {
          this._lockKeyboardForFlight();
        } else if (navigator.keyboard && navigator.keyboard.unlock) {
          try {
            navigator.keyboard.unlock();
          } catch (_) {}
        }
      });

      // Safety net when not in fullscreen so accidental Ctrl+W prompts instead of silently closing the tab
      window.addEventListener('beforeunload', (e) => {
        if (!this.paused) {
          e.preventDefault();
          e.returnValue = '';
        }
      });
    }

    _requestCanvasPointerLock() {
      if (!this.freeLookEnabled && !this.mouseControlEnabled) return;
      if (!this.canvas || !this.canvas.requestPointerLock) return;
      if (document.pointerLockElement === this.canvas) return;
      try {
        const p = this.canvas.requestPointerLock();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch (_) {}
    }

    _relockCameraIfEnabled() {
      if (!this.freeLookEnabled && !this.mouseControlEnabled) return;
      if (this.cameraEnabledOnce && !this.paused && !this.tutorialFrozen && !this.tutorialModalOpen && !this.replayActive) {
        this._requestCanvasPointerLock();
      }
    }

    _setFlightMode(mode) {
      const valid = ['acro', 'arcade', 'kid'].includes(mode) ? mode : 'acro';
      this.flightMode = valid;
      this.kidMode = valid === 'kid';
      try {
        localStorage.setItem('hh_flight_mode', valid);
        localStorage.setItem(KID_MODE_STORAGE, this.kidMode ? '1' : '0');
      } catch (_) {}
      if (this.career && this.career.options) {
        this.career.options.flightMode = valid;
        this.career.options.kidMode = this.kidMode;
        if (this._saveCareer) this._saveCareer();
      }
      if (this.elChkKidMode) this.elChkKidMode.checked = this.kidMode;
      this._syncPauseToggleLabels();
      this._syncKidModeUi();
      this._syncControlsLegendUi();
    }

    _syncPauseToggleLabels() {
      const btnFc = document.getElementById('btn-pause-freecam');
      if (btnFc) btnFc.textContent = `Free Cam: ${this.freeLookEnabled ? 'ON' : 'OFF'}`;
      const btnXb = document.getElementById('btn-pause-xbox');
      if (btnXb) btnXb.textContent = `Xbox Controls: ${this.gamepadEnabled ? 'ON' : 'OFF'}`;
      const btnFm = document.getElementById('btn-opt-flight-mode');
      if (btnFm) {
        btnFm.textContent =
          this.flightMode === 'arcade'
            ? 'Arcade Mode'
            : this.flightMode === 'kid'
              ? 'Kid Mode'
              : 'Acro Mode';
      }
      const btnOptInp = document.getElementById('btn-opt-input-mode');
      if (btnOptInp) {
        btnOptInp.textContent =
          this.controlScheme === 'keyboard_mouse'
            ? 'Keyboard + Mouse'
            : this.controlScheme === 'keyboard'
              ? 'Keyboard'
              : 'Controller';
      }
    }

    _isKbCode(code, action) {
      const b = (this.kbBinds && this.kbBinds[action]) || DEFAULT_KB_BINDS[action];
      return code === b;
    }

    _isKbDown(action) {
      const k = this.keys;
      const b = (this.kbBinds && this.kbBinds[action]) || DEFAULT_KB_BINDS[action];
      if (k[b]) return true;
      if (b === 'ShiftLeft' && k.ShiftRight) return true;
      if (b === 'ControlLeft' && (k.ControlRight || k.KeyZ || k.KeyX)) return true;
      if (b === 'KeyW' && k.ArrowUp) return true;
      if (b === 'KeyS' && k.ArrowDown) return true;
      if (b === 'KeyA' && k.ArrowLeft) return true;
      if (b === 'KeyD' && k.ArrowRight) return true;
      return false;
    }

    _setOptionsTab(tabName) {
      const valid = ['main', 'controls', 'audio', 'video'];
      const tab = valid.includes(tabName) ? tabName : 'main';
      this.activeOptionsTab = tab;
      valid.forEach((name) => {
        const btn = document.getElementById(`opt-tab-${name}`);
        const pane = document.getElementById(`opt-pane-${name}`);
        if (btn) btn.classList.toggle('active', name === tab);
        if (pane) pane.classList.toggle('hidden', name !== tab);
      });
    }

    _openKeyboardModal() {
      this.kbModalOpen = true;
      this.kbListening = null;
      if (this.elOptionsModal) this.elOptionsModal.classList.add('hidden');
      if (this.elKbModal) this.elKbModal.classList.remove('hidden');
      this._renderKeyboardBindList();
    }

    _closeKeyboardModal() {
      this.kbModalOpen = false;
      this.kbListening = null;
      if (this.elKbModal) this.elKbModal.classList.add('hidden');
      if (this.optionsModalOpen && this.elOptionsModal) {
        this.elOptionsModal.classList.remove('hidden');
        this._setOptionsTab('controls');
      }
    }

    _renderKeyboardBindList() {
      if (!this.elKbBindList) return;
      this.elKbBindList.innerHTML = '';
      for (const item of KB_ACTION_LIST) {
        const row = document.createElement('div');
        row.className = 'kb-bind-row';
        const lbl = document.createElement('span');
        lbl.className = 'kb-bind-label';
        lbl.textContent = item.label;
        const btn = document.createElement('button');
        btn.type = 'button';
        const isListening = this.kbListening === item.key;
        btn.className = `kb-bind-btn${isListening ? ' listening' : ''}`;
        btn.setAttribute('data-kb-action', item.key);
        btn.textContent = isListening ? 'Press Key...' : formatKeyCode(this.kbBinds[item.key]);
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.kbListening = this.kbListening === item.key ? null : item.key;
          this._renderKeyboardBindList();
        });
        row.appendChild(lbl);
        row.appendChild(btn);
        this.elKbBindList.appendChild(row);
      }
    }

    async _lockKeyboardForFlight() {
      if (navigator.keyboard && navigator.keyboard.lock) {
        try {
          // Lock Escape & F11 along with flight keys so tapping Esc opens the Pause Menu WITHOUT exiting fullscreen!
          await navigator.keyboard.lock([
            'Escape',
            'F11',
            'ControlLeft',
            'ControlRight',
            'ShiftLeft',
            'ShiftRight',
            'KeyW',
            'KeyA',
            'KeyS',
            'KeyD',
            'KeyQ',
            'KeyE',
            'Space'
          ]);
        } catch (_) {}
      }
    }

    async toggleFullscreen() {
      try {
        if (!document.fullscreenElement) {
          await document.documentElement.requestFullscreen();
          await this._lockKeyboardForFlight();
        } else {
          if (navigator.keyboard && navigator.keyboard.unlock) {
            try {
              navigator.keyboard.unlock();
            } catch (_) {}
          }
          await document.exitFullscreen();
        }
      } catch (_) {}
    }

    _syncKeyOverlay() {
      if (!this.keyOverlayEnabled || !this.keyOverlayEls) return;
      const k = this.keys;
      const setP = (id, active) => {
        const el = this.keyOverlayEls[id];
        if (el) el.classList.toggle('pressed', Boolean(active));
      };
      setP('q', k.KeyQ);
      setP('w', k.KeyW || k.ArrowUp);
      setP('e', k.KeyE);
      setP('a', k.KeyA || k.ArrowLeft);
      setP('s', k.KeyS || k.ArrowDown);
      setP('d', k.KeyD || k.ArrowRight);
      setP('shift', k.ShiftLeft || k.ShiftRight);
      setP('ctrl', k.ControlLeft || k.ControlRight || k.KeyZ || k.KeyX);
      setP('space', k.Space);
    }

    _isLandedOnHelipad() {
      if (!this.heli || this.heli.crashed) return false;
      const distPad = Math.hypot(
        this.heli.position.x - FUEL_PAD_CENTER.x,
        this.heli.position.z - FUEL_PAD_CENTER.z
      );
      const padRadius = this.world && this.world.isMilitaryFuelTruck ? 13.5 : 8.5;
      const padSurfaceY = this._getGroundSurfaceHeight(this.heli.position.x, this.heli.position.z);
      const agl = this.heli.position.y - padSurfaceY;
      return distPad <= padRadius && agl <= 2.6 && this.heli.velocity.length() < 2.2;
    }

    _syncPauseHangarAvailability() {
      const inMpShift = Boolean(this.mp && this.mp.active && this.mp.inShift);
      const canSwitch = !inMpShift && (this.dayComplete || this._isLandedOnHelipad());
      if (this.elBtnHangar) {
        this.elBtnHangar.disabled = !canSwitch;
        this.elBtnHangar.title = inMpShift
          ? 'Aircraft & livery can only be changed in the Multiplayer Waiting Room'
          : canSwitch
            ? ''
            : 'Must be landed on helipad to switch';
      }
      if (this.elHangarBtnWrap) {
        this.elHangarBtnWrap.classList.toggle('locked', !canSwitch);
        this.elHangarBtnWrap.dataset.tooltip = inMpShift
          ? 'Change aircraft & livery in the Waiting Room'
          : 'Must be landed on helipad to switch';
      }
      const mpBanner = document.getElementById('pause-mp-banner');
      if (mpBanner) {
        mpBanner.classList.toggle('hidden', !inMpShift);
        if (inMpShift && this.mp) {
          const codeEl = document.getElementById('pause-mp-code');
          const cntEl = document.getElementById('pause-mp-count');
          if (codeEl) codeEl.textContent = this.mp.roomCode || '----';
          const n = this.mp.players ? this.mp.players.size : 1;
          if (cntEl) cntEl.textContent = `${n} Pilot${n === 1 ? '' : 's'}`;
        }
      }
      const btnReplay = document.getElementById('btn-replay');
      if (btnReplay) btnReplay.classList.toggle('hidden', inMpShift);
      const btnEndShift = document.getElementById('btn-end-shift');
      if (btnEndShift) btnEndShift.classList.toggle('hidden', inMpShift);
      const btnDebug = document.getElementById('btn-pause-debug');
      if (btnDebug) btnDebug.classList.toggle('hidden', inMpShift);
      const btnMpPauseHangar = document.getElementById('btn-mp-pause-hangar');
      if (btnMpPauseHangar) {
        btnMpPauseHangar.classList.toggle('hidden', !(inMpShift && this.mp && this.mp.role === 'host'));
      }
      if (this.elHangarBtnWrap) this.elHangarBtnWrap.classList.toggle('hidden', inMpShift);
      this._syncTestFlightUi();
      const btnMainMenu = document.getElementById('btn-main-menu');
      if (btnMainMenu) {
        btnMainMenu.textContent = inMpShift ? 'Quit to Main Menu' : 'Return To Main Menu';
      }
    }

    _initMultiplayerUI() {
      if (typeof window.MultiplayerManager === 'undefined') return;
      if (!this.mp) this.mp = new window.MultiplayerManager(this);
      if (!this.cowDarts && typeof window.CowDartsArena !== 'undefined') {
        this.cowDarts = new window.CowDartsArena(this.scene, this.world);
      }
      if (!this.course && typeof window.ObstacleCourse !== 'undefined') {
        this.course = new window.ObstacleCourse(this.scene, getTerrainHeight);
      }
      if (!this.towerStack && typeof window.TowerStackArena !== 'undefined') {
        this.towerStack = new window.TowerStackArena(this.scene, getTerrainHeight);
      }
      this.towerStackMode = false;
      this.towerTimerSec = 180;
      this.fallingTowerCrates = [];
      this.courseMode = null; // null | 'sp_time_trial' | 'time_trial' | 'race'
      this.courseGateIdx = 0;
      this.courseLastPassedGate = -1;
      this.courseGatesPassedInLap = 0;
      this.courseStartedLap = false;
      this.courseLap = 1;
      this.courseTotalLaps = 3;
      this.courseLapStartSec = 0;
      this.courseRaceStartSec = 0;
      this.courseBestLapMs = 0;
      this.courseTotalTimeMs = 0;
      this.courseCountdown = 0;
      this.coursePhase = 'idle'; // 'idle' | 'countdown' | 'flying' | 'cutscene' | 'finished'
      this.courseActivePlayerId = null;
      this.courseRound = 1;
      this.courseTurnIdx = 0;
      this._courseCutsceneAngle = 0;
      this._courseNextTurnTimer = null;
      this._courseRespawnTimer = null;
      this._courseProgAccum = 0;
      this._courseBannerTimer = null;
      this.cowDartsMode = false;
      this.cdActivePlayerId = null;
      this.cdPhase = 'idle';
      this.cdRound = 1;
      this.cdTurnIdx = 0;
      this.cdLaunchFoul = false;
      this.cdLandedPos = new THREE.Vector3();
      this.cdSpecYaw = 0.65;
      this.cdSpecPitch = 0.32;
      this.cdSpecDist = 18.0;
      this._cdNextTurnTimer = null;
      window.__hhGame = this;

      const btnMp = document.getElementById('btn-multiplayer');
      const overlay = document.getElementById('mp-overlay');
      const lobbyView = document.getElementById('mp-lobby-view');
      const browseView = document.getElementById('mp-browse-view');
      const waitView = document.getElementById('mp-waiting-view');
      const btnHost = document.getElementById('btn-mp-host');
      const hostNameInput = document.getElementById('mp-host-name-input');
      const hostPublicChk = document.getElementById('mp-host-public-chk');
      const btnJoin = document.getElementById('btn-mp-join');
      const btnBrowse = document.getElementById('btn-mp-browse');
      const btnBrowseRefresh = document.getElementById('btn-mp-browse-refresh');
      const btnBrowseBack = document.getElementById('btn-mp-browse-back');
      const browseStatus = document.getElementById('mp-browse-status');
      const browseList = document.getElementById('mp-browse-list');
      const codeInput = document.getElementById('mp-code-input');
      const lobbyMsg = document.getElementById('mp-lobby-msg');
      const btnBack = document.getElementById('btn-mp-back');
      let browsePollTimer = null;

      const roomCodeVal = document.getElementById('mp-room-code-val');
      const btnCopy = document.getElementById('btn-mp-copy-code');
      const statusMsg = document.getElementById('mp-status-msg');
      const playerList = document.getElementById('mp-player-list');
      const heliSelect = document.getElementById('mp-heli-select');
      const liverySelect = document.getElementById('mp-livery-select');
      const modeSelect = document.getElementById('mp-mode-select');
      const modeHint = document.getElementById('mp-mode-hint');
      const lapsField = document.getElementById('mp-laps-field');
      const lapsSelect = document.getElementById('mp-laps-select');
      const lapsHint = document.getElementById('mp-laps-hint');
      const livesField = document.getElementById('mp-lives-field');
      const livesSelect = document.getElementById('mp-lives-select');
      const livesHint = document.getElementById('mp-lives-hint');
      const btnReady = document.getElementById('btn-mp-ready');
      const btnLeave = document.getElementById('btn-mp-leave');
      const chatWrap = document.getElementById('mp-chat-wrap');
      const chatLog = document.getElementById('mp-chat-log');
      const chatInput = document.getElementById('mp-chat-input');
      this.elMpChatWrap = chatWrap;
      this.elMpChatInput = chatInput;
      let chatIdleTimer = null;

      const bumpChatVisibility = (inHangar) => {
        if (!chatWrap) return;
        chatWrap.classList.remove('hidden', 'idle');
        chatWrap.classList.toggle('in-hangar', Boolean(inHangar));
        if (chatIdleTimer) clearTimeout(chatIdleTimer);
        if (!inHangar) {
          chatIdleTimer = setTimeout(() => {
            if (chatWrap && document.activeElement !== chatInput) {
              chatWrap.classList.add('idle');
            }
          }, 9000);
        }
      };

      const appendChatLine = (msg) => {
        if (!chatLog || !msg) return;
        const line = document.createElement('div');
        line.className = 'mp-chat-line';
        const sender = document.createElement('span');
        sender.className = 'mp-chat-sender' + (msg.isHost ? ' host' : '');
        sender.textContent = `${msg.name || 'Pilot'}:`;
        const body = document.createElement('span');
        body.textContent = msg.text || '';
        line.append(sender, body);
        chatLog.appendChild(line);
        while (chatLog.children.length > 30) {
          chatLog.removeChild(chatLog.firstChild);
        }
        chatLog.scrollTop = chatLog.scrollHeight;
        bumpChatVisibility(!this.mp.inShift);
      };

      if (chatInput) {
        chatInput.addEventListener('focus', () => {
          this.keys = {};
          this._syncKeyOverlay();
          if (chatWrap) {
            chatWrap.classList.remove('idle');
            chatWrap.classList.add('typing');
          }
        });
        chatInput.addEventListener('blur', () => {
          if (chatWrap) chatWrap.classList.remove('typing');
          if (this.mp && this.mp.active && this.mp.inShift) {
            bumpChatVisibility(false);
          }
        });
      }

      this.mp.onChatMessage = (msg) => appendChatLine(msg);

      this.mp.onCowDartsTurn = (msg) => this._handleCowDartsTurn(msg);
      this.mp.onCowDartsPickup = (msg) => this._handleCowDartsPickup(msg);
      this.mp.onCowDartsLaunch = (msg) => this._handleCowDartsLaunch(msg);
      this.mp.onCowDartsScore = (msg) => this._handleCowDartsScore(msg);

      if (!btnMp || !overlay) return;
      btnMp.classList.remove('hidden');

      // Waiting room: drag on the empty hangar area (outside the work-order card) to orbit the camera
      overlay.addEventListener('mousedown', (e) => {
        if (!this._mpPreviewActive || e.target !== overlay) return;
        if (e.button === 0 || e.button === 2) {
          this._hangarDrag = true;
          e.preventDefault();
        }
      });
      overlay.addEventListener('contextmenu', (e) => {
        if (this._mpPreviewActive && e.target === overlay) e.preventDefault();
      });

      const getOwnedHelis = () => {
        const arr = this.career && Array.isArray(this.career.ownedHelis) && this.career.ownedHelis.length
          ? this.career.ownedHelis
          : ['r22'];
        return arr.includes('r22') ? arr : ['r22', ...arr];
      };

      const getOwnedLiveries = (heliId) => {
        const map = (this.career && this.career.ownedLiveries) || {};
        const arr = Array.isArray(map[heliId]) && map[heliId].length ? map[heliId] : ['stock'];
        return arr.includes('stock') ? arr : ['stock', ...arr];
      };

      const populateLiveries = (heliId, keepLivId) => {
        if (!liverySelect) return;
        const list = LIVERY_CATALOG[heliId] || [{ id: 'stock', name: 'Factory Stock', url: null }];
        const ownedLivs = getOwnedLiveries(heliId);
        liverySelect.innerHTML = '';
        for (const liv of list) {
          const isUnlocked = ownedLivs.includes(liv.id);
          const opt = document.createElement('option');
          opt.value = liv.id;
          const baseName = liv.flagship ? `★ ${liv.name}` : liv.name;
          opt.textContent = isUnlocked ? baseName : `🔒 ${baseName} (Locked)`;
          opt.disabled = !isUnlocked;
          liverySelect.appendChild(opt);
        }
        const preferred = keepLivId || (this.career.selectedLiveries && this.career.selectedLiveries[heliId]) || 'stock';
        const validChoice = list.some((l) => l.id === preferred && ownedLivs.includes(l.id));
        liverySelect.value = validChoice ? preferred : (ownedLivs[0] || list[0].id);
      };

      const populateHelis = () => {
        if (!heliSelect) return;
        const ownedHelis = getOwnedHelis();
        heliSelect.innerHTML = '';
        for (const spec of HELI_CATALOG) {
          const isUnlocked = ownedHelis.includes(spec.id);
          const opt = document.createElement('option');
          opt.value = spec.id;
          opt.textContent = isUnlocked ? spec.name : `🔒 ${spec.name} (Locked)`;
          opt.disabled = !isUnlocked;
          heliSelect.appendChild(opt);
        }
        const preferredHeli = this.career.selectedHeli || 'r22';
        heliSelect.value = ownedHelis.includes(preferredHeli) ? preferredHeli : 'r22';
        populateLiveries(heliSelect.value);
      };

      const getCurrentLocalPayload = () => {
        const ownedHelis = getOwnedHelis();
        const rawHeliId = (heliSelect && heliSelect.value) || this.career.selectedHeli || 'r22';
        const heliId = ownedHelis.includes(rawHeliId) ? rawHeliId : 'r22';
        const spec = HELI_CATALOG.find((h) => h.id === heliId) || HELI_CATALOG[0];
        const livList = LIVERY_CATALOG[heliId] || [{ id: 'stock', name: 'Factory Stock', url: null }];
        const ownedLivs = getOwnedLiveries(heliId);
        const rawLivId = (liverySelect && liverySelect.value) || 'stock';
        const livId = ownedLivs.includes(rawLivId) ? rawLivId : 'stock';
        const liv = livList.find((l) => l.id === livId) || livList[0];
        return {
          name: this._getActiveProfileName ? this._getActiveProfileName() : 'Pilot',
          heliId: spec.id,
          heliName: spec.name,
          liveryId: liv.id,
          liveryName: liv.name,
          liveryUrl: liv.url
        };
      };

      const syncWaiting3DPreview = () => {
        if (!this.heli) return;
        const p = getCurrentLocalPayload();
        this.heliModel = p.heliId;
        this.heli._hangarStatic = true;
        this.heli.setSilhouetteMode(false);
        this.heli.setLivery(p.heliId, p.liveryId, p.liveryUrl);
        this.heli.setModel(p.heliId);
        this.heli.ropeGroup.visible = false;
        if (this.heli.rotorBlurDisc) this.heli.rotorBlurDisc.visible = false;
        if (this.heli.hoverReticle) this.heli.hoverReticle.visible = false;
        if (this.heli.mainRotor) this.heli.mainRotor.rotation.y = 0.42;
        if (this.mp && this.mp._showroomActive) {
          this.mp.syncShowroomVisuals();
        }
        const hy = this.mp ? this.mp.HANGAR_ORIGIN.y : FUEL_PAD_CENTER.y;
        this.heli.updateVisuals(0, performance.now() / 1000, hy, hy, 0.05);
      };

      const stopWaiting3DPreview = (restoreTitle = true) => {
        this._mpPreviewActive = false;
        this.padOrbitActive = false;
        if (this.mp) this.mp.setShowroomActive(false);
        if (this.heli) this.heli._hangarStatic = false;
        overlay.classList.remove('in-waiting');
        if (restoreTitle && this.elLoading) {
          this.elLoading.style.display = '';
          this.elLoading.classList.remove('fade-out', 'hidden');
          if (this.menuDroneGroup) this.menuDroneGroup.visible = true;
        }
      };

      const stopBrowsePoll = () => {
        if (browsePollTimer) {
          clearInterval(browsePollTimer);
          browsePollTimer = null;
        }
      };

      const modeDisplayNames = {
        normal: 'Team Harvest',
        timber_rush: 'Timber Rush VS',
        wildfire: 'Team Wildfire',
        firestorm_vs: 'Firestorm VS',
        crop_dust: 'Team Crop Dust',
        dust_devil: 'Dust Devil VS',
        obstacle_race: 'Obstacle Race',
        obstacle_tt: 'Obstacle Time Trial',
        tree_thief: 'Tree Thief',
        supply_convoy: 'Storm Supply Convoy',
        tower_stack: 'Precision Tower Stack',
        musical_pads: 'Musical Helipads',
        cow_darts: 'Cow Darts'
      };

      const refreshBrowseRooms = async () => {
        if (!browseList || !this.mp || typeof this.mp.browsePublicRooms !== 'function') return;
        if (browseStatus) browseStatus.textContent = 'Scanning for open flight crews...';
        const rooms = await this.mp.browsePublicRooms();
        if (!browseView || browseView.classList.contains('hidden')) return;
        browseList.innerHTML = '';
        if (!rooms || rooms.length === 0) {
          if (browseStatus) browseStatus.textContent = 'No public rooms open right now.';
          const empty = document.createElement('div');
          empty.className = 'mp-browse-empty';
          empty.textContent = 'No public rooms found. Host a Public Game and your room will appear right here for other pilots!';
          browseList.appendChild(empty);
          return;
        }
        if (browseStatus) {
          browseStatus.textContent = `${rooms.length} open ${rooms.length === 1 ? 'room' : 'rooms'} found — click Join to hop in!`;
        }
        for (const r of rooms) {
          const row = document.createElement('div');
          row.className = 'mp-browse-row';

          const info = document.createElement('div');
          info.className = 'mp-browse-info';

          const title = document.createElement('div');
          title.className = 'mp-browse-title';
          const codeSpan = document.createElement('span');
          codeSpan.textContent = `WO #${r.code}`;
          const badge = document.createElement('span');
          badge.className = 'mp-browse-badge' + (r.inShift ? ' inflight' : '');
          badge.textContent = r.inShift ? 'IN FLIGHT' : 'LOBBY';
          title.append(codeSpan, badge);

          const sub = document.createElement('div');
          sub.className = 'mp-browse-sub';
          const modeLbl = modeDisplayNames[r.mode] || r.mode || 'Team Harvest';
          sub.textContent = `Host: ${r.hostName || 'Pilot'} · ${modeLbl}`;
          info.append(title, sub);

          const right = document.createElement('div');
          right.className = 'mp-browse-right';
          const slots = document.createElement('span');
          slots.className = 'mp-browse-slots';
          const curP = r.players || 1;
          const maxP = r.maxPlayers || 4;
          slots.textContent = `${curP}/${maxP}`;

          const jBtn = document.createElement('button');
          jBtn.type = 'button';
          jBtn.className = 'btn-hangar mp-browse-join';
          const full = curP >= maxP;
          jBtn.textContent = full ? 'Full' : r.inShift ? 'Busy' : 'Join';
          jBtn.disabled = full || Boolean(r.inShift);
          jBtn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            stopBrowsePoll();
            populateHelis();
            const ok = this.mp.joinRoom(r.code, getCurrentLocalPayload());
            if (ok) {
              if (roomCodeVal) roomCodeVal.textContent = this.mp.roomCode || r.code;
              showWaitingView();
            }
          });

          right.append(slots, jBtn);
          row.append(info, right);
          browseList.appendChild(row);
        }
      };

      const showBrowseView = () => {
        stopWaiting3DPreview(true);
        if (chatWrap) chatWrap.classList.add('hidden');
        if (lobbyView) lobbyView.classList.add('hidden');
        if (waitView) waitView.classList.add('hidden');
        if (browseView) browseView.classList.remove('hidden');
        refreshBrowseRooms();
        stopBrowsePoll();
        browsePollTimer = setInterval(refreshBrowseRooms, 6000);
      };

      const showLobbyView = () => {
        stopBrowsePoll();
        stopWaiting3DPreview(true);
        if (chatWrap) chatWrap.classList.add('hidden');
        if (chatLog) chatLog.innerHTML = '';
        if (lobbyView) lobbyView.classList.remove('hidden');
        if (browseView) browseView.classList.add('hidden');
        if (waitView) waitView.classList.add('hidden');
        if (lobbyMsg) lobbyMsg.textContent = '';
      };

      const showWaitingView = () => {
        stopBrowsePoll();
        if (this.vfx) {
          this.vfx.clear();
          this.vfx.hideAllExhaust();
        }
        overlay.classList.remove('hidden');
        if (lobbyView) lobbyView.classList.add('hidden');
        if (browseView) browseView.classList.add('hidden');
        if (waitView) waitView.classList.remove('hidden');
        overlay.classList.add('in-waiting');
        bumpChatVisibility(true);
        // Show live 3D orbiting helicopter showroom on the right side!
        if (this.elLoading) {
          this.elLoading.classList.add('fade-out', 'hidden');
          this.elLoading.style.display = 'none';
        }
        if (this.menuDroneGroup) this.menuDroneGroup.visible = false;
        this._mpPreviewActive = true;
        this.padOrbitActive = true;
        this.padOrbitAngle = 0.85;
        // Front-right 3/4 shot that frames all 4 bays to the right of the work-order menu
        this._hgYaw = this._hgYawCur = 0.8;
        this._hgPitch = this._hgPitchCur = 0.12;
        this._hgZoom = this._hgZoomCur = 1.2;
        this._hangarDrag = false;
        syncWaiting3DPreview();
        if (this.mp) this.mp.setShowroomActive(true);
      };

      btnMp.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!this.readyToLaunch) return;
        populateHelis();
        showLobbyView();
        overlay.classList.remove('hidden');
      });

      if (btnBack) {
        btnBack.addEventListener('click', (e) => {
          e.stopPropagation();
          this.mp.leaveRoom();
          overlay.classList.add('hidden');
        });
      }

      if (btnHost) {
        btnHost.addEventListener('click', (e) => {
          e.stopPropagation();
          populateHelis();
          const customName = hostNameInput ? hostNameInput.value : '';
          const isPublic = hostPublicChk ? hostPublicChk.checked : true;
          const code = this.mp.hostRoom(getCurrentLocalPayload(), customName, isPublic);
          if (roomCodeVal) roomCodeVal.textContent = code;
          showWaitingView();
        });
      }

      if (btnBrowse) {
        btnBrowse.addEventListener('click', (e) => {
          e.stopPropagation();
          showBrowseView();
        });
      }

      if (btnBrowseRefresh) {
        btnBrowseRefresh.addEventListener('click', (e) => {
          e.stopPropagation();
          refreshBrowseRooms();
        });
      }

      if (btnBrowseBack) {
        btnBrowseBack.addEventListener('click', (e) => {
          e.stopPropagation();
          showLobbyView();
        });
      }

      if (hostNameInput) {
        hostNameInput.addEventListener('keydown', (e) => {
          e.stopPropagation();
          if (e.code === 'Enter' && btnHost) btnHost.click();
        });
      }

      if (btnJoin) {
        btnJoin.addEventListener('click', (e) => {
          e.stopPropagation();
          const code = codeInput ? codeInput.value.trim() : '';
          if (!code) {
            if (lobbyMsg) lobbyMsg.textContent = 'Enter a Room Name or Code first.';
            return;
          }
          populateHelis();
          const ok = this.mp.joinRoom(code, getCurrentLocalPayload());
          if (ok) {
            if (roomCodeVal) roomCodeVal.textContent = this.mp.roomCode || code.toUpperCase();
            showWaitingView();
          }
        });
      }

      if (codeInput) {
        codeInput.addEventListener('keydown', (e) => {
          e.stopPropagation();
          if (e.code === 'Enter' && btnJoin) btnJoin.click();
        });
      }

      if (btnCopy) {
        btnCopy.addEventListener('click', (e) => {
          e.stopPropagation();
          if (navigator.clipboard && this.mp.roomCode) {
            navigator.clipboard.writeText(this.mp.roomCode).catch(() => {});
            btnCopy.textContent = 'Copied!';
            setTimeout(() => { btnCopy.textContent = 'Copy #'; }, 1400);
          }
        });
      }

      if (heliSelect) {
        heliSelect.addEventListener('change', (e) => {
          e.stopPropagation();
          populateLiveries(heliSelect.value, 'stock');
          const p = getCurrentLocalPayload();
          this.mp.setLocalSelection(p.heliId, p.heliName, p.liveryId, p.liveryUrl);
          syncWaiting3DPreview();
        });
      }

      if (liverySelect) {
        liverySelect.addEventListener('change', (e) => {
          e.stopPropagation();
          const p = getCurrentLocalPayload();
          this.mp.setLocalSelection(p.heliId, p.heliName, p.liveryId, p.liveryUrl);
          syncWaiting3DPreview();
        });
      }

      if (modeSelect) {
        modeSelect.addEventListener('change', (e) => {
          e.stopPropagation();
          this.mp.setGameMode(modeSelect.value);
          if (lapsField) lapsField.classList.toggle('hidden', modeSelect.value !== 'race');
          if (livesField) livesField.classList.toggle('hidden', modeSelect.value !== 'musical_pads');
        });
      }
      if (lapsSelect) {
        lapsSelect.addEventListener('change', (e) => {
          e.stopPropagation();
          this.mp.setRaceLaps(Number(lapsSelect.value) || 3);
        });
      }
      if (livesSelect) {
        livesSelect.addEventListener('change', (e) => {
          e.stopPropagation();
          this.mp.setExtraLives(Number(livesSelect.value) || 0);
        });
      }

      if (btnReady) {
        btnReady.addEventListener('click', (e) => {
          e.stopPropagation();
          this.mp.toggleReady();
        });
      }

      if (btnLeave) {
        btnLeave.addEventListener('click', (e) => {
          e.stopPropagation();
          this.mp.leaveRoom();
          showLobbyView();
        });
      }

      this.mp.onStatus = (msg, isErr) => {
        if (statusMsg) {
          statusMsg.textContent = msg;
          statusMsg.style.color = isErr ? '#fca5a5' : '#7dd3fc';
        }
        if (lobbyMsg && isErr) lobbyMsg.textContent = msg;
      };

      this.mp.onHostError = (msg) => {
        showLobbyView();
        if (lobbyMsg) lobbyMsg.textContent = msg;
        if (hostNameInput) {
          hostNameInput.focus();
          hostNameInput.select();
        }
      };

      const btnAddAi = document.getElementById('btn-mp-add-ai');
      if (btnAddAi) {
        btnAddAi.addEventListener('click', () => {
          if (this.mp) this.mp.addAiPilot();
        });
      }

      this.mp.onLobbyUpdate = (snap) => {
        if (roomCodeVal && snap.roomCode) roomCodeVal.textContent = snap.roomCode;
        const isHost = snap.role === 'host';
        if (btnAddAi) {
          btnAddAi.classList.toggle('hidden', !isHost || Boolean(snap.inShift) || (snap.players && snap.players.length >= 4));
        }
        if (modeSelect) {
          modeSelect.value = snap.gameMode || 'normal';
          modeSelect.disabled = !isHost;
        }
        if (modeHint) {
          modeHint.textContent = isHost ? '(You Choose)' : '(Host Selects)';
        }
        if (lapsField) {
          lapsField.classList.toggle('hidden', (snap.gameMode || 'normal') !== 'race');
        }
        if (lapsSelect) {
          lapsSelect.value = String(this.mp.raceLaps || 3);
          lapsSelect.disabled = !isHost;
        }
        if (lapsHint) {
          lapsHint.textContent = isHost ? '(You Choose)' : '(Host Selects)';
        }
        if (livesField) {
          livesField.classList.toggle('hidden', (snap.gameMode || 'normal') !== 'musical_pads');
        }
        if (livesSelect) {
          livesSelect.value = String(this.mp.extraLives || 0);
          livesSelect.disabled = !isHost;
        }
        if (livesHint) {
          livesHint.textContent = isHost ? '(You Choose)' : '(Host Selects)';
        }
        if (playerList) {
          playerList.innerHTML = '';
          for (const p of snap.players) {
            const row = document.createElement('div');
            row.className = 'mp-player-row';
            const livList = LIVERY_CATALOG[p.heliId] || [];
            const livEntry = livList.find((l) => l.id === p.liveryId);
            const livLabel = livEntry ? livEntry.name : (p.liveryId || 'Stock');
            const c = (livEntry && livEntry.colors) || ['#f8fafc', '#94a3b8', '#1e293b'];
            const chipBg = `linear-gradient(135deg, ${c[0]} 0%, ${c[0]} 42%, ${c[1]} 42%, ${c[1]} 74%, ${c[2]} 74%, ${c[2]} 100%)`;
            const isInGame = Boolean(snap.inShift && !p.waitingForNextMatch);
            const badgeClass = isInGame ? 'mp-ready-badge in-game' : (p.ready ? 'mp-ready-badge ready' : 'mp-ready-badge');
            const badgeStyle = isInGame ? 'background:#dc2626;color:#fff;border-color:#991b1b;' : '';
            const badgeText = isInGame ? 'IN GAME' : (p.ready ? 'READY' : 'WAITING');
            const rmBtnHtml = (isHost && p.isAi && !snap.inShift)
              ? `<button class="mp-remove-ai-btn" data-ai-id="${p.id}" type="button" title="Remove AI Pilot" style="margin-left:6px;padding:2px 6px;border-radius:4px;border:1px solid #991b1b;background:#fef2f2;color:#991b1b;font-size:11px;font-weight:900;cursor:pointer;">✕</button>`
              : '';
            const kickBtnHtml = (isHost && !p.isHost && !p.isAi && p.id !== snap.localId)
              ? `<button class="mp-kick-btn" data-kick-id="${p.id}" type="button" title="Kick Player (3 min rejoin cooldown)" style="margin-left:6px;padding:2px 8px;border-radius:4px;border:1px solid #991b1b;background:#dc2626;color:#fff;font-size:11px;font-weight:800;letter-spacing:0.04em;cursor:pointer;text-transform:uppercase;">Kick</button>`
              : '';
            row.innerHTML =
              `<div class="mp-player-left">` +
              `<span class="livery-chip" style="background:${chipBg}"></span>` +
              `<div class="mp-player-info">` +
              `<span class="mp-player-name">${p.name}${p.isHost ? ' (Host)' : ''}${p.id === snap.localId ? ' · You' : ''}</span>` +
              `<span class="mp-player-loadout">${p.heliName || p.heliId} &middot; ${livLabel}</span>` +
              `</div></div>` +
              `<div style="display:flex;align-items:center;">` +
              `<span class="${badgeClass}" style="${badgeStyle}">${badgeText}</span>${rmBtnHtml}${kickBtnHtml}` +
              `</div>`;
            const rmBtn = row.querySelector('.mp-remove-ai-btn');
            if (rmBtn) {
              rmBtn.addEventListener('click', () => {
                if (this.mp) this.mp.removeAiPilot(p.id);
              });
            }
            const kickBtn = row.querySelector('.mp-kick-btn');
            if (kickBtn) {
              kickBtn.addEventListener('click', () => {
                if (this.mp) this.mp.kickPlayer(p.id);
              });
            }
            playerList.appendChild(row);
          }
        }
        if (btnReady) {
          if (snap.inShift && !this.mp.inShift) {
            let notice = document.getElementById('mp-waiting-notice');
            if (!notice) {
              notice = document.createElement('div');
              notice.id = 'mp-waiting-notice';
              notice.style.cssText = 'margin:8px 0 4px;padding:7px 10px;border-radius:6px;background:#fef2f2;border:1px solid #dc2626;color:#991b1b;font-size:12px;font-weight:700;text-align:center;';
              btnReady.parentElement.insertBefore(notice, btnReady);
            }
            notice.textContent = 'Match in progress — waiting in hangar for next round...';
            notice.classList.remove('hidden');
          } else {
            const notice = document.getElementById('mp-waiting-notice');
            if (notice) notice.classList.add('hidden');
          }
        }
        const me = snap.players.find((p) => p.id === snap.localId);
        if (btnReady && me) {
          btnReady.textContent = me.ready ? 'Cancel Ready' : 'Ready Up';
          btnReady.classList.toggle('is-ready', Boolean(me.ready));
        }
      };

      if (!this._mpUnloadBound) {
        this._mpUnloadBound = true;
        const onUnload = () => {
          if (this.mp && this.mp.active) this.mp.leaveRoom();
        };
        window.addEventListener('beforeunload', onUnload);
        window.addEventListener('pagehide', onUnload);
      }

      this.mp.onHostDisconnected = () => {
        if (!this.mp) return;
        const wasInShift = Boolean(this.mp.inShift);
        this.mp.leaveRoom();
        if (wasInShift) {
          this._showDropToast('HOST DISCONNECTED — RETURNING TO MENU', 'warn');
          setTimeout(() => this._returnToMainMenu(), 900);
        }
      };

      this.mp.onKicked = (roomCode, untilMs) => {
        if (this._mpKickTimer) {
          clearInterval(this._mpKickTimer);
          this._mpKickTimer = null;
        }
        const entryView = document.getElementById('mp-entry-view');
        const browseView = document.getElementById('mp-browse-view');
        const lobbyView = document.getElementById('mp-lobby-view');
        if (lobbyView) lobbyView.classList.add('hidden');
        if (browseView) browseView.classList.add('hidden');
        if (entryView) entryView.classList.remove('hidden');
        if (this.mp && this.mp.stopShowroom) this.mp.stopShowroom();

        const updateKickBanner = () => {
          const remain = untilMs - Date.now();
          if (remain <= 0) {
            if (this._mpKickTimer) {
              clearInterval(this._mpKickTimer);
              this._mpKickTimer = null;
            }
            if (lobbyMsg) {
              lobbyMsg.textContent = `Rejoin cooldown for WO #${roomCode} has expired.`;
              lobbyMsg.classList.remove('error');
            }
            return;
          }
          const sec = Math.ceil(remain / 1000);
          const mm = Math.floor(sec / 60);
          const ss = String(sec % 60).padStart(2, '0');
          const txt = `You were kicked from WO #${roomCode}. You can rejoin in ${mm}:${ss}.`;
          if (lobbyMsg) {
            lobbyMsg.textContent = txt;
            lobbyMsg.classList.add('error');
          }
        };
        updateKickBanner();
        this._mpKickTimer = setInterval(updateKickBanner, 1000);
        if (this.started && !this.hangarActive) {
          this._showDropToast(`KICKED FROM WO #${roomCode} (3:00 COOLDOWN)`, 'warn');
          setTimeout(() => this._returnToMainMenu(), 900);
        }
      };

      this.mp.onPlayerRemoved = (pid) => {
        if (!this.mp || this.mp.role !== 'host' || !this.mp.inShift) return;
        if (this.musicalPadsMode) {
          if (this.mpadsLives && typeof this.mpadsLives[pid] === 'number' && this.mpadsLives[pid] > 0) {
            this.mpadsLives[pid] = 0;
            if (!this.mpadsElimOrder.includes(pid)) this.mpadsElimOrder.push(pid);
            const alive = this._mpadsGetAliveIds();
            if (alive.length <= 1 && this.mpadsPhase !== 'match_over') {
              this._mpadsResolveRoundFromHost(true);
            }
          }
          return;
        }
        if (this.cowDartsMode && this.cdActivePlayerId === pid && !this.dayComplete) {
          this._advanceCowDartsTurn((this.cdTurnIdx || 0) + 1);
        } else if (this.courseMode === 'time_trial' && this.courseActivePlayerId === pid && !this.dayComplete) {
          this._advanceTimeTrialTurn((this.courseTurnIdx || 0) + 1);
        } else if (this.courseMode === 'race' && !this.dayComplete) {
          const activeRacers = Array.from(this.mp.players.values()).filter((p) => !p.waitingForNextMatch);
          if (activeRacers.length > 0 && activeRacers.every((p) => Boolean(p.finishedRace))) {
            this._finishWorkday();
          }
        } else if (this.treeThiefMode && this.thiefHolderId === pid && !this.dayComplete) {
          this.thiefHolderId = null;
          const nextTree = this._pickFarthestThiefTree ? this._pickFarthestThiefTree() : null;
          if (this.mp.sendTreeThiefEvent && nextTree) {
            this.mp.sendTreeThiefEvent({ kind: 'spawn', treeId: nextTree.id });
          }
        }
      };

      this.mp.onRemoteTreeDropped = (msg) => {
        if (!this.started || !this.scene || !msg) return;
        const count = Math.max(1, Math.min(4, msg.count || 1));
        const mTrunk = new THREE.MeshLambertMaterial({ color: 0x6b4226 });
        const mLeaf1 = new THREE.MeshLambertMaterial({ color: 0x166534 });
        const mLeaf2 = new THREE.MeshLambertMaterial({ color: 0x15803d });
        for (let i = 0; i < count; i++) {
          const tree = new THREE.Group();
          const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.20, 1.0, 6), mTrunk);
          trunk.position.y = -1.6;
          const c1 = new THREE.Mesh(new THREE.ConeGeometry(1.18, 2.0, 7), mLeaf1);
          c1.position.y = -0.5;
          const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.92, 1.7, 7), mLeaf2);
          c2.position.y = 0.55;
          const c3 = new THREE.Mesh(new THREE.ConeGeometry(0.58, 1.35, 7), mLeaf1);
          c3.position.y = 1.45;
          tree.add(trunk, c1, c2, c3);
          if (window.applyGlobalCelShading) {
            window.applyGlobalCelShading(tree, { outlineWidth: 0.015, addCreases: false });
          }
          const off = (i - (count - 1) * 0.5) * 0.6;
          tree.position.set(msg.px + off, msg.py, msg.pz);
          this.scene.add(tree);
          this.fallingTrees.push({
            type: { name: 'Douglas Fir', scale: 1.0, color: 0x166534 },
            mesh: tree,
            velocity: new THREE.Vector3(msg.vx + off * 0.6, msg.vy, msg.vz),
            spinX: 1.4 + (i - 0.5) * 0.35,
            spinZ: 0.9 + i * 0.25,
            wallHitCooldown: 0,
            runTime: 0,
            bundleSize: count,
            landed: false,
            life: 4.5,
            isRemoteVisual: true
          });
        }
      };

      this.mp.onRemoteTreeScored = (msg) => {
        if (this._showDropToast) {
          const tag = msg.isBullseye ? 'BULLSEYE' : 'DELIVERED';
          this._showDropToast(`${msg.pilotName || 'CREW'} ${tag} +$${(msg.points || 0).toLocaleString()}!`, msg.isBullseye ? 'bullseye' : 'good');
        }
        this._renderMpScoreboardHud();
      };

      this.mp.onRemoteVfx = (msg) => {
        if (!this.vfx || !msg) return;
        const p = new THREE.Vector3(msg.x || 0, msg.y || 0, msg.z || 0);
        if (msg.kind === 'sparks') {
          const norm = msg.nx !== undefined ? new THREE.Vector3(msg.nx, msg.ny, msg.nz) : null;
          this.vfx.spawnMetalSparks(p, norm, msg.intensity || 1.0);
        } else if (msg.kind === 'explosion') {
          if (this.world && this.world.spawnExplosion) this.world.spawnExplosion(p);
          else this.vfx.spawnCelExplosion(p, msg.intensity || 1.0);
        } else if (msg.kind === 'tree_impact') {
          this.vfx.spawnTreeImpact(p, msg.subKind || 'wall', msg.intensity || 1.0);
        }
      };

      this.mp.onShiftRtb = () => {
        if (this.wildfireMode) {
          this._wfMpWon = true;
          this._wfMpRtbTriggered = true;
          this.audio.playBullseye();
        }
        if (!this.shiftEndingRTB && !this.dayComplete) {
          this._triggerEndShiftRadio();
        }
      };

      this.mp.onShiftEnded = () => {
        if (!this.dayComplete) {
          this._finishWorkday();
        }
      };

      this.mp.onReturnToLobby = () => {
        if (document.pointerLockElement && document.exitPointerLock) {
          try { document.exitPointerLock(); } catch (_) {}
        }
        if (this.heli && this.heli.setMultiplayerBalanced) this.heli.setMultiplayerBalanced(false);
        this._exitCowDartsMode();
        this._exitCourseMode();
        if (this._exitMusicalPadsMode) this._exitMusicalPadsMode();
        this.treeThiefMode = false;
        this.thiefHolderId = null;
        this.towerStackMode = false;
        if (this.towerStack) this.towerStack.clear();
        this._teardownAllMinigames();
        if (this.elCrashBanner) this.elCrashBanner.classList.add('hidden');
        const fcBanner = document.getElementById('freecam-banner');
        if (fcBanner) fcBanner.classList.add('hidden');
        this.freeCamActive = false;
        const wfHud = document.getElementById('wildfire-hud');
        if (wfHud) wfHud.classList.add('hidden');
        const resModal = document.getElementById('mp-results-modal');
        if (resModal) resModal.classList.add('hidden');
        const sbHud = document.getElementById('mp-scoreboard-hud');
        if (sbHud) sbHud.classList.add('hidden');
        const fsPrompt = document.getElementById('fs-prompt-popup');
        if (fsPrompt) fsPrompt.classList.add('hidden');
        if (this.elCamHint) this.elCamHint.classList.add('hidden');
        if (this.audio) {
          if (this.audio.stopRadioVoice) this.audio.stopRadioVoice();
          if (this.audio.setMenuSilent) this.audio.setMenuSilent(true);
          this.audio.updateRotor(false, 0, false, false);
        }
        this.started = false;
        this.dayComplete = false;
        if (this.world && this.world.clearDeliveredVisuals) this.world.clearDeliveredVisuals();
        this.shiftEndingRTB = false;
        this.endShiftFading = false;
        this.paused = false;
        ['score-wrap', 'mfd-wrap', 'fuel-wrap'].forEach((id) => {
          const el = document.getElementById(id);
          if (el) el.classList.add('hidden');
        });
        overlay.classList.remove('hidden');
        showWaitingView();
        syncWaiting3DPreview();
      };

      const btnMpPauseHangar = document.getElementById('btn-mp-pause-hangar');
      if (btnMpPauseHangar) {
        btnMpPauseHangar.addEventListener('click', (e) => {
          e.stopPropagation();
          this.setPaused(false);
          if (this.mp && this.mp.active && this.mp.role === 'host') {
            this.mp.requestReturnToLobby();
          }
        });
      }

      const btnMpResRestart = document.getElementById('btn-mp-res-restart');
      if (btnMpResRestart) {
        btnMpResRestart.addEventListener('click', (e) => {
          e.stopPropagation();
          if (this.mp && this.mp.active && this.mp.role !== 'host') return;
          const resModal = document.getElementById('mp-results-modal');
          if (resModal) resModal.classList.add('hidden');
          if (this.mp && this.mp.active) this.mp.requestRestartShift();
        });
      }

      const btnMpResLobby = document.getElementById('btn-mp-res-lobby');
      if (btnMpResLobby) {
        btnMpResLobby.addEventListener('click', (e) => {
          e.stopPropagation();
          if (this.mp && this.mp.active && this.mp.role !== 'host') return;
          if (this.mp && this.mp.active) this.mp.requestReturnToLobby();
        });
      }

      this.mp.onSkipIntroCutscene = () => {
        this._skipActiveIntroCutscene(true);
      };
      const btnMpResQuit = document.getElementById('btn-mp-res-quit');
      if (btnMpResQuit) {
        btnMpResQuit.addEventListener('click', (e) => {
          e.stopPropagation();
          const resModal = document.getElementById('mp-results-modal');
          if (resModal) resModal.classList.add('hidden');
          const sbHud = document.getElementById('mp-scoreboard-hud');
          if (sbHud) sbHud.classList.add('hidden');
          if (chatWrap) chatWrap.classList.add('hidden');
          if (chatLog) chatLog.innerHTML = '';
          if (this.mp && this.mp.active) this.mp.leaveRoom();
          this._returnToMainMenu();
        });
      }

      this.mp.onStartShift = ({ mapSeed, mode, season, slotIdx, initialTurn, raceLaps }) => {
        stopWaiting3DPreview(false);
        overlay.classList.add('hidden');
        const p = getCurrentLocalPayload();

        // Apply Waiting Room aircraft & livery choice (with MP balanced stats — no helicopter buffs/skills!)
        this._mpBankCreditedThisShift = false;
        this.heliModel = p.heliId;
        if (this.heli) {
          if (this.heli.setMultiplayerBalanced) this.heli.setMultiplayerBalanced(true);
          this.heli.setLivery(p.heliId, p.liveryId, p.liveryUrl);
          this.heli.setModel(p.heliId);
        }
        this._syncFuelTruckForModel(p.heliId);

        // Hide title screen & launch cleanly into the synced seeded shift!
        if (this.audio) {
          this.audio.init();
          if (this.audio.stopTitleMusic) this.audio.stopTitleMusic();
          if (this.audio.stopRadioVoice) this.audio.stopRadioVoice();
          if (this.audio.setMenuSilent) this.audio.setMenuSilent(false);
        }
        if (this.elLoading) {
          this.elLoading.classList.add('fade-out', 'hidden');
          this.elLoading.style.display = 'none';
        }
        if (this.menuDroneGroup) this.menuDroneGroup.visible = false;
        ['score-wrap', 'mfd-wrap', 'fuel-wrap'].forEach((id) => {
          const el = document.getElementById(id);
          if (el) el.classList.remove('hidden');
        });

        this.started = true;
        this.paused = false;
        this.padOrbitActive = false;
        this.hangarActive = false;
        this.tutorialActive = false;
        this.tutorialPending = false;
        this.tutorialFrozen = false;
        this.tutorialModalOpen = false;
        this.introCutsceneActive = false;
        this.dayComplete = false;
        if (this.world && this.world.clearDeliveredVisuals) this.world.clearDeliveredVisuals();
        this.shiftEndingRTB = false;
        this.endShiftFading = false;
        this.dayElapsed = 0;
        this.lastClockStr = '';
        this.cameraEnabledOnce = false;

        const fsPrompt = document.getElementById('fs-prompt-popup');
        if (fsPrompt && !document.fullscreenElement) {
          fsPrompt.classList.remove('hidden');
          if (this.elCamHint) this.elCamHint.classList.add('hidden');
        } else if (this.elCamHint && document.pointerLockElement !== this.canvas && !this.gpConnected) {
          this.elCamHint.classList.remove('hidden');
        }

        this.mp.onRemoteTargetClaim = (treeId, fromId) => {
          if (!this.mp || !this.mp.active || !this.mp.inShift) return;
          if (!this.selectedTree || this.selectedTree.id !== treeId) return;
          // Tie-breaker: higher slotIdx yields and picks a different unclaimed tree!
          const remoteP = this.mp.players.get(fromId);
          const mySlot = this.mp.getLocalSlotIndex();
          const remoteSlot = remoteP ? remoteP.slotIdx : 0;
          if (remoteSlot < mySlot) {
            this._pickNextSelectedTree();
          }
        };

        this.mp.onRemoteTreeHooked = (treeId) => {
          if (!this.world || !this.world.trees) return;
          const t = this.world.trees.find((tr) => tr.id === treeId);
          if (t && !t.harvested) {
            this.world.harvestTree(t);
          }
          if (this.selectedTree && this.selectedTree.id === treeId) {
            this._pickNextSelectedTree();
          }
        };

        // Build exact same deterministic map for all players (Cow Darts, Team Wildfire, Firestorm, or Normal/Timber Rush!)
        if (mode === 'cow_darts' && this.cowDarts) {
          this._teardownAllMinigames();
          const wfHud = document.getElementById('wildfire-hud');
          if (wfHud) wfHud.classList.add('hidden');
          this.cowDartsMode = true;
          this.mp.clearCoopHelipads();
          if (this.world && this.world.mapGroup) this.world.mapGroup.visible = false;
          if (this.world && this.world.civilianFuelTruck) this.world.civilianFuelTruck.visible = false;
          if (this.world && this.world.militaryFuelTruck) this.world.militaryFuelTruck.visible = false;
          this.cowDarts.setActive(true);
          this._resetFlight();
          if (this.world) {
            this.world.setTargetTree(null);
            this.world.setTruckTargetVisible(false);
          }
          if (initialTurn) {
            this._handleCowDartsTurn(initialTurn);
          } else if (this._pendingCowDartsTurn) {
            const pt = this._pendingCowDartsTurn;
            this._pendingCowDartsTurn = null;
            this._handleCowDartsTurn(pt);
          } else if (this.mp.role === 'host') {
            this._advanceCowDartsTurn(0);
          }
          this._startMpIntroCutscene(
            'cow_darts',
            'cow_darts_intro',
            "Pilots, let's play some Cow Darts. You'll take turns picking up the cow and slinging it onto the dartboard. Get as close to the bullseye as you can to score points. Most points after three turns wins.",
            'COW DARTS — ROUND 1 LAUNCH!'
          );
        } else if (mode === 'team_wildfire' || mode === 'firestorm') {
          this._exitCowDartsMode();
          this._teardownAllMinigames();
          this.wildfireMode = true;
          this.wfBucketFill = 0;
          this.wfResultShown = false;
          this.wfWinDialoguePlayed = false;
          this.wfAwaitingLanding = false;
          this.wfAlertOpen = false;
          this._wfMpWon = null;
          this._wfMpRtbTriggered = false;
          this._wfMpSyncAccum = 0;
          this.wfDayProgress = 0.22 + ((mapSeed % 100) / 100) * 0.56;
          this.wfWaterDrops = [];
          this._wfSplashSoundAccum = 0;
          this._wfPourSoundAccum = 0;
          this._wfDouseTickAccum = 0;
          this._wfDropCountedThisFill = false;

          if (this._wfDropGroup) this.scene.remove(this._wfDropGroup);
          this._wfDropGroup = new THREE.Group();
          this.scene.add(this._wfDropGroup);

          if (this.elScoreWrap) this.elScoreWrap.classList.add('hidden');
          const wfHud = document.getElementById('wildfire-hud');
          if (wfHud) wfHud.classList.remove('hidden');

          this.world.enterWildfireMode({
            seed: mapSeed,
            mpMode: mode,
            playerCount: this.mp.players.size
          });
          this._buildTopoMapCanvas();
          this.mp.syncCoopHelipads(this.mp.players.size, getTerrainHeight);
          this._resetFlight();

          if (this.heli) {
            const pad = this.mp.getCoopPadForSlot(slotIdx);
            if (pad) {
              this.heli.position.set(pad.x, pad.y + 1.24, pad.z);
              this.heli.hookPos.set(pad.x, pad.y + 0.35, pad.z);
            }
          }
          if (this.heli) {
            this.heli.setBambiBucketMode(true);
            this.heli.setBambiBucketFill(0);
            this.heli.fuel = 100;
            this.heli.fuelEmpty = false;
            this.heli.deployRope();
          }
          this._syncWildfireHud(false, false);

          this.mp.onWildfireDouse = (msg) => {
            if (!this.wildfireMode || !this.world) return;
            const gY = this._getGroundSurfaceHeight(msg.x, msg.z);
            const res = this.world.douseWildfireArea(msg.x, msg.z, msg.radius || 22, msg.power || 0.55);
            this.world.spawnBurst(
              new THREE.Vector3(msg.x, gY + 2.2, msg.z),
              res.extinguished > 0 ? 0xf8fafc : 0x7dd3fc,
              res.extinguished > 0 ? 14 : 8
            );
            if (this.mp.role === 'host' && res.extinguished > 0) {
              const p = this.mp.players.get(msg.from);
              if (p) {
                p.trees = (p.trees || 0) + res.extinguished;
                p.score = (p.score || 0) + res.extinguished;
              }
              this._renderMpScoreboardHud();
              const snap = this.world.getWildfireSyncSnapshot();
              if (snap) this.mp.sendWildfireSync(snap.states, snap.status);
            }
          };

          this.mp.onWildfireSync = (msg) => {
            if (!this.wildfireMode || !this.world || this.mp.role === 'host') return;
            this.world.applyWildfireSyncSnapshot(msg.states, msg.status);
            this._syncWildfireHud(false, false);
            this._renderMpScoreboardHud();
          };

          this.mp.onWildfireEnd = (msg) => {
            if (!this.wildfireMode) return;
            this._handleMpWildfireEnd(Boolean(msg.won));
          };

          if (mode === 'team_wildfire') {
            this._startMpIntroCutscene(
              'team_wildfire',
              'team_wildfire_intro',
              'Pilots, listen close. The orchard is on fire. You need to identify which way the wind is blowing, and which trees are likely to spread to the next. Work as a team to contain the spread of the fire, and then extinguish the remainder of it. Good luck.',
              'TEAM WILDFIRE — CONTAIN THE SPREAD!'
            );
          } else {
            this._startMpIntroCutscene(
              'firestorm',
              'firestorm_intro',
              'Pilots, the entire orchard is on fire. I need you to grab a bucket and some water and put out as many fires as you can. There will be a special reward for the pilot who puts out the most fires. Good luck.',
              'FIRESTORM — DOUSE THE MOST TREES TO WIN!'
            );
          }
        } else if (mode === 'time_trial' || mode === 'race') {
          this._exitCowDartsMode();
          this.treeThiefMode = false;
          this._teardownAllMinigames();
          const wfHud = document.getElementById('wildfire-hud');
          if (wfHud) wfHud.classList.add('hidden');
          this._startCourseMode(mode, {
            raceLaps: raceLaps || this.mp.raceLaps || 3,
            initialTurn,
            slotIdx
          });
        } else if (mode === 'tree_thief') {
          this._exitCowDartsMode();
          this._exitCourseMode();
          this._teardownAllMinigames();
          const wfHud = document.getElementById('wildfire-hud');
          if (wfHud) wfHud.classList.add('hidden');
          this._startTreeThiefMode({ mapSeed, season, slotIdx });
        } else if (mode === 'storm_coop') {
          this._exitCowDartsMode();
          this._exitCourseMode();
          this._teardownAllMinigames();
          const wfHud = document.getElementById('wildfire-hud');
          if (wfHud) wfHud.classList.add('hidden');
          this._startStormCoopMode({ mapSeed, slotIdx });
        } else if (mode === 'team_cropdust' || mode === 'dust_devil') {
          this._exitCowDartsMode();
          this._exitCourseMode();
          this._teardownAllMinigames();
          const wfHud = document.getElementById('wildfire-hud');
          if (wfHud) wfHud.classList.add('hidden');
          this._startMpCropDustMode({ mode, mapSeed, slotIdx });
        } else if (mode === 'tower_stack') {
          this._exitCowDartsMode();
          this._exitCourseMode();
          this._teardownAllMinigames();
          const wfHud = document.getElementById('wildfire-hud');
          if (wfHud) wfHud.classList.add('hidden');
          this._startTowerStackMode({ slotIdx });
        } else if (mode === 'musical_pads') {
          this._exitCowDartsMode();
          this._exitCourseMode();
          this._teardownAllMinigames();
          const wfHud = document.getElementById('wildfire-hud');
          if (wfHud) wfHud.classList.add('hidden');
          this._startMusicalPadsMode({ slotIdx, extraLives: this.mp.extraLives || 0 });
        } else {
          this._exitCowDartsMode();
          this._exitCourseMode();
          this.treeThiefMode = false;
          this.thiefHolderId = null;
          this._teardownAllMinigames();
          const wfHud = document.getElementById('wildfire-hud');
          if (wfHud) wfHud.classList.add('hidden');
          if (this.world && this.world.regenerateMap) {
            this.world.regenerateMap({
              seed: mapSeed,
              season: season || 'autumn',
              wildfireMode: mode === 'wildfire',
              stormMode: mode === 'supply'
            });
            this._buildTopoMapCanvas();
          }

          // Spawn dedicated ground helipads for all multiplayer pilots (Slots 0..3) so the Fuel Truck stays clear!
          this.mp.syncCoopHelipads(this.mp.players.size, getTerrainHeight);

          this._resetFlight();

          // Position every pilot (including Host Slot 0) cleanly centered on their own dedicated helipad!
          if (this.heli) {
            const pad = this.mp.getCoopPadForSlot(slotIdx);
            if (pad) {
              this.heli.position.set(pad.x, pad.y + 1.24, pad.z);
              this.heli.hookPos.set(pad.x, pad.y + 0.35, pad.z);
            }
          }

          if (mode === 'normal') {
            this._startMpIntroCutscene(
              'team_harvest',
              'team_harvest_intro',
              "Pilots, welcome to Team Harvest. Work together to earn as much money as you can harvesting the trees. You'll be paid how much you earn individually as well as a team bonus based on your total earnings. Good luck.",
              'TEAM HARVEST — SHIFT LIVE!'
            );
          } else if (mode === 'timber_rush') {
            this._startMpIntroCutscene(
              'timber_rush',
              'timber_rush_intro',
              'Pilots, welcome to Timber Rush. This plays just like your normal shift. However, each pilot is pitted against each other to see who can earn the most money during your shift. Good luck.',
              'TIMBER RUSH — SHIFT LIVE!'
            );
          }
        }

        const resModal = document.getElementById('mp-results-modal');
        if (resModal) resModal.classList.add('hidden');
        this._renderMpScoreboardHud();
        bumpChatVisibility(false);

        if (this._showDropToast) {
          const modeLabels = {
            normal: 'TEAM HARVEST (CO-OP)',
            timber_rush: 'TIMBER RUSH (VS. MODE)',
            cow_darts: 'COW DARTS (3 ROUNDS VS)',
            team_wildfire: 'TEAM WILDFIRE (CO-OP)',
            firestorm: 'FIRESTORM (VS. MODE)',
            time_trial: 'OBSTACLE TIME TRIAL (3 RUNS VS)',
            race: `OBSTACLE RACE (${raceLaps || this.mp.raceLaps || 3} LAPS)`,
            tree_thief: 'TREE THIEF (FIRST TO 5)',
            storm_coop: 'STORM SUPPLY CONVOY (CO-OP)',
            team_cropdust: 'TEAM CROP DUST (CO-OP)',
            dust_devil: 'DUST DEVIL (VS. RACE)',
            tower_stack: 'PRECISION TOWER STACK (3 MIN VS)',
            musical_pads: `MUSICAL HELIPADS (${(this.mp.extraLives || 0) + 1} ${(this.mp.extraLives || 0) === 0 ? 'LIFE' : 'LIVES'})`
          };
          this._showDropToast(`${modeLabels[mode] || 'MULTIPLAYER SHIFT'} · WO #${this.mp.roomCode}`, 'bullseye');
        }
      };
    }

    _exitCowDartsMode() {
      this.cowDartsMode = false;
      this.cowDartsSolo = false;
      this.cdPhase = 'idle';
      this.cdActivePlayerId = null;
      if (this._cdNextTurnTimer) {
        clearTimeout(this._cdNextTurnTimer);
        this._cdNextTurnTimer = null;
      }
      if (this._cdNfzResetTimer) {
        clearTimeout(this._cdNfzResetTimer);
        this._cdNfzResetTimer = null;
      }
      if (this.cowDarts) this.cowDarts.setActive(false);
      if (this.heli && this.heli.root) this.heli.root.visible = true;
      if (this.world && this.world.mapGroup) this.world.mapGroup.visible = true;
      if (this.world) {
        if (this.world.civilianFuelTruck) this.world.civilianFuelTruck.visible = !this.world.isMilitaryFuelTruck;
        if (this.world.militaryFuelTruck) this.world.militaryFuelTruck.visible = Boolean(this.world.isMilitaryFuelTruck);
      }
      const cdHud = document.getElementById('cow-darts-hud');
      if (cdHud) cdHud.classList.add('hidden');
      const cdBan = document.getElementById('cow-darts-score-banner');
      if (cdBan) cdBan.classList.add('hidden');
      if (this.world && this.world.skyDome) this.world.skyDome.position.set(0, 0, 0);
    }

    _formatCourseTime(ms) {
      if (!ms || ms <= 0 || !Number.isFinite(ms)) return '--:--.--';
      const totalCentis = Math.round(ms / 10);
      const centis = totalCentis % 100;
      const totalSecs = Math.floor(totalCentis / 100);
      const secs = totalSecs % 60;
      const mins = Math.floor(totalSecs / 60);
      return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(centis).padStart(2, '0')}`;
    }

    _exitCourseMode() {
      this.courseMode = null;
      this.coursePhase = 'idle';
      this.courseActivePlayerId = null;
      if (this._courseNextTurnTimer) {
        clearTimeout(this._courseNextTurnTimer);
        this._courseNextTurnTimer = null;
      }
      if (this._courseRespawnTimer) {
        clearTimeout(this._courseRespawnTimer);
        this._courseRespawnTimer = null;
      }
      if (this._courseBannerTimer) {
        clearTimeout(this._courseBannerTimer);
        this._courseBannerTimer = null;
      }
      if (this.course) this.course.setActive(false);
      if (this.heli && this.heli.root) this.heli.root.visible = true;
      const cHud = document.getElementById('course-hud');
      if (cHud) cHud.classList.add('hidden');
      const cBanner = document.getElementById('course-banner');
      if (cBanner) cBanner.classList.add('hidden');
    }

    _startCourseMode(mode, opts = {}) {
      if (!this.course && typeof window.ObstacleCourse !== 'undefined') {
        this.course = new window.ObstacleCourse(this.scene, getTerrainHeight);
      }
      if (!this.towerStack && typeof window.TowerStackArena !== 'undefined') {
        this.towerStack = new window.TowerStackArena(this.scene, getTerrainHeight);
      }
      this.towerStackMode = false;
      this.towerTimerSec = 180;
      // Take any mid-fall Tower Stack crates out of the scene before forgetting them
      for (const fc of this.fallingTowerCrates || []) {
        if (fc && fc.mesh && fc.mesh.parent) fc.mesh.parent.remove(fc.mesh);
      }
      this.fallingTowerCrates = [];
      if (!this.course) return;

      const isMp = Boolean(mode === 'time_trial' || mode === 'race');
      if (!isMp) {
        this._teardownAllMinigames();
        this.paused = false;
        this.started = true;
        this.dayComplete = false;
        if (this.world && this.world.clearDeliveredVisuals) this.world.clearDeliveredVisuals();
        this.padOrbitActive = false;
        this.hangarActive = false;
        this.tutorialActive = false;
        this.tutorialPending = false;
        this.tutorialModalOpen = false;
        this.tutorialFrozen = false;
        this.introCutsceneActive = false;
        if (this.elPauseMenu) this.elPauseMenu.classList.add('hidden');
        if (this.elLoading) this.elLoading.classList.add('fade-out');
        if (this.elMfdWrap) this.elMfdWrap.classList.remove('hidden');
        if (this.elFuelWrap) this.elFuelWrap.classList.remove('hidden');
        if (this.audio) {
          this.audio.init();
          if (this.audio.stopTitleMusic) this.audio.stopTitleMusic(350);
          if (this.audio.stopRadioVoice) this.audio.stopRadioVoice();
          if (this.audio.setMenuSilent) this.audio.setMenuSilent(false);
        }
      }

      this._exitCourseMode();
      this.courseMode = mode; // 'sp_time_trial' | 'time_trial' | 'race'
      this.courseGateIdx = 0;
      this.courseLastPassedGate = -1;
      this.courseGatesPassedInLap = 0;
      this.courseStartedLap = false;
      this.courseLap = 1;
      this.courseTotalLaps = mode === 'race' ? Math.max(1, Number(opts.raceLaps) || 3) : 1;
      this.courseLapStartSec = performance.now() / 1000;
      this.courseRaceStartSec = this.courseLapStartSec;
      this.courseBestLapMs = 0;
      this.courseTotalTimeMs = 0;
      this.courseRound = 1;
      this.courseTurnIdx = 0;
      this.courseActivePlayerId = null;
      this._courseProgAccum = 0;
      this._courseCutsceneAngle = 0;

      // Fixed non-procedural normal tree-harvest map (exact same layout every run!)
      if (this.world && this.world.regenerateMap) {
        this.world.regenerateMap({
          seed: window.ObstacleCourse.COURSE_SEED,
          season: 'summer',
          shape: 'round',
          wildfireMode: false,
          stormMode: false
        });
        this.world.setTargetTree(null);
        this.world.setTruckTargetVisible(false);
        this._buildTopoMapCanvas();
      }
      this.selectedTree = null;
      this.activeTeam = null;
      const tgtEl = document.getElementById('hud-tgt-marker');
      if (tgtEl) tgtEl.classList.add('hidden');

      // Build & show the FPV obstacle course + glowing translucent flight ribbon!
      this.course.build();
      this.course.setActive(true);
      this.course.setActiveGate(0);

      if (this.elScoreWrap) this.elScoreWrap.classList.add('hidden');
      const cHud = document.getElementById('course-hud');
      if (cHud) cHud.classList.remove('hidden');

      if (isMp && this.mp) {
        this.mp.syncCoopHelipads(this.mp.players.size, getTerrainHeight);
      }
      this._resetFlight();
      if (this.heli) {
        this.heli.setBambiBucketMode(false);
        this.heli.fuel = 100;
        this.heli.fuelEmpty = false;
      }
      if (this.elFuelWrap) this.elFuelWrap.classList.add('hidden');

      const slotIdx = isMp ? (opts.slotIdx !== undefined ? opts.slotIdx : this.mp.getLocalSlotIndex()) : 0;
      if (isMp && mode === 'race' && this.heli) {
        const pad = this.mp.getCoopPadForSlot(slotIdx);
        if (pad) {
          this.heli.position.set(pad.x, pad.y + 1.24, pad.z);
          this.heli.hookPos.set(pad.x, pad.y + 0.35, pad.z);
        }
      }

      if (mode === 'race') {
        // Simultaneous 3-2-1-GO launch!
        this.coursePhase = 'countdown';
        this.courseCountdown = 3.2;
        this._wireMpCourseCallbacks();
        this._syncCourseHud();
        this._startMpIntroCutscene(
          'course_race',
          'course_race_intro',
          "Pilots, it's race day. Fly through the obstacle course as fast as you can. The first pilot to complete all of the laps is the winner.",
          'RACE DAY — GET READY FOR LAUNCH!'
        );
      } else if (mode === 'time_trial' && this.mp) {
        this.coursePhase = 'flying';
        this._wireMpCourseCallbacks();
        if (opts.initialTurn) {
          this._handleTimeTrialTurn(opts.initialTurn);
        } else if (this.mp.role === 'host') {
          this._advanceTimeTrialTurn(0);
        }
        this._startMpIntroCutscene(
          'course_time_trial',
          'course_time_trial_intro',
          'Do you feel the need for speed? This obstacle course will test your skill. Fly through the rings as fast as possible to log your best time.',
          'TIME TRIAL — FLY THROUGH THE RINGS!'
        );
      } else {
        // Single-Player Debug Time Trial!
        this.coursePhase = 'flying';
        this.courseLapStartSec = performance.now() / 1000;
        this._syncCourseHud();
        this._startMpIntroCutscene(
          'course_time_trial',
          'course_time_trial_intro',
          'Do you feel the need for speed? This obstacle course will test your skill. Fly through the rings as fast as possible to log your best time.',
          'TIME TRIAL — FLY THROUGH THE RINGS!'
        );
      }
    }

    _wireMpCourseCallbacks() {
      if (!this.mp) return;
      this.mp.onTimeTrialTurn = (pkt) => {
        if (this.courseMode !== 'time_trial') return;
        this._handleTimeTrialTurn(pkt);
      };
      this.mp.onTimeTrialFinish = (pkt) => {
        if (this.courseMode !== 'time_trial') return;
        this._handleTimeTrialFinish(pkt);
      };
      this.mp.onRaceProgress = () => {
        if (this.courseMode !== 'race') return;
        this._renderMpScoreboardHud();
        if (this.mp.role === 'host' && !this.dayComplete) {
          const activeRacers = Array.from(this.mp.players.values()).filter((p) => !p.waitingForNextMatch);
          const allDone = activeRacers.length > 0 && activeRacers.every((p) => Boolean(p.finishedRace));
          if (allDone) {
            this._finishWorkday();
          }
        }
      };
    }

    _handleTimeTrialTurn(pkt) {
      if (!this.courseMode || !this.mp) return;
      if (this._courseNextTurnTimer) {
        clearTimeout(this._courseNextTurnTimer);
        this._courseNextTurnTimer = null;
      }
      this.courseTurnIdx = pkt.turnIdx || 0;
      this.courseRound = pkt.round || 1;
      this.courseActivePlayerId = pkt.activeId;
      this.coursePhase = 'flying';
      this.courseGateIdx = 0;
      this.courseLastPassedGate = -1;
      this.courseGatesPassedInLap = 0;
      this.courseStartedLap = false;
      this.courseLapStartSec = performance.now() / 1000;
      if (this.course) {
        this.course.setActiveGate(0);
        this.course.hasPrevPos = false;
      }
      const cBanner = document.getElementById('course-banner');
      if (cBanner) cBanner.classList.add('hidden');

      const isMe = this.courseActivePlayerId === this.mp.localId;
      if (this.heli && this.heli.root) {
        this.heli.root.visible = isMe;
      }
      if (isMe) {
        this._resetFlight();
        if (this.heli) {
          this.heli.fuel = 100;
          this.heli.fuelEmpty = false;
        }
        this._showDropToast(`YOUR RUN (${this.courseRound}/3) · FLY THROUGH START GATE!`, 'bullseye');
      } else {
        const ap = this.mp.players.get(this.courseActivePlayerId);
        this._showDropToast(`SPECTATING ${ap ? ap.name : 'PILOT'} · RUN ${this.courseRound}/3`, 'good');
      }
      this._syncCourseHud();
      this._renderMpScoreboardHud();
    }

    _advanceTimeTrialTurn(nextTurnIdx) {
      if (!this.mp || this.mp.role !== 'host' || this.courseMode !== 'time_trial') return;
      const ordered = Array.from(this.mp.players.values())
        .filter((p) => !p.waitingForNextMatch)
        .sort((a, b) => (a.slotIdx || 0) - (b.slotIdx || 0));
      const totalTurns = ordered.length * 3; // 3 runs per pilot!
      if (ordered.length === 0 || nextTurnIdx >= totalTurns) {
        this._finishWorkday();
        return;
      }
      const round = Math.floor(nextTurnIdx / ordered.length) + 1;
      const active = ordered[nextTurnIdx % ordered.length];
      this.mp.sendTimeTrialTurn(nextTurnIdx, round, active.id);
    }

    _handleTimeTrialFinish(pkt) {
      if (this.courseMode !== 'time_trial') return;
      this.coursePhase = 'cutscene';
      this._courseCutsceneAngle = 0;
      this.audio.playBullseye();
      // Park the finished pilot cleanly back on their helipad so they don't sit frozen in the Finish Gate!
      if (this.mp && pkt.pilotId === this.mp.localId && this.heli) {
        this.heli.reset(HELI_START_POS.clone(), Math.PI / 2);
        this.heli.onGround = true;
        this.heli.velocity.set(0, 0, 0);
      }

      const cBanner = document.getElementById('course-banner');
      const elLbl = document.getElementById('course-bn-label');
      const elTime = document.getElementById('course-bn-time');
      const elMeta = document.getElementById('course-bn-meta');
      const isNewBest = pkt.runTimeMs <= pkt.bestLapMs;
      if (elLbl) elLbl.textContent = isNewBest ? 'NEW BEST RUN!' : 'RUN COMPLETE!';
      if (elTime) elTime.textContent = this._formatCourseTime(pkt.runTimeMs);
      if (elMeta) elMeta.textContent = `${pkt.pilotName || 'Pilot'} · Best: ${this._formatCourseTime(pkt.bestLapMs)}`;
      if (cBanner) cBanner.classList.remove('hidden');

      this._renderMpScoreboardHud();
      if (this.mp && this.mp.role === 'host') {
        if (this._courseNextTurnTimer) clearTimeout(this._courseNextTurnTimer);
        this._courseNextTurnTimer = setTimeout(() => {
          this._courseNextTurnTimer = null;
          if (this.courseMode === 'time_trial' && this.mp && this.mp.inShift) {
            this._advanceTimeTrialTurn(this.courseTurnIdx + 1);
          }
        }, 3500);
      }
    }

    _respawnAtLastCourseRing() {
      if (!this.courseMode || !this.heli) return;
      if (this._courseRespawnTimer) {
        clearTimeout(this._courseRespawnTimer);
        this._courseRespawnTimer = null;
      }
      const slotIdx = (this.mp && this.mp.active && this.mp.inShift) ? this.mp.getLocalSlotIndex() : 0;
      const tf = this.course ? this.course.getRespawnTransform(this.courseLastPassedGate, slotIdx) : null;
      this._courseRespawnGrace = 2.0; // Brief 2s mid-air spawn protection so racers never spawn-kill each other!
      if (tf) {
        this.heli.reset(tf.pos, tf.yaw);
        this.heli.onGround = false;
        this.heli.velocity.set(0, 0, 0);
        this.camWorldYaw = tf.yaw;
        this.camYawOffset = 0;
        this.camPitchOffset = 0;
        this._showDropToast(`RESET TO RING ${this.courseLastPassedGate + 1}`, 'good');
      } else {
        let spawnPos = HELI_START_POS.clone();
        if (this.mp && this.mp.active && this.mp.inShift && this.courseMode === 'race') {
          const slotIdx = this.mp.getLocalSlotIndex();
          const pad = this.mp.getCoopPadForSlot(slotIdx);
          if (pad) spawnPos = new THREE.Vector3(pad.x, pad.y + 1.24, pad.z);
        }
        this.heli.reset(spawnPos, Math.PI / 2);
        this._showDropToast('RESET TO START PAD', 'good');
      }
      this.heli.fuel = 100;
      this.heli.fuelEmpty = false;
      this.kidAirborne = Boolean(tf);
      this._crashEndScheduled = false;
      this.shiftCrashed = false;
      this.overtimeActive = false;
      this.overtimeUsedThisShift = false;
      this.overtimeElapsed = 0;
      this.shiftEndedEarly = false;
      if (this.world) this.world.overtimeNightMode = false;
      if (this.elCrashBanner) this.elCrashBanner.classList.add('hidden');
      if (this.course) this.course.hasPrevPos = false;
    }

    _syncCourseHud() {
      const elMode = document.getElementById('course-hud-mode');
      const elGate = document.getElementById('course-hud-gate');
      const elTimer = document.getElementById('course-hud-timer');
      const elBest = document.getElementById('course-hud-best');
      const totalGates = this.course ? this.course.getGateCount() : 16;
      const nowSec = performance.now() / 1000;

      if (elMode) {
        if (this.courseMode === 'sp_time_trial') {
          elMode.textContent = 'SOLO TIME TRIAL';
          elMode.classList.remove('spectate');
        } else if (this.courseMode === 'time_trial') {
          const isMe = this.mp && this.courseActivePlayerId === this.mp.localId;
          const ap = this.mp && this.mp.players.get(this.courseActivePlayerId);
          elMode.textContent = isMe
            ? `YOUR RUN · ${this.courseRound}/3`
            : `SPECTATING ${ap ? ap.name.toUpperCase() : 'PILOT'} · ${this.courseRound}/3`;
          elMode.classList.toggle('spectate', !isMe);
        } else if (this.courseMode === 'race') {
          let posStr = '';
          if (this.mp) {
            const ranked = this.mp.getRankedStandings();
            const idx = ranked.findIndex((p) => p.id === this.mp.localId);
            const ord = ['1ST', '2ND', '3RD', '4TH'][idx] || `${idx + 1}TH`;
            posStr = ` · ${ord}`;
          }
          elMode.textContent = `RACE · LAP ${Math.min(this.courseLap, this.courseTotalLaps)}/${this.courseTotalLaps}${posStr}`;
          elMode.classList.toggle('spectate', this.coursePhase === 'finished');
        }
      }
      if (elGate) {
        elGate.textContent = `GATE ${this.courseGateIdx + 1} / ${totalGates}`;
      }
      if (elTimer) {
        const elapsedMs =
          this.coursePhase === 'countdown'
            ? 0
            : this.coursePhase === 'finished'
              ? this.courseTotalTimeMs
              : Math.max(0, (nowSec - this.courseLapStartSec) * 1000);
        elTimer.textContent = this._formatCourseTime(elapsedMs);
      }
      if (elBest) {
        elBest.textContent = `BEST ${this._formatCourseTime(this.courseBestLapMs)}`;
      }
    }

    _updateCourseGameplay(dt, timeSec) {
      if (!this.courseMode || !this.course) return;
      if (this._courseRespawnGrace > 0) this._courseRespawnGrace = Math.max(0, this._courseRespawnGrace - dt);
      this.course.update(dt, timeSec);

      // 1. Race 3-2-1-GO Countdown
      if (this.coursePhase === 'countdown') {
        const prevCeil = Math.ceil(this.courseCountdown);
        this.courseCountdown = Math.max(0, this.courseCountdown - dt);
        const curCeil = Math.ceil(this.courseCountdown);
        const cBanner = document.getElementById('course-banner');
        const elLbl = document.getElementById('course-bn-label');
        const elTime = document.getElementById('course-bn-time');
        const elMeta = document.getElementById('course-bn-meta');
        if (curCeil > 0) {
          if (curCeil !== prevCeil) this.audio.playHarvestPop();
          if (elLbl) elLbl.textContent = `RACE STARTS IN ${curCeil}`;
          if (elTime) elTime.textContent = String(curCeil);
          if (elMeta) elMeta.textContent = `${this.courseTotalLaps} LAP${this.courseTotalLaps > 1 ? 'S' : ''} · FOLLOW THE GLOWING RIBBON!`;
          if (cBanner) cBanner.classList.remove('hidden');
        } else {
          this.coursePhase = 'flying';
          this.courseLapStartSec = performance.now() / 1000;
          this.courseRaceStartSec = this.courseLapStartSec;
          this.audio.playChaChing();
          if (elLbl) elLbl.textContent = 'GO! GO! GO!';
          if (elTime) elTime.textContent = 'FLY!';
          if (elMeta) elMeta.textContent = 'Thread every ring along the flight path!';
          if (this._courseBannerTimer) clearTimeout(this._courseBannerTimer);
          this._courseBannerTimer = setTimeout(() => {
            const b = document.getElementById('course-banner');
            if (b && this.coursePhase === 'flying') b.classList.add('hidden');
          }, 950);
        }
        this._syncCourseHud();
        return;
      }

      // 2. Cutscene or Spectator or Finished
      const isMyTurn =
        this.courseMode === 'sp_time_trial' ||
        this.courseMode === 'race' ||
        (this.mp && this.courseActivePlayerId === this.mp.localId);

      if (this.coursePhase !== 'flying' || !isMyTurn) {
        this._syncCourseHud();
        return;
      }

      // 3. Pylon Pole & Ring Rim Collision Check -> reset to last ring!
      if (this.heli && !this.heli.crashed && this.course.checkObstacleCollision) {
        const hit = this.course.checkObstacleCollision(this.heli.position, 1.75);
        if (hit && hit.hit) {
          this._triggerExplosion(hit.reason || 'OBSTACLE STRIKE!');
          return;
        }
      }

      // 4. Gate Pass Detection
      if (this.heli && !this.heli.crashed && this.course.checkGatePass(this.heli.position)) {
        const totalGates = this.course.getGateCount();
        const nowSec = performance.now() / 1000;
        const passedIdx = this.courseGateIdx;
        this.courseLastPassedGate = passedIdx;

        // Did we complete a full lap by crossing Gate 0 after passing all 16 gates?
        if (passedIdx === 0 && this.courseStartedLap && this.courseGatesPassedInLap >= totalGates) {
          const lapMs = Math.max(100, (nowSec - this.courseLapStartSec) * 1000);
          if (!this.courseBestLapMs || lapMs < this.courseBestLapMs) {
            this.courseBestLapMs = Math.round(lapMs);
          }

          if (this.courseMode === 'sp_time_trial') {
            this.audio.playBullseye();
            this.courseLapStartSec = nowSec;
            this.courseGatesPassedInLap = 1;
            this.courseGateIdx = 1;
            this.course.setActiveGate(1);
            const cBanner = document.getElementById('course-banner');
            const elLbl = document.getElementById('course-bn-label');
            const elTime = document.getElementById('course-bn-time');
            const elMeta = document.getElementById('course-bn-meta');
            if (elLbl) elLbl.textContent = lapMs <= this.courseBestLapMs ? 'NEW BEST LAP!' : 'LAP COMPLETE!';
            if (elTime) elTime.textContent = this._formatCourseTime(lapMs);
            if (elMeta) elMeta.textContent = `Keep flying to beat your best (${this._formatCourseTime(this.courseBestLapMs)})!`;
            if (cBanner) cBanner.classList.remove('hidden');
            if (this._courseBannerTimer) clearTimeout(this._courseBannerTimer);
            this._courseBannerTimer = setTimeout(() => {
              const b = document.getElementById('course-banner');
              if (b && this.courseMode === 'sp_time_trial') b.classList.add('hidden');
            }, 2600);
          } else if (this.courseMode === 'time_trial' && this.mp) {
            const me = this.mp.players.get(this.mp.localId);
            this.mp.sendTimeTrialFinish(this.mp.localId, me ? me.name : 'Pilot', lapMs);
          } else if (this.courseMode === 'race' && this.mp) {
            if (this.courseLap >= this.courseTotalLaps) {
              this.coursePhase = 'finished';
              this.courseTotalTimeMs = Math.round((nowSec - this.courseRaceStartSec) * 1000);
              const prog = this.courseTotalLaps * 100 + totalGates + 1;
              this.mp.sendRaceProgress(this.courseLap, totalGates, prog, this.courseBestLapMs, this.courseTotalTimeMs, true);
              this.audio.playBullseye();
              // Move finished racer's helicopter cleanly back to their landing pad so they clear the Finish Gate!
              const slotIdx = this.mp.getLocalSlotIndex();
              let padPos = HELI_START_POS.clone();
              const pad = this.mp.getCoopPadForSlot(slotIdx);
              if (pad) padPos = new THREE.Vector3(pad.x, pad.y + 1.24, pad.z);
              if (this.heli) {
                this.heli.reset(padPos, Math.PI / 2);
                this.heli.onGround = true;
                this.heli.velocity.set(0, 0, 0);
              }
              const cBanner = document.getElementById('course-banner');
              const elLbl = document.getElementById('course-bn-label');
              const elTime = document.getElementById('course-bn-time');
              const elMeta = document.getElementById('course-bn-meta');
              if (elLbl) elLbl.textContent = 'RACE FINISHED!';
              if (elTime) elTime.textContent = this._formatCourseTime(this.courseTotalTimeMs);
              if (elMeta) elMeta.textContent = `Best Lap: ${this._formatCourseTime(this.courseBestLapMs)} · Spectating (drag/stick to orbit, scroll/LT-RT to zoom)`;
              if (cBanner) cBanner.classList.remove('hidden');
              if (this._courseBannerTimer) clearTimeout(this._courseBannerTimer);
              this._courseBannerTimer = setTimeout(() => {
                const b = document.getElementById('course-banner');
                if (b && this.coursePhase === 'finished') b.classList.add('hidden');
              }, 3000);
            } else {
              this.courseLap += 1;
              this.courseLapStartSec = nowSec;
              this.courseGatesPassedInLap = 1;
              this.courseGateIdx = 1;
              this.course.setActiveGate(1);
              this.audio.playChaChing();
              this._showDropToast(`LAP ${this.courseLap} / ${this.courseTotalLaps} · LAST LAP ${this._formatCourseTime(lapMs)}`, 'bullseye');
              const prog = (this.courseLap - 1) * 100 + 1;
              this.mp.sendRaceProgress(this.courseLap, 1, prog, this.courseBestLapMs, 0, false);
            }
          }
        } else {
          if (!this.courseStartedLap && passedIdx === 0) {
            this.courseStartedLap = true;
            if (this.courseMode !== 'race') this.courseLapStartSec = nowSec;
          }
          this.courseGatesPassedInLap += 1;
          this.courseGateIdx = (passedIdx + 1) % totalGates;
          this.course.setActiveGate(this.courseGateIdx);
          this.audio.playHarvestPop();
          if (this.courseMode === 'race' && this.mp) {
            const prog = (this.courseLap - 1) * 100 + this.courseGatesPassedInLap;
            this.mp.sendRaceProgress(this.courseLap, this.courseGatesPassedInLap, prog, this.courseBestLapMs, 0, false);
          }
        }
      }

      if (this.courseMode === 'race' && this.mp && this.heli) {
        this._courseProgAccum = (this._courseProgAccum || 0) + dt;
        if (this._courseProgAccum >= 0.45) {
          this._courseProgAccum = 0;
          const ag = this.course.getActiveGate();
          const dist = ag ? this.heli.position.distanceTo(ag.center) : 100;
          const frac = Math.max(0, Math.min(0.95, 1 - dist / 180));
          const prog = (this.courseLap - 1) * 100 + this.courseGatesPassedInLap + frac;
          this.mp.sendRaceProgress(this.courseLap, this.courseGatesPassedInLap, prog, this.courseBestLapMs, 0, false);
        }
      }

      this._syncCourseHud();
    }

    _startTreeThiefMode({ mapSeed, season, slotIdx }) {
      this.treeThiefMode = true;
      this.thiefHolderId = null;
      this.thiefTreeId = null;
      this._thiefStealCooldown = 0;
      this._thiefBounceCooldown = 0;
      this._thiefPickupCooldown = 0;
      this._clearThiefLooseTree();
      this._thiefUsedTreeIds = new Set();

      if (this.world && this.world.regenerateMap) {
        this.world.regenerateMap({
          seed: mapSeed,
          season: season || 'autumn',
          wildfireMode: false,
          stormMode: false
        });
        this._buildTopoMapCanvas();
      }

      this.mp.syncCoopHelipads(this.mp.players.size, getTerrainHeight);
      this._resetFlight();
      if (this.heli) {
        const pad = this.mp.getCoopPadForSlot(slotIdx);
        if (pad) {
          this.heli.position.set(pad.x, pad.y + 1.24, pad.z);
          this.heli.hookPos.set(pad.x, pad.y + 0.35, pad.z);
        }
      }
      if (this.heli) {
        this.heli.setBambiBucketMode(false);
        this.heli.fuel = 100;
        this.heli.fuelEmpty = false;
      }
      if (this.elFuelWrap) this.elFuelWrap.classList.add('hidden');

      // Pick the initial single shared tree (deterministic across all peers: closest to center of orchard!)
      const trees = (this.world && this.world.trees) || [];
      let initTree = null;
      let bestCenterD = Infinity;
      for (let i = 0; i < trees.length; i++) {
        const tr = trees[i];
        const d = Math.hypot(tr.position.x - 240, tr.position.z);
        if (d < bestCenterD) {
          bestCenterD = d;
          initTree = tr;
        }
      }
      if (initTree) {
        this.selectedTree = initTree;
        this.thiefTreeId = initTree.id;
        this._thiefUsedTreeIds.add(initTree.id);
        this.world.setSingleActiveTree(initTree);
      }
      this.world.setTruckTargetVisible(false);

      this.mp.onTreeThiefEvent = (msg) => {
        if (!this.treeThiefMode) return;
        this._handleTreeThiefEvent(msg);
      };
      this._renderMpScoreboardHud();

      // Cinematic Tree Thief Map Intro Cutscene + Flight Controller Dialogue Box!
      this.introCutsceneActive = true;
      this.introCutsceneKind = 'tree_thief';
      this.introCutsceneTime = 0;
      if (this.heli && this.heli.cockpit) this.heli.cockpit.forceRestore();
      if (this.elMfdWrap) this.elMfdWrap.classList.add('hidden');
      if (this.elCamHint) this.elCamHint.classList.add('hidden');

      const thiefBriefing =
        'Pilots, welcome to Tree Thief. Only one tree is available. All pilots must try to steal the tree and take it to the truck to score. Any pilot can fly into your helicopter to steal the tree, or use their rotors to cut your rope and drop the tree on the ground. First to five wins. Good luck.';
      this._playRadioTransmission(
        'tree_thief_intro',
        thiefBriefing,
        () => {
          if (!this.introCutsceneActive || this.introCutsceneKind !== 'tree_thief') return;
          if (this._introCutsceneTimer) clearTimeout(this._introCutsceneTimer);
          this._introCutsceneTimer = setTimeout(() => {
            this._introCutsceneTimer = null;
            if (!this.introCutsceneActive || this.introCutsceneKind !== 'tree_thief') return;
            this.introCutsceneActive = false;
            this.introCutsceneKind = null;
            this.lastTime = performance.now();
            if (this.elMfdWrap) this.elMfdWrap.classList.remove('hidden');
            this._relockCameraIfEnabled();
            this._showDropToast('GO! RACE TO THE SINGLE TREE — FIRST TO 5 WINS!', 'bullseye');
          }, 350);
        },
        null,
        'FLIGHT CONTROLLER'
      );
    }

    _pickFarthestThiefTree() {
      const trees = (this.world && this.world.trees) || [];
      if (trees.length === 0) return null;

      // Compute average (avgX, avgZ) across ALL players' live helicopter positions!
      let sumX = 0, sumZ = 0, cnt = 0;
      if (this.heli) {
        sumX += this.heli.position.x;
        sumZ += this.heli.position.z;
        cnt += 1;
      }
      if (this.mp && this.mp.remoteVisuals) {
        for (const vis of this.mp.remoteVisuals.values()) {
          if (vis && vis.root) {
            sumX += vis.root.position.x;
            sumZ += vis.root.position.z;
            cnt += 1;
          }
        }
      }
      const avgX = cnt > 0 ? sumX / cnt : 180;
      const avgZ = cnt > 0 ? sumZ / cnt : 0;

      // Pick the tree at the FARTHEST distance from (avgX, avgZ)!
      let best = null;
      let bestDist = -1;
      for (let i = 0; i < trees.length; i++) {
        const tr = trees[i];
        if (this._thiefUsedTreeIds && this._thiefUsedTreeIds.has(tr.id)) continue;
        const d = Math.hypot(tr.position.x - avgX, tr.position.z - avgZ);
        if (d > bestDist) {
          bestDist = d;
          best = tr;
        }
      }
      if (!best) {
        // If all trees were used, reset pool and pick farthest
        if (this._thiefUsedTreeIds) this._thiefUsedTreeIds.clear();
        for (let i = 0; i < trees.length; i++) {
          const tr = trees[i];
          const d = Math.hypot(tr.position.x - avgX, tr.position.z - avgZ);
          if (d > bestDist) {
            bestDist = d;
            best = tr;
          }
        }
      }
      if (best && this._thiefUsedTreeIds) this._thiefUsedTreeIds.add(best.id);
      return best;
    }

    _clearThiefLooseTree() {
      if (this.thiefLooseTree && this.thiefLooseTree.mesh && this.thiefLooseTree.mesh.parent) {
        this.thiefLooseTree.mesh.parent.remove(this.thiefLooseTree.mesh);
      }
      this.thiefLooseTree = null;
    }

    _placeThiefLooseTree(x, z) {
      this._clearThiefLooseTree();
      const gy = this._getGroundSurfaceHeight(x, z);
      const pos = new THREE.Vector3(x, gy, z);
      const dummyTree = (this.world && this.world.trees && this.world.trees[0]) || null;
      const tType = (dummyTree && dummyTree.type) || { key: 'spruce', label: 'Spruce', scale: 1.0, value: 500, weight: 1.0 };
      const mesh = this.world && this.world.createSlungTreeMesh ? this.world.createSlungTreeMesh(tType.key || 'spruce') : null;
      if (mesh) {
        mesh.scale.setScalar(1.0);
        mesh.position.set(pos.x, pos.y + 0.45, pos.z);
        mesh.rotation.set(0.35, Math.random() * Math.PI * 2, Math.PI * 0.42);
        this.scene.add(mesh);
      }
      this.thiefLooseTree = { pos, mesh, type: tType };
      this.selectedTree = null;
      if (this.world) {
        this.world.setSingleActiveTree(null);
        this.world.setTruckTargetVisible(false);
        // Point world's glowing green target beacon ring right onto the dropped ground tree!
        this.world.setTargetTree({ position: pos, harvested: false, id: 'thief_loose' });
      }
    }

    _clearThiefFallingTrees() {
      if (Array.isArray(this.fallingTrees) && this.fallingTrees.length > 0) {
        for (const ft of this.fallingTrees) {
          if (ft && ft.mesh && ft.mesh.parent) ft.mesh.parent.remove(ft.mesh);
        }
        this.fallingTrees.length = 0;
      }
      if (Array.isArray(this.remoteFallingTrees) && this.remoteFallingTrees.length > 0) {
        for (const rf of this.remoteFallingTrees) {
          if (rf && rf.mesh && rf.mesh.parent) rf.mesh.parent.remove(rf.mesh);
        }
        this.remoteFallingTrees.length = 0;
      }
    }

    _syncThiefAiCarriers(holderId) {
      if (!this.mp || !this.mp.aiControllers) return;
      for (const [aiId, ai] of this.mp.aiControllers.entries()) {
        if (ai) ai.carriedCount = aiId === holderId ? 1 : 0;
      }
    }

    _handleTreeThiefEvent(msg) {
      if (!this.treeThiefMode || !this.mp || !msg || !msg.kind) return;
      if (msg.kind === 'grab') {
        this.thiefHolderId = msg.holderId;
        this.selectedTree = null;
        this._clearThiefLooseTree();
        this._clearThiefFallingTrees();
        this._syncThiefAiCarriers(msg.holderId);
        if (this.world) {
          this.world.setSingleActiveTree(null);
          this.world.setTruckTargetVisible(msg.holderId === this.mp.localId);
        }
        if (msg.holderId !== this.mp.localId && this.heli && this.heli.carriedTrees.length > 0) {
          const dropped = this.heli.detachAllCarriedTrees();
          for (const d of (dropped || [])) {
            if (d && d.mesh && d.mesh.parent) d.mesh.parent.remove(d.mesh);
          }
        }
        if (msg.holderId !== this.mp.localId) {
          this._showDropToast(`${msg.holderName || 'PILOT'} GRABBED THE TREE — CHASE THEM!`, 'warn');
        }
        this._renderMpScoreboardHud();
      } else if (msg.kind === 'steal') {
        this.thiefHolderId = msg.holderId;
        this._thiefStealCooldown = 1.6;
        this._clearThiefLooseTree();
        this._clearThiefFallingTrees();
        this._syncThiefAiCarriers(msg.holderId);
        // Prevent the victim AI from immediately re-stealing on the very next frame, and bounce it cleanly away!
        if (this.mp && this.mp.aiControllers) {
          const vicAi = msg.victimId ? this.mp.aiControllers.get(msg.victimId) : null;
          if (vicAi) {
            vicAi.carriedCount = 0;
            vicAi.stealCooldown = 4.5;
            vicAi.dropCooldown = 1.5;
            const thiefPos = (msg.holderId === this.mp.localId && this.heli)
              ? this.heli.position
              : (this.mp.aiControllers.get(msg.holderId) ? this.mp.aiControllers.get(msg.holderId).position : null);
            if (thiefPos && vicAi.position && vicAi.velocity) {
              const dx = vicAi.position.x - thiefPos.x;
              const dz = vicAi.position.z - thiefPos.z;
              const len = Math.hypot(dx, dz) || 1;
              vicAi.velocity.x = (dx / len) * 14.0;
              vicAi.velocity.z = (dz / len) * 14.0;
              vicAi.velocity.y = Math.max(vicAi.velocity.y || 0, 2.5);
            }
          }
          // Brief grace window on all other AIs so steals never ping-pong instantaneously
          for (const [aiId, ai] of this.mp.aiControllers.entries()) {
            if (ai && aiId !== msg.holderId) {
              ai.stealCooldown = Math.max(ai.stealCooldown || 0, 1.8);
            }
          }
        }
        if (this.world) this.world.setSingleActiveTree(null);
        if (msg.victimId === this.mp.localId && this.heli) {
          const dropped = this.heli.detachAllCarriedTrees();
          for (const d of (dropped || [])) {
            if (d && d.mesh && d.mesh.parent) d.mesh.parent.remove(d.mesh);
          }
          if (this.world) this.world.setTruckTargetVisible(false);
          if (this.audio && this.audio.playBump) this.audio.playBump();
          this._showDropToast(`${msg.thiefName || 'PILOT'} STOLE YOUR TREE!`, 'warn');
        } else if (msg.holderId === this.mp.localId && this.heli) {
          if (this.heli.carriedTrees.length === 0) {
            this.heli.deployRope();
            const dummyTree = (this.world && this.world.trees && this.world.trees[0]) || null;
            const tType = (dummyTree && dummyTree.type) || { key: 'douglas', label: 'Douglas Fir', scale: 1.0, value: 500, weight: 1.0 };
            const tMesh = this.world && this.world.createSlungTreeMesh ? this.world.createSlungTreeMesh(tType.key || 'spruce') : null;
            if (tMesh) this.heli.attachTree(tType, tMesh);
          }
          if (this.world) this.world.setTruckTargetVisible(true);
          this.audio.playChaChing();
          this._showDropToast('YOU STOLE THE TREE! RACE TO THE TRUCK!', 'bullseye');
        } else {
          if (this.heli && this.heli.carriedTrees.length > 0) {
            const dropped = this.heli.detachAllCarriedTrees();
            for (const d of (dropped || [])) {
              if (d && d.mesh && d.mesh.parent) d.mesh.parent.remove(d.mesh);
            }
          }
          this._showDropToast(`${msg.thiefName || 'PILOT'} STOLE THE TREE FROM ${msg.victimName || 'PILOT'}!`, 'good');
        }
        this._renderMpScoreboardHud();
      } else if (msg.kind === 'loose') {
        // Tree dropped on the ground (rope sliced, missed circle, or crash) — stays RIGHT WHERE IT LANDED!
        this.thiefHolderId = null;
        this._thiefStealCooldown = 0.8;
        this._clearThiefFallingTrees();
        this._syncThiefAiCarriers(null);
        if (this.heli && this.heli.carriedTrees.length > 0) {
          const dropped = this.heli.detachAllCarriedTrees();
          for (const d of (dropped || [])) {
            if (d && d.mesh && d.mesh.parent) d.mesh.parent.remove(d.mesh);
          }
        }
        if (msg.victimId === this.mp.localId && this.heli) {
          // Victim whose rope was cut immediately gets a fresh rope spawned out!
          if (msg.reason === 'rope_cut') {
            this.heli.retractRope();
            this.heli.deployRope();
            this._thiefPickupCooldown = 1.1;
            if (this.audio && this.audio.playBump) this.audio.playBump();
            this._showDropToast(`${msg.slicerName || 'PILOT'} CUT YOUR ROPE! FRESH ROPE DEPLOYED!`, 'warn');
          }
        } else if (msg.reason === 'rope_cut') {
          this.audio.playChaChing();
          this._showDropToast(`${msg.slicerName || 'PILOT'} SLICED THE ROPE! TREE ON THE GROUND!`, 'bullseye');
        } else if (msg.reason === 'miss') {
          this._showDropToast('MISSED THE CIRCLE! TREE IS LOOSE ON THE GROUND!', 'warn');
        } else if (msg.reason === 'crash') {
          this._showDropToast('CARRIER CRASHED! TREE IS LOOSE ON THE GROUND!', 'warn');
        }
        const lx = Number.isFinite(msg.x) ? msg.x : 0;
        const lz = Number.isFinite(msg.z) ? msg.z : 0;
        this._placeThiefLooseTree(lx, lz);
        this._renderMpScoreboardHud();
      } else if (msg.kind === 'spawn') {
        this.thiefHolderId = null;
        this.thiefTreeId = msg.treeId;
        this._clearThiefLooseTree();
        this._clearThiefFallingTrees();
        this._syncThiefAiCarriers(null);
        if (this.heli && this.heli.carriedTrees.length > 0) {
          const dropped = this.heli.detachAllCarriedTrees();
          for (const d of (dropped || [])) {
            if (d && d.mesh && d.mesh.parent) d.mesh.parent.remove(d.mesh);
          }
        }
        const tr = (this.world && this.world.trees) ? this.world.trees.find((t) => t.id === msg.treeId) : null;
        if (tr) {
          this.selectedTree = tr;
          this.world.setSingleActiveTree(tr);
          this.world.setTruckTargetVisible(false);
        }
        if (msg.scorerName) {
          this._showDropToast(`${msg.scorerName} SCORED! NEW TREE SPAWNED ACROSS THE ORCHARD!`, 'bullseye');
        }
        this._renderMpScoreboardHud();
      } else if (msg.kind === 'win') {
        this.thiefHolderId = null;
        this._clearThiefLooseTree();
        this._clearThiefFallingTrees();
        this._syncThiefAiCarriers(null);
        this._renderMpScoreboardHud();
        if (!this.dayComplete) this._finishWorkday();
      }
    }

    _onTreeThiefDropResult(inCircle, dropPos = null) {
      if (!this.treeThiefMode || !this.mp) return;
      this.thiefHolderId = null;
      const me = this.mp.players.get(this.mp.localId);
      if (inCircle && me) {
        me.score = (me.score || 0) + 1;
        me.trees = (me.trees || 0) + 1;
        this.audio.playBullseye();
        this._renderMpScoreboardHud();
        if (me.score >= 5) {
          this.mp.sendTreeThiefEvent({ kind: 'win', winnerId: me.id, winnerName: me.name || 'Pilot' });
          return;
        }
        const nextTree = this._pickFarthestThiefTree();
        if (nextTree) {
          this.mp.sendTreeThiefEvent({
            kind: 'spawn',
            treeId: nextTree.id,
            scorerId: me.id,
            scorerName: me.name || 'Pilot'
          });
        }
      } else {
        // Missed the circle: tree STAYS right where it landed on the ground!
        const lx = dropPos ? dropPos.x : (this.heli ? this.heli.position.x : 0);
        const lz = dropPos ? dropPos.z : (this.heli ? this.heli.position.z : 0);
        this._thiefPickupCooldown = 0.9;
        this.mp.sendTreeThiefEvent({
          kind: 'loose',
          x: +lx.toFixed(2),
          z: +lz.toFixed(2),
          reason: 'miss'
        });
      }
    }

    _updateTreeThiefGameplay(dt) {
      if (!this.treeThiefMode || !this.mp || !this.heli) return;
      if (this._thiefStealCooldown > 0) this._thiefStealCooldown = Math.max(0, this._thiefStealCooldown - dt);
      if (this._thiefBounceCooldown > 0) this._thiefBounceCooldown = Math.max(0, this._thiefBounceCooldown - dt);
      if (this._thiefPickupCooldown > 0) this._thiefPickupCooldown = Math.max(0, this._thiefPickupCooldown - dt);
      if (this.heli.crashed && this._mpRespawnReadyAt > 0) {
        const remMs = this._mpRespawnReadyAt - performance.now();
        const elSub = document.getElementById('crash-sub');
        if (remMs > 0) {
          if (elSub) elSub.textContent = `RESPAWN IN ${Math.ceil(remMs / 1000)}s...`;
        } else {
          this._mpRespawnReadyAt = 0;
          if (elSub) elSub.textContent = 'PRESS SPACE TO RESPAWN AT YOUR HELIPAD';
        }
      }

      // If no one holds the tree, let any pilot with lowered rope hook either the standing tree OR the loose ground tree!
      if (!this.shiftEndingRTB && !this.thiefHolderId && !this.heli.crashed && this.heli.ropeLowered && this._thiefPickupCooldown <= 0) {
        const hp = this.heli.hookPos;
        if (this.thiefLooseTree && this.thiefLooseTree.pos) {
          const lp = this.thiefLooseTree.pos;
          const hDist = Math.hypot(hp.x - lp.x, hp.z - lp.z);
          const vDist = Math.abs(hp.y - (lp.y + 1.8));
          if (hDist < 5.5 && vDist < 6.5) {
            const tType = this.thiefLooseTree.type || { key: 'spruce', label: 'Spruce', scale: 1.0, value: 500, weight: 1.0 };
            const mesh = this.world && this.world.createSlungTreeMesh ? this.world.createSlungTreeMesh(tType.key || 'spruce') : null;
            if (mesh) {
              if (this.heli.carriedTrees.length > 0) {
                const stale = this.heli.detachAllCarriedTrees();
                for (const d of (stale || [])) {
                  if (d && d.mesh && d.mesh.parent) d.mesh.parent.remove(d.mesh);
                }
              }
              this._clearThiefLooseTree();
              this._thiefPickupCooldown = 0.6;
              this.heli.attachTree(tType, mesh);
              this.audio.playHarvestPop();
              const me = this.mp.players.get(this.mp.localId);
              this.mp.sendTreeThiefEvent({
                kind: 'grab',
                holderId: this.mp.localId,
                holderName: me ? me.name : 'Pilot'
              });
              this._showDropToast('PICKED UP THE LOOSE TREE! FLY TO THE TRUCK!', 'bullseye');
            }
          }
        } else if (this.selectedTree && !this.selectedTree.harvested) {
          const tp = this.selectedTree.position;
          const hDist = Math.hypot(hp.x - tp.x, hp.z - tp.z);
          const vDist = Math.abs(hp.y - (tp.y + 3.2));
          if (hDist < 4.8 && vDist < 6.2) {
            const tr = this.selectedTree;
            const mesh = this.world.harvestTree(tr);
            if (mesh) {
              if (this.heli.carriedTrees.length > 0) {
                const stale = this.heli.detachAllCarriedTrees();
                for (const d of (stale || [])) {
                  if (d && d.mesh && d.mesh.parent) d.mesh.parent.remove(d.mesh);
                }
              }
              this._thiefPickupCooldown = 0.6;
              this.heli.attachTree(tr.type, mesh);
              this.audio.playHarvestPop();
              const me = this.mp.players.get(this.mp.localId);
              this.mp.sendTreeThiefEvent({
                kind: 'grab',
                holderId: this.mp.localId,
                holderName: me ? me.name : 'Pilot'
              });
              this._showDropToast('YOU GOT THE TREE! DELIVER IT TO THE TRUCK CIRCLE!', 'bullseye');
            }
          }
        }
      }
      this._updateFallingTrees(dt);
    }

    _startMpCropDustMode({ mode = 'team_cropdust', mapSeed, slotIdx = 0 } = {}) {
      if (!this.world || !this.mp) return;
      const isDustDevil = mode === 'dust_devil';
      const playerCount = Math.max(1, this.mp.players ? this.mp.players.size : 1);
      const totalFields = 6 * playerCount;

      this.world.regenerateMap({ seed: mapSeed || 2026077, season: 'summer' });
      this._buildTopoMapCanvas();
      this.world._setHarvestPropsVisible(false);
      this.world.setTargetTree(null);
      this.world.setTruckTargetVisible(false);

      const info = this.world.startCropDusting({
        fieldCount: totalFields,
        perSlotCount: isDustDevil ? 6 : 0,
        slots: isDustDevil ? this.mp.shiftSlots || this.mp._slotsInUse() : null,
        localSlot: slotIdx
      });

      this.cropDustMode = true;
      this.cropDustMpMode = mode; // 'team_cropdust' | 'dust_devil'
      this.cropDustDone = false;
      this.cropDustCompletedThisShift = false;
      this.cropDustElapsedSec = 0;
      this.cropChemLevel = 100;
      this.cropFieldsCompleted = 0;
      this.cropFieldsTotal = isDustDevil ? info.perSlotCount || 6 : (info.fieldCount || totalFields);
      this.cropCoveragePct = 0;
      this._cropHighWarnCd = 0;
      this._cropEmptyWarned = false;
      this._localCropSpraying = false;
      this._dustDevilWinnerId = null;
      this._dustDevilWinnerName = '';

      this.mp.syncCoopHelipads(playerCount, getTerrainHeight);
      this._resetFlight();
      if (this.heli) {
        const pad = this.mp.getCoopPadForSlot(slotIdx);
        if (pad) {
          this.heli.position.set(pad.x, pad.y + 1.24, pad.z);
          this.heli.hookPos.set(pad.x, pad.y + 0.35, pad.z);
        }
        this.heli.setBambiBucketMode(false);
        this.heli.setCropDustMode(true);
        this.heli.fuel = 100;
        this.heli.fuelEmpty = false;
      }

      if (this.elScoreWrap) this.elScoreWrap.classList.add('hidden');
      if (this.elFuelWrap) this.elFuelWrap.classList.remove('hidden');
      this._syncCropDustHud();

      this.mp.onCropDustEvent = (msg) => {
        if (!this.cropDustMode || !this.world || !msg) return;
        if (msg.kind === 'field_done' && typeof msg.fieldIdx === 'number') {
          this.world.completeCropFieldByIdx(msg.fieldIdx);
          if (this.cropDustMpMode === 'team_cropdust') {
            const doneCnt = (this.world.cropDustFields || []).filter((f) => f.completed).length;
            const totCnt = (this.world.cropDustFields || []).length;
            this.cropFieldsCompleted = doneCnt;
            this.cropFieldsTotal = totCnt;
            if (msg.from !== this.mp.localId) {
              this._showDropToast(`${msg.pilotName || 'PILOT'} FINISHED A FIELD! (${doneCnt}/${totCnt})`, 'good');
            }
            if (doneCnt >= totCnt && !this.cropDustDone) {
              this.cropDustDone = true;
              this.cropDustCompletedThisShift = true;
              this.shiftEndingRTB = true;
              this.audio.playBullseye();
              this._showDropToast('ALL FIELDS DUSTED! RETURN TO HELIPAD TO FINISH!', 'bullseye');
              this._playRadioTransmission(
                'cropdust_win',
                'Pilot, this is your flight controller. That ought to do it for now. Go ahead and proceed to the fuel truck and end your shift.',
                null,
                null,
                'FLIGHT CONTROLLER'
              );
            }
            this._syncCropDustHud();
          } else if (msg.from !== this.mp.localId) {
            this._showDropToast(`${msg.pilotName || 'PILOT'} FINISHED A FIELD!`, 'warn');
          }
          this._renderMpScoreboardHud();
        } else if (msg.kind === 'dust_devil_done') {
          // Someone dusted all of their fields. The host names the winner, so two close finishes can't give two winners.
          if (this.mp.role === 'host' && !this._dustDevilWinnerId && !this.dayComplete) {
            this.mp.sendCropDustEvent({
              kind: 'dust_devil_win',
              winnerId: msg.winnerId || msg.from,
              winnerName: msg.winnerName || 'Pilot'
            });
          }
        } else if (msg.kind === 'dust_devil_win' && !this.dayComplete && !this._dustDevilWinnerId) {
          this._dustDevilWinnerId = msg.winnerId || msg.from;
          this._dustDevilWinnerName = msg.winnerName || 'Pilot';
          const wp = this.mp.players.get(this._dustDevilWinnerId);
          if (wp) {
            wp.score = Math.max(wp.score || 0, 999999);
          }
          this.audio.playBullseye();
          // Everyone ends their shift and flies back to their own helipad. Results show once all pilots have landed.
          this._triggerEndShiftRadio();
          this._showDropToast(
            this._dustDevilWinnerId === this.mp.localId
              ? 'YOU WIN! RETURN TO YOUR HELIPAD TO END SHIFT!'
              : `${this._dustDevilWinnerName.toUpperCase()} FINISHED FIRST! RETURN TO YOUR HELIPAD TO END SHIFT!`,
            'bullseye'
          );
          this._syncCropDustHud();
          this._renderMpScoreboardHud();
        }
      };

      this._renderMpScoreboardHud();
      if (isDustDevil) {
        this._startMpIntroCutscene(
          'dust_devil',
          'dust_devil_intro',
          'Pilots, welcome to Dust Devil. You each have six fields that need to be crop dusted. The first pilot to dust all of their fields and return to base is the winner. Good luck.',
          `DUST DEVIL — FIRST TO DUST THEIR ${this.cropFieldsTotal} YELLOW FIELDS WINS!`
        );
      } else {
        this._startMpIntroCutscene(
          'team_cropdust',
          'team_cropdust_intro',
          "Pilots, you've been contracted to crop dust farms in the area. Work together to accomplish this task. Good luck.",
          `TEAM CROP DUST — SPRAY ALL ${this.cropFieldsTotal} FIELDS TOGETHER!`
        );
      }
    }

    _startStormCoopMode({ mapSeed, slotIdx }) {
      const playerCount = this.mp ? this.mp.players.size : 2;
      const targetCabins = Math.min(12, 4 + playerCount * 2);

      this.world.regenerateMap({ seed: mapSeed, season: 'winter' });
      this._buildTopoMapCanvas();

      this.supplyDropMode = true;
      this.supplyDropDone = false;
      this.supplyDropCompletedThisShift = false;
      this.supplyElapsedSec = 0;
      this.supplyDelivered = 0;
      this.fallingSupplies = [];

      // Deterministic winter storm wind synced from mapSeed!
      const windDeg = (mapSeed * 37) % 360;
      const windRad = (windDeg * Math.PI) / 180;
      this.stormWindBaseKt = 10 + (mapSeed % 4);
      this.stormWind = {
        dirX: Math.sin(windRad),
        dirZ: -Math.cos(windRad),
        angleRad: windRad,
        baseAngleRad: windRad,
        deg: windDeg,
        speedKt: this.stormWindBaseKt,
        gustIntensity: 0
      };
      this._stormGust = {
        active: false,
        cooldown: 3.5,
        elapsed: 0,
        duration: 2.1,
        peakAddKt: 22,
        shearRad: 0.14
      };
      this._updateStormWind(performance.now() / 1000, 0.016);

      this.world._setHarvestPropsVisible(false);
      this.world.setTargetTree(null);
      this.world.setTruckTargetVisible(false);
      this.mp.syncCoopHelipads(playerCount, getTerrainHeight);
      this._resetFlight();
      if (this.heli) {
        const pad = this.mp.getCoopPadForSlot(slotIdx);
        if (pad) {
          this.heli.position.set(pad.x, pad.y + 1.24, pad.z);
          this.heli.hookPos.set(pad.x, pad.y + 0.35, pad.z);
        }
      }
      if (this.heli) {
        this.heli.setBambiBucketMode(false);
        this.heli.fuel = 100;
        this.heli.fuelEmpty = false;
      }

      const info = this.world.startSupplyDrop({ maxCabins: targetCabins });
      this.supplyTotal = info.totalCabins;
      this.supplyDelivered = 0;
      if (this.elLoaded) this.elLoaded.textContent = `0/${this.supplyTotal} FARMS`;

      this.mp.onSupplyEvent = (msg) => {
        if (!this.supplyDropMode) return;
        if (msg.kind === 'pickup' && msg.from !== this.mp.localId) {
          const crates = this.world.supplyCrates || [];
          const cr = crates.find((c) => !c.pickedUp && c.slotIdx === msg.slotIdx);
          if (cr) {
            cr.pickedUp = true;
            if (cr.mesh && cr.mesh.parent) cr.mesh.parent.remove(cr.mesh);
            if (cr.ring && cr.ring.parent) cr.ring.parent.remove(cr.ring);
          }
          // Restock if more deliveries remain!
          const remPending = (this.world.supplyCabins || []).filter((c) => !c.delivered).length;
          const avail = (this.world.supplyCrates || []).filter((c) => !c.pickedUp).length;
          if (avail < Math.min(4, remPending)) {
            this.world.spawnStagingSupplyCrate(msg.slotIdx || 0);
          }
        } else if (msg.kind === 'deliver') {
          const cab = (this.world.supplyCabins || [])[msg.cabinIdx];
          if (cab && !cab.delivered) {
            this.world.placeDeliveredSupplyCrate(cab, msg.wx, msg.wz);
            this.supplyDelivered += 1;
            if (this.elLoaded) this.elLoaded.textContent = `${this.supplyDelivered}/${this.supplyTotal} FARMS`;
            this.audio.playChaChing();
            this._showDropToast(`${msg.pilotName || 'PILOT'} SUPPLIED ${cab.name.toUpperCase()} (${this.supplyDelivered}/${this.supplyTotal})`, 'bullseye');
          }
          this._renderMpScoreboardHud();
          if (this.supplyDelivered >= this.supplyTotal && !this.supplyDropDone) {
            this.supplyDropDone = true;
            this.supplyDropCompletedThisShift = true;
            if (this.mp.role === 'host') {
              this._showDropToast('ALL FARMS SUPPLIED! RETURN TO PAD & LAND TO FINISH!', 'bullseye');
              this._triggerEndShiftRadio();
            }
          }
        }
      };
      this._renderMpScoreboardHud();
    }

    _startTowerStackMode({ slotIdx = 0, isSolo = false } = {}) {
      if (!this.towerStack && typeof window.TowerStackArena !== 'undefined') {
        this.towerStack = new window.TowerStackArena(this.scene, getTerrainHeight);
      }
      if (!this.towerStack) return;

      const isMp = Boolean(!isSolo && this.mp && this.mp.active && this.mp.inShift);
      if (!isMp) {
        this._teardownAllMinigames();
        this.paused = false;
        this.started = true;
        this.dayComplete = false;
        if (this.world && this.world.clearDeliveredVisuals) this.world.clearDeliveredVisuals();
        this.padOrbitActive = false;
        this.hangarActive = false;
        this.tutorialActive = false;
        this.tutorialPending = false;
        this.tutorialModalOpen = false;
        this.tutorialFrozen = false;
        this.introCutsceneActive = false;
        if (this.elPauseMenu) this.elPauseMenu.classList.add('hidden');
        if (this.elLoading) this.elLoading.classList.add('fade-out');
        if (this.elMfdWrap) this.elMfdWrap.classList.remove('hidden');
        if (this.audio) {
          this.audio.init();
          if (this.audio.stopTitleMusic) this.audio.stopTitleMusic(350);
          if (this.audio.stopRadioVoice) this.audio.stopRadioVoice();
          if (this.audio.setMenuSilent) this.audio.setMenuSilent(false);
        }
      }

      const playerCount = isMp ? Math.max(4, this.mp.players.size) : 1;
      this.towerStackMode = true;
      this.towerSoloMode = !isMp;
      this.towerTimerSec = 180;
      if (this.fallingTowerCrates && this.fallingTowerCrates.length > 0) {
        for (const fc of this.fallingTowerCrates) {
          if (fc && fc.mesh && fc.mesh.parent) fc.mesh.parent.remove(fc.mesh);
        }
      }
      this.fallingTowerCrates = [];
      this._towerTimerHudAccum = 0;

      // Never trigger a synchronous full-world regenerateMap() when launching Tower Stack (causes 2-4s freeze & PeerJS timeouts!).
      // Instead, cleanly exit any special weather/fire visuals, ensure mapGroup is visible, and hide ALL instanced saplings/trees/logs/forest inside the Tower Stack arena (<1ms!).
      if (this.world) {
        if (this.world.mapGroup) this.world.mapGroup.visible = true;
        if (this.world.wildfireMode && this.world.exitWildfireMode) this.world.exitWildfireMode();
        if (this.world.stormMode && this.world.exitStormMode) this.world.exitStormMode();
        if (this.world.overtimeNightMode) this.world.overtimeNightMode = false;
        if (this.world.setAreaCleared) {
          this.world.setAreaCleared({ minX: 22, maxX: 115, minZ: -74, maxZ: 74 });
        }
        this.world._setHarvestPropsVisible(false);
        this.world.setTargetTree(null);
        this.world.setTruckTargetVisible(false);
      }

      if (this.elLoading) {
        this.elLoading.classList.add('fade-out', 'hidden');
        this.elLoading.style.display = 'none';
      }
      this.started = true;
      this.paused = false;

      this.towerStack.build(playerCount);
      if (isMp && this.mp.clearCoopHelipads) this.mp.clearCoopHelipads();
      this._resetFlight();

      const pad = this.towerStack.getPad(slotIdx);
      if (pad && this.heli) {
        const spawnX = 48;
        const spawnY = getTerrainHeight(spawnX, pad.z) + (this.heli.skidOffset || 1.24) + 0.1;
        this.heli.reset(new THREE.Vector3(spawnX, spawnY, pad.z), Math.PI / 2);
        this.heli.setBambiBucketMode(false);
        this.heli.fuel = 100;
        this.heli.fuelEmpty = false;
      }
      if (this.elFuelWrap) this.elFuelWrap.classList.add('hidden');
      if (this.elScoreWrap) this.elScoreWrap.classList.add('hidden');

      if (isMp) {
        this.mp.onTowerEvent = (msg) => {
          if (!this.towerStackMode || !this.towerStack) return;
          if (msg.from !== this.mp.localId) {
            this.towerStack.applySlotStack(msg.slotIdx, msg.stack, msg.peak);
            if (msg.toppledCount > 0) {
              this._showDropToast(`${msg.pilotName || 'PILOT'}'S TOWER TOPPLED (-${msg.toppledCount})!`, 'warn');
            }
          }
          this._renderMpScoreboardHud();
        };
        this._renderMpScoreboardHud();
      }

      // Launch Tower Stack Flight Controller intro voice, dialogue box & 3-shot arena cutscene!
      this._startMpIntroCutscene(
        'tower_stack',
        'tower_stack_intro',
        "Pilots, welcome to Tower Stack, a true test of your skill. It's simple. Pick up the crates and stack them carefully on top of one another. The person with the highest tower of stacked crates at the end of the match is the winner. Good luck.",
        'TOWER STACK — HOOK CRATES & STACK HIGH!'
      );
    }

    _dropCarriedTowerCrate() {
      if (!this.towerStackMode || !this.heli) return;
      const droppedList = this.heli.detachAllCarriedTrees();
      if (!droppedList || droppedList.length === 0) return;
      this.dropCooldown = 0.45;
      for (const d of droppedList) {
        d.mesh.position.copy(d.position);
        d.mesh.quaternion.copy(d.quaternion);
        this.scene.add(d.mesh);
        this.fallingTowerCrates.push({
          mesh: d.mesh,
          velocity: d.velocity.clone()
        });
      }
    }

    _updateTowerStackGameplay(dt) {
      if (!this.towerStackMode || !this.towerStack || !this.heli) return;
      this.towerStack.update(dt);
      const isMp = Boolean(!this.towerSoloMode && this.mp && this.mp.active && this.mp.inShift);

      // 3-minute countdown timer (MP competitive mode)
      if (isMp && this.towerTimerSec > 0) {
        this.towerTimerSec = Math.max(0, this.towerTimerSec - dt);
        this._towerTimerHudAccum = (this._towerTimerHudAccum || 0) + dt;
        if (this._towerTimerHudAccum >= 0.5) {
          this._towerTimerHudAccum = 0;
          this._renderMpScoreboardHud();
        }
        if (this.towerTimerSec <= 0 && this.mp.role === 'host' && !this.dayComplete) {
          this._finishWorkday();
          return;
        }
      }

      const mySlot = isMp ? this.mp.getLocalSlotIndex() : 0;
      const myPad = this.towerStack.getPad(mySlot);

      // 1. Hook crate off your staging deck
      if (
        myPad &&
        myPad.stagedCrate &&
        !myPad.stagedCrate.pickedUp &&
        !this.heli.crashed &&
        this.heli.ropeLowered &&
        this.heli.carriedTrees.length === 0 &&
        this.dropCooldown <= 0
      ) {
        const hp = this.heli.hookPos;
        const sc = myPad.stagedCrate;
        if (Math.hypot(hp.x - sc.x, hp.z - sc.z) < 5.5 && Math.abs(hp.y - sc.y) < 5.2) {
          const mesh = this.towerStack.takeStagedCrate(mySlot);
          if (mesh) {
            this.heli.attachTree({ key: 'tower_crate', label: 'Tower Crate', weight: 1.25, value: 0 }, mesh);
            this.audio.playHarvestPop();
            this.world.spawnBurst(new THREE.Vector3(sc.x, sc.y + 1.0, sc.z), 0x38bdf8, 12);
          }
        }
      }

      // 1b. Live carried-crate physical collision with stack (rest cleanly on top before release, or side-bump / knock over!)
      if (this.heli.carriedTrees.length > 0 && !this.heli.crashed && myPad) {
        const carried = this.heli.carriedTrees[0];
        if (carried && carried.mesh) {
          this.heli.bundleGroup.updateMatrixWorld(true);
          const crateWorld = new THREE.Vector3();
          carried.mesh.getWorldPosition(crateWorld);
          const colRes = this.towerStack.resolveCarriedCrateCollision(
            mySlot,
            crateWorld,
            this.heli.hookPos,
            this.heli.hookVel
          );
          if (colRes && colRes.toppledCount > 0) {
            if (this.audio && this.audio.playBump) this.audio.playBump();
            this.world.spawnBurst(crateWorld.clone(), 0xef4444, 22);
            this._showDropToast(`SIDE IMPACT! KNOCKED OVER ${colRes.toppledCount} BOX${colRes.toppledCount === 1 ? '' : 'ES'}!`, 'warn');
            if (isMp) {
              const me = this.mp.players.get(this.mp.localId);
              this.mp.sendTowerEvent(mySlot, colRes.stackData, colRes.height, colRes.peak, {
                toppledCount: colRes.toppledCount,
                pilotName: me ? me.name : 'Pilot'
              });
              this._renderMpScoreboardHud();
            }
          }
        }
      }

      // 2. Update airborne released crates -> test landing on top of your tower!
      const topTarget = this.towerStack.getTopTargetPos(mySlot);
      const landY = topTarget.y;
      for (let i = this.fallingTowerCrates.length - 1; i >= 0; i--) {
        const fc = this.fallingTowerCrates[i];
        fc.velocity.y -= 19.6 * dt;
        fc.mesh.position.addScaledVector(fc.velocity, dt);
        const wx = fc.mesh.position.x;
        const wy = fc.mesh.position.y;
        const wz = fc.mesh.position.z;
        const gY = getTerrainHeight(wx, wz) + window.TowerStackArena.CRATE_H * 0.5;
        const nearPad = myPad && Math.hypot(wx - myPad.x, wz - myPad.z) <= 6.2;
        const hitHeight = nearPad ? Math.max(gY, landY) : gY;

        if (wy <= hitHeight + 0.15) {
          const impactSpd = Math.abs(fc.velocity.y);
          this.scene.remove(fc.mesh);
          this.fallingTowerCrates.splice(i, 1);

          const res = this.towerStack.tryLandCrate(mySlot, wx, hitHeight, wz, impactSpd);
          const me = isMp ? this.mp.players.get(this.mp.localId) : null;
          if (res.stacked) {
            if (res.perfect) {
              this.audio.playBullseye();
              this.world.spawnBurst(new THREE.Vector3(wx, hitHeight + 1.0, wz), 0xfacc15, 22);
              this._showDropToast(`PERFECT STACK! ${res.height} CRATES (${(res.height * window.TowerStackArena.CRATE_H).toFixed(1)}m)`, 'bullseye');
            } else {
              this.audio.playChaChing();
              this.world.spawnBurst(new THREE.Vector3(wx, hitHeight + 1.0, wz), 0x4ade80, 14);
              this._showDropToast(`STACKED! ${res.height} CRATES (${(res.height * window.TowerStackArena.CRATE_H).toFixed(1)}m)`, 'good');
            }
          } else if (res.toppledCount > 0) {
            if (this.audio.playBump) this.audio.playBump();
            this.world.spawnBurst(new THREE.Vector3(wx, hitHeight + 0.8, wz), 0xef4444, 24);
            const why = res.reason === 'hard' ? 'DROPPED TOO HARD!' : 'TOO OFF-CENTER!';
            this._showDropToast(`${why} TOWER TOPPLED (-${res.toppledCount})!`, 'warn');
          } else {
            if (this.audio.playBump) this.audio.playBump();
            this._showDropToast('MISSED THE TOWER! GRAB ANOTHER CRATE', 'warn');
          }

          if (isMp) {
            this.mp.sendTowerEvent(mySlot, res.stackData, res.height, res.peak, {
              toppledCount: res.toppledCount,
              pilotName: me ? me.name : 'Pilot'
            });
            this._renderMpScoreboardHud();
          }
        }
      }
    }

    // ==================== MUSICAL HELIPADS (ELIMINATION VS + SOLO DEBUG) ====================
    _exitMusicalPadsMode() {
      this.musicalPadsMode = false;
      this.musicalPadsSolo = false;
      this.mpadsPhase = 'idle';
      this.mpadsLocalLocked = false;
      this.mpadsLocalLockedPad = -1;
      this.mpadsLocalEliminated = false;
      this.mpadsLandHoldSec = 0;
      if (this._mpadsRoundTimer) {
        clearTimeout(this._mpadsRoundTimer);
        this._mpadsRoundTimer = null;
      }
      if (this._mpadsCrashTimer) {
        clearTimeout(this._mpadsCrashTimer);
        this._mpadsCrashTimer = null;
      }
      if (this._mpadsBannerTimer) {
        clearTimeout(this._mpadsBannerTimer);
        this._mpadsBannerTimer = null;
      }
      if (this.audio && this.audio.stopMusicalPadsMusic) {
        this.audio.stopMusicalPadsMusic(false);
      }
      if (this.musicalPads) this.musicalPads.clear();
      if (this.heli) {
        this.heli.crashed = false;
        this.heli.exploded = false;
        this.heli.bladesBroken = false;
        if (this.heli.root) this.heli.root.visible = true;
        if (this.heli.ropeGroup) this.heli.ropeGroup.visible = true;
      }
      if (this.elCrashBanner) this.elCrashBanner.classList.add('hidden');
      const cHud = document.getElementById('course-hud');
      if (cHud) cHud.classList.add('hidden');
      const cBanner = document.getElementById('course-banner');
      if (cBanner) cBanner.classList.add('hidden');
      if (this.freeCamActive) this._toggleFreeCam(false);
      const fcBanner = document.getElementById('freecam-banner');
      if (fcBanner) fcBanner.classList.add('hidden');
    }

    _startMusicalPadsMode({ slotIdx = 0, extraLives = 0, isSolo = false } = {}) {
      if (!this.musicalPads && typeof window.MusicalPadsArena !== 'undefined') {
        this.musicalPads = new window.MusicalPadsArena(this.scene, getTerrainHeight);
      }
      if (!this.musicalPads) return;

      this._teardownAllMinigames();
      this.started = true;
      this.paused = false;
      this.dayComplete = false;
      this.musicalPadsMode = true;
      this.musicalPadsSolo = Boolean(isSolo);
      if (this.audio && this.audio.nextMusicalPadsSong) this.audio.nextMusicalPadsSong(); // a different song each time you play
      this.mpadsExtraLives = Math.max(0, Math.min(3, Number(extraLives) || 0));
      this.mpadsRound = 1;
      this.mpadsPhase = 'countdown';
      this.mpadsLocalLocked = false;
      this.mpadsLocalLockedPad = -1;
      this.mpadsLocalEliminated = false;
      this.mpadsLandHoldSec = 0;
      this.mpadsBounceCooldown = 0;
      this.mpadsNfzBuzzCooldown = 0;
      this.mpadsPadOwners = {};
      this.mpadsElimOrder = [];
      this.mpadsLives = {};

      const isMp = !isSolo && Boolean(this.mp && this.mp.active && this.mp.inShift);
      const totalLives = this.mpadsExtraLives + 1;
      if (isMp) {
        for (const p of this.mp.players.values()) {
          this.mpadsLives[p.id] = totalLives;
          p.score = totalLives * 100;
          p.trees = 0;
        }
      } else {
        this.mpadsLives.solo = totalLives;
      }

      // Fixed non-procedural Tree Orchard Map with leveled center clearing (identical every match!)
      // Skip expensive regenerateMap() on rematch if the exact fixed Musical Helipads arena map is already loaded!
      const cfg = window.MusicalPadsArena.CONFIG;
      const alreadyLoaded = Boolean(
        this.world &&
        this.world.mapState &&
        this.world.mapState.seed === cfg.fixedSeed &&
        this.world.mapState.musicalPadsArena
      );
      if (!alreadyLoaded && this.world && this.world.regenerateMap) {
        this.world.regenerateMap({
          seed: cfg.fixedSeed,
          season: 'autumn',
          forceNoOrchardClusters: true,
          forceNoPonds: true,
          musicalPadsArena: { x: cfg.x, z: cfg.z, y: cfg.y, radius: cfg.flatRadius }
        });
        this._buildTopoMapCanvas();
      }
      if (this.world && this.world._setHarvestPropsVisible) {
        this.world._setHarvestPropsVisible(false);
      }
      if (this.world && this.world.setTargetTree) {
        this.world.setTargetTree(null);
      }

      if (this.elFuelWrap) this.elFuelWrap.classList.add('hidden');
      if (this.elScoreWrap) this.elScoreWrap.classList.add('hidden');
      if (this.elLoading) this.elLoading.classList.add('hidden');
      if (this.elPauseMenu) this.elPauseMenu.classList.add('hidden');

      if (isMp) {
        this.mp.onMusicalPadsEvent = (msg) => this._mpadsHandleEvent(msg);
        this.mp.onPlayerRemoved = (pid) => {
          if (!this.musicalPadsMode || !this.mp || this.mp.role !== 'host') return;
          if (this.mpadsLives && typeof this.mpadsLives[pid] === 'number' && this.mpadsLives[pid] > 0) {
            this.mpadsLives[pid] = 0;
            if (!this.mpadsElimOrder.includes(pid)) this.mpadsElimOrder.push(pid);
            const alive = this._mpadsGetAliveIds();
            if (alive.length <= 1 && this.mpadsPhase !== 'match_over') {
              this._mpadsResolveRoundFromHost(true);
            }
          }
        };
        if (this.mp.role === 'host') {
          // Pre-build the arena immediately so frame 1 of the intro cutscene renders the full 2x arena & pads
          const initPadCount = Math.max(1, this.mp.players.size - 1);
          this.musicalPads.build(initPadCount);
          // Wait briefly so clients finish start_shift, then broadcast round 1 once (which also applies locally on host)
          this._mpadsRoundTimer = setTimeout(() => {
            if (this.musicalPadsMode && this.mp && this.mp.active && this.mp.inShift && this.mp.role === 'host') {
              this._mpadsBroadcastRoundStart(1);
            }
          }, 260);
        } else {
          // Place cleanly on start pad immediately while awaiting host's synced round_start
          const padCount = Math.max(1, this.mp.players.size - 1);
          this._mpadsApplyRoundStart(1, padCount, this.mpadsLives, []);
        }
      } else {
        // Solo Debug Practice: 3 pads inside the NFZ so David can test the full loop solo!
        this._mpadsApplyRoundStart(1, 3, { solo: totalLives }, []);
      }

      // Launch Musical Helipads Flight Controller briefing + 3-shot arena intro cutscene!
      this._startMpIntroCutscene(
        'musical_pads',
        'musical_pads_intro',
        "Pilots, have you ever played musical chairs? This game plays exactly the same. Wait for the music to stop and the no fly zone to be lifted. The first helicopter to land on a landing pad locks that pad down. The last helicopter to the landing pads loses a life. Don't be afraid to bump helicopters out of your way in order to secure your spot. Good luck.",
        'MUSICAL HELIPADS — STAY OUTSIDE THE RED NFZ!'
      );
    }

    _mpadsGetAliveIds() {
      if (this.musicalPadsSolo) return ['solo'];
      if (!this.mp) return [];
      const out = [];
      for (const p of this.mp.players.values()) {
        if ((this.mpadsLives[p.id] || 0) > 0) out.push(p.id);
      }
      return out;
    }

    _mpadsShowBanner(label, timeTxt, metaTxt, durationMs = 0) {
      const bn = document.getElementById('course-banner');
      if (!bn) return;
      const elL = document.getElementById('course-bn-label');
      const elT = document.getElementById('course-bn-time');
      const elM = document.getElementById('course-bn-meta');
      if (elL) elL.textContent = label || '';
      if (elT) elT.textContent = timeTxt || '';
      if (elM) elM.textContent = metaTxt || '';
      bn.classList.remove('hidden');
      if (this._mpadsBannerTimer) {
        clearTimeout(this._mpadsBannerTimer);
        this._mpadsBannerTimer = null;
      }
      if (durationMs > 0) {
        this._mpadsBannerTimer = setTimeout(() => {
          this._mpadsBannerTimer = null;
          if (bn) bn.classList.add('hidden');
        }, durationMs);
      }
    }

    _mpadsBroadcastRoundStart(roundNum) {
      if (!this.mp || this.mp.role !== 'host') return;
      const alive = this._mpadsGetAliveIds();
      const padCount = Math.max(1, alive.length - 1);
      this.mp.sendMusicalPadsEvent({
        kind: 'round_start',
        round: roundNum,
        padCount,
        livesMap: Object.assign({}, this.mpadsLives),
        elimOrder: this.mpadsElimOrder.slice()
      });
    }

    _mpadsApplyRoundStart(roundNum, padCount, livesMap, elimOrder) {
      if (!this.musicalPadsMode || !this.musicalPads) return;
      if (this._mpadsRoundTimer) {
        clearTimeout(this._mpadsRoundTimer);
        this._mpadsRoundTimer = null;
      }
      if (this._mpadsCrashTimer) {
        clearTimeout(this._mpadsCrashTimer);
        this._mpadsCrashTimer = null;
      }
      if (this.elCrashBanner) this.elCrashBanner.classList.add('hidden');
      this.mpadsRound = roundNum || 1;
      this.mpadsLives = Object.assign({}, livesMap || this.mpadsLives);
      this.mpadsElimOrder = Array.isArray(elimOrder) ? elimOrder.slice() : [];
      this.mpadsPadOwners = {};
      this.mpadsLocalLocked = false;
      this.mpadsLocalLockedPad = -1;
      this.mpadsLandHoldSec = 0;
      this.mpadsPhase = 'countdown';
      this.mpadsCountdownSec = 3.2;
      this.mpadsScrambleSec = 28.0;
      this.mpadsMusicStopInSec = 8.5 + Math.random() * 11.5; // Random 8.5s..20s interval

      if (this.audio && this.audio.stopMusicalPadsMusic) {
        this.audio.stopMusicalPadsMusic(false);
      }
      this.musicalPads.build(padCount);
      this.musicalPads.setNfzActive(true);
      for (let i = 0; i < this.musicalPads.pads.length; i++) {
        this.musicalPads.setPadState(i, 'standby');
      }

      const isMp = !this.musicalPadsSolo && Boolean(this.mp && this.mp.active && this.mp.inShift);
      const localId = isMp ? this.mp.localId : 'solo';
      const myLives = this.mpadsLives[localId] || 0;
      this.mpadsLocalEliminated = myLives <= 0;

      // Update remote heli visibility for eliminated players & snap AI controllers cleanly to start pads
      if (isMp && this.mp.remoteVisuals) {
        for (const [pid, rv] of this.mp.remoteVisuals.entries()) {
          const alive = (this.mpadsLives[pid] || 0) > 0;
          if (rv && rv.root) rv.root.visible = alive;
        }
      }
      if (isMp && this.mp.role === 'host' && this.mp.aiControllers) {
        for (const [aiId, ai] of this.mp.aiControllers.entries()) {
          const alive = (this.mpadsLives[aiId] || 0) > 0;
          ai.lastMpadsRound = this.mpadsRound;
          ai.landedOnPad = false;
          ai.claimedPadIdx = -1;
          ai.targetPadIdx = -1;
          if (alive) {
            const aiStart = this.musicalPads.getStartTransform(ai.slotIdx);
            const mCfg = (window.MusicalPadsArena && window.MusicalPadsArena.CONFIG) || { x: 260, z: 0 };
            ai.position.copy(aiStart.pos);
            ai.velocity.set(0, 0, 0);
            ai.yaw = aiStart.yaw;
            ai.orbitAngle = Math.atan2(aiStart.pos.z - mCfg.z, aiStart.pos.x - mCfg.x);
            ai.mpadsHoldTimer = 0;
            ai.mpadsReactionTimer = 0;
            ai.mpadsLastPhase = 'countdown';
            ai.pitch = 0;
            ai.roll = 0;
            ai.euler.set(0, ai.yaw, 0, 'YXZ');
            ai.quaternion.setFromEuler(ai.euler);
            const rv = this.mp.remoteVisuals && this.mp.remoteVisuals.get(aiId);
            if (rv) {
              rv.root.position.copy(aiStart.pos);
              rv.targetPos.copy(aiStart.pos);
              rv.root.quaternion.copy(ai.quaternion);
              rv.targetQuat.copy(ai.quaternion);
            }
          }
        }
      }

      const mySlot = isMp ? this.mp.getLocalSlotIndex() : 0;
      const startTr = this.musicalPads.getStartTransform(mySlot);

      if (this.mpadsLocalEliminated) {
        if (this.heli && this.heli.root) this.heli.root.visible = false;
        if (this.heli && this.heli.ropeGroup) this.heli.ropeGroup.visible = false;
        if (!this.freeCamActive) {
          this._toggleFreeCam(true);
          const cfg = window.MusicalPadsArena.CONFIG;
          if (this.freeCamPos) {
            this.freeCamPos.set(cfg.x + 195, cfg.y + 88, cfg.z + 195);
            const v = new THREE.Vector3(cfg.x - this.freeCamPos.x, cfg.y - this.freeCamPos.y, cfg.z - this.freeCamPos.z);
            this.freeCamYaw = Math.atan2(-v.x, -v.z);
            this.freeCamPitch = Math.atan2(v.y, Math.hypot(v.x, v.z));
          }
        }
      } else {
        if (this.freeCamActive) this._toggleFreeCam(false);
        if (this.heli) {
          if (this.heli.root) this.heli.root.visible = true;
          this.heli.reset(startTr.pos, startTr.yaw);
          this.heli.setBambiBucketMode(false);
          this.heli.fuel = 100;
          this.heli.fuelEmpty = false;
          if (this.heli.ropeGroup) this.heli.ropeGroup.visible = false;
          if (this.heli.hoverReticle) this.heli.hoverReticle.visible = true;
        }
      }

      if (isMp) this._renderMpScoreboardHud();
      this._mpadsUpdateHud();
    }

    _mpadsRespawnLocalAtStart() {
      if (!this.musicalPadsMode || !this.musicalPads || !this.heli || this.mpadsLocalEliminated || this.mpadsLocalLocked) return;
      const isMp = !this.musicalPadsSolo && Boolean(this.mp && this.mp.active && this.mp.inShift);
      const mySlot = isMp ? this.mp.getLocalSlotIndex() : 0;
      const startTr = this.musicalPads.getStartTransform(mySlot);
      if (this.elCrashBanner) this.elCrashBanner.classList.add('hidden');
      this.heli.reset(startTr.pos, startTr.yaw);
      this.heli.fuel = 100;
      this.heli.fuelEmpty = false;
      if (this.heli.ropeGroup) this.heli.ropeGroup.visible = false;
      this.mpadsLandHoldSec = 0;
      this._showDropToast('RESET TO STARTING PAD — GET BACK IN THE AIR!', 'warn');
    }

    _mpadsHandleEvent(msg) {
      if (!this.musicalPadsMode || !msg) return;
      const isMp = !this.musicalPadsSolo && Boolean(this.mp && this.mp.active && this.mp.inShift);
      const isHost = !isMp || (this.mp && this.mp.role === 'host');

      if (msg.kind === 'round_start') {
        this._mpadsApplyRoundStart(msg.round, msg.padCount, msg.livesMap, msg.elimOrder);
        return;
      }

      if (msg.kind === 'music_stop') {
        if (msg.round !== this.mpadsRound || this.mpadsPhase !== 'music') return;
        this.mpadsPhase = 'scramble';
        this.mpadsScrambleSec = 28.0;
        this.mpadsLandHoldSec = 0;
        if (this.audio && this.audio.stopMusicalPadsMusic) {
          this.audio.stopMusicalPadsMusic(true);
        }
        if (this.musicalPads) {
          this.musicalPads.setNfzActive(false);
          for (let i = 0; i < this.musicalPads.pads.length; i++) {
            if (!this.mpadsPadOwners[i]) {
              this.musicalPads.setPadState(i, 'open');
            }
          }
        }
        this._mpadsShowBanner('MUSIC STOPPED!', 'LAND NOW!', 'Land normally on any glowing GREEN helipad!', 2100);
        if (isMp) this._renderMpScoreboardHud();
        this._mpadsUpdateHud();
        return;
      }

      if (msg.kind === 'claim_req' && isHost) {
        if (msg.round !== this.mpadsRound || this.mpadsPhase !== 'scramble') return;
        const padIdx = Number(msg.padIdx);
        if (!Number.isInteger(padIdx) || !this.musicalPads || !this.musicalPads.pads[padIdx]) return;
        if (this.mpadsPadOwners[padIdx]) return; // Already claimed!
        const alreadyClaimed = Object.values(this.mpadsPadOwners).some((o) => o && o.id === msg.pilotId);
        if (alreadyClaimed) return;
        if ((this.mpadsLives[msg.pilotId] || 0) <= 0) return;

        if (isMp) {
          this.mp.sendMusicalPadsEvent({
            kind: 'pad_claimed',
            round: this.mpadsRound,
            padIdx,
            pilotId: msg.pilotId,
            pilotName: msg.pilotName || 'Pilot'
          });
        } else {
          this._mpadsHandleEvent({
            kind: 'pad_claimed',
            round: this.mpadsRound,
            padIdx,
            pilotId: msg.pilotId,
            pilotName: msg.pilotName || 'Pilot'
          });
        }
        return;
      }

      if (msg.kind === 'pad_claimed') {
        if (msg.round !== this.mpadsRound) return;
        const padIdx = Number(msg.padIdx);
        this.mpadsPadOwners[padIdx] = { id: msg.pilotId, name: msg.pilotName || 'Pilot' };
        if (this.musicalPads) {
          this.musicalPads.setPadState(padIdx, 'claimed', msg.pilotName || 'Pilot', msg.pilotId);
        }
        if (isMp) {
          const p = this.mp.players.get(msg.pilotId);
          if (p) p.trees = (p.trees || 0) + 1;
        }
        const localId = isMp ? this.mp.localId : 'solo';
        if (msg.pilotId === localId) {
          this.mpadsLocalLocked = true;
          this.mpadsLocalLockedPad = padIdx;
          const pad = this.musicalPads && this.musicalPads.pads[padIdx];
          if (pad && this.heli) {
            this.heli.position.set(pad.x, pad.y + 1.24, pad.z);
            this.heli.velocity.set(0, 0, 0);
            this.heli.angularVelocity.set(0, 0, 0);
            this.heli.onGround = true;
          }
          if (this.audio && this.audio.playPadClaimChime) this.audio.playPadClaimChime();
          this._showDropToast(`PAD ${padIdx + 1} CLAIMED — YOU ARE SAFE!`, 'bullseye');
        } else {
          if (this.audio && this.audio.playBump) this.audio.playBump();
          this._showDropToast(`${msg.pilotName || 'Pilot'} CLAIMED PAD ${padIdx + 1}!`, 'good');
        }
        if (isMp) this._renderMpScoreboardHud();
        this._mpadsUpdateHud();

        // Check if all pads are now claimed!
        const totalPads = this.musicalPads ? this.musicalPads.pads.length : 1;
        const claimedCount = Object.keys(this.mpadsPadOwners).length;
        if (this.musicalPadsSolo) {
          // Solo debug practice: claiming any pad finishes the practice round cleanly!
          this.mpadsPhase = 'round_over';
          this._mpadsShowBanner('PAD CLAIMED!', 'SAFE!', 'Starting next practice round...', 2400);
          this._mpadsRoundTimer = setTimeout(() => {
            if (this.musicalPadsMode && this.musicalPadsSolo) {
              this._mpadsApplyRoundStart(this.mpadsRound + 1, 3, this.mpadsLives, []);
            }
          }, 2600);
        } else if (isHost && claimedCount >= totalPads && this.mpadsPhase === 'scramble') {
          this._mpadsResolveRoundFromHost(false);
        }
        return;
      }

      if (msg.kind === 'round_end') {
        this.mpadsPhase = msg.matchOver ? 'match_over' : 'round_over';
        this.mpadsLives = Object.assign({}, msg.livesMap || this.mpadsLives);
        this.mpadsElimOrder = Array.isArray(msg.elimOrder) ? msg.elimOrder.slice() : this.mpadsElimOrder;
        if (this.audio && this.audio.stopMusicalPadsMusic) {
          this.audio.stopMusicalPadsMusic(false);
        }

        // Update player scores for ranked standings (winner highest, then reverse elim order)
        if (isMp) {
          for (const p of this.mp.players.values()) {
            const lv = this.mpadsLives[p.id] || 0;
            if (lv > 0) {
              p.score = 1000 + lv * 100 + (p.trees || 0);
            } else {
              const eIdx = this.mpadsElimOrder.indexOf(p.id);
              p.score = eIdx >= 0 ? (eIdx + 1) * 10 : 0;
            }
            const rv = this.mp.remoteVisuals && this.mp.remoteVisuals.get(p.id);
            if (rv && rv.root) rv.root.visible = lv > 0;
          }
          const myLv = this.mpadsLives[this.mp.localId] || 0;
          if (myLv <= 0 && !this.mpadsLocalEliminated) {
            this.mpadsLocalEliminated = true;
            if (this.heli && this.heli.root) this.heli.root.visible = false;
            if (this.heli && this.heli.ropeGroup) this.heli.ropeGroup.visible = false;
            if (!this.freeCamActive) this._toggleFreeCam(true);
            this._showDropToast('YOU ARE ELIMINATED — FREE CAM SPECTATING ENABLED!', 'warn');
          }
          this._renderMpScoreboardHud();
        }

        const losers = msg.losers || [];
        const loserSummary = losers.length > 0
          ? losers.map((l) => l.eliminated ? `${l.name} ELIMINATED!` : `${l.name} (-1 LIFE, ${l.livesLeft} LEFT)`).join(' · ')
          : 'ROUND COMPLETE';

        if (msg.matchOver) {
          this._mpadsShowBanner('MATCH COMPLETE!', `${msg.winnerName || 'WINNER'} WINS!`, loserSummary, 2800);
          if (isMp) {
            this._mpadsRoundTimer = setTimeout(() => {
              if (!this.musicalPadsMode) return;
              this.dayComplete = true;
              if (this.freeCamActive) {
                this.freeCamActive = false;
                const fcBanner = document.getElementById('freecam-banner');
                if (fcBanner) fcBanner.classList.add('hidden');
              }
              if (document.pointerLockElement) {
                try { document.exitPointerLock(); } catch (_) {}
              }
              if (this.audio) this.audio.updateRotor(false, 0, false, false);
              if (this.mp && this.mp.role === 'host' && this.mp.notifyShiftEnded) {
                this.mp.notifyShiftEnded();
              }
              this._showMpResultsModal();
            }, 2200);
          }
        } else {
          this._mpadsShowBanner(`ROUND ${msg.round} OVER`, loserSummary, 'Next round starting shortly...', 3000);
          if (isHost && isMp) {
            this._mpadsRoundTimer = setTimeout(() => {
              if (this.musicalPadsMode && this.mp && this.mp.active && this.mp.inShift) {
                this._mpadsBroadcastRoundStart(this.mpadsRound + 1);
              }
            }, 3300);
          }
        }
        this._mpadsUpdateHud();
      }
    }

    _mpadsResolveRoundFromHost(forcedByDisconnect = false) {
      if (!this.mp || this.mp.role !== 'host') return;
      const aliveBefore = this._mpadsGetAliveIds();
      const claimedIds = new Set(Object.values(this.mpadsPadOwners).map((o) => o && o.id).filter(Boolean));
      const losers = [];

      if (!forcedByDisconnect) {
        const unlanded = aliveBefore.filter((id) => !claimedIds.has(id));
        // Prevent rare simultaneous wipeout on timeout: if EVERY alive player would hit 0 lives, spare the first one
        const wouldWipeAll = unlanded.length === aliveBefore.length &&
          unlanded.every((id) => (this.mpadsLives[id] || 0) <= 1);
        for (let i = 0; i < unlanded.length; i++) {
          const pid = unlanded[i];
          if (wouldWipeAll && i === 0) continue;
          const nextLives = Math.max(0, (this.mpadsLives[pid] || 1) - 1);
          this.mpadsLives[pid] = nextLives;
          const p = this.mp.players.get(pid);
          const elim = nextLives <= 0;
          if (elim && !this.mpadsElimOrder.includes(pid)) {
            this.mpadsElimOrder.push(pid);
          }
          losers.push({
            id: pid,
            name: (p && p.name) || 'Pilot',
            livesLeft: nextLives,
            eliminated: elim
          });
        }
      }

      const aliveAfter = this._mpadsGetAliveIds();
      const matchOver = aliveAfter.length <= 1;
      const winnerId = aliveAfter.length > 0 ? aliveAfter[0] : (this.mpadsElimOrder[this.mpadsElimOrder.length - 1] || this.mp.localId);
      const winnerPlayer = this.mp.players.get(winnerId);

      this.mp.sendMusicalPadsEvent({
        kind: 'round_end',
        round: this.mpadsRound,
        losers,
        livesMap: Object.assign({}, this.mpadsLives),
        elimOrder: this.mpadsElimOrder.slice(),
        matchOver,
        winnerId,
        winnerName: (winnerPlayer && winnerPlayer.name) || 'Pilot'
      });
    }

    _mpadsUpdateHud() {
      const hud = document.getElementById('course-hud');
      if (!hud) return;
      if (!this.musicalPadsMode) {
        hud.classList.add('hidden');
        return;
      }
      hud.classList.remove('hidden');
      const elMode = document.getElementById('course-hud-mode');
      const elGate = document.getElementById('course-hud-gate');
      const elTimer = document.getElementById('course-hud-timer');
      const elBest = document.getElementById('course-hud-best');

      const openCnt = (this.musicalPads && this.musicalPads.pads)
        ? this.musicalPads.pads.filter((p) => p.state === 'open').length
        : 0;
      const totalPads = (this.musicalPads && this.musicalPads.pads) ? this.musicalPads.pads.length : 1;
      const localId = (!this.musicalPadsSolo && this.mp && this.mp.active) ? this.mp.localId : 'solo';
      const myLives = this.mpadsLives[localId] || 0;
      const hearts = myLives > 0 ? '♥'.repeat(Math.min(4, myLives)) : 'OUT';

      if (elMode) elMode.textContent = `MUSICAL HELIPADS · ROUND ${this.mpadsRound}`;
      if (elGate) {
        elGate.textContent = this.mpadsLocalEliminated
          ? 'SPECTATING (FREE CAM)'
          : this.mpadsLocalLocked
            ? 'PAD CLAIMED · SAFE!'
            : `LIVES: ${hearts} · PADS: ${this.mpadsPhase === 'scramble' ? openCnt : totalPads}`;
      }
      if (elTimer) {
        if (this.mpadsPhase === 'countdown') {
          elTimer.textContent = `START IN ${Math.max(1, Math.ceil(this.mpadsCountdownSec))}`;
        } else if (this.mpadsPhase === 'music') {
          elTimer.textContent = 'MUSIC PLAYING';
        } else if (this.mpadsPhase === 'scramble') {
          elTimer.textContent = `LAND NOW! ${Math.ceil(this.mpadsScrambleSec)}s`;
        } else {
          elTimer.textContent = 'ROUND OVER';
        }
      }
      if (elBest) {
        elBest.textContent = this.mpadsPhase === 'music'
          ? 'STAY OUTSIDE RED NFZ'
          : this.mpadsPhase === 'scramble'
            ? (this.mpadsLocalLocked ? 'LOCKED & INVULNERABLE' : 'LAND NORMALLY ON GREEN PAD')
            : (this.mpadsLocalEliminated ? 'WASD + MOUSE TO FLY CAM' : 'PREPARE FOR TAKEOFF');
      }
    }

    _updateMusicalPadsGameplay(dt, timeSec) {
      if (!this.musicalPadsMode || !this.musicalPads) return;
      this.musicalPads.update(dt, timeSec);
      if (this.mpadsBounceCooldown > 0) this.mpadsBounceCooldown = Math.max(0, this.mpadsBounceCooldown - dt);
      if (this.mpadsNfzBuzzCooldown > 0) this.mpadsNfzBuzzCooldown = Math.max(0, this.mpadsNfzBuzzCooldown - dt);

      const isMp = !this.musicalPadsSolo && Boolean(this.mp && this.mp.active && this.mp.inShift);
      const isHost = !isMp || (this.mp && this.mp.role === 'host');

      // 1. Pre-round 3-2-1 countdown
      if (this.mpadsPhase === 'countdown') {
        this.mpadsCountdownSec -= dt;
        const sec = Math.max(1, Math.ceil(this.mpadsCountdownSec));
        this._mpadsShowBanner(`ROUND ${this.mpadsRound}`, String(sec), 'Take off when music starts · Stay OUTSIDE the red No-Fly Zone!', 0);
        if (this.mpadsCountdownSec <= 0) {
          this.mpadsPhase = 'music';
          this._mpadsShowBanner('MUSIC ON!', 'FLY!', 'Circle outside the red NFZ until the music stops!', 1800);
          if (this.audio && this.audio.startMusicalPadsMusic) {
            this.audio.startMusicalPadsMusic();
          }
        }
        this._mpadsUpdateHud();
        return;
      }

      // 2. Music playing phase: enforce full-height NFZ bounce barrier + host random stop timer
      if (this.mpadsPhase === 'music') {
        if (!this.mpadsLocalEliminated && !this.mpadsLocalLocked && this.heli && !this.heli.crashed) {
          const hitNfz = this.musicalPads.enforceNfzBarrier(this.heli);
          if (hitNfz && this.mpadsNfzBuzzCooldown <= 0) {
            this.mpadsNfzBuzzCooldown = 0.65;
            if (this.audio && this.audio.playBump) this.audio.playBump();
            this._showDropToast('NO-FLY ZONE ACTIVE — STAY OUTSIDE UNTIL MUSIC STOPS!', 'warn');
          }
        }
        if (isHost) {
          this.mpadsMusicStopInSec -= dt;
          if (this.mpadsMusicStopInSec <= 0) {
            if (isMp) {
              this.mp.sendMusicalPadsEvent({ kind: 'music_stop', round: this.mpadsRound });
            } else {
              this._mpadsHandleEvent({ kind: 'music_stop', round: this.mpadsRound });
            }
          }
        }
      }

      // 3. Scramble phase: detect normal landing on an open pad + scramble timeout
      if (this.mpadsPhase === 'scramble') {
        this.mpadsScrambleSec = Math.max(0, this.mpadsScrambleSec - dt);
        if (!this.mpadsLocalEliminated && !this.mpadsLocalLocked && this.heli && !this.heli.crashed) {
          const padIdx = this.musicalPads.findOpenPadUnder(this.heli.position);
          const horizSpd = Math.hypot(this.heli.velocity.x, this.heli.velocity.z);
          const vertSpd = Math.abs(this.heli.velocity.y);
          // True normal landing required (skids down on pad, gentle speed, held 0.25s — skimming won't count!)
          if (padIdx >= 0 && this.heli.onGround && horizSpd < 2.8 && vertSpd < 2.2) {
            this.mpadsLandHoldSec += dt;
            if (this.mpadsLandHoldSec >= 0.25) {
              this.mpadsLandHoldSec = 0;
              const me = isMp ? this.mp.players.get(this.mp.localId) : null;
              const req = {
                kind: 'claim_req',
                round: this.mpadsRound,
                padIdx,
                pilotId: isMp ? this.mp.localId : 'solo',
                pilotName: (me && me.name) || 'Pilot'
              };
              if (isMp) this.mp.sendMusicalPadsEvent(req);
              else this._mpadsHandleEvent(req);
            }
          } else {
            this.mpadsLandHoldSec = Math.max(0, this.mpadsLandHoldSec - dt * 2.0);
          }
        }
        if (isHost && this.mpadsScrambleSec <= 0) {
          if (this.musicalPadsSolo) {
            this._showDropToast('TIME UP! STARTING NEXT PRACTICE ROUND...', 'warn');
            this._mpadsApplyRoundStart(this.mpadsRound + 1, 3, this.mpadsLives, []);
          } else {
            this._mpadsResolveRoundFromHost(false);
          }
        }
      }

      // 4. Strong elastic bounce on airborne heli-to-heli impacts (locked/claimed helis are pass-through ghosted!)
      if (isMp && !this.mpadsLocalEliminated && !this.mpadsLocalLocked && this.heli && !this.heli.crashed && this.mpadsBounceCooldown <= 0 && (this.mpadsPhase === 'music' || this.mpadsPhase === 'scramble')) {
        const claimedIds = new Set(Object.values(this.mpadsPadOwners).map((o) => o && o.id).filter(Boolean));
        if (this.mp.remoteVisuals) {
          for (const [pid, rv] of this.mp.remoteVisuals.entries()) {
            if (!rv || !rv.root || !rv.root.visible) continue;
            if ((this.mpadsLives[pid] || 0) <= 0) continue;
            if (claimedIds.has(pid)) continue; // Claimed helis are locked, invulnerable & pass-through!
            const rPos = rv.root.position;
            const dx = this.heli.position.x - rPos.x;
            const dy = this.heli.position.y - rPos.y;
            const dz = this.heli.position.z - rPos.z;
            const dist = Math.hypot(dx, dy, dz);
            if (dist < 5.4 && dist > 0.01) {
              const inv = 1 / dist;
              const nx = dx * inv;
              const ny = dy * inv;
              const nz = dz * inv;
              this.heli.velocity.x = nx * 15.5;
              this.heli.velocity.y = Math.max(3.5, ny * 6.5 + 3.5);
              this.heli.velocity.z = nz * 15.5;
              this.heli.position.x += nx * (5.6 - dist);
              this.heli.position.z += nz * (5.6 - dist);
              this.mpadsBounceCooldown = 0.45;
              if (this.audio && this.audio.playBump) this.audio.playBump();
              if (this.vfx && this.vfx.spawnHeliBumpSparks) {
                const mid = new THREE.Vector3(
                  (this.heli.position.x + rPos.x) * 0.5,
                  (this.heli.position.y + rPos.y) * 0.5,
                  (this.heli.position.z + rPos.z) * 0.5
                );
                this.vfx.spawnHeliBumpSparks(mid, 1.35);
                if (this.mp && this.mp.notifyVfx) {
                  this.mp.notifyVfx('sparks', mid, { nx, ny, nz, intensity: 1.35 });
                }
              }
              break;
            }
          }
        }
      }

      // Keep locked helicopter rock-steady & invulnerable on its claimed pad
      if (this.mpadsLocalLocked && this.mpadsLocalLockedPad >= 0 && this.heli) {
        const pad = this.musicalPads.pads[this.mpadsLocalLockedPad];
        if (pad) {
          this.heli.position.set(pad.x, pad.y + 1.24, pad.z);
          this.heli.velocity.set(0, 0, 0);
          this.heli.angularVelocity.set(0, 0, 0);
          this.heli.onGround = true;
        }
      }

      this._mpadsUpdateHud();
    }

    _startSoloCowDartsMode() {
      if (!this.cowDarts && typeof window.CowDartsArena !== 'undefined') {
        this.cowDarts = new window.CowDartsArena(this.scene, this.world);
      }
      if (!this.cowDarts) return;

      this._teardownAllMinigames();
      this.paused = false;
      this.started = true;
      this.dayComplete = false;
      if (this.world && this.world.clearDeliveredVisuals) this.world.clearDeliveredVisuals();
      this.padOrbitActive = false;
      this.hangarActive = false;
      this.tutorialActive = false;
      this.tutorialPending = false;
      this.tutorialModalOpen = false;
      this.tutorialFrozen = false;
      this.introCutsceneActive = false;
      if (this.elPauseMenu) this.elPauseMenu.classList.add('hidden');
      if (this.elLoading) this.elLoading.classList.add('fade-out');
      if (this.elMfdWrap) this.elMfdWrap.classList.remove('hidden');
      if (this.elFuelWrap) this.elFuelWrap.classList.add('hidden');
      if (this.elScoreWrap) this.elScoreWrap.classList.add('hidden');
      const wfHud = document.getElementById('wildfire-hud');
      if (wfHud) wfHud.classList.add('hidden');
      if (this.audio) {
        this.audio.init();
        if (this.audio.stopTitleMusic) this.audio.stopTitleMusic(350);
        if (this.audio.stopRadioVoice) this.audio.stopRadioVoice();
        if (this.audio.setMenuSilent) this.audio.setMenuSilent(false);
      }

      this.cowDartsMode = true;
      this.cowDartsSolo = true;
      this.cdSoloTotalScore = 0;
      this.cdSoloBestShot = 0;
      if (this.world && this.world.mapGroup) this.world.mapGroup.visible = false;
      if (this.world && this.world.civilianFuelTruck) this.world.civilianFuelTruck.visible = false;
      if (this.world && this.world.militaryFuelTruck) this.world.militaryFuelTruck.visible = false;
      this.cowDarts.setActive(true);
      this._resetFlight();
      if (this.world) {
        this.world.setTargetTree(null);
        this.world.setTruckTargetVisible(false);
      }
      this._handleCowDartsTurn({ turnIdx: 0, round: 1, activeId: 'solo' });
    }

    _advanceCowDartsTurn(turnIdx) {
      if (!this.cowDartsMode) return;
      if (this.cowDartsSolo) {
        if (turnIdx >= 3) {
          const cdBan = document.getElementById('cow-darts-score-banner');
          const elLbl = document.getElementById('cd-sb-label');
          const elPts = document.getElementById('cd-sb-pts');
          const elMeta = document.getElementById('cd-sb-meta');
          if (elLbl) elLbl.textContent = '3-ROUND SET COMPLETE!';
          if (elPts) elPts.textContent = `${(this.cdSoloTotalScore || 0).toLocaleString()} PTS`;
          if (elMeta) elMeta.textContent = `Best Shot: ${(this.cdSoloBestShot || 0).toLocaleString()} PTS · Starting new set...`;
          if (cdBan) cdBan.classList.remove('hidden');
          if (this._cdNextTurnTimer) clearTimeout(this._cdNextTurnTimer);
          this._cdNextTurnTimer = setTimeout(() => {
            this._cdNextTurnTimer = null;
            if (!this.cowDartsMode || !this.cowDartsSolo) return;
            this.cdSoloTotalScore = 0;
            this.cdSoloBestShot = 0;
            this._handleCowDartsTurn({ turnIdx: 0, round: 1, activeId: 'solo' });
          }, 3600);
          return;
        }
        this._handleCowDartsTurn({ turnIdx, round: turnIdx + 1, activeId: 'solo' });
        return;
      }
      if (!this.mp || this.mp.role !== 'host') return;
      const ordered = Array.from(this.mp.players.values())
        .filter((p) => !p.waitingForNextMatch)
        .sort((a, b) => (a.slotIdx || 0) - (b.slotIdx || 0));
      if (ordered.length === 0) return;
      const totalTurns = ordered.length * 3;
      if (turnIdx >= totalTurns) {
        this._finishWorkday();
        return;
      }
      const round = Math.floor(turnIdx / ordered.length) + 1;
      const activeP = ordered[turnIdx % ordered.length];
      this.mp.sendCowDartsTurn(turnIdx, round, activeP.id);
    }

    _handleCowDartsTurn(msg) {
      if (!msg || (!this.mp && !this.cowDartsSolo)) return;
      if (!this.cowDartsMode || !this.cowDarts) {
        this._pendingCowDartsTurn = msg;
        return;
      }
      const { turnIdx, round, activeId } = msg;
      this.cdTurnIdx = turnIdx;
      this.cdRound = round;
      this.cdActivePlayerId = activeId;
      this.cdPhase = 'flying';
      this.cdLaunchFoul = false;
      this.cowDarts.resetForTurn();

      const cdBan = document.getElementById('cow-darts-score-banner');
      if (cdBan) cdBan.classList.add('hidden');

      const isMyTurn = this.cowDartsSolo || (this.mp && activeId === this.mp.localId);
      const activeP = (!this.cowDartsSolo && this.mp) ? this.mp.players.get(activeId) : null;
      const activeName = this.cowDartsSolo
        ? (this.career && this.career.name ? this.career.name : 'Solo Pilot')
        : (activeP ? activeP.name : 'Pilot');

      const cdHud = document.getElementById('cow-darts-hud');
      const elTurn = document.getElementById('cd-hud-turn');
      const elSub = document.getElementById('cd-hud-sub');
      if (cdHud) cdHud.classList.remove('hidden');
      if (elTurn) {
        elTurn.textContent = this.cowDartsSolo
          ? `COW DARTS (SOLO) · ROUND ${round}/3 · ${(this.cdSoloTotalScore || 0).toLocaleString()} PTS`
          : (isMyTurn
            ? `YOUR TURN · ROUND ${round}/3`
            : `SPECTATING: ${activeName.toUpperCase()} · ROUND ${round}/3`);
        elTurn.classList.toggle('spectate', !isMyTurn);
      }
      if (elSub) {
        if (this.gpConnected && this.gamepadEnabled) {
          const dropIco = renderXboxIconHtml(this.gpBinds && this.gpBinds.regular ? this.gpBinds.regular.ropeDrop : { type: 'btn', index: 0 });
          elSub.innerHTML = isMyTurn
            ? `Hook the cow ahead &amp; press ${dropIco} to launch before the red NO-FLY ZONE!`
            : `<span class="xb-icon xb-stick">RS</span> Orbit &middot; <span class="xb-icon xb-trigger">LT</span>/<span class="xb-icon xb-trigger">RT</span> Zoom`;
        } else {
          elSub.textContent = isMyTurn
            ? 'Hook the cow ahead & swing-launch into the farm before the red NO-FLY ZONE!'
            : 'Drag mouse to orbit · Scroll wheel to zoom';
        }
      }

      if (this.heli) {
        if (this.heli.carriedTrees && this.heli.carriedTrees.length > 0) {
          this.heli.detachAllCarriedTrees();
        }
        if (isMyTurn) {
          const pad = window.CowDartsArena.PAD_POS;
          this.heli.reset(new THREE.Vector3(pad.x, pad.y + 1.24, pad.z), Math.PI);
          this.heli.fuel = 100;
          this.heli.fuelEmpty = false;
          if (this.heli.root) this.heli.root.visible = true;
          this.camWorldYaw = Math.PI;
          this.camYawOffset = 0;
          this.camPitchOffset = 0;
        } else {
          // Park & hide non-active pilot's helicopter cleanly while spectating
          const pad = window.CowDartsArena.PAD_POS;
          this.heli.reset(new THREE.Vector3(pad.x, 1.5, pad.z + 65), Math.PI);
          if (this.heli.root) this.heli.root.visible = false;
          this.cdSpecYaw = 0.65;
          this.cdSpecPitch = 0.30;
          this.cdSpecDist = 18.0;
        }
      }
      if (!this.cowDartsSolo) this._renderMpScoreboardHud();
    }

    _handleCowDartsPickup(msg) {
      if (!this.cowDartsMode || !this.cowDarts) return;
      const picked = Boolean(msg && msg.pickedUp);
      this.cowDarts.cowPickedUp = picked;
      if (this.cowDarts.pickupCow) this.cowDarts.pickupCow.visible = !picked;
      if (this.cowDarts.pickupRing) this.cowDarts.pickupRing.visible = !picked;
    }

    _handleCowDartsLaunch(msg) {
      if (!this.cowDartsMode || !this.cowDarts) return;
      this.cdPhase = 'cow_flight';
      this.cdLaunchFoul = Boolean(msg.nfzFoul);
      this.cowDarts.cowPickedUp = true;
      if (this.cowDarts.pickupCow) this.cowDarts.pickupCow.visible = false;
      if (this.cowDarts.pickupRing) this.cowDarts.pickupRing.visible = false;
      this.cowDarts.spawnFlyingCow(
        { x: msg.px, y: msg.py, z: msg.pz },
        { x: msg.vx, y: msg.vy, z: msg.vz }
      );
      if (msg.nfzFoul && this._showDropToast) {
        this._showDropToast('NO-FLY ZONE VIOLATION — 0 PTS!', 'miss');
      }
    }

    _handleCowDartsScore(msg) {
      if (!this.cowDartsMode) return;
      this.cdPhase = 'score_pause';
      const cdBan = document.getElementById('cow-darts-score-banner');
      const elLbl = document.getElementById('cd-sb-label');
      const elPts = document.getElementById('cd-sb-pts');
      const elMeta = document.getElementById('cd-sb-meta');
      if (elLbl) elLbl.textContent = msg.label || 'SCORE';
      if (elPts) elPts.textContent = `+${(msg.points || 0).toLocaleString()} PTS`;
      if (elMeta) {
        const distTxt = msg.dist < 500 ? `${msg.dist}m from bullseye` : 'NFZ Foul';
        elMeta.textContent = `${msg.pilotName || 'Pilot'} · ${distTxt} · Total: ${(msg.totalScore || 0).toLocaleString()} PTS`;
      }
      if (cdBan) cdBan.classList.remove('hidden');
      if (msg.points >= 500 && this.audio && this.audio.playBullseye) {
        this.audio.playBullseye();
      } else if (msg.points > 0 && this.audio && this.audio.playChaChing) {
        this.audio.playChaChing();
      } else if (this.audio && this.audio.playThud) {
        this.audio.playThud();
      }
      if (!this.cowDartsSolo) this._renderMpScoreboardHud();

      if (this.cowDartsSolo || (this.mp && this.mp.role === 'host')) {
        if (this._cdNextTurnTimer) clearTimeout(this._cdNextTurnTimer);
        this._cdNextTurnTimer = setTimeout(() => {
          this._cdNextTurnTimer = null;
          this._advanceCowDartsTurn(this.cdTurnIdx + 1);
        }, 3000);
      }
    }

    _detectOptimalQuality() {
      try {
        const gl = this.renderer && this.renderer.getContext ? this.renderer.getContext() : null;
        let gpu = '';
        if (gl) {
          const dbg = gl.getExtension('WEBGL_debug_renderer_info');
          if (dbg) gpu = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '').toLowerCase();
        }
        const cores = navigator.hardwareConcurrency || 4;
        const dpr = window.devicePixelRatio || 1;
        // Software / virtual GPUs -> Low for playable FPS
        if (/swiftshader|llvmpipe|software|microsoft basic render|mesa offscreen/.test(gpu)) return 'low';
        // Discrete gaming GPUs -> High
        if (/nvidia|geforce|rtx|gtx|radeon rx|arc a\d|apple m[2-9] (pro|max|ultra)/.test(gpu)) return 'high';
        // Explicitly detected integrated laptop / mobile GPUs -> Medium
        if (/intel|uhd|iris|hd graphics|radeon\(tm\)|vega|mali|adreno/.test(gpu) || cores <= 4) {
          return 'medium';
        }
      } catch (_) {}
      return 'high';
    }

    _applyGraphicsQuality(level, fromUser = false) {
      const q = (level === 'low' || level === 'medium' || level === 'high') ? level : 'medium';
      this.gfxQuality = q;
      if (fromUser) {
        this._gfxUserPinned = true;
        try { localStorage.setItem('hh_gfx_quality', q); } catch (_) {}
      }

      const dpr = window.devicePixelRatio || 1;
      if (this.renderer) {
        const sm = this.renderer.shadowMap;
        const prevEnabled = sm.enabled;
        const prevType = sm.type;
        if (q === 'low') {
          this.renderer.setPixelRatio(Math.max(0.5, Math.min(dpr, 1.0) * 0.55));
          this.renderer.shadowMap.enabled = false;
        } else if (q === 'medium') {
          this.renderer.setPixelRatio(Math.max(0.7, Math.min(dpr, 1.0) * 0.8));
          this.renderer.shadowMap.enabled = true;
          this.renderer.shadowMap.type = THREE.BasicShadowMap;
        } else {
          this.renderer.setPixelRatio(Math.min(dpr, 1.25));
          this.renderer.shadowMap.enabled = true;
          this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        }
        sm.needsUpdate = true;
        if (sm.enabled !== prevEnabled || sm.type !== prevType) this._syncShadowState();
      }
      if (this.camera) {
        this.camera.far = q === 'low' ? 5800 : q === 'medium' ? 7800 : 9500;
        this.camera.updateProjectionMatrix();
      }
      const sel = document.getElementById('sel-gfx-quality');
      if (sel && sel.value !== q) sel.value = q;

      // Keep crisp cel-shaded outlines on High & Medium (only strip background prop outlines on Low!)
      const showDistantOutlines = (q === 'high');
      const showBgOutlines = (q !== 'low');
      if (this.scene) {
        this.scene.traverse((o) => {
          if (!o.userData) return;
          if (o.userData._isDistantFoliageOutline) {
            o.visible = showDistantOutlines;
          } else if (o.userData._isBgCelOutline) {
            o.visible = showBgOutlines;
          }
        });
      }
    }

    // Shadow on/off and filter type are compiled into shaders, so a live quality change must rebuild every lit material.
    _syncShadowState() {
      const on = this.renderer.shadowMap.enabled;
      const scenes = [this.scene, this.hangarEnv && this.hangarEnv.scene, this.mp && this.mp._hangarEnv && this.mp._hangarEnv.scene];
      for (const root of new Set(scenes)) {
        if (!root) continue;
        root.traverse((o) => {
          if (o.isLight) {
            if (!on && o.castShadow) {
              o.castShadow = false;
              o.userData._castShadowOffForLow = true;
            } else if (on && o.userData._castShadowOffForLow) {
              o.castShadow = true;
              delete o.userData._castShadowOffForLow;
            }
          } else if (o.material) {
            for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m) m.needsUpdate = true;
          }
        });
      }
    }

    _renderMpScoreboardHud() {
      const hud = document.getElementById('mp-scoreboard-hud');
      if (!hud) return;
      if (!this.mp || !this.mp.active || !this.mp.inShift) {
        hud.classList.add('hidden');
        return;
      }
      hud.classList.remove('hidden');
      const gm = this.mp.gameMode;
      const isCowDarts = gm === 'cow_darts';
      const isTeamWf = gm === 'team_wildfire';
      const isFirestorm = gm === 'firestorm';
      const isTimeTrial = gm === 'time_trial';
      const isRace = gm === 'race';
      const isTreeThief = gm === 'tree_thief';
      const isStormCoop = gm === 'storm_coop';
      const isTeamCropDust = gm === 'team_cropdust';
      const isDustDevil = gm === 'dust_devil';
      const isTowerStack = gm === 'tower_stack';
      const isMusicalPads = gm === 'musical_pads';
      const isCourseMp = isTimeTrial || isRace;
      const isWfMp = isTeamWf || isFirestorm;
      const isVs = gm === 'timber_rush' || isCowDarts || isFirestorm || isCourseMp || isTreeThief || isTowerStack || isMusicalPads || isDustDevil;
      const elMode = document.getElementById('mp-sb-mode');
      const elRoom = document.getElementById('mp-sb-room');
      const elRows = document.getElementById('mp-sb-rows');
      const elFoot = document.getElementById('mp-sb-footer');
      if (elMode) {
        const tsRem = Math.ceil(this.towerTimerSec || 0);
        const tsStr = `${Math.floor(tsRem / 60)}:${String(tsRem % 60).padStart(2, '0')}`;
        elMode.textContent = isCowDarts
          ? `COW DARTS · R${this.cdRound || 1}/3`
          : isMusicalPads
            ? `MUSICAL PADS · R${this.mpadsRound || 1}`
            : isTowerStack
            ? `TOWER STACK · ${tsStr}`
            : isStormCoop
              ? 'STORM SUPPLY · CO-OP'
              : isTeamCropDust
                ? 'TEAM CROP DUST · CO-OP'
                : isDustDevil
                  ? 'DUST DEVIL · VS RACE'
                  : isTreeThief
                ? 'TREE THIEF · FIRST TO 5'
                : isTimeTrial
                  ? `TIME TRIAL · R${this.courseRound || 1}/3`
                  : isRace
                    ? `RACE · ${this.courseTotalLaps || 3} LAPS`
                    : isFirestorm
                      ? 'FIRESTORM · VS'
                      : isTeamWf
                        ? 'TEAM WILDFIRE · CO-OP'
                        : isVs
                          ? 'TIMBER RUSH · VS'
                          : 'TEAM HARVEST · CO-OP';
        elMode.classList.toggle('coop', !isVs);
      }
      if (elRoom) elRoom.textContent = `WO #${this.mp.roomCode || '----'}`;

      const ranked = this.mp.getRankedStandings();
      if (elRows) {
        elRows.innerHTML = '';
        ranked.forEach((p, idx) => {
          const row = document.createElement('div');
          const isLeader = isVs && idx === 0 && (isCourseMp ? (p.bestLapMs > 0 || p.raceProgress > 0) : (p.score || 0) > 0);
          const isMe = p.id === this.mp.localId;
          row.className = 'mp-sb-row' + (isLeader ? ' leader' : '') + (isMe ? ' me' : '');

          const left = document.createElement('div');
          left.className = 'mp-sb-left';
          const rk = document.createElement('span');
          rk.className = 'mp-sb-rank';
          rk.textContent = isVs ? `#${idx + 1}` : `P${(p.slotIdx || 0) + 1}`;
          const nm = document.createElement('span');
          nm.className = 'mp-sb-name';
          nm.textContent = `${p.name || 'Pilot'}${isMe ? ' (You)' : ''}`;
          left.append(rk, nm);

          const pay = document.createElement('span');
          pay.className = 'mp-sb-pay';
          pay.textContent = isCowDarts
            ? `${(p.score || 0).toLocaleString()} PTS`
            : isMusicalPads
              ? (() => {
                  const lv = (this.mpadsLives && typeof this.mpadsLives[p.id] === 'number') ? this.mpadsLives[p.id] : 0;
                  if (lv <= 0) return 'OUT';
                  const claimed = this.mpadsPadOwners && Object.values(this.mpadsPadOwners).some((o) => o && o.id === p.id);
                  const hearts = '♥'.repeat(Math.min(4, lv));
                  return claimed ? `${hearts} SAFE` : hearts;
                })()
              : isTowerStack
              ? `${p.score || 0} HIGH`
              : isStormCoop
                ? `${p.trees || 0} CRATES`
                : isTeamCropDust
                  ? `${p.trees || 0} FIELDS`
                  : isDustDevil
                    ? `${p.trees || 0} / ${this.cropFieldsTotal || 6} FIELDS`
                    : isTreeThief
                  ? `${p.score || 0} / 5`
                  : isTimeTrial
                    ? this._formatCourseTime(p.bestLapMs)
                    : isRace
                      ? (p.finishedRace ? this._formatCourseTime(p.totalTimeMs) : `L${Math.floor((p.raceProgress || 0) / 100) + 1}`)
                      : isWfMp
                        ? `${p.trees || 0} OUT`
                        : `$${(p.score || 0).toLocaleString()}`;

          row.append(left, pay);
          elRows.appendChild(row);
        });
      }

      if (elFoot) {
        if (isStormCoop) {
          elFoot.classList.remove('hidden');
          if (this.shiftEndingRTB) {
            const ls = this.mp.getLandedForEndStats ? this.mp.getLandedForEndStats() : { landed: 0, total: ranked.length };
            elFoot.innerHTML = `<span>RTB · LAND TO FINISH</span><span>LANDED ${ls.landed}/${ls.total}</span>`;
          } else {
            elFoot.innerHTML = `<span>FARMS SUPPLIED</span><span>${this.supplyDelivered || 0} / ${this.supplyTotal || 8}</span>`;
          }
        } else if (isTeamCropDust || isDustDevil) {
          elFoot.classList.remove('hidden');
          if (this.shiftEndingRTB) {
            const ls = this.mp.getLandedForEndStats ? this.mp.getLandedForEndStats() : { landed: 0, total: ranked.length };
            elFoot.innerHTML = `<span>RTB · LAND TO FINISH</span><span>LANDED ${ls.landed}/${ls.total}</span>`;
          } else if (isDustDevil) {
            elFoot.innerHTML = `<span>YOUR FIELDS</span><span>${this.cropFieldsCompleted || 0} / ${this.cropFieldsTotal || 6}</span>`;
          } else {
            elFoot.innerHTML = `<span>CREW FIELDS</span><span>${this.cropFieldsCompleted || 0} / ${this.cropFieldsTotal || 12}</span>`;
          }
        } else if (isMusicalPads) {
          const openCnt = (this.musicalPads && this.musicalPads.pads)
            ? this.musicalPads.pads.filter((pad) => pad.state === 'open').length
            : 0;
          elFoot.classList.remove('hidden');
          elFoot.innerHTML = this.mpadsPhase === 'scramble'
            ? `<span>OPEN PADS: ${openCnt}</span><span>${Math.ceil(this.mpadsScrambleSec || 0)}s LEFT</span>`
            : `<span>ROUND ${this.mpadsRound || 1}</span><span>${this.mpadsPhase === 'music' ? 'MUSIC PLAYING' : 'GET READY'}</span>`;
        } else if (isTowerStack) {
          const tsRem = Math.ceil(this.towerTimerSec || 0);
          elFoot.classList.remove('hidden');
          elFoot.innerHTML = `<span>TIME LEFT</span><span>${Math.floor(tsRem / 60)}:${String(tsRem % 60).padStart(2, '0')}</span>`;
        } else if (isTreeThief) {
          const holder = this.thiefHolderId ? this.mp.players.get(this.thiefHolderId) : null;
          elFoot.classList.remove('hidden');
          elFoot.innerHTML = holder
            ? `<span>CARRIER</span><span>${holder.name || 'Pilot'}${holder.id === this.mp.localId ? ' (YOU)' : ''}</span>`
            : `<span>TREE STATUS</span><span>OPEN — GRAB IT!</span>`;
        } else if (isWfMp) {
          const st = this.world && this.world.wildfireState;
          const burning = st ? st.burningCount : 0;
          const savedPct = st ? st.savedPct : 100;
          elFoot.classList.remove('hidden');
          if (this.shiftEndingRTB) {
            const ls = this.mp.getLandedForEndStats ? this.mp.getLandedForEndStats() : { landed: 0, total: ranked.length };
            elFoot.innerHTML = `<span>RTB · LAND TO FINISH</span><span>LANDED ${ls.landed}/${ls.total}</span>`;
          } else {
            elFoot.innerHTML = isTeamWf
              ? `<span>FIRES LEFT: ${burning}</span><span>ORCHARD ${savedPct}%</span>`
              : `<span>FIRES REMAINING</span><span>${burning} TREES</span>`;
          }
        } else if (!isVs) {
          const totalScore = ranked.reduce((acc, p) => acc + (p.score || 0), 0);
          const totalTrees = ranked.reduce((acc, p) => acc + (p.trees || 0), 0);
          elFoot.classList.remove('hidden');
          elFoot.innerHTML = `<span>CREW TOTAL (${totalTrees} TREES)</span><span>$${totalScore.toLocaleString()}</span>`;
        } else {
          elFoot.classList.add('hidden');
        }
      }
    }

    _handleMpWildfireEnd(won) {
      if (this.wfResultShown) return;
      this.wfResultShown = true;
      this._wfMpWon = Boolean(won);
      const wfHud = document.getElementById('wildfire-hud');
      if (wfHud) wfHud.classList.add('hidden');
      if (won) {
        this.audio.playBullseye();
      } else {
        this.audio.playLowFuelAlarm();
      }
      if (!this.dayComplete) {
        this._finishWorkday();
      }
    }

    _showMpResultsModal() {
      const modal = document.getElementById('mp-results-modal');
      const sbHud = document.getElementById('mp-scoreboard-hud');
      if (sbHud) sbHud.classList.add('hidden');
      if (!modal || !this.mp) return;

      const gm = this.mp.gameMode;
      const isCowDarts = gm === 'cow_darts';
      const isTeamWf = gm === 'team_wildfire';
      const isFirestorm = gm === 'firestorm';
      const isTimeTrial = gm === 'time_trial';
      const isRace = gm === 'race';
      const isTreeThief = gm === 'tree_thief';
      const isStormCoop = gm === 'storm_coop';
      const isTeamCropDust = gm === 'team_cropdust';
      const isDustDevil = gm === 'dust_devil';
      const isTowerStack = gm === 'tower_stack';
      const isMusicalPads = gm === 'musical_pads';
      const isCourseMp = isTimeTrial || isRace;
      const isWfMp = isTeamWf || isFirestorm;
      const isVs = gm === 'timber_rush' || isCowDarts || isFirestorm || isCourseMp || isTreeThief || isTowerStack || isMusicalPads || isDustDevil;
      const ranked = this.mp.getRankedStandings();
      const elKicker = document.getElementById('mp-res-kicker');
      const elTitle = document.getElementById('mp-res-title');
      const elWinner = document.getElementById('mp-res-winner');
      const elTable = document.getElementById('mp-res-table');
      const cHud = document.getElementById('course-hud');
      if (cHud) cHud.classList.add('hidden');
      const cBanner = document.getElementById('course-banner');
      if (cBanner) cBanner.classList.add('hidden');

      if (elKicker) {
        elKicker.textContent = isCowDarts
          ? `HELI-HARVEST LLC · COW DARTS · WO #${this.mp.roomCode}`
          : isMusicalPads
            ? `HELI-HARVEST LLC · MUSICAL HELIPADS · WO #${this.mp.roomCode}`
            : isTowerStack
            ? `HELI-HARVEST LLC · PRECISION TOWER STACK · WO #${this.mp.roomCode}`
            : isStormCoop
              ? `HELI-HARVEST LLC · STORM SUPPLY CONVOY · WO #${this.mp.roomCode}`
              : isTeamCropDust
                ? `HELI-HARVEST LLC · TEAM CROP DUST · WO #${this.mp.roomCode}`
                : isDustDevil
                  ? `HELI-HARVEST LLC · DUST DEVIL VS · WO #${this.mp.roomCode}`
                  : isTreeThief
                ? `HELI-HARVEST LLC · TREE THIEF (FIRST TO 5) · WO #${this.mp.roomCode}`
                : isTimeTrial
                  ? `HELI-HARVEST LLC · OBSTACLE TIME TRIAL · WO #${this.mp.roomCode}`
                  : isRace
                    ? `HELI-HARVEST LLC · OBSTACLE RACE (${this.courseTotalLaps || 3} LAPS) · WO #${this.mp.roomCode}`
                    : isFirestorm
                      ? `HELI-HARVEST LLC · FIRESTORM VS · WO #${this.mp.roomCode}`
                      : isTeamWf
                        ? `HELI-HARVEST LLC · TEAM WILDFIRE · WO #${this.mp.roomCode}`
                        : isVs
                          ? `HELI-HARVEST LLC · TIMBER RUSH VS · WO #${this.mp.roomCode}`
                          : `HELI-HARVEST LLC · TEAM HARVEST · WO #${this.mp.roomCode}`;
      }
      if (elTitle) {
        if (isTeamWf) {
          elTitle.textContent = this._wfMpWon === false ? 'ORCHARD LOST' : 'WILDFIRE EXTINGUISHED!';
        } else {
          elTitle.textContent = isCowDarts
            ? 'COW DARTS RESULTS'
            : isMusicalPads
              ? 'MUSICAL HELIPADS RESULTS'
              : isTowerStack
              ? 'TOWER STACK RESULTS'
              : isStormCoop
                ? 'STORM CONVOY COMPLETE!'
                : isTeamCropDust
                  ? 'TEAM CROP DUST COMPLETE!'
                  : isDustDevil
                    ? 'DUST DEVIL RESULTS'
                    : isTreeThief
                  ? 'TREE THIEF RESULTS'
                  : isTimeTrial
                    ? 'TIME TRIAL RESULTS'
                    : isRace
                      ? 'RACE RESULTS'
                      : isFirestorm
                        ? 'FIRESTORM RESULTS'
                        : isVs
                          ? 'TIMBER RUSH RESULTS'
                          : 'CREW SHIFT COMPLETE';
        }
      }
      // Team / Co-op modes credit earnings back to the active profile's singleplayer bank (VS modes do NOT)
      let bankDeposited = 0;
      let payoutBreakdown = '';
      if (!isVs && this.career) {
        if (isStormCoop) {
          bankDeposited = 5000;
          payoutBreakdown = `Co-op Mission Reward: +$${bankDeposited.toLocaleString()}`;
        } else if (isTeamCropDust) {
          // Team Crop Dust (Co-op): $3,000 per field completed + Crew Bonus (2P=20%, 3P=30%, 4P=50%!)
          const myEntry = ranked.find((p) => p.id === this.mp.localId);
          const myFields = myEntry ? Math.max(0, myEntry.trees || 0) : 0;
          const basePay = myFields * 3000;
          const pCount = Math.max(1, ranked.length);
          const bonusRate = pCount >= 4 ? 0.50 : pCount === 3 ? 0.30 : pCount === 2 ? 0.20 : 0;
          const crewBonus = Math.round(basePay * bonusRate);
          bankDeposited = basePay + crewBonus;
          const pctLabel = Math.round(bonusRate * 100);
          payoutBreakdown = bonusRate > 0
            ? `${myFields} Field${myFields === 1 ? '' : 's'} ($${basePay.toLocaleString()}) + ${pctLabel}% Crew Bonus ($${crewBonus.toLocaleString()}) = +$${bankDeposited.toLocaleString()}`
            : `${myFields} Field${myFields === 1 ? '' : 's'} × $3,000 = +$${bankDeposited.toLocaleString()}`;
        } else if (isTeamWf) {
          bankDeposited = this._wfMpWon === false ? 0 : 5000;
          payoutBreakdown = bankDeposited > 0 ? `Co-op Wildfire Reward: +$${bankDeposited.toLocaleString()}` : '';
        } else {
          // Team Harvest (normal): Personal earnings + Team Share Bonus (2P=10%, 3P=15%, 4P=20% of equal split of total!)
          const myEntry = ranked.find((p) => p.id === this.mp.localId);
          const myPersonal = myEntry ? Math.max(0, myEntry.score || 0) : 0;
          const totalTeam = ranked.reduce((acc, p) => acc + Math.max(0, p.score || 0), 0);
          const pCount = Math.max(1, ranked.length);
          const bonusRate = pCount >= 4 ? 0.20 : pCount === 3 ? 0.15 : pCount === 2 ? 0.10 : 0;
          const equalShare = totalTeam / pCount;
          const teamBonus = Math.round(equalShare * bonusRate);
          bankDeposited = myPersonal + teamBonus;
          const pctLabel = Math.round(bonusRate * 100);
          payoutBreakdown = bonusRate > 0
            ? `Your Earnings: $${myPersonal.toLocaleString()} + ${pctLabel}% of Crew Average ($${teamBonus.toLocaleString()}) = +$${bankDeposited.toLocaleString()}`
            : `Your Earnings: +$${bankDeposited.toLocaleString()}`;
        }
        if (!this._mpBankCreditedThisShift) {
          this._mpBankCreditedThisShift = true;
          if (bankDeposited > 0) {
            this.career.bank = (this.career.bank || 0) + bankDeposited;
            this.career.totalEarnings = (this.career.totalEarnings || 0) + bankDeposited;
          }
          if (!isStormCoop && !isTeamWf && !isTeamCropDust) {
            const myEntry = ranked.find((p) => p.id === this.mp.localId);
            if (myEntry && myEntry.trees) {
              this.career.totalTrees = (this.career.totalTrees || 0) + (myEntry.trees || 0);
            }
          }
          this._saveCareer();
          this._syncBankLabels();
        }
      }
      const bankNote = '';
      const elBankLine = document.getElementById('mp-res-bank-line');
      const elPayoutDetail = document.getElementById('mp-res-payout-detail');
      const elBankVal = document.getElementById('mp-res-bank-val');
      if (elBankLine) {
        if (!isVs && bankDeposited > 0 && this.career) {
          elBankLine.classList.remove('hidden');
          if (elPayoutDetail) elPayoutDetail.textContent = payoutBreakdown;
          if (elBankVal) elBankVal.textContent = `$${(this.career.bank || 0).toLocaleString()}`;
        } else {
          elBankLine.classList.add('hidden');
        }
      }

      if (elWinner) {
        elWinner.className = 'mp-res-winner' + (isVs ? ' vs' : '');
        if (isMusicalPads && ranked.length > 0) {
          const top = ranked[0];
          elWinner.textContent = `WINNER: ${top.name || 'Pilot'} — LAST PILOT STANDING!`;
        } else if (isTowerStack && ranked.length > 0) {
          const top = ranked[0];
          const tied = ranked.length > 1 && (ranked[1].score || 0) === (top.score || 0);
          const htM = ((top.score || 0) * (window.TowerStackArena ? window.TowerStackArena.CRATE_H : 2.2)).toFixed(1);
          elWinner.textContent = tied
            ? `TIE GAME! TALLEST TOWER: ${top.score || 0} CRATES (${htM}m)`
            : `WINNER: ${top.name || 'Pilot'} — ${top.score || 0} CRATES (${htM}m TALL)!`;
        } else if (isStormCoop) {
          const totalCrates = ranked.reduce((acc, p) => acc + (p.trees || 0), 0);
          elWinner.textContent = `ALL ${this.supplyTotal || totalCrates} SNOWED-IN FARMS SUPPLIED!${bankNote}`;
        } else if (isTeamCropDust) {
          elWinner.textContent = `ALL ${this.cropFieldsTotal || 12} VALLEY CROP FIELDS DUSTED CLEAN!`;
        } else if (isDustDevil && ranked.length > 0) {
          const wName = this._dustDevilWinnerName || (ranked[0] && ranked[0].name) || 'Pilot';
          elWinner.textContent = `WINNER: ${wName.toUpperCase()} — FIRST TO FINISH ALL ${this.cropFieldsTotal || 6} FIELDS!`;
        } else if (isTreeThief && ranked.length > 0) {
          const top = ranked[0];
          elWinner.textContent = `WINNER: ${top.name || 'Pilot'} — ${top.score || 0} / 5 PTS!`;
        } else if (isTimeTrial && ranked.length > 0) {
          const top = ranked[0];
          elWinner.textContent = `1ST PLACE: ${top.name || 'Pilot'} — BEST LAP ${this._formatCourseTime(top.bestLapMs)}!`;
        } else if (isRace && ranked.length > 0) {
          const top = ranked[0];
          elWinner.textContent = `1ST PLACE: ${top.name || 'Pilot'} — ${this._formatCourseTime(top.totalTimeMs)} (BEST LAP ${this._formatCourseTime(top.bestLapMs)})`;
        } else if (isFirestorm && ranked.length > 0) {
          const top = ranked[0];
          const tied = ranked.length > 1 && (ranked[1].trees || 0) === (top.trees || 0);
          const valStr = `${top.trees || 0} TREES EXTINGUISHED`;
          elWinner.textContent = tied
            ? `TIE GAME! TOP SCORE: ${valStr}`
            : `WINNER: ${top.name || 'Pilot'} — ${valStr}!`;
        } else if (isTeamWf) {
          const st = this.world && this.world.wildfireState;
          const totalOut = ranked.reduce((acc, p) => acc + (p.trees || 0), 0);
          const savedPct = st ? st.savedPct : 0;
          elWinner.textContent = this._wfMpWon === false
            ? `FAIL: FIRE REACHED 100% OF THE ORCHARD (${totalOut} TREES EXTINGUISHED)`
            : `VICTORY! ${totalOut} TREES EXTINGUISHED · ${savedPct}% ORCHARD SAVED!${bankNote}`;
        } else if (isVs && ranked.length > 0) {
          const top = ranked[0];
          const tied = ranked.length > 1 && (ranked[1].score || 0) === (top.score || 0);
          const valStr = isCowDarts
            ? `${(top.score || 0).toLocaleString()} PTS`
            : `$${(top.score || 0).toLocaleString()}`;
          elWinner.textContent = tied
            ? `TIE GAME! TOP SCORE: ${valStr}`
            : `WINNER: ${top.name || 'Pilot'} — ${valStr}!`;
        } else {
          const totalScore = ranked.reduce((acc, p) => acc + (p.score || 0), 0);
          const totalTrees = ranked.reduce((acc, p) => acc + (p.trees || 0), 0);
          elWinner.textContent = `CREW PAYOUT: $${totalScore.toLocaleString()} · ${totalTrees} TREES LOADED${bankNote}`;
        }
      }

      if (elTable) {
        elTable.innerHTML = '';
        ranked.forEach((p, idx) => {
          const row = document.createElement('div');
          row.className = 'mp-res-row' + (isVs && idx === 0 ? ' first' : '');

          const rk = document.createElement('div');
          rk.className = 'mp-res-rank';
          rk.textContent = isVs ? `#${idx + 1}` : `P${(p.slotIdx || 0) + 1}`;

          const pilot = document.createElement('div');
          pilot.className = 'mp-res-pilot';
          const pName = document.createElement('strong');
          pName.textContent = `${p.name || 'Pilot'}${p.id === this.mp.localId ? ' (You)' : ''}`;
          const pHeli = document.createElement('span');
          pHeli.textContent = p.heliName || 'Robin';
          pilot.append(pName, pHeli);

          const stats = document.createElement('div');
          stats.className = 'mp-res-stats';
          const sPay = document.createElement('strong');
          sPay.textContent = isCowDarts
            ? `${(p.score || 0).toLocaleString()} PTS`
            : isMusicalPads
              ? (idx === 0 ? 'WINNER' : `ELIMINATED`)
              : isTowerStack
              ? `${p.score || 0} CRATES`
              : isStormCoop
                ? `${p.trees || 0} CRATES`
                : isTeamCropDust
                  ? `${p.trees || 0} FIELDS`
                  : isDustDevil
                    ? (p.id === this._dustDevilWinnerId ? 'WINNER' : `${p.trees || 0} / ${this.cropFieldsTotal || 6} FIELDS`)
                    : isTreeThief
                  ? `${p.score || 0} / 5 PTS`
                  : isTimeTrial
                    ? this._formatCourseTime(p.bestLapMs)
                    : isRace
                      ? (p.finishedRace ? this._formatCourseTime(p.totalTimeMs) : 'DNF')
                      : isWfMp
                        ? `${p.trees || 0} TREES`
                        : `$${(p.score || 0).toLocaleString()}`;
          const sTrees = document.createElement('span');
          sTrees.textContent = isCowDarts
            ? `${p.trees || 0} throw${(p.trees || 0) === 1 ? '' : 's'}`
            : isMusicalPads
              ? `${p.trees || 0} pad${(p.trees || 0) === 1 ? '' : 's'} claimed`
              : isTowerStack
              ? `${((p.score || 0) * (window.TowerStackArena ? window.TowerStackArena.CRATE_H : 2.2)).toFixed(1)}m · peak ${p.trees || 0}`
              : isStormCoop
                ? 'delivered in storm'
                : isTeamCropDust
                  ? 'fields dusted'
                  : isDustDevil
                    ? `${p.trees || 0} of 6 fields dusted`
                    : isTreeThief
              ? `${p.score || 0} tree${(p.score || 0) === 1 ? '' : 's'} stolen & delivered`
              : isTimeTrial
              ? `best lap (${p.runs || 0} run${(p.runs || 0) === 1 ? '' : 's'})`
              : isRace
                ? `best lap ${this._formatCourseTime(p.bestLapMs)}`
                : isWfMp
                  ? 'extinguished'
                  : `${p.trees || 0} tree${(p.trees || 0) === 1 ? '' : 's'}`;
          stats.append(sPay, sTrees);

          row.append(rk, pilot, stats);
          elTable.appendChild(row);
        });
      }

      // Only the Host can trigger Restart or Back to Hangar after a multiplayer match
      const isHost = !this.mp || !this.mp.active || this.mp.role === 'host';
      const btnResRestart = document.getElementById('btn-mp-res-restart');
      const btnResLobby = document.getElementById('btn-mp-res-lobby');
      if (btnResRestart) {
        btnResRestart.disabled = !isHost;
        btnResRestart.style.opacity = isHost ? '' : '0.45';
        btnResRestart.style.cursor = isHost ? '' : 'not-allowed';
        btnResRestart.textContent = isHost ? 'Restart' : 'Restart (Host)';
      }
      if (btnResLobby) {
        btnResLobby.disabled = !isHost;
        btnResLobby.style.opacity = isHost ? '' : '0.45';
        btnResLobby.style.cursor = isHost ? '' : 'not-allowed';
        btnResLobby.textContent = isHost ? 'Hangar' : 'Hangar (Host)';
      }

      modal.classList.remove('hidden');
    }

    setPaused(paused) {
      this.paused = paused;
      this.keys = {};
      this._syncKeyOverlay();
      this.mouseDragging = false;
      this.elPauseMenu.classList.toggle('hidden', !paused);
      if (paused) {
        this._syncPauseHangarAvailability();
        const btnEndShift = document.getElementById('btn-end-shift');
        if (btnEndShift) {
          const inWildfire = Boolean(this.wildfireMode);
          const strandedOutOfFuel = Boolean(this.heli && (this.heli.fuelEmpty || this.heli.fuel <= 0.05) && this.heli.onGround);
          const disableEnd = inWildfire && !strandedOutOfFuel;
          btnEndShift.disabled = disableEnd;
          btnEndShift.style.opacity = disableEnd ? '0.42' : '';
          btnEndShift.style.cursor = disableEnd ? 'not-allowed' : '';
          btnEndShift.title = disableEnd ? 'Finish the active wildfire mission to end your shift' : '';
        }
      }
      if (paused && this.btnReplay) {
        const hasReplay = this.replayFrames.length >= 6;
        this.btnReplay.disabled = !hasReplay;
        const recSec = hasReplay
          ? Math.min(
              this.REPLAY_MAX_SEC,
              this.replayFrames[this.replayFrames.length - 1].t - this.replayFrames[0].t
            ).toFixed(1)
          : '0.0';
        this.btnReplay.textContent = hasReplay
          ? `Instant Replay (Last ${recSec}s)`
          : 'Instant Replay (Fly to record)';
      }
      if (paused) {
        this.audio.updateRotor(false, 0, false, false);
        if (document.pointerLockElement === this.canvas && document.exitPointerLock) {
          document.exitPointerLock();
        }
      } else {
        if (this.audio && this.audio.setMenuSilent) this.audio.setMenuSilent(false);
        if (this.audio && this.audio.setHelicopterModel) this.audio.setHelicopterModel(this.heliModel);
        this.lastTime = performance.now();
      }
      this._syncControlsLegendUi();
      this._syncKidModeUi();
    }

    _toggleKidTakeoff() {
      if (!this.started || this.paused || this.replayActive || !this.heli || this.heli.crashed) return;
      this.audio.init();
      if (this.heli.fuelEmpty && !this.kidAirborne) {
        this._showDropToast('OUT OF FUEL — LANDED', 'miss');
        return;
      }
      this.kidAirborne = !this.kidAirborne;
      if (this.kidAirborne) {
        const fwd = this.heli.getLocalForward();
        this.kidYaw = Math.atan2(fwd.x, fwd.z);
        this.heli.onGround = false;
        this._showDropToast('AUTO TAKE OFF · HOVERING', 'bullseye');
      } else {
        this._showDropToast('AUTO LANDING...');
      }
      this._syncControlsLegendUi();
      this._syncKidModeUi();
    }

    _syncKidModeUi() {
      if (!this.elKidDock) return;
      const showDock =
        this.kidMode &&
        this.started &&
        !this.paused &&
        !this.replayActive &&
        !this.dayComplete &&
        !this.tutorialModalOpen;
      this.elKidDock.classList.toggle('hidden', !showDock);
      const kb = this.gpBinds.kid;
      const toIcon = this.gpConnected ? ` ${renderXboxIconHtml(kb.takeoffLand)}` : ' <kbd>T</kbd>';
      const rpIcon = this.gpConnected ? ` ${renderXboxIconHtml(kb.ropeDrop)}` : ' <kbd>Space</kbd>';
      if (this.btnKidTakeoff) {
        this.btnKidTakeoff.innerHTML = this.kidAirborne
          ? `LAND${toIcon}`
          : `TAKE OFF${toIcon}`;
        this.btnKidTakeoff.classList.toggle('airborne', this.kidAirborne);
      }
      if (this.btnKidRope && this.heli) {
        this.btnKidRope.innerHTML = !this.heli.ropeLowered
          ? `LOWER ROPE${rpIcon}`
          : this.heli.carriedTrees.length > 0
            ? `DROP TREE${rpIcon}`
            : `RETRACT ROPE${rpIcon}`;
      }
      const elHints = document.getElementById('kid-dock-hints');
      if (elHints) {
        if (this.gpConnected) {
          elHints.innerHTML = `
            <span>${renderXboxIconHtml(kb.fwdBack)} Forward / Back</span>
            <span>${renderXboxIconHtml(kb.turn)} Turn</span>
            <span>${renderXboxIconHtml(kb.camera)} Camera</span>
            <span>Auto Hover</span>
          `;
        } else {
          elHints.innerHTML = `
            <span><kbd>&uarr;</kbd><kbd>&darr;</kbd> Forward / Back</span>
            <span><kbd>&larr;</kbd><kbd>&rarr;</kbd> Coordinated Turn</span>
            <span>Auto Hover Height</span>
          `;
        }
      }
    }

    _syncControlsLegendUi() {
      if (!this.elControlsMini) return;
      const reg = this.gpBinds.regular;
      const kid = this.gpBinds.kid;
      if (this.gpConnected) {
        if (this.kidMode) {
          this.elControlsMini.innerHTML = `
            <div>${renderXboxIconHtml(kid.fwdBack)} Forward/Back · ${renderXboxIconHtml(kid.turn)} Coordinated Turn</div>
            <div>${renderXboxIconHtml(kid.takeoffLand)} Take Off / Land · ${renderXboxIconHtml(kid.ropeDrop)} Rope / Drop</div>
            <div>${renderXboxIconHtml(kid.camera)} Camera · ${renderXboxIconHtml(kid.pause)} Pause · Auto-Follow Cam</div>
          `;
        } else {
          this.elControlsMini.innerHTML = `
            <div>${renderXboxIconHtml(reg.pitch)} Pitch · ${renderXboxIconHtml(reg.roll)} Roll · ${reg.yawAxis.index >= 0 ? renderXboxIconHtml(reg.yawAxis) : `${renderXboxIconHtml(reg.yawLeft)} ${renderXboxIconHtml(reg.yawRight)}`} Yaw</div>
            <div>${reg.collAxis.index >= 0 ? renderXboxIconHtml(reg.collAxis) : `${renderXboxIconHtml(reg.collUp)} / ${renderXboxIconHtml(reg.collDown)}`} Collective · ${renderXboxIconHtml(reg.ropeDrop)} Rope / Drop</div>
            <div>${renderXboxIconHtml(reg.camera)} Cam · ${renderXboxIconHtml(reg.assists)} Assists · ${renderXboxIconHtml(reg.lights)} Lights · Auto-Follow Cam</div>
          `;
        }
      } else if (this.kidMode) {
        this.elControlsMini.innerHTML = `
          <div><kbd>&uarr;</kbd><kbd>&darr;</kbd> Forward / Back · <kbd>&larr;</kbd><kbd>&rarr;</kbd> Coordinated Turn</div>
          <div><kbd>T</kbd> Auto Take Off / Land · <kbd>Space</kbd> Lower Rope / Drop Tree</div>
          <div><kbd>C</kbd> Camera · <kbd>L</kbd> Lights · <kbd>R</kbd> Reset · Auto Hover Active</div>
        `;
      } else {
        const kb = (a) => formatKeyCode((this.kbBinds && this.kbBinds[a]) || DEFAULT_KB_BINDS[a]);
        this.elControlsMini.innerHTML = `
          <div><kbd>${kb('pitchFwd')}</kbd><kbd>${kb('pitchBack')}</kbd> Pitch · <kbd>${kb('rollLeft')}</kbd><kbd>${kb('rollRight')}</kbd> Roll · <kbd>${kb('yawLeft')}</kbd><kbd>${kb('yawRight')}</kbd> Yaw</div>
          <div><kbd>${kb('collUp')}</kbd> / <kbd>${kb('collDown')}</kbd> Collective · <kbd>${kb('ropeDrop')}</kbd> Deploy / Drop</div>
          <div><kbd>Mouse</kbd> Free Look · <kbd>${kb('centerCam')}</kbd> Center · <kbd>${kb('camera')}</kbd> Cam · <kbd>${kb('lights')}</kbd> Lights · <kbd>R</kbd> Reset</div>
        `;
      }
    }

    _openOptionsModal() {
      this.optionsModalOpen = true;
      const btnReset = document.getElementById('btn-reset');
      const isMpShift = Boolean(this._isMultiplayerShift && this._isMultiplayerShift());
      if (btnReset) btnReset.classList.toggle('hidden', !this.started || isMpShift);
      if (this.elPauseMenu) this.elPauseMenu.classList.add('hidden');
      if (this.elOptionsModal) this.elOptionsModal.classList.remove('hidden');
      this._setOptionsTab(this.activeOptionsTab || 'main');
      this._syncPauseToggleLabels();
      this._syncControlsLegendUi();
    }

    _closeOptionsModal() {
      this.optionsModalOpen = false;
      if (this.elOptionsModal) this.elOptionsModal.classList.add('hidden');
      if (this.elPauseMenu && this.started && this.paused) this.elPauseMenu.classList.remove('hidden');
    }

    _teardownAllMinigames() {
      this._closeJobBoard();
      this.job = null; // each start function sets its own job again
      this.cowEscapeAt = -1;
      // Cancel any pending end-shift fade or intro-cutscene timers so stale callbacks never fire across modes
      if (this._endShiftFadeTimer) {
        clearTimeout(this._endShiftFadeTimer);
        this._endShiftFadeTimer = null;
      }
      if (this._introCutsceneTimer) {
        clearTimeout(this._introCutsceneTimer);
        this._introCutsceneTimer = null;
      }
      if (this._crashEndTimer) {
        clearTimeout(this._crashEndTimer);
        this._crashEndTimer = null;
      }
      this._crashEndScheduled = false;
      this.shiftCrashed = false;
      this.overtimeActive = false;
      this.overtimeUsedThisShift = false;
      this.overtimeElapsed = 0;
      this.shiftEndedEarly = false;
      if (this.world) this.world.overtimeNightMode = false;
      this.treeThiefMode = false;
      this.thiefHolderId = null;
      this.towerStackMode = false;
      if (this.towerStack) this.towerStack.clear();
      if (this.world && this.world.setAreaCleared) {
        this.world.setAreaCleared(null);
      }
      if (this.fallingTowerCrates && this.fallingTowerCrates.length > 0) {
        for (const fc of this.fallingTowerCrates) {
          if (fc && fc.mesh && fc.mesh.parent) fc.mesh.parent.remove(fc.mesh);
        }
        this.fallingTowerCrates = [];
      }
      if (this._clearThiefLooseTree) this._clearThiefLooseTree();
      if (this._exitCourseMode) this._exitCourseMode();
      if (this.cowDartsMode && this._exitCowDartsMode) this._exitCowDartsMode();
      if (this.musicalPadsMode && this._exitMusicalPadsMode) this._exitMusicalPadsMode();
      this.shiftCrashReason = '';
      this.introCutsceneActive = false;
      this.introCutsceneKind = null;
      this._hideRadioCaption();

      // 1b. Tear down Crop Dusting (strictly isolated to Crop Dusting mode — zero residue in any other mode!)
      if (this.cropDustMode || this.cropDustDone || this.cropDustCompletedThisShift) {
        this.cropDustMode = false;
        this.cropDustMpMode = null;
        this._localCropSpraying = false;
        this.cropDustDone = false;
        this.cropDustCompletedThisShift = false;
        this.cropChemLevel = 100;
        this.cropFieldsCompleted = 0;
        this.cropFieldsTotal = 0;
        this.cropCoveragePct = 0;
        if (this.heli && this.heli.setCropDustMode) this.heli.setCropDustMode(false);
        if (this.world && this.world.clearCropDusting) this.world.clearCropDusting();
        const cdHud = document.getElementById('cropdust-hud');
        if (cdHud) cdHud.classList.add('hidden');
        const cdRes = document.getElementById('cropdust-result-modal');
        if (cdRes) cdRes.classList.add('hidden');
      }

      // 1. Tear down Storm Supply Drop
      if (
        this.supplyDropMode ||
        this.supplyDropDone ||
        this.supplyDropCompletedThisShift ||
        this.stormWind ||
        this._stormGust ||
        this._activeWindVec ||
        (this.world && this.world.stormMode)
      ) {
        this.supplyDropMode = false;
        this.supplyDropDone = false;
        this.supplyDropCompletedThisShift = false;
        this.stormWind = null;
        this._stormGust = null;
        this._activeWindVec = null;
        this._forceMapRegenNextShift = true;
        if (this.world) this.world.clearSupplyDrop();
      }
      if (this.fallingSupplies && this.fallingSupplies.length > 0) {
        for (const fs of this.fallingSupplies) {
          if (fs && fs.mesh) this.scene.remove(fs.mesh);
        }
        this.fallingSupplies = [];
      }
      const supModalEl = document.getElementById('supply-result-modal');
      if (supModalEl) supModalEl.classList.add('hidden');

      // 2. Tear down Cow Roundup
      if (this.cowRoundupMode || this.cowRoundupDone || this.cowRoundupCompletedThisShift) {
        this.cowRoundupMode = false;
        this.cowRoundupDone = false;
        this.cowRoundupCompletedThisShift = false;
        if (this.world) this.world.clearCowRoundup();
      }
      if (this.fallingCows && this.fallingCows.length > 0) {
        for (const fc of this.fallingCows) {
          if (fc && fc.mesh) this.scene.remove(fc.mesh);
        }
        this.fallingCows = [];
      }
      const cowModalEl = document.getElementById('cow-result-modal');
      if (cowModalEl) cowModalEl.classList.add('hidden');

      // 3. Tear down Wildfire Mode (without recursively invoking _startNewDay!)
      if (this.wildfireMode || (this.world && this.world.wildfireMode) || this._wfDropGroup) {
        this.wildfireMode = false;
        this.wfBucketFill = 0;
        this.wfResultShown = false;
        this.wfWinDialoguePlayed = false;
        this.wfAwaitingLanding = false;
        this.wfAlertOpen = false;
        if (this._wfDropGroup) {
          this._wfDropGroup.traverse((o) => {
            if (o.geometry) try { o.geometry.dispose(); } catch (_) {}
            if (o.material) {
              const ms = Array.isArray(o.material) ? o.material : [o.material];
              ms.forEach((m) => { try { m.dispose(); } catch (_) {} });
            }
          });
          this.scene.remove(this._wfDropGroup);
          this._wfDropGroup = null;
        }
        this.wfWaterDrops = [];
        if (this.heli && this.heli.setBambiBucketMode) this.heli.setBambiBucketMode(false);
        if (this.world && this.world.wildfireMode) {
          this.world.exitWildfireMode();
          this._buildTopoMapCanvas();
        }
      }
      ['wildfire-hud', 'wildfire-result-modal', 'wildfire-alert-modal'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.classList.add('hidden');
      });

      if (this.world && this.world._setHarvestPropsVisible) {
        this.world._setHarvestPropsVisible(true);
      }
    }

    _returnToMainMenu() {
      this._leaveTestFlight();
      if (this.vfx) {
        this.vfx.clear();
        this.vfx.hideAllExhaust();
      }
      this._exitCowDartsMode();
      if (this.mp) this.mp.leaveRoom();
      if (this.elMpChatWrap) this.elMpChatWrap.classList.add('hidden');
      const chatLog = document.getElementById('mp-chat-log');
      if (chatLog) chatLog.innerHTML = '';
      const sbHud = document.getElementById('mp-scoreboard-hud');
      if (sbHud) sbHud.classList.add('hidden');
      const resModal = document.getElementById('mp-results-modal');
      if (resModal) resModal.classList.add('hidden');
      this._teardownAllMinigames();
      if (this.freeCamActive) {
        this.freeCamActive = false;
        const fcBanner = document.getElementById('freecam-banner');
        if (fcBanner) fcBanner.classList.add('hidden');
      }
      this.optionsModalOpen = false;
      this.gpModalOpen = false;
      this.kbModalOpen = false;
      this.kbListening = null;
      this.inputSetupOpen = false;
      this.flightModeModalOpen = false;
      this._tutorialModeChosenThisRun = false;
      this.paused = false;
      this.started = false;
      this._needsFreshMapOnPlay = true;
      this.dayElapsed = 0;
      this.dayComplete = false;
      this.shiftEndingRTB = false;
      this.endShiftFading = false;
      this.padOrbitActive = false;
      this.hangarActive = false;
      this.tutorialActive = false;
      this.tutorialModalOpen = false;
      this.tutorialFrozen = false;
      // Reset shift counters so SHIFT PAY & LOADED never leak into the next shift!
      this.score = 0;
      this.shiftPay = 0;
      this.treesLoaded = 0;
      if (this.heli && this.heli.setMultiplayerBalanced) this.heli.setMultiplayerBalanced(false);
      if (this.world && this.world.clearDeliveredVisuals) this.world.clearDeliveredVisuals();
      this.bullseyeCount = 0;
      this.outsideCount = 0;
      this.streak = 0;
      this.shiftDropLog = [];
      this.shiftBasePay = 0;
      this.shiftBonusPay = 0;
      this.shiftMultiBonusPay = 0;
      this.shiftFuelSpend = 0;
      // Preserve incomplete tutorial state (do NOT mark tutorialCompleted = true when returning to menu!)
      this.tutorialPending = !Boolean(this.career && this.career.tutorialCompleted);
      this._clearTutorialZooms();
      this._hideRadioCaption();
      if (this.heli && this.heli.cockpit) this.heli.cockpit.forceRestore();
      this.wasPointerLocked = false;
      this.keys = {};
      if (this.audio.setMenuSilent) this.audio.setMenuSilent(true);
      if (this.audio.startTitleMusic) this.audio.startTitleMusic();
      this.audio.updateRotor(false, 0, false, false);
      if (this.elFadeCurtain) this.elFadeCurtain.classList.remove('active');
      if (this.elSummaryModal) this.elSummaryModal.classList.add('hidden');
      if (this.elRadioBanner) this.elRadioBanner.classList.add('hidden');
      if (this.elHangarOverlay) this.elHangarOverlay.classList.add('hidden');
      if (this.elPauseMenu) this.elPauseMenu.classList.add('hidden');
      if (this.elOptionsModal) this.elOptionsModal.classList.add('hidden');
      if (this.elGpModal) this.elGpModal.classList.add('hidden');
      if (this.elKbModal) this.elKbModal.classList.add('hidden');
      ['debug-modal', 'fs-prompt-popup', 'input-setup-modal', 'flight-mode-modal'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.classList.add('hidden');
      });
      if (this.elTutModal) this.elTutModal.classList.add('hidden');
      if (this.elTutPopup) this.elTutPopup.classList.add('hidden');
      if (this.elTutBanner) this.elTutBanner.classList.add('hidden');
      if (this.elCamHint) this.elCamHint.classList.add('hidden');
      ['score-wrap', 'mfd-wrap', 'fuel-wrap', 'key-overlay'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.classList.add('hidden');
      });
      if (this.elLoading) {
        this.elLoading.style.display = '';
        this.elLoading.classList.remove('fade-out', 'hidden');
      }
      this._pickRandomMenuDroneShot();
      this.lastClockStr = '';
      this._resetFlight();
      this._updateDayClockHud();
      this._syncKidModeUi();
      if (document.pointerLockElement === this.canvas && document.exitPointerLock) {
        document.exitPointerLock();
      }
      if (document.fullscreenElement) {
        if (navigator.keyboard && navigator.keyboard.unlock) {
          try {
            navigator.keyboard.unlock();
          } catch (_) {}
        }
        if (document.exitFullscreen) {
          try {
            const p = document.exitFullscreen();
            if (p && typeof p.catch === 'function') p.catch(() => {});
          } catch (_) {}
        }
      }
    }

    _openInputSetupModal() {
      this.inputSetupOpen = true;
      this._waitingForOnboardingPad = false;
      this._onboardingGamepadFlow = false;
      const modal = document.getElementById('input-setup-modal');
      const chooseEl = document.getElementById('input-setup-choose');
      const waitEl = document.getElementById('input-setup-wait');
      if (chooseEl) chooseEl.classList.remove('hidden');
      if (waitEl) waitEl.classList.add('hidden');
      if (modal) modal.classList.remove('hidden');
    }

    _closeInputSetupModal() {
      this.inputSetupOpen = false;
      this._waitingForOnboardingPad = false;
      const modal = document.getElementById('input-setup-modal');
      if (modal) modal.classList.add('hidden');
    }

    _openFlightModeOnboardingModal() {
      this._flightModeOnboardingFlow = true;
      this.flightModeModalOpen = true;
      const fmModal = document.getElementById('flight-mode-modal');
      if (fmModal) fmModal.classList.remove('hidden');
      if (document.pointerLockElement) {
        try { document.exitPointerLock(); } catch (_) {}
      }
    }

    _proceedAfterInputSetup() {
      // From the title screen, Play now lands in the indoor hangar; Start Shift launches the day.
      this._openHangar('home');
    }

    _launchShiftFromHangar() {
      if (!this.hangarActive) return;
      this.hangarReturnTo = 'launch';
      this._closeHangar();
    }

    _beginShiftAfterHangar() {
      this.started = true;
      this.paused = false;
      this.wasPointerLocked = false;
      if (this.heli && this.heli.ropeGroup) this.heli.ropeGroup.visible = true;
      if (this.menuDroneGroup) this.menuDroneGroup.visible = false;
      if (this.elLoading) this.elLoading.classList.add('fade-out');
      ['score-wrap', 'mfd-wrap', 'fuel-wrap'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.classList.remove('hidden');
      });
      if (this.elKeyOverlay) {
        this.elKeyOverlay.classList.toggle('hidden', !this.keyOverlayEnabled);
      }
      this.audio.init();
      if (this.audio.stopTitleMusic) this.audio.stopTitleMusic(450);
      if (this.audio.setMenuSilent) this.audio.setMenuSilent(false);
      this._syncKidModeUi();
      this.lastTime = performance.now();
      const elFsPopup = document.getElementById('fs-prompt-popup');
      if (elFsPopup && !document.fullscreenElement) {
        elFsPopup.classList.remove('hidden');
      } else if (this.tutorialPending && !this.tutorialActive) {
        this._startTutorial();
      } else {
        this._startNewDay();
      }
    }

    _openGamepadModal(isOnboarding = false) {
      this.gpModalOpen = true;
      this.gpEndsEdit = false;
      this.gpListening = null;
      this._onboardingGamepadFlow = Boolean(isOnboarding);
      const btnClose = document.getElementById('btn-gp-close');
      if (btnClose) btnClose.textContent = this._onboardingGamepadFlow ? 'OK' : 'Done';
      this.gpModalTab = this.kidMode ? 'kid' : 'regular';
      if (this.elOptionsModal) this.elOptionsModal.classList.add('hidden');
      if (this.elPauseMenu) this.elPauseMenu.classList.add('hidden');
      if (this.elGpModal) this.elGpModal.classList.remove('hidden');
      this._renderGamepadBindList();
    }

    _closeGamepadModal() {
      const wasOnboarding = Boolean(this._onboardingGamepadFlow);
      this._onboardingGamepadFlow = false;
      this.gpModalOpen = false;
      this.gpEndsEdit = false;
      this.gpListening = null;
      const btnClose = document.getElementById('btn-gp-close');
      if (btnClose) btnClose.textContent = 'Done';
      if (this.elGpModal) this.elGpModal.classList.add('hidden');
      if (wasOnboarding) {
        if (this.career) {
          this.career.inputSetupDone = true;
          this._saveCareer();
        }
        this._syncControlsLegendUi();
        this._syncKidModeUi();
        this._refreshRadioCaptionDisplay();
        if (this.career && !this.career.flightModeSetupDone) {
          this._openFlightModeOnboardingModal();
        } else {
          this._proceedAfterInputSetup();
        }
        return;
      }
      if (this.optionsModalOpen && this.elOptionsModal) {
        this.elOptionsModal.classList.remove('hidden');
      } else if (this.elPauseMenu && this.paused) {
        this.elPauseMenu.classList.remove('hidden');
      }
      this._syncControlsLegendUi();
      this._syncKidModeUi();
    }

    _renderGamepadBindList() {
      if (!this.elGpBindList) return;
      if (this.gpListening) this.gpEndsEdit = false;
      const btnEnds = document.getElementById('btn-gp-ends');
      if (btnEnds) {
        btnEnds.textContent = this.gpEndsEdit ? 'Done Setting' : 'Set Endpoints';
        btnEnds.classList.toggle('on', Boolean(this.gpEndsEdit));
      }
      const btnEndsReset = document.getElementById('btn-gp-ends-reset');
      if (btnEndsReset) btnEndsReset.classList.toggle('hidden', !this.gpEndsEdit);
      if (this.elGpTabReg) this.elGpTabReg.classList.toggle('active', this.gpModalTab === 'regular');
      if (this.elGpTabKid) this.elGpTabKid.classList.toggle('active', this.gpModalTab === 'kid');
      const modeBinds = this.gpBinds[this.gpModalTab];
      this.elGpBindList.innerHTML = '';
      const axisCount = Math.max(4, this._gpAxisCount || 0);
      for (const actionKey of Object.keys(modeBinds)) {
        const b = modeBinds[actionKey];
        const stickKey = GP_AXIS_REPLACES[actionKey];
        if (stickKey && modeBinds[stickKey] && modeBinds[stickKey].index >= 0) continue; // a stick does this job now
        const isStickRow = Boolean(GP_STICK_ROWS[actionKey]);
        const canBeOff = actionKey === 'yawAxis' || actionKey === 'collAxis';
        const isFreeCam = actionKey === 'freeCam';
        if (isFreeCam && b.index >= 0 && gpStickInUse(modeBinds, b.index)) b.index = -1; // flying comes first
        const defB = DEFAULT_GAMEPAD_BINDS[this.gpModalTab][actionKey];
        const isListening =
          this.gpListening &&
          this.gpListening.mode === this.gpModalTab &&
          this.gpListening.action === actionKey;
        const isAxis = b.type === 'axis' && b.index >= 0;
        const isInverted = isAxis && defB && (b.dir || 1) !== (defB.dir || 1);
        const invertBtnHtml = isAxis
          ? `<button class="btn-gp-invert${isInverted ? ' inverted' : ''}" title="Reverse stick axis direction">${isInverted ? 'Reversed' : 'Reverse'}</button>`
          : '';
        let pickHtml = '';
        if (isStickRow) {
          const n = Math.max(axisCount, isAxis ? b.index + 1 : 0);
          pickHtml = `<select class="gp-axis-pick" title="Pick the stick channel by hand">${canBeOff ? `<option value="-1"${isAxis ? '' : ' selected'}>Buttons</option>` : isAxis ? '' : `<option value="-1" selected>B${b.index}</option>`}`;
          for (let a = 0; a < n; a++) pickHtml += `<option value="${a}"${isAxis && b.index === a ? ' selected' : ''}>AX ${a}</option>`;
          pickHtml += '</select>';
        }
        if (isFreeCam) {
          pickHtml = `<select class="gp-axis-pick" title="Pick a stick you don't fly with"><option value="-1">Off</option>`;
          for (let a = 0; a + 1 < Math.max(axisCount, b.index + 2); a += 2) {
            const used = gpStickInUse(modeBinds, a);
            const name = axisCount <= 4 ? (a === 0 ? 'Left Stick' : 'Right Stick') : `AX ${a} + ${a + 1}`;
            pickHtml += `<option value="${a}"${b.index === a ? ' selected' : ''}${used ? ' disabled' : ''}>${name}${used ? ' (in use)' : ''}</option>`;
          }
          pickHtml += '</select>';
        }
        const chanTag = isAxis ? `AX ${b.index}` : `B${b.index}`;
        const row = document.createElement('div');
        row.className = `gp-bind-row${isListening ? ' listening' : ''}`;
        row.dataset.action = actionKey;
        row.innerHTML = `
          <span class="gp-bind-label">${b.label}</span>
          <div class="gp-bind-right">
            ${isListening ? '<span style="color:#b45309;font-size:11px;font-weight:900;">Move/Press...</span>' : isStickRow || isFreeCam ? pickHtml : `<span class="gp-bind-chan">${chanTag}</span>${renderXboxIconHtml(b)}`}
            ${invertBtnHtml}
            ${isFreeCam ? '' : `<button class="btn-gp-rebind">${isListening ? 'Cancel' : 'Rebind'}</button>`}
          </div>
        `;
        const pick = row.querySelector('.gp-axis-pick');
        if (pick) {
          pick.addEventListener('change', (e) => {
            e.stopPropagation();
            const idx = Number(pick.value);
            if (idx < 0 && !canBeOff && !isFreeCam) return;
            if (isFreeCam && idx >= 0 && gpStickInUse(modeBinds, idx)) return;
            if (b.index !== idx) { delete b.lo; delete b.hi; } // endpoints belong to the old axis
            if (!isFreeCam) b.type = 'axis';
            b.index = idx;
            this.gpListening = null;
            localStorage.setItem(GAMEPAD_BINDS_STORAGE, JSON.stringify(this.gpBinds));
            this._renderGamepadBindList();
            this._syncControlsLegendUi();
            this._syncKidModeUi();
          });
        }
        const invBtn = row.querySelector('.btn-gp-invert');
        if (invBtn) {
          invBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            b.dir = -(b.dir || 1);
            localStorage.setItem(GAMEPAD_BINDS_STORAGE, JSON.stringify(this.gpBinds));
            this._renderGamepadBindList();
          });
        }
        const rebindBtn = row.querySelector('.btn-gp-rebind');
        if (rebindBtn) rebindBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          if (isListening) {
            this.gpListening = null;
          } else {
            this.gpListening = { mode: this.gpModalTab, action: actionKey, armDelay: 0.2 };
          }
          this._renderGamepadBindList();
        });
        this.elGpBindList.appendChild(row);
      }
      if (this.elGpListenNote) {
        this.elGpListenNote.innerHTML = this.gpEndsEdit
          ? '<strong>Endpoints:</strong> move each stick all the way both ways. The dark band shows how far it reached. Drag the two handles to the ends of that band, then click <strong>Done Setting</strong>.'
          : this.gpListening
          ? GP_STICK_ROWS[this.gpListening.action]
            ? `<strong>Listening...</strong> ${GP_STICK_ROWS[this.gpListening.action]}, or click its live channel on the right.`
            : '<strong>Listening...</strong> Press any button, flip a switch, move any stick, or click a live channel on the right.'
          : 'Click <strong>Rebind</strong>, then press a button or move a stick. For a stick you can also pick its channel (AX) from the list. Wrong way round? Click <strong>Reverse</strong>.';
      }
    }

    // Free cam on a spare stick: look around while it's pushed, then the view settles back behind the helicopter
    _updateGpFreeCam(binds, axes, dz, dt) {
      const b = binds.freeCam;
      if (!b || b.index < 0 || gpStickInUse(binds, b.index)) {
        this._gpLookHold = 0;
        return;
      }
      const x = dz(axes[b.index] || 0, 0.14);
      const y = dz(axes[b.index + 1] || 0, 0.14);
      if (x || y) {
        this._gpLookHold = 0.8;
        const inCockpit = this.cameraMode === 1;
        if (inCockpit) this.camYawOffset = THREE.MathUtils.clamp(this.camYawOffset - x * 2.4 * dt, -2.6, 2.6);
        else this.camWorldYaw -= x * 2.4 * dt;
        this.camPitchOffset = THREE.MathUtils.clamp(this.camPitchOffset + y * 1.6 * (this.invertCamY ? -1 : 1) * dt, -0.95, 1.15);
      } else if (this._gpLookHold > 0) {
        this._gpLookHold -= dt;
      } else if (this.cameraMode === 1) {
        const back = Math.exp(-4.0 * dt); // the chase views settle by themselves, the cockpit needs it done here
        this.camYawOffset *= back;
        this.camPitchOffset *= back;
      }
    }

    // The stick actions (pitch, roll, yaw, collective) that use this axis on the open tab
    _gpSticksOnAxis(a) {
      const m = this.gpBinds[this.gpModalTab];
      return Object.keys(GP_STICK_ROWS).filter((k) => m[k] && m[k].type === 'axis' && m[k].index === a);
    }

    _toggleGpEndsEdit(on) {
      this.gpEndsEdit = on;
      this.gpListening = null;
      this._gpReach = [];
      this._renderGamepadBindList();
    }

    _resetGpEnds() {
      const m = this.gpBinds[this.gpModalTab];
      for (const k of Object.keys(GP_STICK_ROWS)) if (m[k]) { delete m[k].lo; delete m[k].hi; }
      localStorage.setItem(GAMEPAD_BINDS_STORAGE, JSON.stringify(this.gpBinds));
      this._gpReach = [];
    }

    _wireGpEndHandle(handle, track, a, side) {
      const move = (e) => {
        const box = track.getBoundingClientRect();
        let v = THREE.MathUtils.clamp(((e.clientX - box.left) / box.width) * 2 - 1, -1, 1);
        for (const k of this._gpSticksOnAxis(a)) {
          const b = this.gpBinds[this.gpModalTab][k];
          const ends = gpEnds(b);
          if (side === 'lo') v = Math.min(v, ends.hi - 0.2);
          else v = Math.max(v, ends.lo + 0.2);
          b.lo = ends.lo;
          b.hi = ends.hi;
          b[side] = Math.round(v * 100) / 100;
        }
      };
      handle.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        handle.setPointerCapture(e.pointerId);
        handle.onpointermove = move;
      });
      const end = (e) => {
        if (!handle.onpointermove) return;
        handle.onpointermove = null;
        localStorage.setItem(GAMEPAD_BINDS_STORAGE, JSON.stringify(this.gpBinds));
      };
      handle.addEventListener('pointerup', end);
      handle.addEventListener('pointercancel', end);
    }

    _drawGpEnds(el, a, v) {
      const sticks = this.gpEndsEdit ? this._gpSticksOnAxis(a) : [];
      const on = sticks.length > 0;
      el.row.classList.toggle('ends', on);
      if (!on) {
        if (el.tagged) { el.tag.textContent = `AX ${a}`; el.center.style.left = '50%'; el.tagged = false; }
        return;
      }
      el.tagged = true;
      const bind = this.gpBinds[this.gpModalTab][sticks[0]];
      const e = gpEnds(bind);
      const at = (x) => `${((x + 1) * 50).toFixed(1)}%`;
      const reach = this._gpReach[a] || (this._gpReach[a] = [v, v]);
      reach[0] = Math.min(reach[0], v);
      reach[1] = Math.max(reach[1], v);
      const names = { pitch: 'Pitch', roll: 'Roll', yawAxis: 'Yaw', collAxis: 'Coll', fwdBack: 'Fwd', turn: 'Turn' };
      el.tag.textContent = sticks.map((k) => names[k]).join('+');
      el.lo.style.left = at(e.lo);
      el.hi.style.left = at(e.hi);
      el.center.style.left = at(e.mid);
      el.reach.style.left = at(reach[0]);
      el.reach.style.width = `${((reach[1] - reach[0]) * 50).toFixed(1)}%`;
      el.val.textContent = `${Math.round(gpScaleAxis(bind, v) * 100)}%`;
    }

    _assignGpCapture(captured) {
      if (!this.gpListening || !captured) return;
      const target = this.gpBinds[this.gpListening.mode][this.gpListening.action];
      if (!target) return;
      if (captured.type === 'btn' && GP_STICK_ROWS[this.gpListening.action]) return; // flight sticks need an axis
      if (target.type !== captured.type || target.index !== captured.index) { delete target.lo; delete target.hi; } // endpoints belong to the old axis
      target.type = captured.type;
      target.index = captured.index;
      if (captured.dir !== undefined) target.dir = captured.dir;
      localStorage.setItem(GAMEPAD_BINDS_STORAGE, JSON.stringify(this.gpBinds));
      this.gpListening = null;
      this._renderGamepadBindList();
      this._syncControlsLegendUi();
      this._syncKidModeUi();
    }

    _updateGamepadLiveMonitor(axes, btns) {
      const axesWrap = document.getElementById('gp-live-axes');
      const btnsWrap = document.getElementById('gp-live-buttons');
      if (!axesWrap || !btnsWrap) return;

      if (this._gpAxisCount !== axes.length) {
        this._gpAxisCount = axes.length;
        if (!this.gpListening) this._renderGamepadBindList(); // the axis lists show what this device has
      }

      // 1. Live Axis Sliders (rebuild DOM only when axis count changes)
      if (axes.length === 0) {
        if (this._gpLiveAxisEls && this._gpLiveAxisEls.length > 0) {
          this._gpLiveAxisEls = [];
          axesWrap.innerHTML = '<div class="gp-live-empty">Connect a controller &amp; move any stick or trigger to inspect live channels.</div>';
        }
      } else {
        if (!this._gpLiveAxisEls || this._gpLiveAxisEls.length !== axes.length) {
          axesWrap.innerHTML = '';
          this._gpLiveAxisEls = [];
          for (let a = 0; a < axes.length; a++) {
            const row = document.createElement('div');
            row.className = 'gp-axis-row';
            row.title = `Click while rebinding to assign Axis ${a}`;
            row.innerHTML = `
              <span class="gp-axis-tag">AX ${a}</span>
              <div class="gp-axis-track">
                <div class="gp-axis-center"></div>
                <div class="gp-axis-fill"></div>
                <div class="gp-axis-reach"></div>
                <div class="gp-axis-end" title="Drag to where full stick is"></div>
                <div class="gp-axis-end" title="Drag to where full stick is"></div>
              </div>
              <span class="gp-axis-val">+0.00</span>
            `;
            const track = row.querySelector('.gp-axis-track');
            const [hLo, hHi] = row.querySelectorAll('.gp-axis-end');
            this._wireGpEndHandle(hLo, track, a, 'lo');
            this._wireGpEndHandle(hHi, track, a, 'hi');
            row.addEventListener('click', (e) => {
              e.stopPropagation();
              if (this.gpListening) {
                this._assignGpCapture({ type: 'axis', index: a, dir: GP_STICK_ROWS[this.gpListening.action] ? undefined : 1 });
              }
            });
            axesWrap.appendChild(row);
            this._gpLiveAxisEls.push({
              row,
              fill: row.querySelector('.gp-axis-fill'),
              val: row.querySelector('.gp-axis-val'),
              tag: row.querySelector('.gp-axis-tag'),
              center: row.querySelector('.gp-axis-center'),
              reach: row.querySelector('.gp-axis-reach'),
              lo: hLo,
              hi: hHi
            });
          }
        }
        for (let a = 0; a < axes.length; a++) {
          const v = Math.max(-1, Math.min(1, Number(axes[a]) || 0));
          const el = this._gpLiveAxisEls[a];
          if (!el) continue;
          const pct = Math.abs(v) * 50;
          if (v >= 0) {
            el.fill.style.left = '50%';
            el.fill.style.width = `${pct.toFixed(1)}%`;
          } else {
            el.fill.style.left = `${(50 - pct).toFixed(1)}%`;
            el.fill.style.width = `${pct.toFixed(1)}%`;
          }
          el.val.textContent = `${v >= 0 ? '+' : ''}${v.toFixed(2)}`;
          el.row.classList.toggle('hot', Math.abs(v) > 0.16);
          this._drawGpEnds(el, a, v);
        }
      }

      // 2. Live Button Press Indicators (supports digital + analog 0..1 trigger fill!)
      if (btns.length === 0) {
        if (this._gpLiveBtnEls && this._gpLiveBtnEls.length > 0) {
          this._gpLiveBtnEls = [];
          btnsWrap.innerHTML = '<div class="gp-live-empty">Press any button to light up its channel.</div>';
        }
      } else {
        if (!this._gpLiveBtnEls || this._gpLiveBtnEls.length !== btns.length) {
          btnsWrap.innerHTML = '';
          this._gpLiveBtnEls = [];
          for (let b = 0; b < btns.length; b++) {
            const pill = document.createElement('div');
            pill.className = 'gp-btn-pill';
            pill.title = `Click while rebinding to assign Button ${b}`;
            pill.innerHTML = `<div class="gp-btn-pill-fill"></div><span>B${b}</span>`;
            pill.addEventListener('click', (e) => {
              e.stopPropagation();
              if (this.gpListening) {
                this._assignGpCapture({ type: 'btn', index: b });
              }
            });
            btnsWrap.appendChild(pill);
            this._gpLiveBtnEls.push({
              pill,
              fill: pill.querySelector('.gp-btn-pill-fill')
            });
          }
        }
        for (let b = 0; b < btns.length; b++) {
          const btnObj = btns[b];
          const val = btnObj ? (typeof btnObj.value === 'number' ? btnObj.value : (btnObj.pressed ? 1 : 0)) : 0;
          const pressed = Boolean(btnObj && (btnObj.pressed || val > 0.25));
          const el = this._gpLiveBtnEls[b];
          if (!el) continue;
          el.pill.classList.toggle('pressed', pressed);
          el.fill.style.height = `${Math.round(Math.max(0, Math.min(1, val)) * 100)}%`;
        }
      }

      // 3. Highlight currently active bound rows in the Action Bindings list!
      if (this.elGpBindList && this.gpBinds && this.gpBinds[this.gpModalTab]) {
        const modeBinds = this.gpBinds[this.gpModalTab];
        const rows = this.elGpBindList.querySelectorAll('.gp-bind-row');
        rows.forEach((row) => {
          const act = row.dataset.action;
          const b = modeBinds[act];
          if (!b) return;
          let active = false;
          if (b.type === 'axis') {
            active = Math.abs(axes[b.index] || 0) > 0.22;
          } else if (b.type === 'stick') {
            active = b.index >= 0 && Math.hypot(axes[b.index] || 0, axes[b.index + 1] || 0) > 0.22;
          } else if (b.type === 'btn') {
            const bo = btns[b.index];
            active = Boolean(bo && (bo.pressed || (typeof bo.value === 'number' && bo.value > 0.35)));
          }
          row.classList.toggle('active-input', active);
        });
      }
    }

    _clearGpMenuFocus() {
      if (this._gpFocusedEl) {
        this._gpFocusedEl.classList.remove('gp-focused');
        this._gpFocusedEl = null;
      }
    }

    _getActiveGpMenuRoot() {
      const isVis = (el) => {
        if (!el) return false;
        if (el.classList.contains('hidden') || el.classList.contains('fade-out')) return false;
        const st = window.getComputedStyle(el);
        return st.display !== 'none' && st.visibility !== 'hidden' && parseFloat(st.opacity || '1') > 0.05;
      };
      const priorityIds = [
        'keyboard-modal',
        'gamepad-modal',
        'debug-modal',
        'flight-mode-modal',
        'input-setup-modal',
        'options-modal',
        'pause-menu',
        'tutorial-complete-modal',
        'tutorial-popup-modal',
        'fs-prompt-popup',
        'profile-delete-modal',
        'profile-create-modal',
        'title-profile-controls',
        'mp-results-modal',
        'day-summary-modal',
        'wildfire-result-modal',
        'cow-result-modal',
        'supply-result-modal',
        'job-board',
        'mp-overlay',
        'hangar-overlay',
        'loading-screen'
      ];
      for (const id of priorityIds) {
        const el = document.getElementById(id);
        if (isVis(el)) return el;
      }
      return null;
    }

    _updateGamepadMenuNav(dt, btns, axes, justPressed) {
      const menuRoot = this._getActiveGpMenuRoot();
      if (!menuRoot) {
        this._clearGpMenuFocus();
        return false;
      }
      // RC radios and other unmapped devices: on the bindings page their sticks and switches are being tested, so they don't
      // drive the menu. On other menus one push is one step, so a throttle resting at the bottom can't scroll it forever.
      const navPad = (navigator.getGamepads ? navigator.getGamepads() : [])[this.activePadIndex];
      const isRawPad = Boolean(navPad && navPad.mapping !== 'standard' && !isPlayStationGamepad(navPad));
      if ((isRawPad || this.gpEndsEdit) && menuRoot.id === 'gamepad-modal') {
        this._clearGpMenuFocus();
        return true;
      }

      const candidates = Array.from(
        menuRoot.querySelectorAll('button, input[type="checkbox"], input[type="range"], select:not(.gp-axis-pick)')
      ).filter((el) => {
        if (el.disabled) return false;
        if (el.closest('.hidden')) return false;
        const st = window.getComputedStyle(el);
        if (st.display === 'none' || st.visibility === 'hidden' || st.pointerEvents === 'none') return false;
        const r = el.getBoundingClientRect();
        return r.width > 4 && r.height > 4;
      });

      if (candidates.length === 0) {
        this._clearGpMenuFocus();
        return true;
      }

      let curIdx = this._gpFocusedEl ? candidates.indexOf(this._gpFocusedEl) : -1;
      if (curIdx < 0) {
        curIdx = 0;
        this._clearGpMenuFocus();
        this._gpFocusedEl = candidates[0];
        this._gpFocusedEl.classList.add('gp-focused');
      }

      if (this._gpNavCooldown > 0) this._gpNavCooldown -= dt;
      let ly = axes[1] || 0;
      let lx = axes[0] || 0;
      if (isRawPad) {
        const held = this._gpNavHeld || (this._gpNavHeld = [true, true]);
        const hy = Math.abs(ly) > (held[1] ? 0.35 : 0.58);
        const hx = Math.abs(lx) > (held[0] ? 0.35 : 0.58);
        if (held[1]) ly = 0;
        if (held[0]) lx = 0;
        held[1] = hy;
        held[0] = hx;
      }
      const up = justPressed(12) || (ly < -0.58 && this._gpNavCooldown <= 0);
      const down = justPressed(13) || (ly > 0.58 && this._gpNavCooldown <= 0);
      const left = justPressed(14) || (lx < -0.58 && this._gpNavCooldown <= 0);
      const right = justPressed(15) || (lx > 0.58 && this._gpNavCooldown <= 0);

      const focused = candidates[curIdx];
      const isSelect = focused.tagName === 'SELECT';
      const isRange = focused.tagName === 'INPUT' && focused.type === 'range';

      if (up || down) {
        const nextIdx = (curIdx + (down ? 1 : -1) + candidates.length) % candidates.length;
        this._clearGpMenuFocus();
        this._gpFocusedEl = candidates[nextIdx];
        this._gpFocusedEl.classList.add('gp-focused');
        try { this._gpFocusedEl.scrollIntoView({ block: 'nearest' }); } catch (_) {}
        this._gpNavCooldown = 0.22;
      } else if (left || right) {
        const dir = right ? 1 : -1;
        if (isSelect && focused.options.length > 0) {
          focused.selectedIndex = (focused.selectedIndex + dir + focused.options.length) % focused.options.length;
          focused.dispatchEvent(new Event('change', { bubbles: true }));
        } else if (isRange) {
          const step = Number(focused.step) || 5;
          const min = Number(focused.min) || 0;
          const max = Number(focused.max) || 100;
          focused.value = String(Math.max(min, Math.min(max, (Number(focused.value) || 0) + dir * Math.max(5, step))));
          focused.dispatchEvent(new Event('input', { bubbles: true }));
        } else {
          const nextIdx = (curIdx + dir + candidates.length) % candidates.length;
          this._clearGpMenuFocus();
          this._gpFocusedEl = candidates[nextIdx];
          this._gpFocusedEl.classList.add('gp-focused');
          try { this._gpFocusedEl.scrollIntoView({ block: 'nearest' }); } catch (_) {}
        }
        this._gpNavCooldown = 0.22;
      }

      // LB / RB quick-cycle aircraft in Hangar showroom!
      if (menuRoot.id === 'hangar-overlay') {
        if (justPressed(4)) {
          const prevBtn = document.getElementById('btn-hangar-prev');
          if (prevBtn) prevBtn.click();
        } else if (justPressed(5)) {
          const nextBtn = document.getElementById('btn-hangar-next');
          if (nextBtn) nextBtn.click();
        }
      }

      // A button confirms / activates focused control
      if (justPressed(0) && this._gpFocusedEl) {
        const el = this._gpFocusedEl;
        if (el.tagName === 'SELECT' && el.options.length > 0) {
          el.selectedIndex = (el.selectedIndex + 1) % el.options.length;
          el.dispatchEvent(new Event('change', { bubbles: true }));
        } else if (el.tagName === 'INPUT' && el.type === 'checkbox') {
          el.checked = !el.checked;
          el.dispatchEvent(new Event('change', { bubbles: true }));
        } else {
          el.click();
        }
        this._gpNavCooldown = 0.22;
      }

      // B button goes Back / Closes active modal / Resumes pause menu
      if (justPressed(1)) {
        const rid = menuRoot.id;
        if (rid === 'keyboard-modal') this._closeKeyboardModal();
        else if (rid === 'gamepad-modal') this._closeGamepadModal();
        else if (rid === 'input-setup-modal') {
          const waitV = document.getElementById('input-setup-wait');
          if (waitV && !waitV.classList.contains('hidden')) {
            const b = document.getElementById('btn-input-wait-back');
            if (b) b.click();
          }
        }
        else if (rid === 'options-modal') this._closeOptionsModal();
        else if (rid === 'pause-menu') this.setPaused(false);
        else if (rid === 'hangar-overlay') this._closeHangar();
        else if (rid === 'fs-prompt-popup') {
          const b = document.getElementById('btn-fs-prompt-close');
          if (b) b.click();
        } else if (rid === 'mp-overlay') {
          const waitV = document.getElementById('mp-waiting-view');
          const b = waitV && !waitV.classList.contains('hidden')
            ? document.getElementById('btn-mp-leave')
            : document.getElementById('btn-mp-back');
          if (b) b.click();
        } else if (rid === 'profile-select-modal') {
          const b = document.getElementById('btn-profile-close');
          if (b) b.click();
        } else if (rid === 'profile-create-modal') {
          const b = document.getElementById('btn-profile-create-cancel');
          if (b) b.click();
        } else if (rid === 'profile-delete-modal') {
          const b = document.getElementById('btn-profile-delete-cancel');
          if (b) b.click();
        } else if (rid === 'tutorial-complete-modal') {
          const b = document.getElementById('btn-tut-skip');
          if (b) b.click();
        } else if (rid === 'tutorial-popup-modal') {
          this._onTutorialPopupNext();
        } else if (rid === 'debug-modal') {
          const elDbg = document.getElementById('debug-modal');
          if (elDbg) elDbg.classList.add('hidden');
          if (this.elPauseMenu && this.started && this.paused) this.elPauseMenu.classList.remove('hidden');
        }
        this._gpNavCooldown = 0.22;
      }

      return true;
    }

    _pollGamepad(dt) {
      // ALWAYS poll controllers while the Controller Config or Input Setup modal is open (even if Keyboard scheme is currently selected!)
      const allowDetectOnly = Boolean(this.gpModalOpen || this._waitingForOnboardingPad);
      if (!this.gamepadEnabled && !allowDetectOnly) {
        if (this.gpConnected) {
          this.gpConnected = false;
          this._clearGpMenuFocus();
          this._syncControlsLegendUi();
          this._syncKidModeUi();
          this._refreshRadioCaptionDisplay();
        }
        const g0 = this.gpInput;
        g0.pitch = 0; g0.roll = 0; g0.yaw = 0; g0.coll = 0;
        g0.camX = 0; g0.camY = 0; g0.kidFwd = 0; g0.kidTurn = 0; g0.kidAlt = 0; g0.dropHeld = false;
        return;
      }
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      if (!this._gpSlotPrevAxes) this._gpSlotPrevAxes = {};
      let pad = null;
      const connectedPads = [];
      for (let i = 0; i < pads.length; i++) {
        if (pads[i] && pads[i].connected) connectedPads.push(pads[i]);
      }

      // Prefer whichever controller is ACTIVELY moved/pressed (delta-based on axes so resting -1.0 triggers on PS4/vJoy NEVER hijack slot 0!)
      for (let i = 0; i < pads.length; i++) {
        const cand = pads[i];
        if (!cand || !cand.connected) continue;
        const normC = normalizeGamepadState(cand);
        const prevAx = this._gpSlotPrevAxes[i] || normC.axes.slice();
        let axisMoved = false;
        for (let a = 0; a < normC.axes.length; a++) {
          const curA = normC.axes[a] || 0;
          const prvA = typeof prevAx[a] === 'number' ? prevAx[a] : curA;
          if (Math.abs(curA - prvA) > 0.22) {
            axisMoved = true;
            break;
          }
        }
        this._gpSlotPrevAxes[i] = normC.axes.slice();
        // Only NEW presses count: a radio switch left on must not grab control from another device every frame
        if (!this._gpSlotPrevDown) this._gpSlotPrevDown = {};
        const prevDown = this._gpSlotPrevDown[i] || [];
        const nowDown = normC.btns.map((b) => Boolean(b && (b.pressed || b.value > 0.35)));
        const btnPressed = nowDown.some((d, bi) => d && !prevDown[bi]);
        this._gpSlotPrevDown[i] = nowDown;
        if (btnPressed || axisMoved) {
          this.activePadIndex = i;
          pad = cand;
          break;
        }
      }
      if (!pad && this.activePadIndex !== undefined && pads[this.activePadIndex] && pads[this.activePadIndex].connected) {
        pad = pads[this.activePadIndex];
      }
      // Prioritize Standard & PlayStation (PS4 DualShock 4 / PS5 DualSense) controllers over generic virtual HID devices!
      if (!pad) {
        for (let i = 0; i < pads.length; i++) {
          if (pads[i] && pads[i].connected && (pads[i].mapping === 'standard' || isPlayStationGamepad(pads[i]))) {
            this.activePadIndex = i;
            pad = pads[i];
            break;
          }
        }
      }
      if (!pad) {
        for (let i = 0; i < pads.length; i++) {
          if (pads[i] && pads[i].connected) {
            this.activePadIndex = i;
            pad = pads[i];
            break;
          }
        }
      }

      const normState = normalizeGamepadState(pad);
      const prevStyle = window.__hhGpStyle;
      if (pad) {
        window.__hhGpStyle = normState.isPS ? 'playstation' : 'xbox';
      }
      const styleChanged = prevStyle !== window.__hhGpStyle;

      const wasConn = this.gpConnected;
      this.gpConnected = Boolean(pad);
      this.gpName = pad ? pad.id : '';
      if (this.elGpStatusDot) this.elGpStatusDot.classList.toggle('connected', this.gpConnected);
      if (this.elGpModalDot) this.elGpModalDot.classList.toggle('connected', this.gpConnected);
      if (this.elGpModalName) {
        if (this.gpConnected) {
          const axStr = (normState.axes || [])
            .slice(0, 4)
            .map((v, idx) => `${idx}:${v.toFixed(1)}`)
            .join(' ');
          const tag = normState.isPS ? (normState.remapped ? ' [PS4/PS5 HID]' : ' [PS4/PS5]') : '';
          const multiTag = connectedPads.length > 1 ? ` (${connectedPads.length} pads)` : '';
          this.elGpModalName.textContent = `${this.gpName.slice(0, 28)}${tag}${multiTag} · ${axStr}`;
        } else {
          this.elGpModalName.textContent = 'No controller detected — press any button (PS4/PS5: try USB or press PS/X)';
        }
      }
      // Populate multi-controller switcher inside Controller Bindings modal if 2+ devices exist
      const selPad = document.getElementById('sel-gp-device');
      if (selPad && this.gpModalOpen) {
        const wantShow = connectedPads.length > 1;
        selPad.classList.toggle('hidden', !wantShow);
        if (wantShow) {
          const sig = connectedPads.map((p) => `${p.index}:${p.id}`).join('|');
          if (selPad.dataset.sig !== sig) {
            selPad.dataset.sig = sig;
            selPad.innerHTML = '';
            connectedPads.forEach((p) => {
              const opt = document.createElement('option');
              opt.value = String(p.index);
              opt.textContent = `[Slot ${p.index}] ${p.id.slice(0, 38)}`;
              selPad.appendChild(opt);
            });
            if (!selPad.dataset.wired) {
              selPad.dataset.wired = '1';
              selPad.addEventListener('change', () => {
                this.activePadIndex = Number(selPad.value);
                this._renderGamepadBindList();
              });
            }
          }
          if (pad && selPad.value !== String(pad.index)) {
            selPad.value = String(pad.index);
          }
        }
      }
      if (wasConn !== this.gpConnected || styleChanged) {
        if (this.gpConnected) {
          this.wasPointerLocked = false;
          if (this.elCamHint) this.elCamHint.classList.add('hidden');
          if (document.pointerLockElement === this.canvas && document.exitPointerLock) {
            document.exitPointerLock();
          }
        }
        this._syncControlsLegendUi();
        this._syncKidModeUi();
        this._refreshRadioCaptionDisplay();
        if (this.gpModalOpen && styleChanged) this._renderGamepadBindList();
      }

      // Fresh-account onboarding: as soon as controller is recognized, jump straight to Bindings modal!
      if (pad && this._waitingForOnboardingPad) {
        this._waitingForOnboardingPad = false;
        this._closeInputSetupModal();
        this._gpNavCooldown = 0.35;
        this._openGamepadModal(true);
      }

      const g = this.gpInput;
      g.pitch = 0;
      g.roll = 0;
      g.yaw = 0;
      g.coll = 0;
      g.camX = 0;
      g.camY = 0;
      g.kidFwd = 0;
      g.kidTurn = 0;
      g.kidAlt = 0;
      g.dropHeld = false;
      if (!pad) return;

      const btns = normState.btns;
      const axes = normState.axes;
      const dz = (v, d = 0.12) => {
        if (Math.abs(v) < d) return 0;
        const s = (Math.abs(v) - d) / (1 - d);
        return Math.sign(v) * s;
      };
      const btnVal = (idx) => {
        const b = btns[idx];
        if (!b) return 0;
        return typeof b.value === 'number' ? b.value : b.pressed ? 1 : 0;
      };
      const justPressed = (idx) => {
        const cur = btnVal(idx) > 0.5;
        const prev = Boolean(this.gpPrevBtns[idx]);
        return cur && !prev;
      };
      const readAnalog = (bind) => {
        if (!bind) return 0;
        if (bind.type === 'axis') {
          return dz(gpScaleAxis(bind, axes[bind.index] || 0), 0.12) * (bind.dir || 1);
        }
        return btnVal(bind.index);
      };
      // Last frame's axes, so a switch that sits on an axis can work like a button
      const samePad = this._gpAxPad === pad.index;
      const prevAxes = samePad && this._gpAxNow ? this._gpAxNow : axes;
      this._gpAxNow = axes.slice();
      this._gpAxPad = pad.index;
      const readActionJustPressed = (bind) => {
        if (!bind) return false;
        if (bind.type === 'axis') {
          const d = bind.dir || 1;
          return (axes[bind.index] || 0) * d > 0.5 && (prevAxes[bind.index] || 0) * d <= 0.5;
        }
        return justPressed(bind.index);
      };

      // Live Input Telemetry (axes sliders + button press LEDs) whenever Controller Bindings modal is open!
      if (this.gpModalOpen) {
        this._updateGamepadLiveMonitor(axes, btns);
      }

      // Live Rebinding Capture inside Controller Bindings Modal!
      if (this.gpModalOpen && this.gpListening) {
        if (this.gpListening.armDelay > 0) {
          this.gpListening.armDelay -= dt;
        } else {
          const L = this.gpListening;
          let captured = null;
          if (!GP_STICK_ROWS[L.action]) {
            for (let i = 0; i < btns.length; i++) {
              if (justPressed(i)) {
                captured = { type: 'btn', index: i };
                break;
              }
            }
          }
          if (!captured) {
            // Watch how far each axis travels from here on, then take the one that moved most.
            // A weak or half-calibrated stick still counts, and a throttle resting at the bottom doesn't.
            const jumped = L.last ? axes.filter((v, a) => Math.abs((v || 0) - (L.last[a] || 0)) > 0.25).length : 0;
            if (!L.lo || L.pad !== pad.index || L.lo.length !== axes.length || jumped > 2) {
              L.pad = pad.index; // new device, or its first real report arrived: start over
              L.lo = axes.slice();
              L.hi = axes.slice();
              L.dir = [];
              L.settle = 0;
            }
            L.last = axes.slice();
            let best = -1;
            let bestTravel = 0.2;
            for (let a = 0; a < axes.length; a++) {
              const v = axes[a] || 0;
              const up = v - L.lo[a];
              const down = L.hi[a] - v;
              if (!L.dir[a] && Math.max(up, down) > 0.2) L.dir[a] = up > down ? 1 : -1;
              L.lo[a] = Math.min(L.lo[a], v);
              L.hi[a] = Math.max(L.hi[a], v);
              const travel = L.hi[a] - L.lo[a];
              if (travel > bestTravel) {
                bestTravel = travel;
                best = a;
              }
            }
            if (best >= 0) {
              L.settle += dt;
              if (L.settle > 0.25) captured = { type: 'axis', index: best, dir: L.dir[best] || 1 };
            }
          }
          if (captured) {
            this._assignGpCapture(captured);
          }
        }
        this.gpPrevBtns = btns.map((b) => (typeof b.value === 'number' ? b.value > 0.5 : b.pressed));
        return;
      }

      // If Keyboard mode is selected and user only opened Controller Bindings to inspect/test, stop after updating the Live Monitor!
      if (!this.gamepadEnabled) {
        this.gpPrevBtns = btns.map((b) => (typeof b.value === 'number' ? b.value > 0.5 : b.pressed));
        return;
      }

      // Replay Mode Xbox Controls
      if (this.replayActive) {
        const numCams = 5;
        if (justPressed(15)) {
          this.replayCamIdx = (this.replayCamIdx + 1) % numCams;
          if (this.replayCamIdx === 2) this._randomizeReplayTripod(this.heli.position);
          if (this.replayCamIdx === 4) this._initDroneCam(this.heli.position);
          this._syncReplayHudLabels();
        } else if (justPressed(14)) {
          this.replayCamIdx = (this.replayCamIdx + numCams - 1) % numCams;
          if (this.replayCamIdx === 2) this._randomizeReplayTripod(this.heli.position);
          if (this.replayCamIdx === 4) this._initDroneCam(this.heli.position);
          this._syncReplayHudLabels();
        } else if (justPressed(12) && this.replayCamIdx === 2) {
          this._randomizeReplayTripod(this.heli.position);
          this._showDropToast('TRIPOD RELOCATED');
        } else if (justPressed(0)) {
          this.replaySlowMo = !this.replaySlowMo;
          this._syncReplayHudLabels();
        } else if (justPressed(2)) {
          this.replayPaused = !this.replayPaused;
          this._syncReplayHudLabels();
        } else if (justPressed(1) || justPressed(9)) {
          this._exitReplay();
        }
        this.gpPrevBtns = btns.map((b) => (typeof b.value === 'number' ? b.value > 0.5 : b.pressed));
        return;
      }

      // Pause / Resume with Xbox Menu button
      const activeBinds = this.kidMode ? this.gpBinds.kid : this.gpBinds.regular;
      if (
        readActionJustPressed(activeBinds.pause) &&
        this.started &&
        !this.dayComplete &&
        !this.tutorialModalOpen &&
        !this.hangarActive &&
        !this.inputSetupOpen
      ) {
        if (this.kbModalOpen) {
          this._closeKeyboardModal();
        } else if (this.gpModalOpen) {
          this._closeGamepadModal();
        } else if (this.optionsModalOpen) {
          this._closeOptionsModal();
        } else {
          this.setPaused(!this.paused);
        }
        this.gpPrevBtns = btns.map((b) => (typeof b.value === 'number' ? b.value > 0.5 : b.pressed));
        return;
      }

      // Indoor hangar: Right Stick orbits the camera, LT / RT zoom (menu navigation still works on D-pad / Left Stick)
      if ((this.hangarActive && this._hangarIndoor) || (this._mpPreviewActive && this.mp && this.mp._hangarEnv)) {
        const rsX = dz(axes[2] || 0, 0.14);
        const rsY = dz(axes[3] || 0, 0.14);
        if (rsX !== 0) this._hgYaw -= rsX * 2.0 * dt;
        if (rsY !== 0) this._hgPitch = THREE.MathUtils.clamp(this._hgPitch + rsY * 1.3 * dt, -0.05, 0.95);
        const hzIn = btnVal(7);
        const hzOut = btnVal(6);
        if (hzIn > 0.1 || hzOut > 0.1) {
          this._hgZoom = THREE.MathUtils.clamp(this._hgZoom + (hzOut - hzIn) * 0.9 * dt, 0.55, 1.45);
        }
      }

      // Universal Controller Menu Navigation (works on Title, Hangar, MP Lobby/Waiting Room, Pause, Options, Profiles, Results!)
      if (this._updateGamepadMenuNav(dt, btns, axes, justPressed)) {
        this.gpPrevBtns = btns.map((b) => (typeof b.value === 'number' ? b.value > 0.5 : b.pressed));
        return;
      }

      // Skip active Radio / Tutorial dialogue or Intro Cutscene with B or X on controller!
      if ((this._radioPlaying || this.introCutsceneActive) && (justPressed(1) || justPressed(2))) {
        if (this.introCutsceneActive && this.introCutsceneKind) {
          this._skipActiveIntroCutscene(false);
        } else if (this.elRadioCapSkip && !this.elRadioCapSkip.classList.contains('hidden')) {
          this.elRadioCapSkip.click();
        } else if (this._radioPlaying) {
          this._hideRadioCaption();
        }
        this.gpPrevBtns = btns.map((b) => (typeof b.value === 'number' ? b.value > 0.5 : b.pressed));
        return;
      }

      // Multiplayer (or Solo Cow Darts) Crash Respawn with A button!
      if (((this.mp && this.mp.active && this.mp.inShift) || this.cowDartsSolo) && this.heli && this.heli.crashed && justPressed(0)) {
        this._respawnAtMpPad();
        this.gpPrevBtns = btns.map((b) => (typeof b.value === 'number' ? b.value > 0.5 : b.pressed));
        return;
      }

      // Spectator Free-Orbit (Right Stick) & Zoom (LT/RT) with controller (Cow Darts, Time Trial & Finished Race)!
      if (
        (this.cowDartsMode &&
          this.mp &&
          this.cdPhase === 'flying' &&
          this.cdActivePlayerId &&
          this.cdActivePlayerId !== this.mp.localId) ||
        (this.courseMode === 'time_trial' &&
          this.mp &&
          this.coursePhase === 'flying' &&
          this.courseActivePlayerId &&
          this.courseActivePlayerId !== this.mp.localId) ||
        (this.courseMode === 'race' && this.mp && this.coursePhase === 'finished')
      ) {
        const rsX = dz(axes[2] || 0, 0.14);
        const rsY = dz(axes[3] || 0, 0.14);
        if (rsX !== 0) this.cdSpecYaw -= rsX * 2.2 * dt;
        if (rsY !== 0) this.cdSpecPitch = THREE.MathUtils.clamp(this.cdSpecPitch + rsY * 1.6 * dt, 0.05, 1.25);
        const zIn = btnVal(7);
        const zOut = btnVal(6);
        if (zIn > 0.1 || zOut > 0.1) {
          this.cdSpecDist = THREE.MathUtils.clamp(this.cdSpecDist + (zOut - zIn) * 24.0 * dt, 6.0, 55.0);
        }
        this.gpPrevBtns = btns.map((b) => (typeof b.value === 'number' ? b.value > 0.5 : b.pressed));
        return;
      }

      if (this.freeCamActive && this.started && !this.paused) {
        this._updateFreeCam(dt);
        if (this.musicalPadsMode && this.musicalPads) {
          this._updateMusicalPadsGameplay(dt);
        }
        if (this.mp && this.mp.active && this.mp.inShift) {
          this.mp.update(dt, this.heli);
        }
        if (this.world && this.world.update) {
          this.world.update(dt, timeSec, this.camera.position);
        }
        this._updateTargetHudMarker();
        this.renderer.render(this.scene, this.camera);
        return;
      }

      if (
        this.started &&
        !this.paused &&
        !this.dayComplete &&
        !this.tutorialModalOpen &&
        !this.tutorialFrozen
      ) {
        // Free-camera rotation is disabled when using an Xbox controller (smooth auto-follow chase camera instead)
        if (this.elCamHint) this.elCamHint.classList.add('hidden');
        this._updateGpFreeCam(activeBinds, axes, dz, dt);

        if (this.kidMode) {
          const kb = this.gpBinds.kid;
          g.kidFwd = readAnalog(kb.fwdBack);
          g.kidTurn = readAnalog(kb.turn);
          g.kidAlt = btnVal(7) - btnVal(6); // RT climbs (+20 ft), LT dips (-20 ft) in Kid Mode!
          g.dropHeld = readAnalog(kb.ropeDrop) > 0.45;
          if (readActionJustPressed(kb.takeoffLand)) {
            this._toggleKidTakeoff();
          }
          if (readActionJustPressed(kb.ropeDrop)) {
            this.audio.init();
            if (this.cropDustMode || this.musicalPadsMode || this.courseMode) {
            // Spacebar is held to spray crops in Crop Dusting mode (no rope!)
            return;
          }
          if (this.wildfireMode) {
              if (!this.heli.ropeLowered) this.heli.deployRope();
            } else if (!this.heli.ropeLowered) {
              this.heli.deployRope();
            } else if (this.heli.carriedTrees.length > 0 && this.dropCooldown <= 0) {
              this._dropCarriedTree();
            } else if (this.heli.carriedTrees.length === 0 && this.dropCooldown <= 0) {
              this.heli.retractRope();
            }
            this._syncKidModeUi();
          }
          if (readActionJustPressed(kb.camera)) {
            this.cameraMode = (this.cameraMode + 1) % 3;
            const fwd = this.heli.getLocalForward();
            this.camWorldYaw = Math.atan2(fwd.x, fwd.z);
            this.camYawOffset = 0;
            this.camPitchOffset = 0;
          }
        } else {
          const rb = this.gpBinds.regular;
          g.pitch = readAnalog(rb.pitch);
          g.roll = readAnalog(rb.roll);
          // One stick for the whole axis (RC radios), otherwise the pair of buttons / triggers
          g.yaw = rb.yawAxis.index >= 0 ? -readAnalog(rb.yawAxis) : readAnalog(rb.yawLeft) - readAnalog(rb.yawRight);
          g.coll = rb.collAxis.index >= 0 ? readAnalog(rb.collAxis) : readAnalog(rb.collUp) - readAnalog(rb.collDown);
          g.dropHeld = readAnalog(rb.ropeDrop) > 0.45;

          if (readActionJustPressed(rb.ropeDrop)) {
            this.audio.init();
            if (this.cropDustMode || this.musicalPadsMode || this.courseMode) {
            // Spacebar is held to spray crops in Crop Dusting mode (no rope!)
            return;
          }
          if (this.wildfireMode) {
              if (!this.heli.ropeLowered) this.heli.deployRope();
            } else if (!this.heli.ropeLowered) {
              this.heli.deployRope();
            } else if (this.heli.carriedTrees.length > 0 && this.dropCooldown <= 0) {
              this._dropCarriedTree();
            } else if (this.heli.carriedTrees.length === 0 && this.dropCooldown <= 0) {
              this.heli.retractRope();
            }
          }
          if (readActionJustPressed(rb.camera)) {
            this.cameraMode = (this.cameraMode + 1) % 3;
            const fwd = this.heli.getLocalForward();
            this.camWorldYaw = Math.atan2(fwd.x, fwd.z);
            this.camYawOffset = 0;
            this.camPitchOffset = 0;
          }
          if (readActionJustPressed(rb.assists)) {
            this.assistsEnabled = !this.assistsEnabled;
            const chkA = document.getElementById('chk-assists');
            if (chkA) chkA.checked = this.assistsEnabled;
            this.targetAltitude = this.heli.position.y;
          }
          if (readActionJustPressed(rb.centerCam)) {
            const fwd = this.heli.getLocalForward();
            this.camWorldYaw = Math.atan2(fwd.x, fwd.z);
            this.camYawOffset = 0;
            this.camPitchOffset = 0;
          }
          if (readActionJustPressed(rb.lights)) {
            this.heli.landingLightsOn = !this.heli.landingLightsOn;
            this._showDropToast(
              this.heli.landingLightsOn ? 'LANDING LIGHTS: ON' : 'LANDING LIGHTS: OFF'
            );
          }
        }
      }

      this.gpPrevBtns = btns.map((b) => (typeof b.value === 'number' ? b.value > 0.5 : b.pressed));
    }

    // The low-fuel warning starts with about a minute of flying left (never later than 20%)
    _lowFuelPct() {
      const mult = this._getActiveHeliSpec().fuelBurnMult;
      return Math.max(20, Math.round(60 * 0.552 * (typeof mult === 'number' ? mult : 1)));
    }

    _syncScoreHud() {
      if (this.testFlight) this.shiftBasePay = this.shiftBonusPay = this.shiftMissPay = this.shiftFuelCost = this.score = 0;
      if (this.elScore && this.testFlight) {
        this.elScore.textContent = 'NO PAY';
      } else if (this.elScore) {
        const sign = this.score < 0 ? '-' : '';
        this.elScore.textContent = `${sign}$${Math.abs(this.score).toLocaleString()}`;
      }
      if (this.elLoaded && !this.cowRoundupMode && !this.supplyDropMode) {
        this.elLoaded.textContent = String(this.treesLoaded);
      }
      if (this.elCrashBanner) {
        this.elCrashBanner.classList.toggle('hidden', !this.heli.crashed);
      }
      if (this.elRunBox && this.elRunDivider) {
        this.elRunBox.classList.toggle('hidden', !this.runActive);
        this.elRunDivider.classList.toggle('hidden', !this.runActive);
      }
      if (this.elRunTime && this.runActive) {
        this.elRunTime.textContent = `${this.runElapsed.toFixed(1)}s`;
      }
    }

    _triggerBladeStrike(reason = 'ROTOR BLADES DESTROYED') {
      if (this.heli.bladesBroken || this.heli.exploded) return;
      this.heli.breakBlades();
      this.runActive = false;
      this.bumpCooldown = 0.5;
      this.audio.playBladeSnap();
      this.audio.updateRotor(false, 0, false, false);
      this.world.spawnBurst(this.heli.position.clone().add(new THREE.Vector3(0, 1.3, 0)), 0xfbbf24, 24);

      // Violent imbalance jolt as the rotor disc tears apart
      this.heli.angularVelocity.x += (Math.random() - 0.5) * 4.5;
      this.heli.angularVelocity.y += (Math.random() < 0.5 ? -1 : 1) * (3.2 + Math.random() * 2.5);
      this.heli.angularVelocity.z += (Math.random() - 0.5) * 5.0;

      if (this.elCrashTitle) this.elCrashTitle.textContent = reason;
      this._syncScoreHud();
      this._scheduleCrashShiftEnd(reason);
    }

    _triggerExplosion(reason = 'AIRFRAME EXPLODED') {
      if (this.heli.exploded) return;
      this.heli.breakBlades();
      this.heli.exploded = true;
      this.heli.crashed = true;
      this.runActive = false;
      this.bumpCooldown = 1.0;

      this.audio.playExplosion();
      this.audio.updateRotor(false, 0, false, false);
      this.world.spawnExplosion(this.heli.position);
      if (this.mp && this.mp.active && this.mp.inShift && this.mp.notifyVfx) {
        this.mp.notifyVfx('explosion', this.heli.position);
      }

      // Blast impulse tosses the airframe slightly
      this.heli.velocity.y = Math.max(this.heli.velocity.y * 0.25, 4.5);
      this.heli.velocity.x *= 0.35;
      this.heli.velocity.z *= 0.35;
      this.heli.angularVelocity.set(
        (Math.random() - 0.5) * 5.2,
        (Math.random() - 0.5) * 4.0,
        (Math.random() - 0.5) * 5.8
      );

      if (this.elCrashTitle) this.elCrashTitle.textContent = reason;
      this._syncScoreHud();
      this._scheduleCrashShiftEnd(reason);
    }

    _scheduleCrashShiftEnd(reason = 'AIRCRAFT CRASH') {
      if (this.testFlight) return this._scheduleTestRespawn();
      // In Tutorial mode, crashing NEVER cancels orientation — respawn cleanly on the helipad and replay the current tutorial message!
      if (this.tutorialActive && !this.dayComplete) {
        const elSub = document.getElementById('crash-sub');
        if (elSub) elSub.textContent = 'RESPAWNING ON HELIPAD — CONTINUING ORIENTATION...';
        if (this._tutCrashRespawnTimer) clearTimeout(this._tutCrashRespawnTimer);
        this._tutCrashRespawnTimer = setTimeout(() => {
          this._tutCrashRespawnTimer = null;
          if (this.tutorialActive && !this.dayComplete) {
            this._respawnTutorialAtHelipad();
          }
        }, 1500);
        return;
      }
      // In Musical Helipads, crashing resets your helicopter cleanly to your dedicated outer starting pad!
      if (this.musicalPadsMode) {
        const elSub = document.getElementById('crash-sub');
        if (elSub) elSub.textContent = 'RESETTING TO STARTING PAD...';
        if (this._mpadsCrashTimer) clearTimeout(this._mpadsCrashTimer);
        this._mpadsCrashTimer = setTimeout(() => {
          this._mpadsCrashTimer = null;
          if (this.musicalPadsMode && !this.dayComplete) {
            this._mpadsRespawnLocalAtStart();
          }
        }, 850);
        return;
      }
      // In Obstacle Course modes (SP Time Trial, MP Time Trial, MP Race), reset cleanly to the last ring passed!
      if (this.courseMode) {
        const elSub = document.getElementById('crash-sub');
        if (elSub) {
          elSub.textContent = this.courseLastPassedGate >= 0
            ? `RESETTING TO RING ${this.courseLastPassedGate + 1}...`
            : 'RESETTING TO START PAD...';
        }
        if (this._courseRespawnTimer) clearTimeout(this._courseRespawnTimer);
        this._courseRespawnTimer = setTimeout(() => {
          this._courseRespawnTimer = null;
          if (this.courseMode && !this.dayComplete) {
            this._respawnAtLastCourseRing();
          }
        }, 850);
        return;
      }
      // In Multiplayer (or Solo Cow Darts), crashing NEVER ends the shift — pilot simply presses Spacebar to respawn at their pad!
      if ((this.mp && this.mp.active && this.mp.inShift) || this.cowDartsSolo) {
        if (this.treeThiefMode && this.mp && this.thiefHolderId === this.mp.localId) {
          // Crash while carrying -> detach carried tree immediately and drop ONE loose tree right where it fell!
          const dropPos = this.heli ? this.heli.hookPos.clone() : new THREE.Vector3();
          if (this.heli && this.heli.carriedTrees.length > 0) {
            const dropped = this.heli.detachAllCarriedTrees();
            for (const d of (dropped || [])) {
              if (d && d.mesh && d.mesh.parent) d.mesh.parent.remove(d.mesh);
            }
          }
          const dx = Number.isFinite(dropPos.x) ? +dropPos.x.toFixed(2) : 0;
          const dz = Number.isFinite(dropPos.z) ? +dropPos.z.toFixed(2) : 0;
          this.mp.sendTreeThiefEvent({
            kind: 'loose',
            x: dx,
            z: dz,
            victimId: this.mp.localId,
            reason: 'crash'
          });
        }
        const elSub = document.getElementById('crash-sub');
        const use3sTimer = Boolean(this.treeThiefMode && this.mp && this.mp.players && this.mp.players.size > 2);
        this._mpRespawnReadyAt = use3sTimer ? performance.now() + 3000 : 0;
        if (elSub) {
          elSub.textContent = use3sTimer ? 'RESPAWN IN 3s...' : 'PRESS SPACE TO RESPAWN AT YOUR HELIPAD';
        }
        return;
      }
      if (this._crashEndScheduled || this.dayComplete || this.endShiftFading) return;
      this._crashEndScheduled = true;
      this.shiftCrashed = true;
      this.shiftCrashReason = reason;
      const inWildfire = Boolean(this.wildfireMode);
      const inPayoutMinigame = Boolean(this.cowRoundupMode || this.supplyDropMode || this.cropDustMode);
      const _repairMin = this._getActiveHeliSpec().crashRepairCost || 0;
      const elSub = document.getElementById('crash-sub');
      if (elSub) {
        elSub.textContent = inWildfire
          ? 'MISSION FAILED — NO PAYOUT ($0)'
          : inPayoutMinigame
            ? 'MISSION ENDED — 20% INSURANCE DEDUCTION APPLIED'
            : _repairMin > 0
              ? `SHIFT ENDED — 20% REPAIR BILL, $${_repairMin.toLocaleString()} MINIMUM`
              : 'SHIFT ENDED — 20% INSURANCE DEDUCTION APPLIED';
      }
      if (this._crashEndTimer) clearTimeout(this._crashEndTimer);
      this._crashEndTimer = setTimeout(() => {
        this._crashEndTimer = null;
        if (!this.started || this.dayComplete) return;
        if (this.wildfireMode) {
          // Wildfire crash = mission fail with $0 earned -> fade to a fresh dawn shift
          if (this.career) {
            this.career.shiftCount = (this.career.shiftCount || 0) + 1;
            this.career.lastShiftWasMinigame = true;
            this._saveCareer();
          }
          if (this.elFadeCurtain) this.elFadeCurtain.classList.add('active');
          this._endShiftFadeTimer = setTimeout(() => {
            this._endShiftFadeTimer = null;
            this._startNewDay();
            if (this.elFadeCurtain) this.elFadeCurtain.classList.remove('active');
          }, 750);
        } else {
          // Normal harvest, Cow Roundup, and Storm Supply crashes pay out earned deliveries minus 20% insurance!
          this._beginEndShiftFadeToInvoice();
        }
      }, 2200);
    }

    _respawnTutorialAtHelipad() {
      if (!this.heli || !this.tutorialActive) return;
      // Clean up any carried trees cleanly so respawn never leaves orphaned meshes
      if (this.heli.carriedTrees && this.heli.carriedTrees.length > 0) {
        const dropped = this.heli.detachAllCarriedTrees();
        for (const d of (dropped || [])) {
          if (d && d.mesh && d.mesh.parent) d.mesh.parent.remove(d.mesh);
        }
      }
      // Reset helicopter cleanly onto the mobile fuel truck helipad
      const spawnPos = HELI_START_POS.clone();
      spawnPos.y = FUEL_PAD_CENTER.y + (this.heli.skidOffset || 1.24);
      this.heli.reset(spawnPos, Math.PI / 2);
      this.heli.fuel = this.tutorialStep === 'fuel_demo' ? 16 : 100;
      this.heli.fuelEmpty = false;
      this.fuelAlarmAck = false;
      this.fuelAlarmTimer = 0;
      this.camWorldYaw = Math.PI / 2;
      this.camYawOffset = 0;
      this.camPitchOffset = 0;
      this.kidAirborne = false;
      this._crashEndScheduled = false;
      this.shiftCrashed = false;
      this.runActive = false;
      if (this.elCrashBanner) this.elCrashBanner.classList.add('hidden');
      this._syncScoreHud();

      // Determine which tutorial message to resume from:
      // If they crashed while carrying a tree during swing_drop (before dropping it), resume from pickup_tree with a fresh target!
      let resumeStep = this.tutorialStep || 'takeoff';
      if (resumeStep === 'swing_drop' && !this.tutTreeDropped) {
        resumeStep = 'pickup_tree';
        if (this.world && this.world.selectNearestHarvestTree) {
          this._selectNextTargetTree();
        }
      }

      // Replay the current/previous tutorial radio message cleanly from the helipad!
      this._clearTutorialZooms();
      this._hideRadioCaption();
      this._setTutorialStep(resumeStep);
      if (this._showDropToast) {
        this._showDropToast('RESPAWNED ON HELIPAD — CONTINUING TUTORIAL', 'good');
      }
    }

    _respawnAtMpPad() {
      if (!this.heli || (!this.cowDartsSolo && (!this.mp || !this.mp.active || !this.mp.inShift))) return;
      if (this._mpRespawnReadyAt && performance.now() < this._mpRespawnReadyAt) return;
      this._mpRespawnReadyAt = 0;
      if (this.cowDartsMode && this.cowDarts && window.CowDartsArena) {
        if (this._cdNfzResetTimer) {
          clearTimeout(this._cdNfzResetTimer);
          this._cdNfzResetTimer = null;
        }
        if (this.heli.carriedTrees && this.heli.carriedTrees.length > 0) {
          const dropped = this.heli.detachAllCarriedTrees();
          for (const d of (dropped || [])) {
            if (d && d.mesh && d.mesh.parent) d.mesh.parent.remove(d.mesh);
          }
        }
        if (this.cdPhase === 'flying') {
          this.cowDarts.resetForTurn();
          if (!this.cowDartsSolo && this.mp) this.mp.sendCowDartsPickup(false);
        }
        const pad = window.CowDartsArena.PAD_POS;
        this.heli.reset(new THREE.Vector3(pad.x, pad.y + 1.24, pad.z), Math.PI);
        this.heli.fuel = 100;
        this.heli.fuelEmpty = false;
        this.camWorldYaw = Math.PI;
        this.camYawOffset = 0;
        this.camPitchOffset = 0;
        this.kidAirborne = false;
        this._crashEndScheduled = false;
        this.shiftCrashed = false;
        if (this.elCrashBanner) this.elCrashBanner.classList.add('hidden');
        this._syncScoreHud();
        if (this._showDropToast) {
          this._showDropToast('RESPAWNED AT COW DARTS PAD — CLEAR FOR TAKEOFF', 'good');
        }
        return;
      }
      // Clear any carried trees cleanly (in Tree Thief or Tower Stack, detach silently so respawn never spawns a duplicate loose item!)
      if (this.heli.carriedTrees && this.heli.carriedTrees.length > 0) {
        if (this.treeThiefMode || this.towerStackMode) {
          const dropped = this.heli.detachAllCarriedTrees();
          for (const d of (dropped || [])) {
            if (d && d.mesh && d.mesh.parent) d.mesh.parent.remove(d.mesh);
          }
        } else {
          this._dropCarriedTree();
        }
      }
      const slotIdx = this.mp.getLocalSlotIndex();
      let spawnPos = HELI_START_POS.clone();
      if (this.towerStackMode && this.towerStack) {
        const tsPad = this.towerStack.getPad(slotIdx);
        if (tsPad) {
          const spawnX = 48;
          spawnPos = new THREE.Vector3(spawnX, getTerrainHeight(spawnX, tsPad.z) + (this.heli.skidOffset || 1.24) + 0.1, tsPad.z);
        }
      } else {
        const pad = this.mp.getCoopPadForSlot(slotIdx);
        if (pad) {
          spawnPos = new THREE.Vector3(pad.x, pad.y + (this.heli.skidOffset || 1.24), pad.z);
        }
      }
      this.heli.reset(spawnPos, Math.PI / 2);
      if (this.wildfireMode) {
        this.wfBucketFill = 0;
        this.heli.setBambiBucketMode(true);
        this.heli.setBambiBucketFill(0);
        this.heli.deployRope();
      }
      this.heli.fuel = 100;
      this.heli.fuelEmpty = false;
      this.kidAirborne = false;
      this._crashEndScheduled = false;
      this.shiftCrashed = false;
      this.overtimeActive = false;
      this.overtimeUsedThisShift = false;
      this.overtimeElapsed = 0;
      this.shiftEndedEarly = false;
      if (this.world) this.world.overtimeNightMode = false;
      if (this.elCrashBanner) this.elCrashBanner.classList.add('hidden');
      this._syncScoreHud();
      if (this._showDropToast) {
        this._showDropToast('RESPAWNED AT HELIPAD — CLEAR FOR TAKEOFF', 'good');
      }
    }

    _showDropToast(text, variant = '') {
      if (!this.elDropToastWrap) return;
      const el = document.createElement('div');
      el.className = `drop-toast ${variant}`.trim();
      el.textContent = text;
      this.elDropToastWrap.appendChild(el);
      setTimeout(() => el.remove(), 2450);
    }

    _getActiveProfileName() {
      const idx = this.profileStore ? this.profileStore.activeSlot : -1;
      const slot = idx >= 0 ? this.profileStore.slots[idx] : null;
      return slot ? slot.name : 'No Pilot';
    }

    _saveProfileStore() {
      try {
        localStorage.setItem(PROFILES_STORAGE, JSON.stringify(this.profileStore));
      } catch (_) {}
    }

    _applyProfileOptions() {
      const opts = (this.career && this.career.options) || {};
      this.masterVolume = typeof opts.volume === 'number' ? opts.volume : 0.85;
      this.dialogueVolume = typeof opts.dialogueVolume === 'number' ? opts.dialogueVolume : 1.0;
      this.sfxVolume = typeof opts.sfxVolume === 'number' ? opts.sfxVolume : 1.0;
      this.musicVolume = typeof opts.musicVolume === 'number' ? opts.musicVolume : 1.0;
      this.invertCamY = Boolean(opts.invertCamY);
      const profMode = (opts.flightMode === 'acro' || opts.flightMode === 'arcade' || opts.flightMode === 'kid')
        ? opts.flightMode
        : (opts.kidMode ? 'kid' : 'acro');
      this.flightMode = profMode;
      this.kidMode = this.flightMode === 'kid';
      this.assistsEnabled = opts.assistsEnabled !== false;
      this.keyOverlayEnabled = Boolean(opts.keyOverlayEnabled);

      if (this.audio && this.audio.setVolume) this.audio.setVolume(this.masterVolume);
      if (this.audio && this.audio.setDialogueVolume) this.audio.setDialogueVolume(this.dialogueVolume);
      if (this.audio && this.audio.setSfxVolume) this.audio.setSfxVolume(this.sfxVolume);
      if (this.audio && this.audio.setMusicVolume) this.audio.setMusicVolume(this.musicVolume);
      if (this.elRngMasterVol) this.elRngMasterVol.value = String(Math.round(this.masterVolume * 100));
      if (this.elOptVolVal) this.elOptVolVal.textContent = `${Math.round(this.masterVolume * 100)}%`;
      if (this.elRngDialogueVol) this.elRngDialogueVol.value = String(Math.round(this.dialogueVolume * 100));
      if (this.elOptDialogueVolVal) this.elOptDialogueVolVal.textContent = `${Math.round(this.dialogueVolume * 100)}%`;
      if (this.elRngSfxVol) this.elRngSfxVol.value = String(Math.round(this.sfxVolume * 100));
      if (this.elOptSfxVolVal) this.elOptSfxVolVal.textContent = `${Math.round(this.sfxVolume * 100)}%`;
      if (this.elRngMusicVol) this.elRngMusicVol.value = String(Math.round(this.musicVolume * 100));
      if (this.elOptMusicVolVal) this.elOptMusicVolVal.textContent = `${Math.round(this.musicVolume * 100)}%`;
      if (this.elChkInvertY) this.elChkInvertY.checked = this.invertCamY;
      if (this.elChkKidMode) this.elChkKidMode.checked = this.kidMode;
      if (this.elChkAssists) this.elChkAssists.checked = this.assistsEnabled;
      if (this.elChkKeyOverlay) this.elChkKeyOverlay.checked = this.keyOverlayEnabled;
      if (this.elKeyOverlay) {
        this.elKeyOverlay.classList.toggle('hidden', !this.started || !this.keyOverlayEnabled);
      }
      if (this._syncKidModeUi) this._syncKidModeUi();
      if (this._syncPauseToggleLabels) this._syncPauseToggleLabels();
    }

    _saveProfileOptions() {
      if (!this.career) return;
      this.career.options = {
        volume: typeof this.masterVolume === 'number' ? this.masterVolume : 0.85,
        dialogueVolume: typeof this.dialogueVolume === 'number' ? this.dialogueVolume : 1.0,
        sfxVolume: typeof this.sfxVolume === 'number' ? this.sfxVolume : 1.0,
        musicVolume: typeof this.musicVolume === 'number' ? this.musicVolume : 1.0,
        invertCamY: Boolean(this.invertCamY),
        kidMode: Boolean(this.kidMode),
        flightMode: this.flightMode || (this.kidMode ? 'kid' : 'acro'),
        assistsEnabled: Boolean(this.assistsEnabled),
        keyOverlayEnabled: Boolean(this.keyOverlayEnabled)
      };
      this._saveCareer();
    }

    _switchProfile(slotIdx) {
      const slot = this.profileStore.slots[slotIdx];
      if (!slot) return;
      this.profileStore.activeSlot = slotIdx;
      this.career = sanitizeCareer(slot.career);
      slot.career = this.career;
      window.__DEBUG_UNLOCK_ALL = Boolean(this.career.debugUnlockAll);
      this.tutorialPending = !Boolean(this.career.tutorialCompleted);
      this.debugAuthed = Boolean(this.career && this.career.debugAuthed);
      this.heliModel = this.career.selectedHeli || 'r22';
      if (this.heli) {
        this._applyEquippedLivery(this.heliModel);
        this.heli.setModel(this.heliModel);
      }
      this._syncFuelTruckForModel(this.heliModel);
      this._applyProfileOptions();
      this._saveProfileStore();
      this._syncBankLabels();
      if (this._syncDebugUi) this._syncDebugUi();
    }

    _renderProfileSlots() {
      const list = document.getElementById('profile-slots-list');
      if (!list) return;
      list.innerHTML = '';
      for (let i = 0; i < MAX_PROFILES; i++) {
        const slot = this.profileStore.slots[i];
        const row = document.createElement('div');
        row.className = 'profile-slot-row';
        if (slot) {
          const isActive = this.profileStore.activeSlot === i;
          const btn = document.createElement('button');
          btn.className = 'btn-profile-slot' + (isActive ? ' active' : '');
          btn.innerHTML = `
            <div>
              <div class="profile-slot-name">${slot.name}</div>
              <div class="profile-slot-meta">$${slot.career.bank.toLocaleString()} &middot; ${slot.career.totalTrees} Trees &middot; ${slot.career.ownedHelis.length} Aircraft</div>
            </div>
            ${isActive ? '<span class="profile-slot-badge">ACTIVE</span>' : ''}
          `;
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            this._switchProfile(i);
            if (this._closeProfileSelect) this._closeProfileSelect();
          });
          const del = document.createElement('button');
          del.className = 'btn-profile-delete';
          del.textContent = 'Delete';
          del.addEventListener('click', (e) => {
            e.stopPropagation();
            if (this._openDeleteProfileModal) this._openDeleteProfileModal(i);
          });
          row.appendChild(btn);
          row.appendChild(del);
        } else {
          const btn = document.createElement('button');
          btn.className = 'btn-profile-slot empty';
          btn.textContent = '+ Create New Pilot';
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (this._openCreateProfileModal) this._openCreateProfileModal(i);
          });
          row.appendChild(btn);
        }
        list.appendChild(row);
      }
    }

    _saveCareer() {
      const idx = this.profileStore ? this.profileStore.activeSlot : -1;
      if (idx >= 0 && this.profileStore.slots[idx]) {
        this.profileStore.slots[idx].career = this.career;
      }
      this._saveProfileStore();
      this._syncBankLabels();
    }

    _syncBankLabels() {
      const bankStr = `$${(this.career ? this.career.bank : 0).toLocaleString()}`;
      const elTitlePilot = document.getElementById('title-pilot-name');
      const elPauseBank = document.getElementById('pause-bank-val');
      const elHangarBank = document.getElementById('hangar-bank-val');
      const elMpHangarBank = document.getElementById('mp-hangar-bank-val');
      if (elTitlePilot) elTitlePilot.textContent = this._getActiveProfileName();
      if (elPauseBank) elPauseBank.textContent = bankStr;
      if (elHangarBank) elHangarBank.textContent = bankStr;
      if (elMpHangarBank) elMpHangarBank.textContent = bankStr;
    }

    _isMultiplayerShift() {
      return Boolean(this.mp && this.mp.active && this.mp.inShift);
    }

    _getActiveHeliSpec() {
      const base = HELI_CATALOG.find((h) => h.id === this.heliModel) || HELI_CATALOG[0];
      if (this._isMultiplayerShift()) {
        // Multiplayer balance: disable all aircraft speed/handling/fuel/payout/capacity buffs
        return Object.assign({}, base, {
          fuelBurnMult: 1.0,
          payoutMult: 1.0,
          speedMult: 1.0,
          maxCapacity: 1,
          handlingMult: 1.0,
          hoverDampMult: 1.0,
          bullseyeBonusMult: 1.0,
          dropZoneForgiveMult: 1.0,
          tankCapMult: 1.0,
          armoredSkids: false
        });
      }
      return base;
    }

    _syncFuelTruckForModel(modelId) {
      if (this.audio && typeof this.audio.setHelicopterModel === 'function') {
        this.audio.setHelicopterModel(modelId);
      }
      if (!this.world || !this.world.setMilitaryFuelTruck) return;
      const spec = HELI_CATALOG.find((h) => h.id === modelId) || HELI_CATALOG[0];
      this.world.setMilitaryFuelTruck(Boolean(spec && spec.isLarge));
    }

    _regenerateWorldMap(opts) {
      if (!this.world || typeof this.world.regenerateMap !== 'function') return null;
      const state = this.world.regenerateMap(opts);
      this._buildTopoMapCanvas();
      this._initPickerTeams();
      this._updateGps(performance.now() / 1000, FUEL_PAD_CENTER.y);
      return state;
    }

    // Three different jobs out of four. Bigger jobs pay more, always $5,000 to $15,000 (trees pay per tree as before).
    _rollJobs() {
      const pick = (a) => a[Math.floor(Math.random() * a.length)];
      const roll = (type, sizes) => {
        const [count, lo, hi] = pick(sizes);
        return { type, count, pay: Math.round((lo + Math.random() * (hi - lo)) / 250) * 250 };
      };
      const all = [
        { type: 'trees' },
        roll('crops', [[6, 5000, 9000], [7, 7500, 12000], [8, 10000, 15000]]),
        roll('cattle', [[4, 5000, 9000], [5, 7500, 12000], [6, 10000, 15000]]),
        roll('supply', [[4, 5000, 9000], [5, 7500, 12000], [6, 10000, 15000]])
      ];
      all.splice(Math.floor(Math.random() * all.length), 1);
      for (let i = all.length - 1; i > 0; i--) {
        const k = Math.floor(Math.random() * (i + 1));
        [all[i], all[k]] = [all[k], all[i]];
      }
      return all;
    }

    _openJobBoard() {
      const c = this.career;
      const day = c.shiftCount || 0;
      // Saved with the pilot, so quitting to the menu and coming back can't re-roll the day
      if (!c.jobDay || c.jobDay.day !== day || !Array.isArray(c.jobDay.jobs)) {
        const lastFire = Number.isFinite(c.lastFireDay) ? c.lastFireDay : -9;
        c.jobDay = { day, fire: day >= 2 && lastFire < day - 1 && Math.random() < WILDFIRE_CHANCE, jobs: this._rollJobs() };
        this._saveCareer();
      }
      if (c.jobDay.fire) {
        // The farm is on fire: that comes first, and the clipboard is back next shift
        c.jobDay.fire = false;
        c.lastFireDay = day;
        this._saveCareer();
        this._freshShiftMap(true);
        this._startWildfireMode();
        return;
      }

      this.jobBoardOpen = true;
      this.started = true;
      this.paused = false;
      this.dayComplete = true; // parked on the pad, same as behind an invoice
      this.shiftEndingRTB = false;
      this.endShiftFading = false;
      this.hangarActive = false;
      this.wasPointerLocked = false;
      this.keys = {};
      if (document.pointerLockElement === this.canvas && document.exitPointerLock) document.exitPointerLock();
      this.heli.setBambiBucketMode(false);
      this.heli.reset(HELI_START_POS, Math.PI / 2);
      this.heli.ropeGroup.visible = false;
      if (this.heli.hoverReticle) this.heli.hoverReticle.visible = false;
      this.padOrbitActive = true;
      this.padOrbitAngle = 0.72;
      if (this.world) {
        this.world._setHarvestPropsVisible(true);
        this.world.setTargetTree(null);
      }
      for (const el of [this.elScoreWrap, this.elMfdWrap, this.elFuelWrap, this.elCamHint, this.elKeyOverlay, this.elSummaryModal,
        this.elPauseMenu, this.elHangarOverlay, this.elCrashBanner]) if (el) el.classList.add('hidden');
      const wfHud = document.getElementById('wildfire-hud');
      if (wfHud) wfHud.classList.add('hidden');
      if (this.elLoading) this.elLoading.classList.add('fade-out');
      if (this.elFadeCurtain) this.elFadeCurtain.classList.remove('active');
      this.audio.updateRotor(false, 0, false, false);
      this._syncKidModeUi();
      this._renderJobBoard();
      document.getElementById('job-board').classList.remove('hidden');
    }

    _closeJobBoard() {
      this.jobBoardOpen = false;
      const el = document.getElementById('job-board');
      if (el) el.classList.add('hidden');
    }

    _renderJobBoard() {
      const { day, jobs } = this.career.jobDay;
      const money = (n) => `$${n.toLocaleString()}`;
      const info = {
        trees: () => ['Tree Harvest', 'Sling cut Christmas trees from the orchard into the trailer. A full work day.', 'Paid per tree'],
        crops: (j) => ['Crop Dusting', `Spray ${j.count} farm fields. Fly low, and refill at the fuel truck.`, money(j.pay)],
        cattle: (j) => ['Cattle Move', `Sling ${j.count} cows from one ranch to another and set them down in the new pasture.`, money(j.pay)],
        supply: (j) => ['Supply Delivery', `Fly ${j.count} crates to snowed-in farms. Expect strong gusts and snow.`, money(j.pay)]
      };
      document.getElementById('job-day').textContent = `DAY ${day + 1}`;
      document.getElementById('job-bank').textContent = money(this.career.bank || 0);
      document.getElementById('job-heli').textContent = this._getActiveHeliSpec().name;
      const list = document.getElementById('job-list');
      list.innerHTML = '';
      jobs.forEach((job) => {
        const [name, desc, pay] = info[job.type](job);
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'job-card';
        b.dataset.job = job.type;
        b.innerHTML = `<span class="job-top"><strong>${name}</strong><span class="job-pay">${pay}</span></span><span class="job-desc">${desc}</span>`;
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          this._takeJob(job);
        });
        list.appendChild(b);
      });
    }

    _takeJob(job) {
      if (!this.jobBoardOpen) return;
      this._closeJobBoard();
      this.audio.init();
      if (this.audio.stopTitleMusic) this.audio.stopTitleMusic(400);
      if (this.audio.setMenuSilent) this.audio.setMenuSilent(false);
      if (this.elKeyOverlay) this.elKeyOverlay.classList.toggle('hidden', !this.keyOverlayEnabled);
      if (job.type === 'trees') {
        this._startNewDay(true);
      } else if (job.type === 'supply') {
        this._mapRegeneratedForSession = false;
        this._startSupplyDropMode(job); // builds its own winter map
      } else {
        this._freshShiftMap(true);
        if (job.type === 'crops') this._startCropDustMode(job);
        else this._startCowRoundupMode(job);
      }
      this.heli.ropeGroup.visible = true;
    }

    // A new map for every shift, except when one was just built and not flown yet
    _freshShiftMap(noWinter) {
      const ready = !this._forceMapRegenNextShift && (this._mapRegeneratedForSession || !this._hasPlayedFirstShift);
      const st = getMapState();
      this._forceMapRegenNextShift = false;
      this._mapRegeneratedForSession = false;
      this._hasPlayedFirstShift = true;
      if (ready && !(noWinter && st && st.season === 'winter')) return;
      this._regenerateWorldMap(noWinter ? { season: Math.random() < 0.55 ? 'autumn' : 'summer' } : undefined);
    }

    // Pay so far on a clipboard job: its share of the agreed price. Without a job (dev launches) the old rate per item.
    _jobReward(done, total, each) {
      if (!this.job || !this.job.pay) return done * each;
      return Math.round((this.job.pay * Math.min(done, total)) / Math.max(1, total));
    }

    _startNewDay(forceNormalShift = false) {
      // Always cleanly tear down any active minigame (Storm, Cow, Wildfire) & timers before starting a new shift!
      this._teardownAllMinigames();
      if (this.heli && this.heli.ropeGroup) this.heli.ropeGroup.visible = true;
      if (this.freeCamActive) {
        this.freeCamActive = false;
        const fcBanner = document.getElementById('freecam-banner');
        if (fcBanner) fcBanner.classList.add('hidden');
      }
      // Every new shift starts at the job clipboard. Tree harvesting comes back here with forceNormalShift = true.
      if (!forceNormalShift && !this.tutorialActive && !this.tutorialPending) {
        this._openJobBoard();
        return;
      }
      if (this._forceMapRegenNextShift) {
        this._forceMapRegenNextShift = false;
        this._mapRegeneratedForSession = false;
        // Clear post-storm weather with a fresh non-winter map so storm wind & snow never linger
        this._regenerateWorldMap({ season: Math.random() < 0.55 ? 'autumn' : 'summer' });
      } else if (this._mapRegeneratedForSession) {
        this._mapRegeneratedForSession = false;
      } else if (this._hasPlayedFirstShift) {
        this._regenerateWorldMap();
      }
      this._hasPlayedFirstShift = true;
      if (this.audio && this.audio.stopTitleMusic) this.audio.stopTitleMusic(400);
      if (this.audio && this.audio.setMenuSilent) this.audio.setMenuSilent(false);
      this.started = true;
      this.paused = false;
      this.dayElapsed = 0;
      this.overtimeActive = false;
      this.overtimeUsedThisShift = false;
      this.overtimeElapsed = 0;
      this.shiftEndedEarly = false;
      if (this.world) this.world.overtimeNightMode = false;
      this.dayComplete = false;
      this.shiftEndingRTB = false;
      this.endShiftFading = false;
      this.padOrbitActive = false;
      this.hangarActive = false;
      this.tutorialActive = false;
      this.tutorialPending = false;
      this.tutorialFrozen = false;
      this.tutorialModalOpen = false;
      this.lastClockStr = '';
      this.gpsHudAccum = 1.0;
      this.score = 0;
      this.shiftBasePay = 0;
      this.shiftBonusPay = 0;
      this.shiftMissPay = 0;
      this.shiftFuelCost = 0;
      this.refuelCostAccum = 0;
      this.treesLoaded = 0;
      if (this.heli && this.heli.setMultiplayerBalanced) this.heli.setMultiplayerBalanced(false);
      if (this.world && this.world.clearDeliveredVisuals) this.world.clearDeliveredVisuals();
      this.dropStats = { bullseye: 0, close: 0, outer: 0, miss: 0 };
      if (this.elFadeCurtain) this.elFadeCurtain.classList.remove('active');
      if (this.elSummaryModal) this.elSummaryModal.classList.add('hidden');
      if (this.elRadioBanner) this.elRadioBanner.classList.add('hidden');
      if (this.elHangarOverlay) this.elHangarOverlay.classList.add('hidden');
      if (this.elPauseMenu) this.elPauseMenu.classList.add('hidden');
      if (this.elLoading) this.elLoading.classList.add('fade-out');
      if (this.elScoreWrap) this.elScoreWrap.classList.remove('hidden');
      if (this.elMfdWrap) this.elMfdWrap.classList.remove('hidden');
      if (this.elFuelWrap) this.elFuelWrap.classList.remove('hidden');
      this._resetFlight();
      this._updateDayClockHud();
      this._updateGps(performance.now() / 1000, FUEL_PAD_CENTER.y);
      this._syncKidModeUi();
      this._relockCameraIfEnabled();
      this.lastTime = performance.now();
      this._playRadioTransmission(
        'shift_start',
        'Pilot, this is your flight controller. You are cleared for takeoff.',
        null,
        null,
        'FLIGHT CONTROLLER'
      );
    }

    _updateCowDartsGameplay(dt, timeSec) {
      if (!this.cowDarts || (!this.mp && !this.cowDartsSolo)) return;
      const isMyTurn = this.cowDartsSolo || (this.mp && this.cdActivePlayerId === this.mp.localId);

      if (isMyTurn && this.cdPhase === 'flying' && this.heli && !this.heli.crashed) {
        // 1. Hook the cow from the corridor pen!
        if (!this.cowDarts.cowPickedUp && this.heli.ropeLowered && this.heli.carriedTrees.length === 0) {
          const hp = this.heli.hookPos;
          const pen = window.CowDartsArena.COW_PEN_POS;
          const dPen = Math.hypot(hp.x - pen.x, hp.z - pen.z);
          if (dPen <= 5.4 && hp.y <= 5.0) {
            this.cowDarts.cowPickedUp = true;
            if (this.cowDarts.pickupCow) this.cowDarts.pickupCow.visible = false;
            if (this.cowDarts.pickupRing) this.cowDarts.pickupRing.visible = false;
            const cowMesh = window.CowDartsArena.buildCelCowMesh();
            this.heli.attachTree({ key: 'cow', label: 'Cow', weight: 1.0, value: 0 }, cowMesh);
            if (!this.cowDartsSolo && this.mp) this.mp.sendCowDartsPickup(true);
            if (this.audio && this.audio.playHarvestPop) this.audio.playHarvestPop();
            if (this._showDropToast) {
              this._showDropToast('COW HOOKED! SWING & PRESS SPACE BEFORE THE RED LINE!', 'bullseye');
            }
          }
        }

        // 2. Touching the red No-Fly Zone box (extends all the way to the top of the sky!) = instant crash + auto-reset!
        const hpPos = this.heli.position;
        const tgt = window.CowDartsArena.TARGET_CENTER;
        const nfzZ = window.CowDartsArena.NFZ_FRONT_Z;
        if (
          hpPos.z <= nfzZ + 1.0 &&
          hpPos.z >= nfzZ - 78.0 &&
          Math.abs(hpPos.x - tgt.x) <= 44.0
        ) {
          if (this.heli.carriedTrees && this.heli.carriedTrees.length > 0) {
            const dropped = this.heli.detachAllCarriedTrees();
            for (const d of (dropped || [])) {
              if (d && d.mesh && d.mesh.parent) d.mesh.parent.remove(d.mesh);
            }
          }
          this.cowDarts.resetForTurn();
          if (!this.cowDartsSolo && this.mp) this.mp.sendCowDartsPickup(false);
          this._triggerExplosion('NO-FLY ZONE CRASH!');
          if (this._cdNfzResetTimer) clearTimeout(this._cdNfzResetTimer);
          this._cdNfzResetTimer = setTimeout(() => {
            this._cdNfzResetTimer = null;
            if (this.cowDartsMode && this.cdPhase === 'flying' && this.heli && this.heli.crashed) {
              this._respawnAtMpPad();
            }
          }, 1600);
        }
      }

      // 3. Step flying cow physics & evaluate score on impact!
      const res = this.cowDarts.update(dt, timeSec);
      if (res && res.landedNow) {
        this.cdLandedPos.set(res.x, 0.55, res.z);
        this.cdPhase = 'score_pause';
        if (this.world && this.world.spawnBurst) {
          this.world.spawnBurst(this.cdLandedPos.clone(), 0xfacc15, 22);
        }
        const isAiTurnOnHost = Boolean(
          this.mp &&
          this.mp.role === 'host' &&
          this.cdActivePlayerId &&
          this.mp.aiControllers &&
          this.mp.aiControllers.has(this.cdActivePlayerId)
        );
        if (isMyTurn || isAiTurnOnHost) {
          const sc = this.cowDarts.evaluateScore(res.x, res.z, this.cdLaunchFoul);
          if (this.cowDartsSolo) {
            this.cdSoloTotalScore = (this.cdSoloTotalScore || 0) + sc.points;
            this.cdSoloBestShot = Math.max(this.cdSoloBestShot || 0, sc.points);
            const pilotName = (this.career && this.career.name) ? this.career.name : 'Solo Pilot';
            this._handleCowDartsScore({
              pilotName,
              points: sc.points,
              label: sc.label,
              dist: sc.dist,
              totalScore: this.cdSoloTotalScore
            });
          } else if (this.mp) {
            const scorerId = isAiTurnOnHost ? this.cdActivePlayerId : this.mp.localId;
            const scorer = this.mp.players.get(scorerId);
            this.mp.sendCowDartsScore(
              scorerId,
              scorer ? scorer.name : 'Pilot',
              sc.points,
              sc.label,
              sc.dist
            );
          }
        }
      }
    }

    _updateDayClockHud() {
      if (this.testFlight) {
        if (this.lastClockStr !== 'TEST') {
          this.lastClockStr = 'TEST';
          if (this.elDayPhase) this.elDayPhase.textContent = 'TEST FLIGHT';
          if (this.elDayClock) {
            this.elDayClock.textContent = 'NO LIMIT';
            this.elDayClock.classList.remove('sunset-warn');
          }
        }
        return;
      }
      if (this.cowDartsMode) {
        const key = `DARTS|R${this.cdRound || 1}/3`;
        if (key !== this.lastClockStr) {
          this.lastClockStr = key;
          if (this.elDayPhase) this.elDayPhase.textContent = 'COW DARTS';
          if (this.elDayClock) {
            this.elDayClock.textContent = `ROUND ${this.cdRound || 1}/3`;
            this.elDayClock.classList.remove('sunset-warn');
          }
        }
        return;
      }
      if (this.mp && this.mp.active && this.mp.inShift) {
        let phase = 'SHIFT';
        let timeStr = '00:00';
        let warn = false;
        if (this.shiftEndingRTB) {
          const st = this.mp.getLandedForEndStats();
          phase = 'RTB';
          timeStr = `${st.landed}/${st.total} LANDED`;
          warn = true;
        } else {
          const remSec = Math.max(0, Math.ceil(this.DAY_DURATION_SEC - this.dayElapsed));
          const mins = Math.floor(remSec / 60);
          const secs = remSec % 60;
          timeStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
          warn = remSec <= 60;
        }
        const key = `${phase}|${timeStr}`;
        if (key !== this.lastClockStr) {
          this.lastClockStr = key;
          if (this.elDayPhase) this.elDayPhase.textContent = phase;
          if (this.elDayClock) {
            this.elDayClock.textContent = timeStr;
            this.elDayClock.classList.toggle('sunset-warn', warn);
          }
        }
        return;
      }
      if (this.overtimeActive) {
        const remSec = Math.max(0, Math.ceil(this.OVERTIME_DURATION_SEC - this.overtimeElapsed));
        const mins = Math.floor(remSec / 60);
        const secs = remSec % 60;
        const phase = 'OVERTIME 1.5×';
        const timeStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
        const key = `${phase}|${timeStr}`;
        if (key !== this.lastClockStr) {
          this.lastClockStr = key;
          if (this.elDayPhase) this.elDayPhase.textContent = phase;
          if (this.elDayClock) {
            this.elDayClock.textContent = timeStr;
            this.elDayClock.classList.toggle('sunset-warn', remSec <= 60);
          }
        }
        return;
      }
      if (this.supplyDropMode) {
        const timeStr = '10:45 PM';
        if (timeStr !== this.lastClockStr) {
          this.lastClockStr = timeStr;
          if (this.elDayPhase) this.elDayPhase.textContent = 'BLIZZARD';
          if (this.elDayClock) {
            this.elDayClock.textContent = timeStr;
            this.elDayClock.classList.remove('sunset-warn');
          }
        }
        return;
      }
      const progress = THREE.MathUtils.clamp(this.dayElapsed / this.DAY_DURATION_SEC, 0, 1);
      // 05:45 AM (345 min) -> 07:45 PM (1185 min) = 14-hour Pacific Northwest harvest shift
      const totalMinutes = Math.floor(345 + progress * 840);
      const hr24 = Math.floor(totalMinutes / 60) % 24;
      const mins = totalMinutes % 60;
      const ampm = hr24 >= 12 ? 'PM' : 'AM';
      const hr12 = hr24 % 12 === 0 ? 12 : hr24 % 12;
      const timeStr = `${String(hr12).padStart(2, '0')}:${String(mins).padStart(2, '0')} ${ampm}`;

      let phase = 'DAY';
      if (progress < 0.1) phase = 'DAWN';
      else if (progress < 0.22) phase = 'SUNRISE';
      else if (progress < 0.45) phase = 'MORNING';
      else if (progress < 0.72) phase = 'MIDDAY';
      else if (progress < 0.88) phase = 'GOLDEN HR';
      else phase = 'SUNSET';

      if (timeStr !== this.lastClockStr) {
        this.lastClockStr = timeStr;
        if (this.elDayPhase) this.elDayPhase.textContent = phase;
        if (this.elDayClock) {
          this.elDayClock.textContent = timeStr;
          this.elDayClock.classList.toggle('sunset-warn', progress >= 0.86);
        }
      }
    }

    _triggerEndShiftRadio() {
      if (this.shiftEndingRTB || this.dayComplete || this.endShiftFading) return;
      this.shiftEndingRTB = true;
      // Stop targeting or picking up any new trees immediately; let pilots finish dropping any tree already on the hook!
      const carryingNow = Boolean(this.heli && this.heli.carriedTrees && this.heli.carriedTrees.length > 0);
      this.activeTeam = null;
      this.selectedTree = null;
      if (this.world) {
        this.world.setTargetTree(null);
        this.world.setTruckTargetVisible(carryingNow);
      }
      if (this.mp && this.mp.active && this.mp.inShift) {
        if (this.mp.role === 'host') this.mp.notifyShiftRtb();
        if (this.mp.broadcastTargetClaim) this.mp.broadcastTargetClaim(null);
        if (this._showDropToast) {
          this._showDropToast(
            carryingNow
              ? 'SHIFT OVER — FINISH CURRENT LOAD & LAND AT HELIPAD!'
              : 'SHIFT OVER — RETURN TO HELIPAD TO END SHIFT!',
            'bullseye'
          );
        }
      }
      if (this.elRadioBanner) this.elRadioBanner.classList.add('hidden');
      this._playRadioTransmission(
        'shift_end',
        this.mp && this.mp.active && this.mp.inShift
          ? this.cropDustMode
            ? 'Pilots, your shift is over. Return to your helipad to end the day.'
            : 'Pilots, shift timer is up! Finish your current load and return to your helipad to end the day.'
          : 'Pilot, this is your flight controller. Your shift is over. Proceed to the fuel truck.',
        null,
        null,
        'FLIGHT CONTROLLER'
      );
      this._relockCameraIfEnabled();
    }

    _beginEndShiftFadeToInvoice() {
      if (this.testFlight) return this._endTestFlight();
      if (this.endShiftFading || this.dayComplete) return;
      this.endShiftFading = true;
      this.wasPointerLocked = false;
      this.keys = {};
      if (this.elRadioBanner) this.elRadioBanner.classList.add('hidden');
      if (document.pointerLockElement === this.canvas && document.exitPointerLock) {
        document.exitPointerLock();
      }
      if (this.elFadeCurtain) this.elFadeCurtain.classList.add('active');
      if (this._endShiftFadeTimer) clearTimeout(this._endShiftFadeTimer);
      this._endShiftFadeTimer = setTimeout(() => {
        this._endShiftFadeTimer = null;
        this._finishWorkday();
        if (this.elFadeCurtain) this.elFadeCurtain.classList.remove('active');
      }, 700);
    }

    _finishWorkday() {
      if (this.testFlight) return this._endTestFlight();
      if (this.dayComplete) return;
      this.dayComplete = true;
      this.endShiftFading = false;
      this.shiftEndingRTB = false;
      this.paused = false;
      this.optionsModalOpen = false;
      this.gpModalOpen = false;
      if (this.elPauseMenu) this.elPauseMenu.classList.add('hidden');
      if (this.elOptionsModal) this.elOptionsModal.classList.add('hidden');
      if (this.elGpModal) this.elGpModal.classList.add('hidden');
      if (this.elKbModal) this.elKbModal.classList.add('hidden');
      ['debug-modal', 'fs-prompt-popup', 'input-setup-modal', 'flight-mode-modal'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.classList.add('hidden');
      });
      if (this.elCrashBanner) this.elCrashBanner.classList.add('hidden');
      this.wasPointerLocked = false;
      this.keys = {};
      if (this.audio.setMenuSilent) this.audio.setMenuSilent(true);
      this.audio.updateRotor(false, 0, false, false);
      if (document.pointerLockElement === this.canvas && document.exitPointerLock) {
        document.exitPointerLock();
      }

      // If finishing a Multiplayer shift (Team Harvest, Timber Rush, Cow Darts, Team Wildfire, Firestorm), show the Work Order MP Results modal!
      if (this.mp && this.mp.active && this.mp.inShift) {
        const wfHud = document.getElementById('wildfire-hud');
        if (wfHud) wfHud.classList.add('hidden');
        this.mp.notifyShiftEnded();
        this._showMpResultsModal();
        return;
      }

      // If finishing (or crashing/ending early) a Crop Dusting shift, pay $3,000 per finished field (-20% on crash)!
      if (this.cropDustCompletedThisShift || this.cropDustMode) {
        const wasCrashed = Boolean(this.shiftCrashed);
        this.shiftCrashed = false;
        this._crashEndScheduled = false;
        const fieldsDone = this.cropFieldsCompleted || 0;
        const fieldsTotal = this.cropFieldsTotal || 6;
        this.cropDustCompletedThisShift = false;
        this.cropDustMode = false;
        this.cropDustDone = false;
        if (this.heli && this.heli.setCropDustMode) this.heli.setCropDustMode(false);
        if (this.world && this.world.clearCropDusting) this.world.clearCropDusting();
        const cdHud = document.getElementById('cropdust-hud');
        if (cdHud) cdHud.classList.add('hidden');
        this.heli.reset(HELI_START_POS, Math.PI / 2);
        this.heli.ropeGroup.visible = false;
        if (this.heli.hoverReticle) this.heli.hoverReticle.visible = false;
        this.padOrbitActive = true;
        this.padOrbitAngle = 0.72;
        if (this.elScoreWrap) this.elScoreWrap.classList.add('hidden');
        if (this.elMfdWrap) this.elMfdWrap.classList.add('hidden');
        if (this.elFuelWrap) this.elFuelWrap.classList.add('hidden');
        if (this.elCamHint) this.elCamHint.classList.add('hidden');
        this._syncKidModeUi();

        const gross = this._jobReward(fieldsDone, fieldsTotal, 3000);
        const fieldRate = this.job ? `the job paid $${this.job.pay.toLocaleString()}` : '$3,000 per field';
        const insurance = wasCrashed ? Math.round(gross * 0.20) : 0;
        const reward = Math.max(0, gross - insurance);
        if (this.career) {
          this.career.bank += reward;
          this.career.totalEarnings += reward;
          this.career.shiftCount = (this.career.shiftCount || 0) + 1;
          this.career.lastShiftWasMinigame = true;
          this._saveCareer();
        }

        const secsTotal = Math.max(0, Math.round(this.cropDustElapsedSec || 0));
        const mins = Math.floor(secsTotal / 60);
        const secs = secsTotal % 60;
        const elTitle = document.getElementById('cd-res-title');
        const elSub = document.getElementById('cd-res-sub');
        const elCount = document.getElementById('cd-res-count');
        const elCov = document.getElementById('cd-res-cov');
        const elTime = document.getElementById('cd-res-time');
        const elReward = document.getElementById('cd-res-reward');
        const elBank = document.getElementById('cd-res-bank');
        const modal = document.getElementById('cropdust-result-modal');

        if (elTitle) {
          elTitle.textContent = fieldsDone >= fieldsTotal ? '🌾 CROP DUSTING COMPLETE!' : '🌾 CROP DUSTING PAY STUB';
        }
        if (elSub) {
          elSub.textContent = wasCrashed
            ? 'Aircraft crashed — 20% insurance deductible applied to finished fields.'
            : fieldsDone >= fieldsTotal
              ? `All ${fieldsTotal} crop fields dusted clean: ${fieldRate}!`
              : `Finished ${fieldsDone} of ${fieldsTotal} crop fields: ${this.job ? 'paid for your share of the job' : fieldRate}.`;
        }
        if (elCount) elCount.textContent = `${fieldsDone} / ${fieldsTotal}`;
        const elCountLabel = document.getElementById('cd-res-count-label');
        if (elCountLabel) elCountLabel.textContent = this.job ? 'Fields Finished' : 'Fields Finished (× $3,000)';
        if (elCov) elCov.textContent = `${this.cropCoveragePct || 0}%`;
        if (elTime) elTime.textContent = `${mins}:${String(secs).padStart(2, '0')}`;
        if (elReward) elReward.textContent = `+$${reward.toLocaleString()}${wasCrashed && gross > 0 ? ' (-20% crash)' : ''}`;
        if (elBank && this.career) elBank.textContent = `$${this.career.bank.toLocaleString()}`;

        if (modal) modal.classList.remove('hidden');
        if (this.audio.setMenuSilent) this.audio.setMenuSilent(false);
        if (reward > 0) this.audio.playBullseye();
        if (this.audio.startTitleMusic) this.audio.startTitleMusic();
        return;
      }

      // If finishing (or crashing/ending early) a Storm Supply Drop shift, pay $3,000 per delivered box (-20% on crash)!
      if (this.supplyDropCompletedThisShift || this.supplyDropMode) {
        const wasCrashed = Boolean(this.shiftCrashed);
        this.shiftCrashed = false;
        this._crashEndScheduled = false;
        this.supplyDropCompletedThisShift = false;
        this.supplyDropMode = false;
        this.supplyDropDone = false;
        this.stormWind = null;
        this._stormGust = null;
        this._activeWindVec = null;
        this.fallingSupplies = [];
        this._forceMapRegenNextShift = true;
        this.world.clearSupplyDrop();
        this.heli.reset(HELI_START_POS, Math.PI / 2);
        this.heli.ropeGroup.visible = false;
        if (this.heli.hoverReticle) this.heli.hoverReticle.visible = false;
        this.padOrbitActive = true;
        this.padOrbitAngle = 0.72;
        if (this.elScoreWrap) this.elScoreWrap.classList.add('hidden');
        if (this.elMfdWrap) this.elMfdWrap.classList.add('hidden');
        if (this.elFuelWrap) this.elFuelWrap.classList.add('hidden');
        if (this.elCamHint) this.elCamHint.classList.add('hidden');
        this._syncKidModeUi();

        const delivered = this.supplyDelivered || 0;
        const gross = this._jobReward(delivered, this.supplyTotal || 1, 3000);
        const insurance = wasCrashed ? Math.round(gross * 0.20) : 0;
        const reward = Math.max(0, gross - insurance);
        if (this.career) {
          this.career.bank += reward;
          this.career.totalEarnings += reward;
          this.career.shiftCount = (this.career.shiftCount || 0) + 1;
          this.career.lastShiftWasMinigame = true;
          this._saveCareer();
        }

        const secsTotal = Math.max(0, Math.round(this.supplyElapsedSec || 0));
        const mins = Math.floor(secsTotal / 60);
        const secs = secsTotal % 60;
        const elCount = document.getElementById('sup-res-count');
        const elTime = document.getElementById('sup-res-time');
        const elWind = document.getElementById('sup-res-wind');
        const elReward = document.getElementById('sup-res-reward');
        const elBank = document.getElementById('sup-res-bank');
        const modal = document.getElementById('supply-result-modal');

        if (elCount) elCount.textContent = `${delivered} / ${this.supplyTotal || 0}`;
        if (elTime) elTime.textContent = `${mins}:${String(secs).padStart(2, '0')}`;
        if (elWind) elWind.textContent = `${(this.stormWindBaseKt || 12) + 25} KT GUSTS`;
        if (elReward) elReward.textContent = `+$${reward.toLocaleString()}${wasCrashed && gross > 0 ? ' (-20% crash)' : ''}`;
        if (elBank && this.career) elBank.textContent = `$${this.career.bank.toLocaleString()}`;

        if (modal) modal.classList.remove('hidden');
        if (this.audio.setMenuSilent) this.audio.setMenuSilent(false);
        if (reward > 0) this.audio.playBullseye();
        if (this.audio.startTitleMusic) this.audio.startTitleMusic();
        return;
      }

      // If finishing (or crashing/ending early) a Cow Roundup shift, pay $1,500 per delivered cow (-20% on crash)!
      if (this.cowRoundupCompletedThisShift || this.cowRoundupMode) {
        const wasCrashed = Boolean(this.shiftCrashed);
        this.shiftCrashed = false;
        this._crashEndScheduled = false;
        this.cowRoundupCompletedThisShift = false;
        this.cowRoundupMode = false;
        this.cowRoundupDone = false;
        this.world.clearCowRoundup();
        this.heli.reset(HELI_START_POS, Math.PI / 2);
        this.heli.ropeGroup.visible = false;
        if (this.heli.hoverReticle) this.heli.hoverReticle.visible = false;
        this.padOrbitActive = true;
        this.padOrbitAngle = 0.72;
        if (this.elScoreWrap) this.elScoreWrap.classList.add('hidden');
        if (this.elMfdWrap) this.elMfdWrap.classList.add('hidden');
        if (this.elFuelWrap) this.elFuelWrap.classList.add('hidden');
        if (this.elCamHint) this.elCamHint.classList.add('hidden');
        this._syncKidModeUi();

        const returned = this.cowReturned || 0;
        const gross = this._cowReward();
        const insurance = wasCrashed ? Math.round(gross * 0.20) : 0;
        const reward = Math.max(0, gross - insurance);
        if (this.career) {
          this.career.bank += reward;
          this.career.totalEarnings += reward;
          this.career.shiftCount = (this.career.shiftCount || 0) + 1;
          this.career.lastShiftWasMinigame = true;
          this._saveCareer();
        }

        const secsTotal = Math.max(0, Math.round(this.cowElapsedSec || 0));
        const mins = Math.floor(secsTotal / 60);
        const secs = secsTotal % 60;
        const elCount = document.getElementById('cow-res-count');
        const elTime = document.getElementById('cow-res-time');
        const elFarm = document.getElementById('cow-res-farm');
        const elReward = document.getElementById('cow-res-reward');
        const elBank = document.getElementById('cow-res-bank');
        const modal = document.getElementById('cow-result-modal');

        const cattle = Boolean(this.job);
        const allCows = returned >= (this.cowTotal || 0);
        const elCowTitle = document.getElementById('cow-res-title');
        const elCowDesc = document.getElementById('cow-res-desc');
        if (elCowTitle) elCowTitle.textContent = cattle ? (allCows ? '\u{1F404} CATTLE MOVED!' : '\u{1F404} CATTLE MOVE PAY STUB') : '\u{1F404} COW ROUNDUP COMPLETE!';
        if (elCowDesc) {
          elCowDesc.textContent = !cattle
            ? "Every runaway cow is safely back inside the Farmer's fenced pasture."
            : allCows
              ? `Every cow is settled in its new pasture.${this.cowTotal > this.cowBase ? ' Thanks for catching the ones that got out!' : ''}`
              : `Delivered ${returned} of ${this.cowTotal} cows, paid for your share of the job.`;
        }
        if (elCount) elCount.textContent = `${returned} / ${this.cowTotal || 0}`;
        if (elTime) elTime.textContent = `${mins}:${String(secs).padStart(2, '0')}`;
        if (elFarm) elFarm.textContent = this.cowFarmerPropertyName || 'Cascade Farmstead';
        if (elReward) elReward.textContent = `+$${reward.toLocaleString()}${wasCrashed && gross > 0 ? ' (-20% crash)' : ''}`;
        if (elBank && this.career) elBank.textContent = `$${this.career.bank.toLocaleString()}`;

        if (modal) modal.classList.remove('hidden');
        if (this.audio.setMenuSilent) this.audio.setMenuSilent(false);
        if (reward > 0) this.audio.playBullseye();
        if (this.audio.startTitleMusic) this.audio.startTitleMusic();
        return;
      }

      // Park helicopter cleanly on the Fuel Truck helipad & start cinematic orbiting camera!
      this.heli.reset(HELI_START_POS, Math.PI / 2);
      this.heli.ropeGroup.visible = false;
      if (this.heli.hoverReticle) this.heli.hoverReticle.visible = false;
      this.padOrbitActive = true;
      this.padOrbitAngle = 0.65;
      if (this.elScoreWrap) this.elScoreWrap.classList.add('hidden');
      if (this.elMfdWrap) this.elMfdWrap.classList.add('hidden');
      if (this.elFuelWrap) this.elFuelWrap.classList.add('hidden');
      this._syncKidModeUi();

      const { bullseye, close, outer, miss } = this.dropStats;
      const inZoneTrees = bullseye + close + outer;
      const totalShiftTrees = inZoneTrees + miss;
      const subtotal = this.shiftBasePay + this.shiftBonusPay + this.shiftMissPay;
      const spec = this._getActiveHeliSpec();
      const abilityBonus = spec.payoutMult > 1 ? Math.round(subtotal * (spec.payoutMult - 1)) : 0;
      const fuelCost = this.shiftFuelCost || 0;
      const opsCost = subtotal > 0 ? (spec.operatingCost || 0) : 0;
      const preInsurance = Math.max(0, subtotal + abilityBonus - fuelCost - opsCost);
      const insuranceCost = this.shiftCrashed
        ? Math.min(preInsurance, Math.max(Math.round(preInsurance * 0.20), spec.crashRepairCost || 0))
        : 0;
      const shiftTotal = Math.max(0, preInsurance - insuranceCost);
      const wasCrashed = Boolean(this.shiftCrashed);
      const wasOvertime = Boolean(this.overtimeActive);
      const wasEndedEarly = Boolean(this.shiftEndedEarly);
      this.shiftEndedEarly = false;
      this.overtimeActive = false;
      if (this.world) this.world.overtimeNightMode = false;
      this.shiftCrashed = false;
      this._crashEndScheduled = false;

      // Commit ONLY this leg's earnings & trees to persistent career profile (day shift was already banked if overtime!)
      this.career.bank += shiftTotal;
      this.career.totalEarnings += shiftTotal;
      this.career.totalTrees += totalShiftTrees;
      if (!wasOvertime) this.career.shiftCount = (this.career.shiftCount || 0) + 1; // overtime is part of the same shift
      this.career.lastShiftWasMinigame = false;
      this._saveCareer();

      // Snapshot day shift totals before Overtime, or combine Day Shift + Night Overtime for the final invoice!
      const daySnap = wasOvertime ? this._dayShiftSnapshot : null;
      if (!wasOvertime) {
        this._dayShiftSnapshot = {
          inZoneTrees,
          miss,
          bullseye,
          close,
          outer,
          totalTrees: totalShiftTrees,
          basePay: this.shiftBasePay,
          bonusPay: this.shiftBonusPay,
          missPay: this.shiftMissPay,
          abilityBonus,
          fuelCost,
          opsCost,
          insuranceCost,
          netPay: shiftTotal,
          wasCrashed
        };
      } else {
        this._dayShiftSnapshot = null;
      }

      const dispInZone = inZoneTrees + (daySnap ? daySnap.inZoneTrees : 0);
      const dispBasePay = this.shiftBasePay + (daySnap ? daySnap.basePay : 0);
      const dispMiss = miss + (daySnap ? daySnap.miss : 0);
      const dispMissPay = this.shiftMissPay + (daySnap ? daySnap.missPay : 0);
      const dispBull = bullseye + (daySnap ? daySnap.bullseye : 0);
      const dispClose = close + (daySnap ? daySnap.close : 0);
      const dispOuter = outer + (daySnap ? daySnap.outer : 0);
      const dispBonusPay = this.shiftBonusPay + (daySnap ? daySnap.bonusPay : 0);
      const dispAbility = abilityBonus + (daySnap ? daySnap.abilityBonus : 0);
      const dispFuel = fuelCost + (daySnap ? daySnap.fuelCost : 0);
      const dispOps = opsCost + (daySnap ? daySnap.opsCost : 0);
      const dispIns = insuranceCost + (daySnap ? daySnap.insuranceCost : 0);
      const dispTotal = shiftTotal + (daySnap ? daySnap.netPay : 0);

      const setTxt = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
      };
      setTxt('inv-inzone-cnt', String(dispInZone));
      setTxt('inv-inzone-pay', `$${dispBasePay.toLocaleString()}`);
      setTxt('inv-miss-cnt', String(dispMiss));
      setTxt('inv-miss-pay', `$${dispMissPay.toLocaleString()}`);
      setTxt('inv-bull-cnt', String(dispBull));
      setTxt('inv-inner-cnt', String(dispClose));
      setTxt('inv-outer-cnt', String(dispOuter));
      setTxt('inv-bonus-pay', `+$${dispBonusPay.toLocaleString()}`);
      const elAbRow = document.getElementById('inv-ability-row');
      if (elAbRow) elAbRow.classList.toggle('hidden', dispAbility <= 0);
      setTxt('inv-ability-label', `${spec.name} Bonus (+${Math.round((spec.payoutMult - 1) * 100)}%)`);
      setTxt('inv-ability-pay', `+$${dispAbility.toLocaleString()}`);
      setTxt(
        'inv-fuel-label',
        spec.fuelCostPerTank === 0
          ? 'Electric Power (Zero Fuel Cost)'
          : spec.id === 'r22' || spec.id === 'bluejay'
            ? 'AVGAS 100LL Fuel Costs'
            : 'Jet-A Turbine Fuel Costs'
      );
      setTxt('inv-fuel-cost', dispFuel > 0 ? `-$${dispFuel.toLocaleString()}` : '$0');
      const elOpsRow = document.getElementById('inv-ops-row');
      if (elOpsRow) elOpsRow.classList.toggle('hidden', dispOps <= 0);
      setTxt('inv-ops-cost', dispOps > 0 ? `-$${dispOps.toLocaleString()}` : '$0');
      const elInsRow = document.getElementById('inv-insurance-row');
      if (elInsRow) elInsRow.classList.toggle('hidden', !(wasCrashed || (daySnap && daySnap.wasCrashed)));
      setTxt('inv-insurance-cost', dispIns > 0 ? `-$${dispIns.toLocaleString()}` : '-$0');

      const elOtRow = document.getElementById('inv-ot-breakdown-row');
      if (elOtRow) {
        elOtRow.classList.toggle('hidden', !daySnap);
        if (daySnap) {
          setTxt('inv-ot-breakdown-label', `Day Shift (${daySnap.totalTrees} trees) + Overtime (${totalShiftTrees} trees)`);
          setTxt('inv-ot-breakdown-val', `$${daySnap.netPay.toLocaleString()} + $${shiftTotal.toLocaleString()}`);
        }
      }
      setTxt('inv-shift-total-lbl', daySnap ? 'SHIFT + OVERTIME TOTAL' : 'SHIFT TOTAL PAYOUT');
      setTxt('inv-shift-total', `$${dispTotal.toLocaleString()}`);
      setTxt('inv-career-trees', this.career.totalTrees.toLocaleString());
      setTxt('inv-career-earnings', `$${this.career.totalEarnings.toLocaleString()}`);
      setTxt('inv-career-bank', `$${this.career.bank.toLocaleString()}`);

      const btnFlyOvertime = document.getElementById('btn-fly-overtime');
      if (btnFlyOvertime) {
        btnFlyOvertime.classList.toggle('hidden', Boolean(this.overtimeUsedThisShift || wasCrashed || wasOvertime || wasEndedEarly));
      }
      if (this.elSummaryModal) this.elSummaryModal.classList.remove('hidden');
      this.audio.playChaChing();
      if (this.audio.startTitleMusic) this.audio.startTitleMusic();
    }

    _startOvertimeShift() {
      if ((this.mp && this.mp.active) || this.wildfireMode || this.cowRoundupMode || this.supplyDropMode || this.cropDustMode || this.overtimeUsedThisShift) {
        return;
      }
      this.overtimeActive = true;
      this.overtimeUsedThisShift = true;
      this.overtimeElapsed = 0;
      this.shiftEndedEarly = false;
      this.dayComplete = false;
      this.shiftEndingRTB = false;
      this.endShiftFading = false;
      this.padOrbitActive = false;
      this.paused = false;
      this.shiftCrashed = false;
      this._crashEndScheduled = false;

      // Keep HUD score & treesLoaded climbing seamlessly from Day Shift into Night Overtime!
      // Only reset overtime-leg accounting deltas so banked daytime earnings are never double-counted.
      this.shiftBasePay = 0;
      this.shiftBonusPay = 0;
      this.shiftMissPay = 0;
      this.shiftFuelCost = 0;
      this.refuelCostAccum = 0;
      this.dropStats = { bullseye: 0, close: 0, outer: 0, miss: 0 };
      this.lastClockStr = '';

      if (this.world) this.world.overtimeNightMode = true;
      this._resetFlight();
      if (this.heli) {
        this.heli.fuel = 100;
        this.heli.fuelEmpty = false;
        this.heli.lightsOn = true;
        if (this.heli.setLightsEnabled) this.heli.setLightsEnabled(true);
        if (this.heli.ropeGroup) this.heli.ropeGroup.visible = true;
      }
      if (this.elSummaryModal) this.elSummaryModal.classList.add('hidden');
      if (this.elScoreWrap) this.elScoreWrap.classList.remove('hidden');
      if (this.elMfdWrap) this.elMfdWrap.classList.remove('hidden');
      if (this.elFuelWrap) this.elFuelWrap.classList.remove('hidden');
      if (this.audio && this.audio.stopTitleMusic) this.audio.stopTitleMusic(350);
      if (this.audio && this.audio.setMenuSilent) this.audio.setMenuSilent(false);
      this._pickNextSelectedTree();
      this._updateDayClockHud();
      this._updateGps(performance.now() / 1000, FUEL_PAD_CENTER.y);
      this._syncScoreHud();
      this._syncKidModeUi();
      this._relockCameraIfEnabled();
      this.lastTime = performance.now();
      this._showDropToast('NIGHT OVERTIME! 4 MIN · 1.5× PAY ON ALL TREES!', 'bullseye');
    }

    _ensureHangarEnv() {
      if (!this.hangarEnv && !this._hangarEnvFailed && typeof window.HangarEnvironment === 'function') {
        try {
          this.hangarEnv = new window.HangarEnvironment(this.renderer);
        } catch (err) {
          console.warn('[Hangar] Indoor hangar failed to build, falling back to helipad view:', err);
          this.hangarEnv = null;
          this._hangarEnvFailed = true;
        }
      }
      return this.hangarEnv;
    }

    _placeHeliInHangar() {
      const env = this.hangarEnv;
      if (!env || !this.heli) return;
      this.heli.position.set(env.heliAnchor.x, env.floorY + (HELI_START_POS.y - FUEL_PAD_CENTER.y), env.heliAnchor.z);
      this.heli.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.88);
    }

    _attachHeliToHangar() {
      const env = this._ensureHangarEnv();
      if (!env || !this.heli || !this.heli.root) return false;
      env.scene.add(this.heli.root);
      this._hangarIndoor = true;
      this._placeHeliInHangar();
      this._hgYaw = this._hgYawCur = 0.42;
      this._hgPitch = this._hgPitchCur = 0.12;
      this._hgZoom = this._hgZoomCur = 1.0;
      this._hangarDrag = false;
      return true;
    }

    _detachHeliFromHangar() {
      if (!this._hangarIndoor) return;
      this._hangarIndoor = false;
      this._hangarDrag = false;
      if (this.heli && this.heli.root && this.heli.root.parent !== this.scene) {
        this.scene.add(this.heli.root);
      }
    }

    _updateIndoorHangarCamera(dt, timeSec) {
      const env = this.hangarEnv;
      env.update(dt);
      const spec = HELI_CATALOG[this.hangarIdx] || HELI_CATALOG[0];
      const large = Boolean(spec && spec.isLarge);
      const baseR = large ? 16.5 : 9.8;
      const k = 1 - Math.exp(-dt * 9);
      this._hgYawCur += (this._hgYaw - this._hgYawCur) * k;
      this._hgPitchCur += (this._hgPitch - this._hgPitchCur) * k;
      this._hgZoomCur += (this._hgZoom - this._hgZoomCur) * k;
      // The clipboard covers the left of the screen: center the aircraft in the space that's left
      const view = this._getHangarView();
      const R = baseR * view.back * this._hgZoomCur;
      const ty = large ? 1.6 : 1.05;
      const ax = env.heliAnchor.x;
      const az = env.heliAnchor.z;
      const cp = Math.cos(this._hgPitchCur);
      const b = env.bounds;
      const cx = THREE.MathUtils.clamp(ax + R * cp * Math.sin(this._hgYawCur), b.minX, b.maxX);
      const cy = THREE.MathUtils.clamp(ty + 1.2 + R * Math.sin(this._hgPitchCur), b.minY, b.maxY);
      const cz = THREE.MathUtils.clamp(az + R * cp * Math.cos(this._hgYawCur), b.minZ, b.maxZ);

      if (this.heli && this.heli.cockpit) this.heli.cockpit.update(false);
      this.heli.updateVisuals(0, timeSec, env.floorY, env.floorY, 0.05);
      if (spec && !this.career.ownedHelis.includes(spec.id)) {
        this.heli.setSilhouetteMode(true);
      }

      this.camera.fov = 50;
      this.camera.near = 0.2;
      this.camera.updateProjectionMatrix();
      this.camera.up.set(0, 1, 0);
      this.camera.position.set(cx, cy, cz);
      const dx = ax - cx;
      const dz = az - cz;
      const len = Math.max(0.001, Math.hypot(dx, dz));
      const side = len * view.side * Math.tan((this.camera.fov * Math.PI) / 360) * this.camera.aspect;
      const aimY = ty - (view.side > 0 ? (large ? 0.1 : 0) : large ? 2.2 : 1.4);
      this.camera.lookAt(ax + (dz / len) * side, aimY, az - (dx / len) * side);
    }

    // How far right of center the aircraft goes (-1..1 of the screen), and how far to back off so it fits
    _getHangarView() {
      const card = this._elHangarCard || (this._elHangarCard = document.querySelector('.hangar-clipboard'));
      const w = window.innerWidth || 1;
      const box = card ? card.getBoundingClientRect() : null;
      if (!box || box.width > w * 0.6) return { side: 0, back: 1 }; // narrow screens keep the card along the bottom
      const free = (w - box.right) / w;
      const freeAspect = (free * w) / Math.max(1, window.innerHeight);
      return { side: 1 - free, back: THREE.MathUtils.clamp(1.3 / freeAspect, 1, 1.5) };
    }

    /**
     * Test Fly: a normal orchard with no clock, no pay, no bills and nothing saved, in the hangar's
     * current helicopter wearing its basic livery. Ends back in the hangar on the same helicopter.
     */
    _startTestFlight() {
      if (!this.hangarActive || this._isMultiplayerShift()) return;
      if (this.hangarReturnTo === 'pause' && !this.dayComplete) return;
      const spec = HELI_CATALOG[this.hangarIdx] || HELI_CATALOG[0];
      const keep = {};
      for (const k of ['score', 'shiftBasePay', 'shiftBonusPay', 'shiftMissPay', 'shiftFuelCost', 'refuelCostAccum', 'treesLoaded',
        'dropStats', 'dayElapsed', 'overtimeActive', 'overtimeUsedThisShift', 'overtimeElapsed', 'shiftEndedEarly', 'dayComplete',
        'tutorialPending']) keep[k] = this[k];
      const reticle = this._hangarBackup ? this._hangarBackup.retVis : true;
      this.testFlight = { idx: this.hangarIdx, returnTo: this.hangarReturnTo, keep };

      this.hangarActive = false;
      this._detachHeliFromHangar();
      this._hangarPreviewLivery = null;
      this._hangarBackup = null;
      this.heli._hangarStatic = false;
      this.heli.setSilhouetteMode(false);
      const stock = (LIVERY_CATALOG[spec.id] || [])[0];
      this.heliModel = spec.id;
      if (stock) this.heli.setLivery(spec.id, stock.id, stock.url);
      this.heli.setModel(spec.id);
      if (this.heli.hoverReticle) this.heli.hoverReticle.visible = reticle;
      if (this.menuDroneGroup) this.menuDroneGroup.visible = false;
      this.audio.init();

      this._startNewDay(true); // resets the shift counters, picks a fresh orchard and puts us on the pad
      this.dayElapsed = this.DAY_DURATION_SEC * 0.35; // clear daylight, and the clock stays put
      this._syncFuelTruckForModel(spec.id);
      if (this.elKeyOverlay) this.elKeyOverlay.classList.toggle('hidden', !this.keyOverlayEnabled);
      this._updateDayClockHud();
      this._syncScoreHud();
      this._syncTestFlightUi();
      this._showDropToast(`TEST FLIGHT · ${spec.name.toUpperCase()} · NO PAY · PAUSE TO GO BACK`, 'bullseye');
    }

    _syncTestFlightUi() {
      const on = Boolean(this.testFlight);
      const btnEnd = document.getElementById('btn-end-shift');
      if (btnEnd) btnEnd.textContent = on ? 'End Test Flight' : 'End Shift Early';
      if (this.elHangarBtnWrap && on) this.elHangarBtnWrap.classList.add('hidden');
    }

    // Puts everything back the way it was before the test flight
    _leaveTestFlight() {
      const tf = this.testFlight;
      if (!tf) return null;
      this.testFlight = null;
      if (this._testRespawnTimer) clearTimeout(this._testRespawnTimer);
      this._testRespawnTimer = null;
      Object.assign(this, tf.keep);
      this.heliModel = this.career.selectedHeli;
      this._applyEquippedLivery(this.heliModel);
      this.heli.setModel(this.heliModel);
      this._syncFuelTruckForModel(this.heliModel);
      if (this.world && this.world.clearDeliveredVisuals) this.world.clearDeliveredVisuals();
      this._hideRadioCaption();
      if (this.audio && this.audio.stopRadioVoice) this.audio.stopRadioVoice();
      this.lastClockStr = '';
      this._syncTestFlightUi();
      return tf;
    }

    _endTestFlight() {
      const tf = this._leaveTestFlight();
      if (!tf) return;
      this.paused = false;
      this.shiftEndingRTB = false;
      this._regenerateWorldMap(); // fresh trees for the next real shift
      this._mapRegeneratedForSession = true;
      this._resetFlight();
      this._updateDayClockHud();
      if (this.elCrashBanner) this.elCrashBanner.classList.add('hidden');
      if (this.audio.startTitleMusic) this.audio.startTitleMusic();
      this._openHangar(tf.returnTo);
      this.hangarIdx = tf.idx;
      this._renderHangarPreview();
    }

    _scheduleTestRespawn() {
      const elSub = document.getElementById('crash-sub');
      if (elSub) elSub.textContent = 'TEST FLIGHT — BACK TO THE HELIPAD...';
      if (this._testRespawnTimer) return;
      this._testRespawnTimer = setTimeout(() => {
        this._testRespawnTimer = null;
        if (!this.testFlight) return;
        this._resetFlight();
        if (this.elCrashBanner) this.elCrashBanner.classList.add('hidden');
      }, 1800);
    }

    _openHangar(returnTo = 'pause') {
      if (this.hangarActive) return;
      if (returnTo === 'pause' && !this.dayComplete && !this._isLandedOnHelipad()) return;
      if (this.vfx) {
        this.vfx.clear();
        this.vfx.hideAllExhaust();
      }
      this.hangarActive = true;
      this.hangarReturnTo = returnTo;
      this.padOrbitActive = true;
      this.padOrbitAngle = 0.72;
      this.optionsModalOpen = false;
      this.gpModalOpen = false;
      this.wasPointerLocked = false;
      this.keys = {};
      if (this.audio.setMenuSilent) this.audio.setMenuSilent(true);
      this.audio.updateRotor(false, 0, false, false);
      if (document.pointerLockElement === this.canvas && document.exitPointerLock) {
        document.exitPointerLock();
      }

      this._hangarBackup = {
        pos: this.heli.position.clone(),
        quat: this.heli.quaternion.clone(),
        ropeVis: this.heli.ropeGroup.visible,
        retVis: this.heli.hoverReticle ? this.heli.hoverReticle.visible : false,
        dayProg: this.dayElapsed / this.DAY_DURATION_SEC
      };

      this.heli.position.copy(HELI_START_POS);
      this.heli.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
      this._attachHeliToHangar();
      this.heli._hangarStatic = true;
      if (this.heli.cockpit) this.heli.cockpit.forceRestore();
      this.heli.ropeGroup.visible = false;
      if (this.heli.rotorBlurDisc) this.heli.rotorBlurDisc.visible = false;
      if (this.heli.hoverReticle) this.heli.hoverReticle.visible = false;

      if (this.elLoading) this.elLoading.classList.add('fade-out');
      if (this.elPauseMenu) this.elPauseMenu.classList.add('hidden');
      if (this.elRadioCapBox) this.elRadioCapBox.classList.add('hidden');
      if (this.elSummaryModal) this.elSummaryModal.classList.add('hidden');
      if (this.elScoreWrap) this.elScoreWrap.classList.add('hidden');
      if (this.elMfdWrap) this.elMfdWrap.classList.add('hidden');
      if (this.elFuelWrap) this.elFuelWrap.classList.add('hidden');
      if (this.elHangarOverlay) this.elHangarOverlay.classList.remove('hidden');
      const btnHangarStart = document.getElementById('btn-hangar-start');
      if (btnHangarStart) btnHangarStart.classList.toggle('hidden', returnTo !== 'home');
      const btnHangarBackEl = document.getElementById('btn-hangar-back');
      if (btnHangarBackEl) btnHangarBackEl.textContent = returnTo === 'home' ? 'Main Menu' : 'Back';
      this._syncKidModeUi();

      this.hangarIdx = Math.max(0, HELI_CATALOG.findIndex((h) => h.id === this.career.selectedHeli));
      this._hangarPreviewLivery = null;
      this._renderHangarPreview();
    }

    _applyEquippedLivery(modelId) {
      if (!this.heli || typeof this.heli.setLivery !== 'function') return;
      const list = LIVERY_CATALOG[modelId];
      if (!list || list.length === 0) return;
      const selMap = this.career && this.career.selectedLiveries ? this.career.selectedLiveries : {};
      const livId = selMap[modelId] || 'stock';
      const entry = list.find((l) => l.id === livId) || list[0];
      this.heli.setLivery(modelId, entry.id, entry.url);
    }

    _closeHangar() {
      if (!this.hangarActive) return;
      this.hangarActive = false;
      this._detachHeliFromHangar();
      this._hangarPreviewLivery = null;
      this.heli._hangarStatic = false;
      this.heli.setSilhouetteMode(false);
      this.heliModel = this.career.selectedHeli;
      this._applyEquippedLivery(this.heliModel);
      this.heli.setModel(this.heliModel);
      this._syncFuelTruckForModel(this.heliModel);

      if (this.elHangarOverlay) this.elHangarOverlay.classList.add('hidden');

      if (this.hangarReturnTo === 'invoice') {
        this.padOrbitActive = true;
        if (this.elSummaryModal) this.elSummaryModal.classList.remove('hidden');
        return;
      }

      this.padOrbitActive = false;
      if (this._hangarBackup) {
        // Always spawn cleanly centered on top of the Fuel Truck helipad when returning from Hangar!
        const padX = HELI_START_POS.x;
        const padZ = HELI_START_POS.z;
        const padGroundY = this._getGroundSurfaceHeight(padX, padZ);
        this.heli.position.set(padX, padGroundY + 1.22, padZ);
        this.heli.velocity.set(0, 0, 0);
        this.heli.angularVelocity.set(0, 0, 0);
        this.heli.onGround = true;
        this.heli.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
        this.heli.hookPos.set(padX, padGroundY + 0.35, padZ);
        this.heli.hookVel.set(0, 0, 0);
        this.heli.ropeGroup.visible = this.hangarReturnTo === 'launch' ? true : this._hangarBackup.ropeVis;
        if (this.heli.hoverReticle) this.heli.hoverReticle.visible = this._hangarBackup.retVis;
        const hY = this._getGroundSurfaceHeight(this.heli.hookPos.x, this.heli.hookPos.z);
        this.world.update(0, performance.now() / 1000, this.heli.position, this._hangarBackup.dayProg);
        this.heli.updateVisuals(0, performance.now() / 1000, padGroundY, hY, this.world.lowLightFactor);
        this._hangarBackup = null;
      }

      if (this.hangarReturnTo === 'home') {
        this._returnToMainMenu();
        return;
      }
      if (this.hangarReturnTo === 'launch') {
        this._beginShiftAfterHangar();
        return;
      }

      if (this.hangarReturnTo === 'title') {
        if (this.elLoading) {
        this.elLoading.style.display = '';
        this.elLoading.classList.remove('fade-out', 'hidden');
      }
      } else if (this.hangarReturnTo === 'jobs') {
        this._openJobBoard();
        return;
      } else if (this.hangarReturnTo === 'wildfire') {
        const wfModal = document.getElementById('wildfire-result-modal');
        if (wfModal) wfModal.classList.remove('hidden');
        this.padOrbitActive = true;
      } else if (this.hangarReturnTo === 'cow') {
        const cowModal = document.getElementById('cow-result-modal');
        if (cowModal) cowModal.classList.remove('hidden');
        this.padOrbitActive = true;
      } else if (this.hangarReturnTo === 'cropdust') {
        const cdModal = document.getElementById('cropdust-result-modal');
        if (cdModal) cdModal.classList.remove('hidden');
        this.padOrbitActive = true;
      } else if (this.hangarReturnTo === 'supply') {
        const supModal = document.getElementById('supply-result-modal');
        if (supModal) supModal.classList.remove('hidden');
        this.padOrbitActive = true;
      } else {
        if (this.elScoreWrap) this.elScoreWrap.classList.remove('hidden');
        if (this.elMfdWrap) this.elMfdWrap.classList.remove('hidden');
        if (this.elFuelWrap) this.elFuelWrap.classList.remove('hidden');
        if (this.elPauseMenu) this.elPauseMenu.classList.remove('hidden');
        this._syncPauseHangarAvailability();
      }
      this._syncBankLabels();
    }

    _stepHangar(dir) {
      this.hangarIdx = (this.hangarIdx + dir + HELI_CATALOG.length) % HELI_CATALOG.length;
      this._hangarPreviewLivery = null;
      this._renderHangarPreview();
    }

    _getPrereqHeli(idx) {
      if (idx <= 0 || (this.career && this.career.debugUnlockAll)) return null;
      const prev = HELI_CATALOG[idx - 1];
      if (!prev) return null;
      if (this.career && Array.isArray(this.career.ownedHelis) && this.career.ownedHelis.includes(prev.id)) {
        return null;
      }
      return prev;
    }

    _renderHangarPreview() {
      const spec = HELI_CATALOG[this.hangarIdx] || HELI_CATALOG[0];
      const owned = this.career.ownedHelis.includes(spec.id);
      const equipped = this.career.selectedHeli === spec.id;

      // Apply target livery FIRST so lazy-loading fetches ONLY the equipped/previewed livery (never 'stock'!)
      const livList = LIVERY_CATALOG[spec.id] || [];
      const eqLivId = (this.career.selectedLiveries && this.career.selectedLiveries[spec.id]) || 'stock';
      const targetLivId = owned ? (this._hangarPreviewLivery || eqLivId) : 'stock';
      const targetLivEntry = livList.find((l) => l.id === targetLivId) || livList[0];
      if (targetLivEntry && this.heli && typeof this.heli.setLivery === 'function') {
        this.heli.setLivery(spec.id, targetLivEntry.id, targetLivEntry.url);
      }

      // Switch 3D airframe & apply pure pitch-black unlit silhouette if LOCKED!
      this.heli._hangarStatic = true;
      this.heli.setModel(spec.id);
      this._syncFuelTruckForModel(spec.id);
      if (this._hangarIndoor) {
        this._placeHeliInHangar();
      } else {
        this.heli.position.copy(HELI_START_POS);
      }
      if (this.heli.mainRotor) this.heli.mainRotor.rotation.y = 0.42;
      this.heli.setSilhouetteMode(!owned);
      const previewGroundY = this._hangarIndoor && this.hangarEnv ? this.hangarEnv.floorY : FUEL_PAD_CENTER.y;
      this.heli.updateVisuals(0, performance.now() / 1000, previewGroundY, previewGroundY, 0.15);

      const setTxt = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
      };
      setTxt('hangar-heli-name', spec.name);
      setTxt('hangar-card-name', spec.name);
      setTxt('hangar-ability-title', spec.abilityTitle);
      setTxt('hangar-ability-desc', spec.abilityDesc);
      setTxt('h-stat-speed-val', `${spec.speed}%`);
      setTxt('h-stat-load-val', `${spec.load}%`);
      setTxt('h-stat-handle-val', `${spec.handling}%`);
      const setBar = (id, pct) => {
        const el = document.getElementById(id);
        if (el) el.style.width = `${pct}%`;
      };
      setBar('h-stat-speed-fill', spec.speed);
      setBar('h-stat-load-fill', spec.load);
      setBar('h-stat-handle-fill', spec.handling);
      // Every tank is 75 gal; what differs is how long it lasts. Minutes of hovering on one full tank:
      const tankMin = spec.fuelBurnMult > 0 ? 100 / (0.552 * spec.fuelBurnMult) / 60 : 0;
      setTxt('h-stat-fuel-val', tankMin ? `${tankMin.toFixed(1)} MIN` : 'UNLIMITED');
      setBar('h-stat-fuel-fill', tankMin ? Math.min(100, (tankMin / 5) * 100) : 100);
      const btnTest = document.getElementById('btn-hangar-test');
      if (btnTest) {
        // Mid-shift the orchard is still being worked, so the test waits until the shift is over
        const midShift = this.hangarReturnTo === 'pause' && !this.dayComplete;
        btnTest.disabled = midShift;
        btnTest.textContent = midShift ? 'Test Fly (After Your Shift)' : 'Test Fly';
      }

      const elStatus = document.getElementById('hangar-card-status');
      const btnAct = document.getElementById('btn-hangar-action');
      const prereq = owned ? null : this._getPrereqHeli(this.hangarIdx);
      if (elStatus) {
        elStatus.classList.toggle('owned', owned);
        elStatus.textContent = equipped
          ? 'OWNED · EQUIPPED'
          : owned
            ? 'OWNED · READY TO FLY'
            : prereq
              ? `LOCKED · UNLOCK ${prereq.name.toUpperCase()} FIRST · $${spec.price.toLocaleString()}`
              : `LOCKED · $${spec.price.toLocaleString()}`;
      }
      if (btnAct) {
        btnAct.classList.toggle('buy', !owned && !prereq);
        if (equipped) {
          btnAct.textContent = 'Equipped';
          btnAct.disabled = true;
        } else if (owned) {
          btnAct.textContent = 'Select Helicopter';
          btnAct.disabled = false;
        } else if (prereq) {
          btnAct.textContent = `Unlock ${prereq.name} First`;
          btnAct.disabled = true;
        } else if (this.career.bank >= spec.price) {
          btnAct.textContent = `Buy ($${spec.price.toLocaleString()})`;
          btnAct.disabled = false;
        } else {
          const need = spec.price - this.career.bank;
          btnAct.textContent = `Need $${need.toLocaleString()} More`;
          btnAct.disabled = true;
        }
      }
      this._renderHangarLiveries(spec, owned);
      this._syncBankLabels();
    }

    _renderHangarLiveries(spec, heliOwned) {
      const section = document.getElementById('hangar-livery-section');
      const swatchesEl = document.getElementById('hangar-livery-swatches');
      const nameEl = document.getElementById('hangar-livery-name');
      const buyBtn = document.getElementById('btn-livery-buy');
      if (!section || !swatchesEl) return;

      const list = LIVERY_CATALOG[spec.id];
      if (!list || list.length === 0 || !heliOwned) {
        section.classList.add('hidden');
        return;
      }

      section.classList.remove('hidden');
      this.career.ownedLiveries = this.career.ownedLiveries || { r22: ['stock'] };
      this.career.selectedLiveries = this.career.selectedLiveries || { r22: 'stock' };
      const ownedList = this.career.ownedLiveries[spec.id] || ['stock'];
      const equippedId = this.career.selectedLiveries[spec.id] || 'stock';
      const activeId = this._hangarPreviewLivery || equippedId;
      const activeEntry = list.find((l) => l.id === activeId) || list[0];

      // Show the currently previewed / equipped livery live on the 3D helicopter!
      if (this.heli && typeof this.heli.setLivery === 'function') {
        this.heli.setLivery(spec.id, activeEntry.id, activeEntry.url);
      }

      if (nameEl) {
        nameEl.textContent = activeEntry.flagship ? `★ ${activeEntry.name} (Flagship)` : activeEntry.name;
      }

      const activeOwned = ownedList.includes(activeEntry.id);
      if (buyBtn) {
        if (activeOwned) {
          buyBtn.classList.add('hidden');
        } else {
          buyBtn.classList.remove('hidden');
          if (this.career.bank >= activeEntry.price) {
            buyBtn.textContent = `Buy Paint ($${activeEntry.price.toLocaleString()})`;
            buyBtn.disabled = false;
          } else {
            const need = activeEntry.price - this.career.bank;
            buyBtn.textContent = `Need $${need.toLocaleString()} More`;
            buyBtn.disabled = true;
          }
        }
      }

      swatchesEl.innerHTML = '';
      for (const liv of list) {
        const isOwned = ownedList.includes(liv.id);
        const isEquipped = equippedId === liv.id;
        const isPreview = activeEntry.id === liv.id;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'livery-pill'
          + (liv.flagship ? ' flagship' : '')
          + (isEquipped ? ' equipped' : '')
          + (isPreview ? ' previewing' : '');

        const c = liv.colors || ['#ffffff', '#94a3b8', '#1e293b'];
        const chip = document.createElement('span');
        chip.className = 'livery-chip';
        chip.style.background = `linear-gradient(135deg, ${c[0]} 0%, ${c[0]} 42%, ${c[1]} 42%, ${c[1]} 74%, ${c[2]} 74%, ${c[2]} 100%)`;

        const meta = document.createElement('span');
        meta.className = 'livery-meta';

        const lbl = document.createElement('span');
        lbl.className = 'livery-label';
        lbl.textContent = liv.flagship ? `★ ${liv.name}` : liv.name;

        const sub = document.createElement('span');
        sub.className = 'livery-sub' + (isOwned ? ' owned' : '');
        sub.textContent = isEquipped
          ? 'EQUIPPED'
          : isOwned
            ? 'OWNED'
            : `$${liv.price.toLocaleString()}`;

        meta.appendChild(lbl);
        meta.appendChild(sub);
        btn.appendChild(chip);
        btn.appendChild(meta);

        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          this._selectHangarLivery(spec.id, liv.id);
        });
        swatchesEl.appendChild(btn);
      }
    }

    _selectHangarLivery(heliId, liveryId) {
      const list = LIVERY_CATALOG[heliId];
      if (!list) return;
      const liv = list.find((l) => l.id === liveryId);
      if (!liv) return;

      this.career.ownedLiveries = this.career.ownedLiveries || { r22: ['stock'] };
      this.career.selectedLiveries = this.career.selectedLiveries || { r22: 'stock' };
      const ownedList = this.career.ownedLiveries[heliId] || ['stock'];

      this._hangarPreviewLivery = liveryId;
      if (ownedList.includes(liveryId)) {
        this.career.selectedLiveries[heliId] = liveryId;
        this._saveCareer();
        if (this.audio && this.audio.playHarvestPop) this.audio.playHarvestPop();
      }
      this._renderHangarPreview();
    }

    _buyPreviewedLivery() {
      const spec = HELI_CATALOG[this.hangarIdx];
      if (!spec) return;
      const list = LIVERY_CATALOG[spec.id];
      if (!list) return;
      const livId = this._hangarPreviewLivery;
      const liv = list.find((l) => l.id === livId);
      if (!liv) return;

      this.career.ownedLiveries = this.career.ownedLiveries || { r22: ['stock'] };
      this.career.selectedLiveries = this.career.selectedLiveries || { r22: 'stock' };
      const ownedList = this.career.ownedLiveries[spec.id] || ['stock'];
      if (ownedList.includes(liv.id)) return;
      if (this.career.bank < liv.price) return;

      this.career.bank -= liv.price;
      ownedList.push(liv.id);
      this.career.ownedLiveries[spec.id] = ownedList;
      this.career.selectedLiveries[spec.id] = liv.id;
      this._saveCareer();

      if (this.audio && this.audio.playChaChing) this.audio.playChaChing();
      if (this.world && this.world.spawnBurst) {
        this.world.spawnBurst(HELI_START_POS.clone().add(new THREE.Vector3(0, 0.8, 0)), 0xfacc15, 28);
      }
      this._showDropToast(`UNLOCKED ${liv.name.toUpperCase()}!`, 'bullseye');
      this._renderHangarPreview();
    }

    _onHangarAction() {
      const spec = HELI_CATALOG[this.hangarIdx];
      if (!spec) return;
      const owned = this.career.ownedHelis.includes(spec.id);
      if (!owned) {
        if (this._getPrereqHeli(this.hangarIdx)) return;
        if (this.career.bank < spec.price) return;
        this.career.bank -= spec.price;
        this.career.ownedHelis.push(spec.id);
        this.career.selectedHeli = spec.id;
        this.heliModel = spec.id;
        this._saveCareer();
        this.audio.playChaChing();
        this.world.spawnBurst(HELI_START_POS.clone().add(new THREE.Vector3(0, 0.8, 0)), 0xfacc15, 36);
        this._showDropToast(`PURCHASED ${spec.name.toUpperCase()}!`, 'bullseye');
      } else {
        this.career.selectedHeli = spec.id;
        this.heliModel = spec.id;
        this._saveCareer();
        this.audio.playHarvestPop();
      }
      this._renderHangarPreview();
    }

    _updateMpHangarCamera(dt, timeSec, env) {
      env.update(dt);
      const k = 1 - Math.exp(-dt * 9);
      this._hgYawCur += (this._hgYaw - this._hgYawCur) * k;
      this._hgPitchCur += (this._hgPitch - this._hgPitchCur) * k;
      this._hgZoomCur += (this._hgZoom - this._hgZoomCur) * k;
      const c = env.lineupCenter;
      const ty = 1.8;
      const R = 33 * this._hgZoomCur;
      const cp = Math.cos(this._hgPitchCur);
      const b = env.bounds;
      const cx = THREE.MathUtils.clamp(c.x + R * cp * Math.sin(this._hgYawCur), b.minX, b.maxX);
      const cy = THREE.MathUtils.clamp(ty + 1.2 + R * Math.sin(this._hgPitchCur), b.minY, b.maxY);
      const cz = THREE.MathUtils.clamp(c.z + R * cp * Math.cos(this._hgYawCur), b.minZ, b.maxZ);

      if (this.heli && this.heli.cockpit) this.heli.cockpit.update(false);
      this.heli.updateVisuals(0, timeSec, env.floorY, env.floorY, 0.05);

      this.camera.fov = 58;
      this.camera.near = 0.3;
      this.camera.updateProjectionMatrix();
      this.camera.up.set(0, 1, 0);
      this.camera.position.set(cx, cy, cz);
      // Aim a little left of the lineup so all 4 bays sit to the right of the work-order menu
      const dxl = c.x - cx;
      const dzl = c.z - cz;
      const len = Math.max(0.001, Math.hypot(dxl, dzl));
      const rightX = -dzl / len;
      const rightZ = dxl / len;
      const shift = len * (typeof this._mpLookShift === 'number' ? this._mpLookShift : 0.05);
      this.camera.lookAt(c.x - rightX * shift, ty - 1.2, c.z - rightZ * shift);
    }

    _updatePadOrbitCamera(dt, timeSec) {
      if (this.hangarActive && this._hangarIndoor && this.hangarEnv) {
        this._updateIndoorHangarCamera(dt, timeSec);
        return;
      }
      if (this._mpPreviewActive && this.mp) {
        if (this.mp._hangarEnv) {
          this._updateMpHangarCamera(dt, timeSec, this.mp._hangarEnv);
          return;
        }
        // Dedicated enclosed 3D Aircraft Hangar Showroom camera (frames all 4 lined-up bays cleanly to the right of the menu!)
        this.padOrbitAngle += dt * 0.20;
        const ho = this.mp.HANGAR_ORIGIN;
        const swayX = Math.sin(this.padOrbitAngle) * 1.4;
        const swayY = Math.cos(this.padOrbitAngle * 0.7) * 0.30;
        if (this.heli && this.heli.cockpit) this.heli.cockpit.update(false);
        this.heli.updateVisuals(0, timeSec, ho.y, ho.y, 0.05);
        this.camera.fov = 50;
        this.camera.near = 0.25;
        this.camera.updateProjectionMatrix();
        this.camera.up.set(0, 1, 0);
        this.camera.position.set(ho.x - 8.2 + swayX, ho.y + 11.4 + swayY, ho.z + 50.0);
        this.camera.lookAt(ho.x - 8.2, ho.y + 1.8, ho.z - 1.5);
        return;
      }

      this.padOrbitAngle += dt * 0.28;
      const dist = this.world && this.world.isMilitaryFuelTruck ? 18.6 : 10.6;
      const cx = FUEL_PAD_CENTER.x + Math.cos(this.padOrbitAngle) * dist;
      const cz = FUEL_PAD_CENTER.z + Math.sin(this.padOrbitAngle) * dist;
      const cy = FUEL_PAD_CENTER.y + (this.world && this.world.isMilitaryFuelTruck ? 5.6 : 3.4) + Math.sin(this.padOrbitAngle * 0.7) * 0.55;

      const orbitDayProg = this.hangarActive ? 0.76 : 0.94;
      if (this.heli && this.heli.cockpit) this.heli.cockpit.update(false);
      this.world.update(dt, timeSec, HELI_START_POS, orbitDayProg);
      this.heli.updateVisuals(
        this.hangarActive ? 0 : dt * 0.15,
        timeSec,
        FUEL_PAD_CENTER.y,
        FUEL_PAD_CENTER.y,
        this.world.lowLightFactor
      );
      if (this.hangarActive) {
        const spec = HELI_CATALOG[this.hangarIdx];
        if (spec && !this.career.ownedHelis.includes(spec.id)) {
          this.heli.setSilhouetteMode(true);
        }
      }

      this.camera.fov = 52;
      this.camera.near = 0.25;
      this.camera.updateProjectionMatrix();
      this.camera.up.set(0, 1, 0);
      this.camera.position.set(cx, cy, cz);
      const lookX = this.dayComplete && !this.hangarActive ? FUEL_PAD_CENTER.x - 1.2 : FUEL_PAD_CENTER.x;
      const lookY = this.hangarActive
        ? FUEL_PAD_CENTER.y - (this.world && this.world.isMilitaryFuelTruck ? 0.35 : 0.45)
        : FUEL_PAD_CENTER.y + 1.15;
      this.camera.lookAt(lookX, lookY, FUEL_PAD_CENTER.z);
    }

    _resetFlight() {
      // Before heli.reset() clears carried items, restore any carried minigame cows or crates so pressing R never soft-locks!
      if (this.heli && Array.isArray(this.heli.carriedTrees) && this.heli.carriedTrees.length > 0) {
        for (const item of this.heli.carriedTrees) {
          if (this.supplyDropMode && item.type && item.type.key === 'supply') {
            this.world.spawnStagingSupplyCrate(item.type.slotIdx || 0);
          } else if (this.cowRoundupMode && item.type && item.type.key === 'cow' && item.type.cowRef) {
            const c = item.type.cowRef;
            c.collected = false;
            if (c.mesh && this.world.cowRoundupGroup) {
              this.world.cowRoundupGroup.add(c.mesh);
            }
          }
        }
      }
      this.heli.reset(HELI_START_POS, Math.PI / 2);
      for (const ft of this.fallingTrees) {
        this.scene.remove(ft.mesh);
      }
      this.fallingTrees = [];
      if (this.fallingCows && this.fallingCows.length > 0) {
        for (const fc of this.fallingCows) {
          if (fc.mesh) this.scene.remove(fc.mesh);
          if (this.cowRoundupMode && fc.cowRef) {
            fc.cowRef.collected = false;
            if (fc.cowRef.mesh && this.world.cowRoundupGroup) this.world.cowRoundupGroup.add(fc.cowRef.mesh);
          }
        }
        this.fallingCows = [];
      }
      if (this.fallingSupplies && this.fallingSupplies.length > 0) {
        for (const fs of this.fallingSupplies) {
          if (fs.mesh) this.scene.remove(fs.mesh);
          if (this.supplyDropMode) this.world.spawnStagingSupplyCrate(fs.slotIdx || 0);
        }
        this.fallingSupplies = [];
      }
      if (this.world.truckCrew) this.world.truckCrew.reset();
      this.runActive = false;
      this.runElapsed = 0;
      this.fuelAlarmAck = false;
      this.fuelAlarmTimer = 0;
      this.isRefueling = false;
      this.refuelCrewState = 'idle';
      this.targetAltitude = this.heli.position.y;
      this.chaseHeading.set(1, 0, 0);
      this.camWorldYaw = Math.PI / 2;
      this.camYawOffset = 0;
      this.camPitchOffset = 0;
      this.kidAirborne = false;
      this.kidYaw = Math.PI / 2;
      this.kidPitch = 0;
      this.kidRoll = 0;
      if (!this.wildfireMode && !this.cowRoundupMode && !this.supplyDropMode) {
        this._initPickerTeams();
      } else {
        this.world.setTargetTree(null);
      }
      this._syncScoreHud();
      this._syncControlsLegendUi();
      this._syncKidModeUi();
    }

    _dropCarriedTree() {
      if (this.cowDartsMode && this.cdPhase === 'flying' && (this.cowDartsSolo || (this.mp && this.cdActivePlayerId === this.mp.localId))) {
        const droppedList = this.heli.detachAllCarriedTrees();
        if (!droppedList || droppedList.length === 0) return;
        const d = droppedList[0];
        const launchPos = (d.position ? d.position.clone() : this.heli.hookPos.clone());
        const launchVel = (d.velocity ? d.velocity.clone() : this.heli.hookVel.clone());
        if (d.mesh && d.mesh.parent) d.mesh.parent.remove(d.mesh);
        this.dropCooldown = 0.5;
        if (this.cowDartsSolo) {
          this._handleCowDartsLaunch({
            px: launchPos.x,
            py: launchPos.y,
            pz: launchPos.z,
            vx: launchVel.x,
            vy: launchVel.y,
            vz: launchVel.z,
            nfzFoul: false
          });
        } else if (this.mp) {
          this.mp.sendCowDartsLaunch(launchPos, launchVel, false);
        }
        return;
      }
      if (this.cowRoundupMode) {
        this._dropCarriedCow();
        return;
      }
      if (this.supplyDropMode) {
        this._dropCarriedSupply();
        return;
      }
      if (this.towerStackMode) {
        this._dropCarriedTowerCrate();
        return;
      }
      const droppedList = this.heli.detachAllCarriedTrees();
      if (!droppedList || droppedList.length === 0) return;

      const dropRunTime = this.runElapsed;
      const bundleSize = droppedList.length;
      this.runActive = false;
      this.runElapsed = 0;
      this._syncScoreHud();

      for (let i = 0; i < droppedList.length; i++) {
        const dropped = droppedList[i];
        dropped.mesh.position.copy(dropped.position);
        dropped.mesh.quaternion.copy(dropped.quaternion);
        this.scene.add(dropped.mesh);

        this.fallingTrees.push({
          type: dropped.type,
          mesh: dropped.mesh,
          velocity: dropped.velocity,
          spinX: 1.4 + (i - 0.5) * 0.35,
          spinZ: 0.9 + i * 0.25,
          wallHitCooldown: 0,
          runTime: dropRunTime,
          bundleSize,
          thiefCarrierId: (this.treeThiefMode && this.mp && this.thiefHolderId === this.mp.localId) ? this.mp.localId : null,
          landed: false,
          life: 5.0
        });
      }
      if (this.mp && this.mp.active && this.mp.inShift && droppedList[0]) {
        this.mp.notifyTreeDropped(droppedList[0].position, droppedList[0].velocity, bundleSize);
      }

      this.dropCooldown = 0.45;
      this.world.setTruckTargetVisible(false);
      if (this.shiftEndingRTB && this.mp && this.mp.active && this.mp.inShift) {
        this.selectedTree = null;
        this.world.setTargetTree(null);
      } else {
        this._pickNextSelectedTree();
      }
      if (this.tutorialActive && (this.tutorialStep === 'swing_drop' || this.tutorialStep === 'fly_back')) {
        this.tutTreeDropped = true;
        this.tutDropDelay = 0;
      }
    }

    _updateFallingTrees(dt) {
      const WALL_X = 1.48;
      const WALL_Z = 6.6;
      const RIM_Y = 3.74;
      const TREE_R = 0.46;

      for (let i = this.fallingTrees.length - 1; i >= 0; i--) {
        const ft = this.fallingTrees[i];
        if (!ft.landed) {
          if (ft.wallHitCooldown > 0) ft.wallHitCooldown -= dt;
          ft.velocity.y -= 19.6 * dt;
          ft.mesh.position.addScaledVector(ft.velocity, dt);
          ft.mesh.rotation.x += dt * (ft.spinX || 1.4);
          ft.mesh.rotation.z += dt * (ft.spinZ || 0.9);

          let lx = ft.mesh.position.x - TRUCK_DROP_POS.x;
          let lz = ft.mesh.position.z - TRUCK_DROP_POS.z;
          const y = ft.mesh.position.y;

          const _dzForgive = (this._getActiveHeliSpec && this._getActiveHeliSpec().dropZoneForgiveMult) || 1.0;
          const playWallHit = () => {
            if (ft.wallHitCooldown <= 0) {
              ft.wallHitCooldown = 0.24;
              this.audio.playBump();
              this.world.spawnBurst(ft.mesh.position.clone(), 0x4ade80, 8);
              if (this.vfx) this.vfx.spawnTreeImpact(ft.mesh.position, 'wall', 1.0);
            }
          };

          // A. 18-Wheeler Open-Top Dump Trailer Side Walls (X = ±1.48) — Top Rim Roll-In/Out & Wall Bounce!
          if (Math.abs(lz) <= WALL_Z + TREE_R) {
            const absX = Math.abs(lx);
            const sx = lx >= 0 ? 1 : -1;
            if (y >= RIM_Y - 0.35 && y <= RIM_Y + TREE_R && absX >= WALL_X - TREE_R && absX <= WALL_X + TREE_R) {
              if (absX < WALL_X * _dzForgive) {
                // Caught inside half of top rub rail -> rolls INWARD into the trailer bed!
                ft.mesh.position.x = TRUCK_DROP_POS.x + sx * (WALL_X - TREE_R - 0.04);
                ft.velocity.x = -sx * Math.max(2.3, Math.abs(ft.velocity.x) * 0.45);
                ft.velocity.y = Math.max(1.1, -ft.velocity.y * 0.22);
                ft.spinZ = sx * 5.2;
              } else {
                // Caught outside half of top rub rail -> bounces & rolls OUTWARD onto the ground!
                ft.mesh.position.x = TRUCK_DROP_POS.x + sx * (WALL_X + TREE_R + 0.05);
                ft.velocity.x = sx * Math.max(2.5, Math.abs(ft.velocity.x) * 0.5);
                ft.velocity.y = Math.max(0.9, -ft.velocity.y * 0.24);
                ft.spinZ = -sx * 4.8;
              }
              playWallHit();
              lx = ft.mesh.position.x - TRUCK_DROP_POS.x;
            } else if (y < RIM_Y - 0.35 && y > 0.55) {
              if (absX >= WALL_X && absX < WALL_X + TREE_R + 0.14) {
                // Bounced off the exterior steel trailer wall
                ft.mesh.position.x = TRUCK_DROP_POS.x + sx * (WALL_X + TREE_R + 0.14);
                ft.velocity.x = sx * Math.max(2.1, Math.abs(ft.velocity.x) * 0.45);
                playWallHit();
                lx = ft.mesh.position.x - TRUCK_DROP_POS.x;
              } else if (absX < WALL_X && absX > WALL_X - TREE_R - 0.06) {
                // Contained inside the steel dump bed walls
                ft.mesh.position.x = TRUCK_DROP_POS.x + sx * (WALL_X - TREE_R - 0.06);
                ft.velocity.x = -sx * Math.max(1.1, Math.abs(ft.velocity.x) * 0.4);
                lx = ft.mesh.position.x - TRUCK_DROP_POS.x;
              }
            }
          }

          // B. Front Bulkhead & Rear Barn Tailgate Walls (Z = ±6.60) — Top Rim Roll-In/Out & Wall Bounce!
          if (Math.abs(lx) <= WALL_X + TREE_R) {
            const absZ = Math.abs(lz);
            const sz = lz >= 0 ? 1 : -1;
            if (y >= RIM_Y - 0.35 && y <= RIM_Y + TREE_R && absZ >= WALL_Z - TREE_R && absZ <= WALL_Z + TREE_R) {
              if (absZ < WALL_Z * _dzForgive) {
                ft.mesh.position.z = TRUCK_DROP_POS.z + sz * (WALL_Z - TREE_R - 0.04);
                ft.velocity.z = -sz * Math.max(2.3, Math.abs(ft.velocity.z) * 0.45);
                ft.velocity.y = Math.max(1.1, -ft.velocity.y * 0.22);
                ft.spinX = -sz * 5.2;
              } else {
                ft.mesh.position.z = TRUCK_DROP_POS.z + sz * (WALL_Z + TREE_R + 0.05);
                ft.velocity.z = sz * Math.max(2.5, Math.abs(ft.velocity.z) * 0.5);
                ft.velocity.y = Math.max(0.9, -ft.velocity.y * 0.24);
                ft.spinX = sz * 4.8;
              }
              playWallHit();
              lz = ft.mesh.position.z - TRUCK_DROP_POS.z;
            } else if (y < RIM_Y - 0.35 && y > 0.55) {
              if (absZ >= WALL_Z && absZ < WALL_Z + TREE_R + 0.14) {
                ft.mesh.position.z = TRUCK_DROP_POS.z + sz * (WALL_Z + TREE_R + 0.14);
                ft.velocity.z = sz * Math.max(2.1, Math.abs(ft.velocity.z) * 0.45);
                playWallHit();
                lz = ft.mesh.position.z - TRUCK_DROP_POS.z;
              } else if (absZ < WALL_Z && absZ > WALL_Z - TREE_R - 0.06) {
                ft.mesh.position.z = TRUCK_DROP_POS.z + sz * (WALL_Z - TREE_R - 0.06);
                ft.velocity.z = -sz * Math.max(1.1, Math.abs(ft.velocity.z) * 0.4);
                lz = ft.mesh.position.z - TRUCK_DROP_POS.z;
              }
            }
          }

          // C. Semi Tractor Cab / Sleeper Roof Deflection (trees bounce off cab onto ground!)
          if (
            ft.mesh.position.z > TRUCK_POS.z + 1.85 &&
            ft.mesh.position.z < TRUCK_POS.z + 9.5 &&
            Math.abs(lx) < 1.55 &&
            ft.mesh.position.y < 4.3
          ) {
            const sx = lx >= 0 ? 1 : -1;
            ft.mesh.position.x = TRUCK_DROP_POS.x + sx * 1.65;
            ft.velocity.x = sx * Math.max(3.2, Math.abs(ft.velocity.x) * 0.5);
            ft.velocity.y = Math.max(1.6, -ft.velocity.y * 0.3);
            playWallHit();
            lx = ft.mesh.position.x - TRUCK_DROP_POS.x;
          }

          // D. Building Collisions for Dropped Trees (deflect off walls & bounce off roofs!)
          if (this._collideDroppedItemWithBuildings(ft.mesh.position, ft.velocity, 0.85)) {
            playWallHit();
            lx = ft.mesh.position.x - TRUCK_DROP_POS.x;
            lz = ft.mesh.position.z - TRUCK_DROP_POS.z;
          }

          const distTruck = Math.hypot(lx, lz);
          const speedBonus = Math.max(0, Math.round((45 - ft.runTime) * 10));
          const tStr = `${ft.runTime.toFixed(1)}s`;

          // 1. STRICT BULLSEYE — tree MUST physically fall INSIDE the steel open-top trailer bed!
          const strictlyInsideBed = Math.abs(lx) < WALL_X * _dzForgive - 0.04 && Math.abs(lz) < WALL_Z * _dzForgive - 0.04;
          if (strictlyInsideBed && ft.mesh.position.y <= 2.35 && ft.velocity.y <= 0.6) {
            this.scene.remove(ft.mesh);
            this.world.addDeliveredVisual(ft.type);
            if (this.world.truckCrew) this.world.truckCrew.celebrate();
            this.world.spawnBurst(
              new THREE.Vector3(ft.mesh.position.x, 2.6, ft.mesh.position.z),
              0xfbbf24,
              28
            );
            if (this.vfx) this.vfx.spawnTreeImpact(ft.mesh.position, 'wall', 0.75);
            if (ft.isRemoteVisual) {
              this.fallingTrees.splice(i, 1);
              continue;
            }
            if (this.treeThiefMode) {
              this.fallingTrees.splice(i, 1);
              if (ft.thiefCarrierId && this.mp && ft.thiefCarrierId === this.mp.localId) {
                this._onTreeThiefDropResult(true);
              }
              continue;
            }
            this.audio.playBullseye();
            const bullseyeVoiceDelay = Math.max(
              0.95,
              ((this.audio.bullseyeBuffer && this.audio.bullseyeBuffer.duration) || 1.8) - 0.35
            );
            this.audio.playCrewCallout('bullseye', bullseyeVoiceDelay);
            const otMult = this.overtimeActive ? 1.5 : 1.0;
            const otNote = this.overtimeActive ? ' · 1.5× OT' : '';
            const _bullSpec = this._getActiveHeliSpec ? this._getActiveHeliSpec() : {};
            const bullMult = _bullSpec.bullseyeBonusMult || 1.0;
            const basePay = Math.round(500 * otMult);
            const bonusPay = Math.round(1000 * otMult * bullMult);
            const bSize = ft.bundleSize || 1;
            const bMult = bSize >= 4 ? 1.75 : bSize === 3 ? 1.5 : bSize === 2 ? 1.25 : 1.0;
            const bundleExtra = Math.round((basePay + bonusPay) * (bMult - 1));
            this.shiftBasePay += basePay;
            this.shiftBonusPay += bonusPay + bundleExtra;
            this.score = this.shiftBasePay + this.shiftBonusPay + this.shiftMissPay - this.shiftFuelCost;
            this.treesLoaded += 1;
            this.dropStats.bullseye += 1;
            this._syncScoreHud();
            if (this.mp && this.mp.active && this.mp.inShift) {
              this.mp.notifyTreeScored(basePay + bonusPay + bundleExtra, true);
              this._renderMpScoreboardHud();
            }
            const bTag = bSize > 1 ? `${bSize}× BUNDLE ` : '';
            const bNote = bundleExtra > 0 ? ` + $${bundleExtra} bundle` : '';
            this._showDropToast(
              this.testFlight ? `${bTag}IN TRAILER! (TEST FLIGHT, NO PAY)` : `${bTag}IN TRAILER! +$${basePay + bonusPay + bundleExtra} ($${basePay} + $${bonusPay}${bNote}${otNote})`,
              'bullseye'
            );
            this.fallingTrees.splice(i, 1);
            continue;
          }

          // 2. Ground impact outside the trailer -> subtle realistic bounce before settling & scoring!
          const groundY = this._getGroundSurfaceHeight(ft.mesh.position.x, ft.mesh.position.z);
          if (ft.mesh.position.y <= groundY + 0.35) {
            if ((ft.bounces || 0) < 2 && Math.abs(ft.velocity.y) > 3.2) {
              ft.bounces = (ft.bounces || 0) + 1;
              ft.mesh.position.y = groundY + 0.38;
              ft.velocity.y = Math.min(4.8, Math.abs(ft.velocity.y) * 0.32);
              ft.velocity.x *= 0.58;
              ft.velocity.z *= 0.58;
              ft.spinX = (ft.spinX || 1.4) * 0.52;
              ft.spinZ = (ft.spinZ || 0.9) * 0.52;
              this.audio.playBump();
              if (this.vfx) this.vfx.spawnTreeImpact(ft.mesh.position, 'ground', 0.45);
              continue;
            }
            ft.mesh.position.y = groundY + 0.35;
            ft.landed = true;
            if (this.vfx) this.vfx.spawnTreeImpact(ft.mesh.position, 'ground', 0.95);
            if (ft.isRemoteVisual) {
              if (this.treeThiefMode) {
                if (distTruck <= DROP_RINGS.outer) {
                  this.world.spawnBurst(ft.mesh.position.clone(), 0x4ade80, 14);
                }
                this.scene.remove(ft.mesh);
                this.fallingTrees.splice(i, 1);
                continue;
              }

              if (distTruck <= DROP_RINGS.outer) {
                this.world.spawnBurst(ft.mesh.position.clone(), 0x4ade80, 14);
              }
              if (this.world.truckCrew && distTruck <= 55) {
                this.world.truckCrew.assignGroundTree({
                  mesh: ft.mesh,
                  type: ft.type,
                  position: ft.mesh.position.clone()
                });
                this.fallingTrees.splice(i, 1);
                continue;
              }
              continue;
            }

            if (this.treeThiefMode) {
              const hitCircle = distTruck <= DROP_RINGS.outer;
              const landPos = ft.mesh.position.clone();
              if (hitCircle) {
                this.world.spawnBurst(landPos, 0x4ade80, 18);
              }
              this.scene.remove(ft.mesh);
              this.fallingTrees.splice(i, 1);
              if (ft.thiefCarrierId && this.mp && ft.thiefCarrierId === this.mp.localId) {
                this._onTreeThiefDropResult(hitCircle, landPos);
              }
              continue;
            }

            const _outerRing = DROP_RINGS.outer * ((this._getActiveHeliSpec && this._getActiveHeliSpec().dropZoneForgiveMult) || 1.0);
            const _innerRing = DROP_RINGS.inner * ((this._getActiveHeliSpec && this._getActiveHeliSpec().dropZoneForgiveMult) || 1.0);
            if (distTruck <= _outerRing) {
              this.world.spawnBurst(ft.mesh.position.clone(), 0x4ade80, 14);
              const otMult = this.overtimeActive ? 1.5 : 1.0;
              const otNote = this.overtimeActive ? ' · 1.5× OT' : '';
              const basePay = Math.round(500 * otMult);
              const proxFrac = THREE.MathUtils.clamp(
                1 - (distTruck - 3.2) / Math.max(1, _outerRing - 3.2),
                0,
                1
              );
              const bonusPay = Math.round(500 * proxFrac * otMult);
              const bSize = ft.bundleSize || 1;
              const bMult = bSize >= 4 ? 1.75 : bSize === 3 ? 1.5 : bSize === 2 ? 1.25 : 1.0;
              const bundleExtra = Math.round((basePay + bonusPay) * (bMult - 1));
              this.shiftBasePay += basePay;
              this.shiftBonusPay += bonusPay + bundleExtra;
              this.score = this.shiftBasePay + this.shiftBonusPay + this.shiftMissPay - this.shiftFuelCost;
              if (distTruck <= _innerRing) {
                this.dropStats.close += 1;
              } else {
                this.dropStats.outer += 1;
              }
              this._syncScoreHud();
              if (this.mp && this.mp.active && this.mp.inShift) {
                this.mp.notifyTreeScored(basePay + bonusPay + bundleExtra, false);
                this._renderMpScoreboardHud();
              }
              this.audio.playChaChing();
              const deliverVoiceDelay = Math.max(
                0.55,
                ((this.audio.chaChingBuffer && this.audio.chaChingBuffer.duration) || 0.8) - 0.15
              );
              this.audio.playCrewCallout('delivered', deliverVoiceDelay);
              const lbl = distTruck <= _innerRing ? 'CLOSE DROP!' : 'OUTER RING';
              const bTag = bSize > 1 ? `${bSize}× BUNDLE ` : '';
              const bNote = bundleExtra > 0 ? ` + $${bundleExtra} bundle` : '';
              this._showDropToast(
                this.testFlight ? `${bTag}${lbl} (TEST FLIGHT, NO PAY)` : `${bTag}${lbl} +$${basePay + bonusPay + bundleExtra} ($${basePay} + $${bonusPay}${bNote}${otNote}) · Crew loading`
              );
            } else {
              const otMiss = Math.round(10 * (this.overtimeActive ? 1.5 : 1.0));
              this.shiftMissPay += otMiss;
              this.score = this.shiftBasePay + this.shiftBonusPay + this.shiftMissPay - this.shiftFuelCost;
              this.dropStats.miss += 1;
              this._syncScoreHud();
              if (this.mp && this.mp.active && this.mp.inShift) {
                this.mp.notifyTreeScored(otMiss, false);
                this._renderMpScoreboardHud();
              }
              this.audio.playThud();
              this._showDropToast(this.testFlight ? `OUTSIDE CIRCLE (${tStr})` : `OUTSIDE CIRCLE — +$${otMiss} (${tStr})`, 'miss');
            }

            // Hand off to the Truck Crew NPCs if dropped anywhere reasonably near the truck!
            if (this.world.truckCrew && distTruck <= 55) {
              this.world.truckCrew.assignGroundTree({
                mesh: ft.mesh,
                type: ft.type,
                position: ft.mesh.position.clone()
              });
              this.fallingTrees.splice(i, 1);
              continue;
            }
          }
        } else {
          ft.life -= dt;
          if (ft.life <= 0) {
            this.scene.remove(ft.mesh);
            this.fallingTrees.splice(i, 1);
          }
        }
      }
    }

    _pickFreeOrchardTree(forTeam) {
      const takenIds = new Set();
      const otherTeams = [];
      for (const team of this.world.pickerTeams) {
        if (team === forTeam) continue;
        if (team.assignedTree) takenIds.add(team.assignedTree.id);
        otherTeams.push(team);
      }

      // Uniformly random selection across ALL mature unharvested trees ANYWHERE in the 5x orchard (near, mid, far back, wings!)
      const otherClaimed = (this.mp && this.mp.active && this.mp.inShift)
        ? this.mp.getOtherClaimedTreeIds()
        : new Set();

      const candidates = this.world.trees.filter((t) => {
        if (t.harvested || takenIds.has(t.id) || otherClaimed.has(t.id)) return false;
        for (const ot of otherTeams) {
          if (ot.assignedTree) {
            const d = Math.hypot(
              t.position.x - ot.assignedTree.position.x,
              t.position.z - ot.assignedTree.position.z
            );
            if (d < 95) return false;
          }
        }
        return true;
      });

      const pool =
        candidates.length > 0
          ? candidates
          : this.world.trees.filter((t) => !t.harvested && !takenIds.has(t.id) && !otherClaimed.has(t.id));
      if (pool.length === 0) return null;
      return pool[Math.floor(Math.random() * pool.length)];
    }

    _initPickerTeams() {
      const teams = this.world.pickerTeams;
      if (this.courseMode || this.treeThiefMode) {
        this.activeTeam = null;
        if (this.courseMode) {
          this.selectedTree = null;
          if (this.world) this.world.setTargetTree(null);
        }
        return;
      }
      if (!teams || teams.length === 0) return;

      // Stage teams 0..(N-2) immediately across random areas of the 5x orchard; last team drives out!
      for (let i = 0; i < teams.length; i++) {
        const tree = this._pickFreeOrchardTree(teams[i]);
        if (!tree) continue;
        if (i < teams.length - 1 || (this.heli && this.heli.maxCapacity > 1)) {
          teams[i].stageImmediatelyAt(tree);
        } else {
          const startDrivePos = new THREE.Vector3(24, getTerrainHeight(24, -52), -52);
          teams[i].dispatchToTree(tree, startDrivePos);
        }
      }

      const startSlot = (this.mp && this.mp.active && this.mp.inShift)
        ? (this.mp.getLocalSlotIndex() % teams.length)
        : 0;
      this.activeTeam = teams[startSlot];
      this.selectedTree = this.activeTeam ? this.activeTeam.assignedTree : null;
      this.world.setTargetTree(this.selectedTree);
      this.world.setTruckTargetVisible(false);
      if (this.mp && this.mp.active && this.mp.inShift && this.selectedTree) {
        this.mp.broadcastTargetClaim(this.selectedTree.id);
      }
    }

    _pickNextSelectedTree() {
      if (this.shiftEndingRTB) {
        this.activeTeam = null;
        this.selectedTree = null;
        if (this.world) this.world.setTargetTree(null);
        if (this.mp && this.mp.active && this.mp.inShift && this.mp.broadcastTargetClaim) {
          this.mp.broadcastTargetClaim(null);
        }
        return;
      }
      if (this.courseMode || this.treeThiefMode) return;
      const teams = this.world.pickerTeams;
      if (this.courseMode || this.treeThiefMode) {
        this.activeTeam = null;
        if (this.courseMode) {
          this.selectedTree = null;
          if (this.world) this.world.setTargetTree(null);
        }
        return;
      }
      if (!teams || teams.length === 0) return;

      const otherClaimed = (this.mp && this.mp.active && this.mp.inShift)
        ? this.mp.getOtherClaimedTreeIds()
        : new Set();

      // Cycle to the next picker team that is ALREADY parked and waiting at an unclaimed tree!
      const startIdx = this.activeTeam ? (this.activeTeam.teamIndex + 1) % teams.length : 0;
      let chosen = null;

      for (let step = 0; step < teams.length; step++) {
        const candidate = teams[(startIdx + step) % teams.length];
        if (
          candidate.state === 'waiting' &&
          candidate.assignedTree &&
          !candidate.assignedTree.harvested &&
          !otherClaimed.has(candidate.assignedTree.id)
        ) {
          chosen = candidate;
          break;
        }
      }

      // If all waiting teams happened to be claimed by other MP pilots, re-stage a team on a fresh unclaimed tree!
      if (!chosen && otherClaimed.size > 0) {
        const freshTree = this._pickFreeOrchardTree(teams[startIdx]);
        if (freshTree) {
          teams[startIdx].stageImmediatelyAt(freshTree);
          chosen = teams[startIdx];
        }
      }

      // Fallback if all 3 are currently driving: pick whichever team is closest to arriving
      if (!chosen) {
        let bestDist = Infinity;
        for (const team of teams) {
          if (team.assignedTree && !team.assignedTree.harvested && !otherClaimed.has(team.assignedTree.id)) {
            const d = Math.hypot(
              team.utvParkPos.x - team.utvPos.x,
              team.utvParkPos.z - team.utvPos.z
            );
            if (d < bestDist) {
              bestDist = d;
              chosen = team;
            }
          }
        }
      }

      this.activeTeam = chosen;
      this.selectedTree = chosen ? chosen.assignedTree : null;
      this.world.setTargetTree(this.selectedTree);
      this.world.setTruckTargetVisible(false);
      if (this.mp && this.mp.active && this.mp.inShift) {
        this.mp.broadcastTargetClaim(this.selectedTree ? this.selectedTree.id : null);
      }
    }

    _getGroundSurfaceHeight(x, z) {
      if (this.cowDartsMode && this.cowDarts) {
        return this.cowDarts.getGroundHeight(x, z);
      }
      // Dedicated Co-op ground helipads for Players 2..4 (Slot 0 uses the single Fuel Truck pad below!)
      if (this.mp && this.mp.active && this.mp.inShift) {
        const coopY = this.mp.getCoopPadSurfaceY(x, z);
        if (coopY !== null) return coopY;
      }
      // Solid mobile helipad flatbed deck on the refueling truck (expanded for 10.6m x 15.6m Military Heavy Pad!)
      if (this.world && this.world.isMilitaryFuelTruck) {
        if (Math.abs(x - FUEL_PAD_CENTER.x) <= 5.25 && z >= FUEL_TRUCK_POS.z - 11.2 && z <= FUEL_TRUCK_POS.z + 4.4) {
          return FUEL_PAD_CENTER.y;
        }
      } else if (
        Math.abs(x - FUEL_PAD_CENTER.x) <= 2.95 &&
        Math.abs(z - FUEL_PAD_CENTER.z) <= 4.15
      ) {
        return FUEL_PAD_CENTER.y;
      }
      const terrainY = getTerrainHeight(x, z);
      if (Math.abs(x - HIGHWAY_X) <= 6.4) {
        return Math.max(terrainY, 0.08);
      }
      return Math.max(terrainY, -1.8);
    }

    _updatePhysics(dt, ropeTensionVec) {
      if (this.kidMode) {
        return this._updateKidPhysics(dt, ropeTensionVec);
      }
      const k = this.keys;

      // WARDOGS-style rotary flight controls:
      // W/S = Cyclic Pitch (nose down / nose up)
      // A/D = Cyclic Roll (bank left / bank right)
      // Q/E = Anti-torque Yaw pedals (left / right)
      // Shift = Collective Up, Ctrl (or Z) = Collective Down
      // Space = Lower / Raise empty rope
      const mActive = Boolean(this.mouseControlEnabled && this.mouseInput);
      const mPitch = mActive ? this.mouseInput.y : 0;
      const mRoll = (mActive && this.mouseFlightMode === 'traditional') ? this.mouseInput.x : 0;
      const mYaw = (mActive && this.mouseFlightMode === 'rifle') ? -this.mouseInput.x : 0;
      if (mActive) {
        const mDecay = Math.exp(-8.5 * dt);
        this.mouseInput.x *= mDecay;
        this.mouseInput.y *= mDecay;
        if (Math.abs(this.mouseInput.x) < 0.002) this.mouseInput.x = 0;
        if (Math.abs(this.mouseInput.y) < 0.002) this.mouseInput.y = 0;
      }
      const pitchInput = THREE.MathUtils.clamp(
        (this._isKbDown('pitchFwd') ? 1 : 0) - (this._isKbDown('pitchBack') ? 1 : 0) + this.gpInput.pitch + mPitch,
        -1,
        1
      );
      const rollInput = THREE.MathUtils.clamp(
        (this._isKbDown('rollRight') ? 1 : 0) - (this._isKbDown('rollLeft') ? 1 : 0) + this.gpInput.roll + mRoll,
        -1,
        1
      );
      const yawInput = THREE.MathUtils.clamp(
        (this._isKbDown('yawLeft') ? 1 : 0) - (this._isKbDown('yawRight') ? 1 : 0) + this.gpInput.yaw + mYaw,
        -1,
        1
      );
      const collInput = THREE.MathUtils.clamp(
        (this._isKbDown('collUp') ? 1 : 0) -
          (this._isKbDown('collDown') ? 1 : 0) +
          this.gpInput.coll,
        -1,
        1
      );
      this.heli.pitchInput = pitchInput;
      this.heli.rollInput = rollInput;
      this.heli.yawInput = yawInput;
      this.heli.collInput = collInput;

      const carryWeight = this.heli.getTotalCarryWeight();
      const spec = this._getActiveHeliSpec();
      const handlingMult = spec.handlingMult || 1.0;
      const weightPenalty = this.heli.maxCapacity > 1 ? 0.055 : 0.14;
      const massFactor = 1.0 + carryWeight * weightPenalty;
      const agility = Math.max(0.45, (1.0 - carryWeight * (this.heli.maxCapacity > 1 ? 0.035 : 0.09)) * handlingMult);

      const GRAVITY = 19.6;
      const BASE_MAX_THRUST = 44.0;

      const localForward = this.heli.getLocalForward();
      const localUp = this.heli.getLocalUp();
      const localRight = this.heli.getLocalRight();

      const groundSurfaceY = this._getGroundSurfaceHeight(this.heli.position.x, this.heli.position.z);
      const skidOffset = 1.22;
      const minCenterY = groundSurfaceY + skidOffset;
      const agl = Math.max(0, this.heli.position.y - minCenterY);

      const vel = this.heli.velocity;
      const hSpeed = Math.hypot(vel.x, vel.z);
      const vFwd = vel.dot(localForward);
      const vSide = vel.dot(localRight);
      const vUpBody = vel.dot(localUp);

      const invQuat = this.heli.quaternion.clone().invert();
      const localWorldUp = new THREE.Vector3(0, 1, 0).applyQuaternion(invQuat);

      // 1. Rotational Dynamics: Acro Mode (full manual cyclic) vs. Arcade Mode (Betaflight ANGLE 35° max bank + instant self-level)
      const cyclicPitchTorque = 4.6 * agility * (this.pitchSens || 1.0);
      const cyclicRollTorque = 5.4 * agility * (this.rollSens || 1.0);
      const pedalYawTorque = 5.8 * agility * this.yawSens;
      const isArcadeMode = this.flightMode === 'arcade';

      if (!this.heli.onGround) {
        if (isArcadeMode) {
          // Betaflight ANGLE Mode: pitch/roll directly command target bank angle (capped at ±35°) with immediate aggressive self-leveling!
          const MAX_ANGLE = (35 * Math.PI) / 180; // 35 degrees = 0.610865 rad
          const curEuler = new THREE.Euler().setFromQuaternion(this.heli.quaternion, 'YXZ');
          const pCmd = THREE.MathUtils.clamp(pitchInput * (this.pitchSens || 1.0), -1, 1);
          const rCmd = THREE.MathUtils.clamp(rollInput * (this.rollSens || 1.0), -1, 1);
          const targetPitch = pCmd * MAX_ANGLE;
          const targetRoll = rCmd * MAX_ANGLE;

          // Aggressive self-leveling kicks in immediately on stick release (0 input -> snaps cleanly back to 0° level!)
          const pRate = (pitchInput === 0 ? 11.5 : 9.0) * agility;
          const rRate = (rollInput === 0 ? 12.5 : 9.5) * agility;
          const nextPitch = THREE.MathUtils.clamp(
            THREE.MathUtils.lerp(curEuler.x, targetPitch, 1 - Math.exp(-pRate * dt)),
            -MAX_ANGLE,
            MAX_ANGLE
          );
          const nextRoll = THREE.MathUtils.clamp(
            THREE.MathUtils.lerp(curEuler.z, targetRoll, 1 - Math.exp(-rRate * dt)),
            -MAX_ANGLE,
            MAX_ANGLE
          );

          // Manual yaw pedals + natural weathercock & bank-to-turn yaw coupling
          this.heli.angularVelocity.y += yawInput * pedalYawTorque * dt;
          this.heli.angularVelocity.y -= collInput * 0.24 * dt;
          if (hSpeed > 2.5) {
            const sideFlowYaw = -vSide * 0.055 * Math.min(1.4, hSpeed / 16);
            this.heli.angularVelocity.y += sideFlowYaw * dt;
          }
          const bankTurn = -localWorldUp.x * Math.min(1.0, Math.max(0, vFwd) / 16) * 0.95;
          this.heli.angularVelocity.y += bankTurn * dt;
          this.heli.angularVelocity.y *= Math.exp(-3.8 * dt);
          this.heli.angularVelocity.x = 0;
          this.heli.angularVelocity.z = 0;

          const nextYaw = curEuler.y + this.heli.angularVelocity.y * dt;
          this.heli.quaternion.setFromEuler(new THREE.Euler(nextPitch, nextYaw, nextRoll, 'YXZ')).normalize();
        } else {
          // Acro Mode (default): full manual weighty helicopter cyclic & pedals
          if (pitchInput !== 0) this.lastPitchDir = Math.sign(pitchInput);
          if (rollInput !== 0) this.lastRollDir = Math.sign(rollInput);
          this.heli.angularVelocity.x += pitchInput * cyclicPitchTorque * dt;
          this.heli.angularVelocity.z += rollInput * cyclicRollTorque * dt;
          this.heli.angularVelocity.y += yawInput * pedalYawTorque * dt;
          this.heli.angularVelocity.y -= collInput * 0.32 * dt;

          // Normalize smoothly toward neutral with a very slight residual trim in the last input direction
          if (this.assistsEnabled) {
            const uprightBlend = THREE.MathUtils.smoothstep(localWorldUp.y, 0.25, 0.85);
            const levelGain = 1.15 * uprightBlend;
            if (pitchInput === 0) {
              const targetUpZ = (this.lastPitchDir || 0) * 0.016;
              this.heli.angularVelocity.x += (localWorldUp.z - targetUpZ) * levelGain * dt;
            }
            if (rollInput === 0) {
              const targetUpX = -(this.lastRollDir || 0) * 0.016;
              this.heli.angularVelocity.z += -(localWorldUp.x - targetUpX) * levelGain * dt;
            }
          }

          // Weathercock tail-fin stability & bank-to-turn yaw coupling
          if (hSpeed > 2.5) {
            const sideFlowYaw = -vSide * 0.055 * Math.min(1.4, hSpeed / 16);
            this.heli.angularVelocity.y += sideFlowYaw * dt;
          }
          const bankTurn = -localWorldUp.x * Math.min(1.0, Math.max(0, vFwd) / 16) * 0.95;
          this.heli.angularVelocity.y += bankTurn * dt;

          // Realistic rotor-disc flapping damping (retains rotational inertia)
          const cyclicDamp = Math.exp(-3.5 * dt);
          const yawDamp = Math.exp(-3.8 * dt);
          this.heli.angularVelocity.x *= cyclicDamp;
          this.heli.angularVelocity.z *= cyclicDamp;
          this.heli.angularVelocity.y *= yawDamp;

          const dq = new THREE.Quaternion().setFromEuler(
            new THREE.Euler(
              this.heli.angularVelocity.x * dt,
              this.heli.angularVelocity.y * dt,
              this.heli.angularVelocity.z * dt,
              'YXZ'
            )
          );
          this.heli.quaternion.multiply(dq).normalize();
        }
      } else {
        this.heli.angularVelocity.y += yawInput * 2.5 * this.yawSens * dt;
        this.heli.angularVelocity.x += (pitchInput * 1.4 + localWorldUp.z * 8.0) * dt;
        this.heli.angularVelocity.z += (rollInput * 1.4 - localWorldUp.x * 8.0) * dt;
        this.heli.angularVelocity.multiplyScalar(Math.exp(-9.0 * dt));
        const dq = new THREE.Quaternion().setFromEuler(
          new THREE.Euler(
            this.heli.angularVelocity.x * dt,
            this.heli.angularVelocity.y * dt,
            this.heli.angularVelocity.z * dt,
            'YXZ'
          )
        );
        this.heli.quaternion.multiply(dq).normalize();
      }

      this.heli.getLocalForward(localForward);
      this.heli.getLocalUp(localUp);
      this.heli.getLocalRight(localRight);

      // Recompute body-frame velocity components with updated attitude
      const vFwdPost = vel.dot(localForward);
      const vSidePost = vel.dot(localRight);
      const vUpPost = vel.dot(localUp);

      // Blue Jay Rock-Steady Hover perk: extra low-speed drift & attitude damping when hovering
      const _hoverSpec = this._getActiveHeliSpec ? this._getActiveHeliSpec() : {};
      if (!this.heli.onGround && _hoverSpec.hoverDampMult > 1.0 && hSpeed < 7.0) {
        const hoverFrac = 1.0 - hSpeed / 7.0;
        const extraDamp = Math.exp(-(_hoverSpec.hoverDampMult - 1.0) * 2.2 * hoverFrac * dt);
        vel.x *= extraDamp;
        vel.z *= extraDamp;
        this.heli.angularVelocity.multiplyScalar(extraDamp);
      }

      // 2. Lift Modifiers (ETL, Ground Effect, VRS)
      const etlFactor = 1.0 + 0.2 * THREE.MathUtils.smoothstep(hSpeed, 3.0, 20.0);
      const igeFactor = 1.0 + 0.22 * (1.0 - THREE.MathUtils.clamp(agl / 9.5, 0, 1));
      let vrsFactor = 1.0;
      if (!this.heli.onGround && vel.y < -6.5 && hSpeed < 6.0) {
        const vrsSeverity =
          THREE.MathUtils.clamp((-vel.y - 6.5) / 7.0, 0, 1) * (1.0 - hSpeed / 6.0);
        vrsFactor = 1.0 - 0.2 * vrsSeverity;
        this.heli.angularVelocity.x += (Math.random() - 0.5) * vrsSeverity * 1.8 * dt;
        this.heli.angularVelocity.z += (Math.random() - 0.5) * vrsSeverity * 1.8 * dt;
      }

      // Flare inflow: air rushing into the underside of the rotor disc when pulling back at speed
      const flareInflow = Math.max(0, -vUpPost);

      // 3. Collective & Neutral-Normalize Trim (never bounces back up when feathering descent to land!)
      if (this.heli.onGround && collInput <= 0) {
        this.heli.collective = THREE.MathUtils.lerp(this.heli.collective, 0.16, Math.min(1, dt * 4));
        this.targetAltitude = minCenterY;
        this.lastCollDir = 0;
        this.lastPitchDir = 0;
        this.lastRollDir = 0;
      } else if (this.assistsEnabled && !this.heli.onGround) {
        const liftEfficiency = etlFactor * igeFactor * vrsFactor;
        const hoverColl = (GRAVITY * massFactor) / (BASE_MAX_THRUST * liftEfficiency);
        // Collective sensitivity: below 100% climbs and sinks more gently, above 100% responds quicker. 100% is the original feel.
        const collSoft = Math.min(1, this.collSens);
        const collUpTo = Math.min(0.92, hoverColl + (0.92 - hoverColl) * collSoft);
        const collDownTo = Math.max(0.14, hoverColl + (0.14 - hoverColl) * collSoft);
        const collQuick = Math.max(1, this.collSens);

        if (collInput > 0) {
          this.lastCollDir = 1;
          this.heli.collective = THREE.MathUtils.lerp(this.heli.collective, collUpTo, Math.min(1, dt * 3.2 * collQuick));
          this.targetAltitude = this.heli.position.y;
        } else if (collInput < 0) {
          this.lastCollDir = -1;
          this.heli.collective = THREE.MathUtils.lerp(this.heli.collective, collDownTo, Math.min(1, dt * 3.8 * collQuick));
          this.targetAltitude = this.heli.position.y;
        } else if (flareInflow > 2.2) {
          // During a pull-up flare or J-hook, keep cruise collective so rotor inflow naturally
          // balloons/pulls the helicopter UP while arresting forward momentum!
          const flareColl = THREE.MathUtils.clamp(hoverColl * 1.04, 0.36, 0.72);
          this.heli.collective = THREE.MathUtils.lerp(this.heli.collective, flareColl, Math.min(1, dt * 3.0));
          this.targetAltitude = Math.max(this.targetAltitude, this.heli.position.y);
        } else {
          // Normalize vertical speed almost to 0, while very slightly continuing in the last collective direction
          // (feathering down-collective to land slows descent to a gentle -0.42 m/s settle instead of climbing!)
          const residualVy = (this.lastCollDir || 0) * 0.42;
          const vertCorrection = THREE.MathUtils.clamp((residualVy - vel.y) * 2.5, -7.5, 7.5);
          const tiltComp = Math.max(0.55, localUp.y);
          const desiredCollective = THREE.MathUtils.clamp(
            ((GRAVITY + vertCorrection) * massFactor) / (BASE_MAX_THRUST * liftEfficiency * tiltComp),
            0.14,
            0.92
          );
          this.heli.collective = THREE.MathUtils.lerp(
            this.heli.collective,
            desiredCollective,
            Math.min(1, dt * 5.0)
          );
          this.targetAltitude = this.heli.position.y;
        }
      } else {
        this.heli.collective = THREE.MathUtils.clamp(
          this.heli.collective + collInput * 0.52 * this.collSens * dt,
          0.08,
          1.0
        );
        this.targetAltitude = this.heli.position.y;
      }

      // 4. Thrust, Low-Drag Momentum, & Strong Rotor-Disc Flare Braking
      if (this.heli.crashed || this.heli.bladesBroken) {
        this.heli.rotorRpm = Math.max(0, this.heli.rotorRpm - dt * 1.6);
        this.heli.collective = 0;
      } else if (this.heli.fuelEmpty) {
        this.heli.rotorRpm = Math.max(0, this.heli.rotorRpm - dt * 0.42);
      } else if (this.heli.rotorRpm < 0.92) {
        this.heli.rotorRpm = Math.min(0.92, this.heli.rotorRpm + dt * 0.55);
      }
      const thrustMag =
        this.heli.crashed || this.heli.bladesBroken || this.heli.fuelEmpty
          ? 0
          : (this.heli.collective * BASE_MAX_THRUST * etlFactor * igeFactor * vrsFactor) / massFactor;
      const accel = localUp.clone().multiplyScalar(thrustMag);
      accel.y -= GRAVITY;

      const isThiefCarrier = Boolean(this.treeThiefMode && this.mp && this.thiefHolderId === this.mp.localId);
      const speedMult = (spec.speedMult || 1.0) * (isThiefCarrier ? 0.85 : 1.0);
      accel.x *= speedMult;
      accel.z *= speedMult;

      // Streamlined fuselage carries real momentum; broadside & rotor disc resist strongly (J-hook / flare)
      const fwdDragScale = 1 / (speedMult * speedMult);
      const fwdDrag = -(0.045 * vFwdPost + 0.0038 * vFwdPost * Math.abs(vFwdPost)) * fwdDragScale;
      const sideDrag = -(0.16 * vSidePost + 0.008 * vSidePost * Math.abs(vSidePost));
      const discDrag = -(0.72 * vUpPost + 0.024 * vUpPost * Math.abs(vUpPost));

      accel.addScaledVector(localForward, fwdDrag);
      accel.addScaledVector(localRight, sideDrag);
      accel.addScaledVector(localUp, discDrag);

      if (ropeTensionVec) {
        accel.x += ropeTensionVec.x * 0.35;
        accel.z += ropeTensionVec.z * 0.35;
      }

      // Storm wind lateral drift & brief, strong gust buffeting when airborne!
      if (this._activeWindVec && !this.heli.onGround) {
        const aglFactor = THREE.MathUtils.clamp(agl / 4.5, 0.15, 1.0);
        const gInt = (this.stormWind && this.stormWind.gustIntensity) || 0;
        // Manageable steady crosswind in lulls, surging sharply during brief gusts!
        const pushGain = 0.14 + gInt * 0.34;
        accel.x += (this._activeWindVec.x - vel.x * 0.12) * pushGain * aglFactor;
        accel.z += (this._activeWindVec.z - vel.z * 0.12) * pushGain * aglFactor;
        if (gInt > 0.08 && this.heli.angularVelocity) {
          // Brief aerodynamic turbulence torque on rotor disc (applied to angularVelocity, not nonexistent Euler props)
          const tNow = performance.now() * 0.001;
          const turb = gInt * aglFactor;
          const gustRoll = (Math.sin(tNow * 6.8) * 0.55 + Math.cos(tNow * 11.3) * 0.45) * 0.55 * turb;
          const gustPitch = (Math.cos(tNow * 5.9 + 1.1) * 0.6 + Math.sin(tNow * 9.7) * 0.4) * 0.42 * turb;
          const gustYaw = Math.sin(tNow * 4.7) * 0.35 * turb;
          this.heli.angularVelocity.z += gustRoll * dt;
          this.heli.angularVelocity.x += gustPitch * dt;
          this.heli.angularVelocity.y += gustYaw * dt;
        }
      }

      vel.addScaledVector(accel, dt);

      const totalSpeed = vel.length();
      if (totalSpeed > 65) {
        vel.multiplyScalar(65 / totalSpeed);
      }

      this.heli.position.addScaledVector(vel, dt);

      // Valley boundary soft pushback (centered on the full valley + outer farms/ranches; skipped in Cow Darts Arena!)
      if (!this.cowDartsMode) {
        const cx = this.heli.position.x - 260;
        const cz = this.heli.position.z;
        const distFromCenter = Math.hypot(cx, cz);
        if (distFromCenter > WORLD_RADIUS - 35) {
          const pushBack = (distFromCenter - (WORLD_RADIUS - 35)) * 2.5;
          this.heli.position.x -= (cx / distFromCenter) * pushBack * dt;
          this.heli.position.z -= (cz / distFromCenter) * pushBack * dt;
        }
      }

      if (this.heli.position.y > 150) {
        this.heli.position.y = 150;
        vel.y = Math.min(0, vel.y);
      }

      // 5. Realistic Skid Landing & Physical Crash (Finesse Bounce, Rotor Strike, or Fireball Explosion!)
      const groundAfter = this._getGroundSurfaceHeight(this.heli.position.x, this.heli.position.z);
      const minCenterAfter = groundAfter + skidOffset;

      if (this.heli.position.y <= minCenterAfter + 0.04) {
        const impactVy = vel.y;
        const horizImpact = Math.hypot(vel.x, vel.z);
        const groundImpactSpeed = Math.hypot(vel.x, vel.y, vel.z);
        this.heli.position.y = minCenterAfter;

        // Hard fuselage slam or upside-down ground crash -> 'SPLODE!
        // Raven Armored Workhorse perk: Reinforced Skids survive much harder vertical/ground touchdowns!
        const _armored = Boolean(this._getActiveHeliSpec && this._getActiveHeliSpec().armoredSkids);
        const _maxCrashVy = _armored ? -14.5 : -9.0;
        const _maxCrashSpd = _armored ? 22.5 : 15.0;
        if (
          !this.heli.exploded &&
          (impactVy <= _maxCrashVy ||
            (groundImpactSpeed > _maxCrashSpd && impactVy < -4.0) ||
            (localUp.y < 0.28 && (groundImpactSpeed > 4.0 || !this.heli.onGround)) ||
            (this.heli.bladesBroken && impactVy <= -7.5))
        ) {
          this._triggerExplosion('HARD IMPACT');
        } else if (localUp.y < 0.66) {
          // Rotor blades strike the ground when banked/pitched too far over!
          this.heli.angularVelocity.multiplyScalar(Math.exp(-3.5 * dt));
          vel.x *= Math.exp(-3.5 * dt);
          vel.z *= Math.exp(-3.5 * dt);
          vel.y = Math.max(0, -impactVy * 0.2);
          if (!this.heli.bladesBroken) {
            this._triggerBladeStrike('ROTOR STRIKE');
          }
        } else if (
          !this.heli.onGround &&
          !this.heli.crashed &&
          (impactVy <= -4.5 || localUp.y < 0.9 || horizImpact >= 6.0)
        ) {
          // Firm or sideways touchdown -> skid bounce & dynamic rollover torque (recoverable with finesse!)
          if (impactVy < -3.6) {
            vel.y = Math.min(9.5, -impactVy * 0.42);
          } else {
            vel.y = Math.max(0, vel.y);
          }

          // Dynamic rollover & pitch kick from sideways/awkward skid catch
          this.heli.angularVelocity.z += vSidePost * 0.34;
          this.heli.angularVelocity.x += vFwdPost * 0.14;
          if (localUp.y < 0.86) {
            this.heli.angularVelocity.z += -localWorldUp.x * 3.8;
            this.heli.angularVelocity.x += -localWorldUp.z * 3.2;
          }

          // Skid drag on impact
          vel.x *= 0.68;
          vel.z *= 0.68;

          if (this.bumpCooldown <= 0) {
            this.bumpCooldown = 0.45;
            this.audio.playBump();
            this.world.spawnBurst(this.heli.position.clone().add(new THREE.Vector3(0, -1.0, 0)), 0xd97706, 10);
          }
        } else {
          // Clean, finesse skid touchdown (or wrecked airframe sliding to rest)
          vel.y = Math.max(0, vel.y);
          const skidFriction = Math.exp((this.heli.crashed ? -3.2 : -5.8) * dt);
          vel.x *= skidFriction;
          vel.z *= skidFriction;
          if (this.heli.crashed) {
            this.heli.angularVelocity.multiplyScalar(Math.exp(-3.8 * dt));
          }
        }

        const hoverCollective = (GRAVITY * massFactor) / (BASE_MAX_THRUST * igeFactor);
        this.heli.onGround =
          !this.heli.crashed &&
          localUp.y > 0.78 &&
          this.heli.collective < hoverCollective &&
          vel.y <= 0.25;
      } else {
        this.heli.onGround = false;
      }

      // 6. Collisions: Orchard Spruce Trees, Trucks, UTVs, & Barn
      const applyObstacleCollision = (nx, nz, pushX, pushZ, reason, isHardFuselageHit, sparkColor = 0xfbbf24) => {
        const impactSpd = Math.hypot(vel.x, vel.z, vel.y);
        this.heli.position.x = pushX;
        this.heli.position.z = pushZ;
        const bounce = Math.max(4.5, Math.min(13, impactSpd * 0.5));
        vel.x = nx * bounce;
        vel.z = nz * bounce;
        vel.y = Math.max(vel.y * 0.4, 1.8);

        this.heli.angularVelocity.x += (Math.random() - 0.5) * 3.8;
        this.heli.angularVelocity.z += (Math.random() - 0.5) * 4.5;
        this.heli.angularVelocity.y += (Math.random() - 0.5) * 3.2;

        if (isHardFuselageHit) {
          this._triggerExplosion(reason);
        } else if (!this.heli.bladesBroken) {
          this.world.spawnBurst(this.heli.position.clone(), sparkColor, 18);
          this._triggerBladeStrike(reason);
        } else if (this.bumpCooldown <= 0) {
          this.bumpCooldown = 0.45;
          this.audio.playBump();
          this.world.spawnBurst(this.heli.position.clone(), sparkColor, 12);
        }
      };

      // In Cow Darts Arena, skip normal-orchard invisible tree/truck/pole obstacle collisions!
      if (this.cowDartsMode) {
        return {
          groundY: groundAfter,
          totalSpeed: Math.hypot(vel.x, vel.y, vel.z),
          collInput: this.heli.collective
        };
      }

      // Exact 1:1 helicopter collider dimensions (real measured rotor radius, rotor hub Y offset, and fuselage hull radius!)
      const HELI_COLLIDER_SPECS = {
        r22:        { rotorR: 3.84, rotorY: 1.48, hullR: 1.15 },
        bluejay:    { rotorR: 5.66, rotorY: 1.65, hullR: 1.25 },
        service1a:  { rotorR: 4.85, rotorY: 1.75, hullR: 1.35 },
        panther:    { rotorR: 4.43, rotorY: 1.38, hullR: 1.25 },
        littlebird: { rotorR: 5.15, rotorY: 1.65, hullR: 1.25 },
        md500:      { rotorR: 5.35, rotorY: 1.80, hullR: 1.35 },
        phoenix:    { rotorR: 5.35, rotorY: 1.80, hullR: 1.35 },
        albatross:  { rotorR: 5.97, rotorY: 2.13, hullR: 1.55 },
        gull:       { rotorR: 6.60, rotorY: 2.45, hullR: 1.75 },
        uh60:       { rotorR: 7.32, rotorY: 2.40, hullR: 1.80 },
        paladin:    { rotorR: 8.18, rotorY: 2.74, hullR: 1.95 },
        spark:      { rotorR: 1.65, rotorY: 0.15, hullR: 1.10 }
      };
      const heliCol = HELI_COLLIDER_SPECS[this.heliModel] || { rotorR: 4.2, rotorY: 1.5, hullR: 1.25 };
      const rotorRadius = heliCol.rotorR;
      const hullRadius = heliCol.hullR;
      const rotorY = this.heli.position.y + heliCol.rotorY;

      // Exact Circle-vs-OBB / Circle-vs-Cylinder helper used across buildings & structures (1:1 visual match!)
      const testCircleBuildingObs = (px, pz, r, obs, pushPad = 0.25) => {
        const dx = px - obs.x;
        const dz = pz - obs.z;
        const broadR = (obs.radius || 0) + r;
        if (dx * dx + dz * dz >= broadR * broadR) return null;
        if (obs.shape === 'box') {
          const cos = Math.cos(obs.rotY || 0);
          const sin = Math.sin(obs.rotY || 0);
          // Transform world delta into OBB local frame (inverse of Three.js Y rotation)
          const lx = dx * cos - dz * sin;
          const lz = dx * sin + dz * cos;
          const hw = obs.halfW;
          const hd = obs.halfD;
          const cx = Math.max(-hw, Math.min(hw, lx));
          const cz = Math.max(-hd, Math.min(hd, lz));
          const ex = lx - cx;
          const ez = lz - cz;
          const d2 = ex * ex + ez * ez;
          if (d2 >= r * r) return null;
          let lnx, lnz, plx, plz;
          if (d2 > 1e-8) {
            const dist = Math.sqrt(d2);
            lnx = ex / dist;
            lnz = ez / dist;
            plx = cx + lnx * (r + pushPad);
            plz = cz + lnz * (r + pushPad);
          } else {
            // Center inside box -> push cleanly out nearest face
            const penX = hw - Math.abs(lx);
            const penZ = hd - Math.abs(lz);
            if (penX < penZ) {
              lnx = lx >= 0 ? 1 : -1;
              lnz = 0;
              plx = lnx * (hw + r + pushPad);
              plz = lz;
            } else {
              lnx = 0;
              lnz = lz >= 0 ? 1 : -1;
              plx = lx;
              plz = lnz * (hd + r + pushPad);
            }
          }
          const nx = lnx * cos + lnz * sin;
          const nz = -lnx * sin + lnz * cos;
          return {
            nx,
            nz,
            outX: obs.x + plx * cos + plz * sin,
            outZ: obs.z - plx * sin + plz * cos
          };
        }
        // Cylinder obstacle
        const d = Math.hypot(dx, dz);
        const hitR = obs.radius + r;
        if (d >= hitR) return null;
        const nx = dx / (d || 1);
        const nz = dz / (d || 1);
        return {
          nx,
          nz,
          outX: obs.x + nx * (hitR + pushPad),
          outZ: obs.z + nz * (hitR + pushPad)
        };
      };

      // 6a. Orchard Spruce Tree Collisions (EXACT conical taper profile + skip felled trees — zero ghost hitboxes!)
      for (const tree of this.world.trees) {
        if (tree.harvested || tree.felled) continue;
        const dx = this.heli.position.x - tree.position.x;
        const dz = this.heli.position.z - tree.position.z;
        const treeBaseR = tree.baseRadius || 2.15;
        const maxBroad = treeBaseR + rotorRadius;
        if (Math.abs(dx) > maxBroad || Math.abs(dz) > maxBroad) continue;
        const treeTopY = tree.position.y + tree.height;
        if (this.heli.position.y > treeTopY + 0.35 && rotorY > treeTopY + 0.25) continue;

        const d = Math.hypot(dx, dz);
        const crownStartY = tree.position.y + 0.65 * (tree.scale || 1.0);
        const trunkR = tree.trunkRadius || 0.28;
        const coneRadiusAt = (yVal) => {
          if (yVal > treeTopY || yVal < tree.position.y - 0.5) return -1;
          if (yVal < crownStartY) return trunkR;
          const frac = Math.max(0, Math.min(1, (yVal - crownStartY) / Math.max(0.5, treeTopY - crownStartY)));
          return Math.max(trunkR, treeBaseR * (1.0 - frac));
        };

        const rHullTree = coneRadiusAt(this.heli.position.y);
        const rRotorTree = coneRadiusAt(rotorY);
        const hullHit = rHullTree >= 0 && d < rHullTree + hullRadius;
        const rotorHit =
          !hullHit &&
          !this.heli.onGround &&
          !this.heli.bladesBroken &&
          rRotorTree >= 0 &&
          d < rRotorTree + rotorRadius * 0.90;

        if (hullHit || rotorHit) {
          const nx = dx / (d || 1);
          const nz = dz / (d || 1);
          const impactSpd = Math.hypot(vel.x, vel.z, vel.y);
          const hardTrunkHit = hullHit && d < trunkR + hullRadius + 0.35 && impactSpd > 12.0;
          const pushDist = hullHit ? rHullTree + hullRadius + 0.28 : rRotorTree + rotorRadius * 0.90 + 0.25;
          applyObstacleCollision(
            nx,
            nz,
            tree.position.x + nx * pushDist,
            tree.position.z + nz * pushDist,
            hardTrunkHit ? 'TREE IMPACT' : 'TREE ROTOR STRIKE',
            hardTrunkHit,
            0x4ade80
          );
          break;
        }
      }

      // 6b. Vehicle Collisions: Exact 1:1 AABBs for 18-Wheeler Logging Semi & Civilian/Military Fuel Trucks!
      // (Fuel Truck cab & tank deck disable rotor-tip box so takeoff/landing on the adjacent helipad never false-triggers!)
      const isMilPad = Boolean(this.world && this.world.isMilitaryFuelTruck);
      const harvestPropsActive = !(
        this.wildfireMode ||
        this.cowRoundupMode ||
        this.supplyDropMode ||
        this.towerStackMode ||
        this.musicalPadsMode ||
        this.courseMode
      );
      const vehicleBoxes = [];
      if (harvestPropsActive) {
        vehicleBoxes.push(
          {
            // 18-Wheeler Logging Semi Tractor Cab & Exhaust Stacks (exact Peterbilt bounds!)
            minX: TRUCK_POS.x - 1.38,
            maxX: TRUCK_POS.x + 1.38,
            minZ: TRUCK_POS.z + 2.0,
            maxZ: TRUCK_POS.z + 9.45,
            maxY: 4.18,
            allowRotorHit: true,
            label: 'SEMI CAB IMPACT',
            rotorLabel: 'SEMI CAB ROTOR STRIKE'
          },
          {
            // 18-Wheeler Open-Top Dump Trailer Walls (exact 3.24m wide x 13.5m long x 3.74m tall!)
            minX: TRUCK_POS.x - 1.62,
            maxX: TRUCK_POS.x + 1.62,
            minZ: TRUCK_POS.z - 11.65,
            maxZ: TRUCK_POS.z + 1.85,
            maxY: 3.74,
            allowRotorHit: true,
            label: 'TRAILER IMPACT',
            rotorLabel: 'TRAILER ROTOR STRIKE'
          }
        );
      }
      if (isMilPad) {
        // Military 8x8 Tactical HEMTT Armored Cab (z = +6.9..+10.06, top 2.97m) & JP-8 Fuel Tank Module (z = +4.25..+6.65, top 3.0m)
        vehicleBoxes.push(
          {
            minX: FUEL_TRUCK_POS.x - 1.44,
            maxX: FUEL_TRUCK_POS.x + 1.44,
            minZ: FUEL_TRUCK_POS.z + 6.9,
            maxZ: FUEL_TRUCK_POS.z + 10.06,
            maxY: 2.98,
            allowRotorHit: false,
            label: 'FUEL TRUCK IMPACT',
            rotorLabel: 'FUEL TRUCK ROTOR STRIKE'
          },
          {
            minX: FUEL_TRUCK_POS.x - 2.6,
            maxX: FUEL_TRUCK_POS.x + 2.6,
            minZ: FUEL_TRUCK_POS.z + 4.25,
            maxZ: FUEL_TRUCK_POS.z + 6.65,
            maxY: 3.0,
            allowRotorHit: false,
            label: 'FUEL TRUCK IMPACT',
            rotorLabel: 'FUEL TRUCK ROTOR STRIKE'
          }
        );
      } else {
        // Civilian Aviation Refueling Semi Cab (exact width ±1.38m, z = +4.9..+9.35, top 3.38m) & Twin AVGAS Tank Deck
        vehicleBoxes.push(
          {
            minX: FUEL_TRUCK_POS.x - 1.38,
            maxX: FUEL_TRUCK_POS.x + 1.38,
            minZ: FUEL_TRUCK_POS.z + 4.9,
            maxZ: FUEL_TRUCK_POS.z + 9.35,
            maxY: 3.38,
            allowRotorHit: false,
            label: 'FUEL TRUCK IMPACT',
            rotorLabel: 'FUEL TRUCK ROTOR STRIKE'
          },
          {
            minX: FUEL_TRUCK_POS.x - 2.55,
            maxX: FUEL_TRUCK_POS.x + 2.55,
            minZ: FUEL_TRUCK_POS.z + 2.25,
            maxZ: FUEL_TRUCK_POS.z + 4.75,
            maxY: 3.15,
            allowRotorHit: false,
            label: 'FUEL TRUCK IMPACT',
            rotorLabel: 'FUEL TRUCK ROTOR STRIKE'
          }
        );
      }
      for (const vb of vehicleBoxes) {
        const hullHit =
          this.heli.position.y < vb.maxY &&
          this.heli.position.x > vb.minX - hullRadius &&
          this.heli.position.x < vb.maxX + hullRadius &&
          this.heli.position.z > vb.minZ - hullRadius &&
          this.heli.position.z < vb.maxZ + hullRadius;
        const rotorHit =
          vb.allowRotorHit &&
          !hullHit &&
          !this.heli.onGround &&
          rotorY < vb.maxY + 0.2 &&
          this.heli.position.y > 0.4 &&
          this.heli.position.x > vb.minX - rotorRadius * 0.88 &&
          this.heli.position.x < vb.maxX + rotorRadius * 0.88 &&
          this.heli.position.z > vb.minZ - rotorRadius * 0.88 &&
          this.heli.position.z < vb.maxZ + rotorRadius * 0.88;
        if (hullHit || rotorHit) {
          const cxBox = (vb.minX + vb.maxX) * 0.5;
          const czBox = (vb.minZ + vb.maxZ) * 0.5;
          const dx = this.heli.position.x - cxBox;
          const dz = this.heli.position.z - czBox;
          const d = Math.hypot(dx, dz) || 1;
          const impactSpd = Math.hypot(vel.x, vel.z, vel.y);
          applyObstacleCollision(
            dx / d,
            dz / d,
            this.heli.position.x + (dx / d) * (hullHit ? 1.2 : 0.75),
            this.heli.position.z + (dz / d) * (hullHit ? 1.2 : 0.75),
            hullHit ? vb.label : vb.rotorLabel,
            hullHit && impactSpd >= 11.0,
            0xfbbf24
          );
        }
      }

      // 6e. Dense Surrounding Forest & Wildfire Trees (O(1) spatial hash grid, ±2 cells, altitude-accurate conifer cone & broadleaf canopy!)
      if (this.world.forestGrid && this.world.forestGrid.size > 0) {
        const gcx = Math.floor(this.heli.position.x / 18);
        const gcz = Math.floor(this.heli.position.z / 18);
        let hitForest = false;
        for (let gx = gcx - 2; gx <= gcx + 2 && !hitForest; gx++) {
          for (let gz = gcz - 2; gz <= gcz + 2 && !hitForest; gz++) {
            const cell = this.world.forestGrid.get(`${gx},${gz}`);
            if (!cell) continue;
            for (let i = 0; i < cell.length; i++) {
              const ft = cell[i];
              if (ft._disabled) continue;
              const topY = ft.y + ft.height;
              if (this.heli.position.y > topY + 0.3 && rotorY > topY + 0.2) continue;
              const dx = this.heli.position.x - ft.x;
              const dz = this.heli.position.z - ft.z;
              const maxR = ft.radius + rotorRadius;
              if (Math.abs(dx) > maxR || Math.abs(dz) > maxR) continue;
              const d = Math.hypot(dx, dz);
              if (d >= maxR) continue;

              const isConifer = ft.shape === 'conifer';
              const forestRadAt = (yVal) => {
                if (yVal > topY || yVal < ft.y - 0.5) return -1;
                const rel = Math.max(0, Math.min(1, (yVal - ft.y) / Math.max(1.0, ft.height)));
                if (isConifer) {
                  if (rel < 0.14) return ft.trunkR;
                  const f = (rel - 0.14) / 0.86;
                  return Math.max(ft.trunkR, ft.radius * (1.0 - f * 0.90));
                }
                // Broadleaf: slender bare trunk below 36% height, full rounded canopy dome from 36%..100%!
                if (rel < 0.36) return ft.trunkR;
                const f = (rel - 0.36) / 0.64;
                return Math.max(ft.trunkR, ft.radius * Math.sin(Math.min(1, Math.max(0.05, f)) * Math.PI));
              };

              const rHullF = forestRadAt(this.heli.position.y);
              const rRotorF = forestRadAt(rotorY);
              const hullHit = rHullF >= 0 && d < rHullF + hullRadius;
              const rotorHit =
                !hullHit &&
                !this.heli.onGround &&
                !this.heli.bladesBroken &&
                rRotorF >= 0 &&
                d < rRotorF + rotorRadius * 0.88;

              if (hullHit || rotorHit) {
                const nx = dx / (d || 1);
                const nz = dz / (d || 1);
                const impactSpd = Math.hypot(vel.x, vel.z, vel.y);
                const hardTrunkHit = hullHit && d < ft.trunkR + hullRadius + 0.4 && impactSpd > 11.5;
                const pushD = hullHit ? rHullF + hullRadius + 0.3 : rRotorF + rotorRadius * 0.88 + 0.25;
                applyObstacleCollision(
                  nx,
                  nz,
                  ft.x + nx * pushD,
                  ft.z + nz * pushD,
                  hardTrunkHit ? 'FOREST TREE IMPACT' : 'FOREST ROTOR STRIKE',
                  hardTrunkHit,
                  0xd97706
                );
                hitForest = true;
                break;
              }
            }
          }
        }
      }

      // 6f. Moving Highway Traffic Cars & Trucks (yaw-oriented OBB matching curved highway!)
      if (this.world.trafficVehicles && this.world.trafficVehicles.length > 0 && this.heli.position.y < 4.5) {
        for (let i = 0; i < this.world.trafficVehicles.length; i++) {
          const tv = this.world.trafficVehicles[i];
          const dx = this.heli.position.x - tv.mesh.position.x;
          const dz = this.heli.position.z - tv.mesh.position.z;
          const halfLen = tv.halfLen || 2.6;
          if (Math.abs(dx) > halfLen + rotorRadius + 2 || Math.abs(dz) > halfLen + rotorRadius + 2) continue;
          const yaw = tv.mesh.rotation.y || 0;
          const cY = Math.cos(yaw);
          const sY = Math.sin(yaw);
          const lx = dx * cY - dz * sY;
          const lz = dx * sY + dz * cY;
          const halfW = tv.halfW || 1.15;
          const vTopY = tv.height || 2.4;
          const hullHit =
            this.heli.position.y < vTopY + 0.35 &&
            Math.abs(lx) < halfW + hullRadius &&
            Math.abs(lz) < halfLen + hullRadius;
          const rotorHit =
            !hullHit &&
            !this.heli.onGround &&
            rotorY < vTopY + 0.3 &&
            Math.abs(lx) < halfW + rotorRadius * 0.85 &&
            Math.abs(lz) < halfLen + rotorRadius * 0.85;
          if (hullHit || rotorHit) {
            const d = Math.hypot(dx, dz) || 1;
            const nx = dx / d;
            const nz = dz / d;
            const relSpd = Math.hypot(vel.x, vel.z - tv.dir * tv.speed, vel.y);
            applyObstacleCollision(
              nx,
              nz,
              this.heli.position.x + nx * (hullHit ? 1.4 : 0.85),
              this.heli.position.z + nz * (hullHit ? 1.4 : 0.85),
              hullHit ? 'HIGHWAY VEHICLE IMPACT' : 'TRAFFIC ROTOR STRIKE',
              hullHit && relSpd >= 9.5,
              0xf97316
            );
            break;
          }
        }
      }

      // 6c. Moving Field UTV Collisions (only when harvest props are active!)
      if (harvestPropsActive) {
        for (const team of this.world.pickerTeams) {
          const dx = this.heli.position.x - team.utvPos.x;
          const dz = this.heli.position.z - team.utvPos.z;
          const d = Math.hypot(dx, dz);
          if (d < 1.35 + hullRadius && this.heli.position.y < team.utvPos.y + 2.2) {
            const nx = dx / (d || 1);
            const nz = dz / (d || 1);
            const impactSpd = Math.hypot(vel.x, vel.z, vel.y);
            applyObstacleCollision(
              nx,
              nz,
              team.utvPos.x + nx * (1.55 + hullRadius),
              team.utvPos.z + nz * (1.55 + hullRadius),
              'UTV IMPACT',
              impactSpd >= 11.0
            );
          }
        }
      }

      // 6d. All World Buildings (Exact 1:1 OBBs & Cylinders: Home Barn/Silo/Farmhouse/Sawmill + Woodland Cabins, Farms & Ranches!)
      const buildingObs = this.world.getAllBuildingObstacles
        ? this.world.getAllBuildingObstacles()
        : (this.world.obstacles || []);
      for (const obs of buildingObs) {
        const obsGround = getTerrainHeight(obs.x, obs.z);
        const topY = obsGround + obs.height;
        if (this.heli.position.y > topY + 0.6 && rotorY > topY + 0.35) continue;

        const hullRes =
          this.heli.position.y < topY + 0.45
            ? testCircleBuildingObs(this.heli.position.x, this.heli.position.z, hullRadius, obs, 0.25)
            : null;
        if (hullRes) {
          const impactSpd = Math.hypot(vel.x, vel.z, vel.y);
          applyObstacleCollision(
            hullRes.nx,
            hullRes.nz,
            hullRes.outX,
            hullRes.outZ,
            'BUILDING IMPACT',
            impactSpd >= 11.0
          );
        } else if (
          !this.heli.bladesBroken &&
          !this.heli.crashed &&
          rotorY < topY + 0.35 &&
          rotorY > obsGround + 0.4
        ) {
          const rotorRes = testCircleBuildingObs(this.heli.position.x, this.heli.position.z, rotorRadius, obs, 0.30);
          if (rotorRes) {
            applyObstacleCollision(
              rotorRes.nx,
              rotorRes.nz,
              rotorRes.outX,
              rotorRes.outZ,
              'BUILDING ROTOR STRIKE',
              false
            );
          }
        }
      }

      this.washTimer -= dt;
      if (this.washTimer <= 0 && !this.heli.bladesBroken && !this.heli.crashed) {
        this.world.spawnRotorWash(this.heli.position, groundAfter);
        this.washTimer = 0.05;
      }

      return { groundY: groundAfter, totalSpeed, collInput };
    }

    /**
     * Kid Mode Simple Arcade Flight Physics:
     * - One-button Auto Take Off / Hover & Auto Land
     * - Arrow Up / Down (or W/S): smooth forward/backward pitch & cruise
     * - Arrow Left / Right (or A/D): smooth coordinated banking turns
     * - Automatic ideal tree-operation AGL (18.2m over terrain) — never flips or crashes!
     */
    _updateKidPhysics(dt, ropeTensionVec) {
      const k = this.keys;
      const fwdInput = THREE.MathUtils.clamp(
        (this._isKbDown('pitchFwd') ? 1 : 0) - (this._isKbDown('pitchBack') ? 1 : 0) + this.gpInput.kidFwd,
        -1,
        1
      );
      const turnInput = THREE.MathUtils.clamp(
        (this._isKbDown('rollLeft') ? 1 : 0) - (this._isKbDown('rollRight') ? 1 : 0) + this.gpInput.kidTurn,
        -1,
        1
      );
      const altInput = THREE.MathUtils.clamp(
        (this._isKbDown('collUp') || k['PageUp'] ? 1 : 0) -
          (this._isKbDown('collDown') || k['PageDown'] ? 1 : 0) +
          (this.gpInput.kidAlt || 0),
        -1,
        1
      );
      this.heli.pitchInput = fwdInput;
      this.heli.rollInput = -turnInput;
      this.heli.yawInput = turnInput;
      this.heli.collInput = altInput;

      const groundY = this._getGroundSurfaceHeight(this.heli.position.x, this.heli.position.z);
      const skidOffset = 1.22;
      const minCenterY = groundY + skidOffset;
      const vel = this.heli.velocity;

      const wantFly = this.kidAirborne && !this.heli.fuelEmpty && !this.heli.crashed;

      if (wantFly) {
        this.heli.onGround = false;
        this.heli.collective = THREE.MathUtils.lerp(this.heli.collective, 0.64 + altInput * 0.16, Math.min(1, dt * 4));
        this.heli.rotorRpm = THREE.MathUtils.lerp(this.heli.rotorRpm, 0.96, Math.min(1, dt * 3));

        // Coordinated banking turn + punchier forward tilt & speed so slung trees get a fun, responsive swing!
        const hMult = this._getActiveHeliSpec().handlingMult || 1.0;
        this.kidYaw += turnInput * 1.55 * hMult * dt;
        const targetRoll = -turnInput * 0.42;
        const targetPitch = fwdInput > 0 ? fwdInput * 0.38 : fwdInput * 0.28;
        this.kidRoll = THREE.MathUtils.lerp(this.kidRoll, targetRoll, 1 - Math.exp(-7.0 * hMult * dt));
        this.kidPitch = THREE.MathUtils.lerp(this.kidPitch, targetPitch, 1 - Math.exp(-7.5 * dt));

        // Snappy forward / backward velocity aligned to heading (builds satisfying pendulum tree swing!)
        const sinY = Math.sin(this.kidYaw);
        const cosY = Math.cos(this.kidYaw);
        const isThiefCarrier = Boolean(this.treeThiefMode && this.mp && this.thiefHolderId === this.mp.localId);
        const desiredSpd = (fwdInput > 0 ? 28.5 : fwdInput < 0 ? -13.5 : 0) * (isThiefCarrier ? 0.85 : 1.0);
        const targetVx = sinY * desiredSpd;
        const targetVz = cosY * desiredSpd;
        const hLerp = 1 - Math.exp(-(fwdInput !== 0 ? 4.2 : 3.4) * dt);
        vel.x = THREE.MathUtils.lerp(vel.x, targetVx, hLerp);
        vel.z = THREE.MathUtils.lerp(vel.z, targetVz, hLerp);

        // Subtle pendulum feel without ever pulling off-course
        if (ropeTensionVec) {
          vel.x += ropeTensionVec.x * 0.04 * dt;
          vel.z += ropeTensionVec.z * 0.04 * dt;
        }
        if (this._activeWindVec) {
          vel.x += this._activeWindVec.x * 0.08 * dt;
          vel.z += this._activeWindVec.z * 0.08 * dt;
        }

        // Adjustable altitude within ±20 ft (±6.1 m) around ideal 18.2 m AGL (12.1 m .. 24.3 m AGL)
        if (typeof this.kidAltOffset !== 'number') this.kidAltOffset = 0;
        if (Math.abs(altInput) > 0.05) {
          this.kidAltOffset = THREE.MathUtils.clamp(this.kidAltOffset + altInput * 7.5 * dt, -6.1, 6.1);
        }
        const idealAgl = 18.2 + this.kidAltOffset;
        const targetY = groundY + idealAgl;
        const altErr = targetY - this.heli.position.y;
        const targetVy = THREE.MathUtils.clamp(altErr * 2.4, -8.5, 10.0);
        vel.y = THREE.MathUtils.lerp(vel.y, targetVy, 1 - Math.exp(-5.5 * dt));
      } else {
        this.kidAltOffset = 0;
        // Gentle automatic landing & soft touchdown (works cleanly on the Fuel Truck helipad too!)
        this.kidRoll = THREE.MathUtils.lerp(this.kidRoll, 0, 1 - Math.exp(-7.0 * dt));
        this.kidPitch = THREE.MathUtils.lerp(this.kidPitch, 0, 1 - Math.exp(-7.0 * dt));
        vel.x *= Math.exp(-4.5 * dt);
        vel.z *= Math.exp(-4.5 * dt);

        if (this.heli.position.y > minCenterY + 0.04) {
          const distDown = this.heli.position.y - minCenterY;
          const descendSpd = Math.min(4.2, Math.max(1.2, distDown * 1.4));
          vel.y = THREE.MathUtils.lerp(vel.y, -descendSpd, 1 - Math.exp(-5.0 * dt));
          this.heli.onGround = false;
          this.heli.collective = THREE.MathUtils.lerp(this.heli.collective, 0.36, Math.min(1, dt * 4));
        } else {
          this.heli.position.y = minCenterY;
          vel.set(0, 0, 0);
          this.heli.onGround = true;
          this.heli.collective = THREE.MathUtils.lerp(this.heli.collective, 0.16, Math.min(1, dt * 4));
          if (this.heli.fuelEmpty) {
            this.kidAirborne = false;
            this.heli.rotorRpm = Math.max(0.05, this.heli.rotorRpm - dt * 0.25);
          }
        }
      }

      // Integrate position & enforce world bounds + safe floor
      this.heli.position.addScaledVector(vel, dt);
      if (!this.cowDartsMode) {
        const kcx = this.heli.position.x - 260;
        const kcz = this.heli.position.z;
        const rDist = Math.hypot(kcx, kcz);
        if (rDist > WORLD_RADIUS - 14) {
          const s = (WORLD_RADIUS - 14) / rDist;
          this.heli.position.x = 260 + kcx * s;
          this.heli.position.z = kcz * s;
        }
      }
      const groundAfter = this._getGroundSurfaceHeight(this.heli.position.x, this.heli.position.z);
      const minAfter = groundAfter + skidOffset;
      if (this.heli.position.y < minAfter) {
        this.heli.position.y = minAfter;
        vel.y = Math.max(0, vel.y);
        if (!wantFly) this.heli.onGround = true;
      }

      // Apply clean level-stabilized quaternion
      this.heli.quaternion.setFromEuler(new THREE.Euler(this.kidPitch, this.kidYaw, this.kidRoll, 'YXZ'));
      this.heli.angularVelocity.set(0, 0, 0);
      this.targetAltitude = this.heli.position.y;

      this.washTimer -= dt;
      if (this.washTimer <= 0 && !this.heli.crashed) {
        this.world.spawnRotorWash(this.heli.position, groundAfter);
        this.washTimer = 0.05;
      }

      const totalSpeed = vel.length();
      return { groundY: groundAfter, totalSpeed, collInput: wantFly ? 1 : 0 };
    }

    _updateLongLineHarvestAndDelivery(dt, timeSec) {
      const carriedCount = this.heli.carriedTrees.length;
      const maxCap = this.heli.maxCapacity || 1;
      const hasRoom = carriedCount < maxCap;
      const canPickMore = !this.shiftEndingRTB && hasRoom;

      // Update ALL 3 field picker teams every frame so UTVs drive across the orchard, board, and stage!
      for (const team of this.world.pickerTeams) {
        // Multi-tree heavy lift (UH-60): ANY waiting ground crew can hook onto your bundle while you still have room (blocked once shift ends)!
        const isActive = canPickMore && (maxCap > 1 ? team.state === 'waiting' : team === this.activeTeam);
        const hookedByTeam = team.update(dt, timeSec, this.heli, isActive, (t) =>
          this._pickFreeOrchardTree(t)
        );

        if (!this.shiftEndingRTB && hookedByTeam && team.assignedTree && !team.assignedTree.harvested && this.heli.carriedTrees.length < maxCap) {
          const tree = team.assignedTree;
          const slungMesh = this.world.harvestTree(tree);
          if (slungMesh) {
            if (this.mp && this.mp.active && this.mp.inShift) {
              this.mp.notifyTreeHooked(tree.id);
              this.mp.broadcastTargetClaim(null);
            }
            this.heli.attachTree(tree.type, slungMesh);
            this.audio.playCrewCallout('hooked', 0);
            this.heli.hookVel.y -= 2.2;
            const newCount = this.heli.carriedTrees.length;
            if (!this.runActive) {
              this.runActive = true;
              this.runElapsed = 0;
            }
            if (newCount >= maxCap) {
              this.selectedTree = null;
              this.world.setTargetTree(null);
              this.world.setTruckTargetVisible(true);
              if (maxCap > 1) {
                const bPct = maxCap >= 4 ? 75 : maxCap === 3 ? 50 : 25;
                this._showDropToast(`FULL ${newCount}/${maxCap} BUNDLE! RETURN TO TRUCK (+${bPct}% BONUS)`, 'bullseye');
              }
            } else {
              // Still have room on the UH-60 bundle -> guide to next ground crew tree!
              this.activeTeam = team;
              this._pickNextSelectedTree();
              this.world.setTruckTargetVisible(true);
              this._showDropToast(
                `BUNDLE ${newCount}/${maxCap} HOOKED — GRAB MORE OR DROP AT TRUCK`
              );
            }
            this._syncScoreHud();
          }
        }
      }

      if (this.shiftEndingRTB) {
        this.activeTeam = null;
        this.selectedTree = null;
        this.world.setTargetTree(null);
        this.world.setTruckTargetVisible(this.heli.carriedTrees.length > 0);
        return;
      }

      if (this.heli.carriedTrees.length >= maxCap) {
        this.world.setTargetTree(null);
        this.world.setTruckTargetVisible(true);
        return;
      }

      this.world.setTruckTargetVisible(this.heli.carriedTrees.length > 0);
      if (!this.selectedTree || this.selectedTree.harvested) {
        this._pickNextSelectedTree();
      }
      this.world.setTargetTree(this.selectedTree);
    }

    _updateCamera(dt) {
      if (this.cowDartsMode && this.cowDarts && (this.mp || this.cowDartsSolo)) {
        this.camera.fov = 56;
        this.camera.near = 0.25;
        this.camera.updateProjectionMatrix();
        this.camera.up.set(0, 1, 0);

        // 1. Cow-Follow Camera: locks onto the launched cow in mid-air until impact!
        if (this.cdPhase === 'cow_flight' && this.cowDarts.flyingCow) {
          const cp = this.cowDarts.flyingCow.pos;
          const desiredPos = new THREE.Vector3(cp.x + 11.5, Math.max(4.5, cp.y + 7.5), cp.z + 15.5);
          if (!Number.isFinite(this.camera.position.x)) this.camera.position.copy(desiredPos);
          else this.camera.position.lerp(desiredPos, 1 - Math.exp(-8.0 * dt));
          this.camera.lookAt(cp.x, Math.max(0.5, cp.y), cp.z);
          return;
        }

        // 2. 3-Second Impact Hold Camera: freezes cleanly on the cow's landing spot on the dartboard!
        if (this.cdPhase === 'score_pause') {
          const lp = this.cdLandedPos;
          const desiredPos = new THREE.Vector3(lp.x + 13.0, 14.0, lp.z + 17.5);
          if (!Number.isFinite(this.camera.position.x)) this.camera.position.copy(desiredPos);
          else this.camera.position.lerp(desiredPos, 1 - Math.exp(-5.0 * dt));
          this.camera.lookAt(lp.x, 0.8, lp.z);
          return;
        }

        // 3. Spectator Free-Orbit + Scroll-Zoom Camera around the active pilot's helicopter!
        if (!this.cowDartsSolo && this.mp && this.cdActivePlayerId && this.cdActivePlayerId !== this.mp.localId) {
          const vis = this.mp.remoteVisuals.get(this.cdActivePlayerId);
          const target = vis && vis.root ? vis.root.position : window.CowDartsArena.PAD_POS;
          const hd = Math.cos(this.cdSpecPitch) * this.cdSpecDist;
          const vd = Math.sin(this.cdSpecPitch) * this.cdSpecDist;
          const cx = target.x + Math.sin(this.cdSpecYaw) * hd;
          const cz = target.z + Math.cos(this.cdSpecYaw) * hd;
          const cy = Math.max(2.2, target.y + vd);
          this.camera.position.lerp(new THREE.Vector3(cx, cy, cz), 1 - Math.exp(-12.0 * dt));
          this.camera.lookAt(target.x, target.y - 0.5, target.z);
          return;
        }
      }

      // Obstacle Course Spectator & 3.5-Second Finish Cutscene Orbit Camera!
      if (this.courseMode && this.mp && this.mp.active && this.mp.inShift) {
        const isTtSpectate = this.courseMode === 'time_trial' && this.courseActivePlayerId && this.courseActivePlayerId !== this.mp.localId;
        const isTtCutscene = this.courseMode === 'time_trial' && this.coursePhase === 'cutscene';
        const isRaceFinished = this.courseMode === 'race' && this.coursePhase === 'finished';
        if (isTtCutscene || isTtSpectate || isRaceFinished) {
          let target = this.heli.position;
          if (isTtSpectate) {
            const vis = this.mp.remoteVisuals.get(this.courseActivePlayerId);
            if (vis && vis.root) target = vis.root.position;
          } else if (isRaceFinished) {
            const ranked = this.mp.getRankedStandings();
            const activeRacer = ranked.find((p) => p.id !== this.mp.localId && !p.finishedRace);
            if (activeRacer) {
              const vis = this.mp.remoteVisuals.get(activeRacer.id);
              if (vis && vis.root) target = vis.root.position;
            }
          }
          if (isTtCutscene) {
            this._courseCutsceneAngle = (this._courseCutsceneAngle || 0) + dt * 0.95;
            const cx = target.x + Math.cos(this._courseCutsceneAngle) * 16.5;
            const cz = target.z + Math.sin(this._courseCutsceneAngle) * 16.5;
            const cy = Math.max(3.5, target.y + 5.5);
            this.camera.position.lerp(new THREE.Vector3(cx, cy, cz), 1 - Math.exp(-8.0 * dt));
            this.camera.lookAt(target.x, target.y, target.z);
            return;
          }
          const hd = Math.cos(this.cdSpecPitch) * this.cdSpecDist;
          const vd = Math.sin(this.cdSpecPitch) * this.cdSpecDist;
          const cx = target.x + Math.sin(this.cdSpecYaw) * hd;
          const cz = target.z + Math.cos(this.cdSpecYaw) * hd;
          const cy = Math.max(3.0, target.y + vd);
          this.camera.position.lerp(new THREE.Vector3(cx, cy, cz), 1 - Math.exp(-12.0 * dt));
          this.camera.lookAt(target.x, target.y - 0.3, target.z);
          return;
        }
      }

      const p = this.heli.position;
      const fwd = this.heli.getLocalForward();
      const up = this.heli.getLocalUp();

      if (this._cockpitLab) {
        this.camYawOffset = this._cockpitLab.yaw;
        this.camPitchOffset = this._cockpitLab.pitch;
      }
      const inCockpit = Boolean(
        this.cameraMode === 1 &&
        !this.hangarActive &&
        !this.dayComplete &&
        !this.replayActive &&
        (this.started || this._cockpitLab)
      );
      if (this.heli.pilotGroup) {
        this.heli.pilotGroup.visible = !inCockpit && this.heli.modelId !== 'service1a' && this.heli.modelId !== 'spark';
      }
      // Hide duplicate 2D corner GPS & Fuel HUDs in cockpit view (both are live on the 3D center console!)
      if (!this.replayActive) {
        const keepMfdForTut = this.tutorialActive && this.tutorialStep === 'gps_zoom';
        const keepFuelForTut = this.tutorialActive && this.tutorialStep === 'fuel_demo';
        if (this.elMfdWrap) this.elMfdWrap.classList.toggle('hidden', inCockpit && !keepMfdForTut);
        if (this.elFuelWrap) this.elFuelWrap.classList.toggle('hidden', inCockpit && !keepFuelForTut);
      }

      // Per-aircraft right-seat cockpit system (js/cockpit.js) for migrated airframes
      if (!this.heli.cockpit && window.CockpitManager) {
        this.heli.cockpit = new window.CockpitManager(this.heli);
      }
      const ckManaged = this.heli.cockpit ? this.heli.cockpit.update(inCockpit) : false;
      const ckCfg = ckManaged ? this.heli.cockpit.config(this.heli.modelId) : null;
      const isUh60 = this.heli.modelId === 'uh60';

      if (!ckManaged) {
      // Switch between solid glossy obsidian exterior glazing & crystal-clear cockpit glass on MD 500E & AH-6 Little Bird!
      if (this.heli.md500ExtWindshield) {
        this.heli.md500ExtWindshield.visible = !inCockpit;
      }
      if (this.heli.md500IntWindshield) {
        this.heli.md500IntWindshield.visible = inCockpit;
      }
      if (this.heli.lbExtWindshield) {
        this.heli.lbExtWindshield.visible = !inCockpit;
      }
      if (this.heli.lbIntWindshield) {
        this.heli.lbIntWindshield.visible = inCockpit;
      }
      // UH-60M Black Hawk dedicated 4-MFD Glass Cockpit interior toggle
      if (this.heli.uh60ExtGroup) {
        this.heli.uh60ExtGroup.visible = !(inCockpit && isUh60);
      }
      if (this.heli.uh60CockpitGroup) {
        this.heli.uh60CockpitGroup.visible = inCockpit && isUh60;
      }
      if (this.heli.cockpitConsoleGroup) {
        this.heli.cockpitConsoleGroup.visible = !isUh60 && inCockpit;
      }
      }

      const labFov = this._cockpitLab && this._cockpitLab.fov;
      const desiredNear = inCockpit ? (ckCfg ? 0.02 : 0.05) : 0.3;
      const baseCockpitFov = ckCfg ? ckCfg.fov : isUh60 ? 78 : 74;
      const targetFov = labFov || (inCockpit ? (this.cockpitFov !== null ? this.cockpitFov : baseCockpitFov) : 64);
      const nextFov =
        Math.abs(this.camera.fov - targetFov) < 0.08
          ? targetFov
          : THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, dt * 14));
      if (this.camera.near !== desiredNear || Math.abs(this.camera.fov - nextFov) > 0.001) {
        this.camera.near = desiredNear;
        this.camera.fov = nextFov;
        this.camera.updateProjectionMatrix();
      }

      // Dev-only Cockpit Lab external inspection camera (heli-local ext -> at)
      if (this._cockpitLab && this._cockpitLab.ext) {
        this.heli.root.updateMatrixWorld(true);
        const bt = this.heli.bodyTiltGroup;
        bt.updateWorldMatrix(true, false);
        const camW = this._cockpitLab.ext.clone().applyMatrix4(bt.matrixWorld);
        const atW = this._cockpitLab.at.clone().applyMatrix4(bt.matrixWorld);
        this.camera.position.copy(camW);
        this.camera.up.set(0, 1, 0);
        this.camera.lookAt(atW);
        return;
      }

      if (inCockpit && ckCfg) {
        // Right (starboard) seat eye point, rigidly locked to current-frame visual airframe (ZERO 1-frame lag!)
        this.heli.root.updateMatrixWorld(true);
        const bt = this.heli.bodyTiltGroup;
        bt.updateWorldMatrix(true, false);
        const eyeL = this._cockpitLab && this._cockpitLab.eye ? this._cockpitLab.eye : new THREE.Vector3(...ckCfg.eye);
        const eyePos = eyeL.clone().applyMatrix4(bt.matrixWorld);
        const bodyQuat = new THREE.Quaternion();
        bt.getWorldQuaternion(bodyQuat);
        const headQuat = bodyQuat.multiply(
          new THREE.Quaternion().setFromEuler(new THREE.Euler(this.camPitchOffset, this.camYawOffset, 0, 'YXZ'))
        );
        const lookDir = new THREE.Vector3(0, 0, 1).applyQuaternion(headQuat);
        const lookUp = new THREE.Vector3(0, 1, 0).applyQuaternion(headQuat);
        this.camera.position.copy(eyePos);
        this.camera.up.copy(lookUp);
        this.camera.lookAt(eyePos.clone().addScaledVector(lookDir, 25));
        this.camLookDir.copy(lookDir);
        return;
      }

      if (inCockpit) {
        // Wide Panoramic Cockpit View from starboard (right) pilot seat
        const right = this.heli.getLocalRight();
        const eyePos = isUh60
          ? p
              .clone()
              .addScaledVector(up, 0.72)
              .addScaledVector(fwd, 1.96)
              .addScaledVector(right, 0.52)
          : p
              .clone()
              .addScaledVector(up, 0.24)
              .addScaledVector(fwd, 0.38)
              .addScaledVector(right, 0.28);
        const headQuat = this.heli.quaternion
          .clone()
          .multiply(
            new THREE.Quaternion().setFromEuler(
              new THREE.Euler(this.camPitchOffset, this.camYawOffset, 0, 'YXZ')
            )
          );
        const lookDir = new THREE.Vector3(0, 0, 1).applyQuaternion(headQuat);
        const lookUp = new THREE.Vector3(0, 1, 0).applyQuaternion(headQuat);
        this.camera.position.copy(eyePos);
        this.camera.up.copy(lookUp);
        this.camera.lookAt(eyePos.clone().addScaledVector(lookDir, 25));
        this.camLookDir.copy(lookDir);
        return;
      }

      this.camera.up.set(0, 1, 0);

      const ropeOut = this.heli.ropeLowered || this.heli.carriedTrees.length > 0;
      const heliCamScale = isUh60 || this.heliModel === 'phoenix' ? 1.38 : 1.0;
      const targetRadius = (this.cameraMode === 0 ? (ropeOut ? 21.5 : 11.5) : 24) * heliCamScale * this.camZoomMult;
      this.camRadius = THREE.MathUtils.lerp(this.camRadius || targetRadius, targetRadius, Math.min(1, dt * 5));
      const basePitch = this.cameraMode === 0 ? 0.28 : 0.42;
      const orbitPitch = THREE.MathUtils.clamp(basePitch + this.camPitchOffset, -0.45, 1.35);

      // Auto-chase behind heli when Free Cam is OFF OR when using Xbox controller without mouse drag/pointer-lock!
      if (this.gpConnected && this._gpLookHold > 0) {
        // looking around with the free cam stick: leave the view where the pilot points it
      } else if ((!this.freeLookEnabled || this.gpConnected) && document.pointerLockElement !== this.canvas && !this.mouseDragging) {
        const targetYaw = this.kidMode ? this.kidYaw : Math.atan2(fwd.x, fwd.z);
        let diff = targetYaw - this.camWorldYaw;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff)); // one step, can never spin
        this.camWorldYaw += diff * (1 - Math.exp(-3.4 * dt));
        this.camPitchOffset = THREE.MathUtils.lerp(this.camPitchOffset, 0, 1 - Math.exp(-4.0 * dt));
        this.camYawOffset = 0;
      } else if (
        this.kidMode &&
        !this.mouseDragging &&
        document.pointerLockElement !== this.canvas
      ) {
        let diff = this.kidYaw - this.camWorldYaw;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff)); // one step, can never spin
        this.camWorldYaw += diff * (1 - Math.exp(-3.0 * dt));
      }
      const orbitYaw = this.camWorldYaw;

      const horizDist = Math.cos(orbitPitch) * this.camRadius;
      const vertDist = Math.sin(orbitPitch) * this.camRadius;

      const camX = p.x - Math.sin(orbitYaw) * horizDist;
      const camZ = p.z - Math.cos(orbitYaw) * horizDist;
      const minCamY = (this.cowDartsMode ? 0 : getTerrainHeight(camX, camZ)) + 1.8;
      const camY = Math.max(minCamY, p.y + vertDist);

      this.camera.position.set(camX, camY, camZ);
      this.camera.lookAt(p);

      this.camLookDir.subVectors(p, this.camera.position).normalize();
    }

    _buildTopoMapCanvas() {
      // Pre-render an aerial USGS-style topographic chart of the ENTIRE valley (orchard, farmland, outer farms/ranches, river, highway & foothills)
      this.topoBounds = { minX: -800, maxX: 1700, minZ: -1250, maxZ: 1250 };
      const size = 640;
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const ctx = c.getContext('2d');
      const img = ctx.createImageData(size, size);
      const data = img.data;

      const { minX, maxX, minZ, maxZ } = this.topoBounds;
      const spanX = maxX - minX;
      const spanZ = maxZ - minZ;
      const mapState = typeof getMapState === 'function' ? getMapState() : null;
      const season = mapState ? mapState.season : 'autumn';

      for (let py = 0; py < size; py++) {
        const wz = minZ + (py / size) * spanZ;
        for (let px = 0; px < size; px++) {
          const wx = minX + (px / size) * spanX;
          const idx = (py * size + px) * 4;

          const rz = getRiverZ(wx);
          const inRiver = Math.abs(wz - rz) < 17.5;
          const inPond = typeof isInsideOrchardPond === 'function' && isInsideOrchardPond(wx, wz, 0);
          const roadCenterX = window.WorldModule && typeof window.WorldModule.getRoadX === 'function' ? window.WorldModule.getRoadX(wz) : HIGHWAY_X;
          const onRoad = Math.abs(wx - roadCenterX) < 6.0;
          const onDirt = !onRoad && window.WorldModule && typeof window.WorldModule.isOnDirtRoad === 'function' && window.WorldModule.isOnDirtRoad(wx, wz, 0.6);

          let r, g, b;
          if (inRiver || inPond) {
            if (season === 'winter') {
              r = inPond ? 140 : 42; g = inPond ? 186 : 108; b = inPond ? 214 : 152;
            } else {
              r = inPond ? 32 : 24; g = inPond ? 112 : 88; b = inPond ? 156 : 128;
            }
          } else if (onRoad) {
            r = 58; g = 65; b = 76;
          } else if (onDirt) {
            r = 138; g = 114; b = 82;
          } else {
            const h = this.world && this.world.getTerrainMeshHeight ? this.world.getTerrainMeshHeight(wx, wz) : getTerrainHeight(wx, wz);
            const inOrchard = typeof isInsideOrchardMask === 'function' && isInsideOrchardMask(wx, wz, 0);

            if (season === 'winter') {
              if (inOrchard) {
                // Crisp snow-covered orchard clearing
                r = 188; g = 204; b = 218;
              } else if (h < 10) {
                r = 122; g = 142; b = 160;
              } else if (h < 22) {
                r = 144; g = 162; b = 178;
              } else if (h < 36) {
                r = 160; g = 174; b = 190;
              } else {
                r = 178; g = 188; b = 200;
              }
            } else if (season === 'summer') {
              if (inOrchard) {
                r = 62; g = 108; b = 56;
              } else if (h < 6) {
                r = 34; g = 68; b = 38;
              } else if (h < 16) {
                r = 46; g = 82; b = 44;
              } else if (h < 28) {
                r = 68; g = 92; b = 50;
              } else {
                r = 88; g = 94; b = 82;
              }
            } else {
              // Autumn hypsometric elevation tinting
              if (inOrchard) {
                r = 68; g = 90; b = 52;
              } else if (h < 4) {
                r = 44; g = 66; b = 46;
              } else if (h < 12) {
                r = 64; g = 82; b = 52;
              } else if (h < 22) {
                r = 96; g = 86; b = 54;
              } else if (h < 36) {
                r = 114; g = 84; b = 56;
              } else {
                r = 96; g = 86; b = 80;
              }
            }

            // Crisp topographic contour lines every 4m of elevation!
            const mod = ((h % 4) + 4) % 4;
            if (mod < 0.24 || mod > 3.76) {
              if (season === 'winter') {
                r = Math.max(0, r - 24);
                g = Math.max(0, g - 20);
                b = Math.max(0, b - 14);
              } else {
                r = Math.min(255, r + 28);
                g = Math.min(255, g + 26);
                b = Math.min(255, b + 18);
              }
            }
          }

          data[idx] = r;
          data[idx + 1] = g;
          data[idx + 2] = b;
          data[idx + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);

      const toPx = (wx, wz) => ({
        x: ((wx - minX) / spanX) * size,
        y: ((wz - minZ) / spanZ) * size
      });

      // Yellow highway centerline
      const roadTop = toPx(HIGHWAY_X, minZ);
      const roadBot = toPx(HIGHWAY_X, maxZ);
      ctx.strokeStyle = 'rgba(234, 179, 8, 0.7)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(roadTop.x, roadTop.y);
      ctx.lineTo(roadBot.x, roadBot.y);
      ctx.stroke();

      // Orchard spruce rows overlay
      ctx.fillStyle = season === 'winter' ? 'rgba(22, 82, 74, 0.85)' : 'rgba(22, 101, 52, 0.85)';
      for (const tree of this.world.trees) {
        const pt = toPx(tree.position.x, tree.position.z);
        ctx.fillRect(pt.x - 1, pt.y - 1, 2.2, 2.2);
      }

      // 18-Wheeler logging semi & mobile helipad markers on topo map
      const tPt = toPx(TRUCK_DROP_POS.x, TRUCK_DROP_POS.z);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(tPt.x - 2.5, tPt.y - 8, 5, 16);

      const fPt = toPx(FUEL_PAD_CENTER.x, FUEL_PAD_CENTER.z);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(fPt.x - 3, fPt.y - 5, 6, 10);

      this.topoCanvas = c;
    }

    _updateGps(timeSec, groundY) {
      if (!this.gpsCtx || !this.topoCanvas) return;

      const ctx = this.gpsCtx;
      const w = this.elGpsCanvas.width;
      const h = this.elGpsCanvas.height;
      const carriedCount = this.heli.carriedTrees.length;
      const maxCap = this.heli.maxCapacity || 1;
      const fullBundle = carriedCount >= maxCap;
      const carrying = fullBundle;
      let targetPos = this.shiftEndingRTB
        ? (carriedCount > 0
          ? TRUCK_DROP_POS
          : (this.mp && this.mp.active && this.mp.inShift && this.mp.getCoopPadForSlot(this.mp.getLocalSlotIndex()))
            ? this.mp.getCoopPadForSlot(this.mp.getLocalSlotIndex())
            : FUEL_PAD_CENTER)
        : fullBundle
          ? TRUCK_DROP_POS
          : this.selectedTree
            ? this.selectedTree.position
            : carriedCount > 0
              ? TRUCK_DROP_POS
              : null;
      if (this.courseMode && this.course) {
        const ag = this.course.getActiveGate();
        if (ag) targetPos = { x: ag.center.x, z: ag.center.z };
      } else if (this.treeThiefMode && this.mp) {
        if (this.thiefHolderId === this.mp.localId) {
          targetPos = TRUCK_DROP_POS;
        } else if (this.thiefHolderId) {
          const vis = this.mp.remoteVisuals.get(this.thiefHolderId);
          targetPos = vis && vis.root ? vis.root.position : TRUCK_DROP_POS;
        } else if (this.thiefLooseTree) {
          targetPos = this.thiefLooseTree.pos;
        } else {
          targetPos = this.selectedTree ? this.selectedTree.position : null;
        }
      } else if (this.wildfireMode && this.world.wildfireMode) {
        const wfs = this.world.wildfireState;
        if (this.wfAwaitingLanding || this.shiftEndingRTB) {
          const mpPad =
            this.mp && this.mp.active && this.mp.inShift
              ? this.mp.getCoopPadForSlot(this.mp.getLocalSlotIndex())
              : null;
          targetPos = mpPad ? { x: mpPad.x, z: mpPad.z } : { x: FUEL_PAD_CENTER.x, z: FUEL_PAD_CENTER.z };
        } else if ((this.wfBucketFill || 0) < 0.25 && this.world.wildfireLake) {
          targetPos = { x: this.world.wildfireLake.x, z: this.world.wildfireLake.z };
        } else if (wfs && wfs.burningCount > 0) {
          targetPos = wfs.spreadFrontCount > 0 ? wfs.spreadFrontCentroid : wfs.ignitionCenter;
        }
      } else if (this.towerStackMode && this.towerStack) {
        const mySlot = (!this.towerSoloMode && this.mp && this.mp.active && this.mp.inShift) ? this.mp.getLocalSlotIndex() : 0;
        const myPad = this.towerStack.getPad(mySlot);
        if (myPad) {
          targetPos = this.heli.carriedTrees.length > 0
            ? { x: myPad.x, z: myPad.z }
            : { x: myPad.stageX, z: myPad.stageZ };
        }
      } else if (this.cropDustMode) {
        if (this.cropDustDone || this.shiftEndingRTB) {
          const home = this._getCropHomePad();
          targetPos = { x: home.x, z: home.z };
        } else if ((this.cropChemLevel || 0) <= 0.5) {
          targetPos = { x: FUEL_PAD_CENTER.x, z: FUEL_PAD_CENTER.z };
        } else {
          const nf = this._getNearestPendingCropField();
          if (nf) targetPos = { x: nf.cx, z: nf.cz };
        }
      } else if (this.supplyDropMode) {
        if (this.supplyDropDone || this.shiftEndingRTB) {
          const mpPad =
            this.mp && this.mp.active && this.mp.inShift
              ? this.mp.getCoopPadForSlot(this.mp.getLocalSlotIndex())
              : null;
          targetPos = mpPad ? { x: mpPad.x, z: mpPad.z } : { x: FUEL_PAD_CENTER.x, z: FUEL_PAD_CENTER.z };
        } else if (this.heli.carriedTrees.length > 0) {
          const nc = this._getNearestPendingSupplyCabin();
          if (nc) targetPos = { x: nc.x, z: nc.z };
        } else {
          const cr = this._getNearestAvailableSupplyCrate();
          if (cr) targetPos = { x: cr.x, z: cr.z };
        }
      } else if (this.cowRoundupMode && this.world.cowFarmerTarget) {
        if (this.cowRoundupDone) {
          targetPos = { x: FUEL_PAD_CENTER.x, z: FUEL_PAD_CENTER.z };
        } else if (this.heli.carriedTrees.length > 0) {
          targetPos = { x: this.world.cowFarmerTarget.centerX, z: this.world.cowFarmerTarget.centerZ };
        } else {
          const nc = this._getNearestRunawayCow();
          if (nc) targetPos = { x: nc.x, z: nc.z };
        }
      }

      const p = this.heli.position;
      const fwd = this.heli.getLocalForward();
      const hdgRad = Math.atan2(fwd.x, -fwd.z); // 0 = North (-Z), +PI/2 = East (+X)
      const hdgDeg = ((Math.round((hdgRad * 180) / Math.PI) % 360) + 360) % 360;
      const altAgl = Math.max(0, Math.round(p.y - groundY));
      const spdKt = Math.round(Math.hypot(this.heli.velocity.x, this.heli.velocity.z) * 1.94384);

      if (this.elGpsHdg) this.elGpsHdg.textContent = `${String(hdgDeg).padStart(3, '0')}°`;
      if (this.elGpsAlt) this.elGpsAlt.textContent = `ALT ${altAgl}m`;
      if (this.elGpsSpd) this.elGpsSpd.textContent = `${spdKt} KT`;

      if (targetPos) {
        const dist = Math.round(Math.hypot(targetPos.x - p.x, targetPos.z - p.z));
        if (this.elGpsMode) {
          if (this.courseMode && this.course) {
            this.elGpsMode.textContent = `GATE ${this.courseGateIdx + 1}/${this.course.getGateCount()}`;
            this.elGpsMode.classList.add('deliver');
          } else if (this.treeThiefMode && this.mp) {
            this.elGpsMode.textContent =
              this.thiefHolderId === this.mp.localId
                ? 'DELIVER TREE'
                : this.thiefHolderId
                  ? 'STEAL TREE!'
                  : 'GRAB TREE';
            this.elGpsMode.classList.toggle('deliver', Boolean(this.thiefHolderId));
          } else if (this.wildfireMode && this.world.wildfireMode) {
            const wfs = this.world.wildfireState;
            this.elGpsMode.textContent = (this.wfAwaitingLanding || this.shiftEndingRTB)
              ? 'RTB · HELIPAD'
              : (this.wfBucketFill || 0) < 0.25
                ? 'WATER LAKE'
                : wfs && wfs.spreadFrontCount > 0
                  ? 'SPREAD FRONT'
                  : 'FIRE MOP-UP';
            this.elGpsMode.classList.toggle('deliver', this.wfAwaitingLanding || this.shiftEndingRTB || (this.wfBucketFill || 0) >= 0.25);
          } else if (this.towerStackMode) {
            this.elGpsMode.textContent = carriedCount > 0 ? 'STACK TOWER' : 'GRAB CRATE';
            this.elGpsMode.classList.toggle('deliver', carriedCount > 0);
          } else if (this.cropDustMode) {
            this.elGpsMode.textContent = this.cropDustDone || this.shiftEndingRTB
              ? (this._getCropHomePad() === FUEL_PAD_CENTER ? 'RTB · FUEL PAD' : 'RTB · HELIPAD')
              : (this.cropChemLevel || 0) <= 0.5
                ? 'REFILL CHEM'
                : 'CROP DUST';
            this.elGpsMode.classList.toggle('deliver', this.cropDustDone || this.shiftEndingRTB || (this.cropChemLevel || 0) <= 0.5);
          } else if (this.supplyDropMode) {
            this.elGpsMode.textContent = this.supplyDropDone || this.shiftEndingRTB
              ? 'RTB · FUEL PAD'
              : carriedCount > 0
                ? 'FARM DROP'
                : 'CRATE PICKUP';
            this.elGpsMode.classList.toggle('deliver', carriedCount > 0 || this.supplyDropDone || this.shiftEndingRTB);
          } else if (this.cowRoundupMode) {
            this.elGpsMode.textContent = this.cowRoundupDone || this.shiftEndingRTB
              ? 'RTB · FUEL PAD'
              : carriedCount > 0
                ? 'PASTURE DROP'
                : 'COW PICKUP';
            this.elGpsMode.classList.toggle('deliver', carriedCount > 0 || this.cowRoundupDone || this.shiftEndingRTB);
          } else {
            this.elGpsMode.textContent = this.shiftEndingRTB
              ? (carriedCount > 0 ? 'FINAL DROP' : (this.mp && this.mp.active && this.mp.inShift ? 'RTB · HELIPAD' : 'RTB · FUEL PAD'))
              : fullBundle
                ? maxCap > 1
                  ? `TRUCK (${carriedCount}/${maxCap})`
                  : 'TRUCK DROP'
                : carriedCount > 0
                  ? `BUNDLE ${carriedCount}/${maxCap}`
                  : 'TGT TREE';
            this.elGpsMode.classList.toggle('deliver', fullBundle || this.shiftEndingRTB);
          }
        }
        if (this.elGpsDist) {
          this.elGpsDist.textContent = `${dist}m`;
        }
      }

      // HEADING-UP MFD MOVING MAP: helicopter sits at (cx, cy) ALWAYS pointing straight UP!
      const cx = w * 0.5;
      const cy = h * 0.62;
      const viewSpan = this.gpsZoomSteps[this.gpsZoomIdx] || 260;
      const pxPerMeter = w / viewSpan;

      ctx.fillStyle = '#0a1624';
      ctx.fillRect(0, 0, w, h);

      // Rotate entire full-color topographic map, UTVs, flight path & target by -hdgRad around (cx, cy)
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-hdgRad);

      // 1. Draw full-color pre-rendered topographic map aligned to helicopter world pos
      const { minX, maxX, minZ, maxZ } = this.topoBounds;
      const mapLeft = (minX - p.x) * pxPerMeter;
      const mapTop = (minZ - p.z) * pxPerMeter;
      const mapW = (maxX - minX) * pxPerMeter;
      const mapH = (maxZ - minZ) * pxPerMeter;
      ctx.drawImage(this.topoCanvas, mapLeft, mapTop, mapW, mapH);

      const relPt = (wx, wz) => ({
        x: (wx - p.x) * pxPerMeter,
        y: (wz - p.z) * pxPerMeter
      });

      // 2. Draw either Wildfire Tactical Overlay OR Tree Harvest Picker UTVs
      if (this.wildfireMode && this.world.wildfireMode) {
        // 2a. Mountain Lake / Water Source
        if (this.world.wildfireLake) {
          const lk = this.world.wildfireLake;
          const lPt = relPt(lk.x, lk.z);
          ctx.fillStyle = 'rgba(14, 165, 233, 0.72)';
          ctx.strokeStyle = '#bae6fd';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.ellipse(lPt.x, lPt.y, Math.max(4, lk.rx * pxPerMeter), Math.max(3, lk.rz * pxPerMeter), 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        // 2b. Forest Fire Trees (wet firebreak = cyan, extinguished = gray, burning = orange, spread front = pulsing red!)
        const sfPulse = 0.55 + 0.45 * Math.sin(timeSec * 8.0);
        for (let i = 0; i < this.world.fireTrees.length; i++) {
          const ft = this.world.fireTrees[i];
          if (ft.state === 'healthy') continue;
          const fPt = relPt(ft.x, ft.z);
          if (Math.abs(fPt.x) > w || Math.abs(fPt.y) > h) continue;
          if (ft.state === 'wet') {
            ctx.fillStyle = 'rgba(56, 189, 248, 0.72)';
            ctx.fillRect(fPt.x - 1.6, fPt.y - 1.6, 3.2, 3.2);
          } else if (ft.state === 'extinguished') {
            ctx.fillStyle = 'rgba(100, 116, 139, 0.65)';
            ctx.fillRect(fPt.x - 1.5, fPt.y - 1.5, 3.0, 3.0);
          } else if (ft.state === 'burning') {
            ctx.fillStyle = ft.isSpreadFront ? '#ef4444' : '#f97316';
            ctx.beginPath();
            ctx.arc(fPt.x, fPt.y, ft.isSpreadFront ? 2.9 : 2.1, 0, Math.PI * 2);
            ctx.fill();
            if (ft.isSpreadFront) {
              ctx.strokeStyle = `rgba(254, 240, 138, ${0.45 + sfPulse * 0.5})`;
              ctx.lineWidth = 1.2;
              ctx.beginPath();
              ctx.arc(fPt.x, fPt.y, 4.2 + sfPulse * 1.8, 0, Math.PI * 2);
              ctx.stroke();
            }
          }
        }

        // 2c. Downwind Spread-Front Vector Chevrons on the leading edge!
        const wfs = this.world.wildfireState;
        const ww = this.world.wildfireWind;
        if (wfs && wfs.spreadFrontCount > 0 && ww) {
          const sfPt = relPt(wfs.spreadFrontCentroid.x, wfs.spreadFrontCentroid.z);
          const sfTip = relPt(
            wfs.spreadFrontCentroid.x + ww.dirX * 36,
            wfs.spreadFrontCentroid.z + ww.dirZ * 36
          );
          ctx.strokeStyle = `rgba(251, 146, 60, ${0.65 + sfPulse * 0.35})`;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(sfPt.x, sfPt.y);
          ctx.lineTo(sfTip.x, sfTip.y);
          ctx.stroke();
          // Arrowhead
          const ang = Math.atan2(sfTip.y - sfPt.y, sfTip.x - sfPt.x);
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.moveTo(sfTip.x, sfTip.y);
          ctx.lineTo(sfTip.x - Math.cos(ang - 0.5) * 7, sfTip.y - Math.sin(ang - 0.5) * 7);
          ctx.lineTo(sfTip.x - Math.cos(ang + 0.5) * 7, sfTip.y - Math.sin(ang + 0.5) * 7);
          ctx.closePath();
          ctx.fill();
        }

        // 2d. Protected Structures (Cabin, Farm, Ranch)
        for (const struct of this.world.wildfireStructures) {
          const sPt = relPt(struct.x, struct.z);
          ctx.fillStyle = struct.burning ? '#ef4444' : struct.threatened ? '#facc15' : '#4ade80';
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 1.4;
          ctx.fillRect(sPt.x - 4, sPt.y - 4, 8, 8);
          ctx.strokeRect(sPt.x - 4, sPt.y - 4, 8, 8);
          if (struct.threatened || struct.burning) {
            ctx.strokeStyle = `rgba(239, 68, 68, ${0.5 + sfPulse * 0.5})`;
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.arc(sPt.x, sPt.y, 7.5 + sfPulse * 3.5, 0, Math.PI * 2);
            ctx.stroke();
          }
        }

        // Override course guidance target: Fuel Truck when awaiting landing, Lake when empty, Fire when carrying water!
        if (this.wfAwaitingLanding) {
          targetPos = { x: FUEL_PAD_CENTER.x, z: FUEL_PAD_CENTER.z };
        } else if ((this.wfBucketFill || 0) < 0.25 && this.world.wildfireLake) {
          targetPos = { x: this.world.wildfireLake.x, z: this.world.wildfireLake.z };
        } else if (wfs && wfs.burningCount > 0) {
          targetPos = wfs.spreadFrontCount > 0 ? wfs.spreadFrontCentroid : wfs.ignitionCenter;
        }
      } else if (this.cropDustMode) {
        // Draw highlighted crop fields right on the MFD radar (amber = needs spray, green = dusted!)
        const fields = (this.world && this.world.cropDustFields) || [];
        for (let i = 0; i < fields.length; i++) {
          const f = fields[i];
          const p0 = relPt(f.minX, f.minZ);
          const p1 = relPt(f.maxX, f.minZ);
          const p2 = relPt(f.maxX, f.maxZ);
          const p3 = relPt(f.minX, f.maxZ);
          ctx.save();
          const rival = f.mine === false;
          const rivalCol = rival ? `#${f.borderHex.toString(16).padStart(6, '0')}` : '';
          ctx.fillStyle = f.completed ? 'rgba(34, 197, 94, 0.28)' : rival ? 'rgba(0, 0, 0, 0)' : 'rgba(250, 204, 21, 0.34)';
          ctx.strokeStyle = f.completed ? '#22c55e' : rival ? rivalCol : '#facc15';
          ctx.lineWidth = rival ? 1 : 2;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.lineTo(p3.x, p3.y);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          const cPt = relPt(f.cx, f.cz);
          ctx.fillStyle = f.completed ? '#bbf7d0' : rival ? rivalCol : '#fef08a';
          ctx.font = 'bold 8px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(f.ownerSlot >= 0 ? (rival ? `P${f.ownerSlot + 1}` : f.name.split(' ')[1]) : `C${i + 1}`, cPt.x, cPt.y + 3);
          ctx.restore();
        }
      } else if (this.supplyDropMode) {
        // Draw pending snowed-in cabins + staging supply crates on MFD!
        const cabins = this.world.supplyCabins || [];
        for (let i = 0; i < cabins.length; i++) {
          const cb = cabins[i];
          if (cb.delivered) continue;
          const cPt = relPt(cb.x, cb.z);
          ctx.save();
          ctx.fillStyle = 'rgba(56, 189, 248, 0.32)';
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(cPt.x, cPt.y, 7.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#e0f2fe';
          ctx.font = 'bold 8px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(`F${i + 1}`, cPt.x, cPt.y + 3);
          ctx.restore();
        }
        const crates = this.world.supplyCrates || [];
        for (let i = 0; i < crates.length; i++) {
          const cr = crates[i];
          if (cr.pickedUp) continue;
          const pPt = relPt(cr.x, cr.z);
          ctx.fillStyle = '#f97316';
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 1.4;
          ctx.fillRect(pPt.x - 3.5, pPt.y - 3.5, 7, 7);
          ctx.strokeRect(pPt.x - 3.5, pPt.y - 3.5, 7, 7);
        }
        if (this.supplyDropDone) {
          targetPos = { x: FUEL_PAD_CENTER.x, z: FUEL_PAD_CENTER.z };
        } else if (this.heli.carriedTrees.length > 0) {
          const nc = this._getNearestPendingSupplyCabin();
          if (nc) targetPos = { x: nc.x, z: nc.z };
        } else {
          const cr = this._getNearestAvailableSupplyCrate();
          if (cr) targetPos = { x: cr.x, z: cr.z };
        }
      } else if (this.cowRoundupMode) {
        // Draw Farmer's fenced pasture drop zone + runaway orchard cows on MFD!
        const ft = this.world.cowFarmerTarget;
        if (ft) {
          const fPt = relPt(ft.centerX, ft.centerZ);
          ctx.save();
          ctx.fillStyle = 'rgba(34, 255, 102, 0.28)';
          ctx.strokeStyle = '#22ff66';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(fPt.x, fPt.y, Math.max(8, 32 * pxPerMeter), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#dcfce7';
          ctx.font = 'bold 9px monospace';
          ctx.textAlign = 'center';
          ctx.fillText('FARM', fPt.x, fPt.y + 3);
          ctx.restore();
        }
        const cows = this.world.runawayCows || [];
        for (let i = 0; i < cows.length; i++) {
          const c = cows[i];
          if (c.collected) continue;
          const cPt = relPt(c.x, c.z);
          ctx.fillStyle = '#22ff66';
          ctx.strokeStyle = '#052e16';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(cPt.x, cPt.y, 4.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        if (this.cowRoundupDone) {
          targetPos = { x: FUEL_PAD_CENTER.x, z: FUEL_PAD_CENTER.z };
        } else if (this.heli.carriedTrees.length > 0 && ft) {
          targetPos = { x: ft.centerX, z: ft.centerZ };
        } else {
          const nc = this._getNearestRunawayCow();
          if (nc) targetPos = { x: nc.x, z: nc.z };
        }
      } else {
        for (const team of this.world.pickerTeams) {
          const uPt = relPt(team.utvPos.x, team.utvPos.z);
          ctx.fillStyle = team.state === 'driving' ? '#fb923c' : '#e2e8f0';
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(uPt.x, uPt.y, team === this.activeTeam ? 3.4 : 2.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }

      // 3. Simulated curved aviation flight path from R22 nose into next objective
      if (targetPos) {
        const tgtPt = relPt(targetPos.x, targetPos.z);
        const distWorld = Math.hypot(targetPos.x - p.x, targetPos.z - p.z);
        const leadDist = Math.min(distWorld * 0.35, 50);
        const flatFwdLen = Math.hypot(fwd.x, fwd.z) || 1;
        const ctrlPt = relPt(
          p.x + (fwd.x / flatFwdLen) * leadDist,
          p.z + (fwd.z / flatFwdLen) * leadDist
        );

        // Glowing course underlay
        ctx.strokeStyle = carrying ? 'rgba(251, 191, 36, 0.35)' : 'rgba(244, 114, 182, 0.35)';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(ctrlPt.x, ctrlPt.y, tgtPt.x, tgtPt.y);
        ctx.stroke();

        // Animated marching dashed aviation course line
        ctx.save();
        ctx.strokeStyle = carrying ? '#fbbf24' : '#f472b6';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.lineDashOffset = -timeSec * 22;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(ctrlPt.x, ctrlPt.y, tgtPt.x, tgtPt.y);
        ctx.stroke();
        ctx.restore();

        // Pulsing objective waypoint marker
        const pulse = 5.5 + Math.sin(timeSec * 6) * 1.5;
        ctx.strokeStyle = carrying ? '#fbbf24' : '#4ade80';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(tgtPt.x, tgtPt.y, pulse, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = carrying ? '#fef08a' : '#86efac';
        ctx.beginPath();
        ctx.arc(tgtPt.x, tgtPt.y, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Live ground-track velocity vector (cyan)
      const vLen = Math.hypot(this.heli.velocity.x, this.heli.velocity.z);
      if (vLen > 1.2) {
        const vEnd = relPt(p.x + this.heli.velocity.x * 1.4, p.z + this.heli.velocity.z * 1.4);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.9)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(vEnd.x, vEnd.y);
        ctx.stroke();
      }

      ctx.restore();

      // 4b. Live Co-op Teammate Radar Blips (TCAS cyan heading chevrons + P1..P4 tags + edge-clamped indicators!)
      if (this.mp && this.mp.active && this.mp.inShift && this.mp.remoteVisuals && this.mp.remoteVisuals.size > 0) {
        const cosR = Math.cos(-hdgRad);
        const sinR = Math.sin(-hdgRad);
        const remFwd = new THREE.Vector3();
        const padM = 14;
        for (const [pid, vis] of this.mp.remoteVisuals.entries()) {
          if (!vis || !vis.root || !vis.root.visible) continue;
          const rp = vis.root.position;
          const rx = (rp.x - p.x) * pxPerMeter;
          const ry = (rp.z - p.z) * pxPerMeter;
          const rawX = cx + (rx * cosR - ry * sinR);
          const rawY = cy + (rx * sinR + ry * cosR);

          const pInfo = this.mp.players.get(pid);
          const tag = `P${(pInfo && typeof pInfo.slotIdx === 'number' ? pInfo.slotIdx : 0) + 1}`;
          const inBounds = rawX >= padM && rawX <= w - padM && rawY >= padM && rawY <= h - padM;

          let drawX = rawX;
          let drawY = rawY;
          let iconAngle = 0;

          if (inBounds) {
            remFwd.set(0, 0, 1).applyQuaternion(vis.root.quaternion);
            const remHdg = Math.atan2(remFwd.x, -remFwd.z);
            iconAngle = remHdg - hdgRad;
          } else {
            // Clamp onto MFD border & point arrow toward off-screen teammate
            const vx = rawX - cx;
            const vy = rawY - cy;
            const maxX = Math.max(1, (vx > 0 ? w - padM - cx : cx - padM));
            const maxY = Math.max(1, (vy > 0 ? h - padM - cy : cy - padM));
            const s = Math.min(maxX / (Math.abs(vx) || 1e-4), maxY / (Math.abs(vy) || 1e-4));
            drawX = cx + vx * s;
            drawY = cy + vy * s;
            iconAngle = Math.atan2(vy, vx) + Math.PI / 2;
          }

          ctx.save();
          ctx.translate(drawX, drawY);
          // Subtle cyan radar halo
          ctx.fillStyle = inBounds ? 'rgba(56, 189, 248, 0.28)' : 'rgba(56, 189, 248, 0.22)';
          ctx.beginPath();
          ctx.arc(0, 0, inBounds ? 7.5 : 6.5, 0, Math.PI * 2);
          ctx.fill();

          // Directional cyan aircraft chevron
          ctx.save();
          ctx.rotate(iconAngle);
          ctx.fillStyle = '#38bdf8';
          ctx.strokeStyle = '#082f49';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(0, -6.2);
          ctx.lineTo(4.8, 4.8);
          ctx.lineTo(0, 2.2);
          ctx.lineTo(-4.8, 4.8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();

          // Crisp P1..P4 callsign label
          ctx.font = 'bold 9px Consolas, monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          const lblY = drawY > h - 24 ? -15 : 7;
          ctx.fillStyle = '#082f49';
          ctx.fillText(tag, 1, lblY + 1);
          ctx.fillStyle = '#e0f2fe';
          ctx.fillText(tag, 0, lblY);
          ctx.restore();
        }
      }

      // 5. Screen-space Aviation Compass Rose Ring & Wind Indicator (Wildfire or Storm Supply Drop!)
      if ((this.wildfireMode && this.world.wildfireWind) || (this.supplyDropMode && this.stormWind)) {
        const ww = this.supplyDropMode ? this.stormWind : this.world.wildfireWind;
        const isGusting = this.supplyDropMode && (ww.gustIntensity || 0) > 0.16;
        ctx.save();
        ctx.fillStyle = isGusting ? 'rgba(12, 34, 58, 0.92)' : 'rgba(15, 23, 42, 0.84)';
        ctx.fillRect(6, h - 38, 108, 22);
        ctx.strokeStyle = isGusting ? 'rgba(56, 189, 248, 0.95)' : 'rgba(251, 146, 60, 0.65)';
        ctx.lineWidth = isGusting ? 1.5 : 1;
        ctx.strokeRect(6, h - 38, 108, 22);
        ctx.fillStyle = isGusting ? '#7dd3fc' : '#fde68a';
        ctx.font = 'bold 9px Consolas, monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        const lbl = isGusting ? 'GUST' : 'WIND';
        ctx.fillText(`${lbl} ${String(ww.deg).padStart(3, '0')}° ${ww.speedKt}KT`, 11, h - 27);
        // Rotating wind direction arrow relative to helicopter heading
        const wScreenAng = Math.atan2(ww.dirZ, ww.dirX) - hdgRad;
        ctx.translate(w - 24, h - 27);
        ctx.rotate(wScreenAng);
        ctx.strokeStyle = isGusting ? '#38bdf8' : '#fb923c';
        ctx.lineWidth = isGusting ? 2.5 : 2;
        ctx.beginPath();
        ctx.moveTo(-8, 0);
        ctx.lineTo(8, 0);
        ctx.lineTo(3, -4);
        ctx.moveTo(8, 0);
        ctx.lineTo(3, 4);
        ctx.stroke();
        ctx.restore();
      }
      const roseR = 66;
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.28)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, roseR, 0, Math.PI * 2);
      ctx.stroke();

      // Cardinal ticks rotating with heading
      const cardinals = [
        { ang: 0, lbl: 'N', col: '#ef4444' },
        { ang: Math.PI / 2, lbl: 'E', col: '#86efac' },
        { ang: Math.PI, lbl: 'S', col: '#86efac' },
        { ang: -Math.PI / 2, lbl: 'W', col: '#86efac' }
      ];
      ctx.font = 'bold 9px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const c of cardinals) {
        const screenAng = c.ang - hdgRad - Math.PI / 2;
        const tx = cx + Math.cos(screenAng) * (roseR + 8);
        const ty = cy + Math.sin(screenAng) * (roseR + 8);
        if (ty > 26 && ty < h - 14) {
          ctx.fillStyle = c.col;
          ctx.fillText(c.lbl, tx, ty);
        }
      }

      // Lubber line straight up at 12 o'clock
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.75)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx, cy - roseR - 2);
      ctx.lineTo(cx, cy - roseR + 6);
      ctx.stroke();

      // 6. Fixed White Robinson R22 Aircraft Symbol ALWAYS Pointing Straight UP!
      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(5.5, 5.5);
      ctx.lineTo(0, 2.5);
      ctx.lineTo(-5.5, 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    _updateFuel(dt, timeSec) {
      const vel = this.heli.velocity;
      const speed = Math.hypot(vel.x, vel.y, vel.z);
      const onMobilePad =
        this.world && this.world.isMilitaryFuelTruck
          ? Math.abs(this.heli.position.x - FUEL_PAD_CENTER.x) <= 5.35 &&
            this.heli.position.z >= FUEL_TRUCK_POS.z - 11.3 &&
            this.heli.position.z <= FUEL_TRUCK_POS.z + 4.5
          : Math.abs(this.heli.position.x - FUEL_PAD_CENTER.x) <= 3.05 &&
            Math.abs(this.heli.position.z - FUEL_PAD_CENTER.z) <= 4.35;
      const fullStopAtTruck =
        onMobilePad && this.heli.onGround && speed < 0.35 && !this.heli.crashed;
      if (this.mp && this.mp.active && this.mp.inShift) {
        if (this.shiftEndingRTB && !this.endShiftFading && !this.dayComplete) {
          const onCoopPad = this.mp.getCoopPadSurfaceY(this.heli.position.x, this.heli.position.z) !== null;
          const landedClean = (onMobilePad || onCoopPad) && this.heli.onGround && speed < 0.5 && !this.heli.crashed && this.heli.carriedTrees.length === 0;
          this.mp.setLocalLandedForEnd(landedClean);
          const st = this.mp.getLandedForEndStats();
          if (st.allLanded && this.mp.role === 'host') {
            this._beginEndShiftFadeToInvoice();
            return;
          }
        }
      } else if (this.shiftEndingRTB && !this.wildfireMode && fullStopAtTruck && !this.endShiftFading && !this.dayComplete) {
        this._beginEndShiftFadeToInvoice();
        return;
      }
      if (this.testFlight && this.heli.fuelEmpty && this.heli.onGround && speed < 0.8) this._scheduleTestRespawn();
      // Prevent out-of-fuel off-pad soft-lock when a minigame objective is already complete!
      if (this.heli.fuelEmpty && this.heli.onGround && speed < 0.8 && !this.heli.crashed && !this.endShiftFading && !this.dayComplete) {
        if ((this.cowRoundupMode && this.cowRoundupDone) || (this.supplyDropMode && this.supplyDropDone) || (this.cropDustMode && this.cropDustDone)) {
          this._showDropToast('OUT OF FUEL — EMERGENCY RECOVERY COMPLETE', 'bullseye');
          this._beginEndShiftFadeToInvoice();
          return;
        }
        if (this.wildfireMode && this.wfAwaitingLanding && !this.wfResultShown) {
          this.wfAwaitingLanding = false;
          this.shiftEndingRTB = false;
          this.wfResultShown = true;
          this._showWildfireResult(true, true);
          return;
        }
      }
      const needsChemRefill = Boolean(this.cropDustMode && fullStopAtTruck && (this.cropChemLevel || 0) < 99.95);
      const needsRefuel = fullStopAtTruck && (this.heli.fuel < 99.95 || needsChemRefill);
      if (!onMobilePad || !this.heli.onGround) {
        this._fuelTechGreeted = false;
      } else if (needsRefuel && !this._fuelTechGreeted && !this.shiftEndingRTB && !this.dayComplete) {
        this._fuelTechGreeted = true;
        const fuelLines = [
          {
            clip: 'fuel_tech',
            text: "Pilot, this is your refueling tech. Hold 'er steady, I'll get you filled up in no time."
          },
          {
            clip: 'fuel_tech_2',
            text: 'Thirsty already? Heh, sit tight, topping you off.'
          },
          {
            clip: 'fuel_tech_3',
            text: "Back so soon? Must be flying with a heavy foot. Fuel's flowing."
          },
          {
            clip: 'fuel_tech_4',
            text: "Nozzle's in, pilot. Give me ten seconds."
          },
          {
            clip: 'fuel_tech_5',
            text: 'Running on fumes again, huh? Relax, I gotcha.'
          }
        ];
        // First refuel of a session plays the intro line; subsequent refuels rotate randomly without repeats!
        let fIdx = 0;
        if (this._fuelTechLineCount > 0) {
          fIdx = Math.floor(Math.random() * fuelLines.length);
          if (fIdx === this._lastFuelTechIdx) {
            fIdx = (fIdx + 1 + Math.floor(Math.random() * (fuelLines.length - 1))) % fuelLines.length;
          }
        }
        this._fuelTechLineCount = (this._fuelTechLineCount || 0) + 1;
        this._lastFuelTechIdx = fIdx;
        const chosen = fuelLines[fIdx];
        this._playRadioTransmission(chosen.clip, chosen.text, null, null, 'FUEL TECH');
      }

      // Animate refueling NPC walking out to attach the hose & pump fuel (supports BOTH local & remote MP helicopters on the Fuel Truck!)
      let crewHeliPos = this.heli.position;
      let crewHeliQuat = this.heli.quaternion;
      let crewNeedsRefuel = needsRefuel;
      let crewHeliModel = this.heliModel;
      if (!crewNeedsRefuel && this.mp && this.mp.active && this.mp.inShift && this.mp.remoteVisuals) {
        const padRad = this.world && this.world.isMilitaryFuelTruck ? 12.0 : 7.5;
        for (const vis of this.mp.remoteVisuals.values()) {
          if (!vis || !vis.hasState || !vis.root) continue;
          const rp = vis.root.position;
          const dPad = Math.hypot(rp.x - FUEL_PAD_CENTER.x, rp.z - FUEL_PAD_CENTER.z);
          if (dPad <= padRad && rp.y <= FUEL_PAD_CENTER.y + 3.2 && vis.isRefueling) {
            crewHeliPos = rp;
            crewHeliQuat = vis.root.quaternion;
            crewHeliModel = vis.heliId || crewHeliModel;
            crewNeedsRefuel = true;
            break;
          }
        }
      }
      const crewRes = this.world.updateFuelCrew(
        dt,
        timeSec,
        crewHeliPos,
        crewHeliQuat,
        crewNeedsRefuel,
        crewHeliModel
      );
      this.refuelCrewState = crewRes.state;
      this.isRefueling = crewRes.hoseAttached && needsRefuel;

      if (this.isRefueling) {
        // Fill at exact rate: 0.25 tank per 2 seconds = 12.5% per second!
        // Nominal AVGAS fuel cost: $3 per 0.5 seconds with floating "-$3" sprites out of the fuel tank!
        const prevFuel = this.heli.fuel;
        const prevChem = this.cropDustMode ? (this.cropChemLevel || 0) : 100;
        this.heli.fuel = Math.min(100, this.heli.fuel + 12.5 * dt);
        if (this.heli.fuel > 0) this.heli.fuelEmpty = false;
        if (this.cropDustMode && this.cropChemLevel < 100) {
          this.cropChemLevel = Math.min(100, (this.cropChemLevel || 0) + 25.0 * dt);
          this._syncCropDustHud();
        }
        if (prevFuel < 100) this.refuelCostAccum += dt; // part-ticks carry over, so short top-ups are billed too
        const _rfSpec = this._getActiveHeliSpec();
        // Full tank fills in 8.0s (16 half-second ticks); Spark is electric ($0 fuel cost!)
        const _tickFuelCost = this.testFlight ? 0 : Math.round((_rfSpec.fuelCostPerTank !== undefined ? _rfSpec.fuelCostPerTank : 400) / 16);
        while (this.refuelCostAccum >= 0.5) {
          this.refuelCostAccum -= 0.5;
          if (_tickFuelCost > 0 && prevFuel < 100) {
            this.shiftFuelCost += _tickFuelCost;
            this.score = this.shiftBasePay + this.shiftBonusPay + this.shiftMissPay - this.shiftFuelCost;
            this._syncScoreHud();
            const floatPos =
              crewRes.nozzleWorld ||
              new THREE.Vector3(this.heli.position.x, this.heli.position.y + 0.4, this.heli.position.z);
            this.world.spawnFuelCostFloat(floatPos, _tickFuelCost);
          }
        }
        const fuelJustFinished = prevFuel < 100 && this.heli.fuel >= 100;
        const chemJustFinished = this.cropDustMode && prevChem < 100 && this.cropChemLevel >= 100;
        const allToppedOff = this.heli.fuel >= 100 && (!this.cropDustMode || this.cropChemLevel >= 100);
        if ((fuelJustFinished || chemJustFinished) && allToppedOff) {
          this.heli.fuel = 100;
          if (this.cropDustMode) {
            this.cropChemLevel = 100;
            this._cropEmptyWarned = false;
            this._syncCropDustHud();
          }
          this.fuelAlarmAck = false;
          this.audio.playRefuelComplete();
          this._showDropToast(
            this.cropDustMode ? 'FUEL & CHEMICALS FULL — BACK TO THE FIELDS!' : 'REFUEL COMPLETE — 75 GAL',
            'bullseye'
          );
          if (this.tutorialActive && this.tutorialStep === 'land_refuel') {
            this.tutRefuelDone = true;
          }
        }
      } else {
        if (!this.heli.crashed && !this.heli.fuelEmpty) {
          // Burn through a full tank in ~3 minutes (180s), or 5 minutes (300s) with MD 500E Extended Fuel Tank!
          let burnRate = 0;
          if (!fullStopAtTruck) {
            const _rawFuelMult = this._getActiveHeliSpec().fuelBurnMult;
            const fuelMult = (typeof _rawFuelMult === 'number') ? _rawFuelMult : 1.0;
            burnRate =
              (this.heli.onGround ? 0.08 : 0.48 + this.heli.collective * 0.16) * fuelMult;
          }
          const minTutFuel = this.tutorialActive && this.tutorialStep === 'land_refuel' ? 6 : 0;
          this.heli.fuel = Math.max(minTutFuel, this.heli.fuel - burnRate * dt);
          if (this.heli.fuel <= 0) {
            this.heli.fuel = 0;
            this.heli.fuelEmpty = true;
            this._showDropToast('FUEL EXHAUSTED — ENGINE FLAMEOUT!', 'miss');
          }
        }
      }

      // Low-fuel cockpit warning alarm
      const lowPct = this._lowFuelPct();
      const isLow = this.heli.fuel < lowPct && !this.heli.crashed;
      if (!isLow && this.heli.fuel >= lowPct + 2) {
        this.fuelAlarmAck = false;
      }
      if (isLow && !this.isRefueling && !this.fuelAlarmAck) {
        this.fuelAlarmTimer -= dt;
        if (this.fuelAlarmTimer <= 0) {
          this.audio.playLowFuelAlarm();
          this.fuelAlarmTimer = this.heli.fuel < 8 ? 0.95 : 1.65;
        }
      } else {
        this.fuelAlarmTimer = Math.min(this.fuelAlarmTimer, 0.25);
      }

      // Throttle 2D fuel gauge canvas redraws to 20 Hz (cuts CPU canvas work by 67% with smooth needle!)
      this.fuelHudAccum += dt;
      if (this.fuelHudAccum >= 0.05) {
        this.fuelHudAccum = 0;
        this._renderFuelGauge(timeSec, isLow);
      }
    }

    _renderFuelGauge(timeSec, isLow) {
      const ctx = this.fuelCtx;
      if (!ctx) return;

      const w = this.fuelCanvas.width;
      const h = this.fuelCanvas.height;
      const cx = w * 0.5;
      const cy = h * 0.5;
      const r = w * 0.48;
      const fuelFrac = THREE.MathUtils.clamp(this.heli.fuel / 100, 0, 1);
      const gals = fuelFrac * 75;
      const flashOn = isLow && !this.isRefueling && Math.sin(timeSec * 10.0) > 0;

      // Update bezel LED, screen flash ring, & ACK button state
      if (this.elFuelScreen) {
        this.elFuelScreen.classList.toggle('low-flash', flashOn);
      }
      if (this.elFuelLed) {
        this.elFuelLed.className = `fuel-led ${
          this.isRefueling || this.refuelCrewState === 'walking_to_heli'
            ? 'refuel'
            : isLow
              ? 'low'
              : ''
        }`.trim();
      }
      if (this.elFuelAckBtn) {
        this.elFuelAckBtn.className = `fuel-btn ${
          isLow && !this.fuelAlarmAck ? 'warn' : 'lit'
        }`;
      }

      ctx.clearRect(0, 0, w, h);

      // 1. Round Digital Instrument Face Background (flashes red/amber on low fuel!)
      const bgGrad = ctx.createRadialGradient(cx - 18, cy - 20, 8, cx, cy, r);
      if (flashOn) {
        bgGrad.addColorStop(0, '#5a1616');
        bgGrad.addColorStop(0.68, '#380d0d');
        bgGrad.addColorStop(1, '#1a0606');
      } else {
        bgGrad.addColorStop(0, '#2a2e35');
        bgGrad.addColorStop(0.7, '#1a1d22');
        bgGrad.addColorStop(1, '#101216');
      }
      ctx.fillStyle = bgGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();

      // Subtle digital LCD scanlines for glass-cockpit look
      ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
      for (let sy = 4; sy < h; sy += 4) {
        ctx.fillRect(0, sy, w, 1);
      }

      // 2. Reference Dial Arc Geometry:
      // Sweeps clockwise from E (162 deg, ~8:30) through 25, 50, to 75 (32 deg / 392 deg, ~4:05)
      const startDeg = 162;
      const sweepDeg = 230;
      const lowFrac = this._lowFuelPct() / 100;
      const degToRad = (d) => (d * Math.PI) / 180;

      // Subtle green/red digital arc ring behind the ticks
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.55)';
      ctx.beginPath();
      ctx.arc(cx, cy, r - 14, degToRad(startDeg), degToRad(startDeg + sweepDeg * lowFrac));
      ctx.stroke();

      ctx.strokeStyle = this.isRefueling
        ? 'rgba(56, 189, 248, 0.45)'
        : 'rgba(74, 222, 128, 0.28)';
      ctx.beginPath();
      ctx.arc(
        cx,
        cy,
        r - 14,
        degToRad(startDeg + sweepDeg * lowFrac),
        degToRad(startDeg + sweepDeg)
      );
      ctx.stroke();

      // 3. Crisp White Aviation Tick Marks (matching reference photo!)
      const totalTicks = 15; // every 5 GALS from 0 (E) to 75
      for (let i = 0; i <= totalTicks; i++) {
        const frac = i / totalTicks;
        const ang = degToRad(startDeg + frac * sweepDeg);
        const isMajor = i % 5 === 0; // E (0), 25, 50, 75
        const outerR = r - 9;
        const innerR = isMajor ? r - 25 : r - 19;

        ctx.strokeStyle = i === 0 ? '#ef4444' : '#f1f5f9';
        ctx.lineWidth = isMajor ? 3.2 : 1.8;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * innerR, cy + Math.sin(ang) * innerR);
        ctx.lineTo(cx + Math.cos(ang) * outerR, cy + Math.sin(ang) * outerR);
        ctx.stroke();
      }

      // Red E-stop dot below E (matching photo detail)
      const dotAng = degToRad(144);
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(dotAng) * (r - 22), cy + Math.sin(dotAng) * (r - 22), 2.8, 0, Math.PI * 2);
      ctx.fill();

      // 4. Dial Numerals: E, 25, 50, 75
      const labels = [
        { frac: 0, text: 'E', color: '#f87171' },
        { frac: 1 / 3, text: '25', color: '#f8fafc' },
        { frac: 2 / 3, text: '50', color: '#f8fafc' },
        { frac: 1, text: '75', color: '#f8fafc' }
      ];
      ctx.font = '800 15px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const lbl of labels) {
        const ang = degToRad(startDeg + lbl.frac * sweepDeg);
        const lr = r - 39;
        ctx.fillStyle = lbl.color;
        ctx.fillText(lbl.text, cx + Math.cos(ang) * lr, cy + Math.sin(ang) * lr);
      }

      // 5. Inner Dial Screws (12 o'clock & 6 o'clock, matching reference gauge!)
      [cy - 54, cy + 72].forEach((sy) => {
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.arc(cx, sy, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.strokeStyle = '#0f172a';
        ctx.beginPath();
        ctx.moveTo(cx - 2.4, sy);
        ctx.lineTo(cx + 2.4, sy);
        ctx.moveTo(cx, sy - 2.4);
        ctx.lineTo(cx, sy + 2.4);
        ctx.stroke();
      });

      // 6. Bold Aviation Dial Legends: "FUEL" above center, "QTY / GALS" below center
      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 16px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('FUEL', cx, cy - 28);

      ctx.font = '800 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText('QTY', cx, cy + 25);
      ctx.fillText('GALS', cx, cy + 39);

      // 7. Crisp Digital Readout Pill (or LOW FUEL / REFUELING Annunciator)
      const boxW = 78;
      const boxH = 18;
      const boxX = cx - boxW * 0.5;
      const boxY = cy + 49;
      ctx.fillStyle = flashOn
        ? 'rgba(220, 38, 38, 0.92)'
        : this.isRefueling
          ? 'rgba(14, 116, 144, 0.88)'
          : 'rgba(6, 12, 20, 0.82)';
      ctx.strokeStyle = flashOn
        ? '#fca5a5'
        : this.isRefueling
          ? '#38bdf8'
          : 'rgba(74, 222, 128, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxW, boxH, 4);
      ctx.fill();
      ctx.stroke();

      ctx.font = '800 10px Consolas, monospace';
      if (this.isRefueling) {
        ctx.fillStyle = '#e0f2fe';
        ctx.fillText(`REFUEL ${Math.round(this.heli.fuel)}%`, cx, boxY + 9.5);
      } else if (this.refuelCrewState === 'walking_to_heli') {
        ctx.fillStyle = '#7dd3fc';
        ctx.fillText('HOOKING HOSE', cx, boxY + 9.5);
      } else if (flashOn) {
        ctx.fillStyle = '#ffffff';
        ctx.fillText('LOW FUEL', cx, boxY + 9.5);
      } else {
        ctx.fillStyle = isLow ? '#fca5a5' : '#4ade80';
        const readout = this.fuelUnitGals
          ? `${gals.toFixed(1)} GAL`
          : `${Math.round(this.heli.fuel)}%`;
        ctx.fillText(readout, cx, boxY + 9.5);
      }

      // 8. Tapered White Aviation Needle with Red/Orange Tip & Brushed Center Hub!
      const needleAng = degToRad(startDeg + fuelFrac * sweepDeg);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(needleAng);

      // Drop shadow for depth
      ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
      ctx.shadowBlur = 5;
      ctx.shadowOffsetY = 2;

      // Tapered white needle body
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(-10, -4.5);
      ctx.lineTo(r - 22, -2.0);
      ctx.lineTo(r - 12, 0);
      ctx.lineTo(r - 22, 2.0);
      ctx.lineTo(-10, 4.5);
      ctx.closePath();
      ctx.fill();

      // Red-orange tip matching the reference gauge
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(r - 26, -2.2);
      ctx.lineTo(r - 12, 0);
      ctx.lineTo(r - 26, 2.2);
      ctx.closePath();
      ctx.fill();

      // Raised center hub cap
      const capGrad = ctx.createRadialGradient(-3, -3, 1, 0, 0, 12);
      capGrad.addColorStop(0, '#ffffff');
      capGrad.addColorStop(0.65, '#cbd5e1');
      capGrad.addColorStop(1, '#64748b');
      ctx.fillStyle = capGrad;
      ctx.beginPath();
      ctx.arc(0, 0, 11.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 9. Subtle Curved Instrument Glass Glare
      const glassGrad = ctx.createLinearGradient(cx - r, cy - r, cx + r * 0.4, cy + r * 0.3);
      glassGrad.addColorStop(0, 'rgba(255, 255, 255, 0.12)');
      glassGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.02)');
      glassGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = glassGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, r - 1, 0, Math.PI * 2);
      ctx.fill();
    }

    _updateCockpitDisplays(timeSec, groundY) {
      if (!this.heli || !this.heli.cockpitGpsCtx || !this.heli.cockpitFuelCtx) return;
      if (this.cameraMode !== 1 && this._cockpitDisplaysInit) return;
      this._cockpitDisplaysInit = true;

      // 1. LEFT PORTRAIT MFD: Live Rotating Topographic GPS Moving Map
      const gCtx = this.heli.cockpitGpsCtx;
      const gw = 256;
      const gh = 320;
      gCtx.fillStyle = '#050a14';
      gCtx.fillRect(0, 0, gw, gh);

      // Top tactical navigation header
      gCtx.fillStyle = '#0c1829';
      gCtx.fillRect(0, 0, gw, 26);
      gCtx.strokeStyle = '#1e3a5f';
      gCtx.lineWidth = 1.5;
      gCtx.beginPath();
      gCtx.moveTo(0, 26);
      gCtx.lineTo(gw, 26);
      gCtx.stroke();

      const hdgTxt = this.elGpsHdg ? this.elGpsHdg.textContent : '000°';
      const altTxt = this.elGpsAlt ? this.elGpsAlt.textContent : 'ALT 0m';
      const spdTxt = this.elGpsSpd ? this.elGpsSpd.textContent : '0 KT';
      gCtx.font = 'bold 12px monospace';
      gCtx.fillStyle = '#38bdf8';
      gCtx.fillText('TAC MAP', 8, 17);
      gCtx.fillStyle = '#4ade80';
      gCtx.fillText(`${hdgTxt} · ${altTxt}`, 88, 17);

      // Inlay the live rotating topographic GPS canvas right into the portrait MFD!
      if (this.elGpsCanvas) {
        gCtx.drawImage(this.elGpsCanvas, 6, 32, 244, 246);
        gCtx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
        gCtx.lineWidth = 1.5;
        gCtx.strokeRect(6, 32, 244, 246);
      }

      // Bottom waypoint & softkey bar
      const distTxt = this.elGpsDist ? this.elGpsDist.textContent : '---';
      gCtx.fillStyle = '#0b1422';
      gCtx.fillRect(0, 282, gw, 38);
      gCtx.font = 'bold 11px monospace';
      gCtx.fillStyle = '#fbbf24';
      gCtx.fillText(`TGT ${distTxt}`, 10, 297);
      gCtx.fillStyle = '#94a3b8';
      gCtx.fillText(`SPD ${spdTxt}`, 170, 297);
      gCtx.fillStyle = '#64748b';
      gCtx.font = 'bold 10px monospace';
      ['MAP', 'RTE', 'ZOM', 'TRK', 'DAT'].forEach((lbl, i) => {
        gCtx.fillStyle = i === 0 ? '#4ade80' : '#94a3b8';
        gCtx.fillText(lbl, 14 + i * 48, 314);
      });
      this.heli.cockpitGpsTex.needsUpdate = true;

      // 2. RIGHT PORTRAIT MFD: Live Artificial Horizon (Top) + Inlaid Fuel Qty Gauge (Bottom)
      const fCtx = this.heli.cockpitFuelCtx;
      const isLow = this.heli.fuel <= this._lowFuelPct() && !this.isRefueling;
      const flashOn = isLow && Math.sin(timeSec * 12) > 0;

      fCtx.fillStyle = flashOn ? '#2a0808' : '#060a12';
      fCtx.fillRect(0, 0, gw, gh);

      // Header bar
      fCtx.fillStyle = flashOn ? '#450a0a' : '#0c1829';
      fCtx.fillRect(0, 0, gw, 24);
      fCtx.font = 'bold 12px monospace';
      fCtx.fillStyle = flashOn ? '#fca5a5' : '#38bdf8';
      fCtx.fillText('PFD / FUEL SYS', 8, 16);
      fCtx.fillStyle = this.isRefueling ? '#38bdf8' : isLow ? '#ef4444' : '#4ade80';
      fCtx.fillText(
        this.isRefueling ? 'REFUELING' : isLow ? 'LOW FUEL!' : 'NORM',
        166,
        16
      );

      // Top Half: Live Artificial Horizon / Attitude Ball (matches reference right MFD!)
      const attX = 128;
      const attY = 86;
      const attR = 54;
      const euler = new THREE.Euler().setFromQuaternion(this.heli.quaternion, 'YXZ');
      const pitchPx = THREE.MathUtils.clamp(euler.x * 80, -40, 40);
      const rollRad = -euler.z;

      fCtx.save();
      fCtx.beginPath();
      fCtx.arc(attX, attY, attR, 0, Math.PI * 2);
      fCtx.clip();

      fCtx.translate(attX, attY);
      fCtx.rotate(rollRad);

      // Sky & Ground hemispheres
      fCtx.fillStyle = '#0ea5e9';
      fCtx.fillRect(-attR - 20, -attR - 40, (attR + 20) * 2, attR + 40 + pitchPx);
      fCtx.fillStyle = '#92400e';
      fCtx.fillRect(-attR - 20, pitchPx, (attR + 20) * 2, attR + 50);

      // Horizon line & pitch ladder
      fCtx.strokeStyle = '#ffffff';
      fCtx.lineWidth = 2;
      fCtx.beginPath();
      fCtx.moveTo(-attR, pitchPx);
      fCtx.lineTo(attR, pitchPx);
      fCtx.stroke();

      fCtx.lineWidth = 1.2;
      [-24, -12, 12, 24].forEach((py) => {
        const wTick = Math.abs(py) === 24 ? 18 : 10;
        fCtx.beginPath();
        fCtx.moveTo(-wTick, pitchPx + py);
        fCtx.lineTo(wTick, pitchPx + py);
        fCtx.stroke();
      });
      fCtx.restore();

      // Attitude bezel ring & fixed aircraft wings symbol
      fCtx.strokeStyle = '#64748b';
      fCtx.lineWidth = 2;
      fCtx.beginPath();
      fCtx.arc(attX, attY, attR, 0, Math.PI * 2);
      fCtx.stroke();

      fCtx.strokeStyle = '#facc15';
      fCtx.lineWidth = 2.5;
      fCtx.beginPath();
      fCtx.moveTo(attX - 24, attY);
      fCtx.lineTo(attX - 8, attY);
      fCtx.lineTo(attX - 8, attY + 5);
      fCtx.moveTo(attX + 24, attY);
      fCtx.lineTo(attX + 8, attY);
      fCtx.lineTo(attX + 8, attY + 5);
      fCtx.stroke();
      fCtx.fillStyle = '#facc15';
      fCtx.fillRect(attX - 2, attY - 2, 4, 4);

      // Flanking micro vertical tapes (RPM left, COLL right)
      const drawMiniTape = (tx, label, frac, col) => {
        fCtx.fillStyle = '#0f172a';
        fCtx.fillRect(tx, 34, 16, 102);
        fCtx.strokeStyle = '#334155';
        fCtx.lineWidth = 1;
        fCtx.strokeRect(tx, 34, 16, 102);
        const hBar = Math.round(THREE.MathUtils.clamp(frac, 0, 1) * 98);
        fCtx.fillStyle = col;
        fCtx.fillRect(tx + 2, 134 - hBar, 12, hBar);
        fCtx.fillStyle = '#cbd5e1';
        fCtx.font = 'bold 9px monospace';
        fCtx.fillText(label, tx - 2, 148);
      };
      drawMiniTape(16, 'RPM', this.heli.rotorRpm, '#4ade80');
      drawMiniTape(224, 'COL', this.heli.collective, '#38bdf8');

      // Divider between Attitude & Inlaid Fuel Gauge
      fCtx.strokeStyle = '#1e293b';
      fCtx.lineWidth = 1.5;
      fCtx.beginPath();
      fCtx.moveTo(10, 154);
      fCtx.lineTo(gw - 10, 154);
      fCtx.stroke();

      // Bottom Half: Live Inlaid Round Fuel Quantity Gauge!
      if (this.fuelCanvas) {
        const dialSize = 138;
        const dx = (gw - dialSize) * 0.5;
        const dy = 158;
        fCtx.drawImage(this.fuelCanvas, dx, dy, dialSize, dialSize);
        fCtx.strokeStyle = flashOn ? '#ef4444' : this.isRefueling ? '#38bdf8' : '#475569';
        fCtx.lineWidth = 2.5;
        fCtx.beginPath();
        fCtx.arc(gw * 0.5, dy + dialSize * 0.5, dialSize * 0.5 - 1, 0, Math.PI * 2);
        fCtx.stroke();
      }

      // Flanking Fuel digital readouts (GAL left, % right)
      const gals = (this.heli.fuel / 100) * 75;
      fCtx.font = 'bold 11px monospace';
      fCtx.fillStyle = '#94a3b8';
      fCtx.fillText('GAL', 12, 212);
      fCtx.fillStyle = isLow ? '#f87171' : '#4ade80';
      fCtx.font = 'bold 14px monospace';
      fCtx.fillText(gals.toFixed(0), 12, 229);

      fCtx.font = 'bold 11px monospace';
      fCtx.fillStyle = '#94a3b8';
      fCtx.fillText('PCT', 216, 212);
      fCtx.fillStyle = this.isRefueling ? '#38bdf8' : isLow ? '#f87171' : '#4ade80';
      fCtx.font = 'bold 14px monospace';
      fCtx.fillText(`${Math.round(this.heli.fuel)}%`, 208, 229);

      // Bottom softkey labels
      fCtx.fillStyle = '#0b1422';
      fCtx.fillRect(0, 300, gw, 20);
      fCtx.font = 'bold 10px monospace';
      ['ENG', 'FUEL', 'SYS', 'CHK', 'MSG'].forEach((lbl, i) => {
        fCtx.fillStyle = i === 1 ? '#4ade80' : '#94a3b8';
        fCtx.fillText(lbl, 12 + i * 49, 314);
      });
      this.heli.cockpitFuelTex.needsUpdate = true;
    }

    // =========================================================================
    // Interactive First-Tree Flight Tutorial (10 Guided Steps + Replay/Skip)
    // =========================================================================
    _startTutorial(skipModePrompt = false) {
      if (!skipModePrompt && !this._tutorialModeChosenThisRun && !(this.career && this.career.flightModeSetupDone)) {
        const fmModal = document.getElementById('flight-mode-modal');
        if (fmModal) {
          this.flightModeModalOpen = true;
          fmModal.classList.remove('hidden');
          if (document.pointerLockElement) {
            try { document.exitPointerLock(); } catch (_) {}
          }
          return;
        }
      }
      this.flightModeModalOpen = false;
      if (this.heli && this.heli.ropeGroup) this.heli.ropeGroup.visible = true;
      this.tutorialPending = false;
      this.tutorialActive = true;
      this.tutorialModalOpen = false;
      this.tutPitchAccum = 0;
      this.tutRollAccum = 0;
      this.tutYawAccum = 0;
      this.tutTreeDropped = false;
      this.tutDropDelay = 0;
      this.tutRefuelDone = false;

      // Instant Replay System (12-Second Rolling Ring Buffer + 3 Cinematic Cameras + 0.5x Slow-Mo)
      this.REPLAY_MAX_SEC = 12.0;
      this.REPLAY_SAMPLE_DT = 1 / 30;
      this.replayFrames = [];
      this.replayRecordAccum = 0;
      this.replayRecordClock = 0;
      this.replayActive = false;
      this.replayTime = 0;
      this.replayDuration = 0;
      this.replayCamIdx = 0; // 0: Fuel Tech POV, 1: Tail Boom, 2: Tripod (12m), 3: Gameplay Cam, 4: Free Drone
      this.replaySlowMo = false;
      this.replayPaused = false;
      this.replayHudHidden = false;
      this.replaySimTime = 0;
      this.replayTripodPos = new THREE.Vector3();
      this.dronePos = new THREE.Vector3();
      this.droneYaw = 0;
      this.dronePitch = -0.18;
      this.replayScrubbing = false;
      this.replaySlungMeshes = null;
      this.replayFallingPool = [];
      this.npcCamFov = 58;
      this.npcCamLook = new THREE.Vector3();
      this.npcLastDropPos = new THREE.Vector3();
      this.npcDropLinger = 0;
      this._liveBackup = null;
      this._rPosA = new THREE.Vector3();
      this._rPosB = new THREE.Vector3();
      this._rQuatA = new THREE.Quaternion();
      this._rQuatB = new THREE.Quaternion();
      this._rHookA = new THREE.Vector3();
      this._rHookB = new THREE.Vector3();
      this._rCamPos = new THREE.Vector3();
      this._rCamLook = new THREE.Vector3();
      this._rCamUp = new THREE.Vector3();
      if (this.elTutModal) this.elTutModal.classList.add('hidden');
      if (this.elTutPopup) this.elTutPopup.classList.add('hidden');
      if (this.elTutBanner) this.elTutBanner.classList.add('hidden');
      this.tutorialFrozen = false;
      this._assignBackOfFarmTutorialTree();
      this._startIntroCutscene();
    }

    _playRadioTransmission(clipKey, captionText, onEnded, onStart, speaker = 'FLIGHT CONTROLLER') {
      // Never cut off an active radio clip: queue any incoming transmission to fire right after!
      if (this._radioPlaying) {
        if (this._radioCurrentClip === clipKey) return;
        if (this._radioQueue.some((item) => item.clipKey === clipKey)) return;
        this._radioQueue.push({ clipKey, captionText, onEnded, onStart, speaker });
        return;
      }
      this._startRadioTransmissionNow(clipKey, captionText, onEnded, onStart, speaker);
    }

    _formatCaptionHtml(rawText) {
      const esc = String(rawText || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
      if (!this.gpConnected || !this.gamepadEnabled) return esc;
      const rb = (this.gpBinds && this.gpBinds.regular) || DEFAULT_GAMEPAD_BINDS.regular;
      const cAx = rb.collAxis && rb.collAxis.index >= 0 ? rb.collAxis : null;
      const yAx = rb.yawAxis && rb.yawAxis.index >= 0 ? rb.yawAxis : null;
      const iCollUp = cAx ? `${renderXboxIconHtml(cAx)} up` : renderXboxIconHtml(rb.collUp);
      const iCollDn = cAx ? `${renderXboxIconHtml(cAx)} down` : renderXboxIconHtml(rb.collDown);
      const iYaw = yAx ? renderXboxIconHtml(yAx) : `${renderXboxIconHtml(rb.yawLeft)} and ${renderXboxIconHtml(rb.yawRight)}`;
      const iRope = renderXboxIconHtml(rb.ropeDrop);
      const iStick = '<span class="xb-icon xb-stick">LS</span>';
      return esc
        .replace(/\bthe Shift key\b/gi, iCollUp)
        .replace(/\bShift key\b/gi, iCollUp)
        .replace(/\byour Control key\b/gi, iCollDn)
        .replace(/\bControl key\b/gi, iCollDn)
        .replace(/\byour W, A, S, and D keys\b/gi, iStick)
        .replace(/\bW, A, S, and D keys\b/gi, iStick)
        .replace(/\byour Q and E keys\b/gi, iYaw)
        .replace(/\bQ and E keys\b/gi, iYaw)
        .replace(/\bthe Spacebar\b/gi, iRope)
        .replace(/\bSpacebar\b/gi, iRope)
        .replace(/\bSPACE\b/g, iRope);
    }

    _refreshRadioCaptionDisplay() {
      if (this.elRadioCapText && this._radioRawCaption) {
        this.elRadioCapText.innerHTML = this._formatCaptionHtml(this._radioRawCaption);
      }
      if (this.elRadioCapSkip) {
        this.elRadioCapSkip.innerHTML = (this.gpConnected && this.gamepadEnabled)
          ? '<span class="xb-icon xb-b">B</span> Skip'
          : 'Skip Tutorial <kbd>K</kbd>';
      }
    }

    _startRadioTransmissionNow(clipKey, captionText, onEnded, onStart, speaker = 'FLIGHT CONTROLLER') {
      if (this._radioCapHideTimer) {
        clearTimeout(this._radioCapHideTimer);
        this._radioCapHideTimer = null;
      }
      if (this._radioNextTimer) {
        clearTimeout(this._radioNextTimer);
        this._radioNextTimer = null;
      }
      const token = ++this._radioCapToken;
      this._radioPlaying = true;
      this._radioCurrentClip = clipKey;
      this._radioRawCaption = captionText || '';

      if (typeof onStart === 'function') onStart();
      if (this.elRadioCapChan) this.elRadioCapChan.textContent = `VHF 122.80 · ${speaker || 'FLIGHT CONTROLLER'}`;
      this._refreshRadioCaptionDisplay();
      const isTutClip = [
        'welcome',
        'takeoff',
        'pitch_roll',
        'yaw',
        'gps_zoom',
        'lower_rope',
        'pickup_tree',
        'swing_drop',
        'fuel_demo'
      ].includes(clipKey);
      if (this.elRadioCapSkip) {
        this.elRadioCapSkip.classList.toggle('hidden', !isTutClip);
      }
      if (this.elRadioCapBox) {
        this.elRadioCapBox.classList.remove('hidden', 'idle');
      }
      this.audio.playRadioVoice(clipKey, () => {
        if (token !== this._radioCapToken) return;
        this._radioPlaying = false;
        this._radioCurrentClip = null;
        if (typeof onEnded === 'function') onEnded();

        if (this._radioQueue.length > 0) {
          const next = this._radioQueue.shift();
          this._radioNextTimer = setTimeout(() => {
            if (token !== this._radioCapToken) return;
            this._startRadioTransmissionNow(
              next.clipKey,
              next.captionText,
              next.onEnded,
              next.onStart,
              next.speaker
            );
          }, 420);
          return;
        }

        if (this.elRadioCapBox) this.elRadioCapBox.classList.add('idle');
        this._radioCapHideTimer = setTimeout(() => {
          if (token !== this._radioCapToken) return;
          if (this.elRadioCapBox) this.elRadioCapBox.classList.add('hidden');
        }, 2200);
      });
    }

    _hideRadioCaption() {
      this._radioCapToken++;
      this._radioPlaying = false;
      this._radioCurrentClip = null;
      this._radioQueue = [];
      if (this._radioCapHideTimer) {
        clearTimeout(this._radioCapHideTimer);
        this._radioCapHideTimer = null;
      }
      if (this._radioNextTimer) {
        clearTimeout(this._radioNextTimer);
        this._radioNextTimer = null;
      }
      if (this.audio && this.audio.stopRadioVoice) this.audio.stopRadioVoice();
      if (this.elRadioCapBox) this.elRadioCapBox.classList.add('hidden');
    }

    _skipActiveIntroCutscene(fromHostSignal = false) {
      if (!this.introCutsceneActive || !this.introCutsceneKind) return;
      const inMp = Boolean(this.mp && this.mp.active);
      if (inMp && !fromHostSignal && this.mp.role !== 'host') {
        if (this._showDropToast) this._showDropToast('ONLY THE HOST CAN SKIP INTRO CUTSCENES', 'inner');
        return;
      }
      if (inMp && !fromHostSignal && this.mp.role === 'host' && typeof this.mp.sendSkipIntroCutscene === 'function') {
        this.mp.sendSkipIntroCutscene();
      }
      if (this._introCutsceneTimer) {
        clearTimeout(this._introCutsceneTimer);
        this._introCutsceneTimer = null;
      }
      this.introCutsceneActive = false;
      this.introCutsceneKind = null;
      this.lastTime = performance.now();
      this._hideRadioCaption();
      if (!this.cowDartsMode && this.elMfdWrap) this.elMfdWrap.classList.remove('hidden');
      this._relockCameraIfEnabled();
    }

    _startMpIntroCutscene(kind, radioId, caption, doneToast) {
      this.introCutsceneActive = true;
      this.introCutsceneKind = kind;
      this.introCutsceneTime = 0;
      if (this.heli && this.heli.cockpit) this.heli.cockpit.forceRestore();
      if (this.elMfdWrap) this.elMfdWrap.classList.add('hidden');
      if (this.elCamHint) this.elCamHint.classList.add('hidden');

      this._playRadioTransmission(
        radioId,
        caption,
        () => {
          if (!this.introCutsceneActive || this.introCutsceneKind !== kind) return;
          if (this._introCutsceneTimer) clearTimeout(this._introCutsceneTimer);
          this._introCutsceneTimer = setTimeout(() => {
            this._introCutsceneTimer = null;
            if (!this.introCutsceneActive || this.introCutsceneKind !== kind) return;
            this.introCutsceneActive = false;
            this.introCutsceneKind = null;
            this.lastTime = performance.now();
            if (!this.cowDartsMode && this.elMfdWrap) this.elMfdWrap.classList.remove('hidden');
            this._relockCameraIfEnabled();
            if (doneToast && this._showDropToast) this._showDropToast(doneToast, 'bullseye');
          }, 350);
        },
        null,
        'FLIGHT CONTROLLER'
      );
    }

    _startIntroCutscene() {
      this.introCutsceneActive = true;
      this.introCutsceneTime = 0;
      if (this.heli && this.heli.cockpit) this.heli.cockpit.forceRestore();
      // Temporarily hide corner HUD during the cinematic intro drone footage
      if (this.elScoreWrap) this.elScoreWrap.classList.add('hidden');
      if (this.elMfdWrap) this.elMfdWrap.classList.add('hidden');
      if (this.elFuelWrap) this.elFuelWrap.classList.add('hidden');
      if (this.elCamHint) this.elCamHint.classList.add('hidden');

      const welcomeCaption =
        "Welcome to the company, pilot. Let's get you sorted out with some basic controls to get you started.";
      this._playRadioTransmission('welcome', welcomeCaption, () => {
        if (!this.introCutsceneActive || this.introCutsceneKind) return;
        if (this._introCutsceneTimer) clearTimeout(this._introCutsceneTimer);
        this._introCutsceneTimer = setTimeout(() => {
          this._introCutsceneTimer = null;
          if (!this.introCutsceneActive || this.introCutsceneKind) return;
          this._finishIntroCutscene();
        }, 450);
      });
    }

    _finishIntroCutscene() {
      this.introCutsceneActive = false;
      this.lastTime = performance.now();
      if (this.elScoreWrap) this.elScoreWrap.classList.remove('hidden');
      if (this.elMfdWrap) this.elMfdWrap.classList.remove('hidden');
      if (this.elFuelWrap) this.elFuelWrap.classList.remove('hidden');
      if (this.cameraEnabledOnce) {
        this._relockCameraIfEnabled();
      } else if (this.elCamHint && document.pointerLockElement !== this.canvas && !this.gpConnected) {
        this.elCamHint.classList.remove('hidden');
      }
      this._syncKidModeUi();
      // Immediately start live gameplay controls briefing over the radio!
      this._setTutorialStep('takeoff');
    }

    _updateIntroCutscene(dt, timeSec) {
      this.introCutsceneTime += dt;
      const t = this.introCutsceneTime;
      const dayProgress = this.dayElapsed / this.DAY_DURATION_SEC;

      // Keep helicopter idling on the helipad & world alive during intro drone sweep
      const groundY = this._getGroundSurfaceHeight(this.heli.position.x, this.heli.position.z);
      if (!this.introCutsceneKind) {
        this.world.update(dt, timeSec, this.heli.position, dayProgress);
        this.heli.updateVisuals(dt * 0.45, timeSec, groundY, groundY, this.world.lowLightFactor);
        this.audio.updateRotor(true, 0.14, false, false);
      }

      this.camera.fov = 56;
      this.camera.near = 0.25;
      this.camera.updateProjectionMatrix();
      this.camera.up.set(0, 1, 0);

      // 0. Tree Thief Opening Map Cutscene: Shot 1 = Orchard & Single Target Tree -> Shot 2 = Yellow Logging Truck -> Shot 3 = Multiplayer Helipad Lineup!
      if (this.introCutsceneKind === 'tree_thief') {
        this.world.update(dt, timeSec, this.camera.position, dayProgress);
        this.heli.updateVisuals(dt * 0.45, timeSec, groundY, groundY, this.world.lowLightFactor);
        this.audio.updateRotor(true, 0.14, false, false);
        if (this.mp && this.mp.remoteVisuals) {
          for (const vis of this.mp.remoteVisuals.values()) {
            if (vis && vis.update) vis.update(dt);
          }
        }

        const treePos = (this.selectedTree && this.selectedTree.position) || new THREE.Vector3(190, 8, 0);
        if (t < 6.8) {
          // Shot 1: High sweeping aerial overview of the orchard closing in on the single glowing tree
          const p = Math.min(1, t / 6.8);
          const ang = -0.9 + p * 1.15;
          const dist = 110 - p * 68;
          const cx = treePos.x + Math.cos(ang) * dist;
          const cz = treePos.z + Math.sin(ang) * dist;
          const cy = Math.max(getTerrainHeight(cx, cz) + 14, treePos.y + 44 - p * 24);
          this.camera.position.set(cx, cy, cz);
          this.camera.lookAt(treePos.x, treePos.y + 4.0, treePos.z);
        } else if (t < 13.5) {
          // Shot 2: Sweeping orbit around the yellow logging truck drop zone
          const p = Math.min(1, (t - 6.8) / 6.7);
          const ang = 0.25 + p * 1.25;
          const dist = 42 - p * 10;
          const cx = TRUCK_DROP_POS.x + Math.cos(ang) * dist;
          const cz = TRUCK_DROP_POS.z + Math.sin(ang) * dist;
          const ty = getTerrainHeight(TRUCK_DROP_POS.x, TRUCK_DROP_POS.z);
          const cy = Math.max(getTerrainHeight(cx, cz) + 8, ty + 18 + Math.sin(p * Math.PI) * 6);
          this.camera.position.set(cx, cy, cz);
          this.camera.lookAt(TRUCK_DROP_POS.x, ty + 3.0, TRUCK_DROP_POS.z);
        } else {
          // Shot 3: Cinematic flyby across the multiplayer helipads settling in toward your helicopter!
          const p = Math.min(1, (t - 13.5) / 6.5);
          const hp = this.heli ? this.heli.position : new THREE.Vector3(10.5, 2, -2);
          const cx = THREE.MathUtils.lerp(42, hp.x - 16, p);
          const cz = THREE.MathUtils.lerp(46, hp.z - 6, p);
          const cy = THREE.MathUtils.lerp(24, hp.y + 8, p);
          this.camera.position.set(cx, cy, cz);
          this.camera.lookAt(hp.x, hp.y + 1.5, hp.z);
        }
        return;
      }

      // 0b. Cow Darts Opening Map Cutscene: Shot 1 = Giant Dartboard -> Shot 2 = Cow Pasture & Foul Line -> Shot 3 = Launch Pad!
      if (this.introCutsceneKind === 'cow_darts') {
        if (this.cowDarts && this.cowDarts.update) this.cowDarts.update(dt, timeSec);
        this.heli.updateVisuals(dt * 0.45, timeSec, groundY, groundY, 0);
        this.audio.updateRotor(true, 0.14, false, false);
        if (this.mp && this.mp.remoteVisuals) {
          for (const vis of this.mp.remoteVisuals.values()) {
            if (vis && vis.update) vis.update(dt);
          }
        }
        const padPos = (window.CowDartsArena && window.CowDartsArena.PAD_POS) || new THREE.Vector3(6000, 0.34, 220);
        const arenaX = padPos.x;
        const cowPos = (window.CowDartsArena && window.CowDartsArena.COW_PEN_POS) || new THREE.Vector3(arenaX, 0, 182);
        const boardPos = (window.CowDartsArena && window.CowDartsArena.BULLSEYE_POS) || new THREE.Vector3(arenaX, 0, -68);
        if (t < 5.0) {
          // Shot 1: Sweeping orbit directly over the Giant 5-Ring Dartboard Bullseye!
          const p = Math.min(1, t / 5.0);
          const ang = -0.65 + p * 1.25;
          const dist = 68 - p * 14;
          this.camera.position.set(boardPos.x + Math.cos(ang) * dist, 42 - p * 10, boardPos.z + Math.sin(ang) * dist);
          this.camera.lookAt(boardPos.x, 1.0, boardPos.z);
        } else if (t < 9.5) {
          // Shot 2: Sweeping aerial flight down the Cow Darts corridor & NFZ foul line toward the Cow Pickup Pen!
          const p = Math.min(1, (t - 5.0) / 4.5);
          const cz = THREE.MathUtils.lerp(boardPos.z + 45, cowPos.z + 18, p);
          const cx = arenaX + THREE.MathUtils.lerp(-28, 22, p);
          const cy = THREE.MathUtils.lerp(28, 13, p);
          this.camera.position.set(cx, cy, cz);
          this.camera.lookAt(cowPos.x, 2.5, cowPos.z - 15 * (1 - p));
        } else {
          // Shot 3: Framing the Cow Pen and pulling back smoothly behind the Launch Helipad!
          const p = Math.min(1, (t - 9.5) / 5.0);
          this.camera.position.set(
            THREE.MathUtils.lerp(arenaX + 22, padPos.x, p),
            THREE.MathUtils.lerp(13, padPos.y + 9.0, p),
            THREE.MathUtils.lerp(cowPos.z + 18, padPos.z + 20, p)
          );
          this.camera.lookAt(padPos.x, padPos.y + 2.2, cowPos.z);
        }
        return;
      }

      // 0c. Team Harvest & Timber Rush Opening Map Cutscene: Shot 1 = Orchard Panorama -> Shot 2 = Logging Truck -> Shot 3 = Helipad Lineup!
      if (this.introCutsceneKind === 'team_harvest' || this.introCutsceneKind === 'timber_rush') {
        this.world.update(dt, timeSec, this.camera.position, dayProgress);
        this.heli.updateVisuals(dt * 0.45, timeSec, groundY, groundY, this.world.lowLightFactor);
        this.audio.updateRotor(true, 0.14, false, false);
        if (this.mp && this.mp.remoteVisuals) {
          for (const vis of this.mp.remoteVisuals.values()) {
            if (vis && vis.update) vis.update(dt);
          }
        }
        const totalDur = this.introCutsceneKind === 'timber_rush' ? 11.2 : 15.0;
        const s1End = totalDur * 0.36;
        const s2End = totalDur * 0.70;
        if (t < s1End) {
          const p = Math.min(1, t / s1End);
          const cx = THREE.MathUtils.lerp(60, 185, p);
          const cz = THREE.MathUtils.lerp(-110, 65, p);
          const cy = Math.max(getTerrainHeight(cx, cz) + 26, 48 - p * 10);
          this.camera.position.set(cx, cy, cz);
          this.camera.lookAt(145, 10, 0);
        } else if (t < s2End) {
          const p = Math.min(1, (t - s1End) / (s2End - s1End));
          const ang = -0.4 + p * 1.3;
          const dist = 42 - p * 10;
          const cx = TRUCK_DROP_POS.x + Math.cos(ang) * dist;
          const cz = TRUCK_DROP_POS.z + Math.sin(ang) * dist;
          const ty = getTerrainHeight(TRUCK_DROP_POS.x, TRUCK_DROP_POS.z);
          this.camera.position.set(cx, Math.max(getTerrainHeight(cx, cz) + 8, ty + 18), cz);
          this.camera.lookAt(TRUCK_DROP_POS.x, ty + 3.0, TRUCK_DROP_POS.z);
        } else {
          const p = Math.min(1, (t - s2End) / (totalDur - s2End));
          const hp = this.heli ? this.heli.position : new THREE.Vector3(10.5, 2, -2);
          this.camera.position.set(THREE.MathUtils.lerp(42, hp.x - 16, p), THREE.MathUtils.lerp(24, hp.y + 8, p), THREE.MathUtils.lerp(44, hp.z - 6, p));
          this.camera.lookAt(hp.x, hp.y + 1.5, hp.z);
        }
        return;
      }

      // 0d. Musical Helipads Opening Arena Cutscene: Shot 1 = 2x Arena & Massive NFZ Cylinder -> Shot 2 = Inner Ring of Landing Pads -> Shot 3 = Outer Start Ring & Your Heli!
      if (this.introCutsceneKind === 'musical_pads') {
        this.world.update(dt, timeSec, this.camera.position, dayProgress);
        if (this.musicalPads && this.musicalPads.update) this.musicalPads.update(dt, timeSec);
        this.heli.updateVisuals(dt * 0.45, timeSec, groundY, groundY, this.world.lowLightFactor);
        this.audio.updateRotor(true, 0.14, false, false);
        if (this.mp && this.mp.remoteVisuals) {
          for (const vis of this.mp.remoteVisuals.values()) {
            if (vis && vis.update) vis.update(dt);
          }
        }
        const cfg = (window.MusicalPadsArena && window.MusicalPadsArena.CONFIG) || {
          x: 260,
          z: 0,
          y: 3.5,
          nfzRadius: 128,
          startRingRadius: 184
        };
        if (t < 7.5) {
          // Shot 1: High sweeping aerial panorama of the 2x Musical Helipads Arena & massive 128m red NFZ cylinder
          const p = Math.min(1, t / 7.5);
          const ang = -0.85 + p * 1.1;
          const dist = 255 - p * 35;
          const cx = cfg.x + Math.cos(ang) * dist;
          const cz = cfg.z + Math.sin(ang) * dist;
          const cy = cfg.y + 112 - p * 26;
          this.camera.position.set(cx, cy, cz);
          this.camera.lookAt(cfg.x, cfg.y + 10, cfg.z);
        } else if (t < 15.0) {
          // Shot 2: Dramatic orbit inside the NFZ showcasing the glowing ring of inner landing pads
          const p = Math.min(1, (t - 7.5) / 7.5);
          const ang = 0.25 + p * 1.55;
          const dist = 104 - p * 16;
          const cx = cfg.x + Math.cos(ang) * dist;
          const cz = cfg.z + Math.sin(ang) * dist;
          const cy = cfg.y + 38 - p * 10;
          this.camera.position.set(cx, cy, cz);
          this.camera.lookAt(cfg.x, cfg.y + 3.0, cfg.z);
        } else {
          // Shot 3: Sweeping flyby along the outer starting ring settling behind your helicopter facing inward
          const p = Math.min(1, (t - 15.0) / 7.5);
          const hp = this.heli ? this.heli.position : new THREE.Vector3(cfg.x + cfg.startRingRadius, cfg.y + 1.6, cfg.z);
          const outDx = hp.x - cfg.x;
          const outDz = hp.z - cfg.z;
          const outLen = Math.hypot(outDx, outDz) || 1;
          const nx = outDx / outLen;
          const nz = outDz / outLen;
          // Tangent vector for sweeping lateral arrival
          const tx = -nz;
          const tz = nx;
          const startX = hp.x + nx * 38 + tx * 68;
          const startZ = hp.z + nz * 38 + tz * 68;
          const endX = hp.x + nx * 18;
          const endZ = hp.z + nz * 18;
          this.camera.position.set(
            THREE.MathUtils.lerp(startX, endX, p),
            THREE.MathUtils.lerp(hp.y + 30, hp.y + 8.5, p),
            THREE.MathUtils.lerp(startZ, endZ, p)
          );
          this.camera.lookAt(
            THREE.MathUtils.lerp(cfg.x, hp.x - nx * 12, p),
            hp.y + 2.2,
            THREE.MathUtils.lerp(cfg.z, hp.z - nz * 12, p)
          );
        }
        return;
      }

      // 0e. Tower Stack Opening Arena Cutscene: Shot 1 = Row of Stacking Pads & 35m Height Rulers -> Shot 2 = Cargo Staging Crates -> Shot 3 = Your Helicopter Lane!
      if (this.introCutsceneKind === 'tower_stack') {
        this.world.update(dt, timeSec, this.camera.position, dayProgress);
        if (this.towerStack && this.towerStack.update) this.towerStack.update(dt);
        this.heli.updateVisuals(dt * 0.45, timeSec, groundY, groundY, this.world.lowLightFactor);
        this.audio.updateRotor(true, 0.14, false, false);
        if (this.mp && this.mp.remoteVisuals) {
          for (const vis of this.mp.remoteVisuals.values()) {
            if (vis && vis.update) vis.update(dt);
          }
        }
        const pads = (this.towerStack && this.towerStack.pads) || [];
        const focusPad = pads[0] || { x: 88, z: -54, surfaceY: 3.5, stageX: 62, stageZ: -54, stageY: 3.0 };
        const centerZ = pads.length > 1 ? 0 : focusPad.z;
        if (t < 5.5) {
          // Shot 1: Sweeping aerial panorama down the Tower Stack plinths & tall vertical height rulers
          const p = Math.min(1, t / 5.5);
          const cx = THREE.MathUtils.lerp(138, 122, p);
          const cz = THREE.MathUtils.lerp(centerZ - 72, centerZ + 62, p);
          const cy = Math.max(getTerrainHeight(cx, cz) + 22, focusPad.surfaceY + 38 - p * 8);
          this.camera.position.set(cx, cy, cz);
          this.camera.lookAt(88, focusPad.surfaceY + 12, centerZ);
        } else if (t < 11.0) {
          // Shot 2: Low cinematic glide over the Cargo Staging Decks & glowing green crate pickup zones
          const p = Math.min(1, (t - 5.5) / 5.5);
          const cx = THREE.MathUtils.lerp(48, 72, p);
          const cz = THREE.MathUtils.lerp(focusPad.stageZ + 38, focusPad.stageZ - 14, p);
          const cy = Math.max(getTerrainHeight(cx, cz) + 8, focusPad.stageY + 14 - p * 3);
          this.camera.position.set(cx, cy, cz);
          this.camera.lookAt(75, focusPad.surfaceY + 2.5, focusPad.z);
        } else {
          // Shot 3: Sweeping arrival behind your helicopter looking straight down your staging & stacking lane!
          const p = Math.min(1, (t - 11.0) / 5.5);
          const hp = this.heli ? this.heli.position : new THREE.Vector3(48, 3.5, focusPad.z);
          this.camera.position.set(
            THREE.MathUtils.lerp(hp.x - 34, hp.x - 16, p),
            THREE.MathUtils.lerp(hp.y + 22, hp.y + 7.5, p),
            THREE.MathUtils.lerp(hp.z + 28, hp.z, p)
          );
          this.camera.lookAt(88, focusPad.surfaceY + 3.0, hp.z);
        }
        return;
      }

      // 0f. Obstacle Course (Race & Time Trial) Opening Cutscene: Shot 1 = FPV Spline Flythrough Through Glowing Rings -> Shot 2 = Aerial Course Panorama -> Shot 3 = Launch Pad!
      if (this.introCutsceneKind === 'course_race' || this.introCutsceneKind === 'course_time_trial') {
        this.world.update(dt, timeSec, this.camera.position, dayProgress);
        if (this.course && this.course.update) this.course.update(dt, timeSec);
        this.heli.updateVisuals(dt * 0.45, timeSec, groundY, groundY, this.world.lowLightFactor);
        this.audio.updateRotor(true, 0.14, false, false);
        if (this.mp && this.mp.remoteVisuals) {
          for (const vis of this.mp.remoteVisuals.values()) {
            if (vis && vis.update) vis.update(dt);
          }
        }
        const totalDur = this.introCutsceneKind === 'course_race' ? 9.0 : 11.5;
        const s1End = totalDur * 0.56;
        const s2End = totalDur * 0.82;
        const curve = this.course && this.course.curve;
        const firstGate = this.course && this.course.gates && this.course.gates[0];
        if (t < s1End && curve) {
          // Shot 1: High-speed FPV drone flythrough right along the glowing ribbon & through the obstacle rings!
          const p = Math.min(1, t / s1End);
          const u = (0.02 + p * 0.72) % 1;
          const uLook = (u + 0.055) % 1;
          const pt = curve.getPointAt(u);
          const lookPt = curve.getPointAt(uLook);
          const camY = Math.max(getTerrainHeight(pt.x, pt.z) + 5.0, pt.y + 3.2);
          this.camera.position.set(pt.x, camY, pt.z);
          this.camera.lookAt(lookPt.x, lookPt.y + 0.5, lookPt.z);
        } else if (t < s2End) {
          // Shot 2: Sweeping high aerial panorama showcasing the entire ribbon loop & climbing spiral tower
          const p = Math.min(1, (t - s1End) / (s2End - s1End));
          const ang = -0.6 + p * 0.95;
          const dist = 165 - p * 25;
          const cx = 140 + Math.cos(ang) * dist;
          const cz = 0 + Math.sin(ang) * dist;
          const cy = Math.max(getTerrainHeight(cx, cz) + 34, 72 - p * 12);
          this.camera.position.set(cx, cy, cz);
          this.camera.lookAt(140, 14, 0);
        } else {
          // Shot 3: Sweeping dive settling cleanly behind your helicopter on the start pad facing Gate 1!
          const p = Math.min(1, (t - s2End) / (totalDur - s2End));
          const hp = this.heli ? this.heli.position : new THREE.Vector3(10.5, 2, -2);
          const lookTgt = firstGate ? firstGate.center : new THREE.Vector3(hp.x + 40, hp.y + 8, hp.z);
          this.camera.position.set(
            THREE.MathUtils.lerp(hp.x - 40, hp.x - 16, p),
            THREE.MathUtils.lerp(hp.y + 26, hp.y + 8.0, p),
            THREE.MathUtils.lerp(hp.z + 24, hp.z - 2, p)
          );
          this.camera.lookAt(
            THREE.MathUtils.lerp(hp.x + 12, lookTgt.x, p * 0.5),
            hp.y + 2.5,
            THREE.MathUtils.lerp(hp.z, lookTgt.z, p * 0.5)
          );
        }
        return;
      }

      // 0g. Crop Dusting MP (Team Crop Dust & Dust Devil) Opening Cutscene: Shot 1 = Valley Crop Fields -> Shot 2 = Low Row Pass -> Shot 3 = Helipad Lineup!
      if (this.introCutsceneKind === 'team_cropdust' || this.introCutsceneKind === 'dust_devil') {
        this.world.update(dt, timeSec, this.camera.position, dayProgress);
        if (this.world.updateCropDusting) this.world.updateCropDusting(dt, timeSec);
        this.heli.updateVisuals(dt * 0.45, timeSec, groundY, groundY, this.world.lowLightFactor);
        this.audio.updateRotor(true, 0.14, false, false);
        if (this.mp && this.mp.remoteVisuals) {
          for (const vis of this.mp.remoteVisuals.values()) {
            if (vis && vis.update) vis.update(dt);
          }
        }
        const totalDur = this.introCutsceneKind === 'dust_devil' ? 11.0 : 7.5;
        const s1End = totalDur * 0.42;
        const s2End = totalDur * 0.74;
        const fields = ((this.world && this.world.cropDustFields) || []).filter((f) => f.mine !== false);
        const f0 = fields[0] || { cx: 160, cz: 120 };
        const f1 = fields[Math.min(2, fields.length - 1)] || f0;
        if (t < s1End) {
          const p = Math.min(1, t / s1End);
          const ang = -0.8 + p * 0.95;
          const dist = 120 - p * 25;
          const cx = f0.cx + Math.cos(ang) * dist;
          const cz = f0.cz + Math.sin(ang) * dist;
          const cy = Math.max(getTerrainHeight(cx, cz) + 28, 46 - p * 10);
          this.camera.position.set(cx, cy, cz);
          this.camera.lookAt(f0.cx, getTerrainHeight(f0.cx, f0.cz) + 3, f0.cz);
        } else if (t < s2End) {
          const p = Math.min(1, (t - s1End) / (s2End - s1End));
          const cx = THREE.MathUtils.lerp(f0.cx - 30, f1.cx + 25, p);
          const cz = THREE.MathUtils.lerp(f0.cz + 35, f1.cz - 25, p);
          const cy = Math.max(getTerrainHeight(cx, cz) + 12, 20);
          this.camera.position.set(cx, cy, cz);
          this.camera.lookAt(f1.cx, getTerrainHeight(f1.cx, f1.cz) + 2, f1.cz);
        } else {
          const p = Math.min(1, (t - s2End) / (totalDur - s2End));
          const hp = this.heli ? this.heli.position : new THREE.Vector3(10.5, 2, -2);
          this.camera.position.set(
            THREE.MathUtils.lerp(42, hp.x - 16, p),
            THREE.MathUtils.lerp(24, hp.y + 8.0, p),
            THREE.MathUtils.lerp(44, hp.z - 6, p)
          );
          this.camera.lookAt(hp.x, hp.y + 1.5, hp.z);
        }
        return;
      }

      // 1b. Team Wildfire & Firestorm MP Opening Cutscene: Shot 1 = Burning Orchard Firefront -> Shot 2 = Water Source Lake -> Shot 3 = Helipad Lineup!
      if (this.introCutsceneKind === 'team_wildfire' || this.introCutsceneKind === 'firestorm') {
        const wfDay = this.wfDayProgress !== undefined ? this.wfDayProgress : 0.58;
        this.world.update(dt, timeSec, this.camera.position, wfDay);
        // Visual-only during intro so flames & smoke billow cinematically without burning down the orchard before takeoff!
        this.world.updateWildfire(dt, timeSec, { visualOnly: true });
        this.heli.updateVisuals(dt * 0.45, timeSec, groundY, groundY, this.world.lowLightFactor);
        this.audio.updateRotor(true, 0.14, false, false);
        if (this.mp && this.mp.remoteVisuals) {
          for (const vis of this.mp.remoteVisuals.values()) {
            if (vis && vis.update) vis.update(dt);
          }
        }

        const isFs = this.introCutsceneKind === 'firestorm';
        const totalDur = isFs ? 13.5 : 17.5;
        const s1End = totalDur * 0.40;
        const s2End = totalDur * 0.72;
        const wfs = this.world && this.world.wildfireState;
        const fireCtr = (wfs && wfs.ignitionCenter) || { x: 205, z: 0 };
        const lk = this.world && this.world.wildfireLake;

        if (t < s1End) {
          // Shot 1: Sweeping aerial panorama over the blazing orchard (wider in Firestorm to show full inferno)
          const p = Math.min(1, t / s1End);
          const ang = -0.85 + p * 1.1;
          const dist = (isFs ? 115 : 74) - p * 20;
          const cx = fireCtr.x + Math.cos(ang) * dist;
          const cz = fireCtr.z + Math.sin(ang) * dist;
          const fy = getTerrainHeight(fireCtr.x, fireCtr.z);
          const cy = Math.max(getTerrainHeight(cx, cz) + 16, fy + (isFs ? 46 : 30) + p * 10);
          this.camera.position.set(cx, cy, cz);
          this.camera.lookAt(fireCtr.x, fy + 5.0, fireCtr.z);
        } else if (t < s2End && lk) {
          // Shot 2: Dramatic orbit around the Water Source Lake for Bambi Bucket dipping
          const p = Math.min(1, (t - s1End) / (s2End - s1End));
          const ang = 0.55 + p * 1.2;
          const dist = 58 - p * 12;
          const cx = lk.x + Math.cos(ang) * dist;
          const cz = lk.z + Math.sin(ang) * dist;
          const cy = Math.max(getTerrainHeight(cx, cz) + 10, lk.waterY + 26 + p * 6);
          this.camera.position.set(cx, cy, cz);
          this.camera.lookAt(lk.x, lk.waterY + 0.5, lk.z);
        } else {
          // Shot 3: Sweeping flyby across the multiplayer helipads settling behind your helicopter!
          const p = Math.min(1, (t - s2End) / (totalDur - s2End));
          const hp = this.heli ? this.heli.position : new THREE.Vector3(10.5, 2, -2);
          this.camera.position.set(
            THREE.MathUtils.lerp(42, hp.x - 16, p),
            THREE.MathUtils.lerp(24, hp.y + 8.5, p),
            THREE.MathUtils.lerp(44, hp.z - 6, p)
          );
          this.camera.lookAt(hp.x, hp.y + 1.5, hp.z);
        }
        return;
      }

      // 1. Wildfire Mode Opening Drone Cinematic: Shot 1 = Burning Orchard Fire -> Shot 2 = Water Source Lake!
      if (this.introCutsceneKind === 'wildfire') {
        const wfDay = this.wfDayProgress !== undefined ? this.wfDayProgress : 0.58;
        this.world.update(dt, timeSec, this.heli.position, wfDay);
        this.world.updateWildfire(dt, timeSec);
        this.heli.updateVisuals(dt * 0.45, timeSec, groundY, groundY, this.world.lowLightFactor);
        this.audio.updateRotor(true, 0.14, false, false);

        const wfs = this.world && this.world.wildfireState;
        const fireCtr = (wfs && wfs.ignitionCenter) || { x: 205, z: 0 };
        const lk = this.world && this.world.wildfireLake;
        if (t < 5.2 || !lk) {
          const p = Math.min(1, t / 5.2);
          const ang = -0.8 + p * 0.95;
          const dist = 64 - p * 14;
          const cx = fireCtr.x + Math.cos(ang) * dist;
          const cz = fireCtr.z + Math.sin(ang) * dist;
          const fy = getTerrainHeight(fireCtr.x, fireCtr.z);
          const cy = Math.max(getTerrainHeight(cx, cz) + 12, fy + 26 + p * 12);
          this.camera.position.set(cx, cy, cz);
          this.camera.lookAt(fireCtr.x, fy + 4.5, fireCtr.z);
        } else {
          const p = Math.min(1, (t - 5.2) / 4.8);
          const ang = 0.6 + p * 1.1;
          const dist = 54 - p * 10;
          const cx = lk.x + Math.cos(ang) * dist;
          const cz = lk.z + Math.sin(ang) * dist;
          const cy = Math.max(getTerrainHeight(cx, cz) + 10, lk.waterY + 24 + p * 8);
          this.camera.position.set(cx, cy, cz);
          this.camera.lookAt(lk.x, lk.waterY + 0.5, lk.z);
        }
        return;
      }

      // 2. Cow Roundup Opening Drone Cinematic: Shot 1 = Runaway Cows in Orchard -> Shot 2 = Farmer's Fenced Pasture!
      if (this.introCutsceneKind === 'cow') {
        this.world.update(dt, timeSec, this.heli.position, dayProgress);
        this.heli.updateVisuals(dt * 0.45, timeSec, groundY, groundY, this.world.lowLightFactor);
        this.audio.updateRotor(true, 0.14, false, false);

        const cows = (this.world && this.world.runawayCows) || [];
        const focusCow = cows.length > 0 ? cows[0] : { x: 200, z: 0 };
        const ft = this.world && this.world.cowFarmerTarget;
        if (t < 3.4 || !ft) {
          const p = Math.min(1, t / 3.4);
          const ang = -0.5 + p * 0.9;
          const dist = 28 - p * 6;
          const cx = focusCow.x + Math.cos(ang) * dist;
          const cz = focusCow.z + Math.sin(ang) * dist;
          const fy = getTerrainHeight(focusCow.x, focusCow.z);
          const cy = Math.max(getTerrainHeight(cx, cz) + 7, fy + 13 + p * 4);
          this.camera.position.set(cx, cy, cz);
          this.camera.lookAt(focusCow.x, fy + 1.5, focusCow.z);
        } else {
          const p = Math.min(1, (t - 3.4) / 3.4);
          const ang = 0.4 + p * 0.85;
          const dist = 84 - p * 14;
          const cx = ft.centerX + Math.cos(ang) * dist;
          const cz = ft.centerZ + Math.sin(ang) * dist;
          const cy = Math.max(getTerrainHeight(cx, cz) + 14, ft.centerY + 38 + p * 10);
          this.camera.position.set(cx, cy, cz);
          this.camera.lookAt(ft.centerX, ft.centerY + 3.0, ft.centerZ);
        }
        return;
      }

      // 3. Storm Supply Drop Opening Drone Cinematic: Shot 1 = Staged Crates in Blizzard -> Shot 2 = Snowed-In Farm!
      if (this.introCutsceneKind === 'supply') {
        this._updateStormWind(timeSec, dt);
        this.heli.updateVisuals(dt * 0.45, timeSec, groundY, groundY, 1.0);
        this.audio.updateRotor(true, 0.14, false, false);

        const crates = (this.world && this.world.supplyCrates) || [];
        const focusCrate = crates.length > 0 ? crates[0] : { x: 10, z: -30 };
        const cabins = (this.world && this.world.supplyCabins) || [];
        const focusCabin = cabins.length > 0 ? cabins[0] : { x: 200, z: 360, y: 4 };
        if (t < 3.6) {
          const p = Math.min(1, t / 3.6);
          const ang = 0.25 + p * 0.85;
          const dist = 22 - p * 4;
          const cx = focusCrate.x + Math.cos(ang) * dist;
          const cz = focusCrate.z + Math.sin(ang) * dist;
          const fy = getTerrainHeight(focusCrate.x, focusCrate.z);
          const cy = Math.max(getTerrainHeight(cx, cz) + 5, fy + 10 + p * 4);
          this.camera.position.set(cx, cy, cz);
          this.camera.lookAt(focusCrate.x, fy + 1.2, focusCrate.z);
        } else {
          const p = Math.min(1, (t - 3.6) / 3.6);
          const ang = -0.4 + p * 0.9;
          const dist = 48 - p * 10;
          const cx = focusCabin.x + Math.cos(ang) * dist;
          const cz = focusCabin.z + Math.sin(ang) * dist;
          const cy = Math.max(getTerrainHeight(cx, cz) + 12, focusCabin.y + 24 + p * 8);
          this.camera.position.set(cx, cy, cz);
          this.camera.lookAt(focusCabin.x, focusCabin.y + 2.5, focusCabin.z);
        }
        // Keep sideways flurries & blizzard haze centered around the drone camera during cutscene!
        this.world.update(dt, timeSec, this.camera.position, 0.99);
        return;
      }

      if (t < 2.8) {
        // Shot 1 (0.0s - 2.8s): Smooth cinematic drone orbit showing player's helicopter on the landing pad
        const p = t / 2.8;
        const ang = 0.55 + p * 0.72;
        const dist = 10.5 - p * 1.4;
        const cx = FUEL_PAD_CENTER.x + Math.cos(ang) * dist;
        const cz = FUEL_PAD_CENTER.z + Math.sin(ang) * dist;
        const cy = FUEL_PAD_CENTER.y + 3.2 + p * 1.6;
        this.camera.position.set(cx, cy, cz);
        this.camera.lookAt(FUEL_PAD_CENTER.x, FUEL_PAD_CENTER.y + 1.3, FUEL_PAD_CENTER.z);
      } else {
        // Shot 2 (2.8s+): Sweeping aerial drone glide out over the Oregon Christmas tree orchard
        const p = Math.min(1, (t - 2.8) / 3.6);
        const ease = p * p * (3 - 2 * p);
        const tgt = this.selectedTree ? this.selectedTree.position : new THREE.Vector3(70, 0, 0);
        const cx = THREE.MathUtils.lerp(FUEL_PAD_CENTER.x + 14, Math.min(tgt.x - 18, 85), ease);
        const cz = THREE.MathUtils.lerp(FUEL_PAD_CENTER.z - 16, tgt.z + 18, ease);
        const cy = THREE.MathUtils.lerp(18, 28, ease);
        const lx = THREE.MathUtils.lerp(FUEL_PAD_CENTER.x + 55, tgt.x + 25, ease);
        const lz = THREE.MathUtils.lerp(0, tgt.z, ease);
        this.camera.position.set(cx, cy, cz);
        this.camera.lookAt(lx, 4.0, lz);
      }
    }

    _assignBackOfFarmTutorialTree() {
      if (!this.world || !this.world.trees || !this.world.pickerTeams || this.world.pickerTeams.length === 0) {
        return;
      }
      const unharvested = this.world.trees.filter((t) => !t.harvested);
      if (unharvested.length === 0) return;
      // Sort deepest-first (largest X = far back of the farm) and pick from the back 15% of the orchard!
      unharvested.sort((a, b) => b.position.x - a.position.x);
      const backCount = Math.max(1, Math.floor(unharvested.length * 0.15));
      const chosen = unharvested[Math.floor(Math.random() * backCount)];
      const team = this.activeTeam || this.world.pickerTeams[0];
      if (team && chosen) {
        team.stageImmediatelyAt(chosen);
        this.activeTeam = team;
        this.selectedTree = chosen;
        this.world.setTargetTree(chosen);
      }
    }

    _clearTutorialZooms() {
      if (this.elMfdWrap) this.elMfdWrap.classList.remove('tut-zoom-mfd');
      if (this.elFuelWrap) this.elFuelWrap.classList.remove('tut-zoom-fuel');
    }

    _setTutorialStep(step) {
      this.tutorialStep = step;
      this.tutStepTimer = 0;
      this.tutPostDoneTimer = 0;
      this._clearTutorialZooms();

      const steps = {
        takeoff: {
          clip: 'takeoff',
          caption:
            'Press the Shift key to increase your collective and gain altitude. Press your Control key to decrease your collective and lower your altitude.'
        },
        pitch_roll: {
          clip: 'pitch_roll',
          caption:
            'Press your W, A, S, and D keys to pitch the aircraft forward, backward, and roll it left and right.'
        },
        yaw: {
          clip: 'yaw',
          caption:
            'Press your Q and E keys to engage your tail rotor and yaw the aircraft left or right.'
        },
        gps_zoom: {
          clip: 'gps_zoom',
          caption:
            'Reference your TAC Map in the MFD on the lower left-hand corner of the screen. This gives you your flight path to your next objective.'
        },
        lower_rope: {
          clip: 'lower_rope',
          caption:
            'While in flight, press the Spacebar to lower and retract your long-line.'
        },
        pickup_tree: {
          clip: 'pickup_tree',
          caption:
            'Once you approach your target tree, arrest your forward momentum and let the line swing over to the tree. Your ground crew member will attach the tree to the line.'
        },
        swing_drop: {
          clip: 'swing_drop',
          caption:
            "Follow your TAC Map back to the loading trailer. Arrest your momentum before you approach, swing the line over, and press Spacebar to release the tree, targeting the inside of the trailer. You will be paid for each tree, and the closer you get to the trailer, the more bonus pay you'll receive. Get the tree inside the trailer and you'll receive a large bonus."
        },
        fuel_demo: {
          clip: 'fuel_demo',
          caption:
            'Keep an eye on your fuel gauge. Periodically, when you get low on fuel, an alarm will sound. Proceed to the refueling truck, land on the helipad, and get refueled.'
        }
      };

      const info = steps[step];
      if (!info) return;

      // Non-blocking radio transmission with synchronized HUD zoom & fuel alarm callbacks
      this.tutorialFrozen = false;
      if (this.elTutPopup) this.elTutPopup.classList.add('hidden');
      if (this.elTutBanner) this.elTutBanner.classList.add('hidden');

      let onStart = null;
      let onEnded = null;
      if (step === 'gps_zoom') {
        onStart = () => {
          if (this.elMfdWrap) this.elMfdWrap.classList.add('tut-zoom-mfd');
        };
        onEnded = () => {
          if (this.elMfdWrap) this.elMfdWrap.classList.remove('tut-zoom-mfd');
        };
      } else if (step === 'fuel_demo') {
        onStart = () => {
          if (this.elFuelWrap) this.elFuelWrap.classList.add('tut-zoom-fuel');
          if (this.heli.fuel > 17) {
            this.heli.fuel = 16;
            this.fuelAlarmAck = false;
            this.fuelAlarmTimer = 0;
          }
        };
        onEnded = () => {
          if (this.elFuelWrap) this.elFuelWrap.classList.remove('tut-zoom-fuel');
        };
      }

      this._playRadioTransmission(info.clip, info.caption, onEnded, onStart);
    }

    _onTutorialPopupNext() {
      if (!this.tutorialActive || !this.tutorialFrozen) return;
      this.tutorialFrozen = false;
      this.tutStepTimer = 0;
      this.tutPostDoneTimer = 0;
      if (this.elTutPopup) this.elTutPopup.classList.add('hidden');
      this.lastTime = performance.now();

      if (this.elTutBanner) this.elTutBanner.classList.remove('hidden');
      if (this.cameraEnabledOnce) {
        if (this.elCamHint) this.elCamHint.classList.add('hidden');
        this._relockCameraIfEnabled();
      } else if (this.elCamHint && document.pointerLockElement !== this.canvas && !this.gpConnected) {
        this.elCamHint.classList.remove('hidden');
      }
      this._syncKidModeUi();
    }

    _updateTutorial(dt, groundY) {
      if (!this.tutorialActive || this.tutorialModalOpen || this.tutorialFrozen) return;
      this.tutStepTimer += dt;

      const agl = this.heli.position.y - groundY;
      const step = this.tutorialStep;
      const radioBusy = this._radioPlaying || this._radioQueue.length > 0;

      if (step === 'takeoff') {
        if (!this.heli.onGround && agl > 3.5) {
          this.tutPostDoneTimer += dt;
          if (!radioBusy && this.tutPostDoneTimer >= 2.0) {
            this._setTutorialStep('pitch_roll');
          }
        }
      } else if (step === 'pitch_roll') {
        if (this.keys.KeyW || this.keys.KeyS || this.keys.ArrowUp || this.keys.ArrowDown || Math.abs(this.gpInput.pitch) > 0.2 || Math.abs(this.gpInput.kidFwd) > 0.2) {
          this.tutPitchAccum += dt;
        }
        if (this.keys.KeyA || this.keys.KeyD || this.keys.ArrowLeft || this.keys.ArrowRight || Math.abs(this.gpInput.roll) > 0.2 || Math.abs(this.gpInput.kidTurn) > 0.2) {
          this.tutRollAccum += dt;
        }
        const practicedEnough =
          (this.tutPitchAccum >= 0.7 && this.tutRollAccum >= 0.7) ||
          this.tutPitchAccum + this.tutRollAccum >= 1.6;
        if (!radioBusy && practicedEnough && this.tutStepTimer >= 3.5) {
          this._setTutorialStep('yaw');
        }
      } else if (step === 'yaw') {
        if (this.keys.KeyQ || this.keys.KeyE || Math.abs(this.gpInput.yaw) > 0.2 || (this.kidMode && (this.keys.ArrowLeft || this.keys.ArrowRight || Math.abs(this.gpInput.kidTurn) > 0.2))) {
          this.tutYawAccum += dt;
        }
        if (!radioBusy && this.tutYawAccum >= 0.7 && this.tutStepTimer >= 3.0) {
          this._setTutorialStep('gps_zoom');
        }
      } else if (step === 'gps_zoom') {
        if (!radioBusy && this.tutStepTimer >= 1.0) {
          this._setTutorialStep(this.heli.ropeLowered ? 'pickup_tree' : 'lower_rope');
        }
      } else if (step === 'lower_rope') {
        const distTree = this.selectedTree
          ? Math.hypot(
              this.heli.position.x - this.selectedTree.position.x,
              this.heli.position.z - this.selectedTree.position.z
            )
          : 999;
        if (this.heli.ropeLowered || distTree < 48) {
          this.tutPostDoneTimer += dt;
          if (!radioBusy && this.tutPostDoneTimer >= 1.6) {
            this._setTutorialStep('pickup_tree');
          }
        }
      } else if (step === 'pickup_tree') {
        if (this.heli.carriedTrees.length > 0) {
          this.tutPostDoneTimer += dt;
          if (!radioBusy && this.tutPostDoneTimer >= 1.6) {
            this._setTutorialStep('swing_drop');
          }
        }
      } else if (step === 'swing_drop') {
        if (this.tutTreeDropped) {
          this.tutDropDelay += dt;
          if (!radioBusy && this.tutDropDelay >= 2.2) {
            this._setTutorialStep('fuel_demo');
          }
        }
      } else if (step === 'fuel_demo') {
        if (!radioBusy && (this.tutRefuelDone || (this.isRefueling && this.heli.fuel >= 99.5))) {
          this._openTutorialCompleteModal();
        }
      }
    }

    _openTutorialCompleteModal() {
      this._clearTutorialZooms();
      this.tutorialActive = false;
      this.tutorialPending = false;
      if (this.career) {
        this.career.tutorialCompleted = true;
        this._saveCareer();
      }
      this.tutorialModalOpen = true;
      this.paused = false;
      this.optionsModalOpen = false;
      this.gpModalOpen = false;
      if (this.elPauseMenu) this.elPauseMenu.classList.add('hidden');
      if (this.elOptionsModal) this.elOptionsModal.classList.add('hidden');
      if (this.elGpModal) this.elGpModal.classList.add('hidden');
      if (this.elKbModal) this.elKbModal.classList.add('hidden');
      ['debug-modal', 'fs-prompt-popup', 'input-setup-modal', 'flight-mode-modal'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.classList.add('hidden');
      });
      if (this.elCrashBanner) this.elCrashBanner.classList.add('hidden');
      this.wasPointerLocked = false;
      this.keys = {};
      if (this.audio.setMenuSilent) this.audio.setMenuSilent(true);
      if (this.audio.startTitleMusic) this.audio.startTitleMusic();
      this.audio.updateRotor(false, 0, false, false);
      if (this.elPauseMenu) this.elPauseMenu.classList.add('hidden');
      if (this.elTutBanner) this.elTutBanner.classList.add('hidden');
      if (this.elTutModal) this.elTutModal.classList.remove('hidden');
      if (document.pointerLockElement === this.canvas && document.exitPointerLock) {
        document.exitPointerLock();
      }
      this._playRadioTransmission(
        'complete',
        'Well, that concludes basic pilot orientation. Welcome to the company. Are you ready to start your first shift?'
      );
    }

    _skipTutorial() {
      if (this._tutCrashRespawnTimer) {
        clearTimeout(this._tutCrashRespawnTimer);
        this._tutCrashRespawnTimer = null;
      }
      this._clearTutorialZooms();
      this.tutorialPending = false;
      this.tutorialActive = false;
      this.tutorialModalOpen = false;
      this.tutorialFrozen = false;
      this.introCutsceneActive = false;
      this._hideRadioCaption();
      if (this.career) {
        this.career.tutorialCompleted = true;
        this._saveCareer();
      }
      if (this.elScoreWrap) this.elScoreWrap.classList.remove('hidden');
      if (this.elMfdWrap) this.elMfdWrap.classList.remove('hidden');
      if (this.elFuelWrap) this.elFuelWrap.classList.remove('hidden');
      if (this.elTutBanner) this.elTutBanner.classList.add('hidden');
      if (this.elTutPopup) this.elTutPopup.classList.add('hidden');
      if (this.elTutModal) this.elTutModal.classList.add('hidden');
      this.lastTime = performance.now();
      this._syncKidModeUi();
      this._relockCameraIfEnabled();
      if (this.heli && this.heli.fuel < 25) {
        this.heli.fuel = 100;
        this.fuelAlarmAck = false;
      }
      this._showDropToast('TUTORIAL SKIPPED — SHIFT ACTIVE!', 'bullseye');
      this._playRadioTransmission(
        'shift_start',
        'Pilot, this is your flight controller. You are cleared for takeoff.',
        null,
        null,
        'FLIGHT CONTROLLER'
      );
    }

    _finishTutorialAndStartShift() {
      if (this._tutCrashRespawnTimer) {
        clearTimeout(this._tutCrashRespawnTimer);
        this._tutCrashRespawnTimer = null;
      }
      this._hideRadioCaption();
      this.tutorialPending = false;
      this.tutorialActive = false;
      this.tutorialModalOpen = false;
      if (this.elTutModal) this.elTutModal.classList.add('hidden');
      if (this.elTutBanner) this.elTutBanner.classList.add('hidden');
      this._startNewDay();
      this._relockCameraIfEnabled();
      this._showDropToast('SHIFT STARTED (05:45 AM) — GOOD LUCK!', 'bullseye');
    }

    _restartTutorialWithNewTree() {
      this._hideRadioCaption();
      this.tutorialModalOpen = false;
      if (this.elTutModal) this.elTutModal.classList.add('hidden');
      this.dayElapsed = 0;
      this.lastClockStr = '';
      this._updateDayClockHud();
      this._resetFlight();
      this._startTutorial();
      this._showDropToast('PRACTICE RUN — NEW TARGET TREE SELECTED');
    }

    // =========================================================================
    // Instant Replay System (12s Rolling Buffer · 3 Cameras · 0.5x Slow-Motion)
    // =========================================================================
    _recordReplayFrame(dt) {
      this.replayRecordClock += dt;
      this.replayRecordAccum += dt;
      if (this.replayRecordAccum < this.REPLAY_SAMPLE_DT) return;
      this.replayRecordAccum = 0;

      const k = this.keys;
      const keyBits =
        (k.KeyQ ? 1 : 0) |
        (k.KeyW || k.ArrowUp ? 2 : 0) |
        (k.KeyE ? 4 : 0) |
        (k.KeyA || k.ArrowLeft ? 8 : 0) |
        (k.KeyS || k.ArrowDown ? 16 : 0) |
        (k.KeyD || k.ArrowRight ? 32 : 0) |
        (k.ShiftLeft || k.ShiftRight ? 64 : 0) |
        (k.ControlLeft || k.ControlRight || k.KeyZ || k.KeyX ? 128 : 0) |
        (k.Space ? 256 : 0);

      const utvs = this.world.pickerTeams.map((tm) => {
        const w = tm.worker;
        return {
          x: tm.utvPos.x,
          y: tm.utvPos.y,
          z: tm.utvPos.z,
          yaw: tm.utvYaw,
          rs: tm.getRideState ? tm.getRideState() : null,
          wx: w ? w.root.position.x : 0,
          wy: w ? w.root.position.y : 0,
          wz: w ? w.root.position.z : 0,
          wRotY: w ? w.root.rotation.y : 0,
          wVis: w ? w.root.visible : false,
          wAnim: w && w.getCurrentAnim ? w.getCurrentAnim() : 'Idle',
          wLaX: w && w.leftArm ? w.leftArm.rotation.x : 0,
          wRaX: w && w.rightArm ? w.rightArm.rotation.x : 0,
          wLlX: w && w.leftLeg ? w.leftLeg.rotation.x : 0,
          wRlX: w && w.rightLeg ? w.rightLeg.rotation.x : 0
        };
      });

      const truckCrewSnap = this.world.truckCrew
        ? this.world.truckCrew.members.map((m) => ({
            x: m.root.position.x,
            y: m.root.position.y,
            z: m.root.position.z,
            rotY: m.root.rotation.y,
            anim: m.getCurrentAnim ? m.getCurrentAnim() : 'Idle',
            laX: m.leftArm ? m.leftArm.rotation.x : 0,
            raX: m.rightArm ? m.rightArm.rotation.x : 0,
            llX: m.leftLeg ? m.leftLeg.rotation.x : 0,
            rlX: m.rightLeg ? m.rightLeg.rotation.x : 0
          }))
        : [];

      const fg = this.world.fuelCrew ? this.world.fuelCrew.guy : null;
      const fgRig = this.world.fuelCrew ? this.world.fuelCrew.rig : null;
      const fuelGuy = fg
        ? {
            x: fg.position.x,
            y: fg.position.y,
            z: fg.position.z,
            rotY: fg.rotation.y,
            anim: fgRig && fgRig.getCurrentAnim ? fgRig.getCurrentAnim() : 'Idle',
            hold: this.world.getFuelHold ? this.world.getFuelHold() : null
          }
        : null;

      const carriedKeys = this.heli.carriedTrees.map((c) => (c && c.type ? c.type.key : 'spruce'));
      const carryingKey = carriedKeys.length > 0 ? carriedKeys[0] : null;

      // Capture ALL loose trees in the world: airborne falling trees + grounded/crew-hauled trees!
      const falling = [];
      const pushTreeSnap = (mesh, type, landed) => {
        if (!mesh) return;
        falling.push({
          typeKey: type ? type.key : 'spruce',
          landed: Boolean(landed),
          x: mesh.position.x,
          y: mesh.position.y,
          z: mesh.position.z,
          qx: mesh.quaternion.x,
          qy: mesh.quaternion.y,
          qz: mesh.quaternion.z,
          qw: mesh.quaternion.w
        });
      };
      for (let i = 0; i < this.fallingTrees.length; i++) {
        const ft = this.fallingTrees[i];
        pushTreeSnap(ft.mesh, ft.type, ft.landed);
      }
      if (this.world.truckCrew) {
        if (this.world.truckCrew.activeJob && this.world.truckCrew.activeJob.treeEntry) {
          const te = this.world.truckCrew.activeJob.treeEntry;
          pushTreeSnap(te.mesh, te.type, true);
        }
        for (let i = 0; i < this.world.truckCrew.queue.length; i++) {
          const q = this.world.truckCrew.queue[i];
          pushTreeSnap(q.mesh, q.type, true);
        }
      }

      // Record exact 3rd-person gameplay camera position (using player's live mouse-look yaw, pitch & radius!)
      const rOut = this.heli.ropeLowered || this.heli.carriedTrees.length > 0;
      const gRad = this.camRadius || (rOut ? 21.5 : 11.5);
      const gPitch = THREE.MathUtils.clamp(
        (this.cameraMode === 2 ? 0.42 : 0.28) + this.camPitchOffset,
        -0.45,
        1.35
      );
      const gHoriz = Math.cos(gPitch) * gRad;
      const gVert = Math.sin(gPitch) * gRad;
      const gCamX = this.heli.position.x - Math.sin(this.camWorldYaw) * gHoriz;
      const gCamZ = this.heli.position.z - Math.cos(this.camWorldYaw) * gHoriz;
      const gCamY = Math.max(getTerrainHeight(gCamX, gCamZ) + 1.8, this.heli.position.y + gVert);

      this.replayFrames.push({
        t: this.replayRecordClock,
        px: this.heli.position.x,
        py: this.heli.position.y,
        pz: this.heli.position.z,
        qx: this.heli.quaternion.x,
        qy: this.heli.quaternion.y,
        qz: this.heli.quaternion.z,
        qw: this.heli.quaternion.w,
        hx: this.heli.hookPos.x,
        hy: this.heli.hookPos.y,
        hz: this.heli.hookPos.z,
        gCamX,
        gCamY,
        gCamZ,
        ropeLowered: this.heli.ropeLowered,
        ropeLength: this.heli.ropeLength,
        collective: this.heli.collective,
        rotorRpm: this.heli.rotorRpm,
        carryingKey,
        carriedKeys,
        falling,
        harvestCount: this.world.harvestHistory ? this.world.harvestHistory.length : 0,
        deliveredCount: this.world.deliveredCount || 0,
        dayProgress: this.dayElapsed / this.DAY_DURATION_SEC,
        utvs,
        truckCrew: truckCrewSnap,
        fuelGuy,
        keyBits
      });

      // Prune frames older than 12 seconds
      const cutoff = this.replayRecordClock - this.REPLAY_MAX_SEC;
      while (this.replayFrames.length > 2 && this.replayFrames[1].t < cutoff) {
        this.replayFrames.shift();
      }
    }

    _enterReplay() {
      if (this.replayFrames.length < 4 || this.replayActive) return;

      // Save exact live state so exiting replay resumes cleanly with zero disruption
      const fg = this.world.fuelCrew ? this.world.fuelCrew.guy : null;
      this._liveBackup = {
        pos: this.heli.position.clone(),
        quat: this.heli.quaternion.clone(),
        hookPos: this.heli.hookPos.clone(),
        ropeLowered: this.heli.ropeLowered,
        ropeLength: this.heli.ropeLength,
        collective: this.heli.collective,
        rotorRpm: this.heli.rotorRpm,
        camPos: this.camera.position.clone(),
        camQuat: this.camera.quaternion.clone(),
        camUp: this.camera.up.clone(),
        camFov: this.camera.fov,
        dayProgress: this.dayElapsed / this.DAY_DURATION_SEC,
        utvs: this.world.pickerTeams.map((tm) => ({
          pos: tm.utvGroup.position.clone(),
          rotY: tm.utvGroup.rotation.y,
          wPos: tm.worker ? tm.worker.root.position.clone() : null,
          wRotY: tm.worker ? tm.worker.root.rotation.y : 0,
          wVis: tm.worker ? tm.worker.root.visible : false,
          wLaX: tm.worker && tm.worker.leftArm ? tm.worker.leftArm.rotation.x : 0,
          wRaX: tm.worker && tm.worker.rightArm ? tm.worker.rightArm.rotation.x : 0,
          wLlX: tm.worker && tm.worker.leftLeg ? tm.worker.leftLeg.rotation.x : 0,
          wRlX: tm.worker && tm.worker.rightLeg ? tm.worker.rightLeg.rotation.x : 0
        })),
        truckCrew: this.world.truckCrew
          ? this.world.truckCrew.members.map((m) => ({
              pos: m.root.position.clone(),
              rotY: m.root.rotation.y,
              laX: m.leftArm ? m.leftArm.rotation.x : 0,
              raX: m.rightArm ? m.rightArm.rotation.x : 0,
              llX: m.leftLeg ? m.leftLeg.rotation.x : 0,
              rlX: m.rightLeg ? m.rightLeg.rotation.x : 0
            }))
          : [],
        liveCrewTrees: [],
        liveHarvestCount: this.world.harvestHistory ? this.world.harvestHistory.length : 0,
        liveDeliveredCount: this.world.deliveredCount || 0,
        fuelGuy: fg ? { pos: fg.position.clone(), rotY: fg.rotation.y } : null,
        liveCarriedVis: this.heli.carriedTrees.map((c) => c.mesh.visible),
        liveFallingVis: this.fallingTrees.map((ft) => (ft.mesh ? ft.mesh.visible : false)),
        wasTutVisible: this.elTutBanner ? !this.elTutBanner.classList.contains('hidden') : false
      };

      // Temporarily hide ALL live loose/carried/ground/crew trees so replay owns 100% of tree visuals!
      for (const c of this.heli.carriedTrees) c.mesh.visible = false;
      for (const ft of this.fallingTrees) {
        if (ft.mesh) ft.mesh.visible = false;
      }
      if (this.world.truckCrew) {
        if (this.world.truckCrew.activeJob && this.world.truckCrew.activeJob.treeEntry && this.world.truckCrew.activeJob.treeEntry.mesh) {
          const m = this.world.truckCrew.activeJob.treeEntry.mesh;
          this._liveBackup.liveCrewTrees.push({ mesh: m, vis: m.visible });
          m.visible = false;
        }
        for (const q of this.world.truckCrew.queue) {
          if (q.mesh) {
            this._liveBackup.liveCrewTrees.push({ mesh: q.mesh, vis: q.mesh.visible });
            q.mesh.visible = false;
          }
        }
      }

      // Build / re-attach reusable replay tree meshes (supports up to 4 multi-slung trees AND 12 falling/hauled trees of BOTH species!)
      // Always re-verify parent === this.heli.bundleGroup / this.scene so swapping helicopters or regenerating maps NEVER orphans replay trees!
      if (createDetailedSpruceMesh && TREE_TYPES) {
        const SLUNG_SLOTS = 4;
        const SLUNG_OFFSETS = [
          [0, -4.2, 0, 0.05, 0, -0.05],
          [0.82, -4.35, 0.45, 0.08, 0.5, -0.10],
          [-0.82, -4.35, 0.42, -0.06, -0.4, 0.09],
          [0.05, -4.45, -0.82, -0.08, 1.1, 0.04]
        ];
        if (!this.replaySlungPool || this.replaySlungPool.length < SLUNG_SLOTS) {
          this.replaySlungPool = [];
          for (let i = 0; i < SLUNG_SLOTS; i++) {
            const off = SLUNG_OFFSETS[i];
            const makeSlung = (typeDef) => {
              const m = createDetailedSpruceMesh(typeDef);
              m.scale.setScalar(0.56);
              m.position.set(off[0], off[1], off[2]);
              m.rotation.set(off[3], off[4], off[5]);
              m.visible = false;
              return m;
            };
            this.replaySlungPool.push({
              spruce: makeSlung(TREE_TYPES.spruce),
              blueSpruce: makeSlung(TREE_TYPES.blueSpruce)
            });
          }
        }
        for (const slot of this.replaySlungPool) {
          if (slot.spruce.parent !== this.heli.bundleGroup) this.heli.bundleGroup.add(slot.spruce);
          if (slot.blueSpruce.parent !== this.heli.bundleGroup) this.heli.bundleGroup.add(slot.blueSpruce);
          slot.spruce.visible = false;
          slot.blueSpruce.visible = false;
        }
        // Keep legacy alias pointing to slot 0
        this.replaySlungMeshes = this.replaySlungPool[0];

        const FALL_SLOTS = 12;
        if (!this.replayFallingTypedPool || this.replayFallingTypedPool.length < FALL_SLOTS) {
          this.replayFallingTypedPool = [];
          this.replayFallingPool = [];
          for (let i = 0; i < FALL_SLOTS; i++) {
            const sp = createDetailedSpruceMesh(TREE_TYPES.spruce);
            sp.scale.setScalar(0.56);
            sp.visible = false;
            const bs = createDetailedSpruceMesh(TREE_TYPES.blueSpruce);
            bs.scale.setScalar(0.56);
            bs.visible = false;
            this.replayFallingTypedPool.push({ spruce: sp, blueSpruce: bs });
            this.replayFallingPool.push(sp);
          }
        }
        for (const pair of this.replayFallingTypedPool) {
          if (pair.spruce.parent !== this.scene) this.scene.add(pair.spruce);
          if (pair.blueSpruce.parent !== this.scene) this.scene.add(pair.blueSpruce);
          pair.spruce.visible = false;
          pair.blueSpruce.visible = false;
        }
      }
      if (this.heli && this.heli.bundleGroup) this.heli.bundleGroup.visible = true;
      if (this.world) this.world._replayHarvestCount = -1;
      this._replayPrevCarrying = -1;
      this._replayPrevDelivered = -1;
      this._replayPrevAirborne = -1;
      this._replayPrevTime = -1;

      this.replayActive = true;
      if (this.heli && this.heli.cockpit) this.heli.cockpit.forceRestore();
      this.paused = false;
      this.optionsModalOpen = false;
      this.gpModalOpen = false;
      if (this.elPauseMenu) this.elPauseMenu.classList.add('hidden');
      if (this.elOptionsModal) this.elOptionsModal.classList.add('hidden');
      if (this.elGpModal) this.elGpModal.classList.add('hidden');
      if (this.elKbModal) this.elKbModal.classList.add('hidden');
      ['debug-modal', 'fs-prompt-popup', 'input-setup-modal', 'flight-mode-modal'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.classList.add('hidden');
      });
      if (this.elCrashBanner) this.elCrashBanner.classList.add('hidden');
      this.wasPointerLocked = false;
      this.replayTime = 0;
      this.replaySlowMo = false;
      this.replayPaused = false;
      this.replayCamIdx = 0;
      this.replaySimTime = 0;
      this.droneInitialized = false;
      this.replayDuration = Math.max(
        0.5,
        this.replayFrames[this.replayFrames.length - 1].t - this.replayFrames[0].t
      );

      // Hide pause menu & cockpit HUD instruments for clean cinematic replay view
      if (this.elPauseMenu) this.elPauseMenu.classList.add('hidden');
      if (this.elScoreWrap) this.elScoreWrap.classList.add('hidden');
      if (this.elMfdWrap) this.elMfdWrap.classList.add('hidden');
      if (this.elFuelWrap) this.elFuelWrap.classList.add('hidden');
      if (this.elTutBanner) this.elTutBanner.classList.add('hidden');
      if (this.elReplayHud) this.elReplayHud.classList.remove('hidden');
      this._setReplayHudHidden(false);
      this._setReplayKeysVisible(this.keyOverlayEnabled);
      this._syncControlsLegendUi();
      this._syncKidModeUi();

      // Keep audio context awake for live replay rotor & event SFX!
      this.audio.menuSilent = false;
      this.audio.init();
      if (document.pointerLockElement === this.canvas && document.exitPointerLock) {
        document.exitPointerLock();
      }

      const f0 = this.replayFrames[0];
      this.npcCamLook.set(f0.px, f0.py, f0.pz);
      this.npcCamFov = 56;
      this.npcDropLinger = 0;
      this._randomizeReplayTripod(new THREE.Vector3(f0.px, f0.py, f0.pz));
      this._syncReplayHudLabels();
      this.lastTime = performance.now();
    }

    _exitReplay() {
      if (!this.replayActive) return;
      this.replayActive = false;
      this.replaySlowMo = false;
      this.replayPaused = false;
      this.replayScrubbing = false;
      this.mouseDragging = false;

      // Restore exact saved live world & camera state
      const b = this._liveBackup;
      if (b) {
        this.heli.position.copy(b.pos);
        this.heli.quaternion.copy(b.quat);
        this.heli.hookPos.copy(b.hookPos);
        this.heli.ropeLowered = b.ropeLowered;
        this.heli.ropeLength = b.ropeLength;
        this.heli.collective = b.collective;
        this.heli.rotorRpm = b.rotorRpm;

        this.world.pickerTeams.forEach((tm, idx) => {
          const bu = b.utvs[idx];
          if (bu) {
            tm.utvGroup.position.copy(bu.pos);
            tm.utvGroup.rotation.y = bu.rotY;
            if (tm.worker && bu.wPos) {
              tm.worker.root.position.copy(bu.wPos);
              tm.worker.root.rotation.y = bu.wRotY;
              tm.worker.root.visible = bu.wVis;
              if (tm.worker.leftArm) tm.worker.leftArm.rotation.x = bu.wLaX;
              if (tm.worker.rightArm) tm.worker.rightArm.rotation.x = bu.wRaX;
              if (tm.worker.leftLeg) tm.worker.leftLeg.rotation.x = bu.wLlX;
              if (tm.worker.rightLeg) tm.worker.rightLeg.rotation.x = bu.wRlX;
            }
          }
        });
        if (this.world.truckCrew && b.truckCrew) {
          this.world.truckCrew.members.forEach((m, idx) => {
            const bm = b.truckCrew[idx];
            if (!bm) return;
            m.root.position.copy(bm.pos);
            m.root.rotation.y = bm.rotY;
            if (m.leftArm) m.leftArm.rotation.x = bm.laX;
            if (m.rightArm) m.rightArm.rotation.x = bm.raX;
            if (m.leftLeg) m.leftLeg.rotation.x = bm.llX;
            if (m.rightLeg) m.rightLeg.rotation.x = bm.rlX;
          });
        }
        if (b.fuelGuy && this.world.fuelCrew && this.world.fuelCrew.guy) {
          this.world.fuelCrew.guy.position.copy(b.fuelGuy.pos);
          this.world.fuelCrew.guy.rotation.y = b.fuelGuy.rotY;
        }

        // Restore standing orchard trees/stumps & delivered stack inside the 18-wheeler
        if (this.world.setReplayHarvestCount) {
          this.world._replayHarvestCount = -1;
          this.world.setReplayHarvestCount(b.liveHarvestCount);
        }
        if (this.world.deliveredStackGroup) {
          this.world.deliveredStackGroup.children.forEach((ch, idx) => {
            ch.visible = idx < b.liveDeliveredCount;
          });
        }

        // Hide replay tree visuals & restore exact live carried/falling/crew ground tree visibility
        if (this.replaySlungPool) {
          for (const slot of this.replaySlungPool) {
            slot.spruce.visible = false;
            slot.blueSpruce.visible = false;
          }
        }
        if (this.replayFallingTypedPool) {
          for (const pair of this.replayFallingTypedPool) {
            pair.spruce.visible = false;
            pair.blueSpruce.visible = false;
          }
        }
        for (const rm of this.replayFallingPool) rm.visible = false;
        this.audio.updateRotor(false, 0, false, false, { dt: 0.016 });
        this.heli.carriedTrees.forEach((c, idx) => {
          if (b.liveCarriedVis && b.liveCarriedVis[idx] !== undefined) c.mesh.visible = b.liveCarriedVis[idx];
        });
        this.fallingTrees.forEach((ft, idx) => {
          if (ft.mesh && b.liveFallingVis && b.liveFallingVis[idx] !== undefined) {
            ft.mesh.visible = b.liveFallingVis[idx];
          }
        });
        if (b.liveCrewTrees) {
          for (const ct of b.liveCrewTrees) {
            if (ct.mesh) ct.mesh.visible = ct.vis;
          }
        }

        const groundY = this._getGroundSurfaceHeight(this.heli.position.x, this.heli.position.z);
        const hookY = this._getGroundSurfaceHeight(this.heli.hookPos.x, this.heli.hookPos.z);
        this.world.update(0, performance.now() / 1000, this.heli.position, b.dayProgress);
        this.heli.updateVisuals(0, performance.now() / 1000, groundY, hookY, this.world.lowLightFactor);

        this.camera.fov = b.camFov;
        this.camera.up.copy(b.camUp);
        this.camera.position.copy(b.camPos);
        this.camera.quaternion.copy(b.camQuat);
        this.camera.updateProjectionMatrix();

        if (b.wasTutVisible && this.elTutBanner) this.elTutBanner.classList.remove('hidden');
      }
      this._liveBackup = null;

      // Restore cockpit HUD & return cleanly to Pause Menu
      this.replayHudHidden = false;
      if (this.btnReplayShowHud) this.btnReplayShowHud.classList.add('hidden');
      if (this.elReplayHud) this.elReplayHud.classList.add('hidden');
      if (this.elScoreWrap) this.elScoreWrap.classList.remove('hidden');
      if (this.elMfdWrap) this.elMfdWrap.classList.remove('hidden');
      if (this.elFuelWrap) this.elFuelWrap.classList.remove('hidden');
      if (this.elKeyOverlay) {
        this.elKeyOverlay.classList.toggle('hidden', !this.keyOverlayEnabled);
      }
      this._syncKeyOverlay();
      this.setPaused(true);
    }

    _randomizeReplayTripod(centerPos) {
      const c = centerPos || this.heli.position;
      // Pick a random tripod spot within a 12m radius (4.5m .. 12.0m) of the helicopter!
      const ang = Math.random() * Math.PI * 2;
      const horizR = 4.5 + Math.random() * 7.2;
      const tx = c.x + Math.cos(ang) * horizR;
      const tz = c.z + Math.sin(ang) * horizR;
      const groundH = this._getGroundSurfaceHeight(tx, tz);
      // Keep tripod grounded when heli is low, or within 12m 3D sphere if heli is hovering high
      let ty = groundH + 1.65;
      if (c.y - ty > 9.0) {
        ty = c.y - (2.5 + Math.random() * 5.0);
      }
      // Enforce strict <= 12.0m 3D radius from helicopter
      const dx = tx - c.x;
      const dy = ty - c.y;
      const dz = tz - c.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > 11.8) {
        const s = 11.5 / dist;
        this.replayTripodPos.set(c.x + dx * s, Math.max(groundH + 1.4, c.y + dy * s), c.z + dz * s);
      } else {
        this.replayTripodPos.set(tx, ty, tz);
      }
    }

    _setReplayHudHidden(hidden) {
      this.replayHudHidden = Boolean(hidden);
      if (this.elReplayHud) {
        this.elReplayHud.classList.toggle('hidden', !this.replayActive || this.replayHudHidden);
      }
      if (this.btnReplayShowHud) {
        this.btnReplayShowHud.classList.toggle('hidden', !this.replayActive || !this.replayHudHidden);
      }
    }

    _setReplayKeysVisible(visible) {
      this.replayKeysVisible = Boolean(visible);
      if (this.elKeyOverlay && this.replayActive) {
        this.elKeyOverlay.classList.toggle('hidden', !this.replayKeysVisible);
      }
      if (this.btnReplayToggleKeys) {
        this.btnReplayToggleKeys.textContent = this.replayKeysVisible
          ? 'Hide Keys [K]'
          : 'Show Keys [K]';
      }
    }

    _initDroneCam(targetPos) {
      if (this.droneInitialized) return;
      this.droneInitialized = true;
      const p = targetPos || this.heli.position;
      const dx = p.x - 10;
      const dz = p.z + 12;
      const dy = Math.max(getTerrainHeight(dx, dz) + 2.5, p.y + 4.5);
      this.dronePos.set(dx, dy, dz);
      this._aimDroneAt(p);
    }

    _aimDroneAt(targetPos) {
      const dx = targetPos.x - this.dronePos.x;
      const dy = targetPos.y - this.dronePos.y;
      const dz = targetPos.z - this.dronePos.z;
      const horiz = Math.hypot(dx, dz) || 0.001;
      this.droneYaw = Math.atan2(dx, dz);
      this.dronePitch = THREE.MathUtils.clamp(Math.atan2(dy, horiz), -1.45, 1.45);
    }

    _syncReplayHudLabels() {
      const names = [
        'FUEL TRUCK NPC POV',
        'TAIL BOOM ACTION CAM',
        'RANDOM TRIPOD CAM (12m)',
        'GAMEPLAY CAM',
        'FREE DRONE CAM'
      ];
      if (this.elReplayCamName) this.elReplayCamName.textContent = names[this.replayCamIdx] || names[0];
      if (this.elReplaySlowPill) this.elReplaySlowPill.classList.toggle('hidden', !this.replaySlowMo);
      if (this.elReplayPausedPill) this.elReplayPausedPill.classList.toggle('hidden', !this.replayPaused);
      if (this.btnReplayPlayPause) {
        this.btnReplayPlayPause.innerHTML = this.replayPaused ? '&#9654; Play' : '&#9208; Pause';
        this.btnReplayPlayPause.classList.toggle('paused', this.replayPaused);
      }
      if (this.elReplayTripodHint) {
        this.elReplayTripodHint.classList.toggle('hidden', this.replayCamIdx !== 2);
      }
      if (this.elReplayDroneHint) {
        this.elReplayDroneHint.classList.toggle('hidden', this.replayCamIdx !== 4);
      }
      if (this.elReplayTimeDur) {
        this.elReplayTimeDur.textContent = `${this.replayDuration.toFixed(1)}s`;
      }
    }

    _applyReplayKeysToOverlay(keyBits) {
      if (!this.replayKeysVisible || !this.keyOverlayEls) return;
      const setP = (id, bit) => {
        const el = this.keyOverlayEls[id];
        if (el) el.classList.toggle('pressed', (keyBits & bit) !== 0);
      };
      setP('q', 1);
      setP('w', 2);
      setP('e', 4);
      setP('a', 8);
      setP('s', 16);
      setP('d', 32);
      setP('shift', 64);
      setP('ctrl', 128);
      setP('space', 256);
    }

    _updateReplay(dt) {
      const frames = this.replayFrames;
      if (frames.length < 2) return;

      const rate = this.replayPaused ? 0 : this.replaySlowMo ? 0.5 : 1.0;
      const effDt = dt * rate;
      this.replaySimTime += effDt;
      if (!this.replayPaused) {
        this.replayTime += effDt;
        if (this.replayTime >= this.replayDuration) {
          this.replayTime = this.replayTime % this.replayDuration;
          this.npcDropLinger = 0;
          this.npcCamLook.set(frames[0].px, frames[0].py, frames[0].pz);
        }
      }

      const tStart = frames[0].t;
      const targetT = tStart + this.replayTime;

      // Locate surrounding recorded snapshots for silky-smooth interpolation
      let idx = 0;
      for (let i = 0; i < frames.length - 1; i++) {
        if (frames[i + 1].t >= targetT) {
          idx = i;
          break;
        }
        idx = i;
      }
      const f0 = frames[idx];
      const f1 = frames[Math.min(frames.length - 1, idx + 1)];
      const span = Math.max(0.0001, f1.t - f0.t);
      const a = THREE.MathUtils.clamp((targetT - f0.t) / span, 0, 1);

      // Interpolate helicopter pose, long-line hook, UTVs, & Fueling Tech NPC
      this._rPosA.set(f0.px, f0.py, f0.pz);
      this._rPosB.set(f1.px, f1.py, f1.pz);
      this.heli.position.lerpVectors(this._rPosA, this._rPosB, a);

      this._rQuatA.set(f0.qx, f0.qy, f0.qz, f0.qw);
      this._rQuatB.set(f1.qx, f1.qy, f1.qz, f1.qw);
      this.heli.quaternion.copy(this._rQuatA).slerp(this._rQuatB, a);

      this._rHookA.set(f0.hx, f0.hy, f0.hz);
      this._rHookB.set(f1.hx, f1.hy, f1.hz);
      this.heli.hookPos.lerpVectors(this._rHookA, this._rHookB, a);
      this.heli.ropeLowered = f0.ropeLowered;
      this.heli.ropeLength = THREE.MathUtils.lerp(f0.ropeLength, f1.ropeLength, a);
      this.heli.collective = THREE.MathUtils.lerp(f0.collective, f1.collective, a);
      this.heli.rotorRpm = THREE.MathUtils.lerp(f0.rotorRpm, f1.rotorRpm, a);

      // Show ALL slung Christmas trees swinging on the rope during replay (supports 1..4 multi-tree bundles)!
      const cKeys = Array.isArray(f0.carriedKeys)
        ? f0.carriedKeys
        : f0.carryingKey
        ? [f0.carryingKey]
        : [];
      if (this.replaySlungPool) {
        for (let i = 0; i < this.replaySlungPool.length; i++) {
          const slot = this.replaySlungPool[i];
          const k = cKeys[i] || null;
          slot.spruce.visible = k === 'spruce';
          slot.blueSpruce.visible = k === 'blueSpruce';
        }
      }

      // Show & smoothly interpolate ALL dropped/falling/crew-hauled Christmas trees (both Spruce & Blue Spruce)!
      const fall0 = f0.falling || [];
      const fall1 = f1.falling || [];
      const typedPool = this.replayFallingTypedPool || [];
      let airborneCount = 0;
      for (let i = 0; i < typedPool.length; i++) {
        const pair = typedPool[i];
        const ft0 = fall0[i];
        if (!ft0) {
          pair.spruce.visible = false;
          pair.blueSpruce.visible = false;
          this.replayFallingPool[i] = pair.spruce;
          continue;
        }
        if (!ft0.landed) airborneCount++;
        const isBlue = ft0.typeKey === 'blueSpruce';
        const activeMesh = isBlue ? pair.blueSpruce : pair.spruce;
        const otherMesh = isBlue ? pair.spruce : pair.blueSpruce;
        otherMesh.visible = false;
        activeMesh.visible = true;
        this.replayFallingPool[i] = activeMesh;
        const ft1 = fall1[i] && fall1[i].typeKey === ft0.typeKey ? fall1[i] : ft0;
        activeMesh.position.set(
          THREE.MathUtils.lerp(ft0.x, ft1.x, a),
          THREE.MathUtils.lerp(ft0.y, ft1.y, a),
          THREE.MathUtils.lerp(ft0.z, ft1.z, a)
        );
        this._rQuatA.set(ft0.qx, ft0.qy, ft0.qz, ft0.qw);
        this._rQuatB.set(ft1.qx, ft1.qy, ft1.qz, ft1.qw);
        activeMesh.quaternion.copy(this._rQuatA).slerp(this._rQuatB, a);
      }

      // Sync standing orchard trees, cut stumps, & stacked trailer trees to exact replay moment!
      if (this.world.setReplayHarvestCount && f0.harvestCount !== undefined) {
        this.world.setReplayHarvestCount(f0.harvestCount);
      }
      if (this.world.deliveredStackGroup && f0.deliveredCount !== undefined) {
        this.world.deliveredStackGroup.children.forEach((ch, idx) => {
          ch.visible = idx < f0.deliveredCount;
        });
      }

      // Interpolate 3 Field UTVs & all 3 Field Picker NPCs (walking, waving, boarding!)
      this.world.pickerTeams.forEach((tm, uIdx) => {
        const u0 = f0.utvs[uIdx];
        const u1 = f1.utvs[uIdx];
        if (u0 && u1) {
          tm.utvGroup.position.set(
            THREE.MathUtils.lerp(u0.x, u1.x, a),
            THREE.MathUtils.lerp(u0.y, u1.y, a),
            THREE.MathUtils.lerp(u0.z, u1.z, a)
          );
          tm.utvGroup.rotation.y = THREE.MathUtils.lerp(u0.yaw, u1.yaw, a);
          if (tm.worker && u0.wx !== undefined) {
            tm.worker.root.visible = u0.wVis;
            tm.worker.root.position.set(
              THREE.MathUtils.lerp(u0.wx, u1.wx, a),
              THREE.MathUtils.lerp(u0.wy, u1.wy, a),
              THREE.MathUtils.lerp(u0.wz, u1.wz, a)
            );
            tm.worker.root.rotation.y = THREE.MathUtils.lerp(u0.wRotY, u1.wRotY, a);
            if (tm.worker.rig && tm.worker.rig.isSkinned) {
              if (u0.wAnim) tm.worker.playAnim(u0.wAnim, { fade: 0.16 });
              tm.worker.updateAnim(effDt);
              if (tm.applyRideState) tm.applyRideState(u0.rs, u1.rs, a);
            } else {
              if (tm.worker.leftArm) tm.worker.leftArm.rotation.x = THREE.MathUtils.lerp(u0.wLaX, u1.wLaX, a);
              if (tm.worker.rightArm) tm.worker.rightArm.rotation.x = THREE.MathUtils.lerp(u0.wRaX, u1.wRaX, a);
              if (tm.worker.leftLeg) tm.worker.leftLeg.rotation.x = THREE.MathUtils.lerp(u0.wLlX, u1.wLlX, a);
              if (tm.worker.rightLeg) tm.worker.rightLeg.rotation.x = THREE.MathUtils.lerp(u0.wRlX, u1.wRlX, a);
            }
          }
        }
      });

      // Interpolate all 3 Truck Crew NPCs (cheering, walking around truck, hauling trees to tailgate!)
      if (this.world.truckCrew && f0.truckCrew && f1.truckCrew) {
        this.world.truckCrew.members.forEach((m, mIdx) => {
          const m0 = f0.truckCrew[mIdx];
          const m1 = f1.truckCrew[mIdx] || m0;
          if (!m0) return;
          m.root.position.set(
            THREE.MathUtils.lerp(m0.x, m1.x, a),
            THREE.MathUtils.lerp(m0.y, m1.y, a),
            THREE.MathUtils.lerp(m0.z, m1.z, a)
          );
          m.root.rotation.y = THREE.MathUtils.lerp(m0.rotY, m1.rotY, a);
          if (m.isSkinned) {
            if (m0.anim && m.playAnim) m.playAnim(m0.anim, { fade: 0.16 });
            if (m.updateAnim) m.updateAnim(effDt);
          } else {
            if (m.leftArm) m.leftArm.rotation.x = THREE.MathUtils.lerp(m0.laX, m1.laX, a);
            if (m.rightArm) m.rightArm.rotation.x = THREE.MathUtils.lerp(m0.raX, m1.raX, a);
            if (m.leftLeg) m.leftLeg.rotation.x = THREE.MathUtils.lerp(m0.llX, m1.llX, a);
            if (m.rightLeg) m.rightLeg.rotation.x = THREE.MathUtils.lerp(m0.rlX, m1.rlX, a);
          }
        });
      }

      // Interpolate Fueling Tech NPC
      if (f0.fuelGuy && f1.fuelGuy && this.world.fuelCrew && this.world.fuelCrew.guy) {
        const g = this.world.fuelCrew.guy;
        g.position.set(
          THREE.MathUtils.lerp(f0.fuelGuy.x, f1.fuelGuy.x, a),
          THREE.MathUtils.lerp(f0.fuelGuy.y, f1.fuelGuy.y, a),
          THREE.MathUtils.lerp(f0.fuelGuy.z, f1.fuelGuy.z, a)
        );
        g.rotation.y = THREE.MathUtils.lerp(f0.fuelGuy.rotY, f1.fuelGuy.rotY, a);
        const fRig = this.world.fuelCrew.rig;
        if (fRig && fRig.isSkinned) {
          if (f0.fuelGuy.anim && fRig.playAnim) fRig.playAnim(f0.fuelGuy.anim, { fade: 0.16 });
          if (fRig.updateAnim) fRig.updateAnim(effDt);
          if (this.world.applyFuelHold) this.world.applyFuelHold(f0.fuelGuy.hold, f1.fuelGuy.hold, a);
        }
      }

      const dayProg = THREE.MathUtils.lerp(f0.dayProgress, f1.dayProgress, a);
      const groundY = this._getGroundSurfaceHeight(this.heli.position.x, this.heli.position.z);
      const hookY = this._getGroundSurfaceHeight(this.heli.hookPos.x, this.heli.hookPos.z);

      this.world.update(effDt, this.replaySimTime, this.heli.position, dayProg);
      this.heli.updateVisuals(effDt, this.replaySimTime, groundY, hookY, this.world.lowLightFactor);
      this._applyReplayKeysToOverlay(f0.keyBits);

      // Drive live helicopter rotor/engine audio & event SFX during Replay (with slow-mo pitch scaling & distance attenuation!)
      if (this.audio) {
        const isForwardStep =
          !this.replayPaused &&
          !this.replayScrubbing &&
          this._replayPrevTime >= 0 &&
          this.replayTime > this._replayPrevTime &&
          this.replayTime - this._replayPrevTime < 0.6;
        if (this.replayPaused || this.replayScrubbing) {
          this.audio.updateRotor(false, 0, false, false, { dt });
        } else {
          const rSpeed = Math.hypot(f1.px - f0.px, f1.py - f0.py, f1.pz - f0.pz) / span;
          const camDist = this.camera ? this.camera.position.distanceTo(this.heli.position) : 16;
          const distAtten = THREE.MathUtils.clamp(1.0 / (1.0 + Math.max(0, camDist - 12) * 0.022), 0.24, 1.0);
          const replayRate = this.replaySlowMo ? 0.56 : 1.0;
          const grounded = this.heli.position.y - groundY < 2.2;
          const climbing = this.heli.collective > 0.58;
          this.audio.updateRotor(
            this.heli.rotorRpm > 0.08,
            Math.min(1.0, rSpeed / 26),
            climbing,
            false,
            {
              dt,
              grounded,
              collective: this.heli.collective,
              loadRatio: cKeys.length > 0 ? Math.min(1, cKeys.length / 4) : 0,
              inCockpit: false,
              momentumLoad: Math.min(0.55, rSpeed / 36),
              replayRate,
              distAtten,
              rpmOverride: this.heli.rotorRpm
            }
          );
          if (isForwardStep) {
            if (this._replayPrevCarrying >= 0 && cKeys.length > this._replayPrevCarrying) {
              this.audio.playHarvestPop();
            }
            if (this._replayPrevDelivered >= 0 && (f0.deliveredCount || 0) > this._replayPrevDelivered) {
              this.audio.playDeliverChime(1);
            }
            if (this._replayPrevAirborne >= 0 && airborneCount < this._replayPrevAirborne) {
              this.audio.playThud();
            }
          }
        }
        this._replayPrevCarrying = cKeys.length;
        this._replayPrevDelivered = f0.deliveredCount || 0;
        this._replayPrevAirborne = airborneCount;
        this._replayPrevTime = this.replayTime;
      }

      // Position active Replay Camera!
      let desiredFov = 58;
      if (this.replayCamIdx === 0) {
        // Camera 0: Fuel Truck NPC POV with Human Auto-Zoom & Falling-Tree Drop Tracking!
        const fg = this.world.fuelCrew ? this.world.fuelCrew.guy : null;
        if (fg) {
          this._rCamPos.set(
            FUEL_TRUCK_POS.x + fg.position.x,
            FUEL_TRUCK_POS.y + fg.position.y + 1.72,
            FUEL_TRUCK_POS.z + fg.position.z
          );
        } else {
          this._rCamPos.set(FUEL_TRUCK_POS.x + 2.35, 3.4, FUEL_TRUCK_POS.z + 1.85);
        }

        // Check if an airborne dropped tree is currently falling -> track & zoom tightly on the tree!
        let activeDropMesh = null;
        for (let i = 0; i < fall0.length; i++) {
          if (!fall0[i].landed && this.replayFallingPool[i] && this.replayFallingPool[i].visible) {
            activeDropMesh = this.replayFallingPool[i];
            break;
          }
        }

        let trackingDrop = false;
        if (activeDropMesh) {
          trackingDrop = true;
          this.npcLastDropPos.copy(activeDropMesh.position);
          this.npcDropLinger = 0.48; // brief follow-through on touchdown / trailer impact before panning back
          this._rCamLook.copy(activeDropMesh.position);
        } else if (this.npcDropLinger > 0) {
          trackingDrop = true;
          this.npcDropLinger = Math.max(0, this.npcDropLinger - effDt);
          this._rCamLook.copy(this.npcLastDropPos);
        } else {
          this._rCamLook.copy(this.heli.position);
        }

        // Subtle organic handheld cameraman drift + smooth pan between tree & helicopter
        const tCam = this.replaySimTime;
        const targetDist = this._rCamPos.distanceTo(this._rCamLook);
        const swayScale = Math.min(0.65, targetDist * 0.0045);
        this._rCamLook.x += Math.sin(tCam * 1.45) * swayScale;
        this._rCamLook.y += Math.cos(tCam * 1.15 + 0.7) * swayScale * 0.7;

        const panRate = trackingDrop ? 6.2 : 3.2;
        this.npcCamLook.lerp(this._rCamLook, 1 - Math.exp(-panRate * dt));

        // Distance-based telephoto auto-zoom + realistic human zoom error / hunting & damped lag!
        const baseFov = THREE.MathUtils.clamp(60 - Math.max(0, targetDist - 12) * 0.34, 15, 60);
        const humanZoomErr =
          Math.sin(tCam * 0.88 + 0.4) * 3.6 + Math.sin(tCam * 2.05 + 1.7) * 1.7;
        const rawTargetFov = trackingDrop
          ? THREE.MathUtils.clamp(baseFov * 0.56 + humanZoomErr * 0.55, 12, 32)
          : THREE.MathUtils.clamp(baseFov + humanZoomErr, 14, 62);

        const zoomRate = trackingDrop ? 3.8 : 1.9;
        this.npcCamFov += (rawTargetFov - this.npcCamFov) * (1 - Math.exp(-zoomRate * dt));
        desiredFov = this.npcCamFov;

        this.camera.up.set(0, 1, 0);
        this.camera.position.copy(this._rCamPos);
        this.camera.lookAt(this.npcCamLook);
      } else if (this.replayCamIdx === 1) {
        // Camera 1: Tail Boom Action Cam (Outboard GoPro mount clear of the boom — zero clipping, wide 98 deg FOV!)
        this._rCamPos
          .set(0.74, 0.92, -3.95)
          .applyQuaternion(this.heli.quaternion)
          .add(this.heli.position);
        this._rCamLook
          .set(0.0, -0.55, 6.2)
          .applyQuaternion(this.heli.quaternion)
          .add(this.heli.position);
        this._rCamUp.set(0, 1, 0).applyQuaternion(this.heli.quaternion).normalize();
        this.camera.up.copy(this._rCamUp);
        this.camera.position.copy(this._rCamPos);
        this.camera.lookAt(this._rCamLook);
        desiredFov = 98;
      } else if (this.replayCamIdx === 2) {
        // Camera 2: Random Tripod Camera within 12m radius of helicopter (Up Arrow relocates!)
        this.camera.up.set(0, 1, 0);
        this.camera.position.copy(this.replayTripodPos);
        this.camera.lookAt(this.heli.position);
        desiredFov = 56;
      } else if (this.replayCamIdx === 3) {
        // Camera 3: Gameplay Cam (Direct 3rd-person replay with player's recorded mouse-look camera movements!)
        const gx0 = f0.gCamX !== undefined ? f0.gCamX : this.heli.position.x - 10;
        const gy0 = f0.gCamY !== undefined ? f0.gCamY : this.heli.position.y + 4;
        const gz0 = f0.gCamZ !== undefined ? f0.gCamZ : this.heli.position.z - 10;
        const gx1 = f1.gCamX !== undefined ? f1.gCamX : gx0;
        const gy1 = f1.gCamY !== undefined ? f1.gCamY : gy0;
        const gz1 = f1.gCamZ !== undefined ? f1.gCamZ : gz0;
        this._rCamPos.set(
          THREE.MathUtils.lerp(gx0, gx1, a),
          THREE.MathUtils.lerp(gy0, gy1, a),
          THREE.MathUtils.lerp(gz0, gz1, a)
        );
        this.camera.up.set(0, 1, 0);
        this.camera.position.copy(this._rCamPos);
        this.camera.lookAt(this.heli.position);
        desiredFov = 64;
      } else {
        // Camera 4: Free Drone Cam (Fly anywhere with WASD + Shift/Ctrl, drag mouse to aim, stays parked where placed!)
        const cosP = Math.cos(this.dronePitch);
        const sinP = Math.sin(this.dronePitch);
        const sinY = Math.sin(this.droneYaw);
        const cosY = Math.cos(this.droneYaw);

        const fwdX = sinY * cosP;
        const fwdY = sinP;
        const fwdZ = cosY * cosP;
        const rightX = -cosY;
        const rightZ = sinY;

        const moveSpd = 18.0;
        const k = this.keys;
        if (k.KeyW) {
          this.dronePos.x += fwdX * moveSpd * dt;
          this.dronePos.y += fwdY * moveSpd * dt;
          this.dronePos.z += fwdZ * moveSpd * dt;
        }
        if (k.KeyS) {
          this.dronePos.x -= fwdX * moveSpd * dt;
          this.dronePos.y -= fwdY * moveSpd * dt;
          this.dronePos.z -= fwdZ * moveSpd * dt;
        }
        if (k.KeyD) {
          this.dronePos.x += rightX * moveSpd * dt;
          this.dronePos.z += rightZ * moveSpd * dt;
        }
        if (k.KeyA) {
          this.dronePos.x -= rightX * moveSpd * dt;
          this.dronePos.z -= rightZ * moveSpd * dt;
        }
        if (k.ShiftLeft || k.ShiftRight || k.KeyE) {
          this.dronePos.y += moveSpd * 0.75 * dt;
        }
        if (k.ControlLeft || k.ControlRight || k.KeyQ) {
          this.dronePos.y -= moveSpd * 0.75 * dt;
        }

        const minGround = getTerrainHeight(this.dronePos.x, this.dronePos.z) + 0.6;
        if (this.dronePos.y < minGround) this.dronePos.y = minGround;

        this._rCamLook.set(
          this.dronePos.x + fwdX * 15,
          this.dronePos.y + fwdY * 15,
          this.dronePos.z + fwdZ * 15
        );
        this.camera.up.set(0, 1, 0);
        this.camera.position.copy(this.dronePos);
        this.camera.lookAt(this._rCamLook);
        desiredFov = 64;
      }

      if (Math.abs(this.camera.fov - desiredFov) > 0.1) {
        this.camera.fov = desiredFov;
        this.camera.updateProjectionMatrix();
      }

      // Update replay timeline scrubber bar
      if (this.elReplayFill) {
        this.elReplayFill.style.width = `${((this.replayTime / this.replayDuration) * 100).toFixed(1)}%`;
      }
      if (this.elReplayTimeCur) {
        this.elReplayTimeCur.textContent = `${this.replayTime.toFixed(1)}s`;
      }
    }

    _attachMenuAiHeliModel(ai) {
      const src = this.heli && this.heli.models && this.heli.models[ai.modelId];
      if (!src || !src.group) return;

      // Wait until the real GLB variant is loaded before cloning (never clone hidden legacy procedural meshes!)
      const hasRealGlb = ai.modelId === 'r22'
        ? Boolean(this.heli._r22Variants && Object.keys(this.heli._r22Variants).length > 0)
        : Boolean(this.heli._liveryVariants && this.heli._liveryVariants[ai.modelId] && Object.keys(this.heli._liveryVariants[ai.modelId]).length > 0);
      if (!hasRealGlb) {
        if (typeof this.heli.setLivery === 'function') {
          this.heli.setLivery(ai.modelId, (this.heli.activeLiveries && this.heli.activeLiveries[ai.modelId]) || 'stock');
        }
        return;
      }

      if (ai.modelClone) {
        ai.root.remove(ai.modelClone);
        ai.modelClone = null;
      }

      // Use unique temporary tags & restore original names immediately so fallback/old nodes can never collide!
      const prevMainName = src.mainRotor ? src.mainRotor.name : '';
      const prevTailName = src.tailRotor ? src.tailRotor.name : '';
      const prevBlurName = src.rotorBlurDisc ? src.rotorBlurDisc.name : '';
      const tagMain = `__menuMainRotor_${ai.modelId}`;
      const tagTail = `__menuTailRotor_${ai.modelId}`;
      const tagBlur = `__menuBlurDisc_${ai.modelId}`;

      if (src.mainRotor) src.mainRotor.name = tagMain;
      if (src.tailRotor) src.tailRotor.name = tagTail;
      if (src.rotorBlurDisc) src.rotorBlurDisc.name = tagBlur;

      const clone = src.group.clone(true);

      if (src.mainRotor) src.mainRotor.name = prevMainName;
      if (src.tailRotor) src.tailRotor.name = prevTailName;
      if (src.rotorBlurDisc) src.rotorBlurDisc.name = prevBlurName;

      clone.visible = true;
      clone.traverse((o) => {
        if (o.name === tagBlur) {
          o.visible = true;
          if (o.material) {
            o.material = o.material.clone();
            o.material.opacity = 0.44;
          }
        }
        if (o.userData && o.userData.isCockpitInterior) o.visible = false;
      });
      ai.modelClone = clone;
      let visWrap = null;
      for (const ch of clone.children) {
        if (ch.visible && /_livery_|_stock/i.test(ch.name || '')) {
          visWrap = ch;
          break;
        }
      }
      ai.rotor = (visWrap && (visWrap.getObjectByName(tagMain) || visWrap.getObjectByName('MainRotor')))
        || clone.getObjectByName(tagMain)
        || clone.getObjectByName('MainRotor')
        || null;
      ai.tailRotor = (visWrap && (visWrap.getObjectByName(tagTail) || visWrap.getObjectByName('TailRotor')))
        || clone.getObjectByName(tagTail)
        || clone.getObjectByName('TailRotor')
        || null;
      ai.srcMainRotorRef = src.mainRotor || null;
      ai.srcChildCount = src.group.children.length;
      ai.root.add(clone);
    }

    _initMenuDroneShow() {
      const grp = new THREE.Group();
      this.menuDroneGroup = grp;
      this.scene.add(grp);

      // Clone our ACTUAL loaded cel-shaded fleet models (Robin, Sparrow, Phoenix, Raven) with dynamic lowering ropes, swinging trees & ballistic drops!
      this.menuFallingTrees = [];
      this._menuTruckActiveId = null;
      const buildRealAiHeli = (modelId) => {
        const h = new THREE.Group();

        // World-space dynamic long-line rope + orange float + gold hook + detachable spruce bundle!
        const ropeGroup = new THREE.Group();
        const ropeMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(0.042, 0.042, 1, 6),
          new THREE.MeshBasicMaterial({ color: 0xe2e8f0 })
        );
        const floatBall = new THREE.Mesh(
          new THREE.SphereGeometry(0.24, 10, 8),
          new THREE.MeshToonMaterial({ color: 0xf97316 })
        );
        const hookMesh = new THREE.Mesh(
          new THREE.ConeGeometry(0.22, 0.45, 6),
          new THREE.MeshToonMaterial({ color: 0xfacc15 })
        );
        hookMesh.rotation.x = Math.PI;
        const bundleGroup = new THREE.Group();

        // Real cel-shaded Christmas spruce tree(s) hanging on the hook!
        // (Phoenix carries a 2-tree bundle; Raven carries a 3-tree bundle!)
        const bundleCount = modelId === 'uh60' ? 3 : modelId === 'phoenix' ? 2 : 1;
        for (let b = 0; b < bundleCount; b++) {
          const treeMesh = this.world.createSlungTreeMesh(b === 1 ? 'blueSpruce' : 'spruce');
          if (b === 0) {
            treeMesh.position.set(bundleCount === 2 ? -0.42 : 0, -4.2, 0);
            treeMesh.rotation.set(0.05, 0, -0.05);
          } else if (b === 1) {
            treeMesh.position.set(bundleCount === 2 ? 0.42 : -0.74, -4.32, bundleCount === 2 ? 0.12 : 0.42);
            treeMesh.rotation.set(0.10, 2.1, 0.14);
          } else {
            treeMesh.position.set(0.74, -4.32, -0.40);
            treeMesh.rotation.set(-0.09, 4.2, -0.14);
          }
          bundleGroup.add(treeMesh);
        }
        bundleGroup.visible = false;
        ropeGroup.add(ropeMesh, floatBall, hookMesh, bundleGroup);
        ropeGroup.visible = false;
        grp.add(ropeGroup);
        grp.add(h);
        const entry = {
          modelId,
          bundleCount,
          root: h,
          modelClone: null,
          rotor: null,
          tailRotor: null,
          srcMainRotorRef: null,
          srcChildCount: -1,
          ropeGroup,
          ropeMesh,
          floatBall,
          hookMesh,
          bundleGroup,
          curRopeLen: 1.2,
          visHookPos: new THREE.Vector3()
        };
        this._attachMenuAiHeliModel(entry);
        return entry;
      };

      // 2 showcase helicopters (Robin & Raven) locked to strictly opposite North/South orchard sectors with ATC truck queuing
      this.menuAiHelis = [
        {
          ...buildRealAiHeli('r22'),
          slotIdx: 0,
          cx: 115,
          cz: -105,
          rx: 45,
          rz: 35,
          alt: 32,
          speed: 0.19,
          phase: 0.3,
          dir: 1
        },
        {
          ...buildRealAiHeli('uh60'),
          slotIdx: 1,
          cx: 215,
          cz: 105,
          rx: 45,
          rz: 35,
          alt: 44,
          speed: 0.14,
          phase: 3.4,
          dir: -1
        }
      ];

      if (window.applyGlobalCelShading && this.menuDroneGroup) {
        window.applyGlobalCelShading(this.menuDroneGroup, { outlineWidth: 0.026 });
      }
      this.menuDroneShotIdx = -1;
      this.menuDroneTimer = 0;
      this.menuDroneDuration = 7.5;
      this._pickRandomMenuDroneShot();
    }

    _pickRandomMenuDroneShot() {
      const shots = [
        // 0: High sweeping golden-hour aerial pan across the spruce orchard & autumn hills
        { mode: 'pan', p0: [35, 58, -118], p1: [115, 48, -108], l0: [120, 14, -20], l1: [165, 16, 15] },
        // 1: Dynamic gimbal drone tracking Robin hauling a spruce tree!
        { mode: 'follow', heliIdx: 0, offset: [-26, 11, -28], orbitSpeed: 0.12 },
        // 2: Low river-edge skim looking up the glowing orchard toward the Cascade peaks
        { mode: 'pan', p0: [48, 22, 118], p1: [148, 28, 108], l0: [110, 14, 10], l1: [155, 18, -35] },
        // 3: Chase-drone tracking the Raven hauling a 3-tree bundle over the orchard!
        { mode: 'follow', heliIdx: 1, offset: [28, 13, 24], orbitSpeed: -0.14 },
        // 4: Highway & logging truck dramatic flyby looking deep into the farm
        { mode: 'pan', p0: [-28, 20, 48], p1: [-18, 34, -42], l0: [75, 12, -18], l1: [135, 18, -22] },
        // 5: Orbiting drone tracking the Robin over the ridge
        { mode: 'follow', heliIdx: 0, offset: [-24, 9, 26], orbitSpeed: 0.16 }
      ];
      let next = Math.floor(Math.random() * shots.length);
      if (next === this.menuDroneShotIdx) next = (next + 1) % shots.length;
      this.menuDroneShotIdx = next;
      this.menuDroneShot = shots[next];
      this.menuDroneTimer = 0;
      this.menuDroneDuration = 7.0 + Math.random() * 2.5;
    }

    _updateMenuDroneShow(dt, timeSec) {
      if (!this.menuDroneGroup) return;
      this.menuDroneGroup.visible = true;

      // Keep world in rich golden-hour late afternoon sunlight
      this.world.update(dt, timeSec, this.camera.position, 0.78);

      // Keep the parked player helicopter on the landing pad gently idling so its rotors aren't frozen in flyby shots
      if (this.heli) {
        this.heli._hangarStatic = false;
        this.heli.rotorRpm = 0.45;
        this.heli.collective = 0.15;
        this.heli.updateVisuals(dt, timeSec, FUEL_PAD_CENTER.y, FUEL_PAD_CENTER.y, 0.15);
      }

      // Build live separation, target-claim, and Truck ATC queue so NO TWO helicopters ever arrive at the truck at the same time!
      const menuOtherHelis = [];
      const menuClaimed = new Set();
      let activeTruckPilot = null;
      for (const h of this.menuAiHelis) {
        if (h.pilot) {
          menuOtherHelis.push({ id: h.pilot.id, pos: h.pilot.position });
          if (h.pilot.targetTree && h.pilot.targetTree.id !== undefined) {
            menuClaimed.add(h.pilot.targetTree.id);
          }
          if (h.pilot.id === this._menuTruckActiveId && (h.pilot.state === 'FLY_TO_TRUCK' || h.pilot.state === 'FLARE_SWING_DROP')) {
            activeTruckPilot = h.pilot;
          }
        }
      }
      if (!activeTruckPilot) {
        // Assign truck clearance to the closest helicopter currently inbound with a tree!
        let bestD = Infinity;
        for (const h of this.menuAiHelis) {
          if (h.pilot && (h.pilot.state === 'FLY_TO_TRUCK' || h.pilot.state === 'FLARE_SWING_DROP')) {
            const d = Math.hypot(h.pilot.position.x - TRUCK_DROP_POS.x, h.pilot.position.z - TRUCK_DROP_POS.z);
            if (d < bestD) { bestD = d; activeTruckPilot = h.pilot; }
          }
        }
        this._menuTruckActiveId = activeTruckPilot ? activeTruckPilot.id : null;
      }

      const upAxis = new THREE.Vector3(0, 1, 0);
      const tmpTop = new THREE.Vector3();
      const tmpDiff = new THREE.Vector3();

      // Animate the Title Screen AI fleet using our realistic PID helicopter autopilot (banking, flaring, lowering rope, tree pickup & ballistic drops!)
      for (const ai of this.menuAiHelis) {
        const src = this.heli && this.heli.models && this.heli.models[ai.modelId];
        if (
          src &&
          src.group &&
          (src.mainRotor !== ai.srcMainRotorRef || src.group.children.length !== ai.srcChildCount)
        ) {
          this._attachMenuAiHeliModel(ai);
        }
        if (!ai.pilot && typeof window.AiHeliPilot === 'function') {
          const sx = ai.cx + Math.cos(ai.phase) * ai.rx * 0.6;
          const sz = ai.cz + Math.sin(ai.phase) * ai.rz * 0.6;
          const sy = Math.max(getTerrainHeight(sx, sz) + 22, ai.alt || 30);
          ai.pilot = new window.AiHeliPilot({
            id: `title_${ai.modelId}`,
            name: ai.modelId,
            slotIdx: ai.slotIdx || 0,
            mode: 'title_demo',
            startPos: new THREE.Vector3(sx, sy, sz),
            startYaw: ai.phase,
            startAirborne: true,
            phase: ai.phase,
            skill: 0.90 + (ai.slotIdx || 0) * 0.04,
            onDropTree: (_id, dropPos, dropVel) => {
              if (this._menuTruckActiveId === `title_${ai.modelId}`) {
                this._menuTruckActiveId = null;
              }
              // Spawn actual ballistic falling cel-shaded spruce tree(s) arcing into the logging trailer!
              const cnt = ai.bundleCount || 1;
              for (let b = 0; b < cnt; b++) {
                const m = this.world.createSlungTreeMesh(b === 1 ? 'blueSpruce' : 'spruce');
                m.position.copy(dropPos).add(new THREE.Vector3((b - (cnt - 1) * 0.5) * 0.55, -2.8, 0));
                this.menuDroneGroup.add(m);
                this.menuFallingTrees.push({
                  mesh: m,
                  vel: (dropVel ? dropVel.clone() : new THREE.Vector3()).add(new THREE.Vector3((b - 0.5) * 0.4, -0.5, 0)),
                  life: 3.5,
                  landed: false
                });
              }
            }
          });
          // Stagger initial mission states cleanly: ONLY 1 starts inbound to truck, the other 3 are spread out harvesting!
          if (ai.slotIdx === 0) {
            ai.pilot.carriedCount = 1;
            ai.pilot.ropeLowered = true;
            ai.pilot.state = 'FLY_TO_TRUCK';
            this._menuTruckActiveId = ai.pilot.id;
          }
          ai.visHookPos.copy(ai.pilot.hookPos);
          menuOtherHelis.push({ id: ai.pilot.id, pos: ai.pilot.position });
        }
        if (ai.pilot) {
          const truckBusyForMe = Boolean(this._menuTruckActiveId && this._menuTruckActiveId !== ai.pilot.id);
          ai.pilot.update(dt, timeSec, {
            world: this.world,
            otherHelis: menuOtherHelis,
            claimedTargets: menuClaimed,
            truckBusy: truckBusyForMe
          });
          ai.root.position.copy(ai.pilot.position);
          ai.root.quaternion.copy(ai.pilot.quaternion);
          if (ai.rotor) ai.rotor.rotation.y += dt * (24 + ai.pilot.collective * 8);
          if (ai.tailRotor) ai.tailRotor.rotation.x += dt * 42;

          // Dynamic world-space lowering/retracting rope + smooth pendulum swing + detachable spruce bundle!
          if (ai.ropeGroup) {
            const wantLowered = Boolean(ai.pilot.ropeLowered || ai.pilot.carriedCount > 0);
            const targetLen = wantLowered ? 12.0 : 1.0;
            ai.curRopeLen = THREE.MathUtils.lerp(ai.curRopeLen || 1.0, targetLen, 1 - Math.exp(-3.4 * dt));

            if (ai.curRopeLen > 1.35 || ai.pilot.carriedCount > 0) {
              ai.ropeGroup.visible = true;
              tmpTop.copy(ai.pilot.position);
              tmpTop.y -= 0.85;

              // Smoothly track the real 2-substep pendulum direction, scaled by curRopeLen so you see it lower/retract!
              tmpDiff.copy(tmpTop).sub(ai.pilot.hookPos);
              const rawLen = tmpDiff.length() || 1.0;
              tmpDiff.multiplyScalar(ai.curRopeLen / rawLen);
              const desiredHook = tmpTop.clone().sub(tmpDiff);
              ai.visHookPos.lerp(desiredHook, 1 - Math.exp(-16.0 * dt));

              // Point UP (hook -> belly) so setFromUnitVectors NEVER hits the 180° flip singularity!
              tmpDiff.copy(tmpTop).sub(ai.visHookPos);
              const len = Math.max(0.5, tmpDiff.length());
              ai.ropeMesh.position.copy(ai.visHookPos).addScaledVector(tmpDiff, 0.5);
              ai.ropeMesh.scale.set(1, len, 1);
              tmpDiff.divideScalar(len);
              ai.ropeMesh.quaternion.setFromUnitVectors(upAxis, tmpDiff);
              ai.floatBall.position.copy(ai.visHookPos).addScaledVector(tmpDiff, len * 0.28);
              ai.hookMesh.position.copy(ai.visHookPos);
              ai.bundleGroup.position.copy(ai.visHookPos);
              ai.bundleGroup.quaternion.slerp(ai.ropeMesh.quaternion, 1 - Math.exp(-12.0 * dt));
              ai.bundleGroup.visible = ai.pilot.carriedCount > 0;
            } else {
              ai.ropeGroup.visible = false;
              ai.visHookPos.set(ai.pilot.position.x, ai.pilot.position.y - 2.0, ai.pilot.position.z);
            }
          }
        }
      }

      // Animate ballistic falling trees dropped by title-screen helicopters into the yellow logging trailer!
      if (this.menuFallingTrees && this.menuFallingTrees.length > 0) {
        for (let i = this.menuFallingTrees.length - 1; i >= 0; i--) {
          const ft = this.menuFallingTrees[i];
          ft.life -= dt;
          if (!ft.landed) {
            ft.vel.y -= 19.6 * dt;
            ft.mesh.position.addScaledVector(ft.vel, dt);
            ft.mesh.rotation.x += dt * 1.6;
            ft.mesh.rotation.z += dt * 1.1;
            const gY = getTerrainHeight(ft.mesh.position.x, ft.mesh.position.z);
            const inTrailer = Math.abs(ft.mesh.position.x - TRUCK_DROP_POS.x) <= 2.1 && Math.abs(ft.mesh.position.z - TRUCK_DROP_POS.z) <= 6.8;
            const floorY = inTrailer ? gY + 1.6 : gY + 0.5;
            if (ft.mesh.position.y <= floorY) {
              ft.mesh.position.y = floorY;
              ft.landed = true;
              ft.vel.set(0, 0, 0);
              if (this.world && this.world.spawnBurst) {
                this.world.spawnBurst(ft.mesh.position.clone(), 0x4ade80, 10);
              }
            }
          }
          if (ft.life <= 0) {
            if (ft.mesh.parent) ft.mesh.parent.remove(ft.mesh);
            this.menuFallingTrees.splice(i, 1);
          }
        }
      }

      // Advance cinematic drone camera shot & cut randomly every ~7-9s
      this.menuDroneTimer += dt;
      if (this.menuDroneTimer >= this.menuDroneDuration) {
        this._pickRandomMenuDroneShot();
      }
      const t = THREE.MathUtils.clamp(this.menuDroneTimer / this.menuDroneDuration, 0, 1);
      const shot = this.menuDroneShot;

      this.camera.fov = 56;
      this.camera.near = 0.3;
      this.camera.updateProjectionMatrix();
      this.camera.up.set(0, 1, 0);

      if (shot.mode === 'follow') {
        const ai = this.menuAiHelis[shot.heliIdx] || this.menuAiHelis[0];
        const orb = this.menuDroneTimer * shot.orbitSpeed;
        const ox = shot.offset[0] * Math.cos(orb) - shot.offset[2] * Math.sin(orb);
        const oz = shot.offset[0] * Math.sin(orb) + shot.offset[2] * Math.cos(orb);
        const camX = ai.root.position.x + ox;
        const camZ = ai.root.position.z + oz;
        const camY = Math.max(getTerrainHeight(camX, camZ) + 12, ai.root.position.y + shot.offset[1]);
        this.camera.position.set(camX, camY, camZ);
        this.camera.lookAt(ai.root.position.x, ai.root.position.y - 4.5, ai.root.position.z);
      } else {
        const cx = THREE.MathUtils.lerp(shot.p0[0], shot.p1[0], t);
        const cy = THREE.MathUtils.lerp(shot.p0[1], shot.p1[1], t);
        const cz = THREE.MathUtils.lerp(shot.p0[2], shot.p1[2], t);
        const lx = THREE.MathUtils.lerp(shot.l0[0], shot.l1[0], t);
        const ly = THREE.MathUtils.lerp(shot.l0[1], shot.l1[1], t);
        const lz = THREE.MathUtils.lerp(shot.l0[2], shot.l1[2], t);
        this.camera.position.set(cx, cy, cz);
        this.camera.lookAt(lx, ly, lz);
      }
    }

    _loop(now) {
      requestAnimationFrame((t) => this._loop(t));
      try {
        this._loopTick(now);
        if (window.HHLook && this.renderer) window.HHLook.govern(performance.now(), this.renderer, this.gfxQuality, this.started && !this.paused && !this.hangarActive);
      } catch (err) {
        console.error('[Heli-Harvest _loop error]', err);
      }
    }

    _loopTick(now) {
      // never negative: after a long load the frame timestamp can be OLDER than lastTime
      const dt = Math.max(0, Math.min(0.05, (now - this.lastTime) / 1000 || 0));
      this.lastTime = now;
      const timeSec = now / 1000;

      this._pollGamepad(dt);

      // Safety net: whenever the hangar closes by any route, return the aircraft to the orchard world
      if (this._hangarIndoor && !this.hangarActive) this._detachHeliFromHangar();
      if (
        !this._mpPreviewActive &&
        this.mp &&
        this.mp._hangarEnv &&
        this.heli &&
        this.heli.root.parent === this.mp._hangarEnv.scene
      ) {
        this.scene.add(this.heli.root);
      }

      if (this.padOrbitActive) {
        if (this.menuDroneGroup) this.menuDroneGroup.visible = false;
        this._updatePadOrbitCamera(dt, timeSec);
        this._updateTargetHudMarker();
        const orbitScene =
          this.hangarActive && this._hangarIndoor && this.hangarEnv
            ? this.hangarEnv.scene
            : this._mpPreviewActive && this.mp && this.mp._hangarEnv && this.mp._showroomActive
              ? this.mp._hangarEnv.scene
              : this.scene;
        this.renderer.render(orbitScene, this.camera);
        return;
      }

      // Never let "Click to enable the camera" overlap any modal, Pause Menu, Hangar, Invoice, or Free Cam!
      if (
        this.elCamHint &&
        !this.elCamHint.classList.contains('hidden') &&
        (!this.started ||
          this.paused ||
          this.hangarActive ||
          this.dayComplete ||
          this.optionsModalOpen ||
          this.gpModalOpen ||
          this.freeCamActive ||
          this.tutorialModalOpen ||
          this.introCutsceneActive)
      ) {
        this.elCamHint.classList.add('hidden');
      }

      // Live Cinematic Random Drone Footage on Main Menu (with AI helicopters hauling trees!)
      if (!this.started && this.readyToLaunch && !this.hangarActive) {
        this._updateMenuDroneShow(dt, timeSec);
        this._updateTargetHudMarker();
      this.renderer.render(this.scene, this.camera);
        return;
      }
      if (this.menuDroneGroup && this.menuDroneGroup.visible) {
        this.menuDroneGroup.visible = false;
      }

      if (this.replayActive) {
        this._updateReplay(dt);
        this._updateTargetHudMarker();
      this.renderer.render(this.scene, this.camera);
        return;
      }

      if (this.introCutsceneActive && this.started && !this.paused) {
        this._updateIntroCutscene(dt, timeSec);
        this._updateTargetHudMarker();
      this.renderer.render(this.scene, this.camera);
        return;
      }

      if (this.freeCamActive && this.started && !this.paused) {
        this._updateFreeCam(dt);
        if (this.musicalPadsMode && this.musicalPads) {
          this._updateMusicalPadsGameplay(dt);
        }
        if (this.mp && this.mp.active && this.mp.inShift) {
          this.mp.update(dt, this.heli);
        }
        if (this.world && this.world.update) {
          this.world.update(dt, timeSec, this.camera.position);
        }
        this._updateTargetHudMarker();
        this.renderer.render(this.scene, this.camera);
        return;
      }

      const _elFsModal = document.getElementById('fs-prompt-popup');
      const _fsModalOpen = Boolean(_elFsModal && !_elFsModal.classList.contains('hidden'));
      if (
        this.started &&
        !this.paused &&
        !this.dayComplete &&
        !this.tutorialModalOpen &&
        !this.tutorialFrozen &&
        !this.inputSetupOpen &&
        !this.flightModeModalOpen &&
        !this.gpModalOpen &&
        !this.kbModalOpen &&
        !this.optionsModalOpen &&
        !_fsModalOpen
      ) {
        if (this.bumpCooldown > 0) this.bumpCooldown -= dt;
        if (this.dropCooldown > 0) this.dropCooldown -= dt;

        // Advance the 9-minute workday clock (or 4-minute solo night overtime clock!)
        const isMinigameClockExempt = Boolean(
          this.testFlight ||
          this.tutorialActive ||
          this.tutorialPending ||
          this.wildfireMode ||
          this.supplyDropMode ||
          this.cropDustMode ||
          this.cowRoundupMode ||
          this.cowDartsMode ||
          this.courseMode ||
          this.treeThiefMode ||
          this.towerStackMode ||
          this.musicalPadsMode
        );
        if (!isMinigameClockExempt) {
          if (this.overtimeActive) {
            this.overtimeElapsed = Math.min(this.OVERTIME_DURATION_SEC, this.overtimeElapsed + dt);
          } else {
            this.dayElapsed = Math.min(this.DAY_DURATION_SEC, this.dayElapsed + dt);
          }
        }
        const dayProgress = this.wildfireMode
          ? (this.wfDayProgress !== undefined ? this.wfDayProgress : 0.58)
          : this.dayElapsed / this.DAY_DURATION_SEC;
        if (!this.wildfireMode) {
          this._updateDayClockHud();
          if (!isMinigameClockExempt) {
            if (this.overtimeActive) {
              if (this.overtimeElapsed >= this.OVERTIME_DURATION_SEC && !this.shiftEndingRTB) {
                this._triggerEndShiftRadio();
              }
            } else if (this.dayElapsed >= this.DAY_DURATION_SEC && !this.shiftEndingRTB) {
              this._triggerEndShiftRadio();
            }
          }
        }

        // Pass active target tree position for Sparrow & Peregrine's Upgraded Smart Line subtle grab magnetism
        let magnetTargetPos = null;
        const allowSmartMagnet = !(
          this.wildfireMode ||
          this.cowRoundupMode ||
          this.supplyDropMode ||
          this.cropDustMode ||
          this.cowDartsMode ||
          this.courseMode ||
          this.towerStackMode ||
          this.musicalPadsMode
        );
        if (allowSmartMagnet && this.heli.smartLineMagnet && this.heli.ropeLowered && this.heli.carriedTrees.length < this.heli.maxCapacity) {
          let bestDist = 11.0;
          for (const tm of this.world.pickerTeams) {
            if (tm.state !== 'waiting' || !tm.assignedTree || tm.assignedTree.harvested) continue;
            const tp = tm.assignedTree.position;
            const d = Math.hypot(this.heli.hookPos.x - tp.x, this.heli.hookPos.z - tp.z);
            if (d < bestDist) {
              bestDist = d;
              magnetTargetPos = new THREE.Vector3(tp.x, tp.y + 2.4, tp.z);
            }
          }
        }
        // Update live storm wind gusts during Storm Supply Drop!
        if (this.supplyDropMode) {
          this._updateStormWind(timeSec, dt);
        } else {
          this._activeWindVec = null;
        }
        const { hookSurfaceY, ropeTensionVec } = this.heli.updateLongLinePhysics(
          dt,
          (x, z) => this._getGroundSurfaceHeight(x, z),
          magnetTargetPos,
          this._activeWindVec
        );

        if (this.runActive) {
          this.runElapsed += dt;
          if (this.elRunTime) {
            this.elRunTime.textContent = `${this.runElapsed.toFixed(1)}s`;
          }
        }

        const isCdSpectating = Boolean(
          this.cowDartsMode &&
          (this.cdPhase !== 'flying' || (!this.cowDartsSolo && this.mp && this.cdActivePlayerId !== this.mp.localId))
        );
        const isCourseFrozen = Boolean(
          this.courseMode &&
          (this.coursePhase === 'countdown' ||
            this.coursePhase === 'cutscene' ||
            this.coursePhase === 'finished' ||
            (this.courseMode === 'time_trial' && this.mp && this.courseActivePlayerId !== this.mp.localId))
        );
        const isMusicalFrozen = Boolean(
          this.musicalPadsMode &&
          (this.mpadsPhase === 'countdown' || this.mpadsLocalLocked || this.mpadsLocalEliminated || this.mpadsPhase === 'round_over' || this.mpadsPhase === 'match_over')
        );
        const physRes = (isCdSpectating || isCourseFrozen || isMusicalFrozen)
          ? { groundY: 0, totalSpeed: 0, collInput: 0 }
          : this._updatePhysics(dt, ropeTensionVec);
        const { groundY, totalSpeed, collInput } = physRes;
        if (!this.cowDartsMode && !this.courseMode && !this.treeThiefMode && !this.towerStackMode && !this.musicalPadsMode) {
          this._updateFuel(dt, timeSec);
        }
        if (this.cowDartsMode && this.cowDarts) {
          this._updateCowDartsGameplay(dt, timeSec);
        } else if (this.courseMode && this.course) {
          this._updateCourseGameplay(dt, timeSec);
        } else if (this.musicalPadsMode && this.musicalPads) {
          this._updateMusicalPadsGameplay(dt, timeSec);
        } else if (this.towerStackMode && this.towerStack) {
          this._updateTowerStackGameplay(dt);
        } else if (this.treeThiefMode) {
          this._updateTreeThiefGameplay(dt);
        } else if (this.wildfireMode) {
          const isMpWfClient = Boolean(this.mp && this.mp.active && this.mp.inShift && this.mp.role !== 'host');
          this._updateWildfireGameplay(dt, timeSec);
          this.world.updateWildfire(dt, timeSec, { visualOnly: isMpWfClient });
        } else if (this.cropDustMode) {
          this._updateCropDustGameplay(dt, timeSec);
        } else if (this.supplyDropMode) {
          this._updateSupplyDropGameplay(dt, timeSec);
        } else if (this.cowRoundupMode) {
          this._updateCowRoundupGameplay(dt, timeSec);
        } else {
          this._updateLongLineHarvestAndDelivery(dt, timeSec);
          this._updateFallingTrees(dt);
          this._updateTutorial(dt, groundY);
          if (this.world.truckCrew) {
            this.world.truckCrew.update(dt, timeSec, this.heli.position, () => {
              this.treesLoaded += 1;
              this._syncScoreHud();
              this.audio.playHarvestPop();
            });
          }
        }

        const worldLightPos = (this.cowDartsMode && this.cowDarts)
          ? (this.cdPhase === 'cow_flight' && this.cowDarts.flyingCow
              ? this.cowDarts.flyingCow.pos
              : this.cdPhase === 'score_pause'
                ? this.cdLandedPos
                : this.heli.position)
          : this.heli.position;
        this.world.update(dt, timeSec, worldLightPos, this.cowDartsMode ? 0.76 : dayProgress);
        if (this.cowDartsMode && this.world && this.world.skyDome) {
          this.world.skyDome.position.set(worldLightPos.x, 0, worldLightPos.z);
        }
        this.heli.updateVisuals(dt, timeSec, groundY, hookSurfaceY, this.cowDartsMode ? 0.18 : this.world.lowLightFactor);
        if (this.mp) this.mp.update(dt, this.heli);
        if (this.vfx) {
          this.vfx.update(dt, timeSec);
          if (this.heli && this.heli.root) {
            const engineRunning = Boolean(
              this.started &&
              !this.heli.crashed &&
              !this.heli.fuelEmpty &&
              !this.hangarActive &&
              !this._mpPreviewActive &&
              this.heli.root.visible
            );
            const power = engineRunning
              ? THREE.MathUtils.clamp(
                  0.45 + (this.heli.collective || 0) * 0.75 + (this.heli.velocity ? this.heli.velocity.length() * 0.015 : 0),
                  0.35,
                  1.45
                )
              : 0;
            this.vfx.updateAircraftExhaust('local', this.heliModel || 'r22', this.heli.bodyTiltGroup || this.heli.root, {
              active: engineRunning,
              power,
              velocity: this.heli.velocity,
              dt
            });
          }
          if (this.mp && this.mp.active && this.mp.inShift && this.mp.remoteVisuals) {
            for (const [pid, vis] of this.mp.remoteVisuals.entries()) {
              if (vis && vis.root) {
                this.vfx.updateAircraftExhaust(pid, (vis.info && vis.info.heliId) || 'r22', vis.root, {
                  active: Boolean(vis.root.visible),
                  power: 0.9,
                  velocity: vis.targetVel,
                  dt
                });
              }
            }
          }
        }

        // Multiplayer mid-air helicopter-to-helicopter collision check (disabled in turn-based Cow Darts & Time Trial)
        // In Tree Thief mode: helicopters BOUNCE off each other (NO explosion!) and steal the tree!
        if (
          !this.cowDartsMode &&
          !this.musicalPadsMode &&
          this.courseMode !== 'time_trial' &&
          !((this._courseRespawnGrace || 0) > 0) &&
          this.mp &&
          this.mp.active &&
          this.mp.inShift &&
          this.heli &&
          !this.heli.crashed &&
          !this.heli.onGround &&
          this.heli.position.y - groundY > 2.2
        ) {
          const hp = this.heli.position;
          for (const [remotePid, vis] of this.mp.remoteVisuals.entries()) {
            if (!vis || !vis.root) continue;
            const rp = vis.root.position;
            const hDist = Math.hypot(rp.x - hp.x, rp.z - hp.z);
            const vDist = Math.abs(rp.y - hp.y);
            const hitH = this.treeThiefMode ? 6.4 : 5.6;
            const hitV = this.treeThiefMode ? 4.0 : 3.4;
            const heliTouch = hDist < hitH && vDist < hitV;
            let treeTouch = false;
            let ropeSlice = false;
            if (this.treeThiefMode && this.thiefHolderId === remotePid && vis.curHookPos) {
              const hk = vis.curHookPos;
              // 1. Swinging tree touch (slung tree hangs below curHookPos: hk.y - 5.2 .. hk.y + 1.2)
              const tH = Math.hypot(hk.x - hp.x, hk.z - hp.z);
              if (tH < 6.5 && hp.y >= hk.y - 5.2 && hp.y <= hk.y + 1.2) {
                treeTouch = true;
              } else {
                // 2. Rotor-blade to rope slice! Check distance from our main rotor disc (hp.y + 1.5) to rope segment (belly -> hook)
                const ax = rp.x, ay = rp.y - 0.85, az = rp.z;
                const bx = hk.x, by = hk.y, bz = hk.z;
                const abx = bx - ax, aby = by - ay, abz = bz - az;
                const abLenSq = abx * abx + aby * aby + abz * abz;
                if (abLenSq > 9.0) {
                  const rx = hp.x, ry = hp.y + 1.5, rz = hp.z;
                  const t = THREE.MathUtils.clamp(((rx - ax) * abx + (ry - ay) * aby + (rz - az) * abz) / abLenSq, 0, 1);
                  if (t > 0.16 && t < 0.86) {
                    const cx = ax + abx * t, cy = ay + aby * t, cz = az + abz * t;
                    const distRope = Math.hypot(rx - cx, ry - cy, rz - cz);
                    if (distRope < 4.2) ropeSlice = true;
                  }
                }
              }
            }
            if (heliTouch || treeTouch || ropeSlice) {
              if (this.treeThiefMode) {
                if (heliTouch && (this._thiefBounceCooldown || 0) <= 0) {
                  this._thiefBounceCooldown = 0.45;
                  // Elastic horizontal bounce apart — ZERO explosion!
                  const dx = hp.x - rp.x;
                  const dz = hp.z - rp.z;
                  const dLen = Math.hypot(dx, dz) || 1;
                  this.heli.velocity.x = (dx / dLen) * 14.5;
                  this.heli.velocity.z = (dz / dLen) * 14.5;
                  this.heli.velocity.y = Math.max(this.heli.velocity.y, 2.2);
                  if (this.audio && this.audio.playBump) this.audio.playBump();
                  const mid = hp.clone().lerp(rp, 0.5);
                  const norm = hp.clone().sub(rp);
                  if (norm.lengthSq() > 0.0001) norm.normalize();
                  else norm.set(0, 1, 0);
                  this.world.spawnBurst(mid, 0xfacc15, 12);
                  if (this.vfx) this.vfx.spawnMetalSparks(mid, norm, 1.15);
                  if (this.mp && this.mp.notifyVfx) {
                    this.mp.notifyVfx('sparks', mid, { nx: norm.x, ny: norm.y, nz: norm.z, intensity: 1.15 });
                  }
                }
                if (this.thiefHolderId === remotePid && (this._thiefStealCooldown || 0) <= 0) {
                  this._thiefStealCooldown = 1.1;
                  const me = this.mp.players.get(this.mp.localId);
                  const vic = this.mp.players.get(remotePid);
                  if (heliTouch || treeTouch) {
                    if (treeTouch && vis.curHookPos) {
                      this.world.spawnBurst(vis.curHookPos.clone(), 0x4ade80, 16);
                    }
                    this.mp.sendTreeThiefEvent({
                      kind: 'steal',
                      holderId: this.mp.localId,
                      victimId: remotePid,
                      thiefName: me ? me.name : 'Pilot',
                      victimName: vic ? vic.name : 'Pilot'
                    });
                  } else if (ropeSlice && vis.curHookPos) {
                    // Rotor blades sliced their rope -> drop tree onto ground right below hook & give victim a fresh rope!
                    const hookMid = hp.clone().setY(hp.y + 1.5).lerp(vis.curHookPos, 0.5);
                    this.world.spawnBurst(hp.clone().setY(hp.y + 1.5), 0xfef08a, 18);
                    if (this.vfx) this.vfx.spawnTreeImpact(hookMid, 'slice', 1.1);
                    if (this.mp && this.mp.notifyVfx) {
                      this.mp.notifyVfx('tree_impact', hookMid, { subKind: 'slice', intensity: 1.1 });
                    }
                    this.mp.sendTreeThiefEvent({
                      kind: 'loose',
                      x: +vis.curHookPos.x.toFixed(2),
                      z: +vis.curHookPos.z.toFixed(2),
                      victimId: remotePid,
                      slicerName: me ? me.name : 'Pilot',
                      reason: 'rope_cut'
                    });
                  }
                }
              } else if (this.towerStackMode && heliTouch) {
                // Gentle elastic bounce in Tower Stack (no mid-air explosions!)
                const dx = hp.x - rp.x;
                const dz = hp.z - rp.z;
                const dLen = Math.hypot(dx, dz) || 1;
                this.heli.velocity.x = (dx / dLen) * 10.0;
                this.heli.velocity.z = (dz / dLen) * 10.0;
                if (this.audio && this.audio.playBump) this.audio.playBump();
                const nowMs = performance.now();
                if (!this._lastMpSparkMs || nowMs - this._lastMpSparkMs > 220) {
                  this._lastMpSparkMs = nowMs;
                  const mid = hp.clone().lerp(rp, 0.5);
                  const norm = hp.clone().sub(rp);
                  if (norm.lengthSq() > 0.0001) norm.normalize();
                  else norm.set(0, 1, 0);
                  if (this.vfx) this.vfx.spawnMetalSparks(mid, norm, 1.15);
                  if (this.mp && this.mp.notifyVfx) {
                    this.mp.notifyVfx('sparks', mid, { nx: norm.x, ny: norm.y, nz: norm.z, intensity: 1.15 });
                  }
                }
              } else if (heliTouch) {
                const mid = hp.clone().lerp(rp, 0.5);
                const norm = hp.clone().sub(rp);
                if (norm.lengthSq() > 0.0001) norm.normalize();
                else norm.set(0, 1, 0);
                if (this.vfx) this.vfx.spawnMetalSparks(mid, norm, 1.15);
                if (this.mp && this.mp.notifyVfx) {
                  this.mp.notifyVfx('sparks', mid, { nx: norm.x, ny: norm.y, nz: norm.z, intensity: 1.15 });
                }
                this._triggerExplosion('MID-AIR COLLISION!');
              }
              break;
            }
          }
        }
        this._recordReplayFrame(dt);
        // Compute dramatic momentum-arrest / high-G flare load (normal gentle pitch & roll stays ~0!)
        const hv = this.heli.velocity;
        if (!this._prevAudioVel) this._prevAudioVel = hv.clone();
        const safeDt = Math.max(0.008, dt);
        const ax = (hv.x - this._prevAudioVel.x) / safeDt;
        const ay = (hv.y - this._prevAudioVel.y) / safeDt;
        const az = (hv.z - this._prevAudioVel.z) / safeDt;
        this._prevAudioVel.copy(hv);

        const horizSpd = Math.hypot(hv.x, hv.z);
        // Positive decel when pulling back / flaring to arrest forward momentum
        const decel = horizSpd > 1.0 ? -(ax * hv.x + az * hv.z) / horizSpd : 0;
        const horizAccel = Math.hypot(ax, az);
        // Speed gate: BVI blade slap only triggers when actually carrying speed (> 7 m/s) & arresting/whipping momentum!
        const speedGate = THREE.MathUtils.smoothstep(horizSpd, 6.5, 14.0);
        const arrestSignal = Math.max(0, (decel - 4.2) / 9.5);
        const hardTurnSignal = Math.max(0, (horizAccel - 7.8) / 11.5);
        const pullUpSignal = hv.y < -3.5 ? Math.max(0, (ay - 5.0) / 10.0) : 0;
        const momentumLoad = THREE.MathUtils.clamp(
          speedGate * Math.max(arrestSignal, hardTurnSignal) + pullUpSignal * 0.75,
          0,
          1
        );

        this.audio.updateRotor(
          !this.heli.crashed && !this.heli.fuelEmpty,
          Math.min(1, totalSpeed / 32 + this.heli.collective * 0.35),
          collInput > 0,
          false,
          {
            collective: this.heli.collective,
            grounded: this.heli.position.y - groundY < 2.2,
            loadRatio: this.heli.carriedTrees.length / Math.max(1, this.heli.maxCapacity || 1),
            inCockpit: this.cameraMode === 1,
            momentumLoad,
            dt
          }
        );

        this._updateCamera(dt);

        // Throttle 2D GPS MFD & 3D Cockpit display redraws to 20 Hz for silky-smooth 60 FPS WebGL rendering
        this.gpsHudAccum += dt;
        if (this.gpsHudAccum >= 0.05) {
          this.gpsHudAccum = 0;
          this._updateGps(timeSec, groundY);
          this._updateCockpitDisplays(timeSec, groundY);
        }
      }

      this._updateTargetHudMarker();
      this.renderer.render(this.scene, this.camera);
    }

    _toggleFreeCam(forceState = null) {
      const next = forceState !== null ? Boolean(forceState) : !this.freeCamActive;
      this.freeCamActive = next;
      const banner = document.getElementById('freecam-banner');
      if (banner) banner.classList.toggle('hidden', !next);

      if (next) {
        // Initialize free cam from current camera pose
        this.freeCamPos = this.camera.position.clone();
        const dir = new THREE.Vector3();
        this.camera.getWorldDirection(dir);
        this.freeCamYaw = Math.atan2(-dir.x, -dir.z);
        this.freeCamPitch = Math.asin(THREE.MathUtils.clamp(dir.y, -0.98, 0.98));
        if (this.musicalPadsMode && this.mpadsLocalEliminated && this.audio) {
          this.audio.updateRotor(false, 0, false, false);
        }
        // Close pause menu so user flies Free Cam immediately
        if (this.paused) {
          this.paused = false;
          if (this.elPauseMenu) this.elPauseMenu.classList.add('hidden');
        }
        // Wire mouse-drag AND pointer-lock look once
        if (!this._freeCamMouseBound && this.renderer && this.renderer.domElement) {
          this._freeCamMouseBound = true;
          this._freeCamDragging = false;
          let lastX = 0, lastY = 0;
          const dom = this.renderer.domElement;
          dom.addEventListener('mousedown', (ev) => {
            if (!this.freeCamActive) return;
            this._freeCamDragging = true;
            lastX = ev.clientX;
            lastY = ev.clientY;
          });
          window.addEventListener('mouseup', () => {
            this._freeCamDragging = false;
          });
          window.addEventListener('mousemove', (ev) => {
            if (!this.freeCamActive) return;
            const locked = document.pointerLockElement === dom;
            if (!this._freeCamDragging && !locked) return;
            const dx = locked ? (ev.movementX || 0) : (ev.clientX - lastX);
            const dy = locked ? (ev.movementY || 0) : (ev.clientY - lastY);
            lastX = ev.clientX;
            lastY = ev.clientY;
            this.freeCamYaw -= dx * 0.0045;
            this.freeCamPitch = THREE.MathUtils.clamp(this.freeCamPitch - dy * 0.0045, -1.48, 1.48);
          });
        }
      }
    }

    _updateFreeCam(dt) {
      if (!this.freeCamPos) this.freeCamPos = this.camera.position.clone();
      const lookSpd = 1.85;
      if (this.keys['ArrowLeft']) this.freeCamYaw += lookSpd * dt;
      if (this.keys['ArrowRight']) this.freeCamYaw -= lookSpd * dt;
      if (this.keys['ArrowUp']) this.freeCamPitch = Math.min(1.48, this.freeCamPitch + lookSpd * 0.8 * dt);
      if (this.keys['ArrowDown']) this.freeCamPitch = Math.max(-1.48, this.freeCamPitch - lookSpd * 0.8 * dt);

      // Gamepad Free Cam controls (Left Stick = move, Right Stick = look, RT/A = up, LT/B = down, LB/L3 = boost)
      let gpFwd = 0, gpStrafe = 0, gpUp = 0, gpBoost = false;
      try {
        const pads = navigator.getGamepads ? navigator.getGamepads() : [];
        let pad = null;
        for (let i = 0; i < pads.length; i++) {
          if (pads[i] && pads[i].connected) { pad = pads[i]; break; }
        }
        if (pad) {
          const dz = (v) => (Math.abs(v || 0) < 0.14 ? 0 : v);
          gpStrafe = dz(pad.axes[0]);
          gpFwd = -dz(pad.axes[1]);
          const rx = dz(pad.axes[2]);
          const ry = dz(pad.axes[3]);
          this.freeCamYaw -= rx * lookSpd * 1.15 * dt;
          this.freeCamPitch = THREE.MathUtils.clamp(this.freeCamPitch - ry * lookSpd * 0.9 * dt, -1.48, 1.48);
          const b = pad.buttons || [];
          const bVal = (idx) => (b[idx] ? (typeof b[idx].value === 'number' ? b[idx].value : (b[idx].pressed ? 1 : 0)) : 0);
          gpUp = (bVal(7) > 0.15 ? bVal(7) : (bVal(0) > 0.5 ? 1 : 0)) - (bVal(6) > 0.15 ? bVal(6) : (bVal(1) > 0.5 ? 1 : 0));
          gpBoost = bVal(4) > 0.5 || bVal(10) > 0.5;
        }
      } catch (_) {}

      const euler = new THREE.Euler(this.freeCamPitch, this.freeCamYaw, 0, 'YXZ');
      this.camera.quaternion.setFromEuler(euler);

      const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
      const speed = (this.keys['ShiftLeft'] || this.keys['ShiftRight'] || gpBoost) ? 220 : 65;

      if (this.keys['KeyW']) this.freeCamPos.addScaledVector(forward, speed * dt);
      if (this.keys['KeyS']) this.freeCamPos.addScaledVector(forward, -speed * dt);
      if (this.keys['KeyD']) this.freeCamPos.addScaledVector(right, speed * dt);
      if (this.keys['KeyA']) this.freeCamPos.addScaledVector(right, -speed * dt);
      if (this.keys['Space'] || this.keys['KeyE']) this.freeCamPos.y += speed * 0.75 * dt;
      if (this.keys['KeyC'] || this.keys['KeyQ'] || this.keys['ControlLeft']) this.freeCamPos.y -= speed * 0.75 * dt;

      if (gpFwd !== 0) this.freeCamPos.addScaledVector(forward, gpFwd * speed * dt);
      if (gpStrafe !== 0) this.freeCamPos.addScaledVector(right, gpStrafe * speed * dt);
      if (gpUp !== 0) this.freeCamPos.y += gpUp * speed * 0.75 * dt;

      const minY = getTerrainHeight(this.freeCamPos.x, this.freeCamPos.z) + 1.6;
      if (this.freeCamPos.y < minY) this.freeCamPos.y = minY;
      this.camera.position.copy(this.freeCamPos);
    }

    _updateTargetHudMarker() {
      if (!this._elTgtMarker) {
        this._elTgtMarker = document.getElementById('hud-tgt-marker');
        this._elTgtLabel = this._elTgtMarker ? this._elTgtMarker.querySelector('.hud-tgt-label') : null;
      }
      const el = this._elTgtMarker;
      if (!el) return;
      const lbl = this._elTgtLabel;
      const baseOk =
        this.started &&
        !this.paused &&
        !this.hangarActive &&
        !this.replayActive &&
        !this.introCutsceneActive &&
        !this.dayComplete &&
        !this.padOrbitActive &&
        !this.freeCamActive &&
        !this.tutorialModalOpen &&
        !this.courseMode;

      let wx = null, wy = null, wz = null, tag = 'TGT';
      if (baseOk && this.treeThiefMode && this.mp) {
        if (this.thiefHolderId === this.mp.localId) {
          wx = TRUCK_DROP_POS.x;
          wy = TRUCK_DROP_POS.y + 4.5;
          wz = TRUCK_DROP_POS.z;
          tag = 'DROP';
        } else if (this.thiefHolderId) {
          const vis = this.mp.remoteVisuals.get(this.thiefHolderId);
          if (vis && vis.root) {
            wx = vis.root.position.x;
            wy = vis.root.position.y + 3.5;
            wz = vis.root.position.z;
            tag = 'STEAL';
          }
        } else if (this.thiefLooseTree) {
          wx = this.thiefLooseTree.pos.x;
          wy = this.thiefLooseTree.pos.y + 4.5;
          wz = this.thiefLooseTree.pos.z;
          tag = 'TREE';
        } else if (this.selectedTree && !this.selectedTree.harvested) {
          wx = this.selectedTree.position.x;
          wy = this.selectedTree.position.y + 6.5;
          wz = this.selectedTree.position.z;
          tag = 'TREE';
        }
      } else if (
        baseOk &&
        ((this.wildfireMode && this.wfAwaitingLanding) ||
          (this.cowRoundupMode && this.cowRoundupDone) ||
          (this.supplyDropMode && this.supplyDropDone) ||
          (this.cropDustMode && (this.cropDustDone || this.shiftEndingRTB || (this.cropChemLevel || 0) <= 0.5)))
      ) {
        const cropHome = this.cropDustMode && (this.cropDustDone || this.shiftEndingRTB);
        const landAt = cropHome ? this._getCropHomePad() : FUEL_PAD_CENTER;
        wx = landAt.x;
        wy = landAt.y + 4.5;
        wz = landAt.z;
        tag = (this.cropDustMode && !cropHome) ? 'REFILL' : 'LAND';
      } else if (baseOk && this.towerStackMode && this.towerStack) {
        const mySlot = (!this.towerSoloMode && this.mp && this.mp.active && this.mp.inShift) ? this.mp.getLocalSlotIndex() : 0;
        const myPad = this.towerStack.getPad(mySlot);
        if (myPad) {
          if (this.heli.carriedTrees.length > 0) {
            const top = this.towerStack.getTopTargetPos(mySlot);
            wx = top.x;
            wy = top.y + 3.0;
            wz = top.z;
            tag = 'STACK';
          } else {
            wx = myPad.stageX;
            wy = myPad.stageY + 3.5;
            wz = myPad.stageZ;
            tag = 'CRATE';
          }
        }
      } else if (baseOk && this.cropDustMode && !this.cropDustDone) {
        const nf = this._getNearestPendingCropField();
        if (nf) {
          wx = nf.cx;
          wy = getTerrainHeight(nf.cx, nf.cz) + 10.0;
          wz = nf.cz;
          tag = 'DUST';
        }
      } else if (baseOk && this.supplyDropMode && !this.supplyDropDone) {
        if (this.heli.carriedTrees.length > 0) {
          const nc = this._getNearestPendingSupplyCabin();
          if (nc) {
            wx = nc.x;
            wy = nc.y + 6.0;
            wz = nc.z;
            tag = 'FARM';
          }
        } else {
          const cr = this._getNearestAvailableSupplyCrate();
          if (cr) {
            wx = cr.x;
            wy = cr.y + 3.0;
            wz = cr.z;
            tag = 'CRATE';
          }
        }
      } else if (baseOk && this.cowRoundupMode && !this.cowRoundupDone) {
        if (this.heli.carriedTrees.length > 0 && this.world.cowFarmerTarget) {
          wx = this.world.cowFarmerTarget.centerX;
          wy = this.world.cowFarmerTarget.centerY + 12.0;
          wz = this.world.cowFarmerTarget.centerZ;
          tag = 'FARM';
        } else {
          const nc = this._getNearestRunawayCow();
          if (nc) {
            wx = nc.x;
            wy = getTerrainHeight(nc.x, nc.z) + 3.0;
            wz = nc.z;
            tag = 'COW';
          }
        }
      } else if (
        baseOk &&
        !this.wildfireMode &&
        !this.cowRoundupMode &&
        this.selectedTree &&
        !this.selectedTree.harvested &&
        this.world &&
        this.world.targetRing &&
        this.world.targetRing.visible
      ) {
        const tp = this.selectedTree.position;
        wx = tp.x;
        wy = tp.y + 3.2;
        wz = tp.z;
        tag = 'TGT';
      }

      if (wx === null) {
        el.classList.add('hidden');
        return;
      }
      if (lbl && lbl.textContent !== tag) lbl.textContent = tag;
      if (!this._tgtProjVec) this._tgtProjVec = new THREE.Vector3();
      this._tgtProjVec.set(wx, wy, wz);
      this.camera.updateMatrixWorld();
      this._tgtProjVec.project(this.camera);
      // Hide when behind the camera
      if (this._tgtProjVec.z > 1.0) {
        el.classList.add('hidden');
        return;
      }
      const w = window.innerWidth;
      const h = window.innerHeight;
      const sx = (this._tgtProjVec.x * 0.5 + 0.5) * w;
      const sy = (-this._tgtProjVec.y * 0.5 + 0.5) * h;
      if (sx < -40 || sx > w + 40 || sy < -40 || sy > h + 40) {
        el.classList.add('hidden');
        return;
      }
      el.classList.remove('hidden');
      el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
    }

    _updateStormWind(timeSec, dt = 0.016) {
      if (!this.stormWind) return;
      if (!this._stormGust) {
        this._stormGust = {
          active: false,
          cooldown: 3.4,
          elapsed: 0,
          duration: 2.1,
          peakAddKt: 24,
          shearRad: 0.12
        };
      }
      const g = this._stormGust;
      let gustIntensity = 0;
      const stepDt = Math.min(0.08, Math.max(0.001, dt || 0.016));

      if (g.active) {
        g.elapsed += stepDt;
        const p = g.elapsed / g.duration;
        if (p >= 1.0) {
          g.active = false;
          g.elapsed = 0;
          // Lull between brief strong gusts: 4.8 - 9.2 seconds
          g.cooldown = 4.8 + Math.random() * 4.4;
          gustIntensity = 0;
        } else {
          // Sharp crisp ramp-up (first 24%), punchy peak, smooth decay (remaining 76%)
          if (p < 0.24) {
            const u = p / 0.24;
            gustIntensity = Math.sin(u * Math.PI * 0.5);
          } else {
            const u = (p - 0.24) / 0.76;
            gustIntensity = Math.cos(u * Math.PI * 0.5);
            gustIntensity = gustIntensity * gustIntensity;
          }
        }
      } else {
        g.cooldown -= stepDt;
        if (g.cooldown <= 0) {
          g.active = true;
          g.elapsed = 0;
          // Brief, strong gust lasting 1.8 - 2.6 seconds, surging +20 to +28 kt!
          g.duration = 1.8 + Math.random() * 0.8;
          g.peakAddKt = 20 + Math.random() * 8;
          g.shearRad = ((Math.random() - 0.5) * 28 * Math.PI) / 180;
        }
      }

      // Calm-to-moderate baseline breeze with subtle organic shimmer + strong brief gust spike
      const baseKt = (this.stormWindBaseKt || 11) + Math.sin(timeSec * 0.7) * 1.4 + Math.cos(timeSec * 1.6) * 0.8;
      const totalKt = Math.max(6, baseKt + g.peakAddKt * gustIntensity);
      const spdMs = totalKt * 0.5144;
      const curRad = (this.stormWind.baseAngleRad !== undefined ? this.stormWind.baseAngleRad : this.stormWind.angleRad) + g.shearRad * gustIntensity;
      const dirX = Math.sin(curRad);
      const dirZ = -Math.cos(curRad);

      this.stormWind.angleRad = curRad;
      this.stormWind.dirX = dirX;
      this.stormWind.dirZ = dirZ;
      this.stormWind.deg = ((Math.round((curRad * 180) / Math.PI) % 360) + 360) % 360;
      this.stormWind.speedKt = Math.round(totalKt);
      this.stormWind.gustIntensity = gustIntensity;

      if (!this._activeWindVec) this._activeWindVec = { x: 0, z: 0 };
      this._activeWindVec.x = dirX * spdMs;
      this._activeWindVec.z = dirZ * spdMs;
      if (this.world) {
        this.world.stormWindVec = this._activeWindVec;
        this.world.stormGustIntensity = gustIntensity;
      }
    }

    _getNearestPendingSupplyCabin() {
      const cabins = (this.world && this.world.supplyCabins) || [];
      let best = null;
      let bestD = Infinity;
      const px = this.heli.position.x;
      const pz = this.heli.position.z;
      for (let i = 0; i < cabins.length; i++) {
        const c = cabins[i];
        if (c.delivered) continue;
        const d = Math.hypot(c.x - px, c.z - pz);
        if (d < bestD) {
          bestD = d;
          best = c;
        }
      }
      return best;
    }

    // Where to land when the crop dusting is done: your own helipad in multiplayer, the fuel pad in solo
    _getCropHomePad() {
      const pad = this.mp && this.mp.active && this.mp.inShift ? this.mp.getCoopPadForSlot(this.mp.getLocalSlotIndex()) : null;
      return pad || FUEL_PAD_CENTER;
    }

    _getNearestPendingCropField() {
      const fields = (this.world && this.world.cropDustFields) || [];
      let best = null;
      let bestD = Infinity;
      const px = this.heli ? this.heli.position.x : 0;
      const pz = this.heli ? this.heli.position.z : 0;
      for (let i = 0; i < fields.length; i++) {
        const f = fields[i];
        if (f.completed || f.mine === false) continue; // versus: only ever point at your own fields
        const d = Math.hypot(f.cx - px, f.cz - pz);
        if (d < bestD) {
          bestD = d;
          best = f;
        }
      }
      return best;
    }

    _syncCropDustHud() {
      const hud = document.getElementById('cropdust-hud');
      if (!hud) return;
      hud.classList.toggle('hidden', !this.cropDustMode);
      if (!this.cropDustMode) return;
      const elLbl = document.getElementById('cd-fields-lbl');
      const elPct = document.getElementById('cd-chem-pct');
      const elBar = document.getElementById('cd-chem-bar');
      const elHint = document.getElementById('cd-spray-hint');
      const chem = Math.max(0, Math.min(100, Math.round(this.cropChemLevel || 0)));
      if (elLbl) elLbl.textContent = `CROP DUSTING · FIELDS ${this.cropFieldsCompleted || 0}/${this.cropFieldsTotal || 6} (${this.cropCoveragePct || 0}%)`;
      if (elPct) elPct.textContent = `CHEM ${chem}%`;
      if (elBar) {
        elBar.style.width = `${chem}%`;
        elBar.style.background = chem <= 15
          ? 'linear-gradient(90deg,#ef4444,#f87171)'
          : chem <= 35
            ? 'linear-gradient(90deg,#f59e0b,#fde047)'
            : 'linear-gradient(90deg,#84cc16,#bef264)';
      }
      if (elHint) {
        const versus = this.cropDustMpMode === 'dust_devil';
        if (this.shiftEndingRTB && versus) {
          elHint.textContent = 'SHIFT OVER! Return and land on your helipad to finish!';
        } else if (this.cropDustDone) {
          elHint.textContent = 'ALL FIELDS DUSTED! Return and land on the Fuel Truck to finish!';
        } else if (chem <= 0) {
          elHint.textContent = 'CHEMICAL TANK EMPTY! Land at the Fuel Truck to refill fuel & chemicals!';
        } else {
          elHint.textContent = versus
            ? 'Your fields have YELLOW borders · Fly low (< 22m) · Hold Space / A to Spray · Refill at Fuel Truck'
            : 'Fly low (< 22m) over highlighted yellow fields · Hold Space / A to Spray · Refill at Fuel Truck';
        }
      }
    }

    _startCropDustMode(job = null) {
      this._teardownAllMinigames();
      this.job = job;
      if (this.audio && this.audio.stopTitleMusic) this.audio.stopTitleMusic(350);
      if (this.audio && this.audio.stopRadioVoice) this.audio.stopRadioVoice();
      if (this.audio && this.audio.setMenuSilent) this.audio.setMenuSilent(false);
      if (this.audio) this.audio.init();

      this.started = true;
      this.paused = false;
      this.dayComplete = false;
      this.shiftEndingRTB = false;
      this.endShiftFading = false;
      this.padOrbitActive = false;
      this.hangarActive = false;
      this.tutorialActive = false;
      this.tutorialPending = false;
      this.tutorialModalOpen = false;
      this.tutorialFrozen = false;
      this.introCutsceneActive = false;
      this.dayElapsed = 0;

      if (this.elPauseMenu) this.elPauseMenu.classList.add('hidden');
      if (this.elLoading) this.elLoading.classList.add('fade-out');
      if (this.elMfdWrap) this.elMfdWrap.classList.remove('hidden');
      if (this.elFuelWrap) this.elFuelWrap.classList.remove('hidden');
      if (this.elScoreWrap) this.elScoreWrap.classList.add('hidden');

      // Ensure a bright summer/autumn valley farmland map is active
      if (this.world.wildfireMode || this.world.stormMode || !this.world.trees || this.world.trees.length === 0) {
        this._regenerateWorldMap({ season: 'summer' });
      }
      this.world._setHarvestPropsVisible(false);
      this.world.setTargetTree(null);
      this.world.setTruckTargetVisible(false);

      const info = this.world.startCropDusting({ fieldCount: job ? job.count : 6 });
      this.cropDustMode = true;
      this.cropDustDone = false;
      this.cropDustCompletedThisShift = false;
      this.cropDustElapsedSec = 0;
      this.cropChemLevel = 100;
      this.cropFieldsCompleted = 0;
      this.cropFieldsTotal = info.fieldCount || 6;
      this.cropCoveragePct = 0;
      this._cropHighWarnCd = 0;
      this._cropEmptyWarned = false;

      this._resetFlight();
      if (this.heli) {
        this.heli.setBambiBucketMode(false);
        this.heli.setCropDustMode(true);
        this.heli.fuel = 100;
        this.heli.fuelEmpty = false;
      }
      this._syncCropDustHud();
      this._showDropToast(`CROP DUSTING · SPRAY ALL ${this.cropFieldsTotal} HIGHLIGHTED FARM FIELDS!`, 'bullseye');
      this._playRadioTransmission(
        'cropdust_start',
        "Pilot, this is your flight controller. Local farmers have contracted us to crop dust some of their fields. They're marked on your tac map.",
        null,
        null,
        'FLIGHT CONTROLLER'
      );
      this._relockCameraIfEnabled();
    }

    _updateCropDustGameplay(dt, timeSec) {
      if (!this.cropDustMode || !this.heli || !this.world) return;
      if (!this.cropDustDone) {
        this.cropDustElapsedSec = (this.cropDustElapsedSec || 0) + dt;
      }
      if (this._cropHighWarnCd > 0) this._cropHighWarnCd = Math.max(0, this._cropHighWarnCd - dt);
      this.world.updateCropDusting(dt, timeSec);

      // Check keyboard Spacebar OR Gamepad A button held to spray!
      let gpSpray = false;
      try {
        const pads = navigator.getGamepads ? navigator.getGamepads() : [];
        for (let i = 0; i < pads.length; i++) {
          if (pads[i] && pads[i].connected && pads[i].buttons && pads[i].buttons[0] && pads[i].buttons[0].pressed) {
            gpSpray = true;
            break;
          }
        }
      } catch (_) {}
      const versusOver = this.cropDustMpMode === 'dust_devil' && this.shiftEndingRTB; // fields are locked once someone wins
      const wantSpray = Boolean((this.keys['Space'] || gpSpray) && !versusOver && !this.heli.crashed && !this.heli.onGround);
      const canSpray = wantSpray && (this.cropChemLevel || 0) > 0;
      this._localCropSpraying = canSpray;
      const isMpCd = Boolean(this.mp && this.mp.active && this.mp.inShift && (this.cropDustMpMode === 'team_cropdust' || this.cropDustMpMode === 'dust_devil'));
      const isDustDevil = isMpCd && this.cropDustMpMode === 'dust_devil';
      const mySlot = isMpCd ? this.mp.getLocalSlotIndex() : -1;

      // Live row-by-row green swath visuals for remote human & AI crop-dusting helicopters (zero extra network bandwidth!)
      if (isMpCd && this.mp && this.mp.remoteVisuals) {
        const remRight = new THREE.Vector3();
        for (const [pid, vis] of this.mp.remoteVisuals.entries()) {
          if (!vis || !vis.root || !vis.cropDustMode || !vis.isSpraying) continue;
          const pInfo = this.mp.players.get(pid);
          const pSlot = pInfo && typeof pInfo.slotIdx === 'number' ? pInfo.slotIdx : -1;
          remRight.set(1, 0, 0).applyQuaternion(vis.root.quaternion);
          this.world.sprayCropSwath(vis.root.position, remRight, 6.5, isDustDevil && pSlot >= 0 ? { ownerSlot: pSlot } : {});
        }
      }

      if (canSpray) {
        // ~38 seconds of continuous spraying per full chemical tank -> requires 1-2 quick Fuel Truck refills!
        const _chemCapMult = (this._getActiveHeliSpec && this._getActiveHeliSpec().tankCapMult) || 1.0;
        this.cropChemLevel = Math.max(0, (this.cropChemLevel || 0) - (2.6 / _chemCapMult) * dt);
        this.heli.updateCropSpray(dt, true, getTerrainHeight);

        const gY = getTerrainHeight(this.heli.position.x, this.heli.position.z);
        const agl = this.heli.position.y - gY;
        if (agl <= 22.0) {
          const rightVec = new THREE.Vector3(1, 0, 0).applyQuaternion(this.heli.quaternion);
          const res = this.world.sprayCropSwath(this.heli.position, rightVec, 6.5, isDustDevil ? { ownerSlot: mySlot } : {});
          this.cropFieldsCompleted = res.completedFields;
          this.cropFieldsTotal = res.totalFields;
          this.cropCoveragePct = res.totalPct;

          if (res.newlyCompletedFields && res.newlyCompletedFields.length > 0) {
            for (const f of res.newlyCompletedFields) {
              this.audio.playChaChing();
              this._showDropToast(`${f.name.toUpperCase()} COMPLETE! (${res.completedFields}/${res.totalFields})`, 'bullseye');
              if (isMpCd) {
                const me = this.mp.players.get(this.mp.localId);
                if (me) {
                  me.trees = (me.trees || 0) + 1;
                  me.score = (me.score || 0) + 3000;
                }
                this.mp.sendCropDustEvent({
                  kind: 'field_done',
                  pilotId: this.mp.localId,
                  pilotName: (me && me.name) || 'Pilot',
                  fieldIdx: f.idx
                });
              }
            }
            if (res.completedFields >= res.totalFields && !this.cropDustDone) {
              this.cropDustDone = true;
              this.cropDustCompletedThisShift = true;
              if (isDustDevil) {
                const me = this.mp.players.get(this.mp.localId);
                this.mp.sendCropDustEvent({
                  kind: 'dust_devil_done',
                  winnerId: this.mp.localId,
                  winnerName: (me && me.name) || 'Pilot'
                });
              } else {
                this.shiftEndingRTB = true;
                this.audio.playBullseye();
                this._showDropToast('ALL FIELDS DUSTED! RETURN TO HELIPAD TO FINISH!', 'bullseye');
                this._playRadioTransmission(
                  'cropdust_win',
                  'Pilot, this is your flight controller. That ought to do it for now. Go ahead and proceed to the fuel truck and end your shift.',
                  null,
                  null,
                  'FLIGHT CONTROLLER'
                );
              }
            } else {
              this._playRadioTransmission(
                'cropdust_field_done',
                'Field dusted clean! Move on to the next highlighted crop field.',
                null,
                null,
                'FARM DISPATCH'
              );
            }
          }
        } else if (this._cropHighWarnCd <= 0) {
          this._cropHighWarnCd = 3.5;
          this._showDropToast('FLY LOWER TO DUST CROPS (< 22m AGL)', 'warn');
        }

        if (this.cropChemLevel <= 0 && !this._cropEmptyWarned && !this.cropDustDone) {
          this._cropEmptyWarned = true;
          if (this.audio && this.audio.playLowFuelAlarm) this.audio.playLowFuelAlarm();
          this._showDropToast('CHEMICAL TANK EMPTY — RETURN TO FUEL TRUCK TO REFILL!', 'warn');
          this._playRadioTransmission(
            'cropdust_refill',
            'Spray tank is dry! Head back to the fuel truck to top off your fuel and chemicals.',
            null,
            null,
            'FARM DISPATCH'
          );
        }
        this._syncCropDustHud();
      } else {
        this.heli.updateCropSpray(dt, false, getTerrainHeight);
        if (wantSpray && (this.cropChemLevel || 0) <= 0 && !this._cropEmptyWarned && !this.cropDustDone) {
          this._cropEmptyWarned = true;
          this._showDropToast('CHEMICAL TANK EMPTY — REFILL AT FUEL TRUCK!', 'warn');
        }
      }
    }

    _getNearestAvailableSupplyCrate() {
      const crates = (this.world && this.world.supplyCrates) || [];
      let best = null;
      let bestD = Infinity;
      const px = this.heli.position.x;
      const pz = this.heli.position.z;
      for (let i = 0; i < crates.length; i++) {
        const c = crates[i];
        if (c.pickedUp) continue;
        const d = Math.hypot(c.x - px, c.z - pz);
        if (d < bestD) {
          bestD = d;
          best = c;
        }
      }
      return best;
    }

    _startSupplyDropMode(job = null) {
      this._teardownAllMinigames();
      this.job = job;

      // Regenerate a fresh snowy winter map for the blizzard supply airlift!
      this.world.regenerateMap({ season: 'winter' });
      this._buildTopoMapCanvas();

      this.supplyDropMode = true;
      this._hasPlayedFirstShift = true;
      this._forceMapRegenNextShift = true;
      this.supplyDropDone = false;
      this.supplyDropCompletedThisShift = false;
      this.supplyElapsedSec = 0;
      this.supplyDelivered = 0;
      this.fallingSupplies = [];

      // Roll night-blizzard wind direction & gusty profile (10-13 kt baseline, surging to 32-40 kt in brief gusts!)
      const windDeg = Math.floor(Math.random() * 360);
      const windRad = (windDeg * Math.PI) / 180;
      this.stormWindBaseKt = 10 + Math.floor(Math.random() * 4);
      this.stormWind = {
        dirX: Math.sin(windRad),
        dirZ: -Math.cos(windRad),
        angleRad: windRad,
        baseAngleRad: windRad,
        deg: windDeg,
        speedKt: this.stormWindBaseKt,
        gustIntensity: 0
      };
      this._stormGust = {
        active: false,
        cooldown: 3.2,
        elapsed: 0,
        duration: 2.1,
        peakAddKt: 24,
        shearRad: 0.14
      };
      this._updateStormWind(performance.now() / 1000, 0.016);

      this.started = true;
      this.paused = false;
      this.dayElapsed = this.DAY_DURATION_SEC * 0.5;
      this.dayComplete = false;
      this.shiftEndingRTB = false;
      this.endShiftFading = false;
      this.padOrbitActive = false;
      this.hangarActive = false;
      this.tutorialActive = false;
      this.tutorialPending = false;
      this.tutorialFrozen = false;
      this.tutorialModalOpen = false;
      this.introCutsceneActive = true;
      this.introCutsceneKind = 'supply';
      this.introCutsceneTime = 0;
      this._hideRadioCaption();
      if (this.elFadeCurtain) this.elFadeCurtain.classList.remove('active');
      if (this.elSummaryModal) this.elSummaryModal.classList.add('hidden');
      if (this.elRadioBanner) this.elRadioBanner.classList.add('hidden');
      if (this.elHangarOverlay) this.elHangarOverlay.classList.add('hidden');
      if (this.elPauseMenu) this.elPauseMenu.classList.add('hidden');
      if (this.elPauseOverlay) this.elPauseOverlay.classList.add('hidden');
      if (this.elLoading) this.elLoading.classList.add('fade-out');
      const supModal = document.getElementById('supply-result-modal');
      if (supModal) supModal.classList.add('hidden');
      if (this.elScoreWrap) this.elScoreWrap.classList.remove('hidden');
      if (this.elMfdWrap) this.elMfdWrap.classList.remove('hidden');
      if (this.elFuelWrap) this.elFuelWrap.classList.remove('hidden');

      this.world._setHarvestPropsVisible(false);
      this.world.setTargetTree(null);
      this.world.setTruckTargetVisible(false);
      this._resetFlight();
      this.heli.setBambiBucketMode(false);
      this.heli.fuel = 100;
      this.heli.fuelEmpty = false;

      const info = this.world.startSupplyDrop(job ? { maxCabins: job.count } : {});
      this.supplyTotal = info.totalCabins;
      this.supplyDelivered = 0;
      if (this.elLoaded) this.elLoaded.textContent = `0/${this.supplyTotal} FARMS`;
      this._updateDayClockHud();
      this._updateGps(performance.now() / 1000, FUEL_PAD_CENTER.y);
      this._syncKidModeUi();
      this.lastTime = performance.now();

      if (this.audio && this.audio.stopTitleMusic) this.audio.stopTitleMusic(400);
      if (this.audio && this.audio.setMenuSilent) this.audio.setMenuSilent(false);
      this._showDropToast(`WINTER STORM AIRLIFT! DELIVER ${this.supplyTotal} CRATES TO THE FARMS (${job ? `$${job.pay.toLocaleString()}` : '$3,000 EA.'})`, 'bullseye');

      // Play Flight Controller's Supply Drop intro audio during the 2-shot opening drone cinematic!
      this._playRadioTransmission(
        'supply_intro',
        'Pilot, this is your Flight Controller. Storms have knocked out power and roads in the area. There are supplies next to the truck. Deliver them to the farms.',
        () => {
          this.introCutsceneActive = false;
          this.introCutsceneKind = null;
          this._relockCameraIfEnabled();
        },
        null,
        'FLIGHT CONTROLLER'
      );
    }

    _updateSupplyDropGameplay(dt, timeSec) {
      if (!this.supplyDropDone) {
        this.supplyElapsedSec = (this.supplyElapsedSec || 0) + dt;
      }

      // 1. Update airborne released supply crates (gravity + storm wind drift!)
      if (this.fallingSupplies && this.fallingSupplies.length > 0) {
        for (let i = this.fallingSupplies.length - 1; i >= 0; i--) {
          const fs = this.fallingSupplies[i];
          fs.velocity.y -= 19.6 * dt;
          if (this._activeWindVec) {
            fs.velocity.x += (this._activeWindVec.x - fs.velocity.x) * 0.28 * dt;
            fs.velocity.z += (this._activeWindVec.z - fs.velocity.z) * 0.28 * dt;
          }
          fs.mesh.position.addScaledVector(fs.velocity, dt);
          fs.mesh.rotation.x += dt * fs.spinX;
          fs.mesh.rotation.z += dt * fs.spinZ;

          const wx = fs.mesh.position.x;
          const wz = fs.mesh.position.z;
          const groundY = getTerrainHeight(wx, wz);
          if (fs.mesh.position.y <= groundY + 0.85) {
            const impactSpd = Math.abs(fs.velocity.y);
            this.scene.remove(fs.mesh);
            this.fallingSupplies.splice(i, 1);

            let hitCabin = null;
            const cabins = this.world.supplyCabins || [];
            for (let c = 0; c < cabins.length; c++) {
              const cab = cabins[c];
              if (cab.delivered) continue;
              if (Math.hypot(wx - cab.x, wz - cab.z) <= 15.5) {
                hitCabin = cab;
                break;
              }
            }

            if (hitCabin && impactSpd <= 15.5) {
              if (this.mp && this.mp.active && this.mp.inShift) {
                const me = this.mp.players.get(this.mp.localId);
                if (me) {
                  me.trees = (me.trees || 0) + 1;
                  me.score = (me.score || 0) + 1;
                }
                this.mp.sendSupplyEvent({
                  kind: 'deliver',
                  cabinIdx: hitCabin.idx,
                  wx: +wx.toFixed(2),
                  wz: +wz.toFixed(2),
                  pilotName: me ? me.name : 'Pilot'
                });
              } else {
                this.world.placeDeliveredSupplyCrate(hitCabin, wx, wz);
                this.supplyDelivered += 1;
                if (this.elLoaded) this.elLoaded.textContent = `${this.supplyDelivered}/${this.supplyTotal} FARMS`;
                this.audio.playChaChing();

                if (this.supplyDelivered >= this.supplyTotal && !this.supplyDropDone) {
                  this.supplyDropDone = true;
                  this.supplyDropCompletedThisShift = true;
                  this.shiftEndingRTB = true;
                  this._showDropToast(`ALL FARMS SUPPLIED! +$${this._jobReward(this.supplyTotal, this.supplyTotal, 3000).toLocaleString()}! RETURN TO FUEL TRUCK`, 'bullseye');
                  this._playRadioTransmission(
                    'supply_win',
                    "Excellent work, pilot. That should hold 'em over until the storm passes. Get back to base.",
                    null,
                    null,
                    'FLIGHT CONTROLLER'
                  );
                } else {
                  this._showDropToast(`SUPPLIES DELIVERED TO ${hitCabin.name.toUpperCase()}! (${this.supplyDelivered}/${this.supplyTotal})`, 'bullseye');
                }
              }
            } else {
              this.audio.playBump();
              this.world.spawnBurst(new THREE.Vector3(wx, groundY + 0.9, wz), 0xd97706, 18);
              this.world.spawnStagingSupplyCrate(fs.slotIdx || 0);
              const reason = hitCabin ? 'DROPPED TOO HARD! LOWER GENTLY!' : 'MISSED FARM DROP ZONE!';
              this._showDropToast(`${reason} REPLACEMENT CRATE STAGED BY TRUCK`, 'warn');
            }
          }
        }
      }

      if (this.supplyDropDone || this.shiftEndingRTB) return;
      const hp = this.heli.hookPos;
      const maxCap = this.heli.maxCapacity || 1;
      const crates = this.world.supplyCrates || [];

      // 2. Hook staged supply crates when rope is lowered close enough
      if (this.heli.ropeLowered && this.heli.carriedTrees.length < maxCap && this.dropCooldown <= 0) {
        for (let i = 0; i < crates.length; i++) {
          const cr = crates[i];
          if (cr.pickedUp) continue;
          const hDist = Math.hypot(hp.x - cr.x, hp.z - cr.z);
          const vDist = Math.abs(hp.y - (cr.y + 1.0));
          if (hDist < 6.0 && vDist < 5.5) {
            cr.pickedUp = true;
            if (cr.mesh && cr.mesh.parent) cr.mesh.parent.remove(cr.mesh);
            if (cr.ring && cr.ring.parent) cr.ring.parent.remove(cr.ring);
            const slungCrate = this.world.createSupplyCrateMesh();
            this.heli.attachTree({ key: 'supply', label: 'Supply Crate', weight: 1.35, value: 0, slotIdx: cr.slotIdx }, slungCrate);
            this.audio.playHarvestPop();
            this.world.spawnBurst(new THREE.Vector3(cr.x, cr.y + 1.5, cr.z), 0x38bdf8, 14);
            if (this.mp && this.mp.active && this.mp.inShift) {
              const remPending = (this.world.supplyCabins || []).filter((c) => !c.delivered).length;
              const avail = (this.world.supplyCrates || []).filter((c) => !c.pickedUp).length;
              if (avail < Math.min(4, remPending)) {
                this.world.spawnStagingSupplyCrate(cr.slotIdx || 0);
              }
              this.mp.sendSupplyEvent({ kind: 'pickup', slotIdx: cr.slotIdx || 0 });
            }
            this._showDropToast('CRATE HOOKED! FLY TO A SNOWED-IN CABIN & LOWER GENTLY!', 'good');
            break;
          }
        }
      }
    }

    _dropCarriedSupply() {
      const droppedList = this.heli.detachAllCarriedTrees();
      if (!droppedList || droppedList.length === 0) return;
      this.dropCooldown = 0.45;
      if (!this.fallingSupplies) this.fallingSupplies = [];

      for (let i = 0; i < droppedList.length; i++) {
        const dropped = droppedList[i];
        dropped.mesh.position.copy(dropped.position);
        dropped.mesh.quaternion.copy(dropped.quaternion);
        this.scene.add(dropped.mesh);
        this.fallingSupplies.push({
          mesh: dropped.mesh,
          velocity: dropped.velocity.clone(),
          spinX: 0.9,
          spinZ: 0.7,
          slotIdx: (dropped.type && dropped.type.slotIdx) || i
        });
      }
    }

    _getNearestRunawayCow() {
      const cows = (this.world && this.world.runawayCows) || [];
      let best = null;
      let bestD = Infinity;
      const px = this.heli.position.x;
      const pz = this.heli.position.z;
      for (let i = 0; i < cows.length; i++) {
        const c = cows[i];
        if (c.collected) continue;
        const d = Math.hypot(c.x - px, c.z - pz);
        if (d < bestD) {
          bestD = d;
          best = c;
        }
      }
      return best;
    }

    _startCowRoundupMode(job = null) {
      this._teardownAllMinigames();
      this.job = job;
      if (this._forceMapRegenNextShift) {
        this._forceMapRegenNextShift = false;
        this._regenerateWorldMap({ season: Math.random() < 0.55 ? 'autumn' : 'summer' });
      }
      this.cowRoundupMode = true;
      this.cowRoundupDone = false;
      this.cowRoundupCompletedThisShift = false;
      this.cowElapsedSec = 0;
      this.cowTotal = 0;
      this.cowReturned = 0;
      this.started = true;
      this.paused = false;
      this.dayElapsed = 0;
      this.overtimeActive = false;
      this.overtimeUsedThisShift = false;
      this.overtimeElapsed = 0;
      this.shiftEndedEarly = false;
      if (this.world) this.world.overtimeNightMode = false;
      this.dayComplete = false;
      this.shiftEndingRTB = false;
      this.endShiftFading = false;
      this.padOrbitActive = false;
      this.hangarActive = false;
      this.tutorialActive = false;
      this.tutorialPending = false;
      this.tutorialFrozen = false;
      this.tutorialModalOpen = false;
      this.introCutsceneActive = false;
      this._hideRadioCaption();
      if (this.elFadeCurtain) this.elFadeCurtain.classList.remove('active');
      if (this.elSummaryModal) this.elSummaryModal.classList.add('hidden');
      if (this.elRadioBanner) this.elRadioBanner.classList.add('hidden');
      if (this.elHangarOverlay) this.elHangarOverlay.classList.add('hidden');
      if (this.elPauseMenu) this.elPauseMenu.classList.add('hidden');
      if (this.elPauseOverlay) this.elPauseOverlay.classList.add('hidden');
      if (this.elLoading) this.elLoading.classList.add('fade-out');
      const cowModal = document.getElementById('cow-result-modal');
      if (cowModal) cowModal.classList.add('hidden');
      if (this.elScoreWrap) this.elScoreWrap.classList.remove('hidden');
      if (this.elMfdWrap) this.elMfdWrap.classList.remove('hidden');
      if (this.elFuelWrap) this.elFuelWrap.classList.remove('hidden');

      this.world._setHarvestPropsVisible(false);
      this.world.setTargetTree(null);
      this.world.setTruckTargetVisible(false);
      this._resetFlight();
      this.heli.setBambiBucketMode(false);
      this.heli.fuel = 100;
      this.heli.fuelEmpty = false;

      const info = job ? this.world.startCattleMove({ cowCount: job.count }) : this.world.startCowRoundup();
      this.cowTotal = info.cowCount;
      this.cowReturned = 0;
      this.cowFarmerPropertyName = info.farmer && info.farmer.type === 'ranch' ? 'Mountain Ranch' : 'Cascade Farmstead';
      this.cowBase = info.cowCount;
      if (job) {
        this.cowFarmerPropertyName = `${info.fromName} to ${info.toName}`;
        // Sometimes a few of the delivered cows get out halfway through
        this.cowEscapeAt = Math.random() < COW_ESCAPE_CHANCE ? Math.ceil(info.cowCount / 2) : -1;
      }
      this.fallingCows = [];
      if (this.elLoaded) this.elLoaded.textContent = `0/${this.cowTotal} COWS`;
      this._updateDayClockHud();
      this._updateGps(performance.now() / 1000, FUEL_PAD_CENTER.y);
      this._syncKidModeUi();
      this.lastTime = performance.now();

      if (job) {
        this.audio.init();
        this._showDropToast(`CATTLE MOVE · ${info.fromName.toUpperCase()} TO ${info.toName.toUpperCase()} · $${job.pay.toLocaleString()}`, 'bullseye');
        this._playRadioTransmission(
          'cattle_start',
          `Pilot, the ${info.fromName} sold ${info.cowCount} cows to the ${info.toName}. Pick them up from the pasture and set them down at their new home.`,
          null,
          null,
          'FLIGHT CONTROLLER'
        );
        this._relockCameraIfEnabled();
        return;
      }

      this.introCutsceneActive = true;
      this.introCutsceneKind = 'cow';
      this.introCutsceneTime = 0;
      if (this.audio && this.audio.stopTitleMusic) this.audio.stopTitleMusic(400);
      if (this.audio && this.audio.setMenuSilent) this.audio.setMenuSilent(false);
      this._showDropToast(`COW ROUNDUP! COLLECT ${this.cowTotal} COWS & DROP IN FARMER'S PASTURE ($1,500 EA.)`, 'bullseye');
      this._playRadioTransmission(
        'cow_intro',
        "Hey pilot, some of my cows done got out the pasture. You think you can round 'em up for me?",
        () => {
          this.introCutsceneActive = false;
          this.introCutsceneKind = null;
          this._relockCameraIfEnabled();
        },
        null,
        'FARMER'
      );
    }

    _collideDroppedItemWithBuildings(pos, vel, itemRadius = 0.8) {
      if (!this.world) return false;
      const obsList = this.world.getAllBuildingObstacles
        ? this.world.getAllBuildingObstacles()
        : (this.world.obstacles || []);
      for (let i = 0; i < obsList.length; i++) {
        const obs = obsList[i];
        const dx = pos.x - obs.x;
        const dz = pos.z - obs.z;
        const broadR = (obs.radius || 0) + itemRadius;
        if (dx * dx + dz * dz >= broadR * broadR) continue;
        const roofY = getTerrainHeight(obs.x, obs.z) + obs.height;
        if (pos.y > roofY + itemRadius) continue;

        let hit = false;
        let nx = 1;
        let nz = 0;
        let outX = pos.x;
        let outZ = pos.z;

        if (obs.shape === 'box') {
          const cos = Math.cos(obs.rotY || 0);
          const sin = Math.sin(obs.rotY || 0);
          const lx = dx * cos - dz * sin;
          const lz = dx * sin + dz * cos;
          const cx = Math.max(-obs.halfW, Math.min(obs.halfW, lx));
          const cz = Math.max(-obs.halfD, Math.min(obs.halfD, lz));
          const ex = lx - cx;
          const ez = lz - cz;
          const d2 = ex * ex + ez * ez;
          if (d2 < itemRadius * itemRadius) {
            hit = true;
            let lnx, lnz, plx, plz;
            if (d2 > 1e-8) {
              const dist = Math.sqrt(d2);
              lnx = ex / dist;
              lnz = ez / dist;
              plx = cx + lnx * (itemRadius + 0.08);
              plz = cz + lnz * (itemRadius + 0.08);
            } else {
              const penX = obs.halfW - Math.abs(lx);
              const penZ = obs.halfD - Math.abs(lz);
              if (penX < penZ) {
                lnx = lx >= 0 ? 1 : -1;
                lnz = 0;
                plx = lnx * (obs.halfW + itemRadius + 0.08);
                plz = lz;
              } else {
                lnx = 0;
                lnz = lz >= 0 ? 1 : -1;
                plx = lx;
                plz = lnz * (obs.halfD + itemRadius + 0.08);
              }
            }
            nx = lnx * cos + lnz * sin;
            nz = -lnx * sin + lnz * cos;
            outX = obs.x + plx * cos + plz * sin;
            outZ = obs.z - plx * sin + plz * cos;
          }
        } else {
          const d = Math.hypot(dx, dz);
          const hitR = obs.radius + itemRadius;
          if (d < hitR) {
            hit = true;
            nx = dx / (d || 1);
            nz = dz / (d || 1);
            outX = obs.x + nx * (hitR + 0.08);
            outZ = obs.z + nz * (hitR + 0.08);
          }
        }

        if (!hit) continue;
        if (pos.y >= roofY - 1.5 && vel.y <= 0) {
          pos.y = roofY + itemRadius + 0.04;
          vel.y = Math.min(4.8, Math.max(1.8, Math.abs(vel.y) * 0.34));
          vel.x *= 0.72;
          vel.z *= 0.72;
          return true;
        }
        pos.x = outX;
        pos.z = outZ;
        const vn = vel.x * nx + vel.z * nz;
        if (vn < 0) {
          vel.x -= 1.42 * vn * nx;
          vel.z -= 1.42 * vn * nz;
        } else {
          vel.x += nx * 2.0;
          vel.z += nz * 2.0;
        }
        return true;
      }
      return false;
    }

    _updateCowRoundupGameplay(dt, timeSec) {
      if (!this.cowRoundupDone) {
        this.cowElapsedSec = (this.cowElapsedSec || 0) + dt;
      }
      // 1. Update airborne launched cows with the EXACT same ballistic gravity + swing + spin physics as trees!
      if (this.fallingCows && this.fallingCows.length > 0) {
        for (let i = this.fallingCows.length - 1; i >= 0; i--) {
          const fc = this.fallingCows[i];
          fc.velocity.y -= 19.6 * dt;
          fc.mesh.position.addScaledVector(fc.velocity, dt);
          fc.mesh.rotation.x += dt * fc.spinX;
          fc.mesh.rotation.z += dt * fc.spinZ;

          if (this._collideDroppedItemWithBuildings(fc.mesh.position, fc.velocity, 0.9)) {
            this.audio.playBump();
            this.world.spawnBurst(fc.mesh.position.clone(), 0xd97706, 6);
          }
          const wx = fc.mesh.position.x;
          const wz = fc.mesh.position.z;
          const groundY = getTerrainHeight(wx, wz);
          if (fc.mesh.position.y <= groundY + 0.95) {
            if ((fc.bounces || 0) < 2 && Math.abs(fc.velocity.y) > 3.0) {
              fc.bounces = (fc.bounces || 0) + 1;
              fc.mesh.position.y = groundY + 0.98;
              fc.velocity.y = Math.min(4.6, Math.abs(fc.velocity.y) * 0.34);
              fc.velocity.x *= 0.58;
              fc.velocity.z *= 0.58;
              fc.spinX *= 0.52;
              fc.spinZ *= 0.52;
              this.audio.playBump();
              this.world.spawnBurst(new THREE.Vector3(wx, groundY + 0.6, wz), 0xd97706, 6);
              continue;
            }
            this.scene.remove(fc.mesh);
            this.fallingCows.splice(i, 1);

            if (this.world.isPointInFarmerPasture(wx, wz)) {
              this.world.returnCowToFarmerPasture(wx, wz);
              this.cowReturned += 1;
              if (this.elLoaded) this.elLoaded.textContent = `${this.cowReturned}/${this.cowTotal} COWS`;
              this.audio.playChaChing();

              if (this.cowReturned >= this.cowTotal && !this.cowRoundupDone) {
                this.cowRoundupDone = true;
                this.cowRoundupCompletedThisShift = true;
                this._showDropToast(`${this.job ? 'ALL COWS DELIVERED' : 'ALL COWS RETURNED'}! +$${this._cowReward().toLocaleString()} REWARD!`, 'bullseye');
                if (this.world.cowPastureBeacon) this.world.cowPastureBeacon.visible = false;

                // Play Farmer's finished dialogue -> then Flight Controller ends the shift (keeping cowRoundupMode active so trees don't re-target!)
                this._playRadioTransmission(
                  'cow_win',
                  "Well I'll be! Thank you kindly, pilot! Here's your reward.",
                  () => {
                    this.world.clearCowRoundup();
                    this._triggerEndShiftRadio();
                  },
                  null,
                  'FARMER'
                );
              } else {
                this._showDropToast(`COW LANDED IN PASTURE! (${this.cowReturned}/${this.cowTotal})`, 'bullseye');
                if (this.job && this.cowReturned === this.cowEscapeAt) this._startCowEscape();
              }
            } else {
              // Missed the pasture — cow lands on its hooves and starts wandering again!
              this.audio.playBump();
              this.world.spawnBurst(new THREE.Vector3(wx, groundY + 0.8, wz), 0xd97706, 12);
              this.world._addRunawayCowAt(wx, wz);
              this._showDropToast("MISSED THE FENCED PASTURE! PICK THAT COW BACK UP!", 'warn');
            }
          }
        }
      }

      if (this.cowRoundupDone) return;
      const hp = this.heli.hookPos;
      const maxCap = this.heli.maxCapacity || 1;
      const cows = this.world.runawayCows || [];

      // 2. Hook any runaway cow when rope is lowered close enough
      if (this.heli.ropeLowered && this.heli.carriedTrees.length < maxCap && this.dropCooldown <= 0) {
        for (let i = 0; i < cows.length; i++) {
          const c = cows[i];
          if (c.collected) continue;
          const cy = getTerrainHeight(c.x, c.z);
          const hDist = Math.hypot(hp.x - c.x, hp.z - c.z);
          const vDist = Math.abs(hp.y - (cy + 1.4));
          if (hDist < 6.5 && vDist < 5.5) {
            c.collected = true;
            if (c.mesh && c.mesh.parent) c.mesh.parent.remove(c.mesh);
            const slungCow = this.world.createSlungCowMesh();
            this.heli.attachTree({ key: 'cow', label: 'Cow', weight: 1.0, value: 0, cowRef: c }, slungCow);
            this.audio.playHarvestPop();
            this.world.spawnBurst(new THREE.Vector3(c.x, cy + 1.8, c.z), 0x22ff66, 16);
            this._showDropToast("COW HOOKED! FLY TO THE FARMER'S FENCED PASTURE!", 'good');
            break;
          }
        }
      }
    }

    // Cow rescue in the middle of a cattle job: a few got out and are loose in the orchard
    _startCowEscape() {
      this.cowEscapeAt = -1;
      const n = this.world.spawnEscapedCows(COW_ESCAPE_COUNT);
      this.cowTotal += n;
      if (this.elLoaded) this.elLoaded.textContent = `${this.cowReturned}/${this.cowTotal} COWS`;
      this._showDropToast(`COW RESCUE! ${n} COWS GOT OUT · +$${COW_ESCAPE_PAY.toLocaleString()} EACH`, 'warn');
      this._playRadioTransmission(
        'cow_intro',
        "Hey pilot, some of my cows done got out the pasture. You think you can round 'em up for me?",
        null,
        null,
        'FARMER'
      );
    }

    _cowReward() {
      const n = this.cowReturned || 0;
      if (!this.job) return n * 1500;
      return this._jobReward(n, this.cowBase, 1500) + Math.max(0, n - this.cowBase) * COW_ESCAPE_PAY;
    }

    _dropCarriedCow() {
      const droppedList = this.heli.detachAllCarriedTrees();
      if (!droppedList || droppedList.length === 0) return;
      this.dropCooldown = 0.45;
      if (!this.fallingCows) this.fallingCows = [];

      // Launch each cow with the exact inherited helicopter + rope-swing velocity & tumble spin as trees!
      for (let i = 0; i < droppedList.length; i++) {
        const dropped = droppedList[i];
        dropped.mesh.position.copy(dropped.position);
        dropped.mesh.quaternion.copy(dropped.quaternion);
        this.scene.add(dropped.mesh);

        this.fallingCows.push({
          mesh: dropped.mesh,
          cowRef: dropped.type ? dropped.type.cowRef : null,
          velocity: dropped.velocity.clone(),
          spinX: 1.4 + (i - 0.5) * 0.35,
          spinZ: 0.9 + i * 0.25
        });
      }
    }

    _startWildfireMode() {
      this._teardownAllMinigames();
      if (this._forceMapRegenNextShift) {
        this._forceMapRegenNextShift = false;
        this._regenerateWorldMap({ season: Math.random() < 0.55 ? 'autumn' : 'summer' });
      }
      this.wildfireMode = true;
      this.wfBucketFill = 0;
      this.wfResultShown = false;
      this.wfWinDialoguePlayed = false;
      this.wfAwaitingLanding = false;
      this.wfAlertOpen = true;
      this.wfDayProgress = 0.08 + Math.random() * 0.80; // Any random time of day (dawn -> afternoon -> dusk!)
      this.wfWaterDrops = [];
      this._wfSplashSoundAccum = 0;
      this._wfPourSoundAccum = 0;
      this._wfDouseTickAccum = 0;
      this._wfDropCountedThisFill = false;

      if (this._wfDropGroup) {
        this.scene.remove(this._wfDropGroup);
      }
      this._wfDropGroup = new THREE.Group();
      this.scene.add(this._wfDropGroup);

      this.paused = false;
      this.started = true;
      this.dayComplete = false;
      this.padOrbitActive = false;
      this.hangarActive = false;
      this.shiftEndingRTB = false;
      this.endShiftFading = false;
      this.wfAlertOpen = false;
      this.tutorialActive = false;
      this.tutorialPending = false;
      this.tutorialModalOpen = false;
      this.tutorialFrozen = false;
      this.introCutsceneActive = false;
      this._hideRadioCaption();
      if (this.elFadeCurtain) this.elFadeCurtain.classList.remove('active');
      if (this.elHangarOverlay) this.elHangarOverlay.classList.add('hidden');
      if (this.elPauseMenu) this.elPauseMenu.classList.add('hidden');
      if (this.elSummaryModal) this.elSummaryModal.classList.add('hidden');
      if (this.elRadioBanner) this.elRadioBanner.classList.add('hidden');
      if (this.elLoading) this.elLoading.classList.add('fade-out');
      const wfModal = document.getElementById('wildfire-result-modal');
      if (wfModal) wfModal.classList.add('hidden');
      const wfAlert = document.getElementById('wildfire-alert-modal');
      if (wfAlert) wfAlert.classList.add('hidden');
      if (this.elScoreWrap) this.elScoreWrap.classList.add('hidden');
      if (this.elMfdWrap) this.elMfdWrap.classList.remove('hidden');
      if (this.elFuelWrap) this.elFuelWrap.classList.remove('hidden');
      const wfHud = document.getElementById('wildfire-hud');
      if (wfHud) wfHud.classList.remove('hidden');

      this.world.enterWildfireMode();
      this._buildTopoMapCanvas();

      this._resetFlight();
      this.heli.setBambiBucketMode(true);
      this.heli.fuel = 100;
      this.heli.fuelEmpty = false;
      this.heli.deployRope();
      this.world.update(0.016, performance.now() / 1000, this.heli.position, this.wfDayProgress);
      this._updateGps(performance.now() / 1000, FUEL_PAD_CENTER.y);
      this.audio.init();
      if (this.audio.stopTitleMusic) this.audio.stopTitleMusic(400);
      if (this.audio.setMenuSilent) this.audio.setMenuSilent(false);

      this._syncWildfireHud(false, false);
      this.introCutsceneActive = true;
      this.introCutsceneKind = 'wildfire';
      this.introCutsceneTime = 0;
      this._playRadioTransmission(
        'wildfire_alert',
        'Pilot, this is your Flight Controller. The farm is on fire. You need to proceed to the nearest water source, gather water in your bucket, and go put that fire out.',
        () => {
          this.introCutsceneActive = false;
          this.introCutsceneKind = null;
          this._relockCameraIfEnabled();
        },
        null,
        'FLIGHT CONTROLLER'
      );
    }

    _exitWildfireMode(forMainMenu = false) {
      this.padOrbitActive = false;
      const hadFireMap = Boolean(this.world && this.world.wildfireMode);
      this._teardownAllMinigames();
      // leaving the fire already built a fresh map, so the new shift must not build a second one
      if (hadFireMap && !forMainMenu) this._mapRegeneratedForSession = true;
      if (!forMainMenu) {
        if (this.elScoreWrap) this.elScoreWrap.classList.remove('hidden');
        this._startNewDay(false);
      }
    }

    _syncWildfireHud(isFilling, isDropping) {
      const st = this.world && this.world.wildfireState;
      const ww = this.world && this.world.wildfireWind;
      const elBurn = document.getElementById('wf-burning-cnt');
      const elSaved = document.getElementById('wf-saved-pct');
      const elWind = document.getElementById('wf-wind-readout');
      const elPhase = document.getElementById('wf-phase-badge');
      const elPct = document.getElementById('wf-bucket-pct');
      const elBar = document.getElementById('wf-bucket-bar');
      const elHint = document.getElementById('wf-bucket-hint');

      if (elBurn && st) elBurn.textContent = String(st.burningCount);
      if (elSaved && st) {
        const sp = st.savedPct !== undefined ? st.savedPct : 100;
        elSaved.textContent = `${sp}%`;
        elSaved.className = sp <= 65 ? 'wf-val danger' : sp <= 82 ? 'wf-val warn' : 'wf-val ok';
      }
      if (elWind && ww) elWind.textContent = `${String(ww.deg).padStart(3, '0')}° ${ww.speedKt} KT`;
      if (elPhase && st) {
        if (st.status === 'lost') {
          elPhase.textContent = 'TREE FARM LOST';
          elPhase.className = 'wf-val danger';
        } else if (st.status === 'won') {
          elPhase.textContent = '100% EXTINGUISHED';
          elPhase.className = 'wf-val ok';
        } else if (st.headContained) {
          elPhase.textContent = 'CONTAINED · MOP UP';
          elPhase.className = 'wf-val ok';
        } else {
          elPhase.textContent = 'CONTAIN SPREAD';
          elPhase.className = 'wf-val warn';
        }
      }
      const pct = Math.round((this.wfBucketFill || 0) * 100);
      if (elPct) elPct.textContent = `${pct}%`;
      if (elBar) {
        elBar.style.width = `${pct}%`;
        elBar.classList.toggle('filling', Boolean(isFilling));
      }
      if (elHint) {
        if (isFilling) elHint.textContent = 'Filling Bambi Bucket from lake...';
        else if (isDropping) elHint.textContent = 'Releasing water curtain!';
        else if (pct >= 25) elHint.textContent = 'Fly over fire front · Hold SPACE to gradually release water';
        else elHint.textContent = 'Dip bucket into cyan lake to auto-fill · Hold SPACE to drop';
      }
    }

    _updateWildfireGameplay(dt, timeSec) {
      const st = this.world && this.world.wildfireState;
      if (!st) return;

      const hp = this.heli.hookPos;
      const lk = this.world.wildfireLake;
      let isFilling = false;
      let isDropping = false;

      // 1. Auto-fill Bambi Bucket when dipped into the lake (~1.35s for 0 -> 100%)
      if (
        this.heli.ropeLowered &&
        lk &&
        this.wfBucketFill < 1.0 &&
        this.world.isOverWildfireWater(hp.x, hp.z) &&
        hp.y - 3.1 <= lk.waterY + 1.35
      ) {
        isFilling = true;
        this.wfBucketFill = Math.min(1.0, this.wfBucketFill + dt / 1.35);
        this.heli.setBambiBucketFill(this.wfBucketFill);
        this._wfDropCountedThisFill = false;
        this._wfSplashSoundAccum = (this._wfSplashSoundAccum || 0) + dt;
        if (this._wfSplashSoundAccum >= 0.24) {
          this._wfSplashSoundAccum = 0;
          this.world.spawnBurst(new THREE.Vector3(hp.x, lk.waterY + 0.3, hp.z), 0x7dd3fc, 8);
          if (this.audio.playWaterSplash) this.audio.playWaterSplash(0.22);
        }
      }

      // 2. Gradual continuous water release while holding SPACE or Controller Drop button!
      const spaceHeld = Boolean((this.keys && this.keys.Space) || (this.gpInput && this.gpInput.dropHeld));
      if (!isFilling && spaceHeld && this.heli.ropeLowered && this.wfBucketFill > 0.01) {
        isDropping = true;
        if (!this._wfDropCountedThisFill) {
          this._wfDropCountedThisFill = true;
          st.bucketsDropped += 1;
        }
        const _wfTankMult = (this._getActiveHeliSpec && this._getActiveHeliSpec().tankCapMult) || 1.0;
        const drainRate = (1 / 2.90) / _wfTankMult; // ~2.90s base curtain dump (2x on Albatross, 1.5x on Paladin!)
        this.wfBucketFill = Math.max(0, this.wfBucketFill - dt * drainRate);
        this.heli.setBambiBucketFill(this.wfBucketFill);

        this._wfPourSoundAccum = (this._wfPourSoundAccum || 0) + dt;
        if (this._wfPourSoundAccum >= 0.14) {
          this._wfPourSoundAccum = 0;
          if (this.audio.playWaterPourTick) this.audio.playWaterPourTick(0.18);
        }

        // Spawn Concept A sculpted billowing cel-shaded water mist clouds cascading from the Bambi bucket!
        this._wfDouseTickAccum = (this._wfDouseTickAccum || 0) + dt;
        if (this._wfDouseTickAccum >= 0.048 && this._wfDropGroup) {
          this._wfDouseTickAccum = 0;
          const ww = this.world.wildfireWind;
          for (let k = 0; k < 3; k++) {
            const kind = k === 0 ? 'water_core' : (k === 1 ? 'water_mist' : 'water_foam');
            const dropMesh = (window.CelCloudFactory && window.CelCloudFactory.createPuff)
              ? window.CelCloudFactory.createPuff(kind)
              : new THREE.Mesh(
                  new THREE.IcosahedronGeometry(1.1, 1),
                  new THREE.MeshToonMaterial({ color: k === 0 ? 0x38bdf8 : 0xbae6fd })
                );
            dropMesh.position.set(
              hp.x + (Math.random() - 0.5) * 1.5,
              hp.y - 3.0,
              hp.z + (Math.random() - 0.5) * 1.5
            );
            dropMesh.scale.setScalar(k === 0 ? 0.85 : 0.72);
            this._wfDropGroup.add(dropMesh);
            const spreadAng = Math.random() * Math.PI * 2;
            const spreadSpd = k > 0 ? 4.2 + Math.random() * 4.8 : 1.4 + Math.random() * 2.4;
            this.wfWaterDrops.push({
              mesh: dropMesh,
              age: 0,
              isCore: k === 0,
              isSplash: false,
              spinX: (Math.random() - 0.5) * 2.2,
              spinY: (Math.random() - 0.5) * 2.4,
              vx:
                this.heli.velocity.x * 0.65 +
                (ww ? ww.dirX * ww.speedKt * 0.35 : 0) +
                Math.cos(spreadAng) * spreadSpd,
              vy: Math.min(-4.2, this.heli.velocity.y - (k > 0 ? 4.0 : 6.0)),
              vz:
                this.heli.velocity.z * 0.65 +
                (ww ? ww.dirZ * ww.speedKt * 0.35 : 0) +
                Math.sin(spreadAng) * spreadSpd
            });
          }
        }
      }

      // 3. Update cascading cel-cloud water drops & rolling ground-impact mist puffs!
      for (let i = this.wfWaterDrops.length - 1; i >= 0; i--) {
        const d = this.wfWaterDrops[i];
        d.age += dt;
        d.mesh.rotation.x += (d.spinX || 0) * dt;
        d.mesh.rotation.y += (d.spinY || 0) * dt;

        // Rolling cel-cloud impact splash puffs that billow across the burning pines then pop-shrink away!
        if (d.isSplash) {
          const t = d.age / (d.maxAge || 0.95);
          if (t >= 1.0) {
            if (this._wfDropGroup) this._wfDropGroup.remove(d.mesh);
            this.wfWaterDrops.splice(i, 1);
            continue;
          }
          const sDrag = Math.exp(-2.6 * dt);
          d.vx *= sDrag;
          d.vz *= sDrag;
          d.mesh.position.x += d.vx * dt;
          d.mesh.position.y += d.vy * dt;
          d.mesh.position.z += d.vz * dt;
          d.vy *= Math.exp(-3.0 * dt);
          const peak = d.peakScale || 2.3;
          const sc = t < 0.58
            ? 0.65 + (peak - 0.65) * (1 - Math.pow(1 - Math.min(1, t / 0.38), 2))
            : Math.max(0.01, peak * (1 - Math.pow((t - 0.58) / 0.42, 2)));
          d.mesh.scale.set(sc * 1.15, sc * 0.88, sc * 1.15);
          continue;
        }

        // Air drag slows horizontal fan-out while the water blooms into a billowing cel-cloud cascade
        const drag = Math.exp(-1.1 * dt);
        d.vx *= drag;
        d.vz *= drag;
        d.vy -= 14.5 * dt;
        d.mesh.position.x += d.vx * dt;
        d.mesh.position.y += d.vy * dt;
        d.mesh.position.z += d.vz * dt;
        const bloom = 0.85 + Math.min(2.4, d.age * 2.1);
        d.mesh.scale.set(bloom * 1.18, bloom * 0.92, bloom * 1.18);

        const gY = this._getGroundSurfaceHeight(d.mesh.position.x, d.mesh.position.z);
        if (d.mesh.position.y <= gY + 3.0) {
          const isMpWf = Boolean(this.mp && this.mp.active && this.mp.inShift);
          const dRad = d.isCore ? 22.0 : 13.0;
          const dPow = d.isCore ? 0.58 : 0.25;
          const res = this.world.douseWildfireArea(d.mesh.position.x, d.mesh.position.z, dRad, dPow);
          if (d.isCore) {
            this.world.spawnBurst(
              new THREE.Vector3(d.mesh.position.x, gY + 2.2, d.mesh.position.z),
              res.extinguished > 0 ? 0xf8fafc : 0x7dd3fc,
              res.extinguished > 0 ? 15 : 8
            );
            // Spawn 3 Concept A billowing white & cyan cel-cloud splash puffs rolling outward across the canopy!
            if (this._wfDropGroup && window.CelCloudFactory && window.CelCloudFactory.createPuff && this.wfWaterDrops.length < 160) {
              for (let s = 0; s < 3; s++) {
                const sKind = s === 0 ? 'water_foam' : (s === 1 ? 'water_mist' : 'water_core');
                const sm = window.CelCloudFactory.createPuff(sKind);
                const sAng = (s / 3) * Math.PI * 2 + Math.random() * 0.9;
                const sSpd = 6.5 + Math.random() * 5.5;
                sm.position.set(d.mesh.position.x, gY + 1.8 + Math.random() * 1.2, d.mesh.position.z);
                sm.scale.setScalar(0.65);
                this._wfDropGroup.add(sm);
                this.wfWaterDrops.push({
                  mesh: sm,
                  age: 0,
                  maxAge: 0.78 + Math.random() * 0.35,
                  isCore: false,
                  isSplash: true,
                  peakScale: 2.0 + Math.random() * 0.95,
                  spinX: (Math.random() - 0.5) * 2.0,
                  spinY: (Math.random() - 0.5) * 2.2,
                  vx: Math.cos(sAng) * sSpd,
                  vy: 2.4 + Math.random() * 2.2,
                  vz: Math.sin(sAng) * sSpd
                });
              }
            }
          }
          if (isMpWf) {
            this.mp.sendWildfireDouse(d.mesh.position.x, d.mesh.position.z, dRad, dPow);
            if (this.mp.role === 'host' && res.extinguished > 0) {
              const me = this.mp.players.get(this.mp.localId);
              if (me) {
                me.trees = (me.trees || 0) + res.extinguished;
                me.score = (me.score || 0) + res.extinguished;
              }
              this._renderMpScoreboardHud();
              const snap = this.world.getWildfireSyncSnapshot();
              if (snap) this.mp.sendWildfireSync(snap.states, snap.status);
            }
          }
          if (this._wfDropGroup) this._wfDropGroup.remove(d.mesh);
          this.wfWaterDrops.splice(i, 1);
        }
      }

      // 4. Phase 1 -> Phase 2 notification when spread front is contained!
      if (st.headContained && !st.headContainedAnnounced && st.status === 'active') {
        st.headContainedAnnounced = true;
        this.audio.playChaChing();
        this._showDropToast('SPREAD CONTAINED! MOP UP REMAINING HOTSPOTS!', 'bullseye');
      }

      this._localWfPouring = isDropping;
      this._syncWildfireHud(isFilling, isDropping);

      // 5. Multiplayer Wildfire Sync & Win/Fail Handoff (Host authoritative)
      if (this.mp && this.mp.active && this.mp.inShift) {
        this._wfMpSyncAccum = (this._wfMpSyncAccum || 0) + dt;
        if (this._wfMpSyncAccum >= 0.55) {
          this._wfMpSyncAccum = 0;
          this._renderMpScoreboardHud();
          if (this.mp.role === 'host') {
            const snap = this.world.getWildfireSyncSnapshot();
            if (snap) this.mp.sendWildfireSync(snap.states, snap.status);
          }
        }
        if (this.mp.role === 'host' && !this.wfResultShown) {
          if (st.status === 'won' && !this._wfMpRtbTriggered) {
            // Completing Team Wildfire or Firestorm triggers the Shift-Over Proceed-to-Land RTB ending (all helis must land!)
            this._wfMpRtbTriggered = true;
            this._wfMpWon = true;
            const snap = this.world.getWildfireSyncSnapshot();
            if (snap) this.mp.sendWildfireSync(snap.states, snap.status);
            this.audio.playBullseye();
            this._showDropToast('ALL FIRES OUT! RETURN TO PAD & LAND TO FINISH!', 'bullseye');
            this._triggerEndShiftRadio();
            this._renderMpScoreboardHud();
          } else if (st.status === 'lost') {
            const snap = this.world.getWildfireSyncSnapshot();
            if (snap) this.mp.sendWildfireSync(snap.states, snap.status);
            this.mp.sendWildfireEnd(false);
            this._handleMpWildfireEnd(false);
          }
        }
        return;
      }

      // 5 (Single-Player). Pass / Fail check
      if (st.status === 'won') {
        if (!this.wfWinDialoguePlayed) {
          this.wfWinDialoguePlayed = true;
          this.audio.playBullseye();
          this._playRadioTransmission(
            'wildfire_win',
            "Congratulations, pilot. You saved the farm. Here's your reward.",
            () => {
              this.wfAwaitingLanding = true;
              this._triggerEndShiftRadio();
            },
            null,
            'FLIGHT CONTROLLER'
          );
        } else if (this.wfAwaitingLanding && !this.wfResultShown) {
          const distPad = Math.hypot(
            this.heli.position.x - FUEL_PAD_CENTER.x,
            this.heli.position.z - FUEL_PAD_CENTER.z
          );
          if (distPad < 12.5 && this.heli.onGround) {
            this.wfAwaitingLanding = false;
            this.shiftEndingRTB = false;
            this.wfResultShown = true;
            this._showWildfireResult(true, true);
          }
        }
      } else if (!this.wfResultShown && st.status === 'lost') {
        this.wfResultShown = true;
        this._showWildfireResult(false, false);
      }
    }

    _showWildfireResult(won, skipWinVoice = false) {
      const st = this.world && this.world.wildfireState;
      this.dayComplete = true;
      this.paused = false;
      this.optionsModalOpen = false;
      this.gpModalOpen = false;
      if (this.elPauseMenu) this.elPauseMenu.classList.add('hidden');
      if (this.elOptionsModal) this.elOptionsModal.classList.add('hidden');
      if (this.elGpModal) this.elGpModal.classList.add('hidden');
      if (this.elKbModal) this.elKbModal.classList.add('hidden');
      ['debug-modal', 'fs-prompt-popup', 'input-setup-modal', 'flight-mode-modal'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.classList.add('hidden');
      });
      this.wasPointerLocked = false;
      this.keys = {};
      if (document.pointerLockElement === this.canvas && document.exitPointerLock) {
        document.exitPointerLock();
      }
      const wfHud = document.getElementById('wildfire-hud');
      if (wfHud) wfHud.classList.add('hidden');

      // FAIL: Advance shiftCount so Shift 6 never loops Wildfire forever, play radio line, fade to next dawn shift!
      if (!won) {
        if (this.career) {
          this.career.shiftCount = (this.career.shiftCount || 0) + 1;
          this.career.lastShiftWasMinigame = true;
          this._saveCareer();
        }
        if (this.audio.setMenuSilent) this.audio.setMenuSilent(false);
        this.audio.playLowFuelAlarm();
        this._playRadioTransmission(
          'wildfire_fail',
          "You're too late. The fire consumed too many trees. Go back to base.",
          () => {
            if (this.elFadeCurtain) this.elFadeCurtain.classList.add('active');
            this._endShiftFadeTimer = setTimeout(() => {
              this._endShiftFadeTimer = null;
              this._exitWildfireMode(false);
              if (this.elFadeCurtain) this.elFadeCurtain.classList.remove('active');
            }, 1050);
          },
          null,
          'FLIGHT CONTROLLER'
        );
        return;
      }

      // WIN: Park on helipad with live orbiting camera behind the $5,000 reward invoice card!
      if (this.audio.setMenuSilent) this.audio.setMenuSilent(true);
      this.audio.updateRotor(false, 0, false, false);
      this._resetFlight();
      this.heli.setBambiBucketMode(false);
      this.padOrbitActive = true;
      this.padOrbitAngle = 0.72;
      if (this.elMfdWrap) this.elMfdWrap.classList.add('hidden');
      if (this.elFuelWrap) this.elFuelWrap.classList.add('hidden');

      const reward = 5000;
      if (this.career) {
        this.career.bank += reward;
        this.career.totalEarnings += reward;
        this.career.shiftCount = (this.career.shiftCount || 0) + 1;
        this.career.lastShiftWasMinigame = true;
        this._saveCareer();
      }

      const modal = document.getElementById('wildfire-result-modal');
      const elTitle = document.getElementById('wf-res-title');
      const elDesc = document.getElementById('wf-res-desc');
      const elStamp = document.getElementById('wf-res-stamp');
      const elSaved = document.getElementById('wf-res-saved');
      const elBuckets = document.getElementById('wf-res-buckets');
      const elTime = document.getElementById('wf-res-time');
      const elReward = document.getElementById('wf-res-reward');
      const elBank = document.getElementById('wf-res-bank');

      const total = Math.max(1, st ? st.totalTrees : 1);
      const savedPct = Math.max(0, Math.round(((st.healthyCount + st.wetCount) / total) * 100));
      const mins = Math.floor((st ? st.elapsedSec : 0) / 60);
      const secs = Math.floor((st ? st.elapsedSec : 0) % 60);

      if (elTitle) {
        elTitle.textContent = 'TREE FARM SAVED!';
        elTitle.style.color = '#15803d';
      }
      if (elStamp) elStamp.textContent = 'PAID';
      if (elDesc) elDesc.textContent = `100% of the fire is out — you saved ${savedPct}% of the trees!`;
      if (elSaved) elSaved.textContent = `${savedPct}%`;
      if (elBuckets) elBuckets.textContent = String(st ? st.bucketsDropped : 0);
      if (elTime) elTime.textContent = `${mins}:${String(secs).padStart(2, '0')}`;
      if (elReward) elReward.textContent = `+$${reward.toLocaleString()}`;
      if (elBank && this.career) elBank.textContent = `$${this.career.bank.toLocaleString()}`;

      if (modal) modal.classList.remove('hidden');
      if (this.audio.setMenuSilent) this.audio.setMenuSilent(false);
      this.audio.playBullseye();
      if (this.audio.startTitleMusic) this.audio.startTitleMusic();
      if (!skipWinVoice) {
        this._playRadioTransmission(
          'wildfire_win',
          "Congratulations, pilot. You saved the farm. Here's your reward.",
          null,
          null,
          'FLIGHT CONTROLLER'
        );
      }
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    if (typeof THREE === 'undefined') {
      document.body.innerHTML =
        '<div style="padding:40px;color:#fff;font-family:sans-serif"><h2>Could not load Three.js</h2><p>Please check internet connection to load Three.js from CDN.</p></div>';
      return;
    }
    window.game = new Game();
  });
})();
