(() => {
  const DEFAULT_CENTER = [0, 20];
  const DEFAULT_ZOOM = 9;
  const coordinateCache = new Map();
  const knownCoordinates = {
    "malibu": [-118.7798, 34.0259],
    "new york city": [-74.006, 40.7128],
    "aspen": [-106.8175, 39.1911],
    "florence": [11.2558, 43.7696],
    "portland": [-122.6765, 45.5231],
    "cancun": [-86.8515, 21.1619],
    "lake tahoe": [-120.0324, 39.0968],
    "los angeles": [-118.2437, 34.0522],
    "verbier": [7.2283, 46.0966],
    "serengeti national park": [34.6857, -2.3333],
    "amsterdam": [4.9041, 52.3676],
    "fiji": [178.065, -17.7134],
    "cotswolds": [-1.8437, 51.833],
    "boston": [-71.0589, 42.3601],
    "bali": [115.1889, -8.4095],
    "banff": [-115.5708, 51.1784],
    "miami": [-80.1918, 25.7617],
    "phuket": [98.3913, 7.8804],
    "scottish highlands": [-4, 57],
    "dubai": [55.2708, 25.2048],
    "montana": [-110.0, 46.8797],
    "mykonos": [25.3667, 37.4467],
    "costa rica": [-84.0, 9.7489],
    "charleston": [-79.9311, 32.7765],
    "tokyo": [139.6917, 35.6895],
    "new hampshire": [-71.5724, 43.1939],
    "maldives": [73.2207, 3.2028],
  };

  function getCoordinatesFromValues(latValue, lngValue) {
    const lat = Number(latValue);
    const lng = Number(lngValue);

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return null;
    }

    return [lng, lat];
  }

  function formatCoordinate(value) {
    return Number(value).toFixed(5);
  }

  async function geocodeLocation(location, country) {
    const query = [location, country].filter(Boolean).join(", ").trim();

    if (!query) {
      return null;
    }

    const cacheKey = query.toLowerCase();
    if (coordinateCache.has(cacheKey)) {
      return coordinateCache.get(cacheKey);
    }

    if (knownCoordinates[cacheKey]) {
      coordinateCache.set(cacheKey, knownCoordinates[cacheKey]);
      return knownCoordinates[cacheKey];
    }

    const locationKey = String(location || "").trim().toLowerCase();
    if (knownCoordinates[locationKey]) {
      coordinateCache.set(cacheKey, knownCoordinates[locationKey]);
      return knownCoordinates[locationKey];
    }

    const countryKey = String(country || "").trim().toLowerCase();
    if (knownCoordinates[countryKey]) {
      coordinateCache.set(cacheKey, knownCoordinates[countryKey]);
      return knownCoordinates[countryKey];
    }

    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(query)}`
      );

      if (!response.ok) {
        return null;
      }

      const results = await response.json();
      if (!Array.isArray(results) || results.length === 0) {
        return null;
      }

      const coordinates = [Number(results[0].lon), Number(results[0].lat)];
      if (coordinates.every(Number.isFinite)) {
        coordinateCache.set(cacheKey, coordinates);
        return coordinates;
      }
    } catch (error) {
      console.error("Unable to resolve listing location", error);
    }

    return null;
  }

  async function resolveMapCenter(options) {
    const explicitCoordinates = getCoordinatesFromValues(
      options.lat,
      options.lng
    );

    if (explicitCoordinates) {
      return explicitCoordinates;
    }

    const geocodedCoordinates = await geocodeLocation(
      options.location,
      options.country
    );

    return geocodedCoordinates || DEFAULT_CENTER;
  }

  function createMap(mapElement, center, zoom) {
    const map = new window.maplibregl.Map({
      container: mapElement,
      style: "https://demotiles.maplibre.org/globe.json",
      center,
      zoom,
    });

    map.addControl(new window.maplibregl.NavigationControl(), "top-right");
    return map;
  }

  function createMarker(coordinates, options = {}) {
    return new window.maplibregl.Marker({
      color: options.color || "navy",
      draggable: Boolean(options.draggable),
    }).setLngLat(coordinates);
  }

  async function initDisplayMap(mapElement) {
    const center = await resolveMapCenter({
      lat: mapElement.dataset.lat,
      lng: mapElement.dataset.lng,
      location: mapElement.dataset.location,
      country: mapElement.dataset.country,
    });

    const hasExplicitPin = Boolean(
      getCoordinatesFromValues(mapElement.dataset.lat, mapElement.dataset.lng)
    );
    const hasResolvedLocation = center !== DEFAULT_CENTER;

    const map = createMap(
      mapElement,
      center,
      Number(mapElement.dataset.zoom) || DEFAULT_ZOOM
    );

    if (hasExplicitPin || hasResolvedLocation) {
      map.on("load", () => {
        createMarker(center, { color: "navy" })
          .setLngLat(center)
          .addTo(map);
      });
    }
  }

  async function initPickerMap(mapElement) {
    const shell = mapElement.closest("[data-map-picker-shell]");
    const form = mapElement.closest("form");

    if (!shell || !form) {
      return;
    }

    const latInput = shell.querySelector("[data-pin-lat]");
    const lngInput = shell.querySelector("[data-pin-lng]");
    const statusElement = shell.querySelector("[data-pin-status]");
    const confirmButton = shell.querySelector("[data-pin-confirm]");
    const clearButton = shell.querySelector("[data-pin-clear]");
    const locateButton = shell.querySelector("[data-pin-locate]");
    const locationInput = form.querySelector('input[name="listing[location]"]');
    const countryInput = form.querySelector('input[name="listing[country]"]');

    let fixedCoordinates = getCoordinatesFromValues(
      latInput && latInput.value,
      lngInput && lngInput.value
    );
    let pendingCoordinates = null;
    let marker = null;

    const center = await resolveMapCenter({
      lat: latInput && latInput.value,
      lng: lngInput && lngInput.value,
      location: locationInput && locationInput.value,
      country: countryInput && countryInput.value,
    });

    const map = createMap(
      mapElement,
      center,
      Number(mapElement.dataset.zoom) || DEFAULT_ZOOM
    );

    function updateStatus(message) {
      if (statusElement) {
        statusElement.textContent = message;
      }
    }

    function updateButtons() {
      if (confirmButton) {
        confirmButton.disabled = !pendingCoordinates;
      }

      if (clearButton) {
        clearButton.disabled = !pendingCoordinates && !fixedCoordinates;
      }
    }

    function renderMarker(coordinates, isFixedPin) {
      if (marker) {
        marker.remove();
      }

      marker = createMarker(coordinates, {
        color: isFixedPin ? "navy" : "#d97706",
        draggable: true,
      }).addTo(map);

      marker.on("dragend", () => {
        pendingCoordinates = marker.getLngLat().toArray();
        updateStatus(
          `Pin moved to ${formatCoordinate(
            pendingCoordinates[1]
          )}, ${formatCoordinate(
            pendingCoordinates[0]
          )}. Click "Fix Pin" to save this location.`
        );
        updateButtons();
      });
    }

    function syncFixedPin() {
      if (!fixedCoordinates) {
        if (latInput) latInput.value = "";
        if (lngInput) lngInput.value = "";
        updateStatus(
          'No fixed pin yet. Click anywhere on the map, then click "Fix Pin".'
        );
        updateButtons();
        return;
      }

      if (latInput) latInput.value = String(fixedCoordinates[1]);
      if (lngInput) lngInput.value = String(fixedCoordinates[0]);

      renderMarker(fixedCoordinates, true);
      updateStatus(
        `Pin fixed at ${formatCoordinate(
          fixedCoordinates[1]
        )}, ${formatCoordinate(
          fixedCoordinates[0]
        )}. This location will be saved.`
      );
      updateButtons();
    }

    function stagePin(coordinates) {
      pendingCoordinates = coordinates;
      renderMarker(coordinates, false);
      updateStatus(
        `Pin selected at ${formatCoordinate(
          coordinates[1]
        )}, ${formatCoordinate(
          coordinates[0]
        )}. Click "Fix Pin" to save this location.`
      );
      updateButtons();
    }

    map.on("click", (event) => {
      stagePin([event.lngLat.lng, event.lngLat.lat]);
    });

    if (confirmButton) {
      confirmButton.addEventListener("click", () => {
        if (!pendingCoordinates) {
          return;
        }

        fixedCoordinates = [...pendingCoordinates];
        pendingCoordinates = null;
        syncFixedPin();
      });
    }

    if (clearButton) {
      clearButton.addEventListener("click", () => {
        fixedCoordinates = null;
        pendingCoordinates = null;
        if (marker) {
          marker.remove();
          marker = null;
        }
        syncFixedPin();
      });
    }

    if (locateButton) {
      locateButton.addEventListener("click", async () => {
        const locatedCoordinates = await geocodeLocation(
          locationInput && locationInput.value,
          countryInput && countryInput.value
        );

        if (!locatedCoordinates) {
          updateStatus(
            "Location could not be found from the text fields. Move the map manually and click to place a pin."
          );
          return;
        }

        map.flyTo({ center: locatedCoordinates, zoom: 11 });
        updateStatus(
          'Map centered on the typed location. Click to place a pin, then click "Fix Pin".'
        );
      });
    }

    if (fixedCoordinates) {
      syncFixedPin();
    } else {
      updateStatus(
        'No fixed pin yet. Click anywhere on the map, then click "Fix Pin".'
      );
      updateButtons();
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    if (!window.maplibregl) {
      return;
    }

    document.querySelectorAll("[data-listing-map]").forEach((mapElement) => {
      void initDisplayMap(mapElement);
    });

    document
      .querySelectorAll("[data-listing-map-picker]")
      .forEach((mapElement) => {
        void initPickerMap(mapElement);
      });
  });

  document.addEventListener("submit", (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) {
      return;
    }

    form.querySelectorAll("[data-map-picker-shell]").forEach((shell) => {
      const confirmButton = shell.querySelector("[data-pin-confirm]");
      if (confirmButton && !confirmButton.disabled) {
        confirmButton.click();
      }
    });
  });
})();
