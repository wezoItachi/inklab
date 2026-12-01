import { getAbilityAssetUrl, type Ability } from '@/lib/abilities';

export function AbilityIcon({
  ability,
  small = false,
}: {
  ability?: Ability;
  small?: boolean;
}) {
  const url = ability ? getAbilityAssetUrl(ability.id) : undefined;
  return (
    <span className={`ink-icon ${small ? 'small' : ''}`} aria-hidden="true">
      {ability?.short.slice(0, 1) || '+'}
      {url ? (
        // oxlint-disable-next-line next/no-img-element -- Local 35px ability icons do not benefit from image optimization.
        <img
          src={url}
          alt=""
          loading="lazy"
          decoding="async"
          onLoad={(event) => {
            event.currentTarget.hidden = false;
          }}
          onError={(event) => {
            event.currentTarget.hidden = true;
          }}
        />
      ) : null}
    </span>
  );
}
