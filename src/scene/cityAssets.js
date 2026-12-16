// City asset manifest - free GLB models from https://threejsassets.com
//
// HOW TO FETCH THE FILES (they are not bundled in this repo):
//   1. Create a free account / sign in at https://threejsassets.com
//   2. Either download each asset from its page ("Sign in to download · free")
//      and save it as public/models/city/<file>, or run:
//        TJA_API_KEY=<your key> bash scripts/get-city-assets.sh
//      (Account → Downloads generates the TJA_ key.)
//   Free Asset License: commercial use allowed, no attribution required;
//   do not redistribute the raw GLB files. See https://threejsassets.com/license
//
// Every placement is normalised at runtime (centred on XZ, grounded at y=0,
// scaled to `height`), so the source model's scale/orientation don't matter.
// If a file is absent the loader logs once and the procedural city shows
// through - the district is fully functional with zero files present.
//
// rotY notes: buildings face the avenue by default assumption (facade +Z).
// If a model loads facing sideways, adjust that placement's rotY by ±π/2.

const S = (slug) => `https://threejsassets.com/assets/${slug}`

export const CITY_ASSETS = [
  {
    slug: 'apartment-block-01',
    file: '/models/city/apartment-block-01.glb',
    source: S('apartment-block-01'), // 34.8k tris · 118 KB · five-storey, lit windows, fire escape
    placements: [
      { position: [-38, 0, -10.5], height: 12, rotY: 0 },
    ],
  },
  {
    slug: 'glass-skyscraper-01',
    file: '/models/city/glass-skyscraper-01.glb',
    source: S('glass-skyscraper-01'), // 10k tris · 36 KB · gradient curtain-wall tower
    placements: [
      { position: [34, 0, -34], height: 27, rotY: 0.2 },
    ],
  },
  {
    slug: 'corner-store-01',
    file: '/models/city/corner-store-01.glb',
    source: S('corner-store-01'), // 8.3k tris · 34 KB · wraparound corner glazing
    placements: [
      { position: [-34, 0, -20.5], height: 7.5, rotY: Math.PI / 4 },
    ],
  },
  {
    slug: 'deco-hotel-three-bay',
    file: '/models/city/deco-hotel-three-bay.glb',
    source: S('deco-hotel-three-bay'), // 2k tris · 8 KB
    placements: [
      { position: [38, 0, -10.5], height: 8, rotY: 0 },
    ],
  },
  {
    slug: 'deco-apartment-walkup',
    file: '/models/city/deco-apartment-walkup.glb',
    source: S('deco-apartment-walkup'), // 1.8k tris · 7 KB - cheap enough to clone
    placements: [
      { position: [30, 0, 10.5], height: 7, rotY: -Math.PI / 2 },
      { position: [-44, 0, 14], height: 7, rotY: Math.PI / 2 },
      { position: [14, 0, 30.5], height: 7, rotY: Math.PI },
    ],
  },
  {
    slug: 'snow-shop',
    file: '/models/city/snow-shop.glb',
    source: S('snow-shop'), // 26.9k tris · 178 KB · gift-shop frontage, striped awning
    placements: [
      { position: [-32, 0, 10.5], height: 6.5, rotY: Math.PI },
    ],
  },
  {
    slug: 'gingerbread-house',
    file: '/models/city/gingerbread-house.glb',
    source: S('gingerbread-house'), // 40.5k tris · 255 KB · festive landmark (optional, heaviest file)
    placements: [
      { position: [21.5, 0, 22], height: 6, rotY: -0.5 },
    ],
  },
  {
    slug: 'pine-snow',
    file: '/models/city/pine-snow.glb',
    source: S('pine-snow'), // 8k tris · 59 KB · snow-laden pine
    placements: [
      { position: [-20.5, 0, -20.5], height: 7, rotY: 0.4 },
      { position: [-20.5, 0, 20.5], height: 8, rotY: 2.1 },
      { position: [36, 0, -20.5], height: 7.5, rotY: 1.2 },
      { position: [-36, 0, 20.5], height: 7, rotY: 3.0 },
      { position: [36, 0, 20.5], height: 8, rotY: 5.1 },
      { position: [20.5, 0, -30.5], height: 7, rotY: 0.9 },
    ],
  },
  {
    slug: 'christmas-tree',
    file: '/models/city/christmas-tree.glb',
    source: S('christmas-tree'), // 75.9k tris · 361 KB · decorated Nordmann fir (optional, heaviest file)
    placements: [
      { position: [-9.5, 0, 5.5], height: 7, rotY: 0.6 },
    ],
  },
  {
    slug: 'xvic-gaslamp-double',
    file: '/models/city/xvic-gaslamp-double.glb',
    source: S('xvic-gaslamp-double'), // 7.4k tris · 45 KB · Victorian double gas lamp
    placements: [
      { position: [-15.5, 0, -5.6], height: 3.6, rotY: 0.3 },
      { position: [20, 0, -7.6], height: 3.6, rotY: 1.1 },
      { position: [-7.2, 0, 8.4], height: 3.6, rotY: 2.2 },
      { position: [16.6, 0, 19.9], height: 3.6, rotY: 2.9 },
    ],
  },
  {
    slug: 'snowman',
    file: '/models/city/snowman.glb',
    source: S('snowman'), // 6.3k tris · 47 KB
    placements: [
      { position: [6.8, 0, 8.8], height: 1.9, rotY: -2.4 },
      { position: [-6.2, 0, 7.6], height: 1.7, rotY: 2.8 },
    ],
  },
  {
    slug: 'gift-box-stack',
    file: '/models/city/gift-box-stack.glb',
    source: S('gift-box-stack'), // 11.3k tris · 70 KB
    placements: [
      { position: [-19.5, 0, 8.2], height: 1.6, rotY: 0.5 },
      { position: [8.2, 0, -9.8], height: 1.4, rotY: 2.4 },
    ],
  },
  {
    slug: 'market-stall',
    file: '/models/city/market-stall.glb',
    source: S('market-stall'), // 496 tris · 4 KB - striped-awning stall
    placements: [
      { position: [-29, 0, 6.4], height: 2.6, rotY: Math.PI },
      { position: [-25.5, 0, 6.4], height: 2.6, rotY: Math.PI },
      { position: [-6, 0, 12.8], height: 2.6, rotY: -2.6 },
    ],
  },
  {
    slug: 'metropolis-taxi-01',
    file: '/models/city/metropolis-taxi-01.glb',
    source: S('metropolis-taxi-01'), // 1.3k tris · 6 KB - parked city cab
    placements: [
      { position: [-36, 0, -3.1], height: 1.5, rotY: Math.PI / 2 },
      { position: [26, 0, -3.1], height: 1.5, rotY: -Math.PI / 2 },
      { position: [3.1, 0, 36], height: 1.5, rotY: 0 },
    ],
  },
  {
    slug: 'plaza-bench-01',
    file: '/models/city/plaza-bench-01.glb',
    source: S('plaza-bench-01'), // 428 tris · 3 KB
    placements: [
      { position: [-8.4, 0, 3.4], height: 1, rotY: Math.PI / 2 },
      { position: [8.4, 0, 3.4], height: 1, rotY: -Math.PI / 2 },
      { position: [0, 0, 11.8], height: 1, rotY: Math.PI },
      { position: [-4, 0, -12.2], height: 1, rotY: 0.15 },
    ],
  },
]
