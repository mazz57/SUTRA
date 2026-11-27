import { apiList } from './api.js'

export async function getDemoDisaster(existing) {
  const disasters = existing || await apiList('/disasters')
  return disasters.find(d => d.id === sessionStorage.getItem('sutraScenario')) ||
    disasters.find(d => d.name.startsWith('DEMO')) || disasters[0] || null
}

export const ALGORITHM_LABELS = {
  NEAREST_FIRST: 'Nearest-first',
  PROPORTIONAL: 'Proportional',
  CP_SAT: 'CP-SAT',
}

export const ALGORITHM_OPTIONS = [
  { value: 'NEAREST_FIRST', label: 'Nearest-first' },
  { value: 'PROPORTIONAL', label: 'Proportional' },
  { value: 'CP_SAT', label: 'CP-SAT' },
]

export function formatNumber(value) {
  return Number(value || 0).toLocaleString('en-IN')
}

export function formatDateTime(value) {
  if (!value) return '—'
  return new Date(value).toLocaleString('en-IN')
}

export function buildNameMaps(plan, resources) {
  const warehouses = {}
  const shelters = {}
  const resourceNames = {}

  for (const warehouse of plan?.warehouses || []) {
    warehouses[warehouse.id] = warehouse.name
  }
  for (const shelter of plan?.shelters || []) {
    shelters[shelter.id] = shelter.name
  }
  for (const resource of resources || []) {
    resourceNames[resource.id] = resource.name
  }

  return { warehouses, shelters, resourceNames }
}
