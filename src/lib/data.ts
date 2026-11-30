import { IProperty } from "@/components/property-card";






export const propertiesForRent: IProperty[] = [
  {
    id: "r1",
    slug: "the-ridge-executive-suite",
    title: "The Ridge Executive Suite",
    description: "An executive suite offering premium living in the diplomatic enclave. Fully managed by WunkatHomes with instant digital tenancy agreements.",
    price: 3500,
    listingType: "For_Rent",
    status: "Available",
    features: {
      bedrooms: 2,
      bathrooms: 2.5,
      sizeSqm: 1800,
    },
    terms: { leaseTerm: "1 Year Minimum" },
    smartLock: { hasSmartLock: true },
    images: [
      "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?q=80&w=2070&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1502672260266-1c1de2d9d0cb?q=80&w=2073&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1493809842364-78817add7ff6?q=80&w=2070&auto=format&fit=crop",
    ],
    property: {
      propertyType: "Apartment_Building",
      location: "Ridge, Accra",
    },
  },
  {
    id: "r2",
    slug: "labone-garden-loft",
    title: "Labone Garden Loft",
    description: "A beautiful loft surrounded by lush gardens. Experience zero-compromise living with no third-party landlord interference.",
    price: 2200,
    listingType: "For_Rent",
    status: "Available",
    features: {
      bedrooms: 1,
      bathrooms: 1,
      sizeSqm: 1100,
    },
    terms: { leaseTerm: "6 Months Minimum" },
    smartLock: { hasSmartLock: true },
    images: [
      "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?q=80&w=2070&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1502005097973-6a708b7cd211?q=80&w=2070&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1484154218962-a197022b5858?q=80&w=2074&auto=format&fit=crop",
    ],
    property: {
      propertyType: "Apartment_Building",
      location: "Labone, Accra",
    },
  },
  {
    id: "r3",
    slug: "cantonments-city-townhouse",
    title: "Cantonments City Townhouse",
    description: "Spacious multi-level townhouse in the heart of Cantonments. Features hybrid payment clearing and rapid Tuya lock deployment upon verification.",
    price: 4500,
    listingType: "For_Rent",
    status: "Available",
    features: {
      bedrooms: 3,
      bathrooms: 3.5,
      sizeSqm: 2600,
    },
    terms: { leaseTerm: "1 Year Minimum" },
    smartLock: { hasSmartLock: true },
    images: [
      "https://images.unsplash.com/photo-1512918728675-ed5a9ecdebfd?q=80&w=2070&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?q=80&w=2070&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1600607687931-cecebd80d6c0?q=80&w=2070&auto=format&fit=crop",
    ],
    property: {
      propertyType: "House",
      location: "Cantonments, Accra",
    },
  },
  {
    id: "r4",
    slug: "dzorwulu-minimalist-flat",
    title: "Dzorwulu Minimalist Flat",
    description: "Clean, modern, and minimalist flat designed for the young professional. Access your home directly through your smartphone via the Wunkat app.",
    price: 1800,
    listingType: "For_Rent",
    status: "Available",
    features: {
      bedrooms: 2,
      bathrooms: 2,
      sizeSqm: 1450,
    },
    terms: { leaseTerm: "1 Year Minimum" },
    smartLock: { hasSmartLock: true },
    images: [
      "https://images.unsplash.com/photo-1493663284031-b7e3aefcae8e?q=80&w=2070&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1554995207-c18c203602cb?q=80&w=2070&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1505691938895-1758d7feb511?q=80&w=2070&auto=format&fit=crop",
    ],
    property: {
      propertyType: "Apartment_Building",
      location: "Dzorwulu, Accra",
    },
  },
  {
    id: "r5",
    slug: "airport-city-penthouse",
    title: "Airport City Penthouse",
    description: "Unrivaled luxury and panoramic views of Airport City. 100% verified portfolio asset offering a frictionless digital leasing experience.",
    price: 6000,
    listingType: "For_Rent",
    status: "Available",
    features: {
      bedrooms: 4,
      bathrooms: 4.5,
      sizeSqm: 3800,
    },
    terms: { leaseTerm: "2 Years Minimum" },
    smartLock: { hasSmartLock: true },
    images: [
      "https://images.unsplash.com/photo-1600607688969-a5bfcd64bd2b?q=80&w=2070&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?q=80&w=2070&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?q=80&w=2067&auto=format&fit=crop",
    ],
    property: {
      propertyType: "Apartment_Building",
      location: "Airport City, Accra",
    },
  },
  {
    id: "r6",
    slug: "east-legon-smart-studio",
    title: "East Legon Smart Studio",
    description: "Fully automated, turnkey smart studio. Subscription-based luxury with absolutely zero broker fees required to move in.",
    price: 1200,
    listingType: "For_Rent",
    status: "Available",
    features: {
      bedrooms: 1,
      bathrooms: 1,
      sizeSqm: 850,
    },
    terms: { leaseTerm: "3 Months Minimum" },
    smartLock: { hasSmartLock: true },
    images: [
      "https://images.unsplash.com/photo-1536376072261-38c75010e6c9?q=80&w=2071&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1556020685-e631998f7c7b?q=80&w=2000&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1524758631624-e2822e304c36?q=80&w=2070&auto=format&fit=crop",
    ],
    property: {
      propertyType: "Apartment_Building",
      location: "East Legon, Accra",
    },
  },
];



export const propertiesForSale: IProperty[] = [
  {
    id: "s1",
    slug: "the-glasshouse-villa",
    title: "The Glasshouse Villa",
    description: "A breathtaking modern villa featuring floor-to-ceiling glass architecture. 100% verified asset ready for immediate digital acquisition and ownership transfer.",
    price: 1250000,
    listingType: "For_Sale",
    status: "Available",
    features: {
      bedrooms: 4,
      bathrooms: 4.5,
      sizeSqm: 4200,
    },
    terms: { leaseTerm: null },
    smartLock: { hasSmartLock: true },
    images: [
      "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?q=80&w=2075&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?q=80&w=2070&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1600607687931-cecebd80d6c0?q=80&w=2070&auto=format&fit=crop",
    ],
    property: {
      propertyType: "House",
      location: "East Legon, Accra",
    },
  },
  {
    id: "s2",
    slug: "cantonments-penthouse-sale",
    title: "Cantonments Penthouse",
    description: "An exclusive penthouse acquisition opportunity. Bypass the archaic real estate market with our frictionless D2C transaction ledger and zero broker fees.",
    price: 850000,
    listingType: "For_Sale",
    status: "Available",
    features: {
      bedrooms: 3,
      bathrooms: 3,
      sizeSqm: 2800,
    },
    terms: { leaseTerm: null },
    smartLock: { hasSmartLock: true },
    images: [
      "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?q=80&w=2070&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1493809842364-78817add7ff6?q=80&w=2070&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1502672260266-1c1de2d9d0cb?q=80&w=2073&auto=format&fit=crop",
    ],
    property: {
      propertyType: "Apartment_Building",
      location: "Cantonments, Accra",
    },
  },
  {
    id: "s3",
    slug: "airport-residential-estate",
    title: "Airport Residential Estate",
    description: "A massive diplomatic-grade estate in a highly coveted enclave. Secure this asset directly from the Wunkat portfolio with complete legal transparency.",
    price: 2100000,
    listingType: "For_Sale",
    status: "Available",
    features: {
      bedrooms: 5,
      bathrooms: 6,
      sizeSqm: 6500,
    },
    terms: { leaseTerm: null },
    smartLock: { hasSmartLock: false }, // Simulating an estate that might use physical security staff
    images: [
      "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?q=80&w=2067&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?q=80&w=2070&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?q=80&w=2070&auto=format&fit=crop",
    ],
    property: {
      propertyType: "House",
      location: "Airport Residential, Accra",
    },
  },
  {
    id: "s4",
    slug: "osu-modern-townhouse-sale",
    title: "Osu Modern Townhouse",
    description: "A prime piece of urban real estate. Own a multi-level modern townhouse in the vibrant heart of Osu, backed by Wunkat's verified quality standard.",
    price: 950000,
    listingType: "For_Sale",
    status: "Available",
    features: {
      bedrooms: 3,
      bathrooms: 3.5,
      sizeSqm: 3100,
    },
    terms: { leaseTerm: null },
    smartLock: { hasSmartLock: true },
    images: [
      "https://images.unsplash.com/photo-1583608205776-bfd35f0d9f83?q=80&w=2070&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?q=80&w=2070&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?q=80&w=2070&auto=format&fit=crop",
    ],
    property: {
      propertyType: "House",
      location: "Osu, Accra",
    },
  },
  {
    id: "s5",
    slug: "spintex-luxury-duplex",
    title: "Spintex Luxury Duplex",
    description: "Spacious luxury duplex designed for family living. Execute the transaction via our secure hybrid payment ledger and receive keys instantly upon clearing.",
    price: 600000,
    listingType: "For_Sale",
    status: "Available",
    features: {
      bedrooms: 4,
      bathrooms: 4,
      sizeSqm: 3800,
    },
    terms: { leaseTerm: null },
    smartLock: { hasSmartLock: true },
    images: [
      "https://images.unsplash.com/photo-1512915922686-57c11dde9b6b?q=80&w=2073&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?q=80&w=2070&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1600607687931-cecebd80d6c0?q=80&w=2070&auto=format&fit=crop",
    ],
    property: {
      propertyType: "House",
      location: "Spintex, Accra",
    },
  },
  {
    id: "s6",
    slug: "labone-executive-suite-sale",
    title: "Labone Executive Suite",
    description: "Premium residential suite perfect for an investment portfolio or personal residence. Acquire this asset with zero physical paperwork.",
    price: 1450000,
    listingType: "For_Sale",
    status: "Available",
    features: {
      bedrooms: 4,
      bathrooms: 4.5,
      sizeSqm: 4500,
    },
    terms: { leaseTerm: null },
    smartLock: { hasSmartLock: true },
    images: [
      "https://images.unsplash.com/photo-1600607688969-a5bfcd64bd2b?q=80&w=2070&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1493809842364-78817add7ff6?q=80&w=2070&auto=format&fit=crop",
      "https://images.unsplash.com/photo-1502672260266-1c1de2d9d0cb?q=80&w=2073&auto=format&fit=crop",
    ],
    property: {
      propertyType: "Apartment_Building",
      location: "Labone, Accra",
    },
  },
];

export const inventory: IProperty[] = [
  { 
    id: "1", 
    slug: "the-glasshouse-villa",
    title: "The Glasshouse Villa", 
    description: "A breathtaking modern villa featuring floor-to-ceiling glass architecture, expansive living spaces, and unparalleled privacy. Fully integrated into the Wunkat ecosystem.",
    price: 1250000, 
    listingType: "For_Sale",
    status: "Available",
    features: {
      bedrooms: 4,
      bathrooms: 4.5,
      sizeSqm: 4200, // Kept original numbers, mapped to sizeSqm
    },
    terms: { leaseTerm: null }, // Null for sales
    smartLock: { hasSmartLock: true },
    images: ["https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?q=80&w=2075"],
    property: {
      propertyType: "House",
      location: "East Legon",
    }
  },
  { 
    id: "2", 
    slug: "cantonments-penthouse",
    title: "Cantonments Penthouse", 
    description: "Luxury elevated. This penthouse offers uninterrupted views of the city skyline, zero broker interference, and instant Tuya smart-lock access upon lease verification.",
    price: 8500, 
    listingType: "For_Rent",
    status: "Available",
    features: {
      bedrooms: 3,
      bathrooms: 3,
      sizeSqm: 2800,
    },
    terms: { leaseTerm: "1 Year Minimum" },
    smartLock: { hasSmartLock: true },
    images: ["https://images.unsplash.com/photo-1512917774080-9991f1c4c750?q=80&w=2070"],
    property: {
      propertyType: "Apartment_Building",
      location: "Cantonments",
    }
  },
  { 
    id: "3", 
    slug: "airport-city-corporate-hub",
    title: "Airport City Corporate Hub", 
    description: "Prime commercial real estate located in the heart of the business district. Engineered for seamless digital acquisition and immediate ownership transfer.",
    price: 4100000, 
    listingType: "For_Sale",
    status: "Available",
    features: {
      bedrooms: 0,
      bathrooms: 6,
      sizeSqm: 12500,
    },
    terms: { leaseTerm: null },
    smartLock: { hasSmartLock: false },
    images: ["https://images.unsplash.com/photo-1497366216548-37526070297c?q=80&w=2069"],
    property: {
      propertyType: "Commercial",
      location: "Airport Residential",
    }
  },
  { 
    id: "4", 
    slug: "osu-modern-townhouse",
    title: "Osu Modern Townhouse", 
    description: "A sleek, multi-level townhouse offering vibrant city living. Fully managed by the Wunkat infrastructure with digital tenancy agreements.",
    price: 4500, 
    listingType: "For_Rent",
    status: "Available",
    features: {
      bedrooms: 3,
      bathrooms: 3.5,
      sizeSqm: 3100,
    },
    terms: { leaseTerm: "1 Year Minimum" },
    smartLock: { hasSmartLock: true },
    images: ["https://images.unsplash.com/photo-1583608205776-bfd35f0d9f83?q=80&w=2070"],
    property: {
      propertyType: "House",
      location: "Osu",
    }
  },
  { 
    id: "5", 
    slug: "aburi-view-plots",
    title: "Aburi View Plots", 
    description: "Exceptional elevated land plots offering panoramic mountain views. Clean title, 100% verified, and ready for immediate architectural development.",
    price: 150000, 
    listingType: "For_Sale",
    status: "Available",
    features: {
      bedrooms: 0,
      bathrooms: 0,
      sizeSqm: 10000,
    },
    terms: { leaseTerm: null },
    smartLock: { hasSmartLock: false },
    images: ["https://images.unsplash.com/photo-1500382017468-9049fed747ef?q=80&w=2032"],
    property: {
      propertyType: "Land",
      location: "Other", // Usually map to "Aburi" based on title
    }
  },
  { 
    id: "6", 
    slug: "labone-executive-suite",
    title: "Labone Executive Suite", 
    description: "An elite residential suite designed for the modern executive. Features premium finishes, zero third-party landlords, and absolute quality control.",
    price: 1450000, 
    listingType: "For_Sale",
    status: "Available",
    features: {
      bedrooms: 4,
      bathrooms: 4.5,
      sizeSqm: 4500,
    },
    terms: { leaseTerm: null },
    smartLock: { hasSmartLock: true },
    images: ["https://images.unsplash.com/photo-1600607688969-a5bfcd64bd2b?q=80&w=2070"],
    property: {
      propertyType: "Apartment_Building",
      location: "Labone",
    }
  },
  { 
    id: "7", 
    slug: "ridge-diplomatic-residence",
    title: "Ridge Diplomatic Residence", 
    description: "Secure, verified diplomatic-grade residence located in a highly prestigious enclave. Features hybrid payment clearing and rapid Tuya lock deployment.",
    price: 6200, 
    listingType: "For_Rent",
    status: "Available",
    features: {
      bedrooms: 5,
      bathrooms: 5.5,
      sizeSqm: 5100,
    },
    terms: { leaseTerm: "2 Years Minimum" },
    smartLock: { hasSmartLock: true },
    images: ["https://images.unsplash.com/photo-1600585154340-be6161a56a0c?q=80&w=2070"],
    property: {
      propertyType: "House",
      location: "Ridge",
    }
  },
  { 
    id: "8", 
    slug: "spintex-prime-retail-space",
    title: "Spintex Prime Retail Space", 
    description: "High-visibility retail space located on a major commercial artery. Perfect for brand expansion, backed by Wunkat's frictionless digital acquisition flow.",
    price: 850000, 
    listingType: "For_Sale",
    status: "Available",
    features: {
      bedrooms: 0,
      bathrooms: 2,
      sizeSqm: 3400,
    },
    terms: { leaseTerm: null },
    smartLock: { hasSmartLock: false },
    images: ["https://images.unsplash.com/photo-1497366754035-f200968a6e72?q=80&w=2069"],
    property: {
      propertyType: "Commercial",
      location: "Spintex",
    }
  },
  { 
    id: "9", 
    slug: "east-legon-smart-studio",
    title: "East Legon Smart Studio", 
    description: "Subscription-based luxury in a compact footprint. Fully managed, turnkey studio space with secure digital tenancy signing in under three minutes.",
    price: 1200, 
    listingType: "For_Rent",
    status: "Available",
    features: {
      bedrooms: 1,
      bathrooms: 1,
      sizeSqm: 850,
    },
    terms: { leaseTerm: "6 Months Minimum" },
    smartLock: { hasSmartLock: true },
    images: ["https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?q=80&w=2070"],
    property: {
      propertyType: "Apartment_Building",
      location: "East Legon",
    }
  },
  { 
    id: "10", 
    slug: "cantonments-corner-plot",
    title: "Cantonments Corner Plot", 
    description: "A rare acquisition opportunity. This prime corner plot in Cantonments is entirely free of broker disputes and ready for immediate transfer.",
    price: 950000, 
    listingType: "For_Sale",
    status: "Available",
    features: {
      bedrooms: 0,
      bathrooms: 0,
      sizeSqm: 8500,
    },
    terms: { leaseTerm: null },
    smartLock: { hasSmartLock: false },
    images: ["https://images.unsplash.com/photo-1524758631624-e2822e304c36?q=80&w=2070"],
    property: {
      propertyType: "Land",
      location: "Cantonments",
    }
  },
  ...propertiesForRent,
  ...propertiesForSale,
];
