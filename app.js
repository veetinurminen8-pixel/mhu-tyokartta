const t = window.mhuI18n.text;
const isEnglish = window.mhuI18n.language === "en";
const source = window.mhuJamsaContract;
if (!source || source.type !== "FeatureCollection" || !Array.isArray(source.features) || source.features.length === 0) {
  throw new Error("Väyläviraston Jämsän tieaineisto puuttuu tai on virheellinen.");
}

const contract = {
  id: "jamsa",
  name: t("Jämsän hoitourakka"),
  area: t("Jämsä · Keski-Suomi"),
  officialName: source.contract,
  code: source.contractCode,
  roads: [...new Set(source.features.map(feature => String(feature.properties.tie)))].sort((left, right) => Number(left) - Number(right))
};
const earthRadius = 6378137;
const projectedWorldWidth = 2 * Math.PI * earthRadius;
function projectMercator(lng, lat) {
  return {
    x: earthRadius * lng * Math.PI / 180,
    y: earthRadius * Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360))
  };
}
function geometryLengthMeters(geometry) {
  const lines = geometry.type === "MultiLineString" ? geometry.coordinates : [geometry.coordinates];
  let total = 0;
  for (const line of lines) {
    for (let index = 1; index < line.length; index += 1) {
      const start = projectMercator(line[index - 1][0], line[index - 1][1]);
      const end = projectMercator(line[index][0], line[index][1]);
      total += Math.hypot(end.x - start.x, end.y - start.y);
    }
  }
  return total;
}
const indexedFeatures = source.features.map(feature => {
  const bounds = { minLng: Infinity, minLat: Infinity, maxLng: -Infinity, maxLat: -Infinity };
  function collectBounds(coordinates) {
    if (Array.isArray(coordinates) && typeof coordinates[0] === "number") {
      bounds.minLng = Math.min(bounds.minLng, coordinates[0]);
      bounds.maxLng = Math.max(bounds.maxLng, coordinates[0]);
      bounds.minLat = Math.min(bounds.minLat, coordinates[1]);
      bounds.maxLat = Math.max(bounds.maxLat, coordinates[1]);
      return;
    }
    if (Array.isArray(coordinates)) coordinates.forEach(collectBounds);
  }
  collectBounds(feature.geometry.coordinates);
  return {
    feature,
    roadId: String(feature.properties.tie),
    totalLength: geometryLengthMeters(feature.geometry),
    minX: earthRadius * bounds.minLng * Math.PI / 180,
    maxX: earthRadius * bounds.maxLng * Math.PI / 180,
    minY: earthRadius * Math.log(Math.tan(Math.PI / 4 + bounds.minLat * Math.PI / 360)),
    maxY: earthRadius * Math.log(Math.tan(Math.PI / 4 + bounds.maxLat * Math.PI / 360))
  };
});
const roadsById = new Map(contract.roads.map(road => [road, indexedFeatures.filter(indexed => indexed.roadId === road)]));
const roadLabel = tie => Number(tie) === 9 ? (isEnglish ? "Main road 9" : "Valtatie 9") : `${isEnglish ? "Road" : "Tie"} ${tie}`;
const taskSideLabel = side => side === "right" ? t("Oikea") : side === "left" ? t("Vasen") : "";
const roadFeatureGroups = new Map();
const signImageFiles = {
  A1: "A1.1.svg",
  "A1.1": "A1.1.svg",
  "A1.2": "A1.2.svg",
  A10: "A10.svg",
  A11: "A11.svg",
  A12: "A12.svg",
  A15: "A15.svg",
  A17: "A17.svg",
  "A20.1": "A20.1.svg",
  "A20.2": "A20.2.svg",
  "A20.3": "A20.3.svg",
  A21: "A21.svg",
  A23: "A23.svg",
  B5: "B5.svg",
  B6: "B6.svg",
  B7: "B7.svg",
  C1: "C1.svg",
  C32: "C32.svg",
  C37: "C37.svg",
  D1: "D1.1.svg",
  "D1.1": "D1.1.svg",
  "D1.2": "D1.2.svg",
  "D1.3": "D1.3.svg",
  E1: "E1.svg",
  E2: "E2.svg"
};
const signImageBaseUrl = "https://raw.githubusercontent.com/finnishtransportagency/liikennemerkit/35be7a6593e70c8ed5f4e3ef54372d69a3fef558/collections/new_signs/svg/";
const invasiveSpeciesImageUrl = "invasive-species-icon.png?v=transparent2";
const taskTypes = {
  sign: { label: "Liikennemerkki", icon: "⚠", className: "" },
  "guardrail-damage": { label: "Kaidevaurio", icon: "!", className: "guardrail-damage-task" },
  "pavement-damage": { label: "Päällystevaurio", icon: "▱", className: "pavement-damage-task" },
  "road-settlement": { label: "Tien painuma / sortuma", icon: "⚠", className: "road-settlement-task" },
  culvert: { label: "Rumpuhavainto", icon: "⊙", className: "culvert-task" },
  "rest-area": { label: "Pysäkki / levähdysalue", icon: "▣", className: "rest-area-task" },
  "hazardous-tree": { label: "Vaarallinen puu", icon: "♣", className: "hazardous-tree-task" },
  roadwork: { label: "Tietyö", icon: "⚠", className: "roadwork-task" },
  "oil-gravel": { label: "Paikkaustarve", icon: "Ö", className: "oil-task" },
  "invasive-species": { label: "Vieraslajihavainto", icon: "🌿", className: "invasive-species-task" },
  other: { label: "Muu työ", icon: "✳", className: "other-task" }
};
const removedTaskTypeLabels = {
  road: "Tien kunnossapito",
  drainage: "Kuivatusongelma",
  "roadside-marker": "Reunapaalu / aurausviitta",
  cleanup: "Tienvarren siivous",
  "sight-obstruction": "Näkemäeste",
  "shoulder-slope": "Piennar- tai luiskaongelma",
  "winter-maintenance": "Talvihoito",
  lighting: "Tievalaistus"
};
const taskTypeImages = {
  "pavement-damage": { src: "pavement-damage-icon.png?v=generated-pothole", alt: "Päällysteen kuoppa" },
  "hazardous-tree": { src: "hazardous-tree-icon.png", alt: "Kaatunut puu ja kanto" },
  culvert: { src: "culvert-icon.svg?v=straight-blue-striped-pipe", alt: "Musta ja sinisellä raidalla merkitty rumpuputki" },
  "road-settlement": { src: "road-settlement-icon.png", alt: "Painunut ja haljennut tie" },
  "rest-area": { src: "rest-area-icon.png?v=generated-bus-shelter", alt: "Pysäkkikatos" },
  "guardrail-damage": { src: "guardrail-damage-icon.png", alt: "Tienkaide ja punainen rasti" }
};
Object.values(taskTypes).forEach(type => { type.label = t(type.label); });
Object.keys(removedTaskTypeLabels).forEach(type => { removedTaskTypeLabels[type] = t(removedTaskTypeLabels[type]); });
Object.values(taskTypeImages).forEach(image => { image.alt = t(image.alt); });
const isPublicDemo = new URLSearchParams(window.location.search).get("demo") === "1";
const demoLifetimeMs = 24 * 60 * 60 * 1000;
const storageSuffix = isPublicDemo ? "-public-demo" : "";
const storageKey = `mhu-tyokartta-jamsa-v2${storageSuffix}`;
const visibleTypesStorageKey = `mhu-tyokartta-visible-types-v1${storageSuffix}`;
const taskTypesText = ["A15 – suojatien ennakkovaroitus", "A20.1 – hirvi", "C32 – nopeusrajoitus", "E1 – suojatie"];
const seedTasks = [
  { id: "jamsa-01", contract: contract.id, type: "sign", sign: taskTypesText[0], road: "56", lat: 61.8508, lng: 25.1753, location: "Jämsä · keskusta", description: "Suojatien ennakkovaroitusmerkki on haalistunut. Uusitaan merkki ja tarkistetaan kiinnitys.", date: "Tänään, 09.42" },
  { id: "jamsa-02", contract: contract.id, type: "road-settlement", road: "6040", lat: 61.9181, lng: 25.1686, location: "Jämsä · pohjoinen", description: "Tarkistetaan tien reunan painuma ja korjataan vaurioitunut kohta.", date: "Tänään, 08.15" },
  { id: "jamsa-03", contract: contract.id, type: "sign", sign: taskTypesText[2], road: "9", lat: 61.8186, lng: 25.0204, location: "Jämsän länsiosa", description: "Nopeusrajoitusmerkki on kääntynyt vinoon. Oikaistaan pylväs.", date: "Eilen, 15.30" }
];
function displayTaskField(task, field) {
  const original = seedTasks.find(seed => seed.id === task.id);
  return original && task[field] === original[field] ? t(task[field]) : task[field];
}
function displayTaskDate(value) {
  if (!value) return t("Juuri lisätty");
  return isEnglish ? value.replace(/^Tänään, /, "Today, ").replace(/^Eilen, /, "Yesterday, ") : value;
}
function formDescription(task) {
  const value = document.querySelector("#work-description").value.trim();
  return task && value === displayTaskField(task, "description") ? task.description : value;
}

const contractSelect = document.querySelector("#contract-select");
const taskList = document.querySelector("#task-list");
const emptyState = document.querySelector("#empty-state");
const mapCanvas = document.querySelector("#map-canvas");
const modalBackdrop = document.querySelector("#modal-backdrop");
const photoLightbox = document.querySelector("#photo-lightbox");
const photoLightboxImage = document.querySelector("#photo-lightbox-image");
const form = document.querySelector("#work-form");
const typeSelect = document.querySelector("#work-type");
const signSelect = document.querySelector("#sign-id");
const signSearchQuery = document.querySelector("#sign-search-query");
const signSearchStatus = document.querySelector("#sign-search-status");
const roadSelect = document.querySelector("#work-road");
const sideSelect = document.querySelector("#work-side");
const locationDisplay = document.querySelector("#work-location-display");
const locationPrimary = document.querySelector("#work-location-primary");
const locationSecondary = document.querySelector("#work-location-secondary");
const photoInput = document.querySelector("#work-photo");
const formError = document.querySelector("#form-error");
const toast = document.querySelector("#toast");

let currentTasks = loadTasks();
let photoData = "";
let editingTaskId = null;
let pickingLocation = false;
let pickedPosition = null;
let draftMarker = null;
let toastTimer;
let visibleTaskTypes = loadVisibleTaskTypes();

const map = L.map("leaflet-map", {
  zoomControl: false,
  attributionControl: false,
  preferCanvas: true,
  trackResize: false,
  minZoom: 7,
  maxZoom: 19
}).setView([61.86, 25.2], 10);

function invalidateMapSize() {
  const center = map.getCenter();
  const zoom = map.getZoom();
  requestAnimationFrame(() => requestAnimationFrame(() => {
    map.invalidateSize({ pan: false });
    map.setView(center, zoom, { animate: false });
  }));
}

window.addEventListener("resize", invalidateMapSize);

function updateTaskMarkerScale() {
  mapCanvas.classList.toggle("task-markers-compact", map.getZoom() <= 8);
}
map.on("zoomend", updateTaskMarkerScale);
updateTaskMarkerScale();

const tileThemes = {
  osm: {
    url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a>',
    provider: ""
  },
  basemap: {
    url: "https://tile.openstreetmap.de/{z}/{x}/{y}.png",
    attribution: '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a>',
    provider: '<a href="https://tile.openstreetmap.de/" target="_blank" rel="noreferrer">tiles © openstreetmap.de</a>'
  }
};
let activeTileLayer;

function setMapTheme(themeId) {
  const theme = tileThemes[themeId];
  if (!theme) throw new Error(`Tuntematon karttateema: ${themeId}`);
  if (activeTileLayer) map.removeLayer(activeTileLayer);
  activeTileLayer = L.tileLayer(theme.url, { maxZoom: 19 }).addTo(map);
  mapCanvas.classList.toggle("basemap-theme", themeId === "basemap");
  document.querySelector("#basemap-attribution").outerHTML = theme.attribution.replace("<a ", '<a id="basemap-attribution" ');
  const providerCredit = document.querySelector("#basemap-provider-credit");
  providerCredit.innerHTML = theme.provider;
  providerCredit.hidden = !theme.provider;
  document.querySelectorAll(".map-theme-button").forEach(button => {
    const isActive = button.dataset.mapTheme === themeId;
    button.classList.toggle("active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });
}

setMapTheme("osm");

// Tieluokan väritys mukailee Väyläviraston Suomen väylät -karttapalvelua:
// valtatiet magenta, seutu- ja yhdystiet violetti, pidemmän numeroinnin yhdystiet oranssi.
// Ramppien/liittymien numerot (+70000 tien perusnumeroon) perivät perustien värin.
function roadClassColor(tie) {
  let roadNumber = Number(tie);
  if (!Number.isFinite(roadNumber)) return "#8a0fa6";
  while (roadNumber >= 70000) roadNumber -= 70000;
  if (roadNumber < 100) return "#e600a9";
  if (roadNumber < 10000) return "#8a0fa6";
  return "#ff6e26";
}

const roadColorThemeStorageKey = `mhu-tyokartta-tie-varitreema-v1${storageSuffix}`;
const roadColorThemes = {
  class: feature => roadClassColor(feature?.properties?.tie),
  mono: () => "#b9633e"
};

const roadsLayer = L.geoJSON(source, {
  interactive: false,
  style: feature => ({
    color: roadColorThemes.class(feature),
    weight: 4,
    opacity: 0.88,
    lineCap: "round",
    lineJoin: "round"
  })
}).addTo(map);

function setRoadColorTheme(themeId) {
  const colorFn = roadColorThemes[themeId];
  if (!colorFn) throw new Error(`Tuntematon tien väriteema: ${themeId}`);
  roadsLayer.setStyle(feature => ({
    color: colorFn(feature),
    weight: 4,
    opacity: 0.88,
    lineCap: "round",
    lineJoin: "round"
  }));
  document.querySelectorAll(".map-road-theme-button").forEach(button => {
    const isActive = button.dataset.roadTheme === themeId;
    button.classList.toggle("active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });
  document.querySelector("#map-legend-class").hidden = themeId !== "class";
  document.querySelector("#map-legend-mono").hidden = themeId !== "mono";
  localStorage.setItem(roadColorThemeStorageKey, themeId);
}

setRoadColorTheme(localStorage.getItem(roadColorThemeStorageKey) === "mono" ? "mono" : "class");

const markersLayer = L.layerGroup().addTo(map);
const currentLocationLayer = L.layerGroup().addTo(map);
const draftIcon = L.divIcon({
  className: "task-map-icon",
  html: '<span class="marker-shape draft-shape"><span>+</span></span>',
  iconSize: [33, 39],
  iconAnchor: [16, 33]
});

function expireDemoTasks(tasks, now = Date.now()) {
  let changed = false;
  const remaining = [];
  for (const task of tasks) {
    if (task.demoExpiresAt === undefined) {
      remaining.push(task);
    } else {
      if (!Number.isFinite(task.demoExpiresAt)) throw new Error("Demotyön vanhenemisaika on virheellinen.");
      if (task.demoExpiresAt > now) {
        remaining.push(task);
      } else {
        changed = true;
        const original = seedTasks.find(seed => seed.id === task.id);
        if (original) remaining.push({ ...original });
      }
    }
  }
  return { tasks: remaining, changed };
}

function loadTasks() {
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved === null) return seedTasks.map(task => ({ ...task }));
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed) || parsed.some(task => !task || typeof task.id !== "string" || task.contract !== contract.id)) {
      throw new Error("Tallennettujen Jämsän töiden muoto ei kelpaa.");
    }

    const correctedSigns = new Map([
      ["A1 – mutka", "A1.1 – mutka"],
      ["A10 – liikennevalot", "A23 – liikennevalot"],
      ["A17 – suojatien ennakkovaroitus", "A15 – suojatien ennakkovaroitus"],
      ["A21 – hirvieläimiä", "A20.1 – hirvi"],
      ["B7 – etuajo-oikeutettu tie", "B7 – väistämisvelvollisuus pyöräilijän tienylityspaikassa"],
      ["D1 – pakollinen ajosuunta", "D1.1 – pakollinen ajosuunta"]
    ]);
    let migrated = false;
    const tasks = parsed.map(task => {
      if (task.type === "roadwork" && task.sign !== "A11 – tietyö") {
        migrated = true;
        return { ...task, sign: "A11 – tietyö" };
      }
      const correctedSign = task.type === "sign" ? correctedSigns.get(task.sign) : undefined;
      if (!correctedSign) return task;
      migrated = true;
      return { ...task, sign: correctedSign };
    });
    let result = tasks;
    if (isPublicDemo) {
      const expired = expireDemoTasks(tasks);
      result = expired.tasks;
      migrated = migrated || expired.changed;
    }
    if (migrated) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(result));
      } catch (error) {
        console.error("Töiden muutosten tallentaminen epäonnistui.", error);
        window.setTimeout(() => showToast("Töiden muutoksia ei voitu tallentaa selaimeen."), 0);
      }
    }
    return result;
  } catch (error) {
    console.error("Tallennettujen töiden lukeminen epäonnistui.", error);
    window.setTimeout(() => showToast("Tallennettuja töitä ei voitu lukea. Käytössä ovat esimerkkitiedot."), 0);
    return seedTasks.map(task => ({ ...task }));
  }
}

function loadVisibleTaskTypes() {
  try {
    const saved = localStorage.getItem(visibleTypesStorageKey);
    if (saved === null) return new Set(Object.keys(taskTypes));
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed) || parsed.some(type => typeof type !== "string")) {
      throw new Error("Tallennettu karttasuodatin ei ole kelvollinen.");
    }
    return new Set(parsed.filter(type => Object.hasOwn(taskTypes, type)));
  } catch (error) {
    console.error("Karttasuodattimen lataaminen epäonnistui.", error);
    window.setTimeout(() => showToast("Karttasuodattimen asetuksia ei voitu lukea."), 0);
    return new Set(Object.keys(taskTypes));
  }
}

function renderMapTypeFilters() {
  const filterList = document.querySelector("#map-filter-list");
  filterList.innerHTML = Object.entries(taskTypes).map(([type, meta]) => `
    <label class="map-filter-option">
      <input type="checkbox" value="${escapeHtml(type)}" ${visibleTaskTypes.has(type) ? "checked" : ""}>
      <span>${escapeHtml(meta.label)}</span>
    </label>
  `).join("");
  updateMapFilterSummary();
}

function updateMapFilterSummary() {
  const total = Object.keys(taskTypes).length;
  const visibleCount = visibleTaskTypes.size;
  const summary = document.querySelector("#map-filter-summary");
  summary.textContent = visibleCount === total
    ? t("Näytä kaikki työtyypit")
    : visibleCount === 0
      ? t("Työtyypit piilotettu")
      : isEnglish ? `Showing ${visibleCount} / ${total} task types` : `Näytetään ${visibleCount} / ${total} työtyyppiä`;
  const selectAll = document.querySelector("#map-filter-all");
  selectAll.checked = visibleCount === total;
  selectAll.indeterminate = visibleCount > 0 && visibleCount < total;
}

function saveVisibleTaskTypes() {
  try {
    localStorage.setItem(visibleTypesStorageKey, JSON.stringify([...visibleTaskTypes]));
    return true;
  } catch (error) {
    console.error("Karttasuodattimen tallentaminen epäonnistui.", error);
    showToast("Suodatin muuttui, mutta asetusta ei voitu tallentaa.");
    return false;
  }
}

function saveTasks() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(currentTasks));
    document.querySelector(".sync-status span:last-child").textContent = t("Tiedot tallessa");
    document.querySelector(".status-dot").style.background = "#4da878";
    return true;
  } catch (error) {
    console.error("Töiden tallentaminen epäonnistui.", error);
    document.querySelector(".sync-status span:last-child").textContent = t("Tallennus ei onnistunut");
    document.querySelector(".status-dot").style.background = "#c07848";
    showToast("Tallennus epäonnistui. Tarkista selaimen tallennustila.");
    return false;
  }
}

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

const roadDisplay = document.querySelector("#work-road-display");

function setRoadDisplay(roadId) {
  roadSelect.value = roadId ? String(roadId) : "";
  roadDisplay.textContent = roadId ? roadLabel(roadId) : t("Tieosuus täyttyy automaattisesti sijainnin valinnasta");
  roadDisplay.classList.toggle("placeholder", !roadId);
}

function setLocationDisplay(roadId, roadAddress, latlng) {
  const addressText = formatRoadAddress(roadAddress);
  locationPrimary.textContent = [roadId ? roadLabel(roadId) : "", addressText].filter(Boolean).join(" · ") || t("Sijainti valittu");
  locationSecondary.textContent = latlng ? formatCoordinates(latlng) : "";
  locationDisplay.classList.remove("placeholder");
}

function resetLocationDisplay() {
  locationPrimary.textContent = t("Valitse sijainti kartalta");
  locationSecondary.textContent = "";
  locationDisplay.classList.add("placeholder");
}

function formatCoordinates(latlng) {
  return `${latlng.lat.toFixed(5)}, ${latlng.lng.toFixed(5)}`;
}

function roadAddressAtProgress(indexedFeature, progressLength) {
  const props = indexedFeature.feature.properties;
  if (!Number.isFinite(props.aosa) || !Number.isFinite(props.aet)) return null;
  const totalLength = indexedFeature.totalLength;
  const ratio = totalLength > 0 ? Math.max(0, Math.min(1, progressLength / totalLength)) : 0;
  if (!Number.isFinite(props.losa) || !Number.isFinite(props.let) || props.losa === props.aosa) {
    const etaisyys = Math.round(props.aet + ((props.let ?? props.aet) - props.aet) * ratio);
    return { osa: props.aosa, etaisyys };
  }
  // Segmentti kattaa useamman tieosan eikä niiden tarkkaa rajakohtaa tunneta aineistosta,
  // joten annetaan arvioitu väli varman mutta mahdollisesti väärän yksittäisarvon sijaan.
  return {
    osaFrom: props.aosa,
    osaTo: props.losa,
    etaisyysFrom: Math.round(props.aet),
    etaisyysTo: Math.round(props.let),
    approximate: true
  };
}

function formatRoadAddress(roadAddress) {
  if (!roadAddress) return "";
  if (Number.isFinite(roadAddress.osa) && Number.isFinite(roadAddress.etaisyys)) {
    return isEnglish ? `section ${roadAddress.osa} · distance ${roadAddress.etaisyys} m` : `tieosa ${roadAddress.osa} · etäisyys ${roadAddress.etaisyys} m`;
  }
  if (Number.isFinite(roadAddress.osaFrom) && Number.isFinite(roadAddress.osaTo)) {
    // Aineistossa tämä tien osuus on tallennettu yhtenä useita tieosia kattavana
    // geometriana, joten tarkkaa tieosan ja etäisyyden rajakohtaa ei tunneta.
    // Näytetään rehellisesti, ettei tarkkaa sijaintia tiedetä, sen sijaan että
    // arvattaisiin mahdollisesti väärä yksittäisarvo.
    return isEnglish ? `exact section unknown (sections ${roadAddress.osaFrom}–${roadAddress.osaTo})` : `tarkka tieosa ei tiedossa (tieosat ${roadAddress.osaFrom}–${roadAddress.osaTo})`;
  }
  return "";
}

function taskRoadAddressText(task) {
  if (!Number.isFinite(task.lat) || !Number.isFinite(task.lng)) return "";
  const snapped = nearestPointOnRoad(L.latLng(task.lat, task.lng), task.road);
  return snapped ? formatRoadAddress(snapped.roadAddress) : "";
}

function nearestPointOnRoad(latlng, roadId) {
  const features = roadId === null ? indexedFeatures : roadsById.get(String(roadId)) || [];
  if (features.length === 0) return null;

  const target = projectMercator(latlng.lng, latlng.lat);
  const targetX = target.x;
  const targetY = target.y;
  const candidates = features.map(feature => {
    const dx = targetX < feature.minX ? feature.minX - targetX : targetX > feature.maxX ? targetX - feature.maxX : 0;
    const dy = targetY < feature.minY ? feature.minY - targetY : targetY > feature.maxY ? targetY - feature.maxY : 0;
    return { ...feature, lowerBound: Math.hypot(dx, dy) };
  }).sort((left, right) => left.lowerBound - right.lowerBound);

  let nearestPoint = null;
  let nearestDistanceMeters = Number.POSITIVE_INFINITY;
  let nearestRoadId = null;
  let nearestFeature = null;
  let nearestProgressLength = 0;
  for (const candidate of candidates) {
    if (candidate.lowerBound > nearestDistanceMeters) break;
    const feature = candidate.feature;
    const lines = feature.geometry.type === "MultiLineString"
      ? feature.geometry.coordinates
      : [feature.geometry.coordinates];
    let runningLength = 0;
    for (const line of lines) {
      for (let index = 1; index < line.length; index += 1) {
        const startLngLat = line[index - 1];
        const endLngLat = line[index];
        const start = projectMercator(startLngLat[0], startLngLat[1]);
        const end = projectMercator(endLngLat[0], endLngLat[1]);
        const dx = end.x - start.x;
        const dy = end.y - start.y;
        const segmentLength = Math.hypot(dx, dy);
        const denominator = dx * dx + dy * dy;
        const ratio = denominator === 0 ? 0 : Math.max(0, Math.min(1, ((targetX - start.x) * dx + (targetY - start.y) * dy) / denominator));
        const pointX = start.x + ratio * dx;
        const pointY = start.y + ratio * dy;
        const distance = Math.hypot(pointX - targetX, pointY - targetY);
        if (distance < nearestDistanceMeters) {
          nearestDistanceMeters = distance;
          nearestRoadId = candidate.roadId;
          nearestFeature = candidate;
          nearestProgressLength = runningLength + ratio * segmentLength;
          const lng = pointX / earthRadius * 180 / Math.PI;
          const lat = (2 * Math.atan(Math.exp(pointY / earthRadius)) - Math.PI / 2) * 180 / Math.PI;
          nearestPoint = L.latLng(lat, lng);
        }
        runningLength += segmentLength;
      }
    }
  }
  return nearestPoint ? {
    latlng: nearestPoint,
    roadId: nearestRoadId,
    distance: nearestDistanceMeters * 256 * 2 ** map.getZoom() / projectedWorldWidth,
    roadAddress: nearestFeature ? roadAddressAtProgress(nearestFeature, nearestProgressLength) : null
  } : null;
}

function taskIcon(task) {
  const isSign = task.type === "sign";
  const glyph = isSign ? "!" : task.type === "oil-gravel" ? "Ö" : task.type === "invasive-species" ? "V" : taskTypes[task.type]?.icon || "•";
  const label = taskTypes[task.type]?.label || removedTaskTypeLabels[task.type] || taskTypes.other.label;
  const markerClass = task.type === "invasive-species" ? " invasive-species-marker" : "";
  if (task.type === "invasive-species") {
    return L.divIcon({
      className: "task-map-icon invasive-species-map-icon",
      html: `<img src="${invasiveSpeciesImageUrl}" alt="${t("Vieraslajivaroitusmerkki")}">`,
      iconSize: [44, 44],
      iconAnchor: [22, 22],
      tooltipAnchor: [0, -22],
      alt: `${label}: ${task.location}`
    });
  }
  if (task.type === "oil-gravel") {
    return L.divIcon({
      className: "task-map-icon patching-need-map-icon",
      html: `<img src="patching-need-icon.svg" alt="${t("Kuoppa asfaltissa")}">`,
      iconSize: [44, 44],
      iconAnchor: [22, 22],
      tooltipAnchor: [0, -22],
      alt: `${label}: ${task.location}`
    });
  }
  if (task.type === "roadwork") {
    return L.divIcon({
      className: "task-map-icon roadwork-map-icon",
      html: `<span class="roadwork-sign-icon"><img src="${signImageBaseUrl}${signImageFiles.A11}" alt="${t("A11 – Tietyö")}"><span class="roadwork-alert" aria-hidden="true">!</span></span>`,
      iconSize: [44, 44],
      iconAnchor: [22, 22],
      tooltipAnchor: [0, -22],
      alt: `${label}: ${task.location}`
    });
  }
  if (task.type === "hazardous-tree") {
    return L.divIcon({
      className: "task-map-icon roadwork-map-icon",
      html: `<span class="roadwork-sign-icon"><img src="${taskTypeImages[task.type].src}" alt="${taskTypeImages[task.type].alt}"><span class="roadwork-alert" aria-hidden="true">!</span></span>`,
      iconSize: [44, 44],
      iconAnchor: [22, 22],
      tooltipAnchor: [0, -22],
      alt: `${label}: ${task.location}`
    });
  }
  if (taskTypeImages[task.type]) {
    const image = taskTypeImages[task.type];
    return L.divIcon({
      className: `task-map-icon task-type-image-map-icon ${task.type}-map-icon`,
      html: `<img src="${image.src}" alt="${image.alt}">`,
      iconSize: [44, 44],
      iconAnchor: [22, 22],
      tooltipAnchor: [0, -22],
      alt: `${label}: ${task.location}`
    });
  }
  const signCode = task.sign?.match(/^([A-E]\d+(?:\.\d+)?)/i)?.[1]?.toUpperCase();
  const signImageFile = signCode ? signImageFiles[signCode] : null;
  if (isSign && signImageFile) {
    const signShapeClass = signCode?.startsWith("A") || signCode === "B5"
      ? " triangular-sign-marker"
      : ["E1", "E2"].includes(signCode)
        ? " square-sign-marker"
        : "";
    return L.divIcon({
      className: "task-map-icon sign-map-icon",
      html: `<span class="traffic-sign-marker${signShapeClass}"><img src="${signImageBaseUrl}${signImageFile}" alt="${escapeHtml(t(task.sign))}"></span>`,
      iconSize: [44, 44],
      iconAnchor: [22, 22],
      tooltipAnchor: [0, -22],
      alt: `${label}: ${task.sign} · ${task.location}`
    });
  }
  return L.divIcon({
    className: "task-map-icon",
    html: `<span class="marker-shape${isSign ? "" : " non-sign-marker"}${markerClass}"><span>${glyph}</span></span>`,
    iconSize: [33, 39],
    iconAnchor: [16, 33],
    tooltipAnchor: [0, -32],
    alt: `${label}: ${task.location}`
  });
}

function renderMapMarkers() {
  markersLayer.clearLayers();
  for (const task of tasksForContract().filter(task => visibleTaskTypes.has(task.type) || (!Object.hasOwn(taskTypes, task.type) && visibleTaskTypes.has("other")))) {
    if (!Number.isFinite(task.lat) || !Number.isFinite(task.lng)) continue;
    const marker = L.marker([task.lat, task.lng], {
      icon: taskIcon(task)
    }).addTo(markersLayer);
    const meta = taskTypes[task.type] || { ...taskTypes.other, label: removedTaskTypeLabels[task.type] || taskTypes.other.label };
    const sign = task.sign ? `<span class="task-map-popup-sign">${escapeHtml(t(task.sign))}</span>` : "";
    const invasiveSpeciesCredit = task.type === "invasive-species"
      ? `<a class="task-map-popup-sign-credit" href="https://vieraslajit.fi/lajit/MX.38950" target="_blank" rel="noreferrer">${t("Kuvake: Vieraslajit.fi")}</a>`
      : "";
    const signCode = task.type === "roadwork" ? "A11" : task.sign?.match(/^([A-E]\d+(?:\.\d+)?)/i)?.[1]?.toUpperCase();
    const signImageFile = signCode ? signImageFiles[signCode] : null;
    const signImage = signImageFile
      ? task.type === "roadwork"
        ? `<span class="roadwork-sign-icon popup-roadwork-sign"><img class="task-map-popup-sign-image" src="${signImageBaseUrl}${signImageFile}" alt="${t("A11 – Tietyö")}"><span class="roadwork-alert" aria-hidden="true">!</span></span>`
        : `<img class="task-map-popup-sign-image" src="${signImageBaseUrl}${signImageFile}" alt="${escapeHtml(t(task.sign))}">`
      : "";
    const typeImage = taskTypeImages[task.type];
    const taskTypeImage = typeImage
      ? `<img class="task-map-popup-sign-image task-type-popup-image" src="${typeImage.src}" alt="${typeImage.alt}">`
      : "";
    const signImageCredit = signImageFile
      ? `<a class="task-map-popup-sign-credit" href="https://github.com/finnishtransportagency/liikennemerkit" target="_blank" rel="noreferrer">${t("Kuva: Väylävirasto · CC0")}</a>`
      : "";
    const sideLabel = taskSideLabel(task.side);
    const side = sideLabel ? `<span class="task-map-popup-side">${t("Tien puoli")}: ${sideLabel}</span>` : "";
    const description = task.description ? `<p>${escapeHtml(displayTaskField(task, "description"))}</p>` : "";
    const photo = task.photo ? `<button class="photo-open-button task-map-popup-photo-button" type="button" data-photo-task="${escapeHtml(task.id)}" aria-label="${t("Avaa työkohteen kuva suurena")}"><img class="task-map-popup-photo" src="${escapeHtml(task.photo)}" alt="${t("Kuva työkohteesta")}"></button>` : "";
    marker.bindPopup(`
      <div class="task-map-popup">
        <span class="task-map-popup-type">${escapeHtml(meta.label)}</span>
        ${invasiveSpeciesCredit}
        ${sign}
        ${signImage}
        ${taskTypeImage}
        ${signImageCredit}
        ${side}
        ${description}
        <span class="task-map-popup-location">${escapeHtml([roadLabel(task.road), taskRoadAddressText(task)].filter(Boolean).join(" · "))}<span class="task-map-popup-location-secondary">${escapeHtml(displayTaskField(task, "location"))}</span></span>
        ${photo}
        <div class="task-map-popup-actions">
          <button class="task-map-popup-edit" type="button" data-map-edit="${escapeHtml(task.id)}">${t("Muokkaa")}</button>
          <button class="task-map-popup-complete" type="button" data-map-complete="${escapeHtml(task.id)}">${t("✓ Kuittaa valmiiksi")}</button>
        </div>
      </div>
    `, { autoPan: false });
    marker.on("mousedown", event => event.originalEvent?.preventDefault());
    marker.on("click", event => event.originalEvent?.preventDefault());
  }
}

function renderMap() {
  document.querySelector("#map-contract-name").textContent = `${contract.name} · ${contract.area}`;
  document.querySelector("#contract-roads").textContent = `${contract.officialName} · ${isEnglish ? "contract code" : "urakkakoodi"} ${contract.code}`;
  document.querySelector("#contract-area").textContent = contract.area;
  document.querySelector("#contract-count").textContent = String(tasksForContract().length);
  renderMapMarkers();
}

function tasksForContract() {
  return currentTasks.filter(task => task.contract === contract.id);
}

function renderTasks() {
  const tasks = tasksForContract();
  document.querySelector("#task-count-badge").textContent = String(tasks.length);
  document.querySelector("#contract-count").textContent = String(tasks.length);
  taskList.innerHTML = tasks.map(task => {
    const meta = taskTypes[task.type] || taskTypes.other;
    const typeImage = taskTypeImages[task.type];
    const taskIconContent = task.type === "invasive-species"
      ? `<img class="task-icon-image" src="${invasiveSpeciesImageUrl}" alt="">`
      : task.type === "oil-gravel"
        ? '<img class="task-icon-image" src="patching-need-icon.svg" alt="">'
        : task.type === "roadwork"
          ? `<span class="roadwork-sign-icon task-roadwork-sign"><img class="task-icon-image" src="${signImageBaseUrl}${signImageFiles.A11}" alt="${t("A11 – Tietyö")}"><span class="roadwork-alert" aria-hidden="true">!</span></span>`
          : task.type === "hazardous-tree"
            ? `<span class="roadwork-sign-icon task-roadwork-sign"><img class="task-icon-image" src="${typeImage.src}" alt="${typeImage.alt}"><span class="roadwork-alert" aria-hidden="true">!</span></span>`
          : typeImage
            ? `<img class="task-icon-image" src="${typeImage.src}" alt="">`
            : escapeHtml(meta.icon);
    const signBadge = task.sign ? `<span class="sign-badge">${escapeHtml(t(task.sign))}</span>` : "";
    const sideLabel = taskSideLabel(task.side);
    const sideBadge = sideLabel ? `<span class="side-badge">${t("Tien puoli")}: ${sideLabel}</span>` : "";
    const invasiveSpeciesCredit = task.type === "invasive-species"
      ? `<a class="side-badge" href="https://vieraslajit.fi/lajit/MX.38950" target="_blank" rel="noreferrer">${t("Kuvake: Vieraslajit.fi")}</a>`
      : "";
    const photo = task.photo ? `<button class="photo-open-button task-photo-thumb-button" type="button" data-photo-task="${escapeHtml(task.id)}" aria-label="${t("Avaa työkohteen kuva suurena")}"><img class="task-photo-thumb" src="${escapeHtml(task.photo)}" alt="${t("Työkohteen kuva")}"></button>` : "";
    return `<article class="task-card" data-task-card="${escapeHtml(task.id)}">
      <div class="task-icon ${meta.className}">${taskIconContent}</div>
      <div class="task-content">
        <div class="task-type-line"><span class="task-type">${escapeHtml(meta.label)}</span></div>
        ${task.description ? `<h4>${escapeHtml(displayTaskField(task, "description"))}</h4>` : ""}
        <div class="task-location"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13 6.8c0 3.2-5 7-5 7s-5-3.8-5-7a5 5 0 1 1 10 0Z"/><circle cx="8" cy="6.5" r="1.5"/></svg>${escapeHtml([roadLabel(task.road), taskRoadAddressText(task)].filter(Boolean).join(" · "))}</div>
        <div class="task-location-secondary">${escapeHtml(displayTaskField(task, "location"))}</div>
        ${task.photo ? `<button class="photo-open-button task-photo-button" type="button" data-photo-task="${escapeHtml(task.id)}" aria-label="${t("Avaa työkohteen kuva suurena")}"><img class="task-photo" src="${escapeHtml(task.photo)}" alt="${t("Kuva kohteesta")}"></button>` : ""}
        ${signBadge || sideBadge || photo || invasiveSpeciesCredit ? `<div class="task-extra">${signBadge}${sideBadge}${invasiveSpeciesCredit}${photo}</div>` : ""}
        <div class="task-actions">
          <span class="task-date">${escapeHtml(displayTaskDate(task.date))}</span>
          <div class="task-action-buttons">
            <button class="edit-button" type="button" data-edit="${escapeHtml(task.id)}">${t("Muokkaa")}</button>
            <button class="complete-button" type="button" data-complete="${escapeHtml(task.id)}">${t("✓ Valmis")}</button>
          </div>
        </div>
      </div>
    </article>`;
  }).join("");
  emptyState.hidden = tasks.length !== 0;
  taskList.hidden = tasks.length === 0;
  document.querySelector("#panel-add-button").hidden = tasks.length === 0;
  renderMap();
}

function taskMapPreview(task) {
  if (!Number.isFinite(task.lat) || !Number.isFinite(task.lng)) return "";
  const zoom = 14;
  const tileCount = 2 ** zoom;
  const latitude = Math.max(-85.05112878, Math.min(85.05112878, task.lat));
  const x = (task.lng + 180) / 360 * tileCount;
  const radians = latitude * Math.PI / 180;
  const y = (1 - Math.asinh(Math.tan(radians)) / Math.PI) / 2 * tileCount;
  const tileX = Math.floor(x);
  const tileY = Math.floor(y);
  const pixelX = (x - tileX) * 256;
  const pixelY = (y - tileY) * 256;
  const tiles = [];
  for (let offsetY = -1; offsetY <= 1; offsetY += 1) {
    const row = tileY + offsetY;
    if (row < 0 || row >= tileCount) continue;
    for (let offsetX = -1; offsetX <= 1; offsetX += 1) {
      const column = (tileX + offsetX + tileCount) % tileCount;
      const left = Math.round(120 + offsetX * 256 - pixelX);
      const top = Math.round(75 + offsetY * 256 - pixelY);
      tiles.push(`<img src="https://tile.openstreetmap.org/${zoom}/${column}/${row}.png" alt="" style="left:${left}px;top:${top}px">`);
    }
  }
  return `<figure class="report-map">
    <div class="report-map-frame" role="img" aria-label="${t("Kartta työpisteen sijainnista")}">${tiles.join("")}<span class="report-map-marker"></span></div>
    <figcaption>${t("Kohteen sijainti")} · © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a></figcaption>
  </figure>`;
}

function printTask(taskId, taskOverride = null) {
  const task = taskOverride || currentTasks.find(item => item.id === taskId);
  if (!task) {
    showToast("Työtä ei löytynyt tulostettavaksi.");
    return;
  }

  const printWindow = window.open("", "_blank");
  if (!printWindow) {
    showToast("Tulosteen avaaminen estettiin. Salli ponnahdusikkunat ja yritä uudelleen.");
    return;
  }

  const meta = taskTypes[task.type] || { ...taskTypes.other, label: removedTaskTypeLabels[task.type] || taskTypes.other.label };
  const details = [
    [t("Urakka"), `${contract.name} · ${contract.area}`],
    [t("Työn tyyppi"), meta.label],
    task.sign ? [t("Liikennemerkin tunnus"), t(task.sign)] : null,
    task.road ? [t("Tieosuus"), roadLabel(task.road)] : null,
    taskRoadAddressText(task) ? [t("Tieosoite"), taskRoadAddressText(task)] : null,
    taskSideLabel(task.side) ? [t("Tien puoli"), taskSideLabel(task.side)] : null,
    task.location ? [t("Sijaintikuvaus"), displayTaskField(task, "location")] : null,
    Number.isFinite(task.lat) && Number.isFinite(task.lng) ? [t("Koordinaatit"), formatCoordinates({ lat: task.lat, lng: task.lng })] : null,
    [t("Ilmoitettu"), displayTaskDate(task.date)]
  ].filter(Boolean);
  const detailsHtml = details.map(([label, value]) => `<div class="detail"><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`).join("");
  const mapLink = Number.isFinite(task.lat) && Number.isFinite(task.lng)
    ? `<a href="https://www.openstreetmap.org/?mlat=${encodeURIComponent(task.lat)}&mlon=${encodeURIComponent(task.lng)}#map=17/${encodeURIComponent(task.lat)}/${encodeURIComponent(task.lng)}">${t("Avaa sijainti kartalla")}</a>`
    : "";
  const photo = task.photo
    ? `<figure><img src="${escapeHtml(task.photo)}" alt="${t("Työkohteen kuva")}"><figcaption>${t("Työkohteen kuva")}</figcaption></figure>`
    : "";
  const mapPreview = taskMapPreview(task);
  const reportMedia = photo || mapPreview
    ? `<div class="report-media${photo && mapPreview ? " report-media-paired" : ""}">${photo}${mapPreview}</div>`
    : "";

  printWindow.opener = null;
  printWindow.document.open();
  printWindow.document.write(`<!doctype html>
    <html lang="${window.mhuI18n.language}">
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>${escapeHtml(meta.label)} – ${escapeHtml(displayTaskField(task, "location") || roadLabel(task.road || ""))}</title>
        <style>
          @page { size: A4 portrait; margin: 18mm; }
          * { box-sizing: border-box; }
          body { margin: 0; color: #26352b; font: 14px/1.5 Arial, sans-serif; }
          header { padding-bottom: 16px; border-bottom: 2px solid #347250; }
          .brand { color: #347250; font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; }
          h1 { margin: 7px 0 2px; font-size: 23px; }
          .subtitle { color: #657268; font-size: 13px; }
          h2 { margin: 22px 0 9px; font-size: 15px; }
          dl { display: grid; grid-template-columns: 1fr 1fr; gap: 0 20px; margin: 0; }
          .detail { padding: 8px 0; border-bottom: 1px solid #e6ebe6; }
          dt { color: #748078; font-size: 11px; }
          dd { margin: 2px 0 0; font-weight: 600; overflow-wrap: anywhere; }
          .description { white-space: pre-wrap; overflow-wrap: anywhere; }
          .report-media { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; align-items: start; margin-top: 18px; page-break-inside: avoid; }
          .report-media-paired { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .report-media figure { min-width: 0; margin: 0; }
          .report-media figure > img { display: block; max-width: 100%; max-height: 72mm; object-fit: contain; object-position: left; }
          .report-map-frame { position: relative; height: 54mm; overflow: hidden; border: 1px solid #dfe6de; border-radius: 4px; background: #e7ebdf; }
          .report-map-frame > img { position: absolute; width: 256px; height: 256px; max-width: none; }
          .report-map-marker { position: absolute; left: 50%; top: 50%; width: 19px; height: 19px; border: 2px solid #fff; border-radius: 50% 50% 50% 0; transform: translate(-50%, -62%) rotate(-45deg); background: #c8322b; box-shadow: 0 1px 4px #18251d99; }
          .report-map-marker::after { content: ""; position: absolute; left: 50%; top: 50%; width: 5px; height: 5px; border-radius: 50%; transform: translate(-50%, -50%); background: #fff; }
          .report-media figcaption { margin-top: 5px; }
          figcaption, footer { color: #748078; font-size: 10px; }
          figcaption { margin-top: 5px; }
          a { color: #347250; }
          footer { margin-top: 26px; padding-top: 8px; border-top: 1px solid #e6ebe6; }
          @media screen { body { max-width: 760px; margin: 32px auto; padding: 0 24px; } }
        </style>
      </head>
      <body>
        <header>
          <div class="brand">${t("MHU Työkartta · Työraportti")}</div>
          <h1>${escapeHtml(meta.label)}</h1>
          <div class="subtitle">${escapeHtml([roadLabel(task.road || ""), displayTaskField(task, "location")].filter(Boolean).join(" · "))}</div>
        </header>
        <h2>${t("Työn tiedot")}</h2>
        <dl>${detailsHtml}</dl>
        ${task.description ? `<h2>${t("Kuvaus")}</h2><div class="description">${escapeHtml(displayTaskField(task, "description"))}</div>` : ""}
        ${reportMedia}
        ${mapLink ? `<p>${mapLink}</p>` : ""}
        <footer>${t("Tulostettu")} ${escapeHtml(new Intl.DateTimeFormat(isEnglish ? "en-GB" : "fi-FI", { dateStyle: "long", timeStyle: "short" }).format(new Date()))}</footer>
        <script>window.addEventListener("load", () => window.print());<\/script>
      </body>
    </html>`);
  printWindow.document.close();
}

function printEditedTask() {
  if (!editingTaskId) return;
  const savedTask = currentTasks.find(item => item.id === editingTaskId);
  if (!savedTask) {
    showToast("Työtä ei löytynyt tulostettavaksi.");
    return;
  }
  const position = pickedPosition || { lat: savedTask.lat, lng: savedTask.lng };
  const type = typeSelect.value;
  printTask(editingTaskId, {
    ...savedTask,
    type,
    sign: type === "sign" ? signSelect.value : type === "roadwork" ? "A11 – tietyö" : "",
    road: roadSelect.value || savedTask.road,
    side: sideSelect.value,
    location: Number.isFinite(position.lat) && Number.isFinite(position.lng)
      ? formatCoordinates(L.latLng(position.lat, position.lng))
      : savedTask.location,
    lat: position.lat,
    lng: position.lng,
    description: formDescription(savedTask),
    photo: photoData
  });
}

function completeTask(taskId) {
  if (!currentTasks.some(task => task.id === taskId)) return;
  currentTasks = currentTasks.filter(task => task.id !== taskId);
  const saved = saveTasks();
  renderTasks();
  showToast(saved ? "Työ kuitattu valmiiksi ja poistettu kartalta." : "Työ poistui näkymästä, mutta tallennus epäonnistui.");
}

function openModal(taskToEdit = null) {
  document.querySelector("#modal-contract-name").textContent = contract.name;
  setRoadDisplay(null);
  resetLocationDisplay();
  form.reset();
  resetSignSearch();
  photoData = "";
  pickedPosition = null;
  if (draftMarker) {
    map.removeLayer(draftMarker);
    draftMarker = null;
  }
  document.querySelector("#photo-copy-title").textContent = t("Lisää kuva");
  document.querySelector("#photo-copy-hint").textContent = t("PNG, JPG tai HEIC");
  document.querySelector("#photo-preview").innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9" r="1.5"/><path d="m21 15-5-5L5 20"/></svg>`;
  formError.hidden = true;
  editingTaskId = taskToEdit?.id || null;
  document.querySelector("#modal-eyebrow").textContent = editingTaskId ? t("MUOKKAA MERKINTÄÄ") : t("UUSI MERKINTÄ KARTALLE");
  document.querySelector("#modal-title").textContent = editingTaskId ? t("Muokkaa havaintoa") : t("Lisää työ");
  document.querySelector("#print-edit-task-button").hidden = !editingTaskId;
  document.querySelector("#save-work-button").innerHTML = editingTaskId
    ? t("Tallenna muutokset")
    : `<span>+</span> ${t("Lisää työ kartalle")}`;
  setPickingLocation(false);
  if (taskToEdit) {
    typeSelect.value = taskToEdit.type;
    signSelect.value = taskToEdit.sign || "";
    setRoadDisplay(taskToEdit.road);
    sideSelect.value = taskToEdit.side || "";
    document.querySelector("#work-description").value = displayTaskField(taskToEdit, "description") || "";
    pickedPosition = { lat: taskToEdit.lat, lng: taskToEdit.lng };
    const editSnapped = Number.isFinite(taskToEdit.lat) && Number.isFinite(taskToEdit.lng)
      ? nearestPointOnRoad(L.latLng(taskToEdit.lat, taskToEdit.lng), taskToEdit.road)
      : null;
    setLocationDisplay(taskToEdit.road, editSnapped?.roadAddress, L.latLng(taskToEdit.lat, taskToEdit.lng));
    if (Number.isFinite(taskToEdit.lat) && Number.isFinite(taskToEdit.lng)) {
      draftMarker = L.marker([taskToEdit.lat, taskToEdit.lng], { icon: draftIcon, interactive: false }).addTo(map);
    }
    if (taskToEdit.photo) {
      photoData = taskToEdit.photo;
      document.querySelector("#photo-preview").innerHTML = `<img src="${escapeHtml(photoData)}" alt="">`;
      document.querySelector("#photo-copy-title").textContent = t("Nykyinen kuva");
      document.querySelector("#photo-copy-hint").textContent = t("Säilyy, jos et valitse uutta kuvaa");
    }
  }
  updateTypeFields();
  modalBackdrop.hidden = false;
  document.body.style.overflow = "hidden";
  window.setTimeout(() => (editingTaskId ? document.querySelector("#work-description") : typeSelect).focus(), 30);
}

function setDraftPosition(roadId, latlng, knownPosition = null) {
  const snapped = knownPosition || nearestPointOnRoad(latlng, roadId);
  if (!snapped) return false;
  setRoadDisplay(roadId);
  pickedPosition = { lat: snapped.latlng.lat, lng: snapped.latlng.lng };
  setLocationDisplay(roadId, snapped.roadAddress, snapped.latlng);
  draftMarker = L.marker(snapped.latlng, { icon: draftIcon, interactive: false }).addTo(map);
  return true;
}

function closeModal() {
  modalBackdrop.hidden = true;
  document.body.style.overflow = "";
  setPickingLocation(false);
  if (draftMarker) {
    map.removeLayer(draftMarker);
    draftMarker = null;
  }
  pickedPosition = null;
  editingTaskId = null;
}

function setPickingLocation(value) {
  pickingLocation = value;
  mapCanvas.classList.toggle("picking", value);
  document.querySelector("#pick-location").classList.toggle("active", value);
  if (value) {
    modalBackdrop.hidden = true;
    document.body.style.overflow = "";
    map.invalidateSize();
  } else if (!modalBackdrop.hidden) {
    locationDisplay.focus();
  }
}

function updateTypeFields() {
  const isSign = typeSelect.value === "sign";
  document.querySelector("#sign-fields").hidden = !isSign;
  signSelect.required = isSign;
}

function resetSignSearch() {
  signSearchStatus.textContent = "";
  for (const option of signSelect.options) option.hidden = false;
  for (const group of signSelect.querySelectorAll("optgroup")) group.hidden = false;
}

function showToast(message) {
  toast.textContent = t(message);
  toast.classList.add("visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("visible"), 2800);
}

function addTask(task) {
  currentTasks.unshift(task);
  const saved = saveTasks();
  closeModal();
  renderTasks();
  showToast(saved ? "Työ lisätty kartalle." : "Työ lisättiin näkymään, mutta tallennus epäonnistui.");
}

contractSelect.innerHTML = `<option value="${contract.id}">${escapeHtml(contract.name)}</option>`;
contractSelect.value = contract.id;
setRoadDisplay(null);

for (const task of seedTasks) {
  const snapped = nearestPointOnRoad(L.latLng(task.lat, task.lng), task.road);
  if (snapped) {
    task.lat = snapped.latlng.lat;
    task.lng = snapped.latlng.lng;
  }
}

renderMapTypeFilters();
renderTasks();
map.whenReady(() => window.setTimeout(() => map.invalidateSize(), 100));

if (isPublicDemo) {
  document.querySelector("#demo-notice").hidden = false;
  document.querySelector(".user-info").hidden = true;
  document.querySelector(".profile-menu-container").hidden = true;
  document.querySelector(".topbar-separator").hidden = true;
  document.querySelector("#reset-demo-button").addEventListener("click", () => {
    if (!window.confirm(t("Poistetaanko tämän selaimen demotyöt ja palautetaanko esimerkkityöt?"))) return;
    const previousTasks = currentTasks;
    currentTasks = seedTasks.map(task => ({ ...task }));
    if (!saveTasks()) {
      currentTasks = previousTasks;
      return;
    }
    closeModal();
    renderTasks();
    showToast("Demotyöt tyhjennetty ja esimerkkityöt palautettu.");
  });
  const removeExpiredDemoTasks = () => {
    const expired = expireDemoTasks(currentTasks);
    if (!expired.changed) return;
    currentTasks = expired.tasks;
    const saved = saveTasks();
    renderTasks();
    showToast(saved ? "Vanhentuneet demotyöt poistettiin." : "Vanhentuneet demotyöt poistettiin näkymästä, mutta tallennus epäonnistui.");
  };
  window.setInterval(removeExpiredDemoTasks, 30000);
  window.addEventListener("focus", removeExpiredDemoTasks);
  window.addEventListener("storage", event => {
    if (event.storageArea !== localStorage || event.key !== storageKey) return;
    currentTasks = loadTasks();
    renderTasks();
  });
}

contractSelect.addEventListener("change", () => {
  contractSelect.value = contract.id;
});

document.querySelectorAll("#add-work-button, #panel-add-button, #empty-add-button").forEach(button => button.addEventListener("click", () => openModal()));
document.querySelector("#fullscreen-add-work-button").addEventListener("click", () => {
  openModal();
  document.querySelector("#pick-location").click();
});
function openPhotoLightbox(src, alt) {
  photoLightboxImage.src = src;
  photoLightboxImage.alt = alt;
  photoLightbox.hidden = false;
  document.querySelector("#close-photo-lightbox").focus();
}
function closePhotoLightbox() {
  photoLightbox.hidden = true;
  photoLightboxImage.removeAttribute("src");
}
document.addEventListener("click", event => {
  const photoButton = event.target.closest("[data-photo-task]");
  if (photoButton) {
    const task = currentTasks.find(item => item.id === photoButton.dataset.photoTask);
    if (task?.photo) openPhotoLightbox(task.photo, photoButton.querySelector("img")?.alt || "Kuva työkohteesta");
  }
});
document.querySelector("#close-photo-lightbox").addEventListener("click", closePhotoLightbox);
photoLightbox.addEventListener("click", event => {
  if (event.target === photoLightbox) closePhotoLightbox();
});
document.querySelector("#close-modal").addEventListener("click", closeModal);
document.querySelector("#cancel-modal").addEventListener("click", closeModal);
document.querySelector("#print-edit-task-button").addEventListener("click", printEditedTask);
modalBackdrop.addEventListener("click", event => {
  if (event.target === modalBackdrop) closeModal();
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !modalBackdrop.hidden) closeModal();
});

typeSelect.addEventListener("change", updateTypeFields);
document.querySelector("#map-filter-toggle").addEventListener("click", event => {
  const button = event.currentTarget;
  const expanded = button.getAttribute("aria-expanded") !== "true";
  button.setAttribute("aria-expanded", String(expanded));
  document.querySelector("#map-filter-options").hidden = !expanded;
});
document.querySelector("#map-filter-all").addEventListener("change", event => {
  visibleTaskTypes = event.currentTarget.checked ? new Set(Object.keys(taskTypes)) : new Set();
  document.querySelectorAll("#map-filter-list input[type='checkbox']").forEach(input => {
    input.checked = visibleTaskTypes.has(input.value);
  });
  updateMapFilterSummary();
  saveVisibleTaskTypes();
  renderMapMarkers();
});
document.querySelector("#map-filter-list").addEventListener("change", event => {
  const input = event.target;
  if (!(input instanceof HTMLInputElement) || input.type !== "checkbox") return;
  if (input.checked) visibleTaskTypes.add(input.value);
  else visibleTaskTypes.delete(input.value);
  updateMapFilterSummary();
  saveVisibleTaskTypes();
  renderMapMarkers();
});
document.querySelector("#sign-search-button").addEventListener("click", () => {
  const query = signSearchQuery.value.trim().toLocaleLowerCase("fi");
  let matches = 0;
  for (const option of signSelect.options) {
    const isPlaceholder = !option.value;
    const isMatch = isPlaceholder || option.textContent.toLocaleLowerCase("fi").includes(query);
    option.hidden = !isMatch;
    if (!isPlaceholder && isMatch) matches += 1;
  }
  for (const group of signSelect.querySelectorAll("optgroup")) {
    group.hidden = !Array.from(group.querySelectorAll("option")).some(option => !option.hidden);
  }
  signSearchStatus.textContent = query
    ? matches ? (isEnglish ? `${matches} signs found.` : `${matches} merkkiä löytyi.`) : t("Merkkiä ei löytynyt. Kokeile Väyläviraston kuvastoa.")
    : t("Kaikki merkit näytetään.");
});
signSearchQuery.addEventListener("keydown", event => {
  if (event.key === "Enter") {
    event.preventDefault();
    document.querySelector("#sign-search-button").click();
  }
});
document.querySelector("#pick-location").addEventListener("click", () => {
  if (draftMarker) map.removeLayer(draftMarker);
  draftMarker = null;
  pickedPosition = null;
  resetLocationDisplay();
  setRoadDisplay(null);
  setPickingLocation(true);
  showToast("Napauta kartalla työn sijaintia.");
});

map.on("click", event => {
  if (pickingLocation) {
    const snapped = nearestPointOnRoad(event.latlng, null);
    if (!snapped || snapped.distance > 100) {
      showToast("Valitse kartalta lähempänä näkyvää urakan tieosuutta.");
      return;
    }
    setDraftPosition(snapped.roadId, snapped.latlng, snapped);
    setPickingLocation(false);
    modalBackdrop.hidden = false;
    document.body.style.overflow = "hidden";
    showToast(isEnglish ? `Location set on ${roadLabel(snapped.roadId)}.` : `Sijainti kiinnitetty ${roadLabel(snapped.roadId)}-tieosuudelle.`);
    return;
  }

  openModal();
  const closest = nearestPointOnRoad(event.latlng, null);
  if (!closest || closest.distance > 100) {
    showToast("Uusi työ avattu. Valitse kartalta lähempänä urakan tieosuutta oleva sijainti.");
    return;
  }
  setDraftPosition(closest.roadId, closest.latlng, closest);
  showToast(isEnglish ? `New task opened at ${roadLabel(closest.roadId)}.` : `Uusi työ avattu sijainnista ${roadLabel(closest.roadId)}-tieosuudella.`);
});

taskList.addEventListener("click", event => {
  const printButton = event.target.closest("[data-print-task]");
  if (printButton) {
    printTask(printButton.dataset.printTask);
    return;
  }
  const editButton = event.target.closest("[data-edit]");
  if (editButton) {
    const task = currentTasks.find(item => item.id === editButton.dataset.edit);
    if (task) openModal(task);
    return;
  }
  const completeButton = event.target.closest("[data-complete]");
  if (completeButton) completeTask(completeButton.dataset.complete);
});

map.on("popupopen", event => {
  const popupElement = event.popup.getElement();
  const editButton = popupElement?.querySelector("[data-map-edit]");
  const completeButton = popupElement?.querySelector("[data-map-complete]");
  editButton?.addEventListener("click", () => {
    const task = currentTasks.find(item => item.id === editButton.dataset.mapEdit);
    map.closePopup();
    if (task) openModal(task);
  }, { once: true });
  completeButton?.addEventListener("click", () => {
    const taskId = completeButton.dataset.mapComplete;
    map.closePopup();
    completeTask(taskId);
  }, { once: true });
});

photoInput.addEventListener("change", () => {
  const file = photoInput.files && photoInput.files[0];
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    formError.textContent = t("Valitse kuvatiedosto.");
    formError.hidden = false;
    photoInput.value = "";
    return;
  }
  if (file.size > 4 * 1024 * 1024) {
    formError.textContent = t("Kuvan enimmäiskoko on 4 Mt.");
    formError.hidden = false;
    photoInput.value = "";
    return;
  }
  const reader = new FileReader();
  reader.addEventListener("load", () => {
    if (typeof reader.result !== "string") {
      formError.textContent = t("Kuvan esikatselua ei voitu lukea.");
      formError.hidden = false;
      return;
    }
    photoData = reader.result;
    document.querySelector("#photo-preview").innerHTML = `<img src="${photoData}" alt="">`;
    document.querySelector("#photo-copy-title").textContent = file.name;
    document.querySelector("#photo-copy-hint").textContent = `${(file.size / 1024).toFixed(0)} ${isEnglish ? "KB" : "kt"}`;
    formError.hidden = true;
  });
  reader.addEventListener("error", () => {
    formError.textContent = t("Kuvan lukeminen epäonnistui. Kokeile toista kuvatiedostoa.");
    formError.hidden = false;
  });
  reader.readAsDataURL(file);
});

form.addEventListener("submit", event => {
  event.preventDefault();
  if (!pickedPosition || !roadSelect.value || (typeSelect.value === "sign" && !signSelect.value)) {
    formError.textContent = t("Valitse sijainti kartalta ja täytä muut pakolliset kentät.");
    formError.hidden = false;
    return;
  }
  const editedTask = editingTaskId ? currentTasks.find(task => task.id === editingTaskId) : null;
  if (editingTaskId && !editedTask) {
    formError.textContent = t("Muokattavaa työtä ei enää löydy. Sulje lomake ja yritä uudelleen.");
    formError.hidden = false;
    return;
  }
  const description = formDescription(editedTask);
  const task = {
    ...(editedTask || {}),
    id: editedTask?.id || `task-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    contract: contract.id,
    type: typeSelect.value,
    sign: typeSelect.value === "sign" ? signSelect.value : typeSelect.value === "roadwork" ? "A11 – tietyö" : "",
    road: roadSelect.value,
    side: sideSelect.value,
    location: formatCoordinates(L.latLng(pickedPosition.lat, pickedPosition.lng)),
    lat: pickedPosition.lat,
    lng: pickedPosition.lng,
    description,
    photo: photoData,
    date: editedTask?.date || `Tänään, ${new Intl.DateTimeFormat("fi-FI", { hour: "2-digit", minute: "2-digit" }).format(new Date())}`
  };
  if (isPublicDemo) task.demoExpiresAt = editedTask?.demoExpiresAt ?? Date.now() + demoLifetimeMs;
  if (editedTask) {
    currentTasks = currentTasks.map(existing => existing.id === editedTask.id ? task : existing);
    const saved = saveTasks();
    closeModal();
    renderTasks();
    showToast(saved ? "Työn muutokset tallennettu." : "Muutokset näkyvät, mutta tallennus epäonnistui.");
  } else {
    addTask(task);
  }
});

let locationWatchId = null;
let followUser = false;
let locationMarker = null;
let locationCircle = null;
let firstFix = true;

function stopLocationTracking(button) {
  if (locationWatchId !== null) navigator.geolocation.clearWatch(locationWatchId);
  locationWatchId = null;
  followUser = false;
  currentLocationLayer.clearLayers();
  locationMarker = null;
  locationCircle = null;
  button.classList.remove("selected");
  button.setAttribute("aria-pressed", "false");
}

function showUserPosition(position) {
  const { latitude, longitude, accuracy } = position.coords;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) ||
      latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return;
  const location = L.latLng(latitude, longitude);
  if (!locationMarker) {
    locationCircle = L.circle(location, { radius: accuracy || 0, color: "#2878d0", weight: 1, fillColor: "#3989e5", fillOpacity: 0.12, interactive: false }).addTo(currentLocationLayer);
    locationMarker = L.circleMarker(location, { radius: 8, color: "#fff", weight: 3, fillColor: "#2878d0", fillOpacity: 1, interactive: false }).addTo(currentLocationLayer);
  } else {
    locationMarker.setLatLng(location);
    locationCircle.setLatLng(location);
    locationCircle.setRadius(accuracy || 0);
  }
  if (firstFix) {
    firstFix = false;
    map.flyTo(location, Math.max(map.getZoom(), 16));
    showToast(Number.isFinite(accuracy)
      ? isEnglish ? `Location tracking enabled (accuracy approximately ±${Math.round(accuracy)} m).` : `Sijaintiseuranta päällä (tarkkuus noin ±${Math.round(accuracy)} m).`
      : "Sijaintiseuranta päällä.");
  } else if (followUser) {
    map.panTo(location, { animate: true, duration: 0.5 });
  }
}

document.querySelector("#locate-button").addEventListener("click", event => {
  const button = event.currentTarget;
  if (!navigator.geolocation) {
    showToast("Sijainnin määritys ei ole selaimessasi käytettävissä.");
    return;
  }
  if (locationWatchId !== null) {
    stopLocationTracking(button);
    showToast("Sijaintiseuranta pysäytetty.");
    return;
  }

  firstFix = true;
  followUser = true;
  button.classList.add("selected");
  button.setAttribute("aria-pressed", "true");
  showToast("Haetaan sijaintiasi…");
  locationWatchId = navigator.geolocation.watchPosition(showUserPosition, error => {
    if (error.code === 1 || error.code === 2) {
      stopLocationTracking(button);
      showToast(error.code === 1
        ? "Sijaintilupa evättiin. Salli sijainnin käyttö selaimen asetuksista."
        : "Sijaintia ei saatu määritettyä. Tarkista laitteen sijaintipalvelut.");
    }
  }, {
    enableHighAccuracy: true,
    timeout: 15000,
    maximumAge: 0
  });
});

// Käyttäjän siirtäessä karttaa itse automaattinen seuranta keskeytyy; uusi napautus pysäyttää seurannan.
map.on("dragstart", () => { followUser = false; });
document.querySelector("#layers-button").addEventListener("click", event => {
  const button = event.currentTarget;
  const visible = button.getAttribute("aria-expanded") !== "true";
  button.setAttribute("aria-expanded", String(visible));
  button.classList.toggle("selected", !visible);
  if (visible) {
    roadsLayer.addTo(map);
    markersLayer.addTo(map);
  } else {
    map.removeLayer(roadsLayer);
    map.removeLayer(markersLayer);
  }
  showToast(visible ? "Urakan tieosuudet ja työt näytetään." : "Urakan tieosuudet ja työmerkit piilotettu.");
});

const mapPanel = document.querySelector(".map-panel");
const fullscreenButton = document.querySelector("#fullscreen-button");
const fullscreenAddWorkButton = document.querySelector("#fullscreen-add-work-button");
const printMapButton = document.querySelector("#print-map-button");
// Esim. iPhonen Safari ei tue Fullscreen-rajapintaa tavallisille elementeille,
// joten sille käytetään CSS-pohjaista "näennäistä" koko näytön tilaa natiivin API:n sijaan.
const supportsNativeFullscreen = typeof mapPanel.requestFullscreen === "function";
let fakeFullscreenActive = false;

function isMapFullscreen() {
  return document.fullscreenElement === mapPanel || fakeFullscreenActive;
}

function updateFullscreenButton() {
  const active = isMapFullscreen();
  fullscreenButton.setAttribute("aria-pressed", String(active));
  fullscreenButton.classList.toggle("selected", active);
  fullscreenButton.title = active ? t("Poistu koko näytöstä") : t("Koko näyttö");
  fullscreenButton.setAttribute("aria-label", active ? t("Poistu kartan koko näytön tilasta") : t("Näytä kartta koko näytöllä"));
  mapPanel.classList.toggle("map-panel-fullscreen", document.fullscreenElement === mapPanel);
  mapPanel.classList.toggle("map-panel-fullscreen-fallback", fakeFullscreenActive);
  document.body.classList.toggle("map-fullscreen-fallback-active", fakeFullscreenActive);
  fullscreenAddWorkButton.hidden = !active;
  // Koko näytön tilassa selain näyttää vain fullscreen-elementin jälkeläiset,
  // joten modaali-ikkuna pitää siirtää hetkeksi kartan sisään, jotta "Lisää työ" toimii myös silloin.
  (active ? mapPanel : document.body).appendChild(modalBackdrop);
  (active ? mapPanel : document.body).appendChild(photoLightbox);
  invalidateMapSize();
}

if (fullscreenButton) {
  fullscreenButton.addEventListener("click", () => {
    if (supportsNativeFullscreen) {
      if (document.fullscreenElement === mapPanel) {
        document.exitFullscreen();
      } else {
        mapPanel.requestFullscreen().catch(() => showToast("Koko näytön tilaa ei voitu avata."));
      }
    } else {
      fakeFullscreenActive = !fakeFullscreenActive;
      updateFullscreenButton();
    }
  });
  if (supportsNativeFullscreen) {
    document.addEventListener("fullscreenchange", updateFullscreenButton);
  }
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && fakeFullscreenActive) {
      fakeFullscreenActive = false;
      updateFullscreenButton();
    }
  });
}

printMapButton.addEventListener("click", () => {
  map.invalidateSize();
  window.print();
});
window.addEventListener("afterprint", () => window.setTimeout(() => map.invalidateSize(), 50));
function updateProfileDisplay() {
  const isDemoUser = localStorage.getItem("mhu-tyokartta-demo-user-v1") === "1";
  const name = isDemoUser ? "Fluent-demo" : "Veeti Nurminen";
  document.querySelector(".user-name").textContent = name;
  document.querySelector(".user-role").textContent = isDemoUser ? t("Kokeilukäyttäjä") : t("Työnjohto");
  document.querySelector("#profile-menu-button").textContent = isDemoUser ? "FD" : "VN";
  document.querySelector("#profile-menu-button").setAttribute("aria-label", isEnglish ? `${name}, open profile menu` : `${name}, avaa käyttäjävalikko`);
  document.querySelector("#profile-menu strong").textContent = name;
}
updateProfileDisplay();
document.addEventListener("mhu-authenticated", () => {
  updateProfileDisplay();
  requestAnimationFrame(() => {
    map.invalidateSize({ pan: false });
    requestAnimationFrame(() => map.invalidateSize({ pan: false }));
  });
});

document.querySelector("#zoom-in").addEventListener("click", () => map.zoomIn());
document.querySelector("#zoom-out").addEventListener("click", () => map.zoomOut());
document.querySelectorAll(".map-theme-button").forEach(button => {
  button.addEventListener("click", () => {
    if (button.dataset.mapTheme === "basemap") {
      setMapTheme("basemap");
      showToast("Taustakartta-teema käytössä.");
      return;
    }
    setMapTheme("osm");
    showToast("OpenStreetMap-teema käytössä.");
  });
});
document.querySelectorAll(".map-road-theme-button").forEach(button => {
  button.addEventListener("click", () => {
    if (button.dataset.roadTheme === "mono") {
      setRoadColorTheme("mono");
      showToast("Tiet näytetään yksivärisenä.");
      return;
    }
    setRoadColorTheme("class");
    showToast("Tiet näytetään tieluokan mukaan väritettynä.");
  });
});
document.querySelector("#sort-button").addEventListener("click", () => {
  currentTasks.reverse();
  renderTasks();
  showToast("Työt järjestetty uudelleen.");
});
const dashboardGrid = document.querySelector(".dashboard-grid");
const workLayoutStorageKey = `mhu-tyokartta-work-layout-v1${storageSuffix}`;
const workLayoutButtons = document.querySelectorAll(".work-layout-button");
function setWorkLayout(layout) {
  const showBelow = layout === "below";
  dashboardGrid.classList.toggle("work-layout-below", showBelow);
  workLayoutButtons.forEach(button => {
    const selected = button.dataset.workLayout === layout;
    button.classList.toggle("active", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
  localStorage.setItem(workLayoutStorageKey, layout);
  invalidateMapSize();
}
const savedWorkLayout = localStorage.getItem(workLayoutStorageKey);
setWorkLayout(savedWorkLayout === "below" ? "below" : "side");
workLayoutButtons.forEach(button => {
  button.addEventListener("click", () => setWorkLayout(button.dataset.workLayout));
});
document.querySelector("#rail-tasks").addEventListener("click", () => document.querySelector("#work-panel").scrollIntoView({ behavior: "smooth", block: "center" }));
const helpBackdrop = document.querySelector("#help-backdrop");
const helpButton = document.querySelector("#help-button");
function closeHelp() {
  helpBackdrop.hidden = true;
}
helpButton.addEventListener("click", () => {
  helpBackdrop.hidden = false;
  document.querySelector("#close-help-button").focus();
});
document.querySelector("#close-help-button").addEventListener("click", closeHelp);
helpBackdrop.addEventListener("click", event => {
  if (event.target === helpBackdrop) closeHelp();
});
document.querySelector("#profile-menu-button").addEventListener("click", event => {
  const button = event.currentTarget;
  const menu = document.querySelector("#profile-menu");
  const expanded = button.getAttribute("aria-expanded") === "true";
  button.setAttribute("aria-expanded", String(!expanded));
  menu.hidden = expanded;
});
document.querySelector("#logout-button").addEventListener("click", () => {
  localStorage.removeItem("mhu-tyokartta-unlocked-v1");
  localStorage.removeItem("mhu-tyokartta-unlocked-v2");
  localStorage.removeItem("mhu-tyokartta-demo-user-v1");
  window.location.replace(`${window.location.pathname}?signed-out=${Date.now()}`);
});
document.addEventListener("click", event => {
  const button = document.querySelector("#profile-menu-button");
  const menu = document.querySelector("#profile-menu");
  if (!menu.hidden && !menu.contains(event.target) && !button.contains(event.target)) {
    menu.hidden = true;
    button.setAttribute("aria-expanded", "false");
  }
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !helpBackdrop.hidden) closeHelp();
  if (event.key === "Escape" && !photoLightbox.hidden) closePhotoLightbox();
});
