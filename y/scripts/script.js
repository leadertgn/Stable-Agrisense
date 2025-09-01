/*
 * Crée un graphique linéaire avec Chart.js
 * @param {string} canvasId - ID de l'élément canvas HTML
 * @param {Array} labels - Tableau de labels (dates)
 * @param {Array} dataSets - Tableau d'objets de données pour chaque courbe
 * @param {string} [title] - Titre du graphique (optionnel)
 */
function createLineChart(canvasId, labels, dataSets, title) {
    const ctx = document.getElementById(canvasId).getContext('2d');
    return new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: dataSets.map((dataset, i) => ({
                label: dataset.label,
                data: dataset.values,
                borderColor: dataset.color || getDefaultColor(i),
                backgroundColor: dataset.fillColor || `${dataset.color || getDefaultColor(i)}33`,
                borderWidth: 2,
                tension: 0.3,
                fill: dataset.fill || false
            }))
        },
        options: {
            responsive: true,
            plugins: {
                title: {
                    display: !!title,
                    text: title
                },
                legend: {
                    position: 'top'
                }
            },
            scales: {
                x: {
                    type: 'time',
                    time: {
                        tooltipFormat: 'DD/MM/YYYY HH:mm',
                        displayFormats: {
                            hour: 'HH:mm',
                            day: 'DD/MM'
                        }
                    }
                },
                y: {
                    beginAtZero: false
                }
            }
        }
    });
}

// Couleurs par défaut
function getDefaultColor(index) {
    const colors = ['#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', '#9966FF', '#FF9F40'];
    return colors[index % colors.length];
}

document.addEventListener('DOMContentLoaded', function () {
    console.log("🚀 Initialisation de l'application Agrisense...");

    // --- DOM Elements ---
    const cultureName = document.getElementById('nom-culture');
    const humSensorName = document.getElementById('capteur-hum-name');
    const electrovanneName = document.getElementById('electrovanne-name');
    const humAir = document.getElementById('hum-air');
    const tempAir = document.getElementById('temp-air');
    const humSoil = document.getElementById('hum-sol');
    const valveBtn = document.getElementById('btn-electrovanne');
    const valveState = document.getElementById('electrovanne-state');

    // --- Firebase References ---
    const test = false;
    const base_path = test ? "test_data" : "cultures";
    const path = {
        "lastdataRef": base_path + "/dernieres_mesures",
        "historyRef": base_path + "/historiques"
    };
    
    console.log("📊 Références Firebase:", path);
    
    const culturesRef = window.database.ref('cultures/culture');
    const dataRef = window.database.ref(path.lastdataRef);
    const valveRef = window.database.ref(path.lastdataRef + '/etat_electrovanne');
    const historiqueRef = window.database.ref(path.historyRef);

    // --- Graphiques ---
    let temperatureChart = null;
    let humiditeAirChart = null;
    let humiditeSolChart = null;

    // --- Variables d'état ---
    let isUpdatingValve = false;

    // --- Fonctions utilitaires ---
    function updateSensorValues(data) {
        if (!data) return;
        
        humAir.textContent = data.humidite_air !== undefined ? Math.round(data.humidite_air * 10) / 10 : "---";
        humSoil.textContent = data.humidite_sol !== undefined ? Math.round(data.humidite_sol * 10) / 10 : "---";
        tempAir.textContent = data.temperature !== undefined ? Math.round(data.temperature * 10) / 10 : "---";
        
        const state = data.etat_electrovanne !== undefined ? data.etat_electrovanne : false;
        valveState.textContent = state ? "Ouverte" : "Fermée";
        valveState.dataset.state = state;
        
        // Mettre à jour le texte du bouton
        valveBtn.textContent = `Electrovanne : ${state ? "Ouverte" : "Fermée"}`;
        
        // Réactiver le bouton si une mise à jour était en cours
        if (isUpdatingValve) {
            valveBtn.disabled = false;
            isUpdatingValve = false;
        }
    }

    function updateCharts(historique) {
        if (!historique || !Array.isArray(historique.timestamps)) {
            console.warn("⚠️ Données d'historique manquantes ou invalides");
            return;
        }

        const timestamps = historique.timestamps.map(t => new Date(t));
        const temperature = Array.isArray(historique.temperature) ? historique.temperature : Array(timestamps.length).fill(null);
        const humiditeAir = Array.isArray(historique.humidite_air) ? historique.humidite_air : Array(timestamps.length).fill(null);
        const humiditeSol = Array.isArray(historique.humidite_sol) ? historique.humidite_sol : Array(timestamps.length).fill(null);

        // Température
        if (temperatureChart) {
            temperatureChart.data.labels = timestamps;
            temperatureChart.data.datasets[0].data = temperature;
            temperatureChart.update('none');
        } else {
            temperatureChart = createLineChart("graph-temperature", timestamps, [{
                label: "Température (°C)",
                values: temperature,
                color: "#FF6384"
            }], "Température de l'air");
        }

        // Humidité de l'air
        if (humiditeAirChart) {
            humiditeAirChart.data.labels = timestamps;
            humiditeAirChart.data.datasets[0].data = humiditeAir;
            humiditeAirChart.update('none');
        } else {
            humiditeAirChart = createLineChart("graph-humidite-air", timestamps, [{
                label: "Humidité de l'air (%)",
                values: humiditeAir,
                color: "#36A2EB"
            }], "Humidité de l'air");
        }

        // Humidité du sol
        if (humiditeSolChart) {
            humiditeSolChart.data.labels = timestamps;
            humiditeSolChart.data.datasets[0].data = humiditeSol;
            humiditeSolChart.update('none');
        } else {
            humiditeSolChart = createLineChart("graph-humidite-sol", timestamps, [{
                label: "Humidité du sol (%)",
                values: humiditeSol,
                color: "#4BC0C0"
            }], "Humidité du sol");
        }
    }

    function handleValveError(error) {
        console.error("❌ Erreur lors de la mise à jour de l'électrovanne:", error);
        valveBtn.disabled = false;
        isUpdatingValve = false;
        alert("Erreur de communication avec le serveur. Veuillez réessayer.");
    }

    // --- Initialisation infos culture ---
    function loadCultureInfo() {
        if (culturesRef) {
            culturesRef.once('value')
                .then(snapshot => {
                    const cultureInfos = snapshot.val() ?? {};
                    cultureName.textContent = cultureInfos.nom ?? "---";
                    humSensorName.textContent = cultureInfos.capteur_humidite_id ?? "---";
                    electrovanneName.textContent = cultureInfos.electrovanne_id ?? "---";
                    console.log("🌱 Infos de culture récupérées :", cultureInfos);
                })
                .catch(err => console.error("❌ Erreur lors de la récupération des infos de culture :", err));
        }
    }

    // --- Mise à jour valeurs en temps réel ---
    function setupRealtimeListeners() {
        if (dataRef) {
            dataRef.on('value', snapshot => {
                const data = snapshot.val();
                if (data) {
                    console.log("📡 Données temps réel reçues :", data);
                    updateSensorValues(data);
                }
            }, error => {
                console.error("❌ Erreur écouteur données temps réel:", error);
            });
        }

        if (historiqueRef) {
            historiqueRef.on('value', snapshot => {
                const historique = snapshot.val();
                console.log("📊 Historique reçu :", historique);
                updateCharts(historique);
            }, error => {
                console.error("❌ Erreur écouteur historique:", error);
            });
        }
    }

    // --- Gestion bouton électrovanne ---
    function setupValveButton() {
        valveBtn.addEventListener('click', () => {
            if (isUpdatingValve) return;
            
            const currentState = valveState.dataset.state === "true";
            const newState = !currentState;

            console.log("🔄 Tentative de changement d'état:", currentState, "->", newState);

            // Désactiver le bouton pendant la mise à jour
            valveBtn.disabled = true;
            isUpdatingValve = true;

            // Mise à jour optimiste de l'interface
            valveState.textContent = newState ? "Ouverture..." : "Fermeture...";
            valveBtn.textContent = `Electrovanne : ${newState ? "Ouverture..." : "Fermeture..."}`;

            // Envoi de la commande à Firebase
            valveRef.set(newState)
                .then(() => {
                    console.log("✅ Commande envoyée avec succès. Attente confirmation...");
                    // La confirmation réelle viendra via l'écouteur 'value'
                })
                .catch(handleValveError);
        });
    }

    // --- Initialisation de l'application ---
    function initApp() {
        if (!window.database) {
            console.error("❌ Firebase Database n'est pas initialisé");
            alert("Erreur de connexion à la base de données. Veuillez rafraîchir la page.");
            return;
        }

        loadCultureInfo();
        setupRealtimeListeners();
        setupValveButton();

        console.log("✅ Application Agrisense initialisée avec succès");
    }

    // Démarrer l'application
    initApp();
});