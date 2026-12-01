import type { ComponentProps } from 'react';
import type { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ItemCategory, LocationKind, ScanMode } from '../domain/types';

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export const KIND_ICON: Record<LocationKind, IconName> = {
  boat: 'sail-boat',
  rv: 'rv-truck',
  cabin: 'cabin-a-frame',
  home: 'home-variant',
  storage: 'warehouse',
  other: 'map-marker-radius',
};

export const KIND_LABEL: Record<LocationKind, string> = {
  boat: 'Boat',
  rv: 'RV',
  cabin: 'Cabin',
  home: 'Home',
  storage: 'Storage',
  other: 'Other',
};

export const MODE_ICON: Record<ScanMode, IconName> = {
  food: 'fridge-outline',
  tools: 'toolbox-outline',
  parts: 'cog-outline',
  general: 'package-variant-closed',
};

export const MODE_LABEL: Record<ScanMode, string> = {
  food: 'Food',
  tools: 'Tools',
  parts: 'Spare parts',
  general: 'General',
};

export const CATEGORY_LABEL: Record<ItemCategory, string> = {
  food: 'Food',
  beverage: 'Drinks',
  condiment: 'Condiments',
  cleaning: 'Cleaning',
  toiletry: 'Toiletries',
  linen: 'Linens',
  galley_gear: 'Galley gear',
  tool: 'Tools',
  spare_part: 'Spare parts',
  fastener: 'Fasteners',
  electrical: 'Electrical',
  safety: 'Safety',
  fluid: 'Fluids',
  other: 'Other',
};
