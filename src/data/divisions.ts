export const divisions = [
  {
    name: 'Audio', formalName: 'Oblong Grape Audio', href: '/audio/', label: 'Software & instruments',
    description: 'Music production software and instruments. Tools for chopping samples, shaping sounds and following a musical idea.',
    projects: ['Chopwell', 'Earth-16', 'Omaha OG7', 'OG Grains', 'OG-1000', 'Fluxwell'],
    links: [{ label: 'Chopwell', href: '/chopwell/' }, { label: 'Instruments', href: '/audio/#instruments' }],
  },
  {
    name: 'Labs', formalName: 'Oblong Labs', href: '/labs/', label: 'Experiments & technology',
    description: 'Experimental and technical software. GIS, mapping, data management and tools for working with the world.',
    projects: ['MapState', 'GrowState', 'MonochromePod', 'GIS consulting and training'],
    links: [{ label: 'MapState', href: '/mapstate/' }, { label: 'Explore Labs', href: '/labs/' }],
  },
  {
    name: 'Records', formalName: 'Oblong Grape Records', href: '/records/', label: 'Independent releases',
    description: 'Independent music. Selected and released by Oblong Grape.',
    projects: [],
    links: [{ label: 'Explore Records', href: '/records/' }],
  },
  {
    name: 'Studio', formalName: 'Oblong Grape Studio', href: '/studio/', label: 'Visual art',
    description: 'Visual art and prints.',
    projects: [],
    links: [{ label: 'Explore Studio', href: '/studio/' }],
  },
] as const;
