import type { ZooCardDef } from '@zoowood/shared';
import { usePetThumbnail } from '../lib/petThumbnailBaker';

export function PetAvatar({
  assetFile,
  alt,
  className = 'h-10 w-10',
}: {
  assetFile: string;
  alt: string;
  className?: string;
}) {
  const normalized = assetFile.endsWith('.glb') ? assetFile : `${assetFile}.glb`;
  const thumb = usePetThumbnail(normalized);

  if (!thumb) {
    return (
      <div
        className={`flex items-center justify-center rounded-xl bg-wood-200/70 text-[10px] font-bold text-wood-600 ${className}`}
      >
        🐾
      </div>
    );
  }
  return (
    <img
      src={thumb}
      alt={alt}
      draggable={false}
      className={`object-contain drop-shadow-sm ${className}`}
    />
  );
}

export function ZooCardArt({
  card,
  className = 'h-20 w-20',
}: {
  card: ZooCardDef;
  className?: string;
}) {
  if (card.assetType === 'pet') {
    return <PetAvatar assetFile={card.assetFile} alt={card.name} className={className} />;
  }
  return (
    <img
      src={`/assets/items/${card.assetFile}`}
      alt={card.name}
      draggable={false}
      className={`object-contain drop-shadow-sm ${className}`}
    />
  );
}
