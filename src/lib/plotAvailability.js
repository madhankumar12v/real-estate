import { supabase } from './supabase'

// Batch inventory reads so property grids do not make one request per card.
export async function fetchPlotAvailability(listings = []) {
  const ids = [...new Set(listings.filter(item => item?.property_type === 'Plot' && item?.id).map(item => item.id))]
  if (!supabase || ids.length === 0) return {}
  const { data, error } = await supabase
    .from('plot_availability')
    .select('listing_id,total_count,available_count,reserved_count,sold_count')
    .in('listing_id', ids)
  if (error) {
    console.warn('Plot availability unavailable:', error.message)
    return {}
  }
  return Object.fromEntries((data || []).map(row => [row.listing_id, row]))
}

export function isListingAvailable(listing, inventory = {}) {
  if (listing?.property_type === 'Plot') {
    const availability = inventory[listing.id] || listing.plotAvailability
    return Boolean(availability && Number(availability.total_count) > 0 && Number(availability.available_count) > 0)
  }
  return String(listing?.availability_status || 'available').toLowerCase() !== 'sold'
}
