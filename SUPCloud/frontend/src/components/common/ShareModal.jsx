import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { X, Share2, Link2, Copy, Check, Eye, Download, Clock, Trash2, Globe, AlertTriangle } from 'lucide-react';
import { shareService } from '../../services/shareService';
import { addToast, closeShareModal } from '../../store/uiSlice';
import { EXPIRY_OPTIONS, copyToClipboard, describeExpiry, getShareUrl, isLocalAddress } from '../../utils/share';

/**
 * Fenêtre « Partager » : créer, régler ou arrêter le lien public d'un fichier ou d'un dossier.
 * S'ouvre avec openShareModal({ item, type }).
 */
const ShareModal = () => {
  const dispatch = useDispatch();
  const { shareModalOpen, selectedItem: item, itemType } = useSelector((state) => state.ui);

  const [share, setShare] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [expiresIn, setExpiresIn] = useState('7d');
  const [canDownload, setCanDownload] = useState(true);

  const isFolder = itemType === 'folder';
  const close = () => dispatch(closeShareModal());

  const applyShare = (value) => {
    setShare(value);
    setExpiresIn(value ? 'keep' : '7d');
    setCanDownload(value ? value.canDownload : true);
  };

  // Charger le lien existant à l'ouverture
  useEffect(() => {
    if (!shareModalOpen || !item) return undefined;

    let cancelled = false;
    setLoading(true);
    setError('');
    setCopied(false);
    setShare(null);

    shareService
      .lookup(itemType, item.id)
      .then((value) => !cancelled && applyShare(value))
      .catch((err) => !cancelled && setError(err.response?.data?.message || 'Impossible de charger le partage'))
      .finally(() => !cancelled && setLoading(false));

    return () => {
      cancelled = true;
    };
  }, [shareModalOpen, item?.id, itemType]);

  useEffect(() => {
    if (!shareModalOpen) return undefined;
    const onKeyDown = (e) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [shareModalOpen]);

  if (!shareModalOpen || !item) return null;

  const url = share ? getShareUrl(share) : '';
  const localOnly = share && isLocalAddress(url);
  const changed = share && (canDownload !== share.canDownload || expiresIn !== 'keep');

  const copyLink = async (text = url) => {
    const done = await copyToClipboard(text);
    setCopied(done);
    dispatch(addToast({ message: done ? 'Lien copié dans le presse-papiers' : 'Copie impossible : sélectionnez le lien', type: done ? 'success' : 'error' }));
    if (done) setTimeout(() => setCopied(false), 2500);
  };

  const run = async (action, onDone) => {
    setSaving(true);
    setError('');
    try {
      await onDone(await action());
    } catch (err) {
      setError(err.response?.data?.message || 'Une erreur est survenue');
    } finally {
      setSaving(false);
    }
  };

  const handleCreate = () =>
    run(
      () => shareService.create(itemType, item.id, { expiresIn, canDownload }),
      async (created) => {
        applyShare(created);
        await copyLink(getShareUrl(created));
      }
    );

  const handleSave = () =>
    run(
      () => shareService.update(share.id, { expiresIn, canDownload }),
      (updated) => {
        applyShare(updated);
        dispatch(addToast({ message: 'Options du lien enregistrées', type: 'success' }));
      }
    );

  const handleStop = () => {
    if (!window.confirm(`Arrêter le partage de « ${item.name} » ?\nLe lien cessera immédiatement de fonctionner.`)) return;
    run(
      () => shareService.remove(share.id),
      () => {
        dispatch(addToast({ message: 'Le partage est arrêté', type: 'success' }));
        close();
      }
    );
  };

  const expiryChoices = share
    ? [{ value: 'keep', label: `Conserver (${describeExpiry(share).toLowerCase()})` }, ...EXPIRY_OPTIONS]
    : EXPIRY_OPTIONS;

  return (
    <div className="fixed inset-0 bg-brand-950/40 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-fade-in" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="animate-scale-in bg-white rounded-2xl shadow-2xl shadow-brand-900/20 w-full max-w-lg max-h-[92vh] overflow-y-auto" role="dialog" aria-label="Partager">
        {/* En-tête */}
        <div className="flex items-center justify-between gap-3 p-5 border-b border-gray-100">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-md shadow-brand-500/30">
              <Share2 size={20} />
            </span>
            <div className="min-w-0">
              <h2 className="text-lg font-semibold text-gray-900">Partager par lien</h2>
              <p className="text-sm text-gray-500 truncate" title={item.name}>{item.name}</p>
            </div>
          </div>
          <button onClick={close} className="p-2 rounded-lg text-gray-500 hover:bg-gray-100" aria-label="Fermer">
            <X size={20} />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {loading ? (
            <div className="flex justify-center py-10">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-600" />
            </div>
          ) : (
            <>
              {error && <div className="animate-fade-in rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

              {share ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 rounded-xl border border-brand-100 bg-brand-50/60 p-2">
                    <Link2 size={18} className="ml-2 flex-shrink-0 text-brand-600" />
                    <input
                      readOnly
                      value={url}
                      onFocus={(e) => e.target.select()}
                      aria-label="Adresse du lien de partage"
                      className="min-w-0 flex-1 bg-transparent text-sm text-gray-800 outline-none"
                    />
                    <button
                      onClick={() => copyLink()}
                      className="flex flex-shrink-0 items-center gap-1.5 rounded-lg bg-gradient-to-r from-brand-600 to-brand-700 px-3 py-2 text-sm font-medium text-white shadow-sm transition hover:shadow-md"
                    >
                      {copied ? <Check size={16} /> : <Copy size={16} />}
                      {copied ? 'Copié' : 'Copier'}
                    </button>
                  </div>
                  {localOnly && (
                    <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                      <AlertTriangle size={16} className="mt-0.5 flex-shrink-0" />
                      <p>
                        Ce lien utilise <strong>localhost</strong> : il ne fonctionnera que sur cet ordinateur. Pour le partager avec un autre
                        appareil, ouvrez SUPCloud avec l'adresse de cet ordinateur sur le réseau (ex. <code>http://192.168.1.20:5173</code>) puis
                        copiez de nouveau le lien, ou utilisez le site mis en ligne.
                      </p>
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500">
                    <span className={`flex items-center gap-1 ${share.expired ? 'font-medium text-red-600' : ''}`}>
                      <Clock size={14} /> {describeExpiry(share)}
                    </span>
                    <span>{share.viewCount} consultation{share.viewCount > 1 ? 's' : ''}</span>
                    <span>{share.downloadCount} téléchargement{share.downloadCount > 1 ? 's' : ''}</span>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-3 rounded-xl border border-gray-200 bg-gray-50 p-4 text-sm text-gray-600">
                  <Globe size={18} className="mt-0.5 flex-shrink-0 text-brand-600" />
                  <p>
                    Toute personne disposant du lien pourra consulter {isFolder ? 'ce dossier' : 'ce fichier'}, sans compte SUPCloud.
                    Choisissez ce qu'elle pourra faire.
                  </p>
                </div>
              )}

              {/* Options */}
              <div>
                <label htmlFor="share-expiry" className="mb-1.5 block text-sm font-medium text-gray-700">Validité du lien</label>
                <select
                  id="share-expiry"
                  value={expiresIn}
                  onChange={(e) => setExpiresIn(e.target.value)}
                  className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-100"
                >
                  {expiryChoices.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </div>

              <fieldset>
                <legend className="mb-1.5 text-sm font-medium text-gray-700">Ce que peut faire le destinataire</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {[
                    { value: true, icon: Download, title: 'Consulter et télécharger', text: isFolder ? 'Parcourir, ouvrir et télécharger en ZIP' : "Voir l'aperçu et enregistrer le fichier" },
                    { value: false, icon: Eye, title: 'Aperçu seul', text: 'Consulter dans la page, sans bouton de téléchargement' },
                  ].map(({ value, icon: Icon, title, text }) => (
                    <label
                      key={String(value)}
                      className={`flex cursor-pointer gap-3 rounded-xl border p-3 transition ${
                        canDownload === value ? 'border-brand-500 bg-brand-50 ring-2 ring-brand-100' : 'border-gray-200 hover:border-brand-200'
                      }`}
                    >
                      <input type="radio" name="share-permission" checked={canDownload === value} onChange={() => setCanDownload(value)} className="sr-only" />
                      <Icon size={18} className={`mt-0.5 flex-shrink-0 ${canDownload === value ? 'text-brand-600' : 'text-gray-400'}`} />
                      <span>
                        <span className="block text-sm font-medium text-gray-900">{title}</span>
                        <span className="block text-xs text-gray-500">{text}</span>
                      </span>
                    </label>
                  ))}
                </div>
                {!canDownload && (
                  <p className="mt-2 text-xs text-gray-500">
                    Le bouton de téléchargement est masqué, mais le contenu affiché reste techniquement enregistrable par un destinataire averti : ne partagez ainsi que ce que vous acceptez de lui montrer.
                  </p>
                )}
              </fieldset>
            </>
          )}
        </div>

        {/* Actions */}
        {!loading && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 bg-gray-50/60 p-4 rounded-b-2xl">
            {share ? (
              <button onClick={handleStop} disabled={saving} className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50">
                <Trash2 size={16} /> Arrêter le partage
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-2">
              <button onClick={close} className="rounded-lg px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100">
                {share ? 'Fermer' : 'Annuler'}
              </button>
              {share ? (
                <button
                  onClick={handleSave}
                  disabled={saving || !changed}
                  className="rounded-lg bg-gradient-to-r from-brand-600 to-brand-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving ? 'Enregistrement...' : 'Enregistrer'}
                </button>
              ) : (
                <button
                  onClick={handleCreate}
                  disabled={saving}
                  className="rounded-lg bg-gradient-to-r from-brand-600 to-brand-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:shadow-md disabled:opacity-50"
                >
                  {saving ? 'Création...' : 'Créer le lien'}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ShareModal;
