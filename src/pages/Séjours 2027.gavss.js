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
//   Optional, the page works without them:
//     #levelFilter, #activityFilter, #monthFilter (dropdowns)
//     #emptyText (text, shown when there is no trip to display)
//
// The button opens the page "Réservation" at /reservation?trip=<slug>.
import wixLocation from 'wix-location-frontend';
import { getTrips } from 'backend/trips.web';

const BOOKING_PATH = '/reservation';
const FILTERS = ['#levelFilter', '#activityFilter', '#monthFilter'];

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

    fillFilter('#levelFilter', 'Tous les niveaux', uniqueOptions('level', 'level'));
    fillFilter('#activityFilter', 'Toutes les activités', uniqueOptions('activity', 'activity'));
    fillFilter('#monthFilter', 'Tous les mois', uniqueOptions('monthKey', 'monthLabel'));

    FILTERS.forEach((id) => {
        if (isDropdown(id)) {
            $w(id).onChange(showTrips);
        }
    });

    showTrips();
}

// Gives the repeater the trips that match the three filters.
function showTrips() {
    const level = filterValue('#levelFilter');
    const activity = filterValue('#activityFilter');
    const month = filterValue('#monthFilter');

    const visible = allTrips.filter(
        (trip) =>
            (!level || trip.level === level) &&
            (!activity || trip.activity === activity) &&
            (!month || trip.monthKey === month)
    );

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
const filterValue = (id) => (isDropdown(id) ? $w(id).value : '');

function fillFilter(selector, allLabel, options) {
    if (!isDropdown(selector)) {
        return;
    }
    $w(selector).options = [{ label: allLabel, value: '' }, ...options];
    $w(selector).value = '';
}

// Distinct values, in the order the trips come in (already sorted by start date).
function uniqueOptions(valueKey, labelKey) {
    const seen = new Map();
    allTrips.forEach((trip) => {
        if (trip[valueKey] && !seen.has(trip[valueKey])) {
            seen.set(trip[valueKey], { label: trip[labelKey], value: trip[valueKey] });
        }
    });
    return [...seen.values()];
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
