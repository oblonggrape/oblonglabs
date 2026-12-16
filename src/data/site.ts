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
  { name: 'MapState', icon: mapstateIcon, category: 'Maps & fieldwork', description: 'Keep places, records and fieldwork together on a map. Bring in location data, update details during a site visit and track what still needs doing. Maps and tables show the same records, and you can edit saved data offline.', color: 'water', platform: 'Mac, iPhone and iPad', status: 'TestFlight beta', url: 'https://oblonggrape.github.io/mapstate-home/', betaUrl: 'https://testflight.apple.com/join/YjNnanSj' },
  { name: 'chopwell', icon: chopwellIcon, category: 'Music & audio', description: 'Turn samples, recordings and musical ideas into tracks. Chop up audio, make drum patterns, write melodies and arrange everything on a timeline. Add effects, mix your tracks and export the finished audio to listen or share.', color: 'flowers', platform: 'Mac, iPhone and iPad', status: 'TestFlight beta', url: 'https://oblonggrape.github.io/chopwell-home/', betaUrl: 'https://testflight.apple.com/join/YsnJR36f' },
  {
    name: 'Glowflux',
    category: 'Audio effects',
    description: 'Give your sounds a different character, from fuzzy distortion to worn-tape textures and echo. Connect and rearrange effects in a playful rack to hear how the sound changes. Runs on its own on Mac or inside compatible music-making software.',
    color: 'wildflowers',
    platform: 'macOS · Standalone, AU and VST3',
    status: 'In development',
    url: '/glowflux/',
    linkLabel: 'Explore Glowflux',
  },
  {
    name: 'MonochromePod', icon: monochromepodIcon,
    category: 'Music discovery',
    description: 'Find your next album through the people who made your favorites. Browse Apple Music and explore musician and producer credits from MusicBrainz to discover connected records. Experimental shared listening lets people on the same Wi-Fi build a queue together. Apple Music playback requires a subscription.',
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
    description: 'Keep aquarium care easier to follow, whether you have one tank or several. Set care schedules, get water-change reminders and log feeding, fertilizer and maintenance. A history for each tank helps you see what was done and when.',
    color: 'water',
    platform: 'iPhone, iPad and Mac',
    status: 'TestFlight beta',
    url: 'https://testflight.apple.com/join/Ha8veKPe',
    linkKind: 'testflight',
    linkLabel: 'Try the TestFlight beta',
  },
  { name: 'GrowState', icon: growstateIcon, category: 'Plant journal', description: 'Follow your plants from seedlings to harvest. Keep watering and feeding notes, progress photos and growth stages together, organize your growing spaces and track what you harvest. A journal to look back on and help plan your next grow.', color: 'vegetation', platform: 'Mac, iPhone and iPad', url: 'https://apps.apple.com/us/app/growstate/id6825913906', linkKind: 'app-store', linkLabel: 'View on the App Store' },
];

export const labProjects: Product[] = [
  {
    name: 'MacRemote', icon: macremoteIcon,
    category: 'Developer tools',
    description: 'For Apple app developers who want to start an iPhone app build without sitting at their Mac. Choose an Xcode project from your phone, follow its build log and install the result on a paired iPhone over your home network.',
    color: 'water',
    platform: 'Mac and iPhone',
    status: 'Development prototype',
  },
  {
    name: 'FileExplorer',
    category: 'File management',
    description: 'A straightforward way to browse and organize files on your Mac. Expand folders, preview files and jump to favorite locations, then copy, move or rename what you need. Includes keyboard shortcuts, undo and checks to help prevent accidental overwrites.',
    color: 'soil',
    platform: 'Mac',
    status: 'Development prototype',
  },
];
