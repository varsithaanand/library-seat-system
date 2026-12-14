const admin = requireAdmin();

if (admin) {
    let allBookings = [];

    loadStats();
    loadBookings();

    async function loadStats() {
        try {
            const response = await fetch("/api/admin/stats");
            const data = await response.json();

            if (!response.ok) throw new Error(data.message);

            document.getElementById("totalSeats").textContent = data.totalSeats;
            document.getElementById("availableSeats").textContent = data.todayAvailable;
            document.getElementById("bookedSeats").textContent = data.todayBooked;
            document.getElementById("todayBookings").textContent = data.todayBookings;
        } catch (error) {
            console.error(error);
        }
    }

    async function loadBookings() {
        try {
            const response = await fetch("/api/admin/bookings");
            allBookings = await response.json();

            if (!response.ok) throw new Error(allBookings.message);

            renderBookings(allBookings);
        } catch (error) {
            console.error(error);
            document.getElementById("adminBookingTableBody").innerHTML =
                `<tr><td colspan="7" class="empty-cell">Unable to load bookings.</td></tr>`;
        }
    }

    function renderBookings(bookings) {
        const tbody = document.getElementById("adminBookingTableBody");
        tbody.innerHTML = "";

        if (bookings.length === 0) {
            tbody.innerHTML = `<tr><td colspan="7" class="empty-cell">No bookings found.</td></tr>`;
            return;
        }

        bookings.forEach(b => {
            const tr = document.createElement("tr");
            const statusClass =
                b.status === "Active" ? "status-active" :
                b.status === "Cancelled" ? "status-cancelled" :
                "status-completed";

            tr.innerHTML = `
                <td>${b.booking_id}</td>
                <td>${b.student_id}</td>
                <td>${b.name || "-"}</td>
                <td><strong>${b.seat_number}</strong></td>
                <td>${b.booking_date}</td>
                <td>${b.start_time} - ${b.end_time}</td>
                <td><span class="status ${statusClass}">${b.status}</span></td>
            `;
            tbody.appendChild(tr);
        });
    }

    document.getElementById("searchBookings").addEventListener("input", (event) => {
        const term = event.target.value.toLowerCase().trim();

        const filtered = allBookings.filter(b =>
            String(b.booking_id).toLowerCase().includes(term) ||
            String(b.student_id).toLowerCase().includes(term) ||
            String(b.name || "").toLowerCase().includes(term) ||
            String(b.seat_number).toLowerCase().includes(term)
        );

        renderBookings(filtered);
    });
}
