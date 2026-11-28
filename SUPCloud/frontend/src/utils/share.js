// Adresse d'un lien de partage : celle imposée par le serveur (PUBLIC_URL) si elle existe, sinon l'adresse
// avec laquelle l'application est ouverte
export const getShareUrl = (share) => share.url || `${window.location.origin}/s/${share.token}`;

// « localhost » désigne l'ordinateur de celui qui ouvre le lien : un lien qui l'utilise ne marche que sur cet appareil
export const isLocalAddress = (url) => {
  try {
    const { hostname } = new URL(url);
    return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]' || hostname === '::1';
  } catch (error) {
    return false;
  }
};

export const EXPIRY_OPTIONS = [
  { value: '1h', label: '1 heure' },
  { value: '1d', label: '24 heures' },
  { value: '7d', label: '7 jours' },
  { value: '30d', label: '30 jours' },
  { value: 'never', label: 'Jamais' },
];

export const formatDateTime = (value) =>
  new Date(value).toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

// « Expire le … », « Expiré le … » ou « Sans expiration »
export const describeExpiry = (share) => {
  if (!share.expiresAt) return 'Sans expiration';
  return `${share.expired ? 'Expiré le' : 'Expire le'} ${formatDateTime(share.expiresAt)}`;
};

/**
 * Copie un texte dans le presse-papiers. Retourne true en cas de succès.
 * Repli sur une copie par sélection quand l'API moderne est indisponible (page non sécurisée).
 */
export const copyToClipboard = async (text) => {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (error) {
      // on essaie la méthode de repli
    }
  }

  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
  document.body.appendChild(area);
  area.select();

  let copied = false;
  try {
    copied = document.execCommand('copy');
  } catch (error) {
    copied = false;
  }
  document.body.removeChild(area);
  return copied;
};

// Lance le téléchargement d'une adresse sans quitter la page
export const triggerDownload = (url) => {
  const link = document.createElement('a');
  link.href = url;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};
