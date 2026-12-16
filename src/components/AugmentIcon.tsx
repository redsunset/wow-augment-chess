import React from 'react';
import {
  Clock,
  Crosshair,
  Crown,
  Eye,
  Flag,
  Flame,
  Footprints,
  Gem,
  Shield,
  ShieldCheck,
  Skull,
  Snowflake,
  Sparkles,
  Star,
  Sun,
  Swords,
  Wind,
  Zap,
} from 'lucide-react';

interface AugmentIconProps {
  iconKey: string;
  color: string;
  size?: number;
}

export const AugmentIcon: React.FC<AugmentIconProps> = ({ iconKey, color, size = 24 }) => {
  const props = { size, color, strokeWidth: 2 };
  switch (iconKey) {
    case 'sparkles':
      return <Sparkles {...props} />;
    case 'zap':
      return <Zap {...props} />;
    case 'footprints':
      return <Footprints {...props} />;
    case 'shield':
      return <Shield {...props} />;
    case 'shield-check':
      return <ShieldCheck {...props} />;
    case 'crown':
      return <Crown {...props} />;
    case 'snowflake':
      return <Snowflake {...props} />;
    case 'swords':
      return <Swords {...props} />;
    case 'gem':
      return <Gem {...props} />;
    case 'flag':
      return <Flag {...props} />;
    case 'skull':
      return <Skull {...props} />;
    case 'eye':
      return <Eye {...props} />;
    case 'crosshair':
      return <Crosshair {...props} />;
    case 'wind':
      return <Wind {...props} />;
    case 'sun':
      return <Sun {...props} />;
    case 'flame':
    case 'flame-kindling':
      return <Flame {...props} />;
    case 'clock':
      return <Clock {...props} />;
    case 'star':
      return <Star {...props} />;
    default:
      return <Sparkles {...props} />;
  }
};
