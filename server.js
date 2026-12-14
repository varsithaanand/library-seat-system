
const express = require("express");
const mysql = require("mysql2");

const app = express();

/* =========================================================
   DATABASE CONNECTION
   Local MySQL:
   - host: localhost
   - port: 3306
   - user: root

   Render + TiDB Cloud:
   - values come from Environment Variables
   ========================================================= */

const db = mysql.createConnection({
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "library_seat_db",

    // TiDB Cloud requires TLS
    ssl: process.env.DB_HOST
        ? {
            minVersion: "TLSv1.2"
        }
        : undefined,

    allowPublicKeyRetrieval: true
});


/* =========================================================
   MIDDLEWARE
   ========================================================= */

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve HTML, CSS and JavaScript files
app.use(express.static(__dirname));


/* =========================================================
   DATABASE CONNECTION TEST
   ========================================================= */

db.connect((err) => {
    if (err) {
        console.error("❌ MySQL/TiDB connection failed:");
        console.error(err.message);
        return;
    }

    console.log("✅ Connected to MySQL/TiDB database");
});


/* =========================================================
   HEALTH CHECK
   ========================================================= */

app.get("/api/health", (req, res) => {
    db.query("SELECT 1 AS ok", (err) => {

        if (err) {
            return res.status(500).json({
                ok: false,
                message: err.message
            });
        }

        res.json({
            ok: true,
            message: "Server and MySQL/TiDB are working."
        });
    });
});


/* =========================================================
   REGISTER
   ========================================================= */

app.post("/api/register", (req, res) => {

    const {
        studentId,
        name,
        email,
        department,
        year,
        password
    } = req.body;


    if (
        !studentId ||
        !name ||
        !email ||
        !department ||
        !year ||
        !password
    ) {
        return res.status(400).json({
            message: "Please fill all fields."
        });
    }


    const sql = `
        INSERT INTO students
        (
            student_id,
            name,
            email,
            department,
            year,
            password
        )
        VALUES (?, ?, ?, ?, ?, ?)
    `;


    db.query(
        sql,
        [
            studentId.trim(),
            name.trim(),
            email.trim(),
            department.trim(),
            year.trim(),
            password
        ],
        (err) => {

            if (err) {

                if (err.code === "ER_DUP_ENTRY") {
                    return res.status(409).json({
                        message: "Student ID or email already exists."
                    });
                }

                return res.status(500).json({
                    message: err.message
                });
            }


            res.json({
                message: "Registration successful."
            });
        }
    );
});


/* =========================================================
   LOGIN
   ========================================================= */

app.post("/api/login", (req, res) => {

    const {
        studentId,
        password
    } = req.body;


    if (!studentId || !password) {
        return res.status(400).json({
            message: "Enter Student ID and password."
        });
    }


    /* -------------------------
       DEMO ADMIN LOGIN
       ------------------------- */

    if (
        studentId === "admin" &&
        password === "admin123"
    ) {

        return res.json({
            user: {
                student_id: "admin",
                name: "Administrator",
                role: "admin"
            }
        });
    }


    /* -------------------------
       STUDENT LOGIN
       ------------------------- */

    db.query(

        `SELECT
            id,
            student_id,
            name,
            email,
            department,
            year
         FROM students
         WHERE student_id = ?
         AND password = ?`,

        [
            studentId.trim(),
            password
        ],

        (err, rows) => {

            if (err) {
                return res.status(500).json({
                    message: err.message
                });
            }


            if (rows.length === 0) {

                return res.status(401).json({
                    message: "Invalid Student ID or password."
                });
            }


            res.json({

                user: {
                    ...rows[0],
                    role: "student"
                }

            });
        }
    );
});


/* =========================================================
   GET ALL SEATS
   ========================================================= */

app.get("/api/seats", (req, res) => {

    db.query(

        `SELECT
            id,
            seat_number,
            status
         FROM seats
         ORDER BY seat_number`,

        (err, rows) => {

            if (err) {
                return res.status(500).json({
                    message: err.message
                });
            }

            res.json(rows);
        }
    );
});


/* =========================================================
   GET STUDENT BOOKINGS
   ========================================================= */

app.get("/api/bookings/:studentId", (req, res) => {

    db.query(

        `SELECT
            id,
            booking_id,
            student_id,
            seat_number,
            booking_date,
            TIME_FORMAT(start_time, '%H:%i') AS start_time,
            TIME_FORMAT(end_time, '%H:%i') AS end_time,
            status,
            created_at
         FROM bookings
         WHERE student_id = ?
         ORDER BY
            booking_date DESC,
            start_time DESC,
            id DESC`,

        [req.params.studentId],

        (err, rows) => {

            if (err) {
                return res.status(500).json({
                    message: err.message
                });
            }

            res.json(rows);
        }
    );
});


/* =========================================================
   CREATE BOOKING
   ========================================================= */

app.post("/api/bookings", (req, res) => {

    const {
        studentId,
        seatNumber,
        bookingDate,
        startTime,
        endTime
    } = req.body;


    /* -------------------------
       VALIDATION
       ------------------------- */

    if (
        !studentId ||
        !seatNumber ||
        !bookingDate ||
        !startTime ||
        !endTime
    ) {

        return res.status(400).json({
            message: "Please fill all booking details."
        });
    }


    /* -------------------------
       TIME VALIDATION
       ------------------------- */

    if (startTime >= endTime) {

        return res.status(400).json({
            message: "End time must be after start time."
        });
    }


    /* -------------------------
       ONE ACTIVE BOOKING
       PER STUDENT PER DATE
       ------------------------- */

    db.query(

        `SELECT id
         FROM bookings
         WHERE student_id = ?
         AND booking_date = ?
         AND status = 'Active'`,

        [
            studentId,
            bookingDate
        ],

        (err, rows) => {

            if (err) {

                return res.status(500).json({
                    message: err.message
                });
            }


            if (rows.length > 0) {

                return res.status(409).json({

                    message:
                        "You already have an active booking for this date."

                });
            }


            /* -------------------------
               CHECK SEAT CONFLICT
               ------------------------- */

            db.query(

                `SELECT id
                 FROM bookings
                 WHERE seat_number = ?
                 AND booking_date = ?
                 AND status = 'Active'
                 AND start_time < ?
                 AND end_time > ?`,

                [
                    seatNumber,
                    bookingDate,
                    endTime,
                    startTime
                ],

                (err2, conflicts) => {

                    if (err2) {

                        return res.status(500).json({
                            message: err2.message
                        });
                    }


                    if (conflicts.length > 0) {

                        return res.status(409).json({

                            message:
                                "This seat is already booked for that time."

                        });
                    }


                    /* -------------------------
                       CREATE BOOKING ID
                       ------------------------- */

                    const bookingId =
                        "LIB" +
                        Date.now()
                            .toString()
                            .slice(-8);


                    /* -------------------------
                       INSERT BOOKING
                       ------------------------- */

                    db.query(

                        `INSERT INTO bookings
                        (
                            booking_id,
                            student_id,
                            seat_number,
                            booking_date,
                            start_time,
                            end_time,
                            status
                        )
                        VALUES (?, ?, ?, ?, ?, ?, 'Active')`,

                        [
                            bookingId,
                            studentId,
                            seatNumber,
                            bookingDate,
                            startTime,
                            endTime
                        ],

                        (err3) => {

                            if (err3) {

                                return res.status(500).json({
                                    message: err3.message
                                });
                            }


                            res.json({

                                message:
                                    "Seat booked successfully.",

                                bookingId

                            });
                        }
                    );
                }
            );
        }
    );
});


/* =========================================================
   CANCEL BOOKING
   ========================================================= */

app.put(
    "/api/bookings/:bookingId/cancel",
    (req, res) => {

        db.query(

            `UPDATE bookings
             SET status = 'Cancelled'
             WHERE booking_id = ?
             AND status = 'Active'`,

            [
                req.params.bookingId
            ],

            (err, result) => {

                if (err) {

                    return res.status(500).json({
                        message: err.message
                    });
                }


                if (result.affectedRows === 0) {

                    return res.status(404).json({

                        message:
                            "Active booking not found."

                    });
                }


                res.json({

                    message:
                        "Booking cancelled successfully."

                });
            }
        );
    }
);


/* =========================================================
   ADMIN - GET ALL BOOKINGS
   ========================================================= */

app.get("/api/admin/bookings", (req, res) => {

    db.query(

        `SELECT
            b.booking_id,
            b.student_id,
            s.name,
            b.seat_number,
            b.booking_date,
            TIME_FORMAT(
                b.start_time,
                '%H:%i'
            ) AS start_time,
            TIME_FORMAT(
                b.end_time,
                '%H:%i'
            ) AS end_time,
            b.status

         FROM bookings b

         LEFT JOIN students s
         ON b.student_id = s.student_id

         ORDER BY
            b.booking_date DESC,
            b.start_time DESC,
            b.id DESC`,

        (err, rows) => {

            if (err) {

                return res.status(500).json({
                    message: err.message
                });
            }

            res.json(rows);
        }
    );
});




app.get("/api/admin/stats", (req, res) => {

    const result = {};


    /* -------------------------
       TOTAL SEATS
       ------------------------- */

    db.query(

        "SELECT COUNT(*) AS total FROM seats",

        (err, seats) => {

            if (err) {

                return res.status(500).json({
                    message: err.message
                });
            }


            result.totalSeats =
                seats[0].total;


            /* -------------------------
               TODAY'S ACTIVE BOOKINGS
               ------------------------- */

            db.query(

                `SELECT COUNT(*) AS booked
                 FROM bookings
                 WHERE status = 'Active'
                 AND booking_date = CURDATE()`,

                (err2, booked) => {

                    if (err2) {

                        return res.status(500).json({
                            message: err2.message
                        });
                    }


                    result.todayBooked =
                        booked[0].booked;


                    result.todayAvailable =
                        Math.max(
                            result.totalSeats -
                            result.todayBooked,
                            0
                        );


                    /* -------------------------
                       TODAY'S TOTAL BOOKINGS
                       ------------------------- */

                    db.query(

                        `SELECT COUNT(*) AS totalBookings
                         FROM bookings
                         WHERE booking_date = CURDATE()`,

                        (err3, total) => {

                            if (err3) {

                                return res.status(500).json({
                                    message: err3.message
                                });
                            }


                            result.todayBookings =
                                total[0].totalBookings;


                            res.json(result);
                        }
                    );
                }
            );
        }
    );
});


/* =========================================================
   START SERVER
   ========================================================= */

const PORT =
    process.env.PORT || 3000;


app.listen(
    PORT,
    "0.0.0.0",
    () => {

        console.log(
            `Server running on port ${PORT}`
        );

    }
);
