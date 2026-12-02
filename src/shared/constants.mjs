export const SHARE_ID_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
export const SHARE_ID_LENGTH = 10;

export const THEMES = ['brick', 'pine', 'frost'];
export const DEFAULT_THEME = 'brick';

export const THEME_META = {
  brick: {
    key: 'brick',
    name: 'Brick Dusk',
    tagline: 'Warm heritage brick & cream stone sills',
    sky: '#25232E',
    facade: '#6E352C',
    trim: '#EEDCC9',
    glow: '#F6C36B',
  },
  pine: {
    key: 'pine',
    name: 'Pine Cabin',
    tagline: 'Deep forest night & walnut timber shutters',
    sky: '#182924',
    facade: '#4A3328',
    trim: '#D9E5DC',
    glow: '#F6C36B',
  },
  frost: {
    key: 'frost',
    name: 'Frost Stone',
    tagline: 'Winter mist dusk & frosted slate ledges',
    sky: '#222B36',
    facade: '#4B5666',
    trim: '#E8EEF5',
    glow: '#F6C36B',
  },
};

export const MAX_DOORS = 24;
export const MAX_DOORS_PER_WRITER = 3;
export const MAX_DISPLAY_NAME = 60;
export const MAX_SENDER_NAME = 40;
export const MAX_MESSAGE_LENGTH = 200;

export const CALENDAR_STATUS = {
  ACTIVE: 'active',
  CLOSED: 'closed',
  DELETED: 'deleted',
};

export const ALLOWED_EVENTS = [
  'calendar_created',
  'calendar_shared',
  'door_filled',
  'door_opened',
  'owner_recovered',
];

// Phase 2 expansion hook: { slug, name, themeKey, doorPrompts }
export const TEMPLATES = [];

export function normalizeShareCode(input) {
  return String(input || '')
    .replace(/[\s-]+/g, '')
    .toUpperCase();
}

export function formatShareCode(id) {
  const clean = normalizeShareCode(id);
  if (clean.length !== SHARE_ID_LENGTH) return clean;
  return `${clean.slice(0, 4)} ${clean.slice(4, 8)} ${clean.slice(8, 10)}`;
}
