const loginForm = document.getElementById("loginForm");

loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const studentId = document.getElementById("studentId").value.trim();
    const password = document.getElementById("password").value;

    try {
        const response = await fetch("/api/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ studentId, password })
        });

        const data = await response.json();

        if (!response.ok) {
            alert(data.message || "Login failed.");
            return;
        }

        setCurrentUser(data.user);

        if (data.user.role === "admin") {
            window.location.replace("admin.html");
        } else {
            window.location.replace("dashboard.html");
        }
    } catch (error) {
        console.error(error);
        alert("Cannot connect to server. Start server.js and open http://localhost:3000/login.html");
    }
});
