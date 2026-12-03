import {useState} from 'react';
import {
  CakeSlice,
  Coffee,
  Croissant,
  CupSoda,
  Package,
  Sandwich,
  ShoppingBag,
  Sparkles,
  Utensils,
} from 'lucide-react';
import {ImageAssetKey} from '../types/store';

interface ProductVisualProps {
  imageKey: ImageAssetKey;
  photoUrl?: string;
  alt: string;
  className?: string;
}

function renderCategoryArtwork(imageKey: ImageAssetKey) {
  switch (imageKey) {
    case 'lanche':
      return {
        label: 'Lanches na Chapa',
        Icon: Sandwich,
        accent: 'text-[#8C4D14]',
        bg: 'bg-[#F5EDE0]',
      };
    case 'salgado':
      return {
        label: 'Salgados Artesanais',
        Icon: Utensils,
        accent: 'text-[#8C4D14]',
        bg: 'bg-[#F5EDE0]',
      };
    case 'doce':
      return {
        label: 'Doces & Confeitaria',
        Icon: CakeSlice,
        accent: 'text-[#9A4B2B]',
        bg: 'bg-[#F6ECE4]',
      };
    case 'cafe':
      return {
        label: 'Cafés & Bebidas Quentes',
        Icon: Coffee,
        accent: 'text-[#5C3D2E]',
        bg: 'bg-[#F2ECE3]',
      };
    case 'svg_pao':
      return {
        label: 'Panificação Artesanal',
        Icon: Croissant,
        accent: 'text-[#8C4D14]',
        bg: 'bg-[#F5EDE0]',
      };
    case 'svg_sanduiche':
      return {
        label: 'Sanduíches Frescos',
        Icon: Sandwich,
        accent: 'text-[#7C4B22]',
        bg: 'bg-[#F3ECE2]',
      };
    case 'svg_suco':
      return {
        label: 'Sucos',
        Icon: CupSoda,
        accent: 'text-[#A0521D]',
        bg: 'bg-[#F6ECE1]',
      };
    case 'svg_refrigerante':
      return {
        label: 'Refrigerantes & Água',
        Icon: CupSoda,
        accent: 'text-[#6B4A35]',
        bg: 'bg-[#F1EBE2]',
      };
    case 'svg_bebida':
      return {
        label: 'Bebidas',
        Icon: Coffee,
        accent: 'text-[#5C3D2E]',
        bg: 'bg-[#F2ECE3]',
      };
    case 'svg_frios':
      return {
        label: 'Frios Fatiados',
        Icon: Utensils,
        accent: 'text-[#7A4928]',
        bg: 'bg-[#F4EDE4]',
      };
    case 'svg_mercearia':
      return {
        label: 'Mercearia & Cafés',
        Icon: Package,
        accent: 'text-[#6E4423]',
        bg: 'bg-[#F2EAE0]',
      };
    case 'svg_porcao':
      return {
        label: 'Porções',
        Icon: Utensils,
        accent: 'text-[#9A5512]',
        bg: 'bg-[#F6EDE0]',
      };
    default:
      return {
        label: 'Cia do Trigo',
        Icon: ShoppingBag,
        accent: 'text-[#8C4D14]',
        bg: 'bg-[#F5EDE0]',
      };
  }
}

export function ProductVisual({imageKey, photoUrl, alt, className = ''}: ProductVisualProps) {
  const [failedSrcs, setFailedSrcs] = useState<Record<string, boolean>>({});

  const activeSrc = photoUrl && !failedSrcs[photoUrl] ? photoUrl : null;

  if (activeSrc) {
    return (
      <div className={`relative overflow-hidden bg-[#F2ECE1] ${className}`}>
        <img
          key={activeSrc}
          src={activeSrc}
          alt={alt}
          decoding="async"
          onError={() =>
            setFailedSrcs((prev) => ({
              ...prev,
              [activeSrc]: true,
            }))
          }
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  const art = renderCategoryArtwork(imageKey);
  const IconComponent = art.Icon || Sparkles;

  return (
    <div
      className={`relative flex flex-col items-center justify-center overflow-hidden ${art.bg} ${className}`}
      aria-label={alt}
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-35"
        style={{
          backgroundImage:
            'radial-gradient(circle at 20% 25%, rgba(180,105,30,0.12) 0%, transparent 55%), radial-gradient(circle at 80% 75%, rgba(92,61,46,0.08) 0%, transparent 55%)',
        }}
      />
      <div className="relative flex flex-col items-center gap-2 px-4 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[#DFD3C3] bg-white/85 shadow-xs">
          <IconComponent className={`h-5 w-5 ${art.accent}`} aria-hidden="true" />
        </div>
        <span className="text-xs font-medium tracking-wide text-[#6E594B]">{art.label}</span>
      </div>
    </div>
  );
}
