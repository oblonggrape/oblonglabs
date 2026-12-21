import type { ImageMetadata } from 'astro';
import mapstateIcon from '../../Assets/AppIcons/mapstate.png';
import chopwellIcon from '../../Assets/AppIcons/chopwell.png';
import monochromepodIcon from '../../Assets/AppIcons/monochromepod.png';
import aquastateIcon from '../../Assets/AppIcons/aquastate.png';
import growstateIcon from '../../Assets/AppIcons/growstate.png';
import macremoteIcon from '../../Assets/AppIcons/macremote.png';
import earthIcon from '../../Assets/AppIcons/earth-16.png';
import omahaIcon from '../../Assets/AppIcons/omaha-og7.png';
import ogGrainsIcon from '../../Assets/AppIcons/og-grains.png';
import og1000Icon from '../../Assets/AppIcons/og-1000.png';
import fluxwellIcon from '../../Assets/AppIcons/fluxwell.png';

export const site = { name: 'Oblong Grape', contactEmail: 'contact@oblonggrape.com', githubUrl: '' };
export const withBase = (path: string) => `${import.meta.env.BASE_URL.replace(/\/$/, '')}/${path.replace(/^\//, '')}`;
export interface Product { name: string; category: string; description: string; color: string; icon?: ImageMetadata; url?: string; linkLabel?: string; linkKind?: 'website' | 'testflight' | 'app-store'; betaUrl?: string; screenshot?: string; platform?: string; status?: string }
export const products: Product[] = [
  { name: 'chopwell', icon: chopwellIcon, category: 'Audio workstation', description: 'An audio workstation with audio and MIDI recording, drum machines, synths, sample chopping, arrangement, mixing and WAV export.', color: 'flowers', platform: 'Mac, iPhone and iPad', status: 'TestFlight beta', url: '/chopwell/', betaUrl: 'https://testflight.apple.com/join/YsnJR36f' },
  { name: 'EARTH-16', icon: earthIcon, category: 'Music & audio', description: 'A 16-voice subtractive synthesizer. Two oscillators, a resonant ladder filter and evolving modulation.', color: 'vegetation', platform: 'iPhone and iPad', status: 'TestFlight beta', url: '/earth-16/', linkLabel: 'Explore EARTH-16', betaUrl: 'https://testflight.apple.com/join/HzRTSjwy' },
  { name: 'Omaha OG7', icon: omahaIcon, category: 'Music & audio', description: 'Six-operator FM synthesis with eight voices, 32 algorithms and DX7/TX7 sound import.', color: 'soil', platform: 'iPhone and iPad', status: 'TestFlight beta', url: '/omaha-og7/', linkLabel: 'Explore Omaha OG7', betaUrl: 'https://testflight.apple.com/join/Kg9XxXWp' },
  { name: 'OG Grains', icon: ogGrainsIcon, category: 'Music & audio', description: 'A 16-voice granular sampler. Load a sample, explore its slices and blend from clean playback into a cloud of grains.', color: 'sunlight', platform: 'iPhone and iPad', status: 'TestFlight beta', url: '/og-grains/', linkLabel: 'Explore OG Grains', betaUrl: 'https://testflight.apple.com/join/4j8f34JZ' },
  { name: 'OG-1000', icon: og1000Icon, category: 'Music & audio', description: 'Four drum machines in one rhythm system: CW808, CW909, CW606 and CWFM. Build layered patterns with swing, per-step sound controls, chance and repeats.', color: 'soil', platform: 'iPhone and iPad', status: 'TestFlight beta', url: '/og-1000/', linkLabel: 'Explore OG-1000', betaUrl: 'https://testflight.apple.com/join/usetYeqB' },
  { name: 'MapState', icon: mapstateIcon, category: 'Maps & fieldwork', description: 'A mapping app for organizing locations, updating records and tracking fieldwork.', color: 'water', platform: 'Mac, iPhone and iPad', status: 'TestFlight beta', url: '/mapstate/', betaUrl: 'https://testflight.apple.com/join/YjNnanSj' },
  {
    name: 'fluxwell', icon: fluxwellIcon,
    category: 'Audio effects',
    description: 'A playful audio-effects rack for adding fuzz, tape textures and echo.',
    color: 'wildflowers',
    platform: 'macOS · Standalone, AU and VST3',
    status: 'In development',
    url: '/fluxwell/',
    linkLabel: 'Explore fluxwell',
  },
  {
    name: 'MonochromePod', icon: monochromepodIcon,
    category: 'Music discovery',
    description: 'Discover albums through the musicians and producers behind your favorite music.',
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
    description: 'Keep track of water changes, feeding and care across your aquariums.',
    color: 'water',
    platform: 'iPhone, iPad and Mac',
    status: 'TestFlight beta',
    url: 'https://testflight.apple.com/join/Ha8veKPe',
    linkKind: 'testflight',
    linkLabel: 'Try the TestFlight beta',
  },
  { name: 'GrowState', icon: growstateIcon, category: 'Plant journal', description: 'A plant journal for tracking care, progress photos and harvests.', color: 'vegetation', platform: 'Mac, iPhone and iPad', url: 'https://apps.apple.com/us/app/growstate/id6825913906', linkKind: 'app-store', linkLabel: 'View on the App Store' },
];

export const labProjects: Product[] = [
  {
    name: 'MacRemote', icon: macremoteIcon,
    category: 'Developer tools',
    description: 'Start and follow Xcode builds on your Mac from your iPhone.',
    color: 'water',
    platform: 'Mac and iPhone',
    status: 'Development prototype',
  },
  {
    name: 'FileExplorer',
    category: 'File management',
    description: 'Browse, preview and organize files with a simple native Mac app.',
    color: 'soil',
    platform: 'Mac',
    status: 'Development prototype',
  },
];

// Audio covers music production; Labs also includes experimental discovery apps.
export const audioProducts = products.filter(product => ['Audio workstation', 'Music & audio', 'Audio effects'].includes(product.category));
export const labsProducts = products.filter(product => !audioProducts.includes(product));

export const instrumentProducts = audioProducts.filter(product => ['EARTH-16', 'Omaha OG7', 'OG Grains', 'OG-1000'].includes(product.name));
export const audioEffects = audioProducts.filter(product => product.category === 'Audio effects');
export const audioApps = audioProducts.filter(product => !instrumentProducts.includes(product) && !audioEffects.includes(product));
