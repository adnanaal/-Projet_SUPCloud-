import axios from 'axios';
import { API_BASE_URL } from '../config';

const SHARES_URL = `${API_BASE_URL}/api/shares`;
const PUBLIC_URL = `${API_BASE_URL}/api/public/shares`;

const inFlightShares = new Map();

const getAuthHeader = () => ({
  headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
});

export const shareService = {
  // ----- Gestion des liens (propriétaire connecté) -----

  getShares: async () => {
    const response = await axios.get(SHARES_URL, getAuthHeader());
    return response.data.shares;
  },

  // Lien d'un fichier ou d'un dossier (null s'il n'est pas partagé)
  lookup: async (type, id) => {
    const response = await axios.get(SHARES_URL + '/lookup', {
      ...getAuthHeader(),
      params: { [type === 'file' ? 'fileId' : 'folderId']: id },
    });
    return response.data.share;
  },

  create: async (type, id, { expiresIn, canDownload }) => {
    const response = await axios.post(
      SHARES_URL,
      { [type === 'file' ? 'fileId' : 'folderId']: id, expiresIn, canDownload },
      getAuthHeader()
    );
    return response.data.share;
  },

  update: async (shareId, { expiresIn, canDownload }) => {
    const response = await axios.put(`${SHARES_URL}/${shareId}`, { expiresIn, canDownload }, getAuthHeader());
    return response.data.share;
  },

  remove: async (shareId) => {
    const response = await axios.delete(`${SHARES_URL}/${shareId}`, getAuthHeader());
    return response.data;
  },

  // ----- Consultation d'un lien (publique : aucun jeton de connexion n'est envoyé) -----

  // Les demandes identiques simultanées (ex. double exécution des effets de React en développement)
  // partagent une seule requête : une ouverture du lien ne doit compter qu'une consultation
  getPublicShare: (token, folderId) => {
    const key = `${token}|${folderId || ''}`;
    if (!inFlightShares.has(key)) {
      const request = axios
        .get(`${PUBLIC_URL}/${token}`, { params: folderId ? { folderId } : {} })
        .then((response) => response.data)
        .finally(() => inFlightShares.delete(key));
      inFlightShares.set(key, request);
    }
    return inFlightShares.get(key);
  },

  // Contenu d'un fichier pour l'aperçu dans la page
  getPublicFileContent: async (token, fileId) => {
    const response = await axios.get(`${PUBLIC_URL}/${token}/files/${fileId}/content`, { responseType: 'blob' });
    return response.data;
  },

  // Adresses de téléchargement : ouvertes directement par le navigateur (flux, sans tout charger en mémoire)
  fileDownloadUrl: (token, fileId) => `${PUBLIC_URL}/${token}/files/${fileId}/download`,
  folderDownloadUrl: (token, folderId) => `${PUBLIC_URL}/${token}/folders/${folderId}/download`,
};
