document.addEventListener('DOMContentLoaded', async () => {
    const list = document.getElementById('trips-admin-list');
    const message = document.getElementById('trips-admin-message');
    const template = document.getElementById('trip-admin-template');
    if (!list || !template) return;

    const request = async (url, options = {}) => {
        const response = await fetch(url, options);
        if (response.status === 204) return null;
        let payload = {};
        try {
            payload = await response.json();
        } catch (error) {
            console.error('Response was not valid JSON:', error.message);
        }
        if (!response.ok) throw new Error(payload.message || 'Request failed.');
        return payload;
    };

    try {
        const [tripPage, stations] = await Promise.all([
            request('/api/trips?limit=50'),
            request('/api/trips/stations/all'),
        ]);

        const scheduleGroups = await Promise.all(
            tripPage.trips.map((trip) => request(`/api/trips/${encodeURIComponent(trip.id)}/schedules`))
        );

        message.hidden = true;
        const fragment = document.createDocumentFragment();

        tripPage.trips.forEach((trip, index) => {
            const card = template.content.cloneNode(true);
            const article = card.querySelector('.trip-admin-card');
            const form = card.querySelector('form');
            const schedules = scheduleGroups[index];

            article.dataset.tripId = trip.id;
            card.querySelector('[data-field="name"]').textContent = trip.name;
            form.elements.name.value = trip.name;
            form.elements.distance.value = trip.distance;

            [form.elements.startStation, form.elements.endStation].forEach((select) => {
                stations.forEach((station) => {
                    const option = document.createElement('option');
                    option.value = station.id;
                    option.textContent = station.name;
                    select.appendChild(option);
                });
            });
            form.elements.startStation.value = trip.startStation;
            form.elements.endStation.value = trip.endStation;

            const scheduleContainer = card.querySelector('[data-field="schedules"]');
            schedules.forEach((schedule) => {
                const label = document.createElement('label');
                const checkbox = document.createElement('input');
                checkbox.type = 'checkbox';
                checkbox.name = 'scheduleIds';
                checkbox.value = String(schedule.id);
                checkbox.checked = schedule.status;
                label.append(checkbox, ` ${schedule.departureTime}-${schedule.arrivalTime}`);
                scheduleContainer.appendChild(label);
            });

            form.addEventListener('submit', async (event) => {
                event.preventDefault();
                const error = card.querySelector('[data-field="error"]');
                error.hidden = true;
                const scheduleIds = Array.from(form.querySelectorAll('[name="scheduleIds"]:checked'))
                    .map((input) => Number(input.value));

                try {
                    await request(`/api/trips/${encodeURIComponent(trip.id)}`, {
                        method: 'PATCH',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            name: form.elements.name.value,
                            startStation: form.elements.startStation.value,
                            endStation: form.elements.endStation.value,
                            distance: form.elements.distance.value,
                            scheduleIds,
                        }),
                    });
                    message.textContent = `${trip.name} updated.`;
                    message.hidden = false;
                } catch (requestError) {
                    error.textContent = requestError.message;
                    error.hidden = false;
                }
            });

            card.querySelector('[data-action="delete"]').addEventListener('click', async () => {
                if (!window.confirm(`Delete ${trip.name}?`)) return;
                try {
                    await request(`/api/trips/${encodeURIComponent(trip.id)}`, { method: 'DELETE' });
                    article.remove();
                    message.textContent = `${trip.name} deleted.`;
                    message.hidden = false;
                } catch (requestError) {
                    const error = card.querySelector('[data-field="error"]');
                    error.textContent = requestError.message;
                    error.hidden = false;
                }
            });

            fragment.appendChild(card);
        });

        list.replaceChildren(fragment);
    } catch (error) {
        message.textContent = error.message;
        message.hidden = false;
    }
});
