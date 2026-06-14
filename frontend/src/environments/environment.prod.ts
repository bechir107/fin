/**
 * Environment de production / mobile.
 *
 * Pour tester sur ton iPhone depuis le même WiFi, mets l'IP de ton PC :
 *   apiUrl: 'http://192.168.1.42:5000/api'
 *
 * Pour un déploiement en ligne (ngrok, Render, Railway, etc.) :
 *   apiUrl: 'https://api.nutrinet.example.com/api'
 *
 * Pour servir front + back sur le même domaine (reverse proxy) :
 *   apiUrl: '/api'
 */
export const environment = {
  production: true,
  // L'API est jointe sur le MÊME hôte que celui qui sert le frontend, port 5000.
  // Ainsi, peu importe l'IP du PC (qui change à chaque redémarrage de la box),
  // le téléphone tape toujours la bonne adresse — plus besoin de modifier l'IP.
  apiUrl: `http://${window.location.hostname}:5000/api`,
};
