import {
  BODY_BUILD_DEFAULT,
  BODY_BUILD_MAX,
  BODY_BUILD_MIN,
  BODY_BUILD_PRESETS,
  BODY_HEIGHT_DEFAULT,
  BODY_HEIGHT_MAX,
  BODY_HEIGHT_MIN,
  BODY_HEIGHT_PRESETS,
  BODY_SILHOUETTE_DEFAULT,
  BODY_SILHOUETTE_OPTIONS,
  type BodySilhouetteId,
} from '../../content/avatarCatalog';

export interface BodyProportionsControlsProps {
  readonly bodyHeight?: number;
  readonly bodyBuild?: number;
  readonly bodySilhouette?: BodySilhouetteId;
  readonly onChangeHeight: (height: number) => void;
  readonly onChangeBuild: (build: number) => void;
  readonly onChangeSilhouette?: (silhouette: BodySilhouetteId) => void;
  readonly testIdPrefix?: string;
  readonly t: (key: string, params?: Readonly<Record<string, string | number>>) => string;
}

export function BodyProportionsControls({
  bodyHeight = BODY_HEIGHT_DEFAULT,
  bodyBuild = BODY_BUILD_DEFAULT,
  bodySilhouette = BODY_SILHOUETTE_DEFAULT,
  onChangeHeight,
  onChangeBuild,
  onChangeSilhouette,
  testIdPrefix = 'body',
  t,
}: BodyProportionsControlsProps) {
  const heightValue = Math.max(
    BODY_HEIGHT_MIN,
    Math.min(
      BODY_HEIGHT_MAX,
      Number.isFinite(bodyHeight) ? bodyHeight : BODY_HEIGHT_DEFAULT
    )
  );
  const buildValue = Math.max(
    BODY_BUILD_MIN,
    Math.min(BODY_BUILD_MAX, Number.isFinite(bodyBuild) ? bodyBuild : BODY_BUILD_DEFAULT)
  );

  return (
    <div className="space-y-3.5 rounded-2xl border border-white/12 bg-[#081730]/55 p-3.5">
      {/* Silhouette (Estándar / Esbelta / Atlética) */}
      {onChangeSilhouette && (
        <>
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-100">
                {t('creatorStudio.bodySilhouetteLabel')}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {BODY_SILHOUETTE_OPTIONS.map((opt) => {
                const isActive = bodySilhouette === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={isActive}
                    data-testid={`${testIdPrefix}-silhouette-${opt.id}`}
                    onClick={() => onChangeSilhouette(opt.id)}
                    className={`min-h-[30px] cursor-pointer rounded-lg px-2 py-1 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                      isActive ? 'creator-chip-active' : 'creator-chip-idle'
                    }`}
                  >
                    {t(opt.labelKey)}
                  </button>
                );
              })}
            </div>
          </div>
          <div aria-hidden="true" className="h-px bg-white/10" />
        </>
      )}

      {/* Height (Altura) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor={`${testIdPrefix}-height-slider`}
            className="text-xs font-bold text-slate-100"
          >
            {t('creatorStudio.bodyHeightLabel')}
          </label>
          <span className="rounded-md bg-white/8 px-2 py-0.5 text-[11px] font-bold tabular-nums text-[#f0c46c]">
            {Math.round(heightValue * 100)}%
          </span>
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          {BODY_HEIGHT_PRESETS.map((preset) => {
            const isActive = Math.abs(heightValue - preset.value) < 0.02;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={isActive}
                data-testid={`${testIdPrefix}-height-preset-${preset.id}`}
                onClick={() => onChangeHeight(preset.value)}
                className={`min-h-[30px] cursor-pointer rounded-lg px-2 py-1 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                  isActive ? 'creator-chip-active' : 'creator-chip-idle'
                }`}
              >
                {t(preset.labelKey)}
              </button>
            );
          })}
        </div>

        <input
          id={`${testIdPrefix}-height-slider`}
          data-testid={`${testIdPrefix}-height-slider`}
          type="range"
          min={BODY_HEIGHT_MIN}
          max={BODY_HEIGHT_MAX}
          step={0.01}
          value={heightValue}
          onChange={(e) => onChangeHeight(Number(e.target.value))}
          className="settings-range w-full cursor-pointer"
        />
      </div>

      <div aria-hidden="true" className="h-px bg-white/10" />

      {/* Build / Silhouette (Complexión: más flaco o más gordo) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor={`${testIdPrefix}-build-slider`}
            className="text-xs font-bold text-slate-100"
          >
            {t('creatorStudio.bodyBuildLabel')}
          </label>
          <span className="rounded-md bg-white/8 px-2 py-0.5 text-[11px] font-bold tabular-nums text-[#8bc2f5]">
            {Math.round(buildValue * 100)}%
          </span>
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          {BODY_BUILD_PRESETS.map((preset) => {
            const isActive = Math.abs(buildValue - preset.value) < 0.02;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={isActive}
                data-testid={`${testIdPrefix}-build-preset-${preset.id}`}
                onClick={() => onChangeBuild(preset.value)}
                className={`min-h-[30px] cursor-pointer rounded-lg px-2 py-1 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                  isActive ? 'creator-chip-active' : 'creator-chip-idle'
                }`}
              >
                {t(preset.labelKey)}
              </button>
            );
          })}
        </div>

        <input
          id={`${testIdPrefix}-build-slider`}
          data-testid={`${testIdPrefix}-build-slider`}
          type="range"
          min={BODY_BUILD_MIN}
          max={BODY_BUILD_MAX}
          step={0.01}
          value={buildValue}
          onChange={(e) => onChangeBuild(Number(e.target.value))}
          className="settings-range w-full cursor-pointer"
        />
      </div>
    </div>
  );
}
