// Adresse du backend (API REST et routes OAuth2), configurable avec VITE_API_URL (voir .env.example).
// Par défaut (variable absente ou vide) : la même adresse que le site. Le serveur web (nginx ou Vite en
// développement) transmet /api et /auth au backend : une seule adresse, un seul port, utilisable depuis
// n'importe quel appareil qui peut ouvrir le site.
export const API_BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
