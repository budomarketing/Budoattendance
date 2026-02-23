
import { Badge } from "@/components/ui/badge";

export function findBeltRankDisplay(beltRanks: Array<{id?: string; color: string; name: string; secondaryColor?: string | null; beltDisplayType?: string | null; stripe?: string | null; stripeCount?: number | null}>, beltColor?: string, beltName?: string, beltRankId?: string) {
  if (!beltRanks.length) return {};
  const match = beltRankId
    ? beltRanks.find(b => b.id === beltRankId)
    : beltRanks.find(b =>
        (beltColor && b.color === beltColor) || (beltName && b.name === beltName)
      );
  if (!match) return {};
  return {
    color: match.color,
    secondaryColor: match.secondaryColor,
    beltDisplayType: match.beltDisplayType,
    stripe: match.stripe,
    stripeCount: match.stripeCount || 0,
  };
}

interface BeltBadgeProps {
  color: string;
  secondaryColor?: string | null;
  beltDisplayType?: string | null; // solid, split, block
  stripe?: string | null;
  stripeCount?: number;
  className?: string;
  children?: React.ReactNode;
}

export function BeltBadge({ color, secondaryColor, beltDisplayType, stripe, stripeCount = 0, className = "", children }: BeltBadgeProps) {
  const isLightColor = (c: string): boolean => {
    let hex = c;
    if (hex.startsWith('#')) hex = hex.slice(1);
    if (hex.length === 3) hex = hex[0]+hex[0]+hex[1]+hex[1]+hex[2]+hex[2];
    const r = parseInt(hex.substring(0, 2), 16);
    const g = parseInt(hex.substring(2, 4), 16);
    const b = parseInt(hex.substring(4, 6), 16);
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminance > 0.5;
  };

  const getHexTextClass = (c: string): string => {
    const light = isLightColor(c);
    return light ? 'text-zinc-900 border-zinc-300' : 'text-white border-zinc-600';
  };

  const getBeltColorClass = (c: string) => {
    if (!c) {
      return 'border-zinc-400 text-zinc-900';
    }
    if (c.startsWith('#') || c.startsWith('rgb')) {
      return c.startsWith('#') && c.length >= 4 ? getHexTextClass(c) : 'border-zinc-400 text-zinc-900';
    }
    const lowerColor = c.toLowerCase().trim();
    switch(lowerColor) {
      case 'black': return 'bg-zinc-900 border-zinc-700 text-white';
      case 'brown': return 'bg-amber-900 border-amber-800 text-white';
      case 'blue': return 'bg-blue-600 border-blue-500 text-white';
      case 'green': return 'bg-green-600 border-green-500 text-white';
      case 'orange': return 'bg-orange-500 border-orange-400 text-white';
      case 'yellow': return 'bg-yellow-400 border-yellow-300 text-black';
      case 'white': return 'bg-white border-zinc-300 text-black';
      case 'purple': return 'bg-purple-600 border-purple-500 text-white';
      case 'red': return 'bg-red-600 border-red-500 text-white';
      case 'pink': return 'bg-pink-500 border-pink-400 text-white';
      case 'gray': case 'grey': return 'bg-gray-500 border-gray-400 text-white';
      case 'gold': case 'silver': case 'coral': case 'teal': 
      case 'navy': case 'maroon': case 'olive': case 'aqua': case 'cyan':
        return 'border-zinc-400 text-zinc-900';
      default: return 'border-zinc-400 text-zinc-900';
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

  return (
    <Badge 
      variant="outline" 
      className={`relative overflow-hidden px-3 py-1 border shadow-sm ${beltClass} ${className}`}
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
      <span className="relative z-10">{children}</span>
      {stripe && (
        <div className="absolute inset-0 flex items-center pointer-events-none z-[15]">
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
        <div className="absolute right-1 inset-y-0 flex items-center gap-0.5 pointer-events-none z-[20]">
          {stripes.map((_, i) => {
            const stripeStyle = stripe ? getStripeColorStyle(stripe) : { className: 'bg-white' };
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
