const user = requireStudent();

if (user) {
    document.getElementById("studentName").textContent = user.name;

    const dateInput = document.getElementById("bookingDate");
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, "0");
    const dd = String(today.getDate()).padStart(2, "0");
    dateInput.value = `${yyyy}-${mm}-${dd}`;
    dateInput.min = `${yyyy}-${mm}-${dd}`;

    loadSeats();

    async function loadSeats() {
        try {
            const response = await fetch("/api/seats");
            const seats = await response.json();

            if (!response.ok) throw new Error(seats.message);

            const seatMap = document.getElementById("seatMap");
            seatMap.innerHTML = "";

            let available = 0;
            let booked = 0;

            seats.forEach(seat => {
                const button = document.createElement("button");
                button.type = "button";
                button.className = "seat";
                button.textContent = seat.seat_number;

                if (seat.status === "booked") {
                    button.classList.add("booked");
                    button.disabled = true;
                    booked++;
                } else {
                    button.classList.add("available");
                    available++;

                    button.addEventListener("click", () => {
                        document.querySelectorAll(".seat.selected").forEach(s => s.classList.remove("selected"));
                        button.classList.add("selected");
                        document.getElementById("selectedSeat").value = seat.seat_number;
                        document.getElementById("selectedSeatDisplay").textContent = seat.seat_number;
                    });
                }

                seatMap.appendChild(button);
            });

            document.getElementById("availableSeats").textContent = available;
            document.getElementById("bookedSeats").textContent = booked;
        } catch (error) {
            console.error(error);
            document.getElementById("seatMap").innerHTML = "<p>Unable to load seats.</p>";
            alert("Could not load seats. Check that Node.js and MySQL are running.");
        }
    }

    document.getElementById("bookingForm").addEventListener("submit", async (event) => {
        event.preventDefault();

        const seatNumber = document.getElementById("selectedSeat").value;
        const bookingDate = document.getElementById("bookingDate").value;
        const startTime = document.getElementById("startTime").value;
        const endTime = document.getElementById("endTime").value;

        if (!seatNumber) {
            alert("Please select a seat.");
            return;
        }

        if (!bookingDate || !startTime || !endTime) {
            alert("Please select date and time.");
            return;
        }

        if (startTime >= endTime) {
            alert("End time must be after start time.");
            return;
        }

        try {
            const response = await fetch("/api/bookings", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    studentId: user.student_id,
                    seatNumber,
                    bookingDate,
                    startTime,
                    endTime
                })
            });

            const data = await response.json();

            if (!response.ok) {
                alert(data.message || "Booking failed.");
                return;
            }

            alert(`Seat booked successfully!\nBooking ID: ${data.bookingId}`);
            window.location.replace("my-bookings.html");
        } catch (error) {
            console.error(error);
            alert("Cannot connect to server.");
        }
    });
}
