// The bright stars the sky is drawn from, and the figures people join them into.
// Positions are where the stars really are: right ascension in hours and declination in
// degrees (equinox and epoch J2000), with the visual magnitude that sets each star's size.
//
// The numbers are the Yale Bright Star Catalogue's (5th revised edition, Hoffleit and Warren
// 1991; VizieR catalogue V/50), taken on 2026-12-29. Where the catalogue lists a close pair
// as two stars a few arcseconds apart (Castor, Acrux, Rigil Kentaurus, Mizar and six more),
// the brighter one's position is used with the brightness of the two together, which is what
// the eye sees. client/heavens.ts carries the positions forward from 2000 to today.

/** [right ascension in hours, declination in degrees, magnitude, tint] */
type Entry = [ra: number, dec: number, mag: number, tint?: string];

const WARM = '#ffd0a0';
const RED = '#ffb08a';
const BLUE = '#c6d8ff';
const GOLD = '#fff0c2';

const catalogue = {
  // Ursa Major: the Big Dipper
  dubhe: [11.0621, 61.751, 1.79, WARM],
  merak: [11.0307, 56.383, 2.37],
  phecda: [11.8972, 53.695, 2.44],
  megrez: [12.2571, 57.032, 3.31],
  alioth: [12.9005, 55.96, 1.77],
  mizar: [13.3987, 54.925, 2.06],
  alkaid: [13.7923, 49.313, 1.86, BLUE],
  // Ursa Minor: the Little Dipper
  polaris: [2.5302, 89.264, 2.02, GOLD],
  kochab: [14.8451, 74.156, 2.08, WARM],
  pherkad: [15.3455, 71.834, 3.05],
  yildun: [17.5369, 86.586, 4.36],
  epsUMi: [16.7661, 82.037, 4.23],
  zetaUMi: [15.7343, 77.794, 4.32],
  etaUMi: [16.2918, 75.755, 4.95],
  // Cassiopeia
  caph: [0.153, 59.15, 2.27],
  schedar: [0.6751, 56.537, 2.23, WARM],
  navi: [0.9451, 60.717, 2.47, BLUE],
  ruchbah: [1.4303, 60.235, 2.68],
  segin: [1.9066, 63.67, 3.38],
  // Orion
  betelgeuse: [5.9195, 7.407, 0.5, RED],
  bellatrix: [5.4189, 6.35, 1.64, BLUE],
  mintaka: [5.5334, -0.299, 2.23],
  alnilam: [5.6036, -1.202, 1.7],
  alnitak: [5.6793, -1.943, 1.91],
  saiph: [5.7959, -9.67, 2.06],
  rigel: [5.2423, -8.202, 0.12, BLUE],
  meissa: [5.5856, 9.934, 3.54],
  // Canis Major and Canis Minor
  sirius: [6.7525, -16.716, -1.46, BLUE],
  mirzam: [6.3783, -17.956, 1.98],
  adhara: [6.9771, -28.972, 1.5],
  wezen: [7.1399, -26.393, 1.84],
  aludra: [7.4016, -29.303, 2.45],
  procyon: [7.655, 5.225, 0.38, GOLD],
  gomeisa: [7.4525, 8.289, 2.9],
  // Taurus, with the Pleiades
  aldebaran: [4.5987, 16.509, 0.85, RED],
  elnath: [5.4382, 28.608, 1.65],
  zetaTau: [5.6274, 21.142, 3],
  gammaTau: [4.3299, 15.627, 3.65],
  ain: [4.4769, 19.18, 3.53],
  alcyone: [3.7914, 24.105, 2.87, BLUE],
  atlas: [3.8194, 24.053, 3.63, BLUE],
  electra: [3.7479, 24.113, 3.7, BLUE],
  maia: [3.7638, 24.368, 3.87, BLUE],
  merope: [3.7721, 23.948, 4.18, BLUE],
  taygeta: [3.7535, 24.467, 4.3, BLUE],
  // Gemini
  castor: [7.5767, 31.888, 1.59],
  pollux: [7.7553, 28.026, 1.14, WARM],
  alhena: [6.6285, 16.399, 1.93],
  mebsuta: [6.7322, 25.131, 2.98],
  tejat: [6.3827, 22.514, 2.88],
  wasat: [7.3354, 21.982, 3.53],
  // Auriga
  capella: [5.2782, 45.998, 0.08, GOLD],
  menkalinan: [5.9921, 44.947, 1.9],
  mahasim: [5.9954, 37.212, 2.62],
  hassaleh: [4.9499, 33.166, 2.69],
  // Leo
  regulus: [10.1395, 11.967, 1.35, BLUE],
  denebola: [11.8177, 14.572, 2.14],
  algieba: [10.3329, 19.842, 2.3, WARM],
  zosma: [11.2351, 20.524, 2.56],
  chertan: [11.2373, 15.429, 3.34],
  etaLeo: [10.1222, 16.763, 3.52],
  adhafera: [10.2782, 23.417, 3.44],
  rasalas: [9.8794, 26.007, 3.88],
  epsLeo: [9.7642, 23.774, 2.98],
  // Bootes and Virgo
  arcturus: [14.261, 19.183, -0.04, WARM],
  izar: [14.7498, 27.074, 2.59],
  muphrid: [13.9114, 18.398, 2.68],
  seginus: [14.5346, 38.308, 3.03],
  nekkar: [15.0324, 40.391, 3.5],
  deltaBoo: [15.2584, 33.315, 3.47],
  spica: [13.4199, -11.161, 0.98, BLUE],
  // Corvus
  gienahCrv: [12.2634, -17.542, 2.59],
  kraz: [12.5731, -23.397, 2.65],
  algorab: [12.4977, -16.516, 2.95],
  minkar: [12.1687, -22.62, 3],
  // Lyra
  vega: [18.6156, 38.784, 0.03, BLUE],
  sheliak: [18.8347, 33.363, 3.45],
  sulafat: [18.9824, 32.689, 3.24],
  zetaLyr: [18.7462, 37.605, 4.36],
  deltaLyr: [18.9084, 36.899, 4.3],
  // Cygnus: the Northern Cross
  deneb: [20.6905, 45.28, 1.25],
  sadr: [20.3705, 40.257, 2.2],
  albireo: [19.512, 27.96, 2.92, WARM],
  gienahCyg: [20.7702, 33.97, 2.46],
  fawaris: [19.7496, 45.131, 2.87],
  // Aquila
  altair: [19.8464, 8.868, 0.77],
  tarazed: [19.771, 10.613, 2.72, WARM],
  alshain: [19.9219, 6.407, 3.71],
  deltaAql: [19.425, 3.115, 3.36],
  zetaAql: [19.0902, 13.863, 2.99],
  thetaAql: [20.1884, -0.821, 3.23],
  lambdaAql: [19.1041, -4.883, 3.44],
  // Scorpius
  antares: [16.4901, -26.432, 0.96, RED],
  dschubba: [16.0056, -22.622, 2.32],
  acrab: [16.0906, -19.806, 2.5],
  piSco: [15.9809, -26.114, 2.89],
  sigmaSco: [16.3531, -25.593, 2.89],
  tauSco: [16.5981, -28.216, 2.82],
  epsSco: [16.8361, -34.293, 2.29],
  muSco: [16.8645, -38.047, 3.08],
  zetaSco: [16.9097, -42.361, 3.62],
  etaSco: [17.2026, -43.239, 3.33],
  sargas: [17.622, -42.998, 1.87],
  iotaSco: [17.7931, -40.127, 3.03],
  kappaSco: [17.7081, -39.03, 2.41],
  shaula: [17.5601, -37.104, 1.63],
  lesath: [17.5127, -37.296, 2.69],
  // Sagittarius: the Teapot
  kausAustralis: [18.4029, -34.385, 1.85],
  kausMedia: [18.3499, -29.828, 2.7],
  kausBorealis: [18.4662, -25.422, 2.81],
  nunki: [18.9211, -26.297, 2.02],
  ascella: [19.0435, -29.88, 2.6],
  phiSgr: [18.7609, -26.991, 3.17],
  alnasl: [18.0968, -30.424, 2.99],
  tauSgr: [19.1157, -27.671, 3.32],
  // Pegasus and Andromeda
  markab: [23.0794, 15.205, 2.49],
  scheat: [23.0629, 28.083, 2.42, WARM],
  algenib: [0.2206, 15.184, 2.83],
  alpheratz: [0.1398, 29.091, 2.06],
  mirach: [1.1622, 35.621, 2.06, WARM],
  almach: [2.065, 42.33, 2.16],
  // Crux and the Pointers
  acrux: [12.4433, -63.099, 0.76, BLUE],
  mimosa: [12.7953, -59.689, 1.25, BLUE],
  gacrux: [12.5194, -57.113, 1.63, RED],
  imai: [12.2524, -58.749, 2.8],
  epsCru: [12.356, -60.401, 3.59],
  rigilKent: [14.66, -60.835, -0.29, GOLD],
  hadar: [14.0637, -60.373, 0.61, BLUE],
  // Bright stars that stand alone
  canopus: [6.3992, -52.696, -0.72, GOLD],
  achernar: [1.6286, -57.237, 0.46, BLUE],
  fomalhaut: [22.9609, -29.622, 1.16],
  alphard: [9.4598, -8.659, 1.98, WARM],
  hamal: [2.1196, 23.462, 2, WARM],
  diphda: [0.7265, -17.987, 2.04],
  mirfak: [3.4054, 49.861, 1.79],
  algol: [3.1361, 40.956, 2.12],
  rasalhague: [17.5822, 12.56, 2.08],
  alphecca: [15.5781, 26.715, 2.23],
  eltanin: [17.9434, 51.489, 2.23, WARM],
  enif: [21.7364, 9.875, 2.39, WARM],
  alnair: [22.1372, -46.961, 1.74],
  peacock: [20.4275, -56.735, 1.94],
  miaplacidus: [9.22, -69.717, 1.68],
  avior: [8.3752, -59.51, 1.86],
  atria: [16.8111, -69.028, 1.92, WARM],
  menkent: [14.1114, -36.37, 2.06],
} satisfies Record<string, Entry>;

export type StarId = keyof typeof catalogue;

export interface Star {
  id: StarId;
  /** Right ascension, in hours. */
  ra: number;
  /** Declination, in degrees. */
  dec: number;
  mag: number;
  tint?: string;
}

export const stars: Star[] = (Object.entries(catalogue) as [StarId, Entry][]).map(([id, [ra, dec, mag, tint]]) => ({
  id,
  ra,
  dec,
  mag,
  tint,
}));

export interface Figure {
  id: string;
  /** Shown beside the figure once it is found. */
  name: string;
  /** Chains of stars, each joined to the next, in the order the lines are drawn. */
  paths: StarId[][];
}

/** Figures of one star are the bright stars worth naming on their own. */
export const figures: Figure[] = [
  { id: 'dipper', name: 'The Big Dipper', paths: [['alkaid', 'mizar', 'alioth', 'megrez', 'phecda', 'merak', 'dubhe', 'megrez']] },
  {
    id: 'little-dipper',
    name: 'The Little Dipper',
    paths: [['polaris', 'yildun', 'epsUMi', 'zetaUMi', 'kochab', 'pherkad', 'etaUMi', 'zetaUMi']],
  },
  { id: 'cassiopeia', name: 'Cassiopeia', paths: [['caph', 'schedar', 'navi', 'ruchbah', 'segin']] },
  {
    id: 'orion',
    name: 'Orion',
    paths: [
      ['meissa', 'betelgeuse', 'alnitak', 'saiph', 'rigel', 'mintaka', 'bellatrix', 'meissa'],
      ['betelgeuse', 'bellatrix'],
      ['alnitak', 'alnilam', 'mintaka'],
    ],
  },
  { id: 'canis-major', name: 'Canis Major', paths: [['mirzam', 'sirius', 'wezen', 'adhara'], ['wezen', 'aludra']] },
  { id: 'canis-minor', name: 'Canis Minor', paths: [['procyon', 'gomeisa']] },
  {
    id: 'taurus',
    name: 'Taurus',
    paths: [
      ['zetaTau', 'aldebaran', 'gammaTau', 'ain', 'elnath'],
    ],
  },
  { id: 'pleiades', name: 'The Pleiades', paths: [['electra', 'merope', 'alcyone', 'atlas'], ['electra', 'maia', 'taygeta']] },
  { id: 'gemini', name: 'Gemini', paths: [['castor', 'mebsuta', 'tejat'], ['pollux', 'wasat', 'alhena'], ['castor', 'pollux']] },
  { id: 'auriga', name: 'Auriga', paths: [['capella', 'menkalinan', 'mahasim', 'elnath', 'hassaleh', 'capella']] },
  {
    id: 'leo',
    name: 'Leo',
    paths: [
      ['epsLeo', 'rasalas', 'adhafera', 'algieba', 'etaLeo', 'regulus', 'chertan', 'denebola', 'zosma', 'algieba'],
      ['zosma', 'chertan'],
    ],
  },
  { id: 'bootes', name: 'Boötes', paths: [['muphrid', 'arcturus', 'izar', 'deltaBoo', 'nekkar', 'seginus', 'arcturus']] },
  { id: 'spica', name: 'Spica', paths: [['spica']] },
  { id: 'corvus', name: 'Corvus', paths: [['gienahCrv', 'algorab', 'kraz', 'minkar', 'gienahCrv']] },
  { id: 'lyra', name: 'Lyra', paths: [['vega', 'zetaLyr', 'sheliak', 'sulafat', 'deltaLyr', 'zetaLyr']] },
  { id: 'cygnus', name: 'Cygnus', paths: [['deneb', 'sadr', 'albireo'], ['fawaris', 'sadr', 'gienahCyg']] },
  {
    id: 'aquila',
    name: 'Aquila',
    paths: [['tarazed', 'altair', 'alshain'], ['zetaAql', 'deltaAql', 'thetaAql'], ['altair', 'deltaAql', 'lambdaAql']],
  },
  {
    id: 'scorpius',
    name: 'Scorpius',
    paths: [
      ['acrab', 'dschubba', 'piSco'],
      ['dschubba', 'sigmaSco', 'antares', 'tauSco', 'epsSco', 'muSco', 'zetaSco', 'etaSco', 'sargas', 'iotaSco', 'kappaSco', 'shaula', 'lesath'],
    ],
  },
  {
    id: 'teapot',
    name: 'The Teapot',
    paths: [
      ['kausMedia', 'kausAustralis', 'ascella', 'phiSgr', 'kausMedia'],
      ['kausMedia', 'kausBorealis', 'phiSgr'],
      ['kausMedia', 'alnasl', 'kausAustralis'],
      ['phiSgr', 'nunki', 'tauSgr', 'ascella'],
    ],
  },
  { id: 'pegasus', name: 'The Great Square', paths: [['markab', 'scheat', 'alpheratz', 'algenib', 'markab']] },
  { id: 'andromeda', name: 'Andromeda', paths: [['alpheratz', 'mirach', 'almach']] },
  { id: 'crux', name: 'The Southern Cross', paths: [['gacrux', 'acrux'], ['mimosa', 'imai']] },
  { id: 'pointers', name: 'The Pointers', paths: [['rigilKent', 'hadar']] },
  { id: 'canopus', name: 'Canopus', paths: [['canopus']] },
  { id: 'achernar', name: 'Achernar', paths: [['achernar']] },
  { id: 'fomalhaut', name: 'Fomalhaut', paths: [['fomalhaut']] },
];
