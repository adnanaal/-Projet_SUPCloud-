import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Folder, Share2, Copy, Settings2, Link2Off, Eye, Download, Clock, ExternalLink, Trash } from 'lucide-react';
import MainLayout from '../components/layout/MainLayout';
import FileIcon from '../components/common/FileIcon';
import { shareService } from '../services/shareService';
import { addToast, openShareModal } from '../store/uiSlice';
import { copyToClipboard, describeExpiry, getShareUrl } from '../utils/share';
import { formatBytes } from '../utils/formatBytes';

const Badge = ({ tone = 'gray', icon: Icon, children }) => {
  const tones = {
    gray: 'bg-gray-100 text-gray-700',
    brand: 'bg-brand-50 text-brand-700 ring-1 ring-brand-100',
    red: 'bg-red-50 text-red-700 ring-1 ring-red-100',
    amber: 'bg-amber-50 text-amber-700 ring-1 ring-amber-100',
  };
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${tones[tone]}`}>
      {Icon && <Icon size={12} />}
      {children}
    </span>
  );
};

const SharedPage = () => {
  const dispatch = useDispatch();
  const { shareModalOpen } = useSelector((state) => state.ui);
  const [shares, setShares] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      setShares(await shareService.getShares());
    } catch (error) {
      dispatch(addToast({ message: error.response?.data?.message || 'Impossible de charger vos partages', type: 'error' }));
    } finally {
      setLoading(false);
    }
  };

  // Chargement à l'ouverture, puis à chaque fermeture de la fenêtre « Partager » (liens modifiés ou arrêtés)
  useEffect(() => {
    if (!shareModalOpen) load();
  }, [shareModalOpen]);

  const handleCopy = async (share) => {
    const done = await copyToClipboard(getShareUrl(share));
    dispatch(addToast({ message: done ? 'Lien copié dans le presse-papiers' : 'Copie impossible', type: done ? 'success' : 'error' }));
  };

  const handleManage = (share) => dispatch(openShareModal({ item: share.item, type: share.type }));

  const handleStop = async (share) => {
    if (!window.confirm(`Arrêter le partage de « ${share.item.name} » ?\nLe lien cessera immédiatement de fonctionner.`)) return;
    try {
      await shareService.remove(share.id);
      setShares((current) => current.filter((s) => s.id !== share.id));
      dispatch(addToast({ message: 'Le partage est arrêté', type: 'success' }));
    } catch (error) {
      dispatch(addToast({ message: error.response?.data?.message || "Impossible d'arrêter le partage", type: 'error' }));
    }
  };

  return (
    <MainLayout>
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Partagés</h2>
        <p className="text-gray-600">Les fichiers et dossiers que vous partagez par lien public</p>
      </div>

      {loading ? (
        <div className="text-center py-12">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-brand-50 to-brand-100 rounded-2xl mb-4 shadow-sm ring-1 ring-brand-100 animate-float">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-600"></div>
          </div>
          <p className="text-gray-600">Chargement...</p>
        </div>
      ) : shares.length === 0 ? (
        <div className="text-center py-12">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-brand-50 to-brand-100 rounded-2xl mb-4 shadow-sm ring-1 ring-brand-100 animate-float">
            <Share2 className="h-8 w-8 text-brand-600" />
          </div>
          <p className="text-gray-700 font-medium mb-2">Aucun partage pour le moment</p>
          <p className="text-sm text-gray-500 max-w-md mx-auto">
            Ouvrez le menu « ⋮ » d'un fichier ou d'un dossier dans Mes fichiers, puis choisissez « Partager » pour créer un lien.
          </p>
        </div>
      ) : (
        <ul className="stagger space-y-3">
          {shares.map((share) => {
            const isFolder = share.type === 'folder';
            const inactive = share.expired || share.item.inTrash;
            return (
              <li key={share.id} className={`rounded-2xl border bg-white p-4 shadow-sm transition-all hover:shadow-lg hover:shadow-brand-500/10 ${inactive ? 'border-gray-200 opacity-80' : 'border-gray-200/80 hover:border-brand-200'}`}>
                <div className="flex flex-wrap items-start gap-4">
                  <div className="flex min-w-0 flex-1 basis-64 items-start gap-3">
                    <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-50 to-brand-100">
                      {isFolder ? <Folder size={22} className="text-brand-600" /> : <FileIcon type={share.item.mimeType} size={22} className="text-brand-600" />}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-medium text-gray-900" title={share.item.name}>{share.item.name}</p>
                      <p className="text-xs text-gray-500">
                        {isFolder ? 'Dossier' : formatBytes(share.item.size)} · partagé le {new Date(share.createdAt).toLocaleDateString('fr-FR')}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {share.item.inTrash && <Badge tone="amber" icon={Trash}>Dans la corbeille : lien inactif</Badge>}
                        <Badge tone={share.expired ? 'red' : 'gray'} icon={Clock}>{describeExpiry(share)}</Badge>
                        <Badge tone="brand" icon={share.canDownload ? Download : Eye}>{share.canDownload ? 'Téléchargement autorisé' : 'Aperçu seul'}</Badge>
                      </div>
                      <p className="mt-2 text-xs text-gray-500">
                        {share.viewCount} consultation{share.viewCount > 1 ? 's' : ''} · {share.downloadCount} téléchargement{share.downloadCount > 1 ? 's' : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button onClick={() => handleCopy(share)} className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-brand-600 to-brand-700 px-3 py-2 text-sm font-medium text-white shadow-sm transition hover:shadow-md">
                      <Copy size={15} /> Copier le lien
                    </button>
                    <a href={getShareUrl(share)} target="_blank" rel="noopener noreferrer" title="Ouvrir le lien comme un visiteur" aria-label="Ouvrir le lien dans un nouvel onglet" className="rounded-lg border border-gray-200 p-2 text-gray-600 transition hover:border-brand-200 hover:text-brand-700">
                      <ExternalLink size={16} />
                    </a>
                    <button onClick={() => handleManage(share)} title="Modifier les options" aria-label="Modifier les options du lien" className="rounded-lg border border-gray-200 p-2 text-gray-600 transition hover:border-brand-200 hover:text-brand-700">
                      <Settings2 size={16} />
                    </button>
                    <button onClick={() => handleStop(share)} title="Arrêter le partage" aria-label="Arrêter le partage" className="rounded-lg border border-gray-200 p-2 text-red-600 transition hover:border-red-200 hover:bg-red-50">
                      <Link2Off size={16} />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </MainLayout>
  );
};

export default SharedPage;
