const user = requireStudent();

if (user) {
    loadBookings();

    async function loadBookings() {
        const tbody = document.getElementById("bookingTableBody");

        try {
            const response = await fetch(`/api/bookings/${encodeURIComponent(user.student_id)}`);
            const bookings = await response.json();

            if (!response.ok) throw new Error(bookings.message);

            tbody.innerHTML = "";

            if (bookings.length === 0) {
                tbody.innerHTML = `<tr><td colspan="7" class="empty-cell">No bookings found.</td></tr>`;
                return;
            }

            bookings.forEach(booking => {
                const tr = document.createElement("tr");

                const statusClass =
                    booking.status === "Active" ? "status-active" :
                    booking.status === "Cancelled" ? "status-cancelled" :
                    "status-completed";

                tr.innerHTML = `
                    <td>${booking.booking_id}</td>
                    <td><strong>${booking.seat_number}</strong></td>
                    <td>${booking.booking_date}</td>
                    <td>${booking.start_time}</td>
                    <td>${booking.end_time}</td>
                    <td><span class="status ${statusClass}">${booking.status}</span></td>
                    <td>
                        ${booking.status === "Active"
                            ? `<button class="cancel-btn" data-id="${booking.booking_id}">Cancel</button>`
                            : "-"}
                    </td>
                `;

                tbody.appendChild(tr);
            });

            tbody.querySelectorAll(".cancel-btn").forEach(button => {
                button.addEventListener("click", async () => {
                    const bookingId = button.dataset.id;

                    if (!confirm(`Cancel booking ${bookingId}?`)) return;

                    try {
                        const response = await fetch(`/api/bookings/${encodeURIComponent(bookingId)}/cancel`, {
                            method: "PUT"
                        });

                        const data = await response.json();

                        if (!response.ok) {
                            alert(data.message || "Cancellation failed.");
                            return;
                        }

                        alert("Booking cancelled.");
                        loadBookings();
                    } catch (error) {
                        console.error(error);
                        alert("Cannot connect to server.");
                    }
                });
            });
        } catch (error) {
            console.error(error);
            tbody.innerHTML = `<tr><td colspan="7" class="empty-cell">Unable to load bookings.</td></tr>`;
        }
    }
}
