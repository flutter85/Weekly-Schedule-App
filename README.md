# Shift Roster Builder

A single-page web app for creating and managing weekly staff schedules.

## Features
- Add, edit, and remove employees with one or more roles.
- Assign employees to shifts by day and time.
- Weekly grid view with days as columns and employees as rows.
- Conflict detection for overlapping shifts and 6+ day streaks.
- Weekly hours summary per employee.
- Print-friendly roster and CSV export.

## Run
Open `index.html` in a browser.

## Data storage
The app stores data in `localStorage` under the key `shiftRosterData` so your schedule persists between refreshes.
