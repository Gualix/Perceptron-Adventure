import { useState } from 'react';
import { Compass, MapPin, Navigation, Sparkles, X } from 'lucide-react';
import { getCompanionSpecies } from '../../core/companionCatalog';
import {
  getLocationDossier,
  getLocationsByTerritory,
  TERRITORIES_CATALOG,
  type TerritoryId,
} from '../../core/territoryAtlas';
import type { WorldZoneId } from '../../core/worldManifest';

interface WorldAtlasModalProps {
  readonly currentZoneId: WorldZoneId;
  readonly onTravelToZone: (zoneId: WorldZoneId) => void;
  readonly onClose: () => void;
  readonly t: (key: string, params?: Readonly<Record<string, string | number>>) => string;
}

export function WorldAtlasModal({
  currentZoneId,
  onTravelToZone,
  onClose,
  t,
}: WorldAtlasModalProps) {
  const currentDossier = getLocationDossier(currentZoneId);
  const [selectedTerritory, setSelectedTerritory] = useState<TerritoryId>(
    currentDossier.territoryId
  );

  const locations = getLocationsByTerritory(selectedTerritory);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={t('e24.atlas.title')}
    >
      <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-slate-200 bg-[#f6f8fb] p-6 text-slate-800 shadow-[0_24px_64px_rgba(15,23,42,0.34)]">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700 shadow-inner">
              <Compass className="h-6 w-6" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold text-slate-900">
                  {t('e24.atlas.title')}
                </h2>
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-900">
                  5 · 26
                </span>
              </div>
              <p className="text-xs text-slate-600">{t('e24.atlas.subtitle')}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:bg-slate-100"
            aria-label={t('companion.close')}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 5 Territory Tabs */}
        <div className="mt-4 flex flex-wrap gap-2">
          {TERRITORIES_CATALOG.map((territory) => {
            const active = territory.id === selectedTerritory;
            return (
              <button
                key={territory.id}
                type="button"
                onClick={() => setSelectedTerritory(territory.id)}
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                  active
                    ? 'border-emerald-400 bg-emerald-100 text-emerald-950 shadow-sm'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-emerald-300'
                }`}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: territory.accentHex }}
                />
                <span>{t(territory.nameKey)}</span>
                <span className="rounded-full bg-white/80 px-1.5 py-0.5 text-[10px] text-slate-600">
                  {territory.expectedCount}
                </span>
              </button>
            );
          })}
        </div>

        {/* Location Cards Grid */}
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {locations.map((loc) => {
            const isHere = loc.id === currentZoneId;
            const residentSpecies = loc.primaryEncounterId
              ? getCompanionSpecies(loc.primaryEncounterId)
              : null;

            return (
              <div
                key={loc.id}
                className={`flex flex-col justify-between rounded-2xl border p-4 shadow-sm ${
                  isHere ? 'border-sky-400 bg-sky-50/70' : 'border-slate-200 bg-white'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900">{t(loc.nameKey)}</h3>
                    {isHere ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-sky-600 px-2 py-0.5 text-[10px] font-bold text-white">
                        <MapPin className="h-3 w-3" />
                        {t('e24.atlas.currentBadge')}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-xs leading-snug text-slate-600">
                    {t(loc.subtitleKey)}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600">
                      {loc.biome}
                    </span>
                    {residentSpecies ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                        <Sparkles className="h-3 w-3" />
                        <span>{t(residentSpecies.nameKey)}</span>
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="mt-3 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    disabled={isHere}
                    onClick={() => {
                      onTravelToZone(loc.id);
                      onClose();
                    }}
                    className={`inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                      isHere
                        ? 'cursor-default bg-slate-100 text-slate-400'
                        : 'bg-emerald-600 text-white hover:bg-emerald-700'
                    }`}
                  >
                    <Navigation className="h-3.5 w-3.5" />
                    {isHere ? t('e24.atlas.currentBadge') : t('e24.atlas.travelButton')}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
