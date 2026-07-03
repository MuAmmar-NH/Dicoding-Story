import "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";

let map;
export default function init() {
  map = L.map("map").setView([-2.5, 118], 5);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "&copy; OpenStreetMap",
  }).addTo(map);
}

export function addMarker(story) {
  if (!map || !story.lat || !story.lon) return;
  const m = L.marker([story.lat, story.lon]).addTo(map);
  m.bindPopup(
    `<b>${story.name}</b><br><small>${new Date(story.createdAt).toLocaleString()}</small><p>${story.description}</p><img src="${story.photoUrl}" width="150"/>`,
  );
}
