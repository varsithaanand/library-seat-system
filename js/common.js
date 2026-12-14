function getCurrentUser() {
    try {
        return JSON.parse(sessionStorage.getItem("currentUser"));
    } catch {
        return null;
    }
}

function setCurrentUser(user) {
    sessionStorage.setItem("currentUser", JSON.stringify(user));
}

function logout() {
    sessionStorage.removeItem("currentUser");
    window.location.href = "login.html";
}

function requireStudent() {
    const user = getCurrentUser();
    if (!user || user.role !== "student") {
        window.location.href = "login.html";
        return null;
    }
    return user;
}

function requireAdmin() {
    const user = getCurrentUser();
    if (!user || user.role !== "admin") {
        window.location.href = "login.html";
        return null;
    }
    return user;
}
