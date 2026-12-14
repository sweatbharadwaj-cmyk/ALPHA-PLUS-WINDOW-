export type MusicPlatformId =
  | 'ytmusic'
  | 'kukufm'
  | 'spotify'
  | 'jiosaavn'
  | 'gaana'
  | 'wynk'
  | 'applemusic';

export interface MusicPlatformHub {
  id: MusicPlatformId;
  name: string;
  shortLabel: string;
  tagline: string;
  accentFrom: string;
  accentTo: string;
  moods: string[];
}

export const MUSIC_PLATFORM_HUBS: MusicPlatformHub[] = [
  {
    id: 'ytmusic',
    name: 'YT Music',
    shortLabel: 'YTM',
    tagline: 'Trending Charts · Official Audio · 8D',
    accentFrom: '#FF0033',
    accentTo: '#FF5E3A',
    moods: ['All', 'Bollywood', 'Punjabi', 'Romance', 'Party', 'Lo-Fi', 'Workout', 'English', 'Indie'],
  },
  {
    id: 'kukufm',
    name: 'Kuku FM',
    shortLabel: 'Kuku',
    tagline: 'Free Hindi Audiobooks, Stories & Shows',
    accentFrom: '#F97316',
    accentTo: '#EA580C',
    moods: ['All', 'Stories', 'Self-Help', 'Biography', 'Horror', 'Motivation', 'Spirituality', 'Finance', 'History'],
  },
  {
    id: 'spotify',
    name: 'Spotify',
    shortLabel: 'SPT',
    tagline: 'Viral 50 India · Today’s Hits · Podcasts',
    accentFrom: '#1DB954',
    accentTo: '#16A34A',
    moods: ['All', 'Viral 50', 'Top Hits', 'Desi Hip-Hop', 'Chill Vibes', 'Podcasts', 'Bollywood', 'English', 'Indie'],
  },
  {
    id: 'jiosaavn',
    name: 'JioSaavn',
    shortLabel: 'Jio',
    tagline: 'Bollywood Superhits · Regional · Jukeboxes',
    accentFrom: '#2BC5B4',
    accentTo: '#0D9488',
    moods: ['All', 'Bollywood', 'Romance', '90s Gold', 'Punjabi', 'Bhojpuri', 'Haryanvi', 'Bhakti', 'Party'],
  },
  {
    id: 'gaana',
    name: 'Gaana',
    shortLabel: 'Gna',
    tagline: 'Gaana Originals · Retro · Ghazal & Sufi',
    accentFrom: '#E72C30',
    accentTo: '#B91C1C',
    moods: ['All', 'Top 50', 'Retro 90s', 'Ghazal', 'Sufi', 'Party', 'Bhakti', 'Punjabi', 'Romance'],
  },
  {
    id: 'wynk',
    name: 'Wynk',
    shortLabel: 'Wynk',
    tagline: 'Wynk Top 20 · Hellotunes · Workout Beats',
    accentFrom: '#EC4899',
    accentTo: '#8B5CF6',
    moods: ['All', 'Top 20', 'Punjabi', 'Workout', 'Lo-Fi', 'Bollywood', 'Party', 'Romance', 'English'],
  },
  {
    id: 'applemusic',
    name: 'Apple Music',
    shortLabel: 'AM',
    tagline: 'Top 100 Spatial Audio · Global Essentials',
    accentFrom: '#FB7185',
    accentTo: '#E11D48',
    moods: ['All', 'Top 100', 'Spatial 3D', 'Acoustic', 'Global Pop', 'Bollywood', 'Chill', 'Workout', 'Indie'],
  },
];

export type RadioCategoryId =
  | 'All'
  | 'HindiMusic'
  | 'Retro90s'
  | 'HindiNews'
  | 'Movies'
  | 'EnglishMusic'
  | 'EnglishNews'
  | 'Punjabi'
  | 'Bhojpuri'
  | 'Haryanvi'
  | 'Regional'
  | 'Bhakti'
  | 'AIR'
  | 'IndiaFM'
  | 'Sports'
  | 'MusicTV'
  | 'News'
  | 'World';

export interface RadioCategoryMeta {
  id: RadioCategoryId;
  label: string;
  shortLabel: string;
  subtitle: string;
}

export const RADIO_CATEGORIES: RadioCategoryMeta[] = [
  { id: 'All', label: 'All Stations', shortLabel: 'All', subtitle: 'Curated Live FM, AIR & YouTube Audio' },
  { id: 'HindiMusic', label: 'Hindi Music', shortLabel: 'Hindi', subtitle: 'Bollywood Hits, Romantic & Indie Audio' },
  { id: 'Retro90s', label: '90s Music', shortLabel: '90s', subtitle: 'Evergreen Kumar Sanu, Lata & Kishore Gold' },
  { id: 'HindiNews', label: 'Hindi News', shortLabel: 'Hindi News', subtitle: '24x7 Live Hindi News Broadcast Audio' },
  { id: 'Movies', label: 'Movies & OST', shortLabel: 'Movies', subtitle: 'Cinema Soundtracks, Dialogues & Scores' },
  { id: 'EnglishMusic', label: 'English Music', shortLabel: 'English', subtitle: 'Global Pop, Acoustic, Lo-Fi & Classic Rock' },
  { id: 'EnglishNews', label: 'English News', shortLabel: 'Eng News', subtitle: 'World & India English News Audio' },
  { id: 'Punjabi', label: 'Punjabi Music', shortLabel: 'Punjabi', subtitle: 'Non-Stop Punjabi Beats & Bhangra' },
  { id: 'Bhojpuri', label: 'Bhojpuri Music', shortLabel: 'Bhojpuri', subtitle: 'Bhojpuri Chartbusters & Lokgeet' },
  { id: 'Haryanvi', label: 'Haryanvi Music', shortLabel: 'Haryanvi', subtitle: 'Haryanvi DJ Hits & Folk Audio' },
  { id: 'Regional', label: 'Regional FM', shortLabel: 'Regional', subtitle: 'Tamil, Telugu, Marathi, Bengali & More' },
  { id: 'Bhakti', label: 'Bhakti & Live YT', shortLabel: 'Bhakti', subtitle: 'Live Temple Darshan, Aarti, Bhajan & Katha' },
  { id: 'AIR', label: 'All India Radio', shortLabel: 'AIR', subtitle: 'Akashvani · Vividh Bharati & FM Gold' },
  { id: 'IndiaFM', label: 'India FM', shortLabel: 'India FM', subtitle: 'Mirchi, Red FM, Fever & City Stations' },
  { id: 'Sports', label: 'Sports Audio', shortLabel: 'Sports', subtitle: 'Live Cricket Commentary & Sports Talk' },
  { id: 'MusicTV', label: 'Music TV Audio', shortLabel: 'Music TV', subtitle: '24x7 Music Channels in Pure Audio Mode' },
];

export interface RadioStation {
  id: string;
  name: string;
  frequency: string;
  category: RadioCategoryId;
  subRegion?: string;
  channelType?: 'air' | 'fm' | 'music-tv' | 'news-tv' | 'sports-tv';
  language: string;
  tagline: string;
  streamUrl: string;
  backupStreamUrl?: string;
  needsProxy?: boolean;
  favicon?: string;
  bitrate?: number;
  country?: string;
  sourceTag?: string;
  accentFrom: string;
  accentTo: string;
}
