// OGTV. Add a video at the top of the list; `id` is the part after youtu.be/.
// `shape` is only needed when a video is not widescreen: '1 / 1' for square.
export const channelUrl = 'https://www.youtube.com/@oblonggrape';

export interface Video { id: string; title: string; note?: string; shape?: string }

export const videos: Video[] = [
  { id: 'NyMZqvIty78', title: 'Scenic', note: 'Generation from painting 1', shape: '1 / 1' },
];
