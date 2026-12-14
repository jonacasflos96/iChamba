import {
  Building2,
  Droplets,
  Grid2X2,
  Hammer,
  Leaf,
  Paintbrush,
  Snowflake,
  Sparkles,
  Wrench,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type { Trade } from '@workspace/api-client-react';

export type TradeFilter = Trade | 'All';

export const tradeCategories: { trade: Trade; label: string; icon: LucideIcon }[] = [
  { trade: 'Gardening', label: 'Gardening', icon: Leaf },
  { trade: 'Cleaning', label: 'Cleaning', icon: Sparkles },
  { trade: 'Plumbing', label: 'Plumbing', icon: Droplets },
  { trade: 'Painting', label: 'Painting', icon: Paintbrush },
  { trade: 'Carpentry', label: 'Carpentry', icon: Hammer },
  { trade: 'Remodeling', label: 'Remodeling', icon: Building2 },
  { trade: 'A/C & Climate', label: 'A/C & Climate', icon: Snowflake },
  { trade: 'Electrical', label: 'Electrical', icon: Zap },
  { trade: 'Repairs', label: 'Repairs', icon: Wrench },
  { trade: 'Masonry', label: 'Masonry', icon: Building2 },
];

export const allServicesCategory = { label: 'All services', icon: Grid2X2 };

export function displayTrade(trade: string): string {
  return trade === 'General repairs' ? 'Repairs' : trade;
}
