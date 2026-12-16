import type { ImageMetadata } from 'astro';
import mapstateIcon from '../../Assets/AppIcons/mapstate.png';
import chopwellIcon from '../../Assets/AppIcons/chopwell.png';
import monochromepodIcon from '../../Assets/AppIcons/monochromepod.png';
import aquastateIcon from '../../Assets/AppIcons/aquastate.png';
import growstateIcon from '../../Assets/AppIcons/growstate.png';
import macremoteIcon from '../../Assets/AppIcons/macremote.png';

export const site = { name: 'Oblong Labs', contactEmail: 'contact@oblonggrape.com', githubUrl: '' };
export const withBase = (path: string) => `${import.meta.env.BASE_URL.replace(/\/$/, '')}/${path.replace(/^\//, '')}`;
export interface Product { name: string; category: string; description: string; color: string; icon?: ImageMetadata; url?: string; linkLabel?: string; linkKind?: 'website' | 'testflight' | 'app-store'; betaUrl?: string; screenshot?: string; platform?: string; status?: string }
export const products: Product[] = [
  { name: 'MapState', icon: mapstateIcon, category: 'Spatial tools', description: 'Native geographic information systems and spatial data tools.', color: 'water', url: 'https://oblonggrape.github.io/mapstate-home/', betaUrl: 'https://testflight.apple.com/join/YjNnanSj' },
  { name: 'chopwell', icon: chopwellIcon, category: 'Music & audio', description: 'Native music creation, sampling and audio production software.', color: 'flowers', url: 'https://oblonggrape.github.io/chopwell-home/', betaUrl: 'https://testflight.apple.com/join/YsnJR36f' },
  {
    name: 'Glowflux',
    category: 'Audio effects',
    description: 'A creative audio-effects app for macOS. Fuzz, swirling modulation, worn-tape textures and analog-style echoes in a playful rack with hands-on cable routing.',
    color: 'wildflowers',
    platform: 'macOS · Standalone, AU and VST3',
    status: 'In development',
    url: '/glowflux/',
    linkLabel: 'Explore Glowflux',
  },
  {
    name: 'MonochromePod', icon: monochromepodIcon,
    category: 'Music discovery',
    description: 'An experimental, album-focused music discovery and listening app. It connects Apple Music’s catalog with detailed credits from MusicBrainz, letting you follow the musicians, producers and collaborators behind a record to discover what else they’ve made. It also explores listening together, with shared queues and coordinated playback across devices on the same Wi-Fi network.',
    color: 'wildflowers',
    platform: 'Mac, iPhone and iPad',
    status: 'Experimental · TestFlight beta',
    url: 'https://testflight.apple.com/join/mcZAY8MD',
    linkKind: 'testflight',
    linkLabel: 'Try the TestFlight beta',
  },
  {
    name: 'AquaState', icon: aquastateIcon,
    category: 'Aquarium care',
    description: 'Aquarium care, organized. A native app that helps aquarium keepers track water changes, feeding and fertilization across multiple tanks. Custom care schedules, reminders and detailed histories make everyday maintenance easier to manage.',
    color: 'water',
    platform: 'iPhone, iPad and Mac',
    status: 'TestFlight beta',
    url: 'https://testflight.apple.com/join/Ha8veKPe',
    linkKind: 'testflight',
    linkLabel: 'Try the TestFlight beta',
  },
  { name: 'GrowState', icon: growstateIcon, category: 'Cultivation', description: 'Cultivation journaling and plant management software.', color: 'vegetation', url: 'https://apps.apple.com/us/app/growstate/id6825913906', linkKind: 'app-store', linkLabel: 'View on the App Store' },
];

export const labProjects: Product[] = [
  {
    name: 'MacRemote', icon: macremoteIcon,
    category: 'Developer tools',
    description: 'An iPhone app and Mac companion for managing builds across a local network. Discover Xcode projects, start builds, follow logs, and install apps on paired iPhones, with encrypted pairing between the phone and Mac.',
    color: 'water',
    platform: 'Mac and iPhone',
    status: 'Development prototype',
  },
  {
    name: 'FileExplorer',
    category: 'Desktop utilities',
    description: 'A native Mac file browser with expandable folders, favorites, Quick Look and keyboard navigation. Supports everyday file operations—including copying, moving, renaming and moving items to Trash—with undo support and safeguards against accidental overwrites.',
    color: 'soil',
    platform: 'Mac',
    status: 'Development prototype',
  },
];
