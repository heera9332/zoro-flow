import { describe, it, expect } from 'vitest'
import {
  COUNTRIES,
  COUNTRY_OPTIONS,
  STATES_BY_COUNTRY,
  ALL_STATES,
  CITIES_BY_STATE,
  getCountries,
  getCountryOptions,
  getCountryByCode,
  isValidCountry,
  getStates,
  getStateOptions,
  getStateByCode,
  isValidState,
  getCities,
  getCityOptions,
  isValidCity,
  formatLocation,
} from '@/constants/locations'

describe('Locations & Geographic Select Field Mapping', () => {
  describe('Countries Dataset & Helpers', () => {
    it('exports a comprehensive list of ISO countries (> 230 countries)', () => {
      expect(COUNTRIES.length).toBeGreaterThan(230)
      const us = COUNTRIES.find((c) => c.code === 'US')
      expect(us).toBeDefined()
      expect(us?.name).toBe('United States')
      expect(us?.phoneCode).toBe('+1')
      expect(us?.flag).toBe('🇺🇸')
    })

    it('exports COUNTRY_OPTIONS formatted with label and value for select fields', () => {
      expect(COUNTRY_OPTIONS.length).toBe(COUNTRIES.length)
      expect(COUNTRY_OPTIONS[0]).toHaveProperty('label')
      expect(COUNTRY_OPTIONS[0]).toHaveProperty('value')

      // Verify alphabetical order
      for (let i = 0; i < COUNTRY_OPTIONS.length - 1; i++) {
        expect(
          COUNTRY_OPTIONS[i].label.localeCompare(COUNTRY_OPTIONS[i + 1].label)
        ).toBeLessThanOrEqual(0)
      }
    })

    it('supports getCountryOptions with and without emoji flags', () => {
      const optionsWithoutFlag = getCountryOptions(false)
      const optionsWithFlag = getCountryOptions(true)

      const usWithout = optionsWithoutFlag.find((o) => o.value === 'US')
      const usWith = optionsWithFlag.find((o) => o.value === 'US')

      expect(usWithout?.label).toBe('United States')
      expect(usWith?.label).toContain('🇺🇸')
      expect(usWith?.label).toContain('United States')
    })

    it('finds country by ISO code case-insensitively', () => {
      expect(getCountryByCode('in')?.name).toBe('India')
      expect(getCountryByCode('IN')?.name).toBe('India')
      expect(getCountryByCode('ca')?.name).toBe('Canada')
      expect(getCountryByCode('XYZ')).toBeUndefined()
      expect(getCountryByCode('')).toBeUndefined()
    })

    it('validates country codes accurately', () => {
      expect(isValidCountry('US')).toBe(true)
      expect(isValidCountry('in')).toBe(true)
      expect(isValidCountry('GB')).toBe(true)
      expect(isValidCountry('INVALID')).toBe(false)
      expect(isValidCountry('')).toBe(false)
    })
  })

  describe('States Dataset & Helpers', () => {
    it('maps US states including 50 states, DC, and PR', () => {
      const usStates = getStates('US')
      expect(usStates.length).toBeGreaterThanOrEqual(52)
      expect(usStates.some((s) => s.code === 'CA' && s.name === 'California')).toBe(true)
      expect(usStates.some((s) => s.code === 'NY' && s.name === 'New York')).toBe(true)
      expect(usStates.some((s) => s.code === 'TX' && s.name === 'Texas')).toBe(true)
      expect(usStates.some((s) => s.code === 'DC')).toBe(true)
      expect(usStates.some((s) => s.code === 'PR')).toBe(true)
    })

    it('maps Indian states and union territories (36 total)', () => {
      const inStates = getStates('IN')
      expect(inStates.length).toBe(36)
      expect(inStates.some((s) => s.code === 'MH' && s.name === 'Maharashtra')).toBe(true)
      expect(inStates.some((s) => s.code === 'DL' && s.name === 'Delhi')).toBe(true)
      expect(inStates.some((s) => s.code === 'KA' && s.name === 'Karnataka')).toBe(true)
    })

    it('maps Canadian provinces and territories (13 total)', () => {
      const caStates = getStates('CA')
      expect(caStates.length).toBe(13)
      expect(caStates.some((s) => s.code === 'ON' && s.name === 'Ontario')).toBe(true)
      expect(caStates.some((s) => s.code === 'BC' && s.name === 'British Columbia')).toBe(true)
    })

    it('returns getStateOptions formatted for select field', () => {
      const options = getStateOptions('US')
      expect(options.length).toBeGreaterThanOrEqual(50)
      const caOption = options.find((o) => o.value === 'CA')
      expect(caOption).toEqual({ label: 'California', value: 'CA' })
    })

    it('handles non-existent country codes gracefully', () => {
      expect(getStates('INVALID')).toEqual([])
      expect(getStateOptions('INVALID')).toEqual([])
      expect(getStates('')).toEqual([])
    })

    it('finds state by code and validates state codes', () => {
      const state = getStateByCode('US', 'ca')
      expect(state).toBeDefined()
      expect(state?.name).toBe('California')

      expect(isValidState('US', 'CA')).toBe(true)
      expect(isValidState('US', 'ca')).toBe(true)
      expect(isValidState('US', 'INVALID_STATE')).toBe(false)
      expect(isValidState('INVALID_COUNTRY', 'CA')).toBe(false)
    })
  })

  describe('Cities Mapping & Select Field Options', () => {
    it('returns cities for US California', () => {
      const caCities = getCities('US', 'CA')
      expect(caCities).toContain('Los Angeles')
      expect(caCities).toContain('San Francisco')
      expect(caCities).toContain('San Diego')
    })

    it('returns cities for India Maharashtra', () => {
      const mhCities = getCities('IN', 'MH')
      expect(mhCities).toContain('Mumbai')
      expect(mhCities).toContain('Pune')
      expect(mhCities).toContain('Nagpur')
    })

    it('returns getCityOptions with label and value matching city name', () => {
      const cityOptions = getCityOptions('US', 'NY')
      expect(cityOptions.length).toBeGreaterThan(0)
      const nyc = cityOptions.find((c) => c.value === 'New York City')
      expect(nyc).toEqual({ label: 'New York City', value: 'New York City' })
    })

    it('validates city presence case-insensitively', () => {
      expect(isValidCity('US', 'CA', 'Los Angeles')).toBe(true)
      expect(isValidCity('US', 'CA', 'los angeles')).toBe(true)
      expect(isValidCity('US', 'CA', 'NonExistentCity12345')).toBe(false)
      expect(isValidCity('INVALID', 'CA', 'Los Angeles')).toBe(false)
      expect(isValidCity('US', 'CA', '')).toBe(false)
    })

    it('returns empty array when querying cities for unknown state or country', () => {
      expect(getCities('US', 'UNKNOWN')).toEqual([])
      expect(getCities('UNKNOWN', 'UNKNOWN')).toEqual([])
      expect(getCityOptions('US', 'UNKNOWN')).toEqual([])
      expect(getCities('', '')).toEqual([])
    })
  })

  describe('Location Formatter', () => {
    it('formats location with city, state, and country', () => {
      const formatted = formatLocation({
        city: 'San Francisco',
        stateCode: 'CA',
        countryCode: 'US',
      })
      expect(formatted).toBe('San Francisco, California, United States')
    })

    it('formats location with state and country when city is missing', () => {
      const formatted = formatLocation({
        stateCode: 'MH',
        countryCode: 'IN',
      })
      expect(formatted).toBe('Maharashtra, India')
    })

    it('formats location with only country', () => {
      const formatted = formatLocation({
        countryCode: 'GB',
      })
      expect(formatted).toBe('United Kingdom')
    })

    it('falls back to state code if state is not in dataset', () => {
      const formatted = formatLocation({
        city: 'Metropolis',
        stateCode: 'CUSTOM_ST',
        countryCode: 'US',
      })
      expect(formatted).toBe('Metropolis, CUSTOM_ST, United States')
    })
  })
})
