// Home page "Séjours 2027": the list of trips, fed from the Trips collection.
//
// ELEMENTS THIS PAGE NEEDS (set these IDs in the editor)
//   Repeater, NOT connected to a dataset ... #tripsRepeater
//   Inside each repeater item:
//     #tripImage (image)
//     #tripPlaces (text, the "Plus que 3 places" badge on the image)
//     #tripLodging (text next to the house icon, e.g. "Refuge")
//     #tripLocation (text next to the pin icon)
//     #tripLevel (text next to the mountain icon)
//     #tripTitle (text, the title)
//     #tripDates (text, the paragraph under the title)
//     #tripPrice (text, the amount after "Price:")
//     #tripButton (button: "Réserver", or "Liste d'attente" when the trip is full)
//   The 5 filters (dropdowns), all optional, the page works without them:
//     #levelFilter     "Choisis la difficulté"           Niveau 1, 2, 3
//     #activityFilter  "Choisis l'activité"              En étoile, Rando, Raquette...
//     #guideFilter     "Choisis l'accompagnateur-trice"  the guide: Caroline, Jose, Michelle
//     #durationFilter  "Choisis la durée"                Court séjour, Voyage
//     #monthFilter     "Choisis quand partir"            Hiver, Printemps, Vacances scolaires, Week-end
//   Also optional:
//     #emptyText (text, shown when there is no trip to display)
//
// The button opens the page "Réservation" at /reservation?trip=<slug>.
import wixLocation from 'wix-location-frontend';
import { getTrips } from 'backend/trips.web';

const BOOKING_PATH = '/reservation';

// Debug logs: open the browser console (F12) on the page and look for "[debug home]".
// Set DEBUG to false to silence them.
const DEBUG = true;
const debug = (...args) => {
    if (DEBUG) {
        console.log('[debug home]', ...args);
    }
};
// The elements inside a repeater item, with one property each is expected to have.
// An ID that is missing or on the wrong kind of element has none of them.
const ITEM_ELEMENTS = [
    { id: '#tripImage', prop: 'src' },
    { id: '#tripPlaces', prop: 'text' },
    { id: '#tripLodging', prop: 'text' },
    { id: '#tripLocation', prop: 'text' },
    { id: '#tripLevel', prop: 'text' },
    { id: '#tripTitle', prop: 'text' },
    { id: '#tripDates', prop: 'text' },
    { id: '#tripPrice', prop: 'text' },
    { id: '#tripButton', prop: 'label' }
];
// Every dropdown starts with the choice "Tout" (= no filter). The other choices are the values
// found in the trips, shown in the order below (the order of the old site); a value that is not in
// the list yet goes after them, alphabetically. The placeholder text ("Choisis la difficulté"...)
// is the one set in the editor.
const ALL = 'all';
const FILTERS = [
    {
        id: '#levelFilter',
        valuesOf: (trip) => trip.filterLevel,
        order: ['Niveau 1', 'Niveau 2', 'Niveau 3']
    },
    {
        id: '#activityFilter',
        valuesOf: (trip) => trip.filterActivity,
        order: ['En itinérance', 'En étoile', 'Rando', 'Raquette', 'Semi-itinérance', 'Trekking']
    },
    {
        id: '#guideFilter',
        valuesOf: (trip) => [trip.guide],
        order: ['Caroline', 'Jose', 'Michelle']
    },
    {
        id: '#durationFilter',
        valuesOf: (trip) => trip.filterDuration,
        order: ['Court séjour', 'Voyage']
    },
    {
        id: '#monthFilter',
        valuesOf: (trip) => trip.filterWhen,
        order: ['Hiver', 'Printemps', 'Vacances scolaires', 'Week-end']
    }
];

let allTrips = [];

$w.onReady(async function () {
    debug('page ready');
    try {
        setUpRepeater();
        await loadTrips();
    } catch (error) {
        // A problem in the list must never break the rest of the page.
        console.error('Trips list is not ready', error);
    }
});

// ---------------------------------------------------------------------
// Repeater: how one trip card is filled. Runs once for every trip shown.
// ---------------------------------------------------------------------
function setUpRepeater() {
    debug('#tripsRepeater', typeof $w('#tripsRepeater').onItemReady === 'function' ? 'found' : 'NOT FOUND: no repeater with this ID on the page');
    $w('#tripsRepeater').onItemReady(($item, trip) => {
        checkItemElements($item);
        $item('#tripImage').src = trip.image;
        $item('#tripImage').alt = trip.title;
        $item('#tripPlaces').text = trip.placesBadge;
        $item('#tripLodging').text = trip.lodging;
        $item('#tripLocation').text = trip.location;
        $item('#tripLevel').text = trip.level || '';
        $item('#tripTitle').text = trip.title;
        $item('#tripDates').text = trip.dates;
        $item('#tripPrice').text = trip.priceText;
        $item('#tripButton').label = trip.isFull ? "Liste d'attente" : 'Réserver';

        // A full trip opens the same booking page, which then offers the waitlist.
        $item('#tripButton').onClick(() => openBooking(trip));
        $item('#tripImage').onClick(() => openDetails(trip));
        $item('#tripTitle').onClick(() => openDetails(trip));
    });
}

// ---------------------------------------------------------------------
// Data: load the trips, fill the three filters, show the list.
// ---------------------------------------------------------------------
async function loadTrips() {
    try {
        allTrips = await getTrips();
    } catch (error) {
        console.error('Could not load trips', error);
        showMessage('Impossible de charger les séjours pour le moment.');
        return;
    }

    debug('trips loaded:', allTrips.length);
    allTrips.forEach((trip) => {
        debug('trip', JSON.stringify({
            title: trip.title,
            slug: trip.slug,
            guide: trip.guide,
            level: trip.filterLevel,
            when: trip.filterWhen,
            duration: trip.filterDuration,
            activity: trip.filterActivity,
            full: trip.isFull
        }));
    });

    FILTERS.forEach((filter) => {
        if (!isDropdown(filter.id)) {
            debug(filter.id, 'NOT FOUND: no dropdown with this ID on the page');
            return;
        }
        const options = [{ label: 'Tout', value: ALL }, ...choicesFor(filter)];
        $w(filter.id).options = options;
        $w(filter.id).onChange(showTrips);
        debug(filter.id, 'found,', options.length, 'options:', options.map((option) => option.label).join(' / '));
    });

    showTrips();
}

// Gives the repeater the trips that match the three filters.
function showTrips() {
    // A trip is shown when it matches every filter that has a choice made.
    const chosen = FILTERS.map((filter) => ({ filter, value: filterValue(filter.id) })).filter((one) => one.value !== '');
    const visible = allTrips.filter((trip) => chosen.every(({ filter, value }) => filter.valuesOf(trip).includes(value)));

    debug('showing', visible.length, 'of', allTrips.length, 'trips, filters chosen:', chosen.map(({ filter, value }) => `${filter.id}=${value}`).join(', ') || 'none');
    if (visible.length === 0) {
        showMessage('Aucun séjour ne correspond à ces filtres.');
        return;
    }
    if (hasEmptyText()) {
        $w('#emptyText').collapse();
    }
    $w('#tripsRepeater').expand();
    $w('#tripsRepeater').data = visible;
}

function showMessage(message) {
    if (hasEmptyText()) {
        $w('#emptyText').text = message;
        $w('#emptyText').expand();
    }
    $w('#tripsRepeater').collapse();
}

// Debug only: logs, once, which element IDs the first repeater item has and which are missing.
let itemChecked = false;
function checkItemElements($item) {
    if (itemChecked || !DEBUG) {
        return;
    }
    itemChecked = true;
    const missing = ITEM_ELEMENTS.filter(({ id, prop }) => {
        try {
            return typeof $item(id)[prop] === 'undefined';
        } catch (error) {
            return true;
        }
    }).map(({ id }) => id);
    debug('repeater item elements missing:', missing.length ? missing.join(', ') : 'none');
}

// The filters and #emptyText are optional: a page without them still shows the list.
const isDropdown = (id) => typeof $w(id).onChange === 'function';
const hasEmptyText = () => typeof $w('#emptyText').expand === 'function';
// "" when nothing is chosen or "Tout" is chosen.
const filterValue = (id) => {
    const value = isDropdown(id) ? $w(id).value : '';
    return value && value !== ALL ? value : '';
};

// The distinct values the trips have for this filter, as dropdown choices.
function choicesFor(filter) {
    const found = new Set();
    allTrips.forEach((trip) => filter.valuesOf(trip).filter(Boolean).forEach((value) => found.add(value)));
    const position = (value) => (filter.order.includes(value) ? filter.order.indexOf(value) : filter.order.length);
    return [...found]
        .sort((a, b) => position(a) - position(b) || a.localeCompare(b, 'fr'))
        .map((value) => ({ label: value, value }));
}

// ---------------------------------------------------------------------
// Navigation
// ---------------------------------------------------------------------
function openBooking(trip) {
    debug('opening the booking page for', trip.slug);
    wixLocation.to(`${BOOKING_PATH}?trip=${encodeURIComponent(trip.slug)}`);
}

function openDetails(trip) {
    if (trip.detailPageUrl) {
        wixLocation.to(trip.detailPageUrl);
    }
}
