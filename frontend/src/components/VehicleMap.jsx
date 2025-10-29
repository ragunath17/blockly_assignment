// src/components/VehicleMap.jsx
import React, { useState, useEffect, useRef } from "react";
import {
  MapContainer,
  TileLayer,
  Polyline,
  Marker,
  Popup,
  useMap,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

// ------- Icons (Leaflet) -------
const carIcon = new L.Icon({
  iconUrl: "https://cdn-icons-png.flaticon.com/512/744/744465.png",
  iconSize: [38, 38],
  iconAnchor: [19, 38],
});

const startIcon = new L.Icon({
  iconUrl: "https://cdn-icons-png.flaticon.com/512/854/854866.png",
  iconSize: [28, 28],
  iconAnchor: [14, 28],
});

const endIcon = new L.Icon({
  iconUrl: "https://cdn-icons-png.flaticon.com/512/854/854878.png",
  iconSize: [28, 28],
  iconAnchor: [14, 28],
});

// ------- Helper: recenter map when cameraFollow = true -------
const RecenterMap = ({ position, cameraFollow }) => {
  const map = useMap();
  useEffect(() => {
    if (cameraFollow && position) {
      map.panTo(position, { animate: true, duration: 0.4 });
    }
  }, [position, cameraFollow, map]);
  return null;
};

// ------- Haversine distance (km) -------
function haversineDistance(p1, p2) {
  if (!p1 || !p2) return 0;
  const R = 6371; // km
  const dLat = ((p2.lat - p1.lat) * Math.PI) / 180;
  const dLon = ((p2.lng - p1.lng) * Math.PI) / 180;
  const lat1 = (p1.lat * Math.PI) / 180;
  const lat2 = (p2.lat * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.sin(dLon / 2) ** 2 * Math.cos(lat1) * Math.cos(lat2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// ------- Main Component -------
export default function VehicleMap() {
  // route data from public/dummy-route.json (array of {lat, lng, timestamp})
  const [route, setRoute] = useState([]);
  const [progress, setProgress] = useState(0); // fractional index (0 .. length-1)
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedFactor, setSpeedFactor] = useState(1); // slider multiplier
  const [cameraFollow, setCameraFollow] = useState(true);
  const [speedHistory, setSpeedHistory] = useState([]); // records when integer index reached
  const rafRef = useRef(null);
  const lastFrameRef = useRef(null);
  const prevIntegerIndexRef = useRef(0);

  // load route
  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch("http://localhost:5000/api/route");
        const data = await res.json();
        // ensure objects have lat,lng,timestamp
        const formatted = data.map((p) => ({
          lat: p.lat ?? p.latitude,
          lng: p.lng ?? p.longitude,
          timestamp: p.timestamp ?? p.time ?? "",
        }));
        setRoute(formatted);
        setProgress(0);
        setSpeedHistory([]);
        prevIntegerIndexRef.current = 0;
      } catch (e) {
        console.error("Failed to load route:", e);
      }
    };
    load();
  }, []);

  // base speed: progress increment per millisecond (smaller = slower)
  // tuning note: with base = 0.0012, it will take ~833ms to move 1 index unit
  const BASE_PROGRESS_PER_MS = 0.0012;

  // animation loop using requestAnimationFrame with speedFactor multiplier
  useEffect(() => {
    if (!isPlaying || route.length < 2) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      lastFrameRef.current = null;
      return;
    }

    const step = (timestamp) => {
      if (!lastFrameRef.current) lastFrameRef.current = timestamp;
      const delta = timestamp - lastFrameRef.current; // ms
      const increment = delta * BASE_PROGRESS_PER_MS * speedFactor;
      setProgress((prev) => {
        const next = prev + increment;
        const maxIndex = route.length - 1;
        if (next >= maxIndex) {
          // stop at end
          cancelAnimationFrame(rafRef.current);
          lastFrameRef.current = null;
          rafRef.current = null;
          setIsPlaying(false);
          return maxIndex;
        }
        return next;
      });
      lastFrameRef.current = timestamp;
      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      lastFrameRef.current = null;
      rafRef.current = null;
    };
  }, [isPlaying, speedFactor, route]);

  // when progress crosses a new integer index, record speed history and other metrics
  useEffect(() => {
    if (!route.length) return;
    const intIndex = Math.floor(progress);
    if (intIndex !== prevIntegerIndexRef.current && intIndex > 0) {
      // compute speed between prev and current
      const prev = route[intIndex - 1];
      const curr = route[intIndex];
      const distKm = haversineDistance(prev, curr);
      const timeHours =
        (new Date(curr.timestamp) - new Date(prev.timestamp)) / (1000 * 60 * 60);
      const spd = timeHours > 0 ? distKm / timeHours : 0;
      setSpeedHistory((s) => [
        ...s,
        {
          index: intIndex,
          time: curr.timestamp ? new Date(curr.timestamp).toLocaleTimeString() : `${intIndex}`,
          speed: parseFloat(spd.toFixed(2)),
          lat: curr.lat,
          lng: curr.lng,
        },
      ]);
      prevIntegerIndexRef.current = intIndex;
    }
  }, [progress, route]);

  // computed values for UI
  const integerIndex = Math.min(Math.floor(progress), Math.max(0, route.length - 1));
  const nextIndex = Math.min(integerIndex + 1, Math.max(0, route.length - 1));
  const t = progress - integerIndex;

  // safe current position via linear interpolation
  const currentPos =
    route.length > 1
      ? {
        lat: route[integerIndex].lat + (route[nextIndex].lat - route[integerIndex].lat) * t,
        lng: route[integerIndex].lng + (route[nextIndex].lng - route[integerIndex].lng) * t,
      }
      : route[0] ?? null;

  // total distance covered so far (sum full segments up to integerIndex)
  const distanceCovered =
    route.length > 1
      ? route
        .slice(1, integerIndex + 1)
        .reduce((acc, _, i, arr) => acc + haversineDistance(route[i], route[i + 1]), 0)
      : 0;

  // instantaneous speed between current integer pair (approx)
  const instantaneousSpeed =
    integerIndex >= 1 && route[integerIndex] && route[integerIndex - 1]
      ? (() => {
        const prev = route[integerIndex - 1];
        const curr = route[integerIndex];
        const km = haversineDistance(prev, curr);
        const hrs = (new Date(curr.timestamp) - new Date(prev.timestamp)) / (1000 * 60 * 60);
        return hrs > 0 ? km / hrs : 0;
      })()
      : 0;

  // total trip distance and duration (summary)
  const totalTripDistance =
    route.length > 1
      ? route.slice(1).reduce((acc, _, i) => acc + haversineDistance(route[i], route[i + 1]), 0)
      : 0;
  const totalDurationMinutes =
    route.length > 1
      ? (new Date(route[route.length - 1].timestamp) - new Date(route[0].timestamp)) / 60000
      : 0;
  const averageSpeed =
    speedHistory.length > 0
      ? speedHistory.reduce((acc, s) => acc + s.speed, 0) / speedHistory.length
      : 0;

  // color segments based on speed thresholds for completed segments only
  const coloredSegments = [];
  for (let i = 1; i <= integerIndex; i++) {
    const p1 = route[i - 1];
    const p2 = route[i];
    const hrs = (new Date(p2.timestamp) - new Date(p1.timestamp)) / (1000 * 60 * 60);
    const segSpeed = hrs > 0 ? haversineDistance(p1, p2) / hrs : 0;
    let color = "green";
    if (segSpeed > 60) color = "red";
    else if (segSpeed > 30) color = "orange";
    coloredSegments.push({ coords: [[p1.lat, p1.lng], [p2.lat, p2.lng]], color });
  }

  // ===== Actions: play/pause/replay/download CSV =====
  const togglePlay = () => setIsPlaying((p) => !p);

  const replay = () => {
    // reset everything and start playing
    setProgress(0);
    prevIntegerIndexRef.current = 0;
    setSpeedHistory([]);
    setIsPlaying(true);
  };

  const reset = () => {
    setIsPlaying(false);
    setProgress(0);
    prevIntegerIndexRef.current = 0;
    setSpeedHistory([]);
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  // Generate CSV of speedHistory or of full route (choose route + speed if available)
  const downloadCSV = () => {
    // if speedHistory has data use that; otherwise export raw route
    const rows =
      speedHistory.length > 0
        ? speedHistory.map((s) => [s.index, s.time, s.lat, s.lng, s.speed])
        : route.map((r, idx) => [idx, r.timestamp || "", r.lat, r.lng, ""]);

    const header = ["index", "time", "lat", "lng", "speed_kmh"];
    const csvContent =
      header.join(",") +
      "\n" +
      rows.map((r) => r.map((v) => `"${v ?? ""}"`).join(",")).join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "route_export.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  // small guard UI while loading
  if (!route || route.length === 0) {
    return <div className="p-8 text-center text-gray-600">Loading route data...</div>;
  }

  // UI layout: map left, controls overlayed, analytics right
  return (
    <div className="flex flex-col md:flex-row h-screen w-full">
      {/* Map area */}
      <div className="w-full md:w-3/4 h-[70vh] md:h-screen relative bg-white">
        <MapContainer
          center={[route[0].lat, route[0].lng]}
          zoom={14}
          className="w-full h-full"
        >
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution="© OpenStreetMap contributors"
          />

          {/* uncompleted route = remaining blue line */}
          <Polyline
            positions={route.map((p) => [p.lat, p.lng])}
            pathOptions={{ color: "#cbd5e1", weight: 4 }} // light gray base
          />

          {/* colored completed segments */}
          {coloredSegments.map((seg, i) => (
            <Polyline key={i} positions={seg.coords} pathOptions={{ color: seg.color, weight: 5 }} />
          ))}

          {/* Start / End markers */}
          <Marker position={[route[0].lat, route[0].lng]} icon={startIcon}>
            <Popup>Start</Popup>
          </Marker>
          <Marker
            position={[route[route.length - 1].lat, route[route.length - 1].lng]}
            icon={endIcon}
          >
            <Popup>End</Popup>
          </Marker>

          {/* Car marker (animated) */}
          {currentPos && (
            <Marker position={[currentPos.lat, currentPos.lng]} icon={carIcon}>
              <Popup>
                <div className="text-sm">
                  <div>
                    <strong>Speed:</strong> {instantaneousSpeed ? instantaneousSpeed.toFixed(2) : "—"} km/h
                  </div>
                  <div>
                    <strong>Lat:</strong> {currentPos.lat.toFixed(6)}
                  </div>
                  <div>
                    <strong>Lng:</strong> {currentPos.lng.toFixed(6)}
                  </div>
                </div>
              </Popup>
            </Marker>
          )}

          <RecenterMap position={currentPos} cameraFollow={cameraFollow} />
        </MapContainer>

        {/* Controls overlay (bottom center) */}
        <div className="absolute bottom-6 left-1/2 transform -translate-x-1/2 z-[9999] bg-white/95 backdrop-blur-sm p-3 rounded-lg shadow-md flex items-center gap-3">
          <button
            onClick={togglePlay}
            className="px-4 py-2 rounded-md bg-blue-600 text-white hover:bg-blue-700"
          >
            {isPlaying ? "⏸ Pause" : "▶ Play"}
          </button>

          <button
            onClick={replay}
            className="px-3 py-2 rounded-md bg-green-600 text-white hover:bg-green-700"
          >
            ↺ Replay
          </button>

          <button
            onClick={reset}
            className="px-3 py-2 rounded-md bg-gray-600 text-white hover:bg-gray-700"
          >
            ⟲ Reset
          </button>

          <div className="flex items-center gap-2 px-2">
            <label className="text-sm text-gray-700">Speed</label>
            <input
              type="range"
              min="0.2"
              max="3"
              step="0.1"
              value={speedFactor}
              onChange={(e) => setSpeedFactor(Number(e.target.value))}
              className="w-40"
            />
            <span className="text-sm w-10 text-right">{speedFactor}x</span>
          </div>

          <label className="flex items-center gap-2 text-sm ml-2">
            <input
              type="checkbox"
              checked={cameraFollow}
              onChange={(e) => setCameraFollow(e.target.checked)}
              className="form-checkbox"
            />
            Follow
          </label>

          <button
            onClick={downloadCSV}
            className="px-3 py-2 rounded-md bg-indigo-600 text-white hover:bg-indigo-700"
          >
            ⤓ CSV
          </button>
        </div>
      </div>

      {/* Analytics panel */}
      <aside className="w-full md:w-1/4 bg-gray-50 p-6 border-t md:border-t-0 md:border-l border-gray-200 overflow-y-auto">
        <h2 className="text-lg font-semibold mb-3">📊 Vehicle Analytics</h2>

        <div className="text-sm text-gray-700 space-y-3">
          <div>
            <div className="font-medium text-gray-800">Progress</div>
            <div>{Math.floor(progress) + 1} / {route.length}</div>
            <div className="mt-1 h-2 bg-gray-200 rounded overflow-hidden">
              <div
                className="h-2 bg-blue-600"
                style={{ width: `${Math.min(100, (progress / (route.length - 1)) * 100)}%` }}
              />
            </div>
          </div>

          <div>
            <div className="font-medium text-gray-800">Coordinates</div>
            <div>{currentPos ? `${currentPos.lat.toFixed(6)}, ${currentPos.lng.toFixed(6)}` : "—"}</div>
          </div>

          <div>
            <div className="font-medium text-gray-800">Instant Speed</div>
            <div>{instantaneousSpeed ? instantaneousSpeed.toFixed(2) : "—"} km/h</div>
          </div>

          <div>
            <div className="font-medium text-gray-800">Distance Covered</div>
            <div>{distanceCovered.toFixed(2)} km</div>
          </div>

          <div>
            <div className="font-medium text-gray-800">Trip Summary</div>
            <div>Total Distance: {totalTripDistance.toFixed(2)} km</div>
            <div>Duration: {totalDurationMinutes ? totalDurationMinutes.toFixed(1) : "—"} mins</div>
            <div>Average Speed: {averageSpeed ? averageSpeed.toFixed(2) : "—"} km/h</div>
          </div>

          <div>
            <div className="font-medium text-gray-800">Recorded Speeds (samples)</div>
            <div className="text-xs text-gray-600 max-h-44 overflow-auto mt-2">
              {speedHistory.length === 0 ? (
                <div className="italic text-gray-500">No speed data yet (wait while playing)</div>
              ) : (
                <table className="w-full text-xs">
                  <thead>
                    <tr>
                      <th className="text-left pr-2">#</th>
                      <th className="text-left pr-2">Time</th>
                      <th className="text-left pr-2">Speed</th>
                    </tr>
                  </thead>
                  <tbody>
                    {speedHistory.slice(-20).reverse().map((s, idx) => (
                      <tr key={idx}>
                        <td className="pr-2">{s.index}</td>
                        <td className="pr-2">{s.time}</td>
                        <td>{s.speed} km/h</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
