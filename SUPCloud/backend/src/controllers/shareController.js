const prisma = require('../config/database');
const AppError = require('../utils/AppError');
const { generateToken, computeExpiresAt, toShareDto } = require('../utils/shares');

const include = { file: true, folder: true };

const findOwnedShare = async (id, userId) => {
  const share = await prisma.shareLink.findFirst({ where: { id, userId }, include });
  if (!share) {
    throw new AppError(404, 'Lien de partage introuvable', 'NotFoundError');
  }
  return share;
};

/**
 * Lister les liens de partage de l'utilisateur (le plus récent en premier)
 */
const getShares = async (req, res, next) => {
  try {
    const shares = await prisma.shareLink.findMany({
      where: { userId: req.user.id },
      include,
      orderBy: { createdAt: 'desc' },
    });

    res.status(200).json({ shares: shares.map(toShareDto) });
  } catch (error) {
    next(error);
  }
};

/**
 * Retrouver le lien d'un fichier ou d'un dossier (share: null s'il n'est pas partagé)
 */
const lookupShare = async (req, res, next) => {
  try {
    const { fileId, folderId } = req.query;
    const share = await prisma.shareLink.findFirst({
      where: { userId: req.user.id, ...(fileId ? { fileId } : { folderId }) },
      include,
    });

    res.status(200).json({ share: share ? toShareDto(share) : null });
  } catch (error) {
    next(error);
  }
};

/**
 * Créer le lien de partage d'un fichier ou d'un dossier (un seul lien par élément)
 */
const createShare = async (req, res, next) => {
  try {
    const { fileId, folderId, expiresIn, canDownload } = req.body;

    const item = fileId
      ? await prisma.file.findFirst({ where: { id: fileId, userId: req.user.id, trashItemId: null } })
      : await prisma.folder.findFirst({ where: { id: folderId, userId: req.user.id, trashItemId: null } });

    if (!item) {
      throw new AppError(404, fileId ? 'Fichier introuvable' : 'Dossier introuvable', 'NotFoundError');
    }

    const existing = await prisma.shareLink.findFirst({ where: fileId ? { fileId } : { folderId } });
    if (existing) {
      throw new AppError(409, 'Cet élément est déjà partagé', 'ConflictError');
    }

    const share = await prisma.shareLink.create({
      data: {
        token: generateToken(),
        userId: req.user.id,
        ...(fileId ? { fileId } : { folderId }),
        canDownload,
        expiresAt: computeExpiresAt(expiresIn),
      },
      include,
    });

    res.status(201).json({ message: 'Lien de partage créé', share: toShareDto(share) });
  } catch (error) {
    next(error);
  }
};

/**
 * Modifier les options d'un lien (téléchargement autorisé, durée de validité à partir de maintenant)
 */
const updateShare = async (req, res, next) => {
  try {
    const { canDownload, expiresIn } = req.body;
    await findOwnedShare(req.params.id, req.user.id);

    const share = await prisma.shareLink.update({
      where: { id: req.params.id },
      data: {
        ...(canDownload !== undefined && { canDownload }),
        ...(expiresIn && expiresIn !== 'keep' && { expiresAt: computeExpiresAt(expiresIn) }),
      },
      include,
    });

    res.status(200).json({ message: 'Lien de partage mis à jour', share: toShareDto(share) });
  } catch (error) {
    next(error);
  }
};

/**
 * Arrêter le partage : le lien cesse immédiatement de fonctionner
 */
const deleteShare = async (req, res, next) => {
  try {
    await findOwnedShare(req.params.id, req.user.id);
    await prisma.shareLink.delete({ where: { id: req.params.id } });

    res.status(200).json({ message: 'Le partage est arrêté' });
  } catch (error) {
    next(error);
  }
};

module.exports = { getShares, lookupShare, createShare, updateShare, deleteShare };
