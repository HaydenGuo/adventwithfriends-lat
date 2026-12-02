import {
  SHARE_ID_ALPHABET,
  SHARE_ID_LENGTH,
  normalizeShareCode,
} from '../shared/constants.mjs';

const SHARE_CODE_REGEX = new RegExp(`^[${SHARE_ID_ALPHABET}]{${SHARE_ID_LENGTH}}$`);

const COZY_ADJECTIVES_OR_NATURE = [
  'AMBER',
  'BIRCH',
  'BRISK',
  'CEDAR',
  'CHILLY',
  'CINNAMON',
  'CLOVE',
  'COZY',
  'CRISP',
  'FROST',
  'GINGER',
  'GOLDEN',
  'HEARTH',
  'HOLLY',
  'HONEY',
  'IVORY',
  'JUNIPER',
  'MAPLE',
  'MERRY',
  'MISTY',
  'MOSSY',
  'NORTH',
  'NUTMEG',
  'PINE',
  'QUIET',
  'ROBIN',
  'SILVER',
  'SNOWY',
  'SPRUCE',
  'STARRY',
  'TIMBER',
  'VELVET',
  'WARM',
  'WILLOW',
  'WINTER',
  'WOOL',
];

const COZY_OBJECTS_OR_HOME = [
  'BELL',
  'BLANKET',
  'BROOK',
  'CABIN',
  'CANDLE',
  'CHALET',
  'CHIME',
  'CIDER',
  'COCOA',
  'COOKIE',
  'CREST',
  'DAWN',
  'DUSK',
  'EMBER',
  'FLURRY',
  'GARLAND',
  'GLOW',
  'KETTLE',
  'LAMP',
  'LANTERN',
  'LEDGE',
  'LOFT',
  'MEADOW',
  'MITTEN',
  'MOON',
  'MUG',
  'NOOK',
  'ORCHARD',
  'PORCH',
  'QUILT',
  'RIDGE',
  'SCARF',
  'SHAWL',
  'SILL',
  'SLEIGH',
  'SPARK',
  'STOVE',
  'TEAPOT',
  'TRAIL',
  'WREATH',
];

/**
 * Uniform random integer in [min, maxExclusive) using Web Crypto.
 */
export function cryptoRandomInt(min, maxExclusive) {
  const range = maxExclusive - min;
  if (!Number.isInteger(range) || range <= 0) {
    throw new RangeError('Invalid random range');
  }
  const maxValid = Math.floor(0x100000000 / range) * range;
  const buf = new Uint32Array(1);
  while (true) {
    globalThis.crypto.getRandomValues(buf);
    if (buf[0] < maxValid) {
      return min + (buf[0] % range);
    }
  }
}

export function generateShareId() {
  let out = '';
  for (let i = 0; i < SHARE_ID_LENGTH; i++) {
    out += SHARE_ID_ALPHABET[cryptoRandomInt(0, SHARE_ID_ALPHABET.length)];
  }
  return out;
}

export function isValidShareCode(code) {
  const normalized = normalizeShareCode(code);
  return SHARE_CODE_REGEX.test(normalized);
}

export function generateRecoveryCode() {
  const w1 = COZY_ADJECTIVES_OR_NATURE[cryptoRandomInt(0, COZY_ADJECTIVES_OR_NATURE.length)];
  const w2 = COZY_OBJECTS_OR_HOME[cryptoRandomInt(0, COZY_OBJECTS_OR_HOME.length)];
  const digits = String(cryptoRandomInt(0, 10000)).padStart(4, '0');
  return `${w1}-${w2}-${digits}`;
}

export function normalizeRecoveryCode(input) {
  return String(input || '')
    .trim()
    .replace(/[\s-]+/g, '')
    .toUpperCase();
}

export function randomToken(byteLen = 24) {
  const bytes = new Uint8Array(byteLen);
  globalThis.crypto.getRandomValues(bytes);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function uuid() {
  return globalThis.crypto.randomUUID();
}
