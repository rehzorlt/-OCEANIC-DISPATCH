// --- CONFIGURATION ---
const CONFIG = {
    start: [33.7292, -118.2620], // Port of Los Angeles
    end: [-36.8485, -185.2367],  // Port of Auckland (Corrected for map wrapping)
    updateIntervalMs: 5000,      // Check time every 5 seconds
    timeZone: 'America/Los_Angeles', // California Time

    // --- EXACT CLIENT SCHEDULE ---
    
    // START: Dec 13, 2025 at 07:00 AM PST
    // (7:00 AM PST + 8 hours = 15:00 UTC)
    startDateTime: new Date(Date.UTC(2025, 11, 12, 23, 12, 0)), 

    // END: Dec 18, 2025 at 5:39 PM PST
    // (5:39 PM = 17:39 military time)
    // (17:39 PST + 8 hours = 25:39 UTC, which is 01:39 AM on Dec 19th)
    endDateTime: new Date(Date.UTC(2025, 11, 19, 1, 39, 0))
};

// --- WAYPOINTS (Pacific Crossing Logic) ---
const WAYPOINTS = [
    [33.7292, -118.2620], // LA
    [33.0000, -125.0000],
    [25.0000, -145.0000],
    [15.0000, -165.0000], // Hawaii vicinity
    [0.0000,  -175.0000], // Equator
    [-15.0000, -178.0000],
    [-30.0000, -182.0000],
    [-36.8485, -185.2367] // Auckland
];

// --- INITIALIZE MAP (Satellite View) ---
const map = L.map('map', {
    zoomControl: false,
    worldCopyJump: true
}).setView([10, -160], 3);

// Layer 1: Satellite Imagery (Esri World Imagery)
L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
    attribution: 'Tiles &copy; Esri',
    maxZoom: 17
}).addTo(map);

// Layer 2: Labels (City names, borders overlay)
L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', {
    pane: 'shadowPane'
}).addTo(map);

L.control.zoom({ position: 'topright' }).addTo(map);

// --- ROUTE DRAWING ---
function generateRoute(waypoints, segments) {
    let route = [];
    for (let i = 0; i < waypoints.length - 1; i++) {
        let start = waypoints[i];
        let end = waypoints[i+1];
        for (let j = 0; j <= segments; j++) {
            let lat = start[0] + (end[0] - start[0]) * (j / segments);
            let lng = start[1] + (end[1] - start[1]) * (j / segments);
            route.push([lat, lng]);
        }
    }
    return route;
}

const fullRoute = generateRoute(WAYPOINTS, 400); 

const routeLine = L.polyline(fullRoute, {
    color: '#38bdf8', // Bright Cyan/Blue
    weight: 3,
    opacity: 0.8,
    dashArray: '5, 10'
}).addTo(map);

// --- SHIP ICON ---
const shipIcon = L.icon({
    iconUrl: 'https://cdn-icons-png.flaticon.com/512/870/870107.png',
    iconSize: [40, 40],
    iconAnchor: [20, 20],
    popupAnchor: [0, -20]
});

const marker = L.marker(CONFIG.start, { icon: shipIcon }).addTo(map);
marker.bindPopup("<b>Secure Cargo</b><br>ATM Unit #8842").openPopup();

// Force Map to show the entire route
map.fitBounds(routeLine.getBounds(), { padding: [50, 50] });


// --- TIME SIMULATION LOGIC ---
const totalSteps = fullRoute.length;
const statusText = document.getElementById('current-status-text');
const lastUpdated = document.getElementById('update-timer');
const timelineItems = document.querySelectorAll('.timeline li');

function formatDate(d) {
    return d.toLocaleString('en-US', { 
        month: 'short', day: 'numeric', 
        hour: 'numeric', minute: '2-digit', 
        timeZone: CONFIG.timeZone,
        timeZoneName: 'short'
    });
}

let simulationTimerId = null;

function updateSimulation() {
    const now = new Date(); // Current Real Time
    const start = CONFIG.startDateTime;
    const end = CONFIG.endDateTime;

    // 1. BEFORE START (Pre-Departure)
    if (now < start) {
        marker.setLatLng(CONFIG.start);
        statusText.innerText = "Scheduled for Departure";
        document.getElementById('eta-text').innerText = formatDate(end);
        
        const hoursUntil = Math.round((start - now) / (1000 * 60 * 60));
        lastUpdated.innerText = `Departs in approx ${hoursUntil} hours (${formatDate(start)})`;
        
        resetTimeline();
        return;
    }

    // 2. AFTER ARRIVAL
    if (now >= end) {
        marker.setLatLng(CONFIG.end);
        statusText.innerText = 'Arrived — Port of Auckland';
        document.getElementById('eta-text').innerText = "Delivered";
        timelineItems.forEach(item => item.classList.add('completed'));
        lastUpdated.innerText = "Shipment Complete";
        if (simulationTimerId) clearInterval(simulationTimerId);
        return;
    }

    // 3. IN TRANSIT
    const progress = (now - start) / (end - start);
    const progressPercent = progress * 100;
    
    const index = Math.floor(progress * (totalSteps - 1));
    const newCoords = fullRoute[index];
    marker.setLatLng(newCoords);

    updateStatusDisplay(progressPercent);
    document.getElementById('eta-text').innerText = formatDate(end);
    
    lastUpdated.innerText = "Live Satellite Tracking Active";
}

function updateStatusDisplay(percent) {
    let activeIndex = 0;
    if (percent > 2) { statusText.innerText = "Departed Port of LA"; activeIndex = 1; } 
    if (percent > 15) { statusText.innerText = "Pacific Ocean - Open Waters"; activeIndex = 2; }
    if (percent > 40) { statusText.innerText = "Crossing International Date Line"; activeIndex = 3; }
    if (percent > 70) { statusText.innerText = "South Pacific Transit"; activeIndex = 4; }
    if (percent > 90) { statusText.innerText = "Approaching New Zealand"; activeIndex = 5; }
    if (percent > 98) { statusText.innerText = "Docking at Waitematā Harbour"; activeIndex = 6; }

    timelineItems.forEach((item, index) => {
        item.classList.remove('active', 'completed');
        if (index < activeIndex) item.classList.add('completed');
        else if (index === activeIndex) item.classList.add('active');
    });
}

function resetTimeline() {
    timelineItems.forEach(item => item.classList.remove('active', 'completed'));
    timelineItems[0].classList.add('active');
}

// Start Loop
simulationTimerId = setInterval(updateSimulation, CONFIG.updateIntervalMs);

updateSimulation();
