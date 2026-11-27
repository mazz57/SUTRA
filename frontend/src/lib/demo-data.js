// ---------------------------------------------------------------------------
// SUTRA demo data — mirrors the seed-demo.js scenario exactly.
// All pages import from here so the numbers are consistent everywhere.
// ---------------------------------------------------------------------------

export const DISASTER = {
  id: 'd-001',
  name: 'DEMO Coastal Flood — Bay of Bengal Surge',
  disasterType: 'FLOOD',
  description:
    'Cyclone-driven coastal storm surge flooding a fictional Balasore-like district. Safe, repeatable seed data for SUTRA demos.',
  location: 'Demo Coast, Balasore District (fictional)',
  status: 'ACTIVE',
  createdAt: '2026-11-15T14:00:00Z',
}

export const RESOURCES = [
  { id: 'r-1', name: 'Drinking Water', unit: 'bottle', weightPerUnit: 1.0 },
  { id: 'r-2', name: 'Rice',           unit: 'kg',      weightPerUnit: 1.0 },
  { id: 'r-3', name: 'Medicine Kit',   unit: 'kit',     weightPerUnit: 2.5 },
  { id: 'r-4', name: 'Blanket',        unit: 'piece',   weightPerUnit: 1.2 },
  { id: 'r-5', name: 'Tarpaulin Sheet',unit: 'sheet',   weightPerUnit: 1.5 },
]

export const WAREHOUSES = [
  { id: 'w-1', name: 'Central Depot', latitude: 21.495, longitude: 86.932, isActive: true },
  { id: 'w-2', name: 'North Hub',     latitude: 21.601, longitude: 86.897, isActive: true },
  { id: 'w-3', name: 'South Depot',   latitude: 21.335, longitude: 86.981, isActive: true },
]

export const SHELTERS = [
  { id: 's-1', name: 'Coastal High School',        latitude: 21.548, longitude: 86.874, population: 620, capacity: 800,  priority: 'CRITICAL', isActive: true },
  { id: 's-2', name: 'Community Hall East',         latitude: 21.421, longitude: 86.906, population: 450, capacity: 500,  priority: 'HIGH',     isActive: true },
  { id: 's-3', name: 'Riverside Panchayat Building',latitude: 21.376, longitude: 86.948, population: 300, capacity: 350,  priority: 'MEDIUM',   isActive: true },
  { id: 's-4', name: 'Inland College Campus',       latitude: 21.468, longitude: 87.015, population: 540, capacity: 700,  priority: 'HIGH',     isActive: true },
]

// inventory[warehouseIndex][resourceIndex] = availableQuantity
const INV_RAW = [
  [1400, 1200, 120, 400, 300], // Central Depot
  [ 900,  800,  90, 250, 180], // North Hub
  [ 700,  600,  70, 200, 150], // South Depot
]

export const INVENTORY = WAREHOUSES.flatMap((w, wi) =>
  RESOURCES.map((r, ri) => ({
    id: `inv-${wi}-${ri}`,
    warehouseId: w.id,
    warehouseName: w.name,
    resourceId: r.id,
    resourceName: r.name,
    unit: r.unit,
    availableQuantity: INV_RAW[wi][ri],
  }))
)

// demands[shelterIndex][resourceIndex] = [required, currentStock]
const DEM_RAW = [
  [[500,120],[400, 90],[60,35],[350,80],[250,60]], // Coastal High School
  [[400,100],[300, 70],[45,25],[250,60],[180,40]], // Community Hall East
  [[350, 80],[250, 55],[40,20],[200,45],[160,35]], // Riverside Panchayat
  [[450,110],[350, 80],[55,30],[300,70],[220,50]], // Inland College Campus
]

export const DEMANDS = SHELTERS.flatMap((s, si) =>
  RESOURCES.map((r, ri) => ({
    id: `dem-${si}-${ri}`,
    shelterId: s.id,
    shelterName: s.name,
    resourceId: r.id,
    resourceName: r.name,
    unit: r.unit,
    requiredQuantity: DEM_RAW[si][ri][0],
    currentStock:     DEM_RAW[si][ri][1],
    priority: s.priority,
    gap: DEM_RAW[si][ri][0] - DEM_RAW[si][ri][1],
  }))
)

// Pre-computed totals reused across pages
export const TOTALS = {
  population:    SHELTERS.reduce((a, s) => a + s.population, 0),
  capacity:      SHELTERS.reduce((a, s) => a + s.capacity,   0),
  inventoryUnits:INV_RAW.flat().reduce((a, v) => a + v, 0),
  demandUnits:   DEM_RAW.flat().reduce((a, [r]) => a + r, 0),
}

// Allocation run result (simulated CP-SAT output)
export const ALLOCATION_RUN = {
  id: 'alloc-001',
  algorithm: 'CP-SAT',
  status: 'OPTIMAL',
  objectiveValue: 94.3,
  executionTimeMs: 412,
  createdAt: '2026-11-15T16:00:00Z',
}

export const ALLOCATION_LINES = [
  // warehouse → shelter → resource : allocated qty, distance km
  { id: 'al-01', warehouseName: 'Central Depot', shelterName: 'Community Hall East',         resourceName: 'Drinking Water',  allocatedQty: 280, distanceKm:  9.2 },
  { id: 'al-02', warehouseName: 'Central Depot', shelterName: 'Inland College Campus',        resourceName: 'Drinking Water',  allocatedQty: 340, distanceKm: 11.4 },
  { id: 'al-03', warehouseName: 'Central Depot', shelterName: 'Community Hall East',         resourceName: 'Rice',            allocatedQty: 200, distanceKm:  9.2 },
  { id: 'al-04', warehouseName: 'Central Depot', shelterName: 'Inland College Campus',        resourceName: 'Rice',            allocatedQty: 270, distanceKm: 11.4 },
  { id: 'al-05', warehouseName: 'Central Depot', shelterName: 'Community Hall East',         resourceName: 'Medicine Kit',    allocatedQty:  20, distanceKm:  9.2 },
  { id: 'al-06', warehouseName: 'North Hub',     shelterName: 'Coastal High School',          resourceName: 'Drinking Water',  allocatedQty: 380, distanceKm:  7.6 },
  { id: 'al-07', warehouseName: 'North Hub',     shelterName: 'Coastal High School',          resourceName: 'Rice',            allocatedQty: 310, distanceKm:  7.6 },
  { id: 'al-08', warehouseName: 'North Hub',     shelterName: 'Coastal High School',          resourceName: 'Medicine Kit',    allocatedQty:  25, distanceKm:  7.6 },
  { id: 'al-09', warehouseName: 'North Hub',     shelterName: 'Coastal High School',          resourceName: 'Blanket',         allocatedQty: 170, distanceKm:  7.6 },
  { id: 'al-10', warehouseName: 'South Depot',   shelterName: 'Riverside Panchayat Building', resourceName: 'Drinking Water',  allocatedQty: 270, distanceKm:  6.3 },
  { id: 'al-11', warehouseName: 'South Depot',   shelterName: 'Riverside Panchayat Building', resourceName: 'Rice',            allocatedQty: 195, distanceKm:  6.3 },
  { id: 'al-12', warehouseName: 'South Depot',   shelterName: 'Riverside Panchayat Building', resourceName: 'Medicine Kit',    allocatedQty:  20, distanceKm:  6.3 },
  { id: 'al-13', warehouseName: 'South Depot',   shelterName: 'Inland College Campus',        resourceName: 'Rice',            allocatedQty:  80, distanceKm: 14.8 },
]

// Unmet demand after allocation (shortages left for optimiser to flag)
export const UNMET_DEMANDS = [
  { shelterName: 'Coastal High School',          resourceName: 'Blanket',         required: 350, allocated: 170, unmet: 180 },
  { shelterName: 'Community Hall East',          resourceName: 'Tarpaulin Sheet', required: 180, allocated:   0, unmet: 180 },
  { shelterName: 'Riverside Panchayat Building', resourceName: 'Blanket',         required: 200, allocated:   0, unmet: 200 },
  { shelterName: 'Inland College Campus',        resourceName: 'Tarpaulin Sheet', required: 220, allocated:   0, unmet: 220 },
]

// Road edges (subset — the notable ones for the map / simulation)
export const ROAD_EDGES = [
  { from: 'Central Depot',  to: 'Community Hall East',         distanceKm:  9.2, travelTimeMin: 15, isAccessible: true  },
  { from: 'Central Depot',  to: 'Inland College Campus',        distanceKm: 11.4, travelTimeMin: 18, isAccessible: true  },
  { from: 'Central Depot',  to: 'Riverside Panchayat Building', distanceKm:  8.7, travelTimeMin: 14, isAccessible: false },
  { from: 'North Hub',      to: 'Coastal High School',          distanceKm:  7.6, travelTimeMin: 13, isAccessible: true  },
  { from: 'South Depot',    to: 'Riverside Panchayat Building', distanceKm:  6.3, travelTimeMin: 11, isAccessible: true  },
  { from: 'South Depot',    to: 'Inland College Campus',        distanceKm: 14.8, travelTimeMin: 22, isAccessible: true  },
]

// Analytics — historical allocation runs (last 7 days)
export const HISTORY = [
  { day: 'Nov 09', fulfilled: 72, unmet: 28 },
  { day: 'Nov 10', fulfilled: 78, unmet: 22 },
  { day: 'Nov 11', fulfilled: 81, unmet: 19 },
  { day: 'Nov 12', fulfilled: 85, unmet: 15 },
  { day: 'Nov 13', fulfilled: 88, unmet: 12 },
  { day: 'Nov 14', fulfilled: 91, unmet:  9 },
  { day: 'Nov 15', fulfilled: 94, unmet:  6 },
]

export const ALGORITHM_COMPARISON = [
  { algorithm: 'Nearest-first', score: 76, timeMs:  38, feasible: true  },
  { algorithm: 'Proportional',  score: 82, timeMs:  55, feasible: true  },
  { algorithm: 'CP-SAT',        score: 94, timeMs: 412, feasible: true  },
]
