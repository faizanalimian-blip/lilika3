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
//     #levelFilter     "Choisis la difficulté"
//     #activityFilter  "Choisis l'activité"
//     #guideFilter     "Choisis l'accompagnateur-trice" (the guide)
//     #durationFilter  "Choisis la durée"
//     #monthFilter     "Choisis quand partir"
//   Also optional:
//     #emptyText (text, shown when there is no trip to display)
//
// The button opens the page "Réservation" at /reservation?trip=<slug>.
import wixLocation from 'wix-location-frontend';
import { getTrips } from 'backend/trips.web';

const BOOKING_PATH = '/reservation';
// Each filter: the dropdown, the trip field it filters on, the text shown for each choice, the
// first option (= no filter) and how the choices are ordered.
const FILTERS = [
    { id: '#levelFilter', key: 'level', label: 'level', all: 'Choisis la difficulté', order: 'alphabetical' },
    { id: '#activityFilter', key: 'activity', label: 'activity', all: "Choisis l'activité", order: 'alphabetical' },
    { id: '#guideFilter', key: 'guide', label: 'guide', all: "Choisis l'accompagnateur-trice", order: 'alphabetical' },
    { id: '#durationFilter', key: 'durationDays', label: 'durationLabel', all: 'Choisis la durée', order: 'number' },
    { id: '#monthFilter', key: 'monthKey', label: 'monthLabel', all: 'Choisis quand partir', order: 'date' }
];

let allTrips = [];

$w.onReady(async function () {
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
    $w('#tripsRepeater').onItemReady(($item, trip) => {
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

    FILTERS.forEach((filter) => {
        if (!isDropdown(filter.id)) {
            return;
        }
        $w(filter.id).options = [{ label: filter.all, value: '' }, ...uniqueOptions(filter)];
        $w(filter.id).value = '';
        $w(filter.id).onChange(showTrips);
    });

    showTrips();
}

// Gives the repeater the trips that match the three filters.
function showTrips() {
    // A trip is shown when it matches every filter that has a choice made.
    const chosen = FILTERS.map((filter) => ({ filter, value: filterValue(filter.id) })).filter((one) => one.value !== '');
    const visible = allTrips.filter((trip) => chosen.every(({ filter, value }) => String(trip[filter.key]) === String(value)));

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

// The filters and #emptyText are optional: a page without them still shows the list.
const isDropdown = (id) => typeof $w(id).onChange === 'function';
const hasEmptyText = () => typeof $w('#emptyText').expand === 'function';
const filterValue = (id) => (isDropdown(id) ? $w(id).value || '' : '');

// The distinct values found in the trips. The trips come sorted by start date, so "date" order
// (the months) is simply the order they appear in.
function uniqueOptions({ key, label, order }) {
    const seen = new Map();
    allTrips.forEach((trip) => {
        if (trip[key] && !seen.has(trip[key])) {
            seen.set(trip[key], { label: String(trip[label]), value: String(trip[key]) });
        }
    });
    const options = [...seen.values()];
    if (order === 'number') {
        return options.sort((a, b) => Number(a.value) - Number(b.value));
    }
    if (order === 'alphabetical') {
        return options.sort((a, b) => a.label.localeCompare(b.label, 'fr'));
    }
    return options;
}

// ---------------------------------------------------------------------
// Navigation
// ---------------------------------------------------------------------
function openBooking(trip) {
    wixLocation.to(`${BOOKING_PATH}?trip=${encodeURIComponent(trip.slug)}`);
}

function openDetails(trip) {
    if (trip.detailPageUrl) {
        wixLocation.to(trip.detailPageUrl);
    }
}
