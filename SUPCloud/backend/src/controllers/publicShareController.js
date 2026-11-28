const fs = require('fs');
const prisma = require('../config/database');
const AppError = require('../utils/AppError');
const { resolveFilePath } = require('../utils/trash');
const { streamFolderZip } = require('../utils/zip');
const { firstName, loadActiveShare, findFolderInShare, findFileInShare } = require('../utils/shares');

// Les compteurs ne doivent jamais faire échouer une consultation
const count = (share, field) =>
  prisma.shareLink.updateMany({ where: { id: share.id }, data: { [field]: { increment: 1 } } }).catch(() => {});

const requireDownload = (share) => {
  if (!share.canDownload) {
    throw new AppError(403, "Le propriétaire n'autorise pas le téléchargement de ce lien", 'ForbiddenError');
  }
};

const toFileDto = (file) => ({
  id: file.id,
  name: file.name,
  mimeType: file.mimeType,
  size: Number(file.size),
  updatedAt: file.updatedAt,
});

const sendFile = (res, file) => {
  const physicalPath = resolveFilePath(file.path);
  if (!fs.existsSync(physicalPath)) {
    throw new AppError(404, 'Le fichier est introuvable sur le serveur', 'NotFoundError');
  }

  res.set('Cache-Control', 'no-store');
  res.download(physicalPath, file.name, (error) => {
    if (error && !res.headersSent) console.error('Erreur pendant le téléchargement partagé :', error);
  });
};

/**
 * Contenu d'un lien de partage : l'élément partagé et, pour un dossier, le contenu du dossier
 * consulté (le dossier partagé, ou un de ses sous-dossiers avec ?folderId=)
 */
const getShare = async (req, res, next) => {
  try {
    const share = await loadActiveShare(req.params.token);
    const { folderId } = req.query;

    const data = {
      share: {
        type: share.fileId ? 'file' : 'folder',
        canDownload: share.canDownload,
        expiresAt: share.expiresAt,
        ownerName: firstName(share.user.name),
      },
    };

    if (share.file) {
      data.item = toFileDto(share.file);
    } else {
      const found =
        folderId && folderId !== share.folderId
          ? await findFolderInShare(share, folderId)
          : { folder: share.folder, breadcrumbs: [{ id: share.folder.id, name: share.folder.name }] };

      if (!found) {
        throw new AppError(404, 'Dossier introuvable dans ce partage', 'NotFoundError');
      }

      const [folders, files] = await Promise.all([
        prisma.folder.findMany({
          where: { parentId: found.folder.id, userId: share.userId, trashItemId: null },
          select: { id: true, name: true, updatedAt: true },
          orderBy: { name: 'asc' },
        }),
        prisma.file.findMany({
          where: { folderId: found.folder.id, userId: share.userId, trashItemId: null },
          orderBy: { name: 'asc' },
        }),
      ]);

      data.item = { id: share.folder.id, name: share.folder.name };
      data.folder = { id: found.folder.id, name: found.folder.name };
      data.breadcrumbs = found.breadcrumbs;
      data.folders = folders;
      data.files = files.map(toFileDto);
    }

    // Une consultation = ouverture du lien (pas la navigation dans les sous-dossiers)
    if (!folderId) await count(share, 'viewCount');

    res.set('Cache-Control', 'no-store');
    res.status(200).json(data);
  } catch (error) {
    next(error);
  }
};

const getCoveredFile = async (req) => {
  const share = await loadActiveShare(req.params.token);
  const file = await findFileInShare(share, req.params.fileId);

  if (!file) {
    throw new AppError(404, 'Fichier introuvable dans ce partage', 'NotFoundError');
  }

  return { share, file };
};

/**
 * Contenu d'un fichier partagé pour l'aperçu dans la page (autorisé même en « aperçu seul »)
 */
const getFileContent = async (req, res, next) => {
  try {
    const { file } = await getCoveredFile(req);
    sendFile(res, file);
  } catch (error) {
    next(error);
  }
};

/**
 * Téléchargement d'un fichier partagé (refusé si le lien est en « aperçu seul »)
 */
const downloadSharedFile = async (req, res, next) => {
  try {
    const { share, file } = await getCoveredFile(req);
    requireDownload(share);
    await count(share, 'downloadCount');
    sendFile(res, file);
  } catch (error) {
    next(error);
  }
};

/**
 * Téléchargement d'un dossier partagé (ou de l'un de ses sous-dossiers) en archive ZIP
 */
const downloadSharedFolder = async (req, res, next) => {
  try {
    const share = await loadActiveShare(req.params.token);
    const found = await findFolderInShare(share, req.params.folderId);

    if (!found) {
      throw new AppError(404, 'Dossier introuvable dans ce partage', 'NotFoundError');
    }

    requireDownload(share);
    await count(share, 'downloadCount');
    await streamFolderZip(res, found.folder.id);
  } catch (error) {
    next(error);
  }
};

module.exports = { getShare, getFileContent, downloadSharedFile, downloadSharedFolder };
