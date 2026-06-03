const days = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

const state = {
  employees: [],
  assignments: [],
  editingEmployeeId: null,
  editingAssignmentId: null,
};

const elements = {
  employeeForm: document.getElementById("employeeForm"),
  employeeName: document.getElementById("employeeName"),
  employeeRoles: document.getElementById("employeeRoles"),
  employeeAvailability: document.getElementById("employeeAvailability"),
  employeeSubmit: document.getElementById("employeeSubmit"),
  employeeCancel: document.getElementById("employeeCancel"),
  employeeList: document.getElementById("employeeList"),
  assignmentForm: document.getElementById("assignmentForm"),
  assignmentEmployee: document.getElementById("assignmentEmployee"),
  assignmentDay: document.getElementById("assignmentDay"),
  assignmentStart: document.getElementById("assignmentStart"),
  assignmentEnd: document.getElementById("assignmentEnd"),
  assignmentSubmit: document.getElementById("assignmentSubmit"),
  assignmentCancel: document.getElementById("assignmentCancel"),
  scheduleGrid: document.getElementById("scheduleGrid"),
  summaryPanel: document.getElementById("summaryPanel"),
  assignmentList: document.getElementById("assignmentList"),
  employeeCount: document.getElementById("employeeCount"),
  assignmentCount: document.getElementById("assignmentCount"),
  conflictBadge: document.getElementById("conflictBadge"),
  printRoster: document.getElementById("printRoster"),
  exportCsv: document.getElementById("exportCsv"),
};

const storageKey = "shiftRosterData";

const uid = () => crypto.randomUUID();

const toMinutes = (time) => {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
};

const formatShift = (assignment) => {
  return `${assignment.start}–${assignment.end}`;
};

const saveState = () => {
  localStorage.setItem(storageKey, JSON.stringify({
    employees: state.employees,
    assignments: state.assignments,
  }));
};

const loadState = () => {
  const saved = localStorage.getItem(storageKey);
  if (!saved) {
    return;
  }
  const parsed = JSON.parse(saved);
  state.employees = (parsed.employees || []).map((employee) => ({
    ...employee,
    unavailableDays: Array.isArray(employee.unavailableDays)
      ? employee.unavailableDays
      : [],
  }));
  state.assignments = parsed.assignments || [];
};

const getUnavailableSelection = () => {
  return Array.from(
    elements.employeeAvailability.querySelectorAll("input[type='checkbox']")
  )
    .filter((input) => input.checked)
    .map((input) => Number(input.value));
};

const setUnavailableSelection = (daysOff) => {
  const selected = new Set(daysOff || []);
  elements.employeeAvailability
    .querySelectorAll("input[type='checkbox']")
    .forEach((input) => {
      input.checked = selected.has(Number(input.value));
    });
};

const setEmployeeForm = (employee) => {
  if (employee) {
    state.editingEmployeeId = employee.id;
    elements.employeeName.value = employee.name;
    elements.employeeRoles.value = employee.roles.join(", ");
    setUnavailableSelection(employee.unavailableDays);
    elements.employeeSubmit.textContent = "Update employee";
    elements.employeeCancel.classList.remove("hidden");
  } else {
    state.editingEmployeeId = null;
    elements.employeeForm.reset();
    setUnavailableSelection([]);
    elements.employeeSubmit.textContent = "Add employee";
    elements.employeeCancel.classList.add("hidden");
  }
};

const setAssignmentForm = (assignment) => {
  if (assignment) {
    state.editingAssignmentId = assignment.id;
    elements.assignmentEmployee.value = assignment.employeeId;
    elements.assignmentDay.value = String(assignment.day);
    elements.assignmentStart.value = assignment.start;
    elements.assignmentEnd.value = assignment.end;
    elements.assignmentSubmit.textContent = "Update shift";
    elements.assignmentCancel.classList.remove("hidden");
  } else {
    state.editingAssignmentId = null;
    elements.assignmentForm.reset();
    elements.assignmentSubmit.textContent = "Add shift";
    elements.assignmentCancel.classList.add("hidden");
  }
};

const getEmployeeById = (id) => state.employees.find((emp) => emp.id === id);

const getAssignmentById = (id) =>
  state.assignments.find((assignment) => assignment.id === id);

const handleDrop = (event) => {
  event.preventDefault();
  const assignmentId = event.dataTransfer.getData("text/plain");
  if (!assignmentId) {
    return;
  }

  const assignment = getAssignmentById(assignmentId);
  if (!assignment) {
    return;
  }

  const target = event.currentTarget;
  const employeeId = target.dataset.employeeId;
  const day = Number(target.dataset.day);

  if (!employeeId || Number.isNaN(day)) {
    return;
  }

  const employee = getEmployeeById(employeeId);
  if (employee && employee.unavailableDays.includes(day)) {
    showError(`${employee.name} is unavailable on ${days[day]}.`);
    return;
  }

  assignment.employeeId = employeeId;
  assignment.day = day;
  saveState();
  render();
};

const computeConflicts = () => {
  const conflictIds = new Set();
  const byEmployeeDay = new Map();

  state.assignments.forEach((assignment) => {
    const key = `${assignment.employeeId}-${assignment.day}`;
    if (!byEmployeeDay.has(key)) {
      byEmployeeDay.set(key, []);
    }
    byEmployeeDay.get(key).push(assignment);
  });

  byEmployeeDay.forEach((list) => {
    list.sort((a, b) => toMinutes(a.start) - toMinutes(b.start));
    for (let i = 0; i < list.length - 1; i += 1) {
      const current = list[i];
      const next = list[i + 1];
      if (toMinutes(current.end) > toMinutes(next.start)) {
        conflictIds.add(current.id);
        conflictIds.add(next.id);
      }
    }
  });

  return conflictIds;
};

const computeConsecutiveDays = () => {
  const streaks = new Map();
  state.employees.forEach((employee) => {
    const daysWorked = new Set();
    state.assignments
      .filter((assignment) => assignment.employeeId === employee.id)
      .forEach((assignment) => daysWorked.add(assignment.day));

    let maxRun = 0;
    let currentRun = 0;
    days.forEach((_, index) => {
      if (daysWorked.has(index)) {
        currentRun += 1;
        maxRun = Math.max(maxRun, currentRun);
      } else {
        currentRun = 0;
      }
    });

    streaks.set(employee.id, maxRun);
  });

  return streaks;
};

const renderEmployeeSelect = () => {
  elements.assignmentEmployee.innerHTML = "";
  if (state.employees.length === 0) {
    const option = document.createElement("option");
    option.value = "";
    option.textContent = "Add employees first";
    elements.assignmentEmployee.appendChild(option);
    elements.assignmentEmployee.disabled = true;
    elements.assignmentSubmit.disabled = true;
    return;
  }

  elements.assignmentEmployee.disabled = false;
  elements.assignmentSubmit.disabled = false;
  state.employees.forEach((employee) => {
    const option = document.createElement("option");
    option.value = employee.id;
    option.textContent = employee.name;
    elements.assignmentEmployee.appendChild(option);
  });
};

const renderEmployeeList = () => {
  elements.employeeList.innerHTML = "";
  state.employees.forEach((employee) => {
    const item = document.createElement("div");
    item.className = "card-item";

    const title = document.createElement("strong");
    title.textContent = employee.name;

    const tags = document.createElement("div");
    tags.className = "tag-row";
    employee.roles.forEach((role) => {
      const tag = document.createElement("span");
      tag.className = "tag";
      tag.textContent = role;
      tags.appendChild(tag);
    });

    if (employee.unavailableDays.length > 0) {
      const availability = document.createElement("span");
      availability.className = "tag unavailable";
      availability.textContent = `Unavailable: ${employee.unavailableDays
        .sort((a, b) => a - b)
        .map((day) => days[day].slice(0, 3))
        .join(", ")}`;
      tags.appendChild(availability);
    }

    const actions = document.createElement("div");
    actions.className = "action-row";

    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.textContent = "Edit";
    editButton.addEventListener("click", () => setEmployeeForm(employee));

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.textContent = "Remove";
    deleteButton.addEventListener("click", () => {
      state.employees = state.employees.filter((emp) => emp.id !== employee.id);
      state.assignments = state.assignments.filter(
        (assignment) => assignment.employeeId !== employee.id
      );
      saveState();
      setEmployeeForm(null);
      setAssignmentForm(null);
      render();
    });

    actions.append(editButton, deleteButton);

    item.append(title, tags, actions);
    elements.employeeList.appendChild(item);
  });
};

const renderSchedule = () => {
  const conflictIds = computeConflicts();
  const streaks = computeConsecutiveDays();

  const table = document.createElement("table");
  const thead = document.createElement("thead");
  const headerRow = document.createElement("tr");
  const emptyHeader = document.createElement("th");
  emptyHeader.textContent = "Employee";
  headerRow.appendChild(emptyHeader);

  days.forEach((day) => {
    const th = document.createElement("th");
    th.textContent = day;
    headerRow.appendChild(th);
  });

  thead.appendChild(headerRow);
  table.appendChild(thead);

  const tbody = document.createElement("tbody");

  state.employees.forEach((employee) => {
    const row = document.createElement("tr");

    const nameCell = document.createElement("td");
    nameCell.className = "employee-cell";
    nameCell.textContent = employee.name;

    const streak = streaks.get(employee.id) || 0;
    if (streak > 5) {
      const streakBadge = document.createElement("span");
      streakBadge.className = "streak";
      streakBadge.textContent = `${streak} day streak`;
      nameCell.appendChild(streakBadge);
    }

    row.appendChild(nameCell);

    days.forEach((_, dayIndex) => {
      const cell = document.createElement("td");
      cell.dataset.employeeId = employee.id;
      cell.dataset.day = String(dayIndex);
      cell.addEventListener("dragover", (event) => event.preventDefault());
      cell.addEventListener("dragenter", () =>
        cell.classList.add("drop-target")
      );
      cell.addEventListener("dragleave", () =>
        cell.classList.remove("drop-target")
      );
      cell.addEventListener("drop", (event) => {
        cell.classList.remove("drop-target");
        handleDrop(event);
      });
      const shifts = state.assignments
        .filter(
          (assignment) =>
            assignment.employeeId === employee.id &&
            assignment.day === dayIndex
        )
        .sort((a, b) => toMinutes(a.start) - toMinutes(b.start));

      shifts.forEach((assignment) => {
        const chip = document.createElement("div");
        chip.className = "shift-chip";
        chip.draggable = true;
        chip.dataset.assignmentId = assignment.id;
        chip.addEventListener("dragstart", (event) => {
          event.dataTransfer.setData("text/plain", assignment.id);
          event.dataTransfer.effectAllowed = "move";
        });
        if (conflictIds.has(assignment.id)) {
          chip.classList.add("conflict");
        }
        chip.textContent = formatShift(assignment);
        cell.appendChild(chip);
      });

      row.appendChild(cell);
    });

    tbody.appendChild(row);
  });

  table.appendChild(tbody);
  elements.scheduleGrid.innerHTML = "";
  elements.scheduleGrid.appendChild(table);

  const conflictMessage = conflictIds.size
    ? `Conflicts detected: ${conflictIds.size}`
    : "No conflicts detected";
  elements.conflictBadge.textContent = conflictMessage;
  elements.conflictBadge.classList.toggle("hidden", conflictIds.size === 0);
};

const renderSummary = () => {
  elements.summaryPanel.innerHTML = "";
  state.employees.forEach((employee) => {
    const totalMinutes = state.assignments
      .filter((assignment) => assignment.employeeId === employee.id)
      .reduce((sum, assignment) => {
        return sum + (toMinutes(assignment.end) - toMinutes(assignment.start));
      }, 0);

    const item = document.createElement("div");
    item.className = "summary-item";

    const name = document.createElement("span");
    name.textContent = employee.name;

    const hours = document.createElement("strong");
    hours.textContent = `${(totalMinutes / 60).toFixed(1)}h`;

    item.append(name, hours);
    elements.summaryPanel.appendChild(item);
  });
};

const renderAssignmentsList = () => {
  elements.assignmentList.innerHTML = "";
  const sorted = [...state.assignments].sort((a, b) => {
    if (a.day !== b.day) {
      return a.day - b.day;
    }
    return toMinutes(a.start) - toMinutes(b.start);
  });

  sorted.forEach((assignment) => {
    const employee = getEmployeeById(assignment.employeeId);
    const item = document.createElement("div");
    item.className = "card-item";

    const title = document.createElement("strong");
    title.textContent = employee ? employee.name : "Unknown";

    const detail = document.createElement("div");
    detail.textContent = `${days[assignment.day]} · ${formatShift(assignment)}`;

    const actions = document.createElement("div");
    actions.className = "action-row";

    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.textContent = "Edit";
    editButton.addEventListener("click", () => setAssignmentForm(assignment));

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.textContent = "Remove";
    deleteButton.addEventListener("click", () => {
      state.assignments = state.assignments.filter(
        (item) => item.id !== assignment.id
      );
      saveState();
      setAssignmentForm(null);
      render();
    });

    actions.append(editButton, deleteButton);
    item.append(title, detail, actions);
    elements.assignmentList.appendChild(item);
  });
};

const renderCounts = () => {
  elements.employeeCount.textContent = state.employees.length;
  elements.assignmentCount.textContent = state.assignments.length;
};

const render = () => {
  renderEmployeeSelect();
  renderEmployeeList();
  renderSchedule();
  renderSummary();
  renderAssignmentsList();
  renderCounts();
};

const validateShift = (start, end) => {
  if (!start || !end) {
    return "Start and end time are required.";
  }
  if (toMinutes(end) <= toMinutes(start)) {
    return "End time must be after start time.";
  }
  return "";
};

const validateAvailability = (employeeId, day) => {
  const employee = getEmployeeById(employeeId);
  if (!employee) {
    return "";
  }
  if (employee.unavailableDays.includes(day)) {
    return `${employee.name} is unavailable on ${days[day]}.`;
  }
  return "";
};

const showError = (message) => {
  if (!message) {
    return;
  }
  alert(message);
};

const buildCsv = () => {
  const headers = ["Employee", "Day", "Start", "End", "Hours"];
  const rows = [...state.assignments]
    .sort((a, b) => {
      if (a.day !== b.day) {
        return a.day - b.day;
      }
      return toMinutes(a.start) - toMinutes(b.start);
    })
    .map((assignment) => {
      const employee = getEmployeeById(assignment.employeeId);
      const hours = (toMinutes(assignment.end) - toMinutes(assignment.start)) / 60;
      return [
        employee ? employee.name : "Unknown",
        days[assignment.day],
        assignment.start,
        assignment.end,
        hours.toFixed(2),
      ];
    });

  return [headers, ...rows]
    .map((row) =>
      row
        .map((value) => {
          const text = String(value);
          if (text.includes(",") || text.includes("\"") || text.includes("\n")) {
            return `"${text.replace(/"/g, "\"\"")}"`;
          }
          return text;
        })
        .join(",")
    )
    .join("\n");
};

const downloadCsv = () => {
  const csv = buildCsv();
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "weekly-roster.csv";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

const setupEvents = () => {
  elements.employeeForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const name = elements.employeeName.value.trim();
    const roles = elements.employeeRoles.value
      .split(",")
      .map((role) => role.trim())
      .filter(Boolean);
    const unavailableDays = getUnavailableSelection();

    if (!name || roles.length === 0) {
      showError("Please enter a name and at least one role.");
      return;
    }

    if (state.editingEmployeeId) {
      const employee = getEmployeeById(state.editingEmployeeId);
      if (employee) {
        employee.name = name;
        employee.roles = roles;
        employee.unavailableDays = unavailableDays;
      }
    } else {
      state.employees.push({
        id: uid(),
        name,
        roles,
        unavailableDays,
      });
    }

    saveState();
    setEmployeeForm(null);
    render();
  });

  elements.employeeCancel.addEventListener("click", () => setEmployeeForm(null));

  elements.assignmentForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const employeeId = elements.assignmentEmployee.value;
    const day = Number(elements.assignmentDay.value);
    const start = elements.assignmentStart.value;
    const end = elements.assignmentEnd.value;

    const error = validateShift(start, end);
    if (error) {
      showError(error);
      return;
    }

    const availabilityError = validateAvailability(employeeId, day);
    if (availabilityError) {
      showError(availabilityError);
      return;
    }

    if (state.editingAssignmentId) {
      const assignment = state.assignments.find(
        (item) => item.id === state.editingAssignmentId
      );
      if (assignment) {
        assignment.employeeId = employeeId;
        assignment.day = day;
        assignment.start = start;
        assignment.end = end;
      }
    } else {
      state.assignments.push({
        id: uid(),
        employeeId,
        day,
        start,
        end,
      });
    }

    saveState();
    setAssignmentForm(null);
    render();
  });

  elements.assignmentCancel.addEventListener("click", () =>
    setAssignmentForm(null)
  );

  elements.printRoster.addEventListener("click", () => window.print());
  elements.exportCsv.addEventListener("click", downloadCsv);
};

loadState();
setupEvents();
render();
