import { Permissions, webMethod } from 'wix-web-module';
import wixData from 'wix-data';
import {
  formatDateRange,
  formatDuration,
  formatMoney,
  startOfTodayUtc
} from 'backend/format';
import { getPlacesLeft } from 'backend/places';

// Collections (English keys, see CMS_SCHEMA.md):
//   Trips:       title, slug, activity, level, startDate, endDate, location, lodging,
//                image, totalPlaces, manualPlacesTaken, placesBooked, detailPageUrl, published
//   TripOptions: trip (reference to Trips), label, price, sortOrder
const TRIPS = 'Trips';
const TRIP_OPTIONS = 'TripOptions';

// "Plus que X places" shows at this many places left, or fewer.
const LOW_PLACES_THRESHOLD = 3;

// A "Tags" field comes back as a list, an empty one as nothing at all.
const toList = (value) => (Array.isArray(value) ? value.filter(Boolean) : []);

function placesBadge(placesLeft) {
  if (placesLeft <= 0) {
    return 'Complet';
  }
  if (placesLeft <= LOW_PLACES_THRESHOLD) {
    return `Plus que ${placesLeft} ${placesLeft > 1 ? 'places' : 'place'}`;
  }
  return `${placesLeft} places`;
}

// "À partir de 290 €" when the trip has several options, otherwise "290 € par personne".
function formatPrice(options) {
  const prices = options.map((option) => Number(option.price)).filter((price) => price > 0);
  if (!prices.length) {
    return '';
  }
  const lowest = formatMoney(Math.min(...prices));
  return options.length > 1 ? `À partir de ${lowest}` : `${lowest} par personne`;
}

function groupOptionsByTrip(options) {
  const byTrip = new Map();
  options.forEach((option) => {
    // A reference field comes back as the referenced item's id.
    const tripId = option.trip && typeof option.trip === 'object' ? option.trip._id : option.trip;
    if (!byTrip.has(tripId)) {
      byTrip.set(tripId, []);
    }
    byTrip.get(tripId).push(option);
  });
  return byTrip;
}

/**
 * Published trips that have not started yet, shaped for the listing repeater.
 * Filtering by level, activity and month is done on the page from this one list.
 */
export const getTrips = webMethod(Permissions.Anyone, async () => {
  const [tripsResult, optionsResult] = await Promise.all([
    wixData
      .query(TRIPS)
      .eq('published', true)
      .ge('startDate', startOfTodayUtc())
      .ascending('startDate')
      .limit(100)
      .find(),
    wixData.query(TRIP_OPTIONS).ascending('sortOrder').limit(1000).find()
  ]);

  // Debug line, read it in the Wix Logs.
  console.log(
    `[debug trips] getTrips: ${tripsResult.items.length} trips (${tripsResult.totalCount} match), ${optionsResult.items.length} options`
  );

  const optionsByTrip = groupOptionsByTrip(optionsResult.items);

  return tripsResult.items.map((trip) => {
    const start = trip.startDate;
    const end = trip.endDate || trip.startDate;
    const placesLeft = getPlacesLeft(trip);

    return {
      _id: trip._id,
      slug: trip.slug,
      title: trip.title,
      image: trip.image,
      detailPageUrl: trip.detailPageUrl,
      level: trip.level,
      activity: trip.activity,
      dates: formatDateRange(start, end),
      duration: formatDuration(start, end),
      guide: trip.guideName || '',
      location: trip.location || '',
      lodging: trip.lodging || '',
      place: [trip.location, trip.lodging].filter(Boolean).join(' · '),
      // Values of the five home page dropdowns (the guide one uses `guide` above).
      filterLevel: toList(trip.filterLevel),
      filterWhen: toList(trip.filterWhen),
      filterDuration: toList(trip.filterDuration),
      filterActivity: toList(trip.filterActivity),
      placesLeft,
      placesBadge: placesBadge(placesLeft),
      isFull: placesLeft === 0,
      priceText: formatPrice(optionsByTrip.get(trip._id) || [])
    };
  });
});

/**
 * TEMPORARY, for debugging the home page: how many rows each step of getTrips sees.
 * Remove it together with the "[debug home]" logs of the page "Séjours 2027".
 */
export const getTripsDebug = webMethod(Permissions.Anyone, async () => {
  try {
    const today = startOfTodayUtc();
    const [trips, published, upcoming, options] = await Promise.all([
      wixData.query(TRIPS).count(),
      wixData.query(TRIPS).eq('published', true).count(),
      wixData.query(TRIPS).eq('published', true).ge('startDate', today).count(),
      wixData.query(TRIP_OPTIONS).count()
    ]);
    const sample = await wixData.query(TRIPS).limit(3).find();
    const result = {
      today: today.toISOString(),
      trips,
      published,
      upcoming,
      options,
      sample: sample.items.map((trip) => ({
        title: trip.title,
        published: trip.published,
        startDate: trip.startDate instanceof Date ? trip.startDate.toISOString() : String(trip.startDate)
      }))
    };
    console.log('[debug trips] getTripsDebug:', JSON.stringify(result));
    return result;
  } catch (error) {
    console.error('[debug trips] getTripsDebug failed', error);
    return { error: String((error && error.message) || error) };
  }
});
