## Vehicle Route Visualization & Analytics System

## Overview

This project is a Vehicle Route Visualization and Analytics Web Application that displays a vehicle’s real-time movement along a defined route on an interactive Leaflet map. It includes features such as playback control, smooth animation, trip metrics (speed, distance, duration), and analytics — all built with React and Tailwind CSS, along with a lightweight Express + SQLite backend.

## Project Phases & Features
## Phase 1 – Map Setup

Integrated Leaflet Map using OpenStreetMap tiles.

Displayed a polyline representing the complete vehicle route.

Added a custom vehicle (car) marker.

## Phase 2 – Playback Controls

Implemented Play, Pause, and Reset buttons.

Vehicle marker moves along the route automatically when playback starts.

## Phase 3 – Analytics Panel

Added an analytics sidebar showing:

Current point index

Latitude & Longitude

Timestamp

Current speed (km/h)

Distance covered (km)

Included summary data:

Total distance

Average speed

Total trip duration

## Phase 4 – Smooth Animation

Vehicle marker transitions smoothly between points instead of jumping.

Implemented linear interpolation between consecutive coordinates.

## Phase 5 – Responsive & Enhanced UI

Built a responsive layout using Tailwind CSS.

Ensured map and analytics panel adjust properly on all screen sizes.

Fixed map width/height responsiveness.

Improved play/reset button positioning and visibility.

## Phase 6 – Backend Integration

Created a Node.js + Express + SQLite backend.

Setup server with CORS and dotenv for environment configuration.

Designed a route to serve dummy vehicle route data (dummy-route.json).

Backend folder includes:

index.js – main server file

package.json – dependency info (Express, SQLite3, CORS, dotenv)

## Tech Stack
Frontend

React (Class Components)

Leaflet.js (for Map)

Tailwind CSS (for styling)

Fetch API (for loading JSON route data)

Backend

Node.js + Express

SQLite3 (lightweight database)

dotenv, cors

## Folder Structure
project-root/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   └── VehicleMap.jsx
│   │   ├── App.jsx
│   │   └── index.js
│   ├── public/
│   │   └── dummy-route.json
│   └── package.json
│
└── backend/
    ├── index.js
    ├── package.json
    └── database.db (if required)

## How to Run the Project
Frontend
cd frontend
npm install
npm run dev


Runs the React app in development mode.

Open http://localhost:5173
 to view it in the browser.

Backend
cd backend
npm install
node index.js


Runs the Express server on the defined port (default: 5000).

## Key Functionalities

Real-time vehicle movement simulation

Distance and speed calculation using the Haversine formula

Responsive analytics dashboard

Smooth animation between route points

Dummy JSON data simulation from backend

## Future Enhancements

Integrate real GPS data through API instead of static JSON.

Add database storage for trip logs.

Implement user authentication for multiple drivers/vehicles.

Add chart-based performance visualization (optional future upgrade).