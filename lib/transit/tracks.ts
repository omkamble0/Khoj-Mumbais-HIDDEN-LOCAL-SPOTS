import { TransitLineTrack } from './types';

export const TRANSIT_LINE_TRACKS: TransitLineTrack[] = [
  {
    id: 'western',
    name: 'Western Railway',
    code: 'WR',
    color: '#be123c', // Western Crimson Maroon
    coordinates: [
      [18.9322, 72.8264], // Churchgate
      [18.9436, 72.8236], // Marine Lines
      [18.9519, 72.8189], // Charni Road
      [18.9632, 72.8158], // Grant Road
      [18.9696, 72.8193], // Mumbai Central
      [18.9828, 72.8242], // Mahalaxmi
      [18.9953, 72.8306], // Lower Parel
      [19.0178, 72.8426], // Dadar WR
      [19.0553, 72.8402], // Bandra
      [19.0697, 72.8394], // Khar Road
      [19.0817, 72.8413], // Santacruz
      [19.0988, 72.8439], // Vile Parle
      [19.1197, 72.8464], // Andheri
      [19.1353, 72.8492], // Jogeshwari
      [19.1554, 72.8492], // Goregaon
      [19.1868, 72.8488], // Malad
      [19.2045, 72.8519], // Kandivali
      [19.2291, 72.8569], // Borivali
    ],
  },
  {
    id: 'central',
    name: 'Central Railway Main',
    code: 'CR',
    color: '#d97706', // Ochre / Amber
    coordinates: [
      [18.9401, 72.8358], // CSMT
      [18.9768, 72.8331], // Byculla
      [19.0185, 72.8436], // Dadar CR
      [19.0272, 72.8558], // Matunga CR
      [19.0657, 72.8794], // Kurla
      [19.0864, 72.9081], // Ghatkopar
      [19.1437, 72.9366], // Bhandup
      [19.1726, 72.9564], // Mulund
      [19.1860, 72.9754], // Thane
      [19.2372, 73.1308], // Kalyan
    ],
  },
  {
    id: 'harbour',
    name: 'Harbour Line',
    code: 'HR',
    color: '#2563eb', // Royal Cobalt Blue
    coordinates: [
      [18.9401, 72.8358], // CSMT
      [19.0163, 72.8593], // Wadala Road
      [19.0657, 72.8794], // Kurla
      [19.0624, 72.8997], // Chembur
      [19.0645, 72.9984], // Vashi
      [19.0205, 73.0402], // CBD Belapur
      [18.9894, 73.1215], // Panvel
    ],
  },
  {
    id: 'metro_1',
    name: 'Metro Line 1 (Blue Line: Versova ⇄ Ghatkopar - 12 Stations)',
    code: 'M1',
    color: '#0284c7', // Sky Blue
    coordinates: [
      [19.1311, 72.8183], // Versova
      [19.1306, 72.8322], // DN Nagar (Line 2A Hub)
      [19.1287, 72.8364], // Azad Nagar
      [19.1197, 72.8464], // Andheri (WR Interchange)
      [19.1172, 72.8552], // WEH / Gundavali (Line 7 Hub)
      [19.1118, 72.8655], // Chakala (J.B. Nagar)
      [19.1105, 72.8745], // Airport Road
      [19.1085, 72.8808], // Marol Naka (Line 3 Hub)
      [19.1055, 72.8875], // Saki Naka
      [19.0988, 72.8965], // Asalpha
      [19.0925, 72.9025], // Jagruti Nagar
      [19.0864, 72.9081], // Ghatkopar (CR Interchange)
    ],
  },
  {
    id: 'metro_2a',
    name: 'Metro Line 2A (Yellow Line: Dahisar East ⇄ Andheri West - 17 Stations)',
    code: 'M2A',
    color: '#eab308', // Radiant Yellow
    coordinates: [
      [19.2517, 72.8673], // Dahisar East (Line 7 Hub)
      [19.2572, 72.8651], // Anand Nagar (formerly Upper Dahisar)
      [19.2566, 72.8507], // Kandarpada
      [19.2496, 72.8458], // Mandapeshwar / IC Colony
      [19.2404, 72.8435], // Eksar
      [19.2314, 72.8409], // Borivali West
      [19.2228, 72.8409], // Pahadi Eksar (Shimpoli)
      [19.2141, 72.8374], // Kandivali West
      [19.2062, 72.8348], // Dahanukarwadi
      [19.1968, 72.8338], // Valnai - Meeth Chowky
      [19.1853, 72.8358], // Malad West
      [19.17295, 72.83645], // Lower Malad (Inorbit Mall)
      [19.16247, 72.83487], // Bangur Nagar (Pahadi Goregaon)
      [19.1530, 72.8357], // Goregaon West
      [19.1460, 72.8340], // Oshiwara
      [19.1407, 72.8317], // Lower Oshiwara
      [19.1291, 72.8314], // Andheri West (D.N. Nagar Line 1 Interchange)
    ],
  },
  {
    id: 'metro_7',
    name: 'Metro Line 7 (Red Line: Dahisar East ⇄ Gundavali - 14 Stations)',
    code: 'M7',
    color: '#dc2626', // Crimson Red
    coordinates: [
      [19.2517, 72.8673], // Dahisar East (Line 2A Hub)
      [19.2435, 72.8642], // Ovaripada
      [19.2347, 72.8631], // Rashtriya Udyan (SGNP Gateway)
      [19.2243, 72.8642], // Devipada
      [19.2172, 72.8667], // Magathane
      [19.2039, 72.8634], // Poisar
      [19.1983, 72.8607], // Akurli (Kandivali East)
      [19.1873, 72.8584], // Kurar (Malad East)
      [19.1798, 72.8582], // Dindoshi (Oberoi Mall)
      [19.1694, 72.8587], // Aarey (Goregaon East)
      [19.1524, 72.8564], // Goregaon East (formerly Mahanand)
      [19.1430, 72.8551], // Jogeshwari East (JVLR)
      [19.1289, 72.8554], // Mogra
      [19.1150, 72.8552], // Gundavali / WEH Line 1 Hub
    ],
  },
  {
    id: 'metro_3',
    name: 'Metro Line 3 (Aqua Line: Aarey JVLR ⇄ BKC ⇄ Cuffe Parade - 27 Stations)',
    code: 'M3',
    color: '#0d9488', // Aqua Teal
    coordinates: [
      [19.1394, 72.8785], // Aarey JVLR
      [19.1275, 72.8795], // SEEPZ
      [19.1185, 72.8805], // MIDC - Andheri
      [19.1085, 72.8808], // Marol Naka (Line 1 Hub)
      [19.0968, 72.8745], // CSMIA T2 (Airport Terminal 2)
      [19.0925, 72.8615], // Sahar Road
      [19.0885, 72.8525], // CSMIA T1 (Domestic Terminal 1)
      [19.0815, 72.8465], // Santacruz
      [19.0725, 72.8585], // Bandra Colony (Vidyanagari)
      [19.0665, 72.8685], // BKC (Bandra-Kurla Complex)
      [19.0435, 72.8565], // Dharavi
      [19.0305, 72.8445], // Shitaladevi Temple
      [19.0195, 72.8395], // Dadar (Line 3 Underground Hub)
      [19.0165, 72.8315], // Siddhivinayak (Prabhadevi)
      [19.0065, 72.8215], // Worli
      [18.9965, 72.8205], // Acharya Atre Chowk
      [18.9895, 72.8245], // Science Centre (Nehru Science Centre)
      [18.9815, 72.8235], // Mahalaxmi (WR & Monorail Hub)
      [18.9696, 72.8193], // Jagannath Shankar Sheth Metro (Mumbai Central)
      [18.9632, 72.8158], // Grant Road
      [18.9555, 72.8185], // Girgaon
      [18.9485, 72.8265], // Kalbadevi
      [18.9405, 72.8355], // CSMT (UNESCO World Heritage Hub)
      [18.9325, 72.8315], // Hutatma Chowk (Flora Fountain)
      [18.9322, 72.8264], // Churchgate (WR Hub)
      [18.9255, 72.8225], // Vidhan Bhavan (Nariman Point)
      [18.9150, 72.8180], // Cuffe Parade
    ],
  },
  {
    id: 'metro_navi',
    name: 'Navi Mumbai Metro Line 1 (CBD Belapur ⇄ Kharghar ⇄ Pendhar - 11 Stations)',
    code: 'NMM',
    color: '#ea580c', // Tangerine Orange
    coordinates: [
      [19.0205, 73.0402], // CBD Belapur (Harbour Interchange)
      [19.0260, 73.0440], // Sector 7 (Belapur)
      [19.0315, 73.0485], // CIDCO Science Park
      [19.0385, 73.0565], // Utsav Chowk (Kharghar)
      [19.0418, 73.0610], // Sector 11 (Kharghar)
      [19.0450, 73.0660], // Sector 14 (Kharghar)
      [19.0485, 73.0715], // Central Park (Kharghar)
      [19.0585, 73.0785], // Pethpada (Pandavkada Gateway)
      [19.0620, 73.0820], // Sector 34 (Kharghar)
      [19.0655, 73.0855], // Panchanand (Taloja)
      [19.0685, 73.0885], // Pendhar (Line 1 Terminus)
    ],
  },
];

