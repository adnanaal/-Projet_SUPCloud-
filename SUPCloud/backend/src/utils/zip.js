const fs = require('fs');
const archiver = require('archiver');
const prisma = require('../config/database');
const { resolveFilePath } = require('./trash');

/**
 * Envoie un dossier et toute son arborescence (hors corbeille) sous forme d'archive ZIP,
 * générée à la volée. Les droits d'accès doivent avoir été vérifiés par l'appelant.
 */
const streamFolderZip = async (res, folderId) => {
  const root = await prisma.folder.findUnique({ where: { id: folderId }, select: { id: true, name: true } });

  res.attachment(`${root.name}.zip`);
  res.set('Cache-Control', 'no-store');

  const archive = archiver('zip', { zlib: { level: 6 } });
  archive.on('error', (error) => {
    console.error("Erreur pendant la création de l'archive ZIP :", error);
    res.destroy(error);
  });
  archive.pipe(res);

  const addFolder = async (id, prefix) => {
    const [files, children] = await Promise.all([
      prisma.file.findMany({ where: { folderId: id, trashItemId: null } }),
      prisma.folder.findMany({ where: { parentId: id, trashItemId: null } }),
    ]);

    for (const file of files) {
      const filePath = resolveFilePath(file.path);
      if (fs.existsSync(filePath)) {
        archive.file(filePath, { name: `${prefix}/${file.name}` });
      }
    }

    for (const child of children) {
      await addFolder(child.id, `${prefix}/${child.name}`);
    }
  };

  await addFolder(root.id, root.name);
  await archive.finalize();
};

module.exports = { streamFolderZip };
