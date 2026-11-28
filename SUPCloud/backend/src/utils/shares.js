const crypto = require('crypto');
const prisma = require('../config/database');
const AppError = require('./AppError');

const HOUR = 60 * 60 * 1000;

// Durées de validité proposées pour un lien de partage (null = sans expiration)
const EXPIRATIONS = { '1h': HOUR, '1d': 24 * HOUR, '7d': 7 * 24 * HOUR, '30d': 30 * 24 * HOUR, never: null };

// Profondeur maximale remontée pour vérifier qu'un dossier appartient à l'arborescence partagée
const MAX_FOLDER_DEPTH = 100;

// Secret de 192 bits (32 caractères) : impossible à deviner, seul moyen d'accéder au contenu partagé
const generateToken = () => crypto.randomBytes(24).toString('base64url');

const computeExpiresAt = (expiresIn) => {
  const duration = EXPIRATIONS[expiresIn];
  return duration == null ? null : new Date(Date.now() + duration);
};

const isExpired = (share) => Boolean(share.expiresAt && share.expiresAt <= new Date());

const firstName = (name) => (name || '').trim().split(/\s+/)[0] || null;

/**
 * Retrouve un lien de partage utilisable à partir de son secret, avec l'élément partagé et son propriétaire.
 * Erreur 404 : lien inconnu, arrêté, ou contenu mis à la corbeille ; 410 : lien expiré.
 */
const loadActiveShare = async (token) => {
  const share = await prisma.shareLink.findUnique({
    where: { token },
    include: { file: true, folder: true, user: { select: { name: true } } },
  });

  if (!share) {
    throw new AppError(404, "Ce lien de partage n'existe pas ou a été arrêté", 'NotFoundError');
  }

  const item = share.file || share.folder;
  if (!item || item.trashItemId || item.userId !== share.userId) {
    throw new AppError(404, "Ce contenu n'est plus disponible", 'NotFoundError');
  }

  if (isExpired(share)) {
    throw new AppError(410, 'Ce lien de partage a expiré', 'GoneError');
  }

  return share;
};

/**
 * Vérifie qu'un dossier fait partie de l'arborescence d'un partage de dossier (le dossier partagé
 * lui-même ou l'un de ses descendants, tous du même propriétaire et hors corbeille).
 * Retourne { folder, breadcrumbs } (chemin depuis le dossier partagé), ou null.
 */
const findFolderInShare = async (share, folderId) => {
  if (!share.folderId) return null;

  const select = { id: true, name: true, parentId: true, updatedAt: true };
  const where = (id) => ({ id, userId: share.userId, trashItemId: null });

  const target = await prisma.folder.findFirst({ where: where(folderId), select });
  const breadcrumbs = [];
  let current = target;

  for (let depth = 0; current && depth < MAX_FOLDER_DEPTH; depth++) {
    breadcrumbs.unshift({ id: current.id, name: current.name });
    if (current.id === share.folderId) return { folder: target, breadcrumbs };
    current = current.parentId ? await prisma.folder.findFirst({ where: where(current.parentId), select }) : null;
  }

  return null;
};

/**
 * Retourne le fichier demandé s'il est bien couvert par le partage (le fichier partagé,
 * ou un fichier situé dans le dossier partagé ou l'un de ses sous-dossiers), sinon null.
 */
const findFileInShare = async (share, fileId) => {
  if (share.fileId) {
    return share.fileId === fileId ? share.file : null;
  }

  const file = await prisma.file.findFirst({ where: { id: fileId, userId: share.userId, trashItemId: null } });
  if (!file || !file.folderId) return null;

  return (await findFolderInShare(share, file.folderId)) ? file : null;
};

// Adresse publique du site (ex. https://cloud.exemple.fr ou http://192.168.1.20:5173), facultative :
// elle fixe l'adresse des liens de partage quelle que soit la façon dont le propriétaire ouvre l'application
const getPublicBaseUrl = () => (process.env.PUBLIC_URL || '').trim().replace(/\/+$/, '') || null;

/** Représentation d'un lien pour son propriétaire (le secret est inclus : il sert à construire l'adresse) */
const toShareDto = (share) => {
  const file = share.file;
  const item = file || share.folder;
  const baseUrl = getPublicBaseUrl();

  return {
    id: share.id,
    token: share.token,
    // Adresse complète si PUBLIC_URL est défini, sinon le frontend utilise l'adresse du site ouvert
    url: baseUrl ? `${baseUrl}/s/${share.token}` : null,
    type: share.fileId ? 'file' : 'folder',
    canDownload: share.canDownload,
    expiresAt: share.expiresAt,
    expired: isExpired(share),
    viewCount: share.viewCount,
    downloadCount: share.downloadCount,
    createdAt: share.createdAt,
    item: {
      id: item.id,
      name: item.name,
      updatedAt: item.updatedAt,
      inTrash: Boolean(item.trashItemId),
      ...(file && { mimeType: file.mimeType, size: Number(file.size) }),
    },
  };
};

module.exports = {
  EXPIRATIONS,
  generateToken,
  computeExpiresAt,
  isExpired,
  firstName,
  loadActiveShare,
  findFolderInShare,
  findFileInShare,
  toShareDto,
};
