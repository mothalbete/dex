const API_BASE = "https://pokeapi.co/api/v2";

const input = document.getElementById("search-input");
const btn = document.getElementById("search-btn");
const errorBox = document.getElementById("error");
const resultBox = document.getElementById("result");

const nameEl = document.getElementById("poke-name");
const typesEl = document.getElementById("types");
const regionEl = document.getElementById("region");
const heightEl = document.getElementById("height");
const weightEl = document.getElementById("weight");
const abilitiesEl = document.getElementById("abilities");
const statsEl = document.getElementById("stats");

const spriteImg = document.getElementById("sprite-img");
const genSelect = document.getElementById("gen-select");
const shinyToggle = document.getElementById("shiny-toggle");

let spriteOptions = [];

// Utilidades
function showError(msg) {
  errorBox.textContent = msg;
  errorBox.style.display = "block";
  resultBox.style.display = "none";
}

function clearError() {
  errorBox.style.display = "none";
  errorBox.textContent = "";
}

function humanize(str) {
  return str ? str.replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase()) : "";
}

function metersFromDecimeters(dm) {
  return (dm / 10).toFixed(1) + " m";
}

function kgFromHectograms(hg) {
  return (hg / 10).toFixed(1) + " kg";
}

// Construir opciones de sprites
function buildSpriteOptions(sprites) {
  const options = [];
  function addOption(label, normalUrl, shinyUrl) {
    if (normalUrl || shinyUrl) {
      options.push({ label, normalUrl: normalUrl || null, shinyUrl: shinyUrl || null });
    }
  }

  addOption("Default", sprites.front_default, sprites.front_shiny);

  const other = sprites.other || {};
  addOption("Official Artwork", other["official-artwork"]?.front_default, other["official-artwork"]?.front_shiny);
  addOption("Home", other["home"]?.front_default, other["home"]?.front_shiny);
  addOption("Dream World", other["dream_world"]?.front_default, null);

  // Versions por generación
  const versions = sprites.versions || {};
  const genMap = {
    "generation-i": "Gen I",
    "generation-ii": "Gen II",
    "generation-iii": "Gen III",
    "generation-iv": "Gen IV",
    "generation-v": "Gen V",
    "generation-vi": "Gen VI",
    "generation-vii": "Gen VII",
    "generation-viii": "Gen VIII",
    "generation-ix": "Gen IX"
  };

  Object.keys(genMap).forEach(genKey => {
    const genObj = versions[genKey];
    if (!genObj) return;
    const versionKeys = Object.keys(genObj);
    for (let i = 0; i < versionKeys.length; i++) {
      const v = genObj[versionKeys[i]];
      if (!v) continue;
      const normal = v.front_default || v.front_female || v.back_default || null;
      const shiny = v.front_shiny || v.back_shiny || null;
      if (normal || shiny) {
        addOption(genMap[genKey], normal, shiny);
        break;
      }
    }
  });

  return options.length ? options : [{ label: "Sin sprite disponible", normalUrl: null, shinyUrl: null }];
}

function renderSpriteSelection() {
  genSelect.innerHTML = "";
  spriteOptions.forEach((opt, idx) => {
    const option = document.createElement("option");
    option.value = String(idx);
    option.textContent = opt.label;
    genSelect.appendChild(option);
  });
  genSelect.value = "0";
  updateSpriteImage();
}

function updateSpriteImage() {
  const idx = parseInt(genSelect.value, 10) || 0;
  const opt = spriteOptions[idx] || {};
  const useShiny = shinyToggle.checked;
  const url = useShiny ? (opt.shinyUrl || opt.normalUrl) : (opt.normalUrl || opt.shinyUrl);
  spriteImg.src = url || "";
}

shinyToggle.addEventListener("change", updateSpriteImage);
genSelect.addEventListener("change", updateSpriteImage);

// Render de estadísticas con barra y valor
function renderStats(stats) {
  statsEl.innerHTML = "";
  stats.forEach(s => {
    const statContainer = document.createElement("div");
    statContainer.className = "stat-container";

    const label = document.createElement("span");
    label.className = "stat-label";
    label.textContent = humanize(s.stat.name);

    const bar = document.createElement("div");
    bar.className = "stat-bar";

    const fill = document.createElement("div");
    fill.className = "stat-fill";

    const percent = Math.min(s.base_stat, 200) / 200 * 100;
    fill.style.width = percent + "%";

    // Color según valor
    if (s.base_stat > 170) {
      fill.style.background = "#8e44ad"; // morado
    } else if (s.base_stat < 50) {
      fill.style.background = "#e74c3c"; // rojo
    } else if (s.base_stat < 100) {
      fill.style.background = "#f1c40f"; // amarillo
    } else {
      fill.style.background = "#2ecc71"; // verde
    }

    const valueText = document.createElement("span");
    valueText.className = "stat-value";
    valueText.textContent = s.base_stat;
    fill.appendChild(valueText);

    bar.appendChild(fill);
    statContainer.appendChild(label);
    statContainer.appendChild(bar);
    statsEl.appendChild(statContainer);
  });
}

// Render principal del Pokémon
function renderPokemon(poke, regionName) {
  nameEl.textContent = humanize(poke.name);

  typesEl.innerHTML = "";
  poke.types.forEach(t => {
    const span = document.createElement("span");
    span.className = "badge";
    span.textContent = humanize(t.type.name);
    typesEl.appendChild(span);
  });

  regionEl.textContent = humanize(regionName || "Desconocida");
  heightEl.textContent = metersFromDecimeters(poke.height);
  weightEl.textContent = kgFromHectograms(poke.weight);

  abilitiesEl.innerHTML = "";
  poke.abilities.forEach(a => {
    const span = document.createElement("span");
    span.className = "badge";
    const name = humanize(a.ability.name);
    span.textContent = a.is_hidden ? `${name} (oculta)` : name;
    abilitiesEl.appendChild(span);
  });

  renderStats(poke.stats);

  spriteOptions = buildSpriteOptions(poke.sprites);
  renderSpriteSelection();

  clearError();
  resultBox.style.display = "block";
}

// Obtener región desde species -> generation -> main_region
function fetchRegionFromSpecies(speciesUrl) {
  return fetch(speciesUrl)
    .then(res => res.json())
    .then(species => {
      const genUrl = species?.generation?.url;
      if (!genUrl) return null;
      return fetch(genUrl)
        .then(res => res.json())
        .then(genData => genData?.main_region?.name || null);
    });
}

// Búsqueda principal
function searchPokemon(rawQuery) {
  const query = (rawQuery || "").trim().toLowerCase();
  if (!query) {
    showError("Introduce un nombre de Pokémon.");
    return;
  }

  fetch(`${API_BASE}/pokemon/${encodeURIComponent(query)}`)
    .then(res => {
      if (!res.ok) throw new Error("Pokémon no encontrado.");
      return res.json();
    })
    .then(poke => {
      return fetchRegionFromSpecies(`${API_BASE}/pokemon-species/${poke.id}`)
        .then(regionName => {
          renderPokemon(poke, regionName);
        });
    })
    .catch(err => {
      showError(err.message || "Error al buscar el Pokémon.");
    });
}

// Eventos
btn.addEventListener("click", () => searchPokemon(input.value));
input.addEventListener("keydown", e => {
  if (e.key === "Enter") searchPokemon(input.value);
});
