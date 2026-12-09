document.addEventListener('DOMContentLoaded', async () => {
    const container = document.getElementById('dashboard-bookings');
    if (!container) return;

    try {
        const response = await fetch('/api/bookings');
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.message || 'Unable to load bookings.');

        if (!Array.isArray(payload) || payload.length === 0) {
            container.innerHTML = '<p>No bookings found.</p>';
            return;
        }

        const list = document.createElement('ul');
        payload.forEach((booking) => {
            const item = document.createElement('li');
            item.textContent = `${booking.id} - ${booking.tripId} (${booking.selectedDay})`;
            list.appendChild(item);
        });
        container.replaceChildren(list);
    } catch (error) {
        container.innerHTML = `<p role="alert">${error.message}</p>`;
    }
});
