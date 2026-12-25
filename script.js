
// NOBU HOTEL - MANPOWER MANAGEMENT
// GOOGLE SHEETS CONNECTION

const API_URL = "https://script.google.com/macros/s/AKfycbwzl1Bze3S9k-7MaKS8dZHyOm2-ba6xNhJ1g2pTVXvWMtI2Opv5R-9pcCEoO86FcdHW/exec";

const employees = {
    vacation: [],
    applied: [],
    emergency: [],
    transferred: [],
    manpower: [],
    attendance: [],
    overtime: []
};

// SAFE HTML TEXT
function safe(value) {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

// NORMALIZE GOOGLE SHEET HEADERS
function normalizeEmployee(row, type) {
    const data = {};

    Object.entries(row).forEach(([key, value]) => {
        const cleanKey = key.toUpperCase()
            .replace(/[^A-Z0-9]/g, "");

        data[cleanKey] = value;
    });

    const employee = {
        id: data.ARCOID || "",
        name: data.NAME || "",
        designation: data.DESIGNATION || "",
        status: data.STATUS || "",
        fromDate: data.FROMDATE || "",
        toDate: data.TODATE || "",
        totalDays: data.TOTALDAYS || ""
    };

    if (type === "vacation") {
        employee.returnDate = employee.toDate;
    }

    if (type === "applied") {
        employee.departureDate = data.DEPARTUREDATE || "";
        employee.returnDate = data.RETURNDATE || "";
    }

    if (type === "emergency") {
        employee.returnDate = data.RETURNDATE || "";
    }

    if (type === "transferred") {
        employee.transferredTo = data.TRANSFERREDTOSITE || "";
        employee.transferDate = data.TRANSFERDATE || "";
    }

    return employee;
}

// EMPLOYEE MASTER - LATEST RECORD FILTER
function getActiveNobuEmployees(rows) {
    const latestEmployees = new Map();

    (rows || []).forEach(row => {
        const data = {};

        Object.entries(row).forEach(([key, value]) => {
            const cleanKey = key.toUpperCase()
                .replace(/[^A-Z0-9]/g, "");

            data[cleanKey] = value;
        });

        const id = String(data.ARCOID || "").trim();

        if (!id) return;

        // Last duplicate record will replace earlier record
        latestEmployees.set(id, {
            id: id,
            name: data.NAME || "",
            designation: data.DESIGNATION || "",
            category: String(data.CATEGORY || "").trim().toUpperCase(),
            site: String(data.SITE || "").trim()
        });
    });

    return [...latestEmployees.values()].filter(employee =>
        employee.site.toUpperCase() === "NOBU HOTEL"
    );
}

// SIDEBAR NAVIGATION
const navLinks = document.querySelectorAll(".sidebar nav a");
const pages = document.querySelectorAll(".page");
const pageTitle = document.getElementById("page-title");

navLinks.forEach(link => {
    link.addEventListener("click", function(event) {
        event.preventDefault();

        navLinks.forEach(item => item.classList.remove("active"));
        this.classList.add("active");

        pages.forEach(page => page.classList.remove("active-page"));

        const selectedPage = this.dataset.page;
        document.getElementById(selectedPage)?.classList.add("active-page");
        notificationPanel.classList.add("hidden");

        const titles = {
    dashboard: "Dashboard Overview",
    manpower: "NOBU Manpower Summary",
    employees: "Employee Details",
    attendance: "Attendance Management",
    overtime: "Overtime Management",
    vacation: "On Vacation Employees",
    applied: "Applied Vacation",
    emergency: "Emergency Employees",
    transferred: "Transferred Employees",
    reminders: "Return Reminders",
    "employee-profile": "Employee Profile"
};

        pageTitle.textContent = titles[selectedPage] || "Dashboard";
    });
});

// DATE FORMAT
function formatDate(value) {
    if (!value) return "-";

    const date = parseDate(value);
    if (!date) return safe(value);

    return date.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "UTC"
    });
}

function parseDate(value) {
    if (!value) return null;

    if (value instanceof Date) return value;

    const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);

    if (match) {
        return new Date(Date.UTC(
            Number(match[1]),
            Number(match[2]) - 1,
            Number(match[3])
        ));
    }

    const date = new Date(value);
    return isNaN(date.getTime()) ? null : date;
}


function createTable(containerId, rows, columns) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const oldSearch = container.dataset.search || "";
    const oldStatus = container.dataset.status || "ALL";

    const hasStatus = columns.some(col => col.key === "status");

    const filteredRows = rows.filter(employee => {
        const searchText = oldSearch.toLowerCase();

        const matchesSearch = [
            employee.id,
            employee.name,
            employee.designation
        ].some(value =>
            String(value || "").toLowerCase().includes(searchText)
        );

        const matchesStatus = !hasStatus ||
            oldStatus === "ALL" ||
            String(employee.status || "").toUpperCase() === oldStatus;

        return matchesSearch && matchesStatus;
    });

    let html = `
        <div class="table-tools">
            <input
                type="search"
                class="employee-search"
                placeholder="Search ARCO ID, Name, Designation..."
                value="${safe(oldSearch)}"
            >
    `;

    if (hasStatus) {
        const statuses = [...new Set(
            rows.map(e => String(e.status || "").toUpperCase()).filter(Boolean)
        )];

        html += `
            <select class="employee-status-filter">
                <option value="ALL">All Status</option>
                ${statuses.map(status => `
                    <option value="${safe(status)}"
                        ${oldStatus === status ? "selected" : ""}>
                        ${safe(status)}
                    </option>
                `).join("")}
            </select>
        `;
    }

    html += `</div>`;

    if (!filteredRows.length) {
        html += "<p>No matching employee records found.</p>";
    } else {
        html += '<div class="table-responsive"><table><thead><tr>';

        columns.forEach(column => {
            html += `<th>${safe(column.label)}</th>`;
        });

        html += "</tr></thead><tbody>";

        filteredRows.forEach(employee => {
            html += "<tr>";

            columns.forEach(column => {
                let value = employee[column.key] ?? "";

                if (column.date) value = formatDate(value);

                html += `<td>${safe(value || "-")}</td>`;
            });

            html += "</tr>";
        });

        html += "</tbody></table></div>";
    }

    container.innerHTML = html;

    const searchInput = container.querySelector(".employee-search");
    const statusSelect = container.querySelector(".employee-status-filter");

    
if (searchInput) {
    searchInput.addEventListener("input", function() {
        const searchValue = this.value;
        const cursorPosition = this.selectionStart;

        container.dataset.search = searchValue;
        createTable(containerId, rows, columns);

        const newInput = container.querySelector(".employee-search");

        if (newInput) {
            newInput.focus();
            newInput.setSelectionRange(cursorPosition, cursorPosition);
        }
    });
}

if (statusSelect) {
    statusSelect.addEventListener("change", function() {
        container.dataset.status = this.value;
        createTable(containerId, rows, columns);
    });
}

}

// DASHBOARD COUNTS
function updateDashboard() {
    document.getElementById("vacation-count").textContent =
        employees.vacation.length;

    document.getElementById("applied-count").textContent =
        employees.applied.length;

    document.getElementById("emergency-count").textContent =
        employees.emergency.length;

    document.getElementById("transferred-count").textContent =
        employees.transferred.length;
        // UPDATE MANPOWER COUNTS
const total = employees.manpower.length;

document.getElementById("total-manpower-count").textContent = total;

document.getElementById("staff-count").textContent =
    employees.manpower.filter(e => e.category === "STAFF").length;

document.getElementById("labour-count").textContent =
    employees.manpower.filter(e => e.category === "LABOUR").length;
}
// EMPLOYEE DETAILS TABLE
function updateEmployeeTable() {
    const container = document.getElementById("employee-table");

    if (!container) return;

    container.innerHTML = `
        <table>
            <thead>
                <tr>
                    <th>ARCO ID</th>
                    <th>NAME</th>
                    <th>DESIGNATION</th>
                    <th>CATEGORY</th>
                    <th>SITE</th>
                </tr>
            </thead>
            <tbody>
                ${employees.manpower.map(employee => `
                    <tr>
                        <td>${safe(employee.id)}</td>
                        <td>
                            <span class="employee-name-link"
                                  data-employee-id="${safe(employee.id)}">
                                ${safe(employee.name)}
                            </span>
                        </td>
                        <td>${safe(employee.designation)}</td>
                        <td>${safe(employee.category)}</td>
                        <td>${safe(employee.site)}</td>
                    </tr>
                `).join("")}
            </tbody>
        </table>
    `;

    container.querySelectorAll(".employee-name-link").forEach(link => {
        link.addEventListener("click", () => {
            openEmployeeProfile(link.dataset.employeeId);
        });
    });
}
// OPEN EMPLOYEE PROFILE
function openEmployeeProfile(employeeId) {
    const employee = employees.manpower.find(
        e => e.id === employeeId
    );

    if (!employee) return;

    document.querySelectorAll(".page").forEach(page => {
        page.classList.remove("active-page");
    });

    document.getElementById("employee-profile")
        ?.classList.add("active-page");

    document.getElementById("page-title").textContent =
        "Employee Profile";

    document.getElementById("employee-profile-content").innerHTML = `
        <div class="profile-header">
            <h2>${safe(employee.name)}</h2>
            <p>ARCO ID: ${safe(employee.id)}</p>
        </div>

        <div class="profile-details">
            <div>
                <span>Designation</span>
                <strong>${safe(employee.designation)}</strong>
            </div>
            <div>
                <span>Category</span>
                <strong>${safe(employee.category)}</strong>
            </div>
            <div>
                <span>Site</span>
                <strong>${safe(employee.site)}</strong>
            </div>
        </div>
    `;
}
// BACK TO EMPLOYEE LIST
document.getElementById("back-to-employees")
    ?.addEventListener("click", function() {

        document.querySelectorAll(".page").forEach(page => {
            page.classList.remove("active-page");
        });

        document.getElementById("employees")
            ?.classList.add("active-page");

        document.getElementById("page-title").textContent =
            "Employee Details";

        navLinks.forEach(link => {
            link.classList.toggle(
                "active",
                link.dataset.page === "employees"
            );
        });
    });
// MANPOWER SITE SUMMARY
function updateManpowerDashboard() {
    const container = document.getElementById("manpower-summary");

    if (!container) return;

    const siteGroups = {};

    employees.manpower.forEach(employee => {
        const site = employee.site || "Unknown";
        siteGroups[site] = (siteGroups[site] || 0) + 1;
    });

    container.innerHTML = `
        <div class="manpower-grid">
            ${Object.entries(siteGroups).map(([site, count]) => `
                <div class="manpower-box">
                    <h3>${safe(site)}</h3>
                    <strong>${count}</strong>
                </div>
            `).join("")}
        </div>
    `;
}
// TABLES
function updateTables() {
    createTable("vacation-table", employees.vacation, [
        { key: "id", label: "ARCO ID" },
        { key: "name", label: "NAME" },
        { key: "designation", label: "DESIGNATION" },
        { key: "fromDate", label: "FROM DATE", date: true },
        { key: "toDate", label: "TO DATE", date: true },
        { key: "totalDays", label: "TOTAL DAYS" },
        { key: "status", label: "STATUS" }
    ]);

    createTable("applied-table", employees.applied, [
        { key: "id", label: "ARCO ID" },
        { key: "name", label: "NAME" },
        { key: "designation", label: "DESIGNATION" },
        { key: "fromDate", label: "FROM DATE", date: true },
        { key: "toDate", label: "TO DATE", date: true },
        { key: "totalDays", label: "TOTAL DAYS" },
        { key: "departureDate", label: "DEPARTURE DATE", date: true },
        { key: "returnDate", label: "RETURN DATE", date: true },
        { key: "status", label: "STATUS" }
    ]);

    createTable("emergency-table", employees.emergency, [
        { key: "id", label: "ARCO ID" },
        { key: "name", label: "NAME" },
        { key: "designation", label: "DESIGNATION" },
        { key: "status", label: "STATUS" },
        { key: "fromDate", label: "FROM DATE", date: true },
        { key: "toDate", label: "TO DATE", date: true },
        { key: "totalDays", label: "TOTAL DAYS" },
        { key: "returnDate", label: "RETURN DATE", date: true }
    ]);

    createTable("transferred-table", employees.transferred, [
        { key: "id", label: "ARCO ID" },
        { key: "name", label: "NAME" },
        { key: "designation", label: "DESIGNATION" },
        { key: "status", label: "STATUS" },
        { key: "transferredTo", label: "TRANSFERRED TO SITE" },
        { key: "transferDate", label: "TRANSFER DATE", date: true }
    ]);
}

// REMINDER SYSTEM
function calculateReminders() {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    const reminders = [];

    ["vacation", "emergency"].forEach(type => {
        employees[type].forEach(employee => {
            if (!employee.returnDate) return;

            const inactive = /returned|completed|cancelled|closed/i
                .test(employee.status);

            if (inactive) return;

            const returnDate = parseDate(employee.returnDate);
            if (!returnDate) return;

            const difference = Math.round(
                (returnDate.getTime() - today.getTime()) /
                (1000 * 60 * 60 * 24)
            );

            if (difference <= 7) {
                reminders.push({
                    ...employee,
                    reminderStatus: type.toUpperCase(),
                    remaining: difference
                });
            }
        });
    });

    return reminders;
}

// NOTIFICATION BELL
const notificationBtn = document.getElementById("notification-btn");
const notificationPanel = document.getElementById("notification-panel");

notificationBtn.addEventListener("click", function() {
    notificationPanel.classList.toggle("hidden");
});

// SHOW NOTIFICATIONS
function updateNotifications() {
    const reminders = calculateReminders();

    document.getElementById("notification-count").textContent =
        reminders.length;

    const list = document.getElementById("notification-list");

    if (!reminders.length) {
        list.innerHTML = "<p>No upcoming return reminders.</p>";
    } else {
        list.innerHTML = reminders.map(employee => {
            let message;

            if (employee.remaining < 0) {
                message = "OVERDUE";
            } else if (employee.remaining === 0) {
                message = "RETURN TODAY";
            } else {
                message = employee.remaining + " DAYS LEFT";
            }

            return `
                <div class="content-card">
                    <strong>${safe(employee.name)}</strong>
                    <p>ARCO ID: ${safe(employee.id)}</p>
                    <p>Designation: ${safe(employee.designation)}</p>
                    <p>Status: ${safe(employee.reminderStatus)}</p>
                    <p>Return: ${formatDate(employee.returnDate)}</p>
                    <strong>${message}</strong>
                </div>
            `;
        }).join("");
    }

    createTable("reminder-table", reminders, [
        { key: "id", label: "ARCO ID" },
        { key: "name", label: "NAME" },
        { key: "designation", label: "DESIGNATION" },
        { key: "reminderStatus", label: "STATUS" },
        { key: "returnDate", label: "RETURN DATE", date: true },
        {
            key: "remaining",
            label: "DAYS REMAINING"
        }
    ]);
}

// FETCH GOOGLE SHEET DATA
async function loadGoogleSheetData() {
    try {
        const response = await fetch(API_URL);

        if (!response.ok) {
            throw new Error("Unable to connect to Google Sheet.");
        }

        const result = await response.json();

        if (!result.success) {
            throw new Error(result.error || "Google Sheet error.");
        }

        employees.vacation = (result.data.vacation || [])
            .map(row => normalizeEmployee(row, "vacation"));

        employees.applied = (result.data.applied || [])
            .map(row => normalizeEmployee(row, "applied"));

        employees.emergency = (result.data.emergency || [])
            .map(row => normalizeEmployee(row, "emergency"));

        employees.transferred = (result.data.transferred || [])
            .map(row => normalizeEmployee(row, "transferred"));
// LOAD ACTIVE NOBU HOTEL EMPLOYEES
employees.manpower = getActiveNobuEmployees(
    result.data["employee master"] || []
);
// LOAD OVERTIME DATA
employees.overtime = (result.data["overtime data"] || []);
        // LOAD ATTENDANCE FROM SUMMARY SHEET
        const summaryRows = result.data.summary || [];

       const attendanceDateColumns = summaryRows.length
    ? Object.keys(summaryRows[0])
        .filter(key => /^\d{1,2}\/\d{1,2}$/.test(key.trim()))
        .sort((a, b) => {
    const [dayA] = a.split("/").map(Number);
    const [dayB] = b.split("/").map(Number);

    const groupA = dayA >= 13 ? 0 : 1;
    const groupB = dayB >= 13 ? 0 : 1;

    if (groupA !== groupB) {
        return groupA - groupB;
    }

    return dayA - dayB;
})
    : [];

        const activeIds = new Set(
            employees.manpower.map(emp => emp.id)
        );

        employees.attendance = summaryRows
            .filter(row => {
                const id = String(row["ARCO ID"] || "").trim();
                return id && activeIds.has(id);
            })
            .map(row => ({
                id: String(row["ARCO ID"] || "").trim(),
                name: String(row["NAME"] || "").trim(),
                dates: attendanceDateColumns.map(date => ({
                    date: date,
                    status: String(row[date] || "").trim().toUpperCase()
                }))
            }));

        updateDashboard();
        updateManpowerDashboard();
        updateEmployeeTable();
        updateTables();
        updateAttendanceSummary();
        updateNotifications();
        
        console.log("Google Sheet data loaded successfully.");
    } catch (error) {
        console.error("Google Sheet connection error:", error);

        document.getElementById("notification-list").innerHTML =
            "<p>Unable to load Google Sheet data. Please check connection.</p>";
    }
}

// INITIALIZE
loadGoogleSheetData();

// AUTOMATIC REFRESH EVERY 5 MINUTES
setInterval(loadGoogleSheetData, 5 * 60 * 1000);

console.log("NOBU HOTEL Dashboard Loaded Successfully");

// ATTENDANCE EMPLOYEE LIST + SEARCH
function updateAttendanceSummary() {
    const container = document.getElementById("attendance-summary");
    const search = document.getElementById("attendance-search");

    if (!container) return;

    const list = employees.manpower || [];

    function renderEmployees(searchText = "") {
        const filtered = list.filter(employee =>
            employee.id.toLowerCase().includes(searchText) ||
            employee.name.toLowerCase().includes(searchText)
        );

        if (!filtered.length) {
            container.innerHTML = "<p>No employee found.</p>";
            return;
        }

        container.innerHTML = `
            <div class="attendance-employee-list">
                ${filtered.map(employee => `
                    <div class="attendance-employee"
                         data-employee-id="${safe(employee.id)}">
                        <strong>${safe(employee.name)}</strong>
                        <span>${safe(employee.id)}</span>
                    </div>
                `).join("")}
            </div>
        `;

        container.querySelectorAll(".attendance-employee").forEach(item => {
            item.addEventListener("click", () => {
                openAttendanceProfile(item.dataset.employeeId);
            });
        });
    }

    if (search && !search.dataset.listenerAdded) {
        search.addEventListener("input", () => {
            renderEmployees(search.value.trim().toLowerCase());
        });

        search.dataset.listenerAdded = "true";
    }

    renderEmployees();
}
// OPEN ATTENDANCE EMPLOYEE PROFILE
function openAttendanceProfile(employeeId) {
    const employee = employees.manpower.find(
        e => e.id === employeeId
    );

    if (!employee) return;

    document.querySelectorAll(".page").forEach(page => {
        page.classList.remove("active-page");
    });

    document.getElementById("attendance-employee-profile")
        ?.classList.add("active-page");

    document.getElementById("page-title").textContent =
        "Attendance Profile";

    const container = document.getElementById(
        "attendance-employee-profile-content"
    );

    container.innerHTML = `
        <div class="profile-header">
            <h2>${safe(employee.name)}</h2>
            <p>ARCO ID: ${safe(employee.id)}</p>
            <p>${safe(employee.designation)}</p>
        </div>

        <div class="attendance-profile-tabs">
            <button id="attendance-tab">Attendance Summary</button>
            <button id="overtime-tab">Overtime</button>
        </div>

        <div id="attendance-calendar-content"></div>
    `;

    document.getElementById("attendance-tab").addEventListener(
        "click", () => showEmployeeAttendance(employeeId)
    );

    document.getElementById("overtime-tab").addEventListener(
        "click", () => showEmployeeOvertime(employeeId)
    );

    showEmployeeAttendance(employeeId);
}
// SHOW EMPLOYEE ATTENDANCE CALENDAR
function showEmployeeAttendance(employeeId) {
    const container = document.getElementById(
        "attendance-calendar-content"
    );

    if (!container) return;

    const employee = employees.attendance.find(
        e => e.id === employeeId
    );

    if (!employee) {
        container.innerHTML = "<p>No attendance data available.</p>";
        return;
    }

    let present = 0;
let absent = 0;
let sickLeave = 0;

    employee.dates.forEach(item => {
        if (item.status === "P") present++;
        if (item.status === "A") absent++;
        if (item.status === "SL") sickLeave++;
    });

    const firstDate = employee.dates[0]?.date;
const lastDate = employee.dates[employee.dates.length - 1]?.date;

function formatPayrollDate(date) {
    if (!date) return "";
    const [day, month] = date.split("/").map(Number);
    const year = month === 12 ? 2026 : 2027;

    return new Date(year, month - 1, day)
        .toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric"
        });
}

const payrollPeriod = `${formatPayrollDate(firstDate)} - ${formatPayrollDate(lastDate)}`;

container.innerHTML = `
    <h3>Attendance Summary</h3>
    <p class="payroll-period-heading">
        PAYROLL PERIOD: ${payrollPeriod}
    </p>

        <div class="attendance-stats">
            <div class="content-card">
                <h3>Present</h3>
                <h2>${present}</h2>
            </div>

            <div class="content-card">
                <h3>Absent</h3>
                <h2>${absent}</h2>
                <div class="content-card">
    <h3>Sick Leave</h3>
    <h2>${sickLeave}</h2>
</div>
            </div>
        </div>

        <div class="attendance-calendar">
           ${employee.dates.map(item => {
    const status = String(item.status || "").trim().toUpperCase();

    let statusClass = "";

    if (status === "P") {
        statusClass = "present-day";
    } else if (status === "A") {
        statusClass = "absent-day";
    } else if (status === "SL") {
        statusClass = "sick-leave-day";
    } else if (status !== "") {
        statusClass = "comment-day";
    }

    return `
        <div class="attendance-day">
            <strong>${safe(item.date)}</strong>
            <span class="${statusClass}">
                ${safe(status || "-")}
            </span>
        </div>
    `;
}).join("")}
        </div>
    `;
}
// SHOW EMPLOYEE OVERTIME CALENDAR
function showEmployeeOvertime(employeeId) {
    const container = document.getElementById(
        "attendance-calendar-content"
    );

    if (!container) return;

    const employee = (employees.overtime || []).find(
        row => String(row["ARCO ID"] || "").trim() === employeeId
    );

    if (!employee) {
        container.innerHTML = "<p>No overtime data available.</p>";
        return;
    }

   const dates = Object.keys(employee)
    .filter(key => /^\d{1,2}\/\d{1,2}$/.test(key.trim()))
    .sort((a, b) => {
        const dayA = Number(a.split("/")[0]);
        const dayB = Number(b.split("/")[0]);

        const groupA = dayA >= 13 ? 0 : 1;
        const groupB = dayB >= 13 ? 0 : 1;

        return groupA !== groupB
            ? groupA - groupB
            : dayA - dayB;
    });
    let totalOvertime = 0;

    dates.forEach(date => {
        totalOvertime += Number(employee[date]) || 0;
    });

    const firstDate = dates[0];
const lastDate = dates[dates.length - 1];

function formatOvertimeDate(date) {
    if (!date) return "";

    const [day, month] = date.split("/").map(Number);
    const year = month === 12 ? 2026 : 2027;

    return new Date(year, month - 1, day)
        .toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric"
        });
}

const payrollPeriod =
    `${formatOvertimeDate(firstDate)} - ${formatOvertimeDate(lastDate)}`;

container.innerHTML = `
    <h3>Overtime Details</h3>
    <p class="payroll-period-heading">
        PAYROLL PERIOD: ${payrollPeriod}
    </p>

        <div class="attendance-stats">
            <div class="content-card">
                <h3>Total Overtime</h3>
                <h2>${totalOvertime.toFixed(2)} Hrs</h2>
            </div>
        </div>

        <div class="attendance-calendar">
            ${dates.map(date => `
                <div class="attendance-day">
                    <strong>${safe(date)}</strong>
                    <span>${safe(employee[date] || 0)} Hrs</span>
                </div>
            `).join("")}
        </div>
    `;
}
// BACK TO ATTENDANCE
document.getElementById("back-to-attendance")
    ?.addEventListener("click", () => {
        document.querySelectorAll(".page").forEach(page => {
            page.classList.remove("active-page");
        });

        document.getElementById("attendance")
            ?.classList.add("active-page");

        document.getElementById("page-title").textContent =
            "Attendance Management";
    });