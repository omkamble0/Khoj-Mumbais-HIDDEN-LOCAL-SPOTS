export interface MiniTrailStop {
  placeId: string;
  timeSlot: string;
  note: string;
}

export interface MiniTrail {
  id: string;
  title: string;
  tagline: string;
  mood: 'date' | 'solo' | 'friends' | 'sunset';
  duration: string;
  budgetEstimate: string;
  startStation: string;
  stops: MiniTrailStop[];
}

export const MUMBAI_MINI_TRAILS: MiniTrail[] = [
  {
    id: 'trail-bandra-ranwar-date',
    title: 'Bandra Ranwar & Sea-Breeze Trail',
    tagline: 'Heritage village lanes, craft coffee, and golden-hour Arabian Sea waves.',
    mood: 'date',
    duration: '2.5 hrs',
    budgetEstimate: '₹500–900 for two',
    startStation: 'Bandra WR (12 min auto/walk)',
    stops: [
      { placeId: 'mumbai-subko-chapel-road-bandra', timeSlot: '4:00 PM', note: 'Start with iced pour-over & croissants in the Ranwar courtyard.' },
      { placeId: 'mumbai-veronicas-ranwar-bandra', timeSlot: '5:00 PM', note: 'Stroll 3 mins down Chapel Rd through heritage cottages.' },
      { placeId: 'mumbai-bandstand-promenade-bandra-west', timeSlot: '5:45 PM', note: 'Walk down to Bandstand tetrapods for golden-hour sunset.' },
    ],
  },
  {
    id: 'trail-fort-solo-sanctuary',
    title: 'Old Bombay Quiet Reading & Art Loop',
    tagline: 'Zero-pressure solo afternoon across Victorian stone gardens, books, and espresso.',
    mood: 'solo',
    duration: '2.5 hrs',
    budgetEstimate: '₹0–450',
    startStation: 'Churchgate / CSMT (8 min walk)',
    stops: [
      { placeId: 'mumbai-kala-ghoda-cafe-fort', timeSlot: '3:30 PM', note: 'Slow espresso & quiet window table on Ropewalk Lane.' },
      { placeId: 'mumbai-david-sassoon-library', timeSlot: '4:30 PM', note: 'Read in the secluded 1870 Venetian Gothic rear garden.' },
      { placeId: 'mumbai-method-art-kala-ghoda', timeSlot: '5:30 PM', note: 'Free indie art gallery walk before evening.' },
    ],
  },
  {
    id: 'trail-malabar-sunset',
    title: 'Malabar Hill Canopy & Necklace Dusk',
    tagline: 'Treetop greenery followed by the iconic Queen’s Necklace twilight deck.',
    mood: 'sunset',
    duration: '2 hrs',
    budgetEstimate: '₹0–50',
    startStation: 'Charni Road / Grant Road (10 min taxi)',
    stops: [
      { placeId: 'mumbai-hanging-gardens-malabar-hill', timeSlot: '5:00 PM', note: 'Shaded terraced hedges & cool sea breeze atop the hill.' },
      { placeId: 'mumbai-kamala-nehru-park-viewpoint', timeSlot: '6:00 PM', note: 'Watch Marine Drive lights turn on from the skyline balcony.' },
    ],
  },
  {
    id: 'trail-dadar-peace',
    title: 'Dadar Parsi Colony Slow Morning',
    tagline: 'Rain-tree shaded Art Deco lanes and pastel porch breakfast.',
    mood: 'solo',
    duration: '2 hrs',
    budgetEstimate: '₹400–800',
    startStation: 'Dadar CR / WR (6 min walk)',
    stops: [
      { placeId: 'mumbai-five-gardens-dadar', timeSlot: '8:30 AM', note: 'Quiet walk under giant rain trees with zero traffic chaos.' },
      { placeId: 'mumbai-grandmamas-cafe-dadar-east', timeSlot: '9:30 AM', note: 'Relaxed verandah brunch & hot chocolate.' },
    ],
  },
  {
    id: 'trail-colaba-friends',
    title: 'Colaba Heritage Craft & Pub Crawl',
    tagline: 'Art spaces into a warm timber-paneled gastropub evening with friends.',
    mood: 'friends',
    duration: '3 hrs',
    budgetEstimate: '₹1,500–2,400',
    startStation: 'Churchgate / Aqua Line 3 Hutatma Chowk',
    stops: [
      { placeId: 'mumbai-horniman-circle-gardens-fort', timeSlot: '5:15 PM', note: 'Catch up on shady stone benches inside Old Bombay.' },
      { placeId: 'mumbai-woodside-inn-colaba', timeSlot: '6:30 PM', note: 'Craft beer flights & burgers opposite Regal Cinema.' },
    ],
  },
  {
    id: 'trail-powai-zen',
    title: 'Powai Zen Pond & Lakeside Twilight',
    tagline: 'Koi ponds, wooden footbridges, and calm lakeside breezes away from the highway.',
    mood: 'date',
    duration: '2 hrs',
    budgetEstimate: '₹0 Free',
    startStation: 'Kanjurmarg CR / Saki Naka Metro (12 min auto)',
    stops: [
      { placeId: 'mumbai-nirvana-park-powai', timeSlot: '5:00 PM', note: 'Peaceful koi ponds, bamboo groves, and stone gazebos.' },
    ],
  },
];
