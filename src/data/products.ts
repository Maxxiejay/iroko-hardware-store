export type CategoryId =
  | "power-tools"
  | "hand-tools"
  | "plumbing"
  | "electrical"
  | "safety"
  | "paint";

export interface Category {
  id: CategoryId;
  name: string;
  shortName: string;
  blurb: string;
  image: string;
  imageAlt: string;
}

export interface ProductSpec {
  label: string;
  value: string;
}

export interface Product {
  id: string;
  slug: string;
  sku: string;
  name: string;
  category: CategoryId;
  price: number;
  weightKg: number;
  image: string;
  imageAlt: string;
  tagline: string;
  description: string;
  specs: ProductSpec[];
  featured: boolean;
  /** Units available in this demo catalogue. */
  stock: number;
}

export const CATEGORIES: Category[] = [
  {
    id: "power-tools",
    name: "Power tools",
    shortName: "Power tools",
    blurb: "Drills, grinders and saws for the working day.",
    image: "/images/categories/power-tools.webp",
    imageAlt: "A workshop tool wall with a drill press and hand tools",
  },
  {
    id: "hand-tools",
    name: "Hand tools",
    shortName: "Hand tools",
    blurb: "Hammers, spanners and sets that stay in the toolbox.",
    image: "/images/categories/hand-tools.webp",
    imageAlt: "A row of hammers hanging on a workshop wall",
  },
  {
    id: "plumbing",
    name: "Plumbing",
    shortName: "Plumbing",
    blurb: "Pipes, valves and taps for water lines that hold.",
    image: "/images/categories/plumbing.webp",
    imageAlt: "Valves, meters and pipework on a plumbing job",
  },
  {
    id: "electrical",
    name: "Electrical",
    shortName: "Electrical",
    blurb: "Cable, sockets and lighting for the rough-in.",
    image: "/images/categories/electrical.webp",
    imageAlt: "Coils of electrical cable hanging neatly on a wall",
  },
  {
    id: "safety",
    name: "Safety & workwear",
    shortName: "Safety",
    blurb: "Helmets, eye protection, gloves and boots.",
    image: "/images/categories/safety.webp",
    imageAlt: "An engineer wearing a hard hat, safety glasses and a hi-vis vest",
  },
  {
    id: "paint",
    name: "Paint & finishing",
    shortName: "Paint",
    blurb: "Paint and finishing tools for the last coat.",
    image: "/images/categories/paint.webp",
    imageAlt: "Open paint pails in bright colours",
  },
];

export const PRODUCTS: Product[] = [
  // ---------------- Power tools ----------------
  {
    id: "20v-cordless-hammer-drill",
    slug: "20v-cordless-hammer-drill",
    sku: "IRK-PT-01",
    name: "20V Cordless Hammer Drill",
    category: "power-tools",
    price: 86500,
    weightKg: 1.8,
    image: "/images/products/drill.webp",
    imageAlt: "A cordless hammer drill standing upright",
    tagline: "Brushless 20V drill with two batteries and a carry case.",
    description:
      "A 20V brushless hammer drill for masonry, timber and steel. Comes with two 4.0Ah batteries, a fast charger and a moulded carry case.",
    specs: [
      { label: "Voltage", value: "20V" },
      { label: "Max torque", value: "60 Nm" },
      { label: "Chuck", value: "13 mm keyless" },
      { label: "Modes", value: "Drill, hammer, screw" },
      { label: "In the box", value: "2 batteries, charger, case" },
      { label: "Weight", value: "1.8 kg" },
    ],
    featured: true,
    stock: 14,
  },
  {
    id: "1200w-angle-grinder-125mm",
    slug: "1200w-angle-grinder-125mm",
    sku: "IRK-PT-02",
    name: "1200W Angle Grinder, 125mm",
    category: "power-tools",
    price: 39500,
    weightKg: 2.1,
    image: "/images/products/grinder.webp",
    imageAlt: "An angle grinder cutting steel with sparks",
    tagline: "A 1200W grinder for cutting and grinding steel, tile and masonry.",
    description:
      "Fitted with a tool-free guard and removable side handle for two-handed control. The spindle lock makes disc changes quick without a second spanner.",
    specs: [
      { label: "Power", value: "1200W" },
      { label: "Disc diameter", value: "125 mm" },
      { label: "No-load speed", value: "11,000 rpm" },
      { label: "Spindle thread", value: "M14" },
      { label: "In the box", value: "Guard, side handle, wrench" },
      { label: "Weight", value: "2.1 kg" },
    ],
    featured: true,
    stock: 18,
  },
  {
    id: "650w-top-handle-jigsaw",
    slug: "650w-top-handle-jigsaw",
    sku: "IRK-PT-03",
    name: "650W Top-Handle Jigsaw",
    category: "power-tools",
    price: 46500,
    weightKg: 2.3,
    image: "/images/products/jigsaw.webp",
    imageAlt: "A carpenter cutting timber with a top-handle jigsaw",
    tagline: "Straight cuts and curves in timber, board and laminate.",
    description:
      "A 650W top-handle jigsaw with variable speed and a tool-free blade clamp. The base tilts to 45° for bevel cuts along worktops and skirting.",
    specs: [
      { label: "Power", value: "650W" },
      { label: "Stroke length", value: "22 mm" },
      { label: "Speed", value: "800–3,000 spm" },
      { label: "Bevel capacity", value: "0–45°" },
      { label: "In the box", value: "Wood blade, hex key" },
      { label: "Weight", value: "2.3 kg" },
    ],
    featured: false,
    stock: 11,
  },
  {
    id: "350w-bench-drill-press",
    slug: "350w-bench-drill-press",
    sku: "IRK-PT-04",
    name: "350W Bench Drill Press",
    category: "power-tools",
    price: 148000,
    weightKg: 14.5,
    image: "/images/products/drill-press.webp",
    imageAlt: "A bench-mounted pillar drill press on a workshop bench",
    tagline: "Five belt speeds and a cast-iron table for repeatable holes.",
    description:
      "A compact bench drill for clean, repeatable holes in timber, plastic and light metal. The depth stop and cast-iron table keep every cut steady.",
    specs: [
      { label: "Power", value: "350W" },
      { label: "Chuck", value: "13 mm" },
      { label: "Speeds", value: "5 belt positions" },
      { label: "Swing", value: "200 mm" },
      { label: "Column", value: "580 mm" },
      { label: "Weight", value: "14.5 kg" },
    ],
    featured: false,
    stock: 5,
  },

  // ---------------- Hand tools ----------------
  {
    id: "16oz-claw-hammer",
    slug: "16oz-claw-hammer",
    sku: "IRK-HT-01",
    name: "16oz Claw Hammer",
    category: "hand-tools",
    price: 7200,
    weightKg: 0.7,
    image: "/images/products/hammer.webp",
    imageAlt: "A polished claw hammer on a dark background",
    tagline: "Drop-forged steel head with a shock-reducing grip.",
    description:
      "A balanced 16oz claw hammer for framing, fixing and pulling nails. The curved claw grips nail heads without chewing the timber.",
    specs: [
      { label: "Head weight", value: "16 oz / 450 g" },
      { label: "Overall length", value: "330 mm" },
      { label: "Head", value: "Drop-forged steel" },
      { label: "Handle", value: "Fibreglass core" },
      { label: "Grip", value: "Rubber overmould" },
      { label: "Weight", value: "0.7 kg" },
    ],
    featured: true,
    stock: 46,
  },
  {
    id: "8-piece-combination-spanner-set",
    slug: "8-piece-combination-spanner-set",
    sku: "IRK-HT-02",
    name: "8-Piece Combination Spanner Set",
    category: "hand-tools",
    price: 19500,
    weightKg: 1.2,
    image: "/images/products/spanners.webp",
    imageAlt: "Eight chrome combination spanners laid out on a wooden bench",
    tagline: "8–19mm chrome vanadium spanners in a roll-up pouch.",
    description:
      "Eight combination spanners with a ring end and an open jaw, forged from chrome vanadium steel. The roll-up pouch keeps the set together in a toolbox or van.",
    specs: [
      { label: "Sizes", value: "8, 10, 11, 12, 13, 14, 17, 19 mm" },
      { label: "Material", value: "Chrome vanadium steel" },
      { label: "Finish", value: "Chrome plated" },
      { label: "Storage", value: "Roll-up pouch" },
      { label: "Weight", value: "1.2 kg" },
    ],
    featured: true,
    stock: 27,
  },
  {
    id: "5m-auto-lock-tape-measure",
    slug: "5m-auto-lock-tape-measure",
    sku: "IRK-HT-03",
    name: "5m Auto-Lock Tape Measure",
    category: "hand-tools",
    price: 5800,
    weightKg: 0.25,
    image: "/images/products/tape.webp",
    imageAlt: "A coiled yellow tape measure on a pale background",
    tagline: "Nylon-coated 25mm blade with an auto-lock button.",
    description:
      "A 5m tape with a nylon-coated blade for longer wear on site. The auto-lock holds the blade out while you mark, and the rubber overmould survives drops from a ladder.",
    specs: [
      { label: "Length", value: "5 m" },
      { label: "Blade width", value: "25 mm" },
      { label: "Blade coating", value: "Nylon" },
      { label: "Lock", value: "Auto-lock" },
      { label: "Belt clip", value: "Yes" },
      { label: "Weight", value: "0.25 kg" },
    ],
    featured: false,
    stock: 64,
  },
  {
    id: "3-piece-pliers-set",
    slug: "3-piece-pliers-set",
    sku: "IRK-HT-04",
    name: "3-Piece Pliers Set",
    category: "hand-tools",
    price: 15800,
    weightKg: 1.1,
    image: "/images/products/pliers.webp",
    imageAlt: "Three pairs of pliers with red and black handles on a wooden bench",
    tagline: "Combination, long-nose and diagonal cutting pliers.",
    description:
      "Three pairs for gripping, bending and cutting: combination pliers, long-nose pliers and diagonal cutters. Induction-hardened jaws hold their edge through daily use.",
    specs: [
      { label: "Set includes", value: "3 pliers" },
      { label: "Jaw material", value: "Chrome vanadium steel" },
      { label: "Handles", value: "Dual-tone insulated grip" },
      { label: "Cutting edge", value: "Induction hardened" },
      { label: "Weight", value: "1.1 kg" },
    ],
    featured: false,
    stock: 22,
  },
  {
    id: "42-piece-socket-bit-set",
    slug: "42-piece-socket-bit-set",
    sku: "IRK-HT-05",
    name: "42-Piece Socket & Bit Set",
    category: "hand-tools",
    price: 26500,
    weightKg: 2.4,
    image: "/images/products/socket-set.webp",
    imageAlt: "A socket and bit set arranged in its moulded case",
    tagline: "1/4″ and 3/8″ drive sockets, bits and a ratchet in one case.",
    description:
      "A 42-piece socket and bit set covering 1/4″ and 3/8″ drive work. Useful for flat-pack assembly, plumbing fittings and light mechanic jobs around the site.",
    specs: [
      { label: "Pieces", value: "42" },
      { label: "Drives", value: "1/4″, 3/8″" },
      { label: "Sockets", value: "4–14 mm" },
      { label: "Material", value: "Chrome vanadium steel" },
      { label: "Case", value: "Blow-moulded carry case" },
      { label: "Weight", value: "2.4 kg" },
    ],
    featured: false,
    stock: 19,
  },
  {
    id: "6-piece-precision-screwdriver-set",
    slug: "6-piece-precision-screwdriver-set",
    sku: "IRK-HT-06",
    name: "6-Piece Precision Screwdriver Set",
    category: "hand-tools",
    price: 9900,
    weightKg: 0.35,
    image: "/images/products/screwdrivers.webp",
    imageAlt: "Precision screwdrivers standing in a holder",
    tagline: "Slotted and Phillips precision drivers on a desk stand.",
    description:
      "Six precision screwdrivers for small screws in plugs, hinges and electronics. Swivel caps keep the palm steady while the hardened tips do the turning.",
    specs: [
      { label: "Pieces", value: "6" },
      { label: "Slotted", value: "1.5, 2.0, 3.0 mm" },
      { label: "Phillips", value: "PH00, PH0, PH1" },
      { label: "Shaft", value: "Chrome vanadium steel" },
      { label: "Stand", value: "Included" },
      { label: "Weight", value: "0.35 kg" },
    ],
    featured: false,
    stock: 31,
  },

  // ---------------- Plumbing ----------------
  {
    id: "upvc-pressure-pipe-50mm",
    slug: "upvc-pressure-pipe-50mm",
    sku: "IRK-PL-01",
    name: "uPVC Pressure Pipe, 50mm × 3m",
    category: "plumbing",
    price: 8900,
    weightKg: 2.0,
    image: "/images/products/pvc-pipe.webp",
    imageAlt: "A stack of grey uPVC pipes at a building site",
    tagline: "A 3-metre length for cold water runs and irrigation.",
    description:
      "A 3m length of 50mm uPVC pressure pipe for cold water lines and irrigation. Solvent-weld ends take standard 50mm fittings.",
    specs: [
      { label: "Diameter", value: "50 mm" },
      { label: "Length", value: "3 m" },
      { label: "Material", value: "uPVC" },
      { label: "Working pressure", value: "10 bar" },
      { label: "Colour", value: "Grey" },
      { label: "Weight", value: "2.0 kg" },
    ],
    featured: false,
    stock: 38,
  },
  {
    id: "cast-iron-gate-valve-2in",
    slug: "cast-iron-gate-valve-2in",
    sku: "IRK-PL-02",
    name: "Cast Iron Gate Valve, 2″",
    category: "plumbing",
    price: 32500,
    weightKg: 3.8,
    image: "/images/products/gate-valve.webp",
    imageAlt: "A cast iron gate valve fitted to a pipe",
    tagline: "A flanged isolation valve for mains water runs.",
    description:
      "A 2-inch cast iron gate valve for isolating mains water runs. Flanged ends bolt onto standard pipework, and the handwheel opens slowly to reduce water hammer.",
    specs: [
      { label: "Size", value: "2″" },
      { label: "Body", value: "Cast iron" },
      { label: "Trim", value: "Brass" },
      { label: "Connection", value: "Flanged" },
      { label: "Pressure rating", value: "PN16" },
      { label: "Weight", value: "3.8 kg" },
    ],
    featured: false,
    stock: 9,
  },
  {
    id: "brass-pillar-tap",
    slug: "brass-pillar-tap",
    sku: "IRK-PL-03",
    name: "Brass Pillar Tap, 1/2″",
    category: "plumbing",
    price: 8500,
    weightKg: 0.6,
    image: "/images/products/tap.webp",
    imageAlt: "A brass pillar tap with a water droplet",
    tagline: "A solid brass tap for basins, sinks and stands.",
    description:
      "A solid brass pillar tap with a 1/2″ BSP thread that fits standard pipework. The polished body and cross head handle suit basins, sinks and outdoor stands.",
    specs: [
      { label: "Inlet", value: "1/2″ BSP" },
      { label: "Body", value: "Solid brass" },
      { label: "Finish", value: "Polished brass" },
      { label: "Handle", value: "Cross head" },
      { label: "Use", value: "Cold water" },
      { label: "Weight", value: "0.6 kg" },
    ],
    featured: true,
    stock: 34,
  },
  {
    id: "outdoor-tap-hose-connector-set",
    slug: "outdoor-tap-hose-connector-set",
    sku: "IRK-PL-04",
    name: "Outdoor Tap & Hose Connector Set",
    category: "plumbing",
    price: 11500,
    weightKg: 0.8,
    image: "/images/products/tap-hose.webp",
    imageAlt: "A wall-mounted outdoor tap with a green hose connected",
    tagline: "A wall tap, hose connector and PTFE tape in one pack.",
    description:
      "A wall-mounted outdoor tap with a threaded spout and quick-fit hose connector. Screws onto a 1/2″ supply and takes a standard garden hose for washing down or watering.",
    specs: [
      { label: "Inlet", value: "1/2″" },
      { label: "Outlet", value: "3/4″ hose tail" },
      { label: "Body", value: "Brass" },
      { label: "In the pack", value: "Tap, connector, PTFE tape" },
      { label: "Weight", value: "0.8 kg" },
    ],
    featured: false,
    stock: 26,
  },

  // ---------------- Electrical ----------------
  {
    id: "2-5mm-copper-cable-100m",
    slug: "2-5mm-copper-cable-100m",
    sku: "IRK-EL-01",
    name: "2.5mm² Copper Cable, 100m Coil",
    category: "electrical",
    price: 68000,
    weightKg: 18.5,
    image: "/images/products/copper-cable.webp",
    imageAlt: "Stripped copper cable ends showing bright copper strands",
    tagline: "PVC-insulated single-core copper cable for lighting and sockets.",
    description:
      "A 100m coil of 2.5mm² single-core copper cable for lighting and socket circuits. PVC insulated and supplied on a sealed coil for the rough-in stage.",
    specs: [
      { label: "Conductor size", value: "2.5 mm²" },
      { label: "Length", value: "100 m" },
      { label: "Conductor", value: "Plain copper" },
      { label: "Insulation", value: "PVC" },
      { label: "Typical use", value: "Lighting and socket circuits" },
      { label: "Weight", value: "18.5 kg" },
    ],
    featured: false,
    stock: 12,
  },
  {
    id: "13a-universal-wall-socket",
    slug: "13a-universal-wall-socket",
    sku: "IRK-EL-02",
    name: "13A Universal Wall Socket",
    category: "electrical",
    price: 5200,
    weightKg: 0.2,
    image: "/images/products/wall-socket.webp",
    imageAlt: "A universal wall socket plate with a plug connected",
    tagline: "A shuttered universal socket that fits 86mm back boxes.",
    description:
      "A 13A universal wall socket with a shuttered face and brass screw terminals. Fits standard 86mm back boxes and takes UK, EU and US plugs.",
    specs: [
      { label: "Rating", value: "13A, 250V~" },
      { label: "Compatibility", value: "UK, EU and US plugs" },
      { label: "Mounting", value: "86 mm back box" },
      { label: "Face", value: "Flame-retardant polycarbonate" },
      { label: "Terminals", value: "Brass" },
      { label: "Weight", value: "0.2 kg" },
    ],
    featured: false,
    stock: 58,
  },
  {
    id: "12w-led-bulb-e27",
    slug: "12w-led-bulb-e27",
    sku: "IRK-EL-03",
    name: "12W LED Bulb, E27 Daylight",
    category: "electrical",
    price: 3200,
    weightKg: 0.15,
    image: "/images/products/led-bulb.webp",
    imageAlt: "Two white LED bulbs on a yellow background",
    tagline: "1,200 lumens of daylight white on a standard E27 base.",
    description:
      "A 12W LED bulb in daylight white with an E27 screw base. It gives 1,200 lumens straight away and uses a fraction of the power of the halogen it replaces.",
    specs: [
      { label: "Wattage", value: "12W" },
      { label: "Brightness", value: "1,200 lm" },
      { label: "Colour temperature", value: "6500K daylight" },
      { label: "Base", value: "E27" },
      { label: "Rated life", value: "15,000 hours" },
      { label: "Weight", value: "0.15 kg" },
    ],
    featured: true,
    stock: 72,
  },
  {
    id: "3m-extension-lead-13a",
    slug: "3m-extension-lead-13a",
    sku: "IRK-EL-04",
    name: "3m Extension Lead, 13A",
    category: "electrical",
    price: 7200,
    weightKg: 0.7,
    image: "/images/products/extension-lead.webp",
    imageAlt: "A coiled white extension lead with a moulded plug",
    tagline: "A moulded 13A plug and socket on a 3m heavy-duty lead.",
    description:
      "A 3m extension lead with a moulded 13A plug and socket, wired in 1.5mm² three-core cable. Useful for reaching a work light, charger or tool from the nearest outlet.",
    specs: [
      { label: "Length", value: "3 m" },
      { label: "Rating", value: "13A, 250V~" },
      { label: "Cable", value: "1.5 mm² 3-core" },
      { label: "Plug", value: "Moulded 13A" },
      { label: "Colour", value: "White" },
      { label: "Weight", value: "0.7 kg" },
    ],
    featured: false,
    stock: 41,
  },

  // ---------------- Safety & workwear ----------------
  {
    id: "site-safety-helmet-yellow",
    slug: "site-safety-helmet-yellow",
    sku: "IRK-SF-01",
    name: "Site Safety Helmet, Yellow",
    category: "safety",
    price: 9500,
    weightKg: 0.4,
    image: "/images/products/helmet.webp",
    imageAlt: "A yellow site safety helmet",
    tagline: "Six-point harness, ratchet adjuster and accessory slots.",
    description:
      "A high-density polyethylene safety helmet with a six-point harness and adjustable ratchet. The brim keeps sun and debris off your face, and the side slots take standard earmuffs.",
    specs: [
      { label: "Standard", value: "EN 397" },
      { label: "Shell", value: "High-density polyethylene" },
      { label: "Harness", value: "6-point with ratchet" },
      { label: "Head size", value: "52–64 cm" },
      { label: "Colour", value: "Yellow" },
      { label: "Weight", value: "0.4 kg" },
    ],
    featured: true,
    stock: 33,
  },
  {
    id: "polycarbonate-safety-goggles",
    slug: "polycarbonate-safety-goggles",
    sku: "IRK-SF-02",
    name: "Safety Goggles, Anti-Fog",
    category: "safety",
    price: 4200,
    weightKg: 0.12,
    image: "/images/products/goggles.webp",
    imageAlt: "Orange-framed safety goggles resting on a work jacket",
    tagline: "Over-glasses goggles with an anti-fog polycarbonate lens.",
    description:
      "Over-glasses safety goggles with a wide polycarbonate lens and indirect vents. The anti-fog coating keeps your view clear on humid sites, and the frame fits over prescription glasses.",
    specs: [
      { label: "Lens", value: "Polycarbonate" },
      { label: "Coating", value: "Anti-fog" },
      { label: "Standard", value: "EN 166" },
      { label: "Venting", value: "Indirect" },
      { label: "Fits over glasses", value: "Yes" },
      { label: "Weight", value: "0.12 kg" },
    ],
    featured: false,
    stock: 47,
  },
  {
    id: "cut-resistant-work-gloves",
    slug: "cut-resistant-work-gloves",
    sku: "IRK-SF-03",
    name: "Cut-Resistant Work Gloves",
    category: "safety",
    price: 6500,
    weightKg: 0.15,
    image: "/images/products/gloves.webp",
    imageAlt: "A pair of worn yellow work gloves on a workshop surface",
    tagline: "Nitrile-coated palm with a breathable knit back.",
    description:
      "A pair of cut-resistant work gloves with a nitrile palm for grip on wet or oily parts. The breathable knit back keeps hands cooler during long shifts. Size L (9).",
    specs: [
      { label: "Size", value: "L (9)" },
      { label: "Liner", value: "HPPE blend knit" },
      { label: "Palm", value: "Nitrile foam" },
      { label: "Cuff", value: "Elastic knit" },
      { label: "Weight", value: "0.15 kg" },
    ],
    featured: false,
    stock: 52,
  },
  {
    id: "steel-toe-work-boots",
    slug: "steel-toe-work-boots",
    sku: "IRK-SF-04",
    name: "Steel-Toe Work Boots",
    category: "safety",
    price: 42000,
    weightKg: 1.9,
    image: "/images/products/boots.webp",
    imageAlt: "A pair of tan leather work boots on a wooden floor",
    tagline: "Full-grain leather uppers with steel toes and rubber soles.",
    description:
      "Full-grain leather work boots with a steel toe cap and oil-resistant rubber outsole. A padded collar and breathable mesh lining keep them comfortable through a full shift. Size UK 9.",
    specs: [
      { label: "Size", value: "UK 9" },
      { label: "Upper", value: "Full-grain leather" },
      { label: "Toe cap", value: "Steel, 200J" },
      { label: "Outsole", value: "Oil-resistant rubber" },
      { label: "Weight", value: "1.9 kg per pair" },
    ],
    featured: false,
    stock: 16,
  },

  // ---------------- Paint & finishing ----------------
  {
    id: "acrylic-emulsion-paint-20l-white",
    slug: "acrylic-emulsion-paint-20l-white",
    sku: "IRK-PF-01",
    name: "Acrylic Emulsion Paint, 20L White",
    category: "paint",
    price: 36500,
    weightKg: 24,
    image: "/images/products/paint.webp",
    imageAlt: "White emulsion paint being stirred in a pail",
    tagline: "A 20-litre pail of matt white paint for walls and ceilings.",
    description:
      "A 20-litre pail of white acrylic emulsion for interior walls and ceilings. Covers up to 160m² in one coat on sealed plaster and can be recoated after two to four hours.",
    specs: [
      { label: "Volume", value: "20 L" },
      { label: "Finish", value: "Matt" },
      { label: "Colour", value: "White" },
      { label: "Coverage", value: "Up to 160 m² per coat" },
      { label: "Recoat time", value: "2–4 hours" },
      { label: "Weight", value: "24 kg" },
    ],
    featured: false,
    stock: 20,
  },
  {
    id: "5-piece-paint-brush-set",
    slug: "5-piece-paint-brush-set",
    sku: "IRK-PF-02",
    name: "5-Piece Paint Brush Set",
    category: "paint",
    price: 8200,
    weightKg: 0.4,
    image: "/images/products/brushes.webp",
    imageAlt: "A red-handled paint brush resting in a paint pail",
    tagline: "Synthetic-filament brushes from 1″ to 3″ for emulsion and gloss.",
    description:
      "Five brushes with synthetic filaments for water-based and solvent paints. Stainless ferrules resist rust and the lacquered handles stay comfortable on long touch-up runs.",
    specs: [
      { label: "Pieces", value: "5" },
      { label: "Widths", value: "1″, 1.5″, 2″, 2.5″, 3″" },
      { label: "Bristles", value: "Synthetic filament" },
      { label: "Ferrule", value: "Stainless steel" },
      { label: "Handle", value: "Lacquered wood" },
      { label: "Weight", value: "0.4 kg" },
    ],
    featured: false,
    stock: 36,
  },
  {
    id: "9in-paint-roller-tray-kit",
    slug: "9in-paint-roller-tray-kit",
    sku: "IRK-PF-03",
    name: "9″ Paint Roller & Tray Kit",
    category: "paint",
    price: 6900,
    weightKg: 0.9,
    image: "/images/products/roller-kit.webp",
    imageAlt: "A paint roller, tray and small pail ready for a wall",
    tagline: "Frame, two sleeves and a deep tray for fast wall coats.",
    description:
      "A 9-inch roller frame with two medium-nap sleeves and a deep plastic tray. The 12mm nap suits emulsion on smooth and lightly textured walls.",
    specs: [
      { label: "Roller width", value: "9″ / 230 mm" },
      { label: "Nap", value: "12 mm medium" },
      { label: "Sleeves", value: "2 included" },
      { label: "Tray", value: "230 mm deep plastic" },
      { label: "Frame", value: "Steel with plastic grip" },
      { label: "Weight", value: "0.9 kg" },
    ],
    featured: true,
    stock: 29,
  },
];

export function getCategory(id: string): Category | undefined {
  return CATEGORIES.find((c) => c.id === id);
}

export function getProductById(idOrSlug: string): Product | undefined {
  const key = idOrSlug.trim().toLowerCase();
  return PRODUCTS.find((p) => p.id === key || p.slug === key);
}

export function getProductsByCategory(category: CategoryId): Product[] {
  return PRODUCTS.filter((p) => p.category === category);
}

export function getFeaturedProducts(): Product[] {
  return PRODUCTS.filter((p) => p.featured);
}

export function getRelatedProducts(product: Product, limit = 4): Product[] {
  const sameCategory = PRODUCTS.filter(
    (p) => p.category === product.category && p.id !== product.id,
  );
  const others = PRODUCTS.filter(
    (p) => p.category !== product.category && p.featured,
  );
  return [...sameCategory, ...others].slice(0, limit);
}
