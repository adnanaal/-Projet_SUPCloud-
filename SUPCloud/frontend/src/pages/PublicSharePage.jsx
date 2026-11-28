import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { ChevronRight, Clock, Download, Eye, Folder, FolderOpen, Home, Link as LinkIcon, Link2Off, Hourglass, ShieldAlert, Share2 } from 'lucide-react';
import FileIcon from '../components/common/FileIcon';
import FileViewerModal from '../components/common/FileViewerModal';
import { shareService } from '../services/shareService';
import { formatBytes } from '../utils/formatBytes';
import { formatDateTime, triggerDownload } from '../utils/share';

const ERRORS = {
  404: { icon: Link2Off, title: 'Lien introuvable', text: "Ce lien n'existe pas, ou son propriétaire a arrêté le partage. Vérifiez l'adresse ou demandez un nouveau lien." },
  410: { icon: Hourglass, title: 'Ce lien a expiré', text: 'Le propriétaire avait fixé une durée de validité qui est dépassée. Demandez-lui de vous envoyer un nouveau lien.' },
  429: { icon: ShieldAlert, title: 'Trop de requêtes', text: 'Vous avez consulté ce lien très souvent en peu de temps. Patientez une minute puis réessayez.' },
};

const PublicSharePage = () => {
  const { token } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const folderId = searchParams.get('dossier');
  const { isAuthenticated } = useSelector((state) => state.auth);

  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [viewerFile, setViewerFile] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    shareService
      .getPublicShare(token, folderId)
      .then((result) => {
        if (cancelled) return;
        setData(result);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        // Un sous-dossier introuvable (adresse modifiée, dossier supprimé) ne doit pas masquer le reste du partage :
        // retour à la racine. Si le lien lui-même est invalide, la nouvelle requête affichera l'erreur.
        if (folderId && err.response?.status === 404) {
          setSearchParams({}, { replace: true });
          return;
        }
        setError(err.response?.status || 0);
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [token, folderId]);

  const fetchBlob = useCallback((fileId) => shareService.getPublicFileContent(token, fileId), [token]);
  const downloadFile = (file) => triggerDownload(shareService.fileDownloadUrl(token, file.id));
  const openFolder = (id) => setSearchParams(id && id !== data.item.id ? { dossier: id } : {});

  const isFolder = data?.share.type === 'folder';
  const canDownload = data?.share.canDownload;
  const viewerFiles = isFolder ? data.files : data ? [data.item] : [];

  return (
    <div className="relative isolate min-h-screen overflow-x-hidden bg-slate-50">
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="absolute -right-40 -top-40 h-[32rem] w-[32rem] animate-blob rounded-full bg-brand-200/40 blur-3xl" />
        <div className="absolute -bottom-48 -left-24 h-[30rem] w-[30rem] animate-blob rounded-full bg-sky-200/40 blur-3xl" style={{ animationDelay: '-8s' }} />
      </div>

      <header className="border-b border-gray-200/70 bg-white/80 backdrop-blur-lg">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link to="/" aria-label="SUPCloud, accueil"><img src="/supcloud.png" alt="SUPCloud" className="h-10" /></Link>
          <Link
            to={isAuthenticated ? '/home' : '/login'}
            className="rounded-lg bg-gradient-to-r from-brand-600 to-brand-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:shadow-md"
          >
            {isAuthenticated ? 'Ouvrir mon espace' : 'Se connecter'}
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
        {loading && !data && !error ? (
          <div className="py-24 text-center">
            <div className="mb-4 inline-flex h-16 w-16 animate-float items-center justify-center rounded-2xl bg-gradient-to-br from-brand-50 to-brand-100 shadow-sm ring-1 ring-brand-100">
              <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-brand-600" />
            </div>
            <p className="text-gray-600">Ouverture du lien...</p>
          </div>
        ) : error !== null && !data ? (
          (() => {
            const { icon: Icon, title, text } = ERRORS[error] || { icon: LinkIcon, title: 'Lien indisponible', text: "Impossible d'ouvrir ce lien pour le moment. Réessayez dans un instant." };
            return (
              <div className="mx-auto max-w-md animate-scale-in rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-xl shadow-brand-900/5">
                <div className="mb-5 inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-50 to-brand-100 ring-1 ring-brand-100">
                  <Icon className="h-8 w-8 text-brand-600" />
                </div>
                <h1 className="mb-2 text-2xl font-bold text-gray-900">{title}</h1>
                <p className="mb-6 text-gray-600">{text}</p>
                <Link to="/" className="inline-block rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-medium text-gray-700 transition hover:border-brand-300 hover:text-brand-700">
                  Découvrir SUPCloud
                </Link>
              </div>
            );
          })()
        ) : data ? (
          <div className="animate-page-in">
            {/* Carte d'en-tête */}
            <div className="rounded-2xl border border-gray-200/80 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex flex-wrap items-center gap-4">
                <span className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-lg shadow-brand-500/30">
                  {isFolder ? <Folder size={28} /> : <FileIcon type={data.item.mimeType} size={28} className="text-white" />}
                </span>
                <div className="min-w-0 flex-1 basis-56">
                  <h1 className="break-words text-xl font-bold text-gray-900 sm:text-2xl">{data.item.name}</h1>
                  <p className="mt-1 text-sm text-gray-500">
                    {!isFolder && <>{formatBytes(data.item.size)} · </>}
                    {data.share.ownerName ? <>Partagé par {data.share.ownerName}</> : 'Partagé avec vous'}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-0.5 font-medium text-brand-700 ring-1 ring-brand-100">
                      {canDownload ? <Download size={12} /> : <Eye size={12} />}
                      {canDownload ? 'Téléchargement autorisé' : 'Aperçu seul'}
                    </span>
                    {data.share.expiresAt && (
                      <span className="inline-flex items-center gap-1 text-gray-500"><Clock size={12} /> Disponible jusqu'au {formatDateTime(data.share.expiresAt)}</span>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {!isFolder && (
                    <button onClick={() => setViewerFile(data.item)} className="flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:border-brand-300 hover:text-brand-700">
                      <Eye size={16} /> Aperçu
                    </button>
                  )}
                  {canDownload && (
                    <button
                      onClick={() => triggerDownload(isFolder ? shareService.folderDownloadUrl(token, data.folder.id) : shareService.fileDownloadUrl(token, data.item.id))}
                      className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-brand-600 to-brand-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                    >
                      <Download size={16} /> {isFolder ? 'Télécharger en ZIP' : 'Télécharger'}
                    </button>
                  )}
                </div>
              </div>
              {!isFolder && !canDownload && (
                <p className="mt-4 rounded-lg bg-gray-50 px-3 py-2 text-sm text-gray-600">
                  Le propriétaire a limité ce lien à la consultation : le téléchargement n'est pas proposé.
                </p>
              )}
            </div>

            {/* Contenu d'un dossier partagé */}
            {isFolder && (
              <div className="mt-6">
                <nav aria-label="Chemin" className="mb-4 flex flex-wrap items-center gap-1 text-sm">
                  <Home size={16} className="text-gray-400" />
                  {data.breadcrumbs.map((crumb, index) => {
                    const last = index === data.breadcrumbs.length - 1;
                    return (
                      <React.Fragment key={crumb.id}>
                        <ChevronRight size={14} className="text-gray-300" />
                        {last ? (
                          <span className="font-medium text-gray-900">{crumb.name}</span>
                        ) : (
                          <button onClick={() => openFolder(crumb.id)} className="rounded px-1 text-brand-700 hover:bg-brand-50">{crumb.name}</button>
                        )}
                      </React.Fragment>
                    );
                  })}
                </nav>

                {data.folders.length === 0 && data.files.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-gray-300 bg-white/60 py-14 text-center">
                    <FolderOpen className="mx-auto mb-3 h-10 w-10 text-gray-300" />
                    <p className="text-gray-600">Ce dossier est vide</p>
                  </div>
                ) : (
                  <ul className="stagger divide-y divide-gray-100 overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-sm">
                    {data.folders.map((folder) => (
                      <li key={folder.id}>
                        <button onClick={() => openFolder(folder.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-brand-50/60">
                          <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-brand-50 to-brand-100"><Folder size={18} className="text-brand-600" /></span>
                          <span className="min-w-0 flex-1 truncate font-medium text-gray-900" title={folder.name}>{folder.name}</span>
                          <ChevronRight size={16} className="flex-shrink-0 text-gray-300" />
                        </button>
                      </li>
                    ))}
                    {data.files.map((file) => (
                      <li key={file.id} className="flex items-center gap-1 pr-2 transition hover:bg-brand-50/60">
                        <button onClick={() => setViewerFile(file)} className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3 text-left">
                          <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-brand-50 to-brand-100"><FileIcon type={file.mimeType} size={18} className="text-brand-600" /></span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-medium text-gray-900" title={file.name}>{file.name}</span>
                            <span className="block text-xs text-gray-500">{formatBytes(file.size)} · {new Date(file.updatedAt).toLocaleDateString('fr-FR')}</span>
                          </span>
                        </button>
                        {canDownload && (
                          <button onClick={() => downloadFile(file)} title="Télécharger" aria-label={`Télécharger ${file.name}`} className="flex-shrink-0 rounded-lg p-2 text-gray-500 transition hover:bg-white hover:text-brand-700">
                            <Download size={18} />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <p className="mt-10 flex items-center justify-center gap-2 text-center text-sm text-gray-500">
              <Share2 size={14} /> Partagé avec SUPCloud, votre stockage cloud sécurisé.
              {!isAuthenticated && <Link to="/register" className="font-medium text-brand-700 hover:underline">Créer un compte gratuit</Link>}
            </p>
          </div>
        ) : null}
      </main>

      <FileViewerModal
        isOpen={Boolean(viewerFile)}
        onClose={() => setViewerFile(null)}
        file={viewerFile}
        files={viewerFiles}
        onNavigate={setViewerFile}
        fetchBlob={fetchBlob}
        canDownload={Boolean(canDownload)}
        onDownload={downloadFile}
      />
    </div>
  );
};

export default PublicSharePage;
