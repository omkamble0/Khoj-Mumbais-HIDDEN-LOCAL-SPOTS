import { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'KHOJ · खोज Mumbai',
    short_name: 'KHOJ',
    description: 'Hyperlocal Mumbai Discovery & Suburban Rail Transit Engine',
    start_url: '/',
    display: 'standalone',
    background_color: '#faf6ee',
    theme_color: '#faf6ee',
    orientation: 'portrait-primary',
    categories: ['travel', 'navigation', 'lifestyle'],
    icons: [
      {
        src: '/images/mumbai_art_and_culture_banner_hd.png',
        sizes: '1200x630',
        type: 'image/png',
        purpose: 'any',
      },
    ],
  };
}
