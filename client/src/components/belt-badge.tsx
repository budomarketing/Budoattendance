
import { Badge } from "@/components/ui/badge";

export function findBeltRankDisplay(beltRanks: Array<{id?: string; color: string; name: string; secondaryColor?: string | null; beltDisplayType?: string | null; stripe?: string | null; stripeCount?: number | null; endStripeColor?: string | null}>, beltColor?: string, beltName?: string, beltRankId?: string) {
  if (!beltRanks.length) return {};
  let match;
  if (beltRankId) {
    match = beltRanks.find(b => b.id === beltRankId);
  } else {
    if (beltName) {
      match = beltRanks.find(b => b.name.trim().toLowerCase() === beltName.trim().toLowerCase());
    }
    if (!match && beltColor && beltName) {
      match = beltRanks.find(b => b.color.toLowerCase() === beltColor.toLowerCase() && b.name.trim().toLowerCase() === beltName.trim().toLowerCase());
    }
    if (!match && beltColor) {
      match = beltRanks.find(b => b.color.toLowerCase() === beltColor.toLowerCase());
    }
  }
  if (!match) return {};
  return {
    color: match.color,
    secondaryColor: match.secondaryColor,
    beltDisplayType: match.beltDisplayType,
    stripe: match.stripe,
    stripeCount: match.stripeCount || 0,
    endStripeColor: match.endStripeColor,
  };
}

interface BeltBadgeProps {
  color: string;
  secondaryColor?: string | null;
  beltDisplayType?: string | null; // solid, split, block
  stripe?: string | null;
  stripeCount?: number;
  endStripeColor?: string | null;
  className?: string;
  children?: React.ReactNode;
}

export function BeltBadge({ color, secondaryColor, beltDisplayType, stripe, stripeCount = 0, endStripeColor, className = "", children }: BeltBadgeProps) {
  const isLightColor = (c: string): boolean => {
    if (!c) return true;
    let hex = '';
    if (c.startsWith('#')) {
      hex = c.slice(1);
      if (hex.length === 3) hex = hex[0]+hex[0]+hex[1]+hex[1]+hex[2]+hex[2];
    } else {
      const namedColors: Record<string, string> = {
        black: '000000', brown: '8B4513', blue: '0000FF', green: '008000',
        orange: 'FFA500', yellow: 'FFFF00', white: 'FFFFFF', purple: '800080',
        red: 'FF0000', pink: 'FFC0CB', gray: '808080', grey: '808080',
        gold: 'FFD700', silver: 'C0C0C0', navy: '000080', maroon: '800000',
        teal: '008080', coral: 'FF7F50', olive: '808000', cyan: '00FFFF',
      };
      hex = namedColors[c.toLowerCase().trim()] || 'FFFFFF';
    }
    const r = parseInt(hex.substring(0, 2), 16);
    const g = parseInt(hex.substring(2, 4), 16);
    const b = parseInt(hex.substring(4, 6), 16);
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminance > 0.5;
  };

  const getTextColor = (c: string): string => {
    return isLightColor(c) ? '#1a1a1a' : '#ffffff';
  };

  const getBorderColor = (c: string): string => {
    return isLightColor(c) ? '#d4d4d8' : '#52525b';
  };

  const getBeltColorClass = (c: string) => {
    if (!c) {
      return 'border-zinc-400';
    }
    if (c.startsWith('#') || c.startsWith('rgb')) {
      return '';
    }
    const lowerColor = c.toLowerCase().trim();
    switch(lowerColor) {
      case 'black': return 'bg-zinc-900 border-zinc-700';
      case 'brown': return 'bg-amber-900 border-amber-800';
      case 'blue': return 'bg-blue-600 border-blue-500';
      case 'green': return 'bg-green-600 border-green-500';
      case 'orange': return 'bg-orange-500 border-orange-400';
      case 'yellow': return 'bg-yellow-400 border-yellow-300';
      case 'white': return 'bg-white border-zinc-300';
      case 'purple': return 'bg-purple-600 border-purple-500';
      case 'red': return 'bg-red-600 border-red-500';
      case 'pink': return 'bg-pink-500 border-pink-400';
      case 'gray': case 'grey': return 'bg-gray-500 border-gray-400';
      case 'gold': case 'silver': case 'coral': case 'teal': 
      case 'navy': case 'maroon': case 'olive': case 'aqua': case 'cyan':
        return 'border-zinc-400';
      default: return 'border-zinc-400';
    }
  };

  const getColorStyle = (c: string): { className?: string; style?: React.CSSProperties } => {
    if (!c) {
      return { className: 'bg-zinc-400' };
    }
    if (c.startsWith('#') || c.startsWith('rgb')) {
      return { style: { backgroundColor: c } };
    }
    const lowerColor = c.toLowerCase().trim();
    switch(lowerColor) {
      case 'black': return { className: 'bg-zinc-900' };
      case 'brown': return { className: 'bg-amber-900' };
      case 'blue': return { className: 'bg-blue-600' };
      case 'green': return { className: 'bg-green-600' };
      case 'orange': return { className: 'bg-orange-500' };
      case 'yellow': return { className: 'bg-yellow-400' };
      case 'white': return { className: 'bg-white' };
      case 'purple': return { className: 'bg-purple-600' };
      case 'red': return { className: 'bg-red-600' };
      case 'pink': return { className: 'bg-pink-500' };
      case 'gray': case 'grey': return { className: 'bg-gray-500' };
      case 'gold': return { style: { backgroundColor: 'gold' } };
      case 'silver': return { style: { backgroundColor: 'silver' } };
      case 'coral': return { style: { backgroundColor: 'coral' } };
      case 'teal': return { style: { backgroundColor: 'teal' } };
      case 'navy': return { style: { backgroundColor: 'navy' } };
      case 'maroon': return { style: { backgroundColor: 'maroon' } };
      case 'olive': return { style: { backgroundColor: 'olive' } };
      case 'aqua': case 'cyan': return { style: { backgroundColor: 'cyan' } };
      default: 
        return { style: { backgroundColor: lowerColor } };
    }
  };

  const getStripeColorStyle = (c: string): { className?: string; style?: React.CSSProperties } => {
    if (!c) {
      return { className: 'bg-zinc-400' };
    }
    if (c.startsWith('#') || c.startsWith('rgb')) {
      return { style: { backgroundColor: c } };
    }
    const lowerColor = c.toLowerCase().trim();
    switch(lowerColor) {
      case 'black': return { className: 'bg-zinc-900' };
      case 'white': return { className: 'bg-white' };
      case 'yellow': return { className: 'bg-yellow-400' };
      case 'red': return { className: 'bg-red-600' };
      case 'blue': return { className: 'bg-blue-600' };
      case 'green': return { className: 'bg-green-600' };
      case 'orange': return { className: 'bg-orange-500' };
      case 'purple': return { className: 'bg-purple-600' };
      case 'brown': return { className: 'bg-amber-900' };
      case 'pink': return { className: 'bg-pink-500' };
      case 'gray': case 'grey': return { className: 'bg-gray-500' };
      case 'gold': return { style: { backgroundColor: 'gold' } };
      case 'silver': return { style: { backgroundColor: 'silver' } };
      default: 
        return { style: { backgroundColor: lowerColor } };
    }
  };

  const stripes = stripeCount > 0 ? Array.from({ length: Math.min(stripeCount, 10) }) : [];

  const displayType = beltDisplayType || (secondaryColor && secondaryColor !== color ? 'split' : 'solid');
  const hasSecondary = secondaryColor && secondaryColor !== color;

  const beltClass = (displayType === 'split' || displayType === 'block') && hasSecondary
    ? 'border-zinc-400' 
    : getBeltColorClass(color);

  const textColor = getTextColor(color);
  const borderColor = getBorderColor(color);

  return (
    <Badge 
      variant="outline" 
      className={`relative overflow-hidden px-3 py-1 border shadow-sm ${beltClass} ${className}`}
      style={{ color: textColor, borderColor: borderColor }}
    >
      {displayType === 'block' && hasSecondary && (
        <div className="absolute inset-0 flex flex-row pointer-events-none">
          <div className={`flex-1 ${getColorStyle(color).className || ''}`} style={getColorStyle(color).style} />
          <div className={`flex-1 ${getColorStyle(secondaryColor).className || ''}`} style={getColorStyle(secondaryColor).style} />
          <div className={`flex-1 ${getColorStyle(color).className || ''}`} style={getColorStyle(color).style} />
        </div>
      )}
      {displayType === 'split' && hasSecondary && (
        <div className="absolute inset-0 flex flex-col pointer-events-none">
          <div className={`flex-1 ${getColorStyle(color).className || ''}`} style={getColorStyle(color).style} />
          <div className={`flex-1 ${getColorStyle(secondaryColor).className || ''}`} style={getColorStyle(secondaryColor).style} />
        </div>
      )}
      {(displayType === 'solid' || !hasSecondary) && displayType !== 'block' && (
        <div className={`absolute inset-0 ${getColorStyle(color).className || ''} pointer-events-none`} style={getColorStyle(color).style} />
      )}
      <span className="relative z-[25] font-semibold" style={{ 
        color: textColor, 
        textShadow: isLightColor(color) 
          ? 'none'
          : '-1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000, 1px 1px 0 #000, 0 0 3px rgba(0,0,0,0.5)'
      }}>{children}</span>
      {stripe && (
        <div className="absolute inset-0 flex items-center pointer-events-none z-[5]">
          <div 
            className={`w-full h-1.5 ${getStripeColorStyle(stripe).className || ''}`}
            style={{
              ...getStripeColorStyle(stripe).style,
              boxShadow: '0 0 0 0.5px rgba(0,0,0,0.2)',
            }}
          />
        </div>
      )}
      {stripes.length > 0 && (
        <div className="absolute right-1 inset-y-0 flex items-center gap-0.5 pointer-events-none z-[8]">
          {stripes.map((_, i) => {
            const endColor = endStripeColor || stripe;
            const stripeStyle = endColor ? getStripeColorStyle(endColor) : { className: 'bg-white' };
            return (
              <div 
                key={i} 
                className={`h-3/4 w-1 rounded-sm ${stripeStyle.className || ''}`}
                style={{
                  ...stripeStyle.style,
                  boxShadow: '0 0 0 0.5px rgba(0,0,0,0.3)',
                }}
              />
            );
          })}
        </div>
      )}
    </Badge>
  );
}
