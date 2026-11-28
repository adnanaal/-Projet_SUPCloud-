const { z } = require('zod');

// bcrypt ne prend en compte que les 72 premiers octets d'un mot de passe
const BCRYPT_MAX_BYTES = 72;

const trimmed = (value) => (typeof value === 'string' ? value.trim() : value);
// Racine (« Mes fichiers ») : le client peut envoyer null, une chaîne vide ou « null »
const emptyToNull = (value) => (value === '' || value === 'null' ? null : value);

const id = z.uuid({ error: 'Identifiant invalide' });
const optionalParentId = z.preprocess(emptyToNull, id.nullable().optional());

const email = z.preprocess(
  trimmed,
  z.email({ error: 'Adresse email invalide' }).max(254, { error: "L'adresse email est trop longue" })
);

const newPassword = z
  .string({ error: 'Le mot de passe est requis' })
  .min(6, { error: 'Le mot de passe doit contenir au moins 6 caractères' })
  .refine((value) => Buffer.byteLength(value, 'utf8') <= BCRYPT_MAX_BYTES, {
    error: `Le mot de passe ne doit pas dépasser ${BCRYPT_MAX_BYTES} octets`,
  });

// Mot de passe saisi pour vérification : pas de règle de longueur à révéler, seulement une borne
const passwordInput = z
  .string({ error: 'Le mot de passe est requis' })
  .min(1, { error: 'Le mot de passe est requis' })
  .max(1024, { error: 'Mot de passe trop long' });

const personName = z.preprocess(
  trimmed,
  z
    .string({ error: 'Le nom est requis' })
    .min(1, { error: 'Le nom est requis' })
    .max(100, { error: 'Le nom ne doit pas dépasser 100 caractères' })
);

// Nom de fichier ou de dossier : pas de séparateur de chemin (sinon une archive ZIP pourrait
// écrire hors du dossier d'extraction), ni caractère de contrôle, ni « . » / « .. »
const itemName = z.preprocess(
  trimmed,
  z
    .string({ error: 'Le nom est requis' })
    .min(1, { error: 'Le nom est requis' })
    .max(255, { error: 'Le nom ne doit pas dépasser 255 caractères' })
    .refine((value) => !/[\\/]/.test(value), { error: 'Le nom ne peut pas contenir les caractères / ou \\' })
    // eslint-disable-next-line no-control-regex
    .refine((value) => !/[\u0000-\u001f\u007f]/.test(value), { error: 'Le nom contient des caractères invalides' })
    .refine((value) => value !== '.' && value !== '..', { error: 'Ce nom est réservé' })
);

const idParams = z.object({ id });

// Secret d'un lien de partage (32 caractères base64url) : refus immédiat de tout autre format
const shareToken = z.string().regex(/^[A-Za-z0-9_-]{20,64}$/, { error: 'Lien de partage invalide' });
const expiresIn = z.enum(['1h', '1d', '7d', '30d', 'never'], { error: 'Durée de validité invalide' });

module.exports = {
  idParams,
  register: { body: z.object({ email, password: newPassword, name: personName }) },
  login: { body: z.object({ email, password: passwordInput }) },
  updateProfile: {
    body: z.object({
      name: personName.optional(),
      email: email.optional(),
      avatar: z
        .url({ protocol: /^https?$/, error: "L'avatar doit être une adresse http(s)" })
        .max(2048, { error: "L'adresse de l'avatar est trop longue" })
        .optional(),
    }),
  },
  changePassword: { body: z.object({ currentPassword: passwordInput, newPassword }) },
  deleteAccount: { body: z.object({ password: passwordInput.optional() }) },
  createFolder: { body: z.object({ name: itemName, parentId: optionalParentId }) },
  updateFolder: { params: idParams, body: z.object({ name: itemName.optional(), parentId: optionalParentId }) },
  moveFolder: { params: idParams, body: z.object({ parentId: optionalParentId }) },
  listFolders: { query: z.object({ parentId: optionalParentId }) },
  uploadFile: { body: z.object({ folderId: optionalParentId }) },
  listFiles: { query: z.object({ folderId: optionalParentId }) },
  renameFile: { params: idParams, body: z.object({ name: itemName }) },
  moveFile: { params: idParams, body: z.object({ folderId: optionalParentId }) },
  byId: { params: idParams },
  createShare: {
    body: z
      .object({
        fileId: id.optional(),
        folderId: id.optional(),
        expiresIn: expiresIn.default('7d'),
        canDownload: z.boolean({ error: 'Option de téléchargement invalide' }).default(true),
      })
      .refine((body) => Boolean(body.fileId) !== Boolean(body.folderId), {
        error: 'Indiquez un fichier ou un dossier à partager (un seul)',
      }),
  },
  lookupShare: {
    query: z
      .object({ fileId: id.optional(), folderId: id.optional() })
      .refine((query) => Boolean(query.fileId) !== Boolean(query.folderId), { error: 'Indiquez un fichier ou un dossier' }),
  },
  updateShare: {
    params: idParams,
    body: z.object({
      canDownload: z.boolean({ error: 'Option de téléchargement invalide' }).optional(),
      expiresIn: z.union([expiresIn, z.literal('keep')]).optional(),
    }),
  },
  publicShare: { params: z.object({ token: shareToken }), query: z.object({ folderId: id.optional() }) },
  publicShareFile: { params: z.object({ token: shareToken, fileId: id }) },
  publicShareFolder: { params: z.object({ token: shareToken, folderId: id }) },
  search: {
    query: z.object({
      q: z.preprocess(
        trimmed,
        z
          .string({ error: 'Le terme de recherche est requis' })
          .min(1, { error: 'Le terme de recherche est requis' })
          .max(100, { error: 'Le terme de recherche ne doit pas dépasser 100 caractères' })
      ),
      limit: z.coerce.number().int().min(1).max(100).optional().catch(undefined),
    }),
  },
};
