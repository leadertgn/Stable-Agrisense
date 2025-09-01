// authState.js

// Attend que le DOM soit complètement chargé avant d'exécuter le code
document.addEventListener('DOMContentLoaded', () => {

    // Écoute l'état d'authentification de l'utilisateur en temps réel
    window.auth.onAuthStateChanged((user) => {

        if (user) {
            // Un utilisateur est connecté
            console.log("✅ Utilisateur connecté :", user.email);
            
            // Crée une référence unique pour cet utilisateur en utilisant son UID
            // Utilisation directe de window.database
            const userRef = window.database.ref('users/' + user.uid);

            userRef.set({
                connecté: true,
                email: user.email || '',
                uid: user.uid || ''
            })
            .then(() => {
                console.log("🔐 Mise à jour du statut de connexion réussie pour l'utilisateur :", user.email
                  
                );
                
                // Redirige vers le tableau de bord si l'utilisateur est sur la page d'accueil
                if (window.location.pathname.includes('index.html')) {
                    window.location.href = 'dashboard.html';
                }
            })
            .catch((err) => {
                console.error("❌ Erreur de mise à jour du statut utilisateur :", err);
                alert("Erreur lors de la connexion. Veuillez réessayer.");
            });

        } else {
            // Aucun utilisateur n'est connecté
            console.log("🚫 Aucun utilisateur connecté.");
            
            // Redirige vers la page d'accueil (login) si l'utilisateur est sur le tableau de bord
            if (window.location.pathname.includes('dashboard.html')) {
                window.location.href = 'index.html';
            }
        }
    });
});