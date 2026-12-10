import {
  CANONICAL_MITO_APPEARANCE,
  EYE_COLOR_OPTIONS,
  HAIR_COLOR_OPTIONS,
  resolveAccessoryPalette,
  resolveOutfitPalette,
  SKIN_TONE_OPTIONS,
  type AvatarAppearance,
} from '../../content/avatarCatalog';

function findColor<
  T extends {
    readonly id: string;
    readonly primaryHex: string;
    readonly shadeHex: string;
    readonly accentHex?: string;
  },
>(list: readonly T[], id: string): T {
  return list.find((item) => item.id === id) ?? list[0];
}

export function ProtagonistPortrait({
  name,
  appearance = CANONICAL_MITO_APPEARANCE,
}: {
  readonly name: string;
  readonly appearance?: AvatarAppearance;
}) {
  const hair = findColor(HAIR_COLOR_OPTIONS, appearance.hairColor);
  const eyes = findColor(EYE_COLOR_OPTIONS, appearance.eyeColor);
  const skin = findColor(SKIN_TONE_OPTIONS, appearance.skinTone);
  const outfit = resolveOutfitPalette(appearance.outfit, appearance.outfitColor);
  const accPalette = resolveAccessoryPalette(appearance.accessoryColor);

  return (
    <div className="glass-inset shrink-0 w-24 h-24 sm:w-28 sm:h-28 p-1.5 border-[var(--panel-border-gold)]">
      <div className="rounded-xl w-full h-full bg-[#dcecf5] flex items-center justify-center overflow-hidden">
        <svg viewBox="0 0 100 100" className="w-full h-full" role="img" aria-label={name}>
          {/* Sky & meadow backdrop */}
          <polygon points="0,0 100,0 100,66 0,74" fill="#9eb8cf" />
          <polygon points="0,74 100,66 100,100 0,100" fill="#5b8f48" />

          {/* Travel cape backdrop if selected */}
          {appearance.backGear === 'travel-cape' ? (
            <polygon
              points="16,100 26,64 74,64 84,100"
              fill={accPalette.isCustom ? accPalette.primaryHex : '#8f4539'}
            />
          ) : null}

          {/* Outfit shoulders */}
          <polygon points="18,100 28,68 44,64 42,100" fill={outfit.primaryHex} />
          <polygon points="58,100 56,64 72,68 82,100" fill={outfit.shadeHex} />
          <polygon
            points="43,65 57,65 56,100 44,100"
            fill={outfit.accentHex ?? outfit.primaryHex}
          />
          {appearance.outfit === 'breeze-jacket' ? (
            <>
              <polygon points="38,65 44,64 45,84 40,84" fill="#efe5d0" />
              <polygon points="62,65 56,64 55,84 60,84" fill="#dcd1ba" />
            </>
          ) : null}

          {appearance.accessory === 'green-scarf' ? (
            <polygon
              points="34,62 66,62 62,74 38,74"
              fill={accPalette.isCustom ? accPalette.primaryHex : '#3a7d44'}
            />
          ) : null}
          {appearance.accessory === 'bandana-neckerchief' ? (
            <polygon
              points="34,63 66,63 50,80"
              fill={accPalette.isCustom ? accPalette.primaryHex : '#b84539'}
            />
          ) : null}

          {/* Back hair for longer styles */}
          {appearance.hairstyle === 'wavy-shoulder' ||
          appearance.hairstyle === 'side-part-bob' ||
          appearance.hairstyle === 'layered-wolf' ||
          appearance.hairstyle === 'twin-braids' ||
          appearance.hairstyle === 'explorer-locs' ||
          appearance.hairstyle === 'half-up-braid' ? (
            <polygon points="26,38 30,22 70,22 74,38 72,64 28,64" fill={hair.shadeHex} />
          ) : null}
          {appearance.hairstyle === 'high-ponytail' ||
          appearance.hairstyle === 'windswept-waves' ? (
            <polygon points="56,14 76,20 78,48 64,44 62,24" fill={hair.shadeHex} />
          ) : null}
          {appearance.hairstyle === 'twin-buns' ? (
            <>
              <circle cx="28" cy="24" r="9" fill={hair.shadeHex} />
              <circle cx="72" cy="24" r="9" fill={hair.shadeHex} />
            </>
          ) : null}

          {/* Neck & faceted face */}
          <polygon points="44,57 56,57 55,67 45,67" fill={skin.shadeHex} />
          <polygon points="34,33 50,26 50,60 36,54" fill={skin.primaryHex} />
          <polygon points="50,26 66,33 64,54 50,60" fill={skin.shadeHex} />

          {/* Clean crown hair (forehead & eyes completely unobstructed) */}
          <polygon
            points="30,35 34,17 50,14 66,17 70,35 63,29 50,26 37,29"
            fill={hair.primaryHex}
          />
          <polygon points="36,24 50,13 64,22 50,24" fill={hair.shadeHex} />

          {/* Headband, beret, crystal earrings, or explorer hat */}
          {appearance.accessory === 'headband' ? (
            <rect
              x="33"
              y="29"
              width="34"
              height="4.5"
              fill={accPalette.isCustom ? accPalette.primaryHex : '#c4583c'}
            />
          ) : null}
          {appearance.accessory === 'workshop-beret' ? (
            <polygon
              points="28,26 38,12 66,14 72,26"
              fill={accPalette.isCustom ? accPalette.primaryHex : '#7d353c'}
            />
          ) : null}
          {appearance.accessory === 'crystal-earrings' ? (
            <>
              <polygon
                points="32,46 35,51 32,56 29,51"
                fill={accPalette.isCustom ? accPalette.accentHex : '#45bfb5'}
              />
              <polygon
                points="68,46 71,51 68,56 65,51"
                fill={accPalette.isCustom ? accPalette.accentHex : '#45bfb5'}
              />
            </>
          ) : null}
          {appearance.accessory === 'explorer-hat' ? (
            <>
              <ellipse
                cx="50"
                cy="24"
                rx="28"
                ry="5"
                fill={accPalette.isCustom ? accPalette.shadeHex : '#7a5436'}
              />
              <polygon
                points="33,24 38,10 62,10 67,24"
                fill={accPalette.isCustom ? accPalette.primaryHex : '#8f6542'}
              />
              <rect
                x="36"
                y="20"
                width="28"
                height="3.5"
                fill={accPalette.isCustom ? accPalette.accentHex : '#d4b262'}
              />
            </>
          ) : null}

          {appearance.accessory === 'wind-goggles' ? (
            <>
              <rect
                x="33"
                y="24"
                width="14"
                height="8"
                fill={accPalette.isCustom ? accPalette.primaryHex : '#d4b262'}
              />
              <rect
                x="35"
                y="26"
                width="10"
                height="4"
                fill={accPalette.isCustom ? accPalette.accentHex : '#4ab5aa'}
              />
              <rect
                x="53"
                y="24"
                width="14"
                height="8"
                fill={accPalette.isCustom ? accPalette.primaryHex : '#d4b262'}
              />
              <rect
                x="55"
                y="26"
                width="10"
                height="4"
                fill={accPalette.isCustom ? accPalette.accentHex : '#4ab5aa'}
              />
            </>
          ) : null}

          {/* Eyebrows */}
          <rect x="38" y="36" width="9" height="2.2" fill={hair.shadeHex} />
          <rect x="53" y="36" width="9" height="2.2" fill={hair.shadeHex} />

          {/* Eyes */}
          <rect x="39" y="40" width="7" height="5.5" fill="#f4f7fa" />
          <rect x="54" y="40" width="7" height="5.5" fill="#f4f7fa" />
          <rect x="40.5" y="40.5" width="4.5" height="4.5" fill={eyes.primaryHex} />
          <rect x="55.5" y="40.5" width="4.5" height="4.5" fill={eyes.primaryHex} />

          {/* Facial features */}
          {appearance.facialFeature === 'freckles' ? (
            <g fill="#a66949">
              <circle cx="38" cy="48" r="1.1" />
              <circle cx="41" cy="49.5" r="1.1" />
              <circle cx="59" cy="49.5" r="1.1" />
              <circle cx="62" cy="48" r="1.1" />
            </g>
          ) : null}
          {appearance.facialFeature === 'rosy-cheeks' ? (
            <g fill="#d97b73" opacity="0.55">
              <ellipse cx="38" cy="48.5" rx="3.4" ry="2" />
              <ellipse cx="62" cy="48.5" rx="3.4" ry="2" />
            </g>
          ) : null}
          {appearance.facialFeature === 'bandaid' ? (
            <rect
              x="56"
              y="46.5"
              width="7.5"
              height="3.2"
              rx="1"
              fill="#e8d2b0"
              stroke="#b8986e"
              strokeWidth="0.6"
            />
          ) : null}
          {appearance.facialFeature === 'wind-mark' ? (
            <g stroke="#4ab5aa" strokeWidth="1.6" fill="none">
              <line x1="35" y1="47.5" x2="41" y2="49" />
              <line x1="65" y1="47.5" x2="59" y2="49" />
            </g>
          ) : null}
          {appearance.facialFeature === 'short-beard' ? (
            <polygon
              points="37,51 43,58 50,60 57,58 63,51 58,53 50,55 42,53"
              fill={hair.shadeHex}
            />
          ) : null}

          {appearance.accessory === 'scholar-glasses' ? (
            <>
              <rect
                x="37"
                y="39"
                width="11"
                height="7.5"
                fill="none"
                stroke={accPalette.isCustom ? accPalette.shadeHex : '#231910'}
                strokeWidth="1.6"
              />
              <rect
                x="52"
                y="39"
                width="11"
                height="7.5"
                fill="none"
                stroke={accPalette.isCustom ? accPalette.shadeHex : '#231910'}
                strokeWidth="1.6"
              />
              <line
                x1="48"
                y1="43"
                x2="52"
                y2="43"
                stroke={accPalette.isCustom ? accPalette.shadeHex : '#231910'}
                strokeWidth="1.6"
              />
            </>
          ) : null}

          {/* Subtle smile */}
          <polygon points="45,52 55,52 53,54 47,54" fill="#8b5538" />
        </svg>
      </div>
    </div>
  );
}
