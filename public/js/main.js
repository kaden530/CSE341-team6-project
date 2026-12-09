const hookRegionSorter = () => {
    const regionSelect = document.getElementById('region-filter');
    if (regionSelect) {
        regionSelect.addEventListener('change', () => {
            const selectedRegion = regionSelect.value;
            const url = new URL(window.location.href);

            if (selectedRegion && selectedRegion !== 'all') {
                url.searchParams.set('region', selectedRegion);
            } else {
                url.searchParams.delete('region');
            }
            
            window.location.href = url.toString();
        });
    }
};

const hookSeasonSorter = () => {
    const seasonSelect = document.getElementById('season-filter');
    if (seasonSelect) {
        seasonSelect.addEventListener('change', () => {
            const selectedSeason = seasonSelect.value;
            const url = new URL(window.location.href);

            if (selectedSeason && selectedSeason !== 'all') {
                url.searchParams.set('season', selectedSeason);
            } else {
                url.searchParams.delete('season');
            }
            
            window.location.href = url.toString();
        });
    }
};

const hookTrainsCatalog = async () => {
    const listEl = document.getElementById('trains-list');
    const templateEl = document.getElementById('train-card-template');
    const loadingEl = document.getElementById('trains-loading');
    const errorEl = document.getElementById('trains-error');

    if (!listEl || !templateEl) {
        return;
    }

    try {
        const response = await fetch('/api/trains');
        if (!response.ok) {
            throw new Error(`Failed to load trains (${response.status})`);
        }

        const payload = await response.json();
        const trains = payload.trains || [];
        const fragment = document.createDocumentFragment();

        trains.forEach((train) => {
            const card = templateEl.content.cloneNode(true);
            const imageEl = card.querySelector('[data-field="image"]');

            imageEl.src = train.imageUrl;
            imageEl.alt = train.imageAlt || `${train.name} train`;

            card.querySelector('[data-field="name"]').textContent = train.name;
            card.querySelector('[data-field="operator"]').textContent = train.operator;
            card.querySelector('[data-field="type"]').textContent = train.type;
            card.querySelector('[data-field="speed"]').textContent = `${train.maxSpeedKmh} km/h`;
            card.querySelector('[data-field="seats"]').textContent = `${train.capacity} seats`;
            card.querySelector('[data-field="power"]').textContent = train.powerSource;
            card.querySelector('[data-field="description"]').textContent = train.description;
            card.querySelector('[data-field="best-for"]').textContent = train.bestFor;

            fragment.appendChild(card);
        });

        listEl.replaceChildren(fragment);
        if (loadingEl) {
            loadingEl.hidden = true;
        }
    } catch (error) {
        if (loadingEl) {
            loadingEl.hidden = true;
        }
        if (errorEl) {
            errorEl.hidden = false;
            errorEl.textContent = 'Unable to load trains right now. Please try again in a moment.';
        }
    }
};

const hookBookingsAdmin = async () => {
    const listEl = document.getElementById('bookings-list');
    const templateEl = document.getElementById('booking-card-template');
    const previousButton = document.getElementById('bookings-previous');
    const nextButton = document.getElementById('bookings-next');
    const pageStatus = document.getElementById('bookings-page-status');
    const errorEl = document.getElementById('bookings-error');
    const filtersForm = document.getElementById('bookings-filters');
    const ticketClassFilter = document.getElementById('ticket-class-filter');
    const startDateFilter = document.getElementById('booking-start-date');
    const endDateFilter = document.getElementById('booking-end-date');
    const clearFiltersButton = document.getElementById('clear-booking-filters');

    if (
        !listEl ||
        !templateEl ||
        !previousButton ||
        !nextButton ||
        !pageStatus ||
        !errorEl ||
        !filtersForm ||
        !ticketClassFilter ||
        !startDateFilter ||
        !endDateFilter ||
        !clearFiltersButton
    ) {
        return;
    }

    const queryParams = new URLSearchParams(window.location.search);
    ticketClassFilter.value = queryParams.get('ticketClassId') || '';
    startDateFilter.value = queryParams.get('startDate') || '';
    endDateFilter.value = queryParams.get('endDate') || '';

    const limitParam = queryParams.get('limit');
    const parsedPageSize = limitParam === null
        ? 10
        : /^[1-9]\d*$/.test(limitParam) ? Number(limitParam) : null;
    const validPageSize = Number.isSafeInteger(parsedPageSize) && parsedPageSize <= 10;
    const pageSize = parsedPageSize || 10;
    const pageParam = queryParams.get('page');
    const parsedPage = pageParam && /^[1-9]\d*$/.test(pageParam) ? Number(pageParam) : 1;
    let currentPage = Number.isSafeInteger(parsedPage) ? parsedPage : 1;
    let totalPages = 0;

    if (!validPageSize) {
        pageStatus.textContent = 'Invalid page size.';
        errorEl.textContent = 'Limit must be a positive integer no greater than 10.';
        errorEl.hidden = false;
        return;
    }

    const loadPage = async (page) => {
        errorEl.hidden = true;
        if (startDateFilter.value && endDateFilter.value && startDateFilter.value > endDateFilter.value) {
            errorEl.textContent = 'The start date must be on or before the end date.';
            errorEl.hidden = false;
            pageStatus.textContent = 'Invalid booking date range.';
            return;
        }

        previousButton.disabled = true;
        nextButton.disabled = true;
        try {
            const params = new URLSearchParams({
                page: String(page),
                limit: String(pageSize),
                sort: 'bookingDate',
                order: 'asc'
            });
            if (ticketClassFilter.value) {
                params.set('ticketClassId', ticketClassFilter.value);
            }
            if (startDateFilter.value) {
                params.set('startDate', startDateFilter.value);
            }
            if (endDateFilter.value) {
                params.set('endDate', endDateFilter.value);
            }

            const response = await fetch(`/api/bookings?${params}`);
            if (!response.ok) {
                throw new Error(`Failed to load bookings (${response.status})`);
            }

            const payload = await response.json();
            const fragment = document.createDocumentFragment();

            payload.bookings.forEach((booking) => {
                const card = templateEl.content.cloneNode(true);
                const createdAt = new Date(booking.bookingDate);
                const passengerList = card.querySelector('[data-field="passengers"]');

                card.querySelector('[data-field="id"]').textContent = booking._id;
                card.querySelector('[data-field="created-at"]').textContent = createdAt.toLocaleString();
                card.querySelector('[data-field="trip"]').textContent = booking.tripId;
                card.querySelector('[data-field="schedule"]').textContent = booking.scheduleId;
                card.querySelector('[data-field="ticket-class"]').textContent = booking.ticketClassId;
                card.querySelector('[data-field="day"]').textContent = booking.selectedDay || 'Not specified';

                (booking.passengers || []).forEach((passenger) => {
                    const item = document.createElement('li');
                    item.textContent =
                        `${passenger.firstName} ${passenger.lastName} - ${passenger.email} - ${passenger.phone}`;
                    passengerList.appendChild(item);
                });

                fragment.appendChild(card);
            });

            listEl.replaceChildren(fragment);
            currentPage = payload.pagination.page;
            totalPages = payload.pagination.totalPages;
            const url = new URL(window.location.href);
            if (currentPage === 1) {
                url.searchParams.delete('page');
            } else {
                url.searchParams.set('page', currentPage);
            }
            if (pageSize === 10) {
                url.searchParams.delete('limit');
            } else {
                url.searchParams.set('limit', pageSize);
            }
            const filters = {
                ticketClassId: ticketClassFilter.value,
                startDate: startDateFilter.value,
                endDate: endDateFilter.value
            };
            Object.entries(filters).forEach(([key, value]) => {
                if (value) {
                    url.searchParams.set(key, value);
                } else {
                    url.searchParams.delete(key);
                }
            });
            window.history.replaceState(null, '', url);
            pageStatus.textContent = payload.pagination.total === 0
                ? 'No bookings found.'
                : `Page ${currentPage} of ${totalPages} (${payload.pagination.total} bookings)`;
        } catch (error) {
            console.error('Unable to load bookings:', error);
            pageStatus.textContent = 'Bookings could not be loaded.';
            errorEl.textContent = 'Unable to load bookings right now. Please try again in a moment.';
            errorEl.hidden = false;
        } finally {
            previousButton.disabled = currentPage <= 1;
            nextButton.disabled = currentPage >= totalPages;
        }
    };

    previousButton.addEventListener('click', () => loadPage(currentPage - 1));
    nextButton.addEventListener('click', () => loadPage(currentPage + 1));
    filtersForm.addEventListener('submit', (event) => {
        event.preventDefault();
        loadPage(1);
    });
    clearFiltersButton.addEventListener('click', () => {
        ticketClassFilter.value = '';
        startDateFilter.value = '';
        endDateFilter.value = '';
        loadPage(1);
    });
    await loadPage(currentPage);
};

const hookTripsCatalog =async() => {
    const listEl = document.getElementById('trips-list');
    const loadingEl = document.getElementById('trips-loading');
    const errorEl = document.getElementById('trips-error');
    const template = document.getElementById('trip-card-template');
    const regionSelect = document.getElementById('region-filter');
    const seasonSelect = document.getElementById('season-filter');

    // Only run on the trips list page
    if (!listEl || !template) return;

    let allTrips = [];

    function capitalize(str) {
        if (!str) return '';
        return str.charAt(0).toUpperCase() + str.slice(1);
    }

    function populateFilters(trips) {
        const regions = [...new Set(trips.map(t => t.region).filter(Boolean))];
        const seasons = [...new Set(trips.map(t => t.bestSeason).filter(Boolean))];

        regions.forEach(region => {
            regionSelect.add(new Option(capitalize(region), region));
        });

        seasons.forEach(season => {
            seasonSelect.add(new Option(capitalize(season), season));
        });

        // Pre-select filter if passed in URL query string (e.g., ?region=central)
        const params = new URLSearchParams(window.location.search);
        if (params.get('region')) regionSelect.value = params.get('region');
        if (params.get('season')) seasonSelect.value = params.get('season');
    }

    function renderTrips() {
        const selectedRegion = regionSelect.value;
        const selectedSeason = seasonSelect.value;

        const filtered = allTrips.filter(trip => {
            const matchesRegion = selectedRegion === 'all' || trip.region === selectedRegion;
            const matchesSeason = selectedSeason === 'all' || trip.bestSeason === selectedSeason;
            return matchesRegion && matchesSeason;
        });

        listEl.innerHTML = '';

        if (filtered.length === 0) {
            listEl.innerHTML = '<p>No trips found matching your selected filters.</p>';
            return;
        }

        filtered.forEach(trip => {
            const clone = template.content.cloneNode(true);

            // Image (maps dataset's `imageUrl` to template's `data-field="image"`)
            const img = clone.querySelector('[data-field="image"]');
            if (img && trip.imageUrl) {
                img.src = trip.imageUrl;
                img.alt = trip.name || 'Scenic train trip';
            }

            // Text fields
            const cardEl = clone.querySelector('.trip-card');
            if (cardEl && trip.region) {
                cardEl.classList.add(trip.region.toLowerCase());
            }
            clone.querySelector('[data-field="name"]').textContent = trip.name;
            const regionEl = clone.querySelector('[data-field="region"]');
            regionEl.textContent = capitalize(trip.region);
            regionEl.dataset.region = trip.region?.toLowerCase();   
            clone.querySelector('[data-field="startStation"]').textContent = capitalize(trip.startStation);
            clone.querySelector('[data-field="endStation"]').textContent = capitalize(trip.endStation);
            clone.querySelector('[data-field="duration"]').textContent = trip.duration;
            clone.querySelector('[data-field="distance"]').textContent = trip.distance;
            const seasonEl = clone.querySelector('[data-field="bestSeason"]');
            if (seasonEl && trip.bestSeason) {
                seasonEl.textContent = capitalize(trip.bestSeason);
                seasonEl.classList.add(`season-${trip.bestSeason.toLowerCase()}`);
            }
            clone.querySelector('[data-field="description"]').textContent = trip.description;

            // Highlights array
            const highlightsEl = clone.querySelector('[data-field="highlights"]');
            if (highlightsEl) {
                highlightsEl.textContent = Array.isArray(trip.highlights)
                    ? trip.highlights.join(' • ')
                    : (trip.highlights || '');
            }

            // Details link (uses `trip.id`, e.g., "gorge-explorer")
            const link = clone.querySelector('[data-field="detailsLink"]');
            if (link) {
                link.href = `/trips/${trip.id}`;
            }

            listEl.appendChild(clone);
        });
    }

    try {
        const response = await fetch('/api/trips');
        if (!response.ok) {
            throw new Error(`Failed to load trips (Status: ${response.status})`);
        }

        allTrips = await response.json();
        populateFilters(allTrips);
        renderTrips();
    } catch (error) {
        console.error('Error hydrating trips:', error);
        errorEl.textContent = 'Unable to load trips right now. Please try again later.';
        errorEl.hidden = false;
    } finally {
        loadingEl.hidden = true;
    }

    regionSelect.addEventListener('change', renderTrips);
    seasonSelect.addEventListener('change', renderTrips);
};



document.addEventListener('DOMContentLoaded', () => {
    hookRegionSorter();
    hookSeasonSorter();
    hookTrainsCatalog();
    hookBookingsAdmin();
    hookTripsCatalog();
});