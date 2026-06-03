# Shift Roster Builder

A single-page web app for creating and managing weekly staff schedules.

## Features
- Add, edit, and remove employees with one or more roles.
- Assign employees to shifts by day and time.
- Weekly grid view with days as columns and employees as rows.
- Conflict detection for overlapping shifts and 6+ day streaks.
- Weekly hours summary per employee.
- •Drag-and-drop to reassign a shift to a different employee or day.
- Employee availability preferences (e.g. “Alex cannot work Mondays”) that pre validate assignments. 
- Print-friendly roster and CSV export.

## Run
Open `index.html` in a browser.

## Data storage
The app stores data in `localStorage` under the key `shiftRosterData` so your schedule persists between refreshes.

## Screenshot
<img width="2415" height="2096" alt="image" src="https://github.com/user-attachments/assets/0508a4ad-88a3-4eb9-8892-221cb5aec66d" />

