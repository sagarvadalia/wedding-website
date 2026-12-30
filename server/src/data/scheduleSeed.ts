import type { PujaList, ScheduleCategory } from '../schedule/domain.js';

// Seed data from Grace_Sagar_Wedding_Weekend_Schedule.xlsx (Master Schedule +
// 'Puja Items - Priest Check', Dad Dec 28 2026). Inserted once; after that the
// DB is the source of truth.
export interface ScheduleSeedEvent { date: string; startMin: number; endMin: number; title: string; category: ScheduleCategory; tentative?: boolean; }

export const SCHEDULE_SEED: ScheduleSeedEvent[] = [
  {
    "date": "2027-04-03",
    "startMin": 360,
    "endMin": 420,
    "title": "Hair / makeup",
    "category": "Prep & beauty"
  },
  {
    "date": "2027-04-04",
    "startMin": 360,
    "endMin": 450,
    "title": "Hair / makeup (Ceremony)",
    "category": "Prep & beauty"
  },
  {
    "date": "2027-04-03",
    "startMin": 420,
    "endMin": 480,
    "title": "Dance practice",
    "category": "Dance"
  },
  {
    "date": "2027-03-30",
    "startMin": 450,
    "endMin": 510,
    "title": "Dance practice — Grace + Sagar",
    "category": "Dance"
  },
  {
    "date": "2027-03-31",
    "startMin": 450,
    "endMin": 510,
    "title": "Dance practice — Grace + Sagar",
    "category": "Dance"
  },
  {
    "date": "2027-04-01",
    "startMin": 450,
    "endMin": 510,
    "title": "Dance practice — Grace + Sagar",
    "category": "Dance"
  },
  {
    "date": "2027-04-02",
    "startMin": 450,
    "endMin": 510,
    "title": "Dance practice",
    "category": "Dance"
  },
  {
    "date": "2027-04-04",
    "startMin": 450,
    "endMin": 510,
    "title": "Dance practice",
    "category": "Dance"
  },
  {
    "date": "2027-04-03",
    "startMin": 480,
    "endMin": 510,
    "title": "Get dressed (Mandap + Haldi outfit)",
    "category": "Prep & beauty"
  },
  {
    "date": "2027-04-03",
    "startMin": 510,
    "endMin": 570,
    "title": "Mandap Moorat (Shubh)",
    "category": "Ritual"
  },
  {
    "date": "2027-04-04",
    "startMin": 510,
    "endMin": 570,
    "title": "Get dressed + first look / photos",
    "category": "Prep & beauty"
  },
  {
    "date": "2027-04-01",
    "startMin": 540,
    "endMin": 720,
    "title": "Vendor / venue walkthrough",
    "tentative": true,
    "category": "Logistics"
  },
  {
    "date": "2027-04-03",
    "startMin": 570,
    "endMin": 600,
    "title": "Break / guests move to Haldi",
    "category": "Rest & buffer"
  },
  {
    "date": "2027-04-04",
    "startMin": 570,
    "endMin": 600,
    "title": "Baraat (Labh 9:46)",
    "category": "Ritual"
  },
  {
    "date": "2027-03-30",
    "startMin": 600,
    "endMin": 720,
    "title": "Venue / vendor checks",
    "tentative": true,
    "category": "Logistics"
  },
  {
    "date": "2027-03-31",
    "startMin": 600,
    "endMin": 720,
    "title": "Welcome bag delivery / decor check",
    "tentative": true,
    "category": "Logistics"
  },
  {
    "date": "2027-04-03",
    "startMin": 600,
    "endMin": 630,
    "title": "Haldi: pooja (food parallel)",
    "category": "Ritual"
  },
  {
    "date": "2027-04-04",
    "startMin": 600,
    "endMin": 615,
    "title": "Ceremony: Swagatam",
    "category": "Ritual"
  },
  {
    "date": "2027-04-05",
    "startMin": 600,
    "endMin": 720,
    "title": "Free / farewell",
    "category": "Rest & buffer"
  },
  {
    "date": "2027-04-04",
    "startMin": 615,
    "endMin": 630,
    "title": "Ceremony: Ganesh Pooja",
    "category": "Ritual"
  },
  {
    "date": "2027-03-29",
    "startMin": 630,
    "endMin": 840,
    "title": "✈ Flight JFK→CUN 10:45–2:02",
    "category": "Travel"
  },
  {
    "date": "2027-04-03",
    "startMin": 630,
    "endMin": 705,
    "title": "Haldi: applying by guests (food parallel)",
    "category": "Food & drink"
  },
  {
    "date": "2027-04-04",
    "startMin": 630,
    "endMin": 645,
    "title": "Ceremony: Kanya Aagman",
    "category": "Ritual"
  },
  {
    "date": "2027-04-04",
    "startMin": 645,
    "endMin": 660,
    "title": "Ceremony: Jaimala & Varmala",
    "category": "Ritual"
  },
  {
    "date": "2027-04-04",
    "startMin": 660,
    "endMin": 675,
    "title": "Ceremony: Kanya Daan & Hasta Melap",
    "category": "Ritual"
  },
  {
    "date": "2027-04-04",
    "startMin": 675,
    "endMin": 690,
    "title": "Ceremony: Mangalpheras",
    "category": "Ritual"
  },
  {
    "date": "2027-04-04",
    "startMin": 690,
    "endMin": 705,
    "title": "Ceremony: Saptapadi",
    "category": "Ritual"
  },
  {
    "date": "2027-04-03",
    "startMin": 705,
    "endMin": 720,
    "title": "Haldi: water photoshoot — ocean run",
    "category": "Photos"
  },
  {
    "date": "2027-04-04",
    "startMin": 705,
    "endMin": 720,
    "title": "Ceremony: Mangalsutra/Sindoor/Ring",
    "category": "Ritual"
  },
  {
    "date": "2027-04-01",
    "startMin": 720,
    "endMin": 960,
    "title": "Loto Mehndi (family/bridal)",
    "tentative": true,
    "category": "Ritual"
  },
  {
    "date": "2027-04-03",
    "startMin": 720,
    "endMin": 780,
    "title": "Lunch / rinse / rest",
    "category": "Food & drink"
  },
  {
    "date": "2027-04-04",
    "startMin": 720,
    "endMin": 735,
    "title": "Ceremony: Akhand Saubhagyavati",
    "category": "Ritual"
  },
  {
    "date": "2027-04-04",
    "startMin": 735,
    "endMin": 750,
    "title": "Ceremony: Aashirwad",
    "category": "Ritual"
  },
  {
    "date": "2027-04-04",
    "startMin": 750,
    "endMin": 840,
    "title": "Ceremony lunch + coconut bar",
    "category": "Ritual"
  },
  {
    "date": "2027-04-02",
    "startMin": 780,
    "endMin": 900,
    "title": "Hair / makeup",
    "category": "Prep & beauty"
  },
  {
    "date": "2027-04-03",
    "startMin": 780,
    "endMin": 930,
    "title": "Hair / makeup (Sangeet)",
    "category": "Prep & beauty"
  },
  {
    "date": "2027-03-29",
    "startMin": 840,
    "endMin": 960,
    "title": "Arrive / transfer / check in",
    "category": "Travel"
  },
  {
    "date": "2027-04-04",
    "startMin": 840,
    "endMin": 930,
    "title": "Rest / outfit change",
    "category": "Rest & buffer"
  },
  {
    "date": "2027-04-02",
    "startMin": 900,
    "endMin": 990,
    "title": "Get dressed + couple photos",
    "category": "Prep & beauty"
  },
  {
    "date": "2027-04-06",
    "startMin": 900,
    "endMin": 1230,
    "title": "✈ Flight CUN→JFK 3:20–8:18",
    "category": "Travel"
  },
  {
    "date": "2027-04-03",
    "startMin": 930,
    "endMin": 990,
    "title": "Get dressed + photos",
    "category": "Prep & beauty"
  },
  {
    "date": "2027-04-04",
    "startMin": 930,
    "endMin": 990,
    "title": "Touch-up + portraits",
    "category": "Prep & beauty"
  },
  {
    "date": "2027-03-29",
    "startMin": 960,
    "endMin": 1020,
    "title": "Get luggage from Eunice",
    "category": "Logistics"
  },
  {
    "date": "2027-04-02",
    "startMin": 990,
    "endMin": 1050,
    "title": "Family photos / venue check",
    "category": "Photos"
  },
  {
    "date": "2027-04-03",
    "startMin": 990,
    "endMin": 1050,
    "title": "Mameru (Amrit)",
    "category": "Ritual"
  },
  {
    "date": "2027-04-04",
    "startMin": 990,
    "endMin": 1050,
    "title": "Cocktail hour",
    "category": "Food & drink"
  },
  {
    "date": "2027-03-29",
    "startMin": 1020,
    "endMin": 1140,
    "title": "Build gift bags for guests",
    "category": "Logistics"
  },
  {
    "date": "2027-04-02",
    "startMin": 1050,
    "endMin": 1080,
    "title": "Buffer / guest arrival",
    "category": "Rest & buffer"
  },
  {
    "date": "2027-04-03",
    "startMin": 1050,
    "endMin": 1080,
    "title": "Buffer / guest arrival",
    "category": "Rest & buffer"
  },
  {
    "date": "2027-04-04",
    "startMin": 1050,
    "endMin": 1080,
    "title": "Buffer / guest arrival",
    "category": "Rest & buffer"
  },
  {
    "date": "2027-04-02",
    "startMin": 1080,
    "endMin": 1110,
    "title": "Welcome: arrival + drinks",
    "category": "Party"
  },
  {
    "date": "2027-04-03",
    "startMin": 1080,
    "endMin": 1110,
    "title": "Sangeet: arrival, mehndi, food",
    "category": "Ritual"
  },
  {
    "date": "2027-04-04",
    "startMin": 1080,
    "endMin": 1110,
    "title": "Reception: entrance + first dance",
    "category": "Dance"
  },
  {
    "date": "2027-04-02",
    "startMin": 1110,
    "endMin": 1200,
    "title": "Welcome Dinner — Tex-Mex",
    "category": "Food & drink"
  },
  {
    "date": "2027-04-03",
    "startMin": 1110,
    "endMin": 1200,
    "title": "Sangeet: performances",
    "category": "Party"
  },
  {
    "date": "2027-04-04",
    "startMin": 1110,
    "endMin": 1170,
    "title": "Reception: dinner",
    "category": "Food & drink"
  },
  {
    "date": "2027-03-29",
    "startMin": 1170,
    "endMin": 1230,
    "title": "Dance practice #2",
    "category": "Dance"
  },
  {
    "date": "2027-03-30",
    "startMin": 1170,
    "endMin": 1230,
    "title": "Dance practice #2",
    "category": "Dance"
  },
  {
    "date": "2027-03-31",
    "startMin": 1170,
    "endMin": 1230,
    "title": "Dance practice #2",
    "category": "Dance"
  },
  {
    "date": "2027-04-01",
    "startMin": 1170,
    "endMin": 1230,
    "title": "Dance practice #2",
    "category": "Dance"
  },
  {
    "date": "2027-04-04",
    "startMin": 1170,
    "endMin": 1200,
    "title": "Reception: toasts",
    "category": "Party"
  },
  {
    "date": "2027-04-02",
    "startMin": 1200,
    "endMin": 1290,
    "title": "Bonfire + vegan s'mores",
    "category": "Food & drink"
  },
  {
    "date": "2027-04-03",
    "startMin": 1200,
    "endMin": 1320,
    "title": "Garba",
    "category": "Dance"
  },
  {
    "date": "2027-04-04",
    "startMin": 1200,
    "endMin": 1320,
    "title": "Reception: open dance floor",
    "category": "Dance"
  },
  {
    "date": "2027-04-02",
    "startMin": 1290,
    "endMin": 1320,
    "title": "Wind down / Sat announcements",
    "category": "Rest & buffer"
  },
  {
    "date": "2027-04-04",
    "startMin": 1320,
    "endMin": 1560,
    "title": "Afterparty — Dreams/Secrets nightclub",
    "category": "Party"
  }
];

export interface PujaSeedItem { list: PujaList; item: string; }

export const PUJA_SEED: PujaSeedItem[] = [
  {
    "list": "Graha Shanti",
    "item": "Coconut - 2"
  },
  {
    "list": "Graha Shanti",
    "item": "Sopari - 15"
  },
  {
    "list": "Graha Shanti",
    "item": "Jaggery"
  },
  {
    "list": "Graha Shanti",
    "item": "Rice grain - 1/2 LB"
  },
  {
    "list": "Graha Shanti",
    "item": "Nadachhadi"
  },
  {
    "list": "Graha Shanti",
    "item": "Kapur"
  },
  {
    "list": "Graha Shanti",
    "item": "Havan samagri - 1 package"
  },
  {
    "list": "Graha Shanti",
    "item": "Ghee - 500g"
  },
  {
    "list": "Graha Shanti",
    "item": "Match box, Agarbati, Diya"
  },
  {
    "list": "Graha Shanti",
    "item": "Puja po (Kanku, Abil, gulal)"
  },
  {
    "list": "Graha Shanti",
    "item": "Red and white cloth - 1 meter"
  },
  {
    "list": "Graha Shanti",
    "item": "Minthal - 4"
  },
  {
    "list": "Graha Shanti",
    "item": "Manek sthambh - 2"
  },
  {
    "list": "Graha Shanti",
    "item": "Pithi"
  },
  {
    "list": "Graha Shanti",
    "item": "Khesh"
  },
  {
    "list": "Graha Shanti",
    "item": "Flower garland if needed"
  },
  {
    "list": "Graha Shanti",
    "item": "Jav - 250g"
  },
  {
    "list": "Graha Shanti",
    "item": "Sesame - 250g"
  },
  {
    "list": "Graha Shanti",
    "item": "Panchamrut"
  },
  {
    "list": "Graha Shanti",
    "item": "Sweet"
  },
  {
    "list": "Graha Shanti",
    "item": "Flower"
  },
  {
    "list": "Graha Shanti",
    "item": "Fruit"
  },
  {
    "list": "Graha Shanti",
    "item": "Bajath - 3"
  },
  {
    "list": "Graha Shanti",
    "item": "Ganesh statue"
  },
  {
    "list": "Graha Shanti",
    "item": "Havan kund"
  },
  {
    "list": "Graha Shanti",
    "item": "Nagarvel pan leaves - 20"
  },
  {
    "list": "Graha Shanti",
    "item": "Foil aluminum"
  },
  {
    "list": "Graha Shanti",
    "item": "Foil tray"
  },
  {
    "list": "Graha Shanti",
    "item": "Thali steel - 3"
  },
  {
    "list": "Graha Shanti",
    "item": "Spoon - 3"
  },
  {
    "list": "Graha Shanti",
    "item": "Copper kalash"
  },
  {
    "list": "Graha Shanti",
    "item": "Paper napkin"
  },
  {
    "list": "Graha Shanti",
    "item": "Dry coconut"
  },
  {
    "list": "Graha Shanti",
    "item": "Kanshar"
  },
  {
    "list": "Wedding",
    "item": "Chuni or dupatta for gathbandhan"
  },
  {
    "list": "Wedding",
    "item": "Garland - 2"
  },
  {
    "list": "Wedding",
    "item": "Dry coconut"
  },
  {
    "list": "Wedding",
    "item": "Flowers"
  },
  {
    "list": "Wedding",
    "item": "Sweet"
  },
  {
    "list": "Wedding",
    "item": "Nagarvel pan / pan ke patte - 10"
  },
  {
    "list": "Wedding",
    "item": "Ganesh ji statue"
  },
  {
    "list": "Wedding",
    "item": "Kalash"
  },
  {
    "list": "Wedding",
    "item": "Coconut"
  },
  {
    "list": "Wedding",
    "item": "Bride + groom dupattas to tie the knot"
  }
];
