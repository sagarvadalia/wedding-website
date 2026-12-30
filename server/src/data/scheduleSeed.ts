import type { ScheduleCategory } from '../schedule/domain.js';

// Best-effort working schedule for Mar 29–Apr 6 2027. Times, venues, and menus
// are still being confirmed; notes hold the open questions. `tentative` marks a
// block that is still a placeholder. Puja items are from Dad, Dec 28 2026.
// Inserted once per seed version; after that the database is the source of truth.
// seedIndex keeps each row on its original ID if this file is reordered.
// Keys link people, events, and tasks. Phone numbers are added in admin.
export interface ScheduleSeedEvent {
  seedIndex: number; key: string; date: string; startMin: number; endMin: number; title: string;
  category: ScheduleCategory; location: string; notes: string;
  assigneeKeys: string[]; tentative: boolean;
}
export interface ScheduleSeedPerson {
  seedIndex: number; key: string; name: string; role: string; phone: string;
  keyContact: boolean; seesFullSchedule: boolean;
}
export interface ScheduleSeedTask {
  seedIndex: number; key: string; title: string; assigneeKeys: string[];
  date: string | null; startMin: number | null; endMin: number | null;
  location: string; notes: string; eventKey: string | null; done: boolean;
  waitingOn: string; followUpDate: string | null;
}
export interface PujaSeedItem {
  seedIndex: number; list: string; bag: string; item: string; ownerKey: string | null;
}

export const PEOPLE_SEED: ScheduleSeedPerson[] = [
  // Couple, family, planners, vendors, then guests.
  {
    "key": "grace",
    "name": "Grace Capati",
    "role": "Bride",
    "phone": "",
    "keyContact": true,
    "seesFullSchedule": true,
    "seedIndex": 0
  },
  {
    "key": "sagar",
    "name": "Sagar Vadalia",
    "role": "Groom",
    "phone": "",
    "keyContact": true,
    "seesFullSchedule": true,
    "seedIndex": 1
  },
  {
    "key": "velia",
    "name": "Velia Azares Capati",
    "role": "Mother of bride / traveling with couple",
    "phone": "",
    "keyContact": false,
    "seesFullSchedule": true,
    "seedIndex": 11
  },
  {
    "key": "hiren",
    "name": "Hiren Vadalia (Dad)",
    "role": "Father of groom",
    "phone": "",
    "keyContact": true,
    "seesFullSchedule": true,
    "seedIndex": 8
  },
  {
    "key": "amita",
    "name": "Amita Vadalia",
    "role": "Family",
    "phone": "",
    "keyContact": true,
    "seesFullSchedule": true,
    "seedIndex": 9
  },
  {
    "key": "aakash",
    "name": "Aakash Vadalia",
    "role": "Family / Welcome Dinner playlist",
    "phone": "",
    "keyContact": false,
    "seesFullSchedule": true,
    "seedIndex": 10
  },
  {
    "key": "preeti",
    "name": "Preeti Sheth",
    "role": "Family — Jain meal",
    "phone": "",
    "keyContact": false,
    "seesFullSchedule": false,
    "seedIndex": 18
  },
  {
    "key": "eunice",
    "name": "Eunice Bravo",
    "role": "Wedding planner",
    "phone": "",
    "keyContact": true,
    "seesFullSchedule": true,
    "seedIndex": 2
  },
  {
    "key": "monica",
    "name": "Monica Cardona",
    "role": "Dreams wedding coordinator",
    "phone": "",
    "keyContact": true,
    "seesFullSchedule": true,
    "seedIndex": 3
  },
  {
    "key": "jess",
    "name": "Jess DeBruin",
    "role": "Room block — Indian Destination Wedding",
    "phone": "",
    "keyContact": false,
    "seesFullSchedule": false,
    "seedIndex": 12
  },
  {
    "key": "ateet",
    "name": "Ateet Ahuja",
    "role": "Room block — Indian Destination Wedding",
    "phone": "",
    "keyContact": false,
    "seesFullSchedule": false,
    "seedIndex": 13
  },
  {
    "key": "samir",
    "name": "Samir Thaker",
    "role": "DJ / MC (DJ Crown)",
    "phone": "",
    "keyContact": true,
    "seesFullSchedule": false,
    "seedIndex": 4
  },
  {
    "key": "take-it-photo",
    "name": "Take It Photo",
    "role": "Photo / video",
    "phone": "",
    "keyContact": true,
    "seesFullSchedule": false,
    "seedIndex": 5
  },
  {
    "key": "gaby",
    "name": "Gaby (Loto Mehndi)",
    "role": "Mehndi artist",
    "phone": "",
    "keyContact": false,
    "seesFullSchedule": false,
    "seedIndex": 6
  },
  {
    "key": "priest",
    "name": "Priest",
    "role": "Priest — name TBC",
    "phone": "",
    "keyContact": true,
    "seesFullSchedule": false,
    "seedIndex": 7
  },
  {
    "key": "paola",
    "name": "Paola (Pistilo)",
    "role": "Florals / decor",
    "phone": "",
    "keyContact": false,
    "seesFullSchedule": false,
    "seedIndex": 14
  },
  {
    "key": "faride",
    "name": "Faride (Patravali)",
    "role": "Catering",
    "phone": "",
    "keyContact": false,
    "seesFullSchedule": false,
    "seedIndex": 15
  },
  {
    "key": "kalli",
    "name": "Kalliopi Siamidou",
    "role": "First-dance instructor",
    "phone": "",
    "keyContact": false,
    "seesFullSchedule": false,
    "seedIndex": 16
  },
  {
    "key": "nikunj",
    "name": "Nikunj",
    "role": "Welcome-bag items (bottle/fan/tote)",
    "phone": "",
    "keyContact": false,
    "seesFullSchedule": false,
    "seedIndex": 17
  },
  {
    "key": "laura",
    "name": "Laura",
    "role": "Guest — hotel to book",
    "phone": "",
    "keyContact": false,
    "seesFullSchedule": false,
    "seedIndex": 19
  },
];

export const SCHEDULE_SEED: ScheduleSeedEvent[] = [
  // Monday 2027-03-29
  {
    "key": "2027-03-29-flight-jfk-cun-10-45-2-02",
    "date": "2027-03-29",
    "startMin": 630,
    "endMin": 840,
    "title": "✈ Flight JFK→CUN 10:45–2:02",
    "category": "Travel",
    "location": "JFK → CUN (Delta)",
    "notes": "Grace, Sagar and Velia. Carry-on only. Arrive early; wedding outfits/puja essentials in carry-on if possible.",
    "assigneeKeys": [
      "grace",
      "sagar",
      "velia"
    ],
    "tentative": false,
    "seedIndex": 20
  },
  {
    "key": "2027-03-29-arrive-transfer-check-in",
    "date": "2027-03-29",
    "startMin": 840,
    "endMin": 960,
    "title": "Arrive / transfer / check in",
    "category": "Travel",
    "location": "CUN → Dreams Playa Mujeres",
    "notes": "Indian Destination Wedding owns airport transfers. Check in, confirm room, welcome-bag handout/delivery plan with front desk/eConcierge.",
    "assigneeKeys": [
      "grace",
      "sagar",
      "eunice"
    ],
    "tentative": false,
    "seedIndex": 36
  },
  {
    "key": "2027-03-29-get-luggage-from-eunice",
    "date": "2027-03-29",
    "startMin": 960,
    "endMin": 1020,
    "title": "Get luggage from Eunice",
    "category": "Logistics",
    "location": "Dreams Playa Mujeres — Eunice",
    "notes": "Collect luggage/items held by Eunice. Inventory against packing list before gift-bag build.",
    "assigneeKeys": [
      "sagar",
      "eunice"
    ],
    "tentative": false,
    "seedIndex": 42
  },
  {
    "key": "2027-03-29-build-gift-bags-for-guests",
    "date": "2027-03-29",
    "startMin": 1020,
    "endMin": 1140,
    "title": "Build gift bags for guests",
    "category": "Logistics",
    "location": "Dreams Playa Mujeres — room TBC",
    "notes": "Build ~80-90 welcome/gift bags: tote, flask/bottle, fan, magnet (TBC) + fillers. Identical bags may allow free check-in handout — confirm fee vs named/in-room delivery.",
    "assigneeKeys": [
      "grace",
      "sagar",
      "aakash"
    ],
    "tentative": false,
    "seedIndex": 46
  },
  {
    "key": "2027-03-29-dance-practice-2",
    "date": "2027-03-29",
    "startMin": 1170,
    "endMin": 1230,
    "title": "Dance practice #2",
    "category": "Dance",
    "location": "Dreams Playa Mujeres — space TBC",
    "notes": "Grace + Sagar daily practice. First dance 'Lucky' (second half TBC) + Bollywood/English combo (song TBC).",
    "assigneeKeys": [
      "grace",
      "sagar"
    ],
    "tentative": false,
    "seedIndex": 56
  },
  // Tuesday 2027-03-30
  {
    "key": "2027-03-30-dance-practice-grace-sagar",
    "date": "2027-03-30",
    "startMin": 450,
    "endMin": 510,
    "title": "Dance practice — Grace + Sagar",
    "category": "Dance",
    "location": "Dreams Playa Mujeres — space TBC",
    "notes": "Grace + Sagar daily practice. First dance 'Lucky' (second half TBC) + Bollywood/English combo (song TBC).",
    "assigneeKeys": [
      "grace",
      "sagar"
    ],
    "tentative": false,
    "seedIndex": 3
  },
  {
    "key": "2027-03-30-venue-vendor-checks",
    "date": "2027-03-30",
    "startMin": 600,
    "endMin": 720,
    "title": "Venue / vendor checks",
    "tentative": true,
    "category": "Logistics",
    "location": "Dreams Playa Mujeres",
    "notes": "Check decor, signage/stands, welcome bags, AV/LED, photo/DJ load-in, vendor rooms/meals.",
    "assigneeKeys": [
      "grace",
      "sagar",
      "eunice",
      "monica"
    ],
    "seedIndex": 14
  },
  {
    "key": "2027-03-30-dance-practice-2",
    "date": "2027-03-30",
    "startMin": 1170,
    "endMin": 1230,
    "title": "Dance practice #2",
    "category": "Dance",
    "location": "Dreams Playa Mujeres — space TBC",
    "notes": "Grace + Sagar daily practice. First dance 'Lucky' (second half TBC) + Bollywood/English combo (song TBC).",
    "assigneeKeys": [
      "grace",
      "sagar"
    ],
    "tentative": false,
    "seedIndex": 57
  },
  // Wednesday 2027-03-31
  {
    "key": "2027-03-31-dance-practice-grace-sagar",
    "date": "2027-03-31",
    "startMin": 450,
    "endMin": 510,
    "title": "Dance practice — Grace + Sagar",
    "category": "Dance",
    "location": "Dreams Playa Mujeres — space TBC",
    "notes": "Grace + Sagar daily practice. First dance 'Lucky' (second half TBC) + Bollywood/English combo (song TBC).",
    "assigneeKeys": [
      "grace",
      "sagar"
    ],
    "tentative": false,
    "seedIndex": 4
  },
  {
    "key": "2027-03-31-welcome-bag-delivery-decor-check",
    "date": "2027-03-31",
    "startMin": 600,
    "endMin": 720,
    "title": "Welcome bag delivery / decor check",
    "tentative": true,
    "category": "Logistics",
    "location": "Dreams Playa Mujeres — front desk",
    "notes": "Confirm identical-bag handout vs $3-$10/bag named/in-room fee; do not assume free.",
    "assigneeKeys": [
      "grace",
      "sagar",
      "eunice",
      "monica"
    ],
    "seedIndex": 15
  },
  {
    "key": "2027-03-31-dance-practice-2",
    "date": "2027-03-31",
    "startMin": 1170,
    "endMin": 1230,
    "title": "Dance practice #2",
    "category": "Dance",
    "location": "Dreams Playa Mujeres — space TBC",
    "notes": "Grace + Sagar daily practice. First dance 'Lucky' (second half TBC) + Bollywood/English combo (song TBC).",
    "assigneeKeys": [
      "grace",
      "sagar"
    ],
    "tentative": false,
    "seedIndex": 58
  },
  // Thursday 2027-04-01
  {
    "key": "2027-04-01-dance-practice-grace-sagar",
    "date": "2027-04-01",
    "startMin": 450,
    "endMin": 510,
    "title": "Dance practice — Grace + Sagar",
    "category": "Dance",
    "location": "Dreams Playa Mujeres — space TBC",
    "notes": "Grace + Sagar daily practice. First dance 'Lucky' (second half TBC) + Bollywood/English combo (song TBC).",
    "assigneeKeys": [
      "grace",
      "sagar"
    ],
    "tentative": false,
    "seedIndex": 5
  },
  {
    "key": "2027-04-01-vendor-venue-walkthrough",
    "date": "2027-04-01",
    "startMin": 540,
    "endMin": 720,
    "title": "Vendor / venue walkthrough",
    "tentative": true,
    "category": "Logistics",
    "location": "Dreams Playa Mujeres",
    "notes": "Confirm venues, rain backup, Central Garden vs beach gazebo, baraat route/dhol/agni, decor allowed list + grandfathering, stage/flip, garba floor, extension price/leeway.",
    "assigneeKeys": [
      "grace",
      "sagar",
      "eunice",
      "monica"
    ],
    "seedIndex": 11
  },
  {
    "key": "2027-04-01-loto-mehndi-family-bridal",
    "date": "2027-04-01",
    "startMin": 720,
    "endMin": 960,
    "title": "Loto Mehndi (family/bridal)",
    "tentative": true,
    "category": "Ritual",
    "location": "Dreams Playa Mujeres — location TBC",
    "notes": "Loto/Gaby bridal/family mehndi. Coconut/olive-oil-only aftercare for Grace (nut allergy). Deposit via resort/payment link to confirm.",
    "assigneeKeys": [
      "grace",
      "gaby",
      "monica"
    ],
    "seedIndex": 29
  },
  {
    "key": "2027-04-01-dance-practice-2",
    "date": "2027-04-01",
    "startMin": 1170,
    "endMin": 1230,
    "title": "Dance practice #2",
    "category": "Dance",
    "location": "Dreams Playa Mujeres — space TBC",
    "notes": "Grace + Sagar daily practice. First dance 'Lucky' (second half TBC) + Bollywood/English combo (song TBC).",
    "assigneeKeys": [
      "grace",
      "sagar"
    ],
    "tentative": false,
    "seedIndex": 59
  },
  // Friday 2027-04-02
  {
    "key": "2027-04-02-dance-practice",
    "date": "2027-04-02",
    "startMin": 450,
    "endMin": 510,
    "title": "Dance practice",
    "category": "Dance",
    "location": "Dreams Playa Mujeres — space TBC",
    "notes": "Grace + Sagar daily practice. First dance 'Lucky' (second half TBC) + Bollywood/English combo (song TBC).",
    "assigneeKeys": [
      "grace",
      "sagar"
    ],
    "tentative": false,
    "seedIndex": 6
  },
  {
    "key": "2027-04-02-hair-makeup",
    "date": "2027-04-02",
    "startMin": 780,
    "endMin": 900,
    "title": "Hair / makeup",
    "category": "Prep & beauty",
    "location": "Getting-ready room TBC",
    "notes": "Hair/makeup; confirm artist call time, touch-up kit, nut-free products for Grace.",
    "assigneeKeys": [
      "grace"
    ],
    "tentative": false,
    "seedIndex": 34
  },
  {
    "key": "2027-04-02-get-dressed-couple-photos",
    "date": "2027-04-02",
    "startMin": 900,
    "endMin": 990,
    "title": "Get dressed + couple photos",
    "category": "Prep & beauty",
    "location": "Getting-ready room",
    "notes": "Welcome outfit + couple photos.",
    "assigneeKeys": [
      "grace",
      "sagar",
      "take-it-photo"
    ],
    "tentative": false,
    "seedIndex": 38
  },
  {
    "key": "2027-04-02-family-photos-venue-check",
    "date": "2027-04-02",
    "startMin": 990,
    "endMin": 1050,
    "title": "Family photos / venue check",
    "category": "Photos",
    "location": "Dreams Playa Mujeres",
    "notes": "Family photos + venue check before Welcome.",
    "assigneeKeys": [
      "grace",
      "sagar",
      "take-it-photo"
    ],
    "tentative": false,
    "seedIndex": 43
  },
  {
    "key": "2027-04-02-buffer-guest-arrival",
    "date": "2027-04-02",
    "startMin": 1050,
    "endMin": 1080,
    "title": "Buffer / guest arrival",
    "category": "Rest & buffer",
    "location": "Dreams Playa Mujeres",
    "notes": "Buffer / guest arrival. Water, shade, seating, signage.",
    "assigneeKeys": [
      "eunice",
      "monica"
    ],
    "tentative": false,
    "seedIndex": 47
  },
  {
    "key": "2027-04-02-welcome-arrival-drinks",
    "date": "2027-04-02",
    "startMin": 1080,
    "endMin": 1110,
    "title": "Welcome: arrival + drinks",
    "category": "Party",
    "location": "Beach — Welcome Dinner TBC",
    "notes": "Beach Welcome lock Fri 6-10pm unconfirmed (contract/budget times differ). Lighting/noise, firm sand access for elderly/wheelchairs.",
    "assigneeKeys": [
      "grace",
      "sagar",
      "eunice",
      "monica"
    ],
    "tentative": false,
    "seedIndex": 50
  },
  {
    "key": "2027-04-02-welcome-dinner-tex-mex",
    "date": "2027-04-02",
    "startMin": 1110,
    "endMin": 1200,
    "title": "Welcome Dinner — Tex-Mex",
    "category": "Food & drink",
    "location": "Beach — TBC",
    "notes": "Mexican/Tex-Mex proposed. Nut-free for Grace dish-by-dish; Jain no onion/garlic/potatoes; eggless desserts.",
    "assigneeKeys": [
      "grace",
      "sagar",
      "eunice"
    ],
    "tentative": false,
    "seedIndex": 53
  },
  {
    "key": "2027-04-02-bonfire-vegan-s-mores",
    "date": "2027-04-02",
    "startMin": 1200,
    "endMin": 1290,
    "title": "Bonfire + vegan s'mores",
    "category": "Food & drink",
    "location": "Beach — TBC",
    "notes": "Bonfire + vegan s'mores proposed; pricing/menu/permission unconfirmed.",
    "assigneeKeys": [
      "grace",
      "sagar",
      "monica"
    ],
    "tentative": false,
    "seedIndex": 61
  },
  {
    "key": "2027-04-02-wind-down-sat-announcements",
    "date": "2027-04-02",
    "startMin": 1290,
    "endMin": 1320,
    "title": "Wind down / Sat announcements",
    "category": "Rest & buffer",
    "location": "Beach → rooms",
    "notes": "Announce Sat Mandap 8:30 / Haldi 10, dress, transport within resort.",
    "assigneeKeys": [
      "grace",
      "sagar",
      "eunice"
    ],
    "tentative": false,
    "seedIndex": 64
  },
  // Saturday 2027-04-03
  {
    "key": "2027-04-03-hair-makeup",
    "date": "2027-04-03",
    "startMin": 360,
    "endMin": 420,
    "title": "Hair / makeup",
    "category": "Prep & beauty",
    "location": "Getting-ready room TBC",
    "notes": "Hair/makeup; confirm artist call time, touch-up kit, nut-free products for Grace.",
    "assigneeKeys": [
      "grace"
    ],
    "tentative": false,
    "seedIndex": 0
  },
  {
    "key": "2027-04-03-dance-practice",
    "date": "2027-04-03",
    "startMin": 420,
    "endMin": 480,
    "title": "Dance practice",
    "category": "Dance",
    "location": "Dreams Playa Mujeres — space TBC",
    "notes": "Grace + Sagar daily practice. First dance 'Lucky' (second half TBC) + Bollywood/English combo (song TBC).",
    "assigneeKeys": [
      "grace",
      "sagar"
    ],
    "tentative": false,
    "seedIndex": 2
  },
  {
    "key": "2027-04-03-get-dressed-mandap-haldi-outfit",
    "date": "2027-04-03",
    "startMin": 480,
    "endMin": 510,
    "title": "Get dressed (Mandap + Haldi outfit)",
    "category": "Prep & beauty",
    "location": "Getting-ready room",
    "notes": "Same outfit for Mandap Moorat + Haldi — no Haldi outfit change. Stain-friendly / rinse plan after.",
    "assigneeKeys": [
      "grace",
      "sagar"
    ],
    "tentative": false,
    "seedIndex": 8
  },
  {
    "key": "2027-04-03-mandap-moorat-shubh",
    "date": "2027-04-03",
    "startMin": 510,
    "endMin": 570,
    "title": "Mandap Moorat (Shubh)",
    "category": "Ritual",
    "location": "Dreams Playa Mujeres — venue TBC",
    "notes": "Shubh 8:15-9:47am. Priest to confirm exact ritual order/items. Graha Shanti items triple-check.",
    "assigneeKeys": [
      "grace",
      "sagar",
      "priest",
      "hiren",
      "amita"
    ],
    "tentative": false,
    "seedIndex": 9
  },
  {
    "key": "2027-04-03-break-guests-move-to-haldi",
    "date": "2027-04-03",
    "startMin": 570,
    "endMin": 600,
    "title": "Break / guests move to Haldi",
    "category": "Rest & buffer",
    "location": "Mandap → Haldi venue",
    "notes": "Guests move; water/shade; food service starts in parallel at Haldi.",
    "assigneeKeys": [
      "eunice",
      "monica"
    ],
    "tentative": false,
    "seedIndex": 12
  },
  {
    "key": "2027-04-03-haldi-pooja-food-parallel",
    "date": "2027-04-03",
    "startMin": 600,
    "endMin": 630,
    "title": "Haldi: pooja (food parallel)",
    "category": "Ritual",
    "location": "Haldi venue TBC",
    "notes": "First 30 min pooja. Food served in parallel. Haldi in Rog window 9:47-11:19 — priest guidance needed.",
    "assigneeKeys": [
      "grace",
      "sagar",
      "priest"
    ],
    "tentative": false,
    "seedIndex": 16
  },
  {
    "key": "2027-04-03-haldi-applying-by-guests-food-parallel",
    "date": "2027-04-03",
    "startMin": 630,
    "endMin": 705,
    "title": "Haldi: applying by guests (food parallel)",
    "category": "Food & drink",
    "location": "Haldi venue TBC",
    "notes": "Guests apply haldi ~75 min. Food grazing in parallel; chai/lassi/chaas. Nut-free/eggless desserts; Jain plate no onion/garlic/potatoes.",
    "assigneeKeys": [
      "grace",
      "sagar"
    ],
    "tentative": false,
    "seedIndex": 21
  },
  {
    "key": "2027-04-03-haldi-water-photoshoot-ocean-run",
    "date": "2027-04-03",
    "startMin": 705,
    "endMin": 720,
    "title": "Haldi: water photoshoot — ocean run",
    "category": "Photos",
    "location": "Beach / ocean",
    "notes": "Last 15 min water photoshoot, bridal party ocean run. Towels, rinse, protect hair/makeup for later.",
    "assigneeKeys": [
      "grace",
      "sagar",
      "take-it-photo"
    ],
    "tentative": false,
    "seedIndex": 27
  },
  {
    "key": "2027-04-03-lunch-rinse-rest",
    "date": "2027-04-03",
    "startMin": 720,
    "endMin": 780,
    "title": "Lunch / rinse / rest",
    "category": "Food & drink",
    "location": "Dreams Playa Mujeres",
    "notes": "Rinse haldi, lunch, rest before Sangeet prep. Check stains on outfit/skin.",
    "assigneeKeys": [
      "grace",
      "sagar"
    ],
    "tentative": false,
    "seedIndex": 30
  },
  {
    "key": "2027-04-03-hair-makeup-sangeet",
    "date": "2027-04-03",
    "startMin": 780,
    "endMin": 930,
    "title": "Hair / makeup (Sangeet)",
    "category": "Prep & beauty",
    "location": "Getting-ready room TBC",
    "notes": "Sangeet hair/makeup after Haldi rinse/rest.",
    "assigneeKeys": [
      "grace"
    ],
    "tentative": false,
    "seedIndex": 35
  },
  {
    "key": "2027-04-03-get-dressed-photos",
    "date": "2027-04-03",
    "startMin": 930,
    "endMin": 990,
    "title": "Get dressed + photos",
    "category": "Prep & beauty",
    "location": "Getting-ready room",
    "notes": "Sangeet outfit + photos.",
    "assigneeKeys": [
      "grace",
      "sagar",
      "take-it-photo"
    ],
    "tentative": false,
    "seedIndex": 40
  },
  {
    "key": "2027-04-03-mameru-amrit",
    "date": "2027-04-03",
    "startMin": 990,
    "endMin": 1050,
    "title": "Mameru (Amrit)",
    "category": "Ritual",
    "location": "Dreams Playa Mujeres — venue TBC",
    "notes": "Amrit 3:55-5:27pm. Family gifts/ritual; priest/family confirm order + items.",
    "assigneeKeys": [
      "grace",
      "sagar",
      "hiren",
      "amita",
      "velia"
    ],
    "tentative": false,
    "seedIndex": 44
  },
  {
    "key": "2027-04-03-buffer-guest-arrival",
    "date": "2027-04-03",
    "startMin": 1050,
    "endMin": 1080,
    "title": "Buffer / guest arrival",
    "category": "Rest & buffer",
    "location": "Dreams Playa Mujeres",
    "notes": "Buffer / guest arrival. Water, shade, seating, signage.",
    "assigneeKeys": [
      "eunice",
      "monica"
    ],
    "tentative": false,
    "seedIndex": 48
  },
  {
    "key": "2027-04-03-sangeet-arrival-mehndi-food",
    "date": "2027-04-03",
    "startMin": 1080,
    "endMin": 1110,
    "title": "Sangeet: arrival, mehndi, food",
    "category": "Ritual",
    "location": "Sangeet venue TBC",
    "notes": "Mehndi + Sangeet combined. Arrival, mehndi, food. Kala until 6:59pm then Labh — priest guidance. Full Patravali buffet proposed, not confirmed.",
    "assigneeKeys": [
      "grace",
      "sagar",
      "eunice",
      "samir"
    ],
    "tentative": false,
    "seedIndex": 51
  },
  {
    "key": "2027-04-03-sangeet-performances",
    "date": "2027-04-03",
    "startMin": 1110,
    "endMin": 1200,
    "title": "Sangeet: performances",
    "category": "Party",
    "location": "Sangeet venue TBC",
    "notes": "Performances; DJ Samir/Crown. Confirm run order, AV, LED floor/cold fireworks permission.",
    "assigneeKeys": [
      "grace",
      "sagar",
      "samir",
      "eunice"
    ],
    "tentative": false,
    "seedIndex": 54
  },
  {
    "key": "2027-04-03-garba",
    "date": "2027-04-03",
    "startMin": 1200,
    "endMin": 1320,
    "title": "Garba",
    "category": "Dance",
    "location": "Sangeet venue TBC",
    "notes": "Garba second half. Dandiya for ~80 parked/not ordered. Confirm floor plan + sticks allowed.",
    "assigneeKeys": [
      "grace",
      "sagar",
      "samir"
    ],
    "tentative": false,
    "seedIndex": 62
  },
  // Sunday 2027-04-04
  {
    "key": "2027-04-04-hair-makeup-ceremony",
    "date": "2027-04-04",
    "startMin": 360,
    "endMin": 450,
    "title": "Hair / makeup (Ceremony)",
    "category": "Prep & beauty",
    "location": "Getting-ready room TBC",
    "notes": "Ceremony hair/makeup. Eat + hydrate first. Nut-free products/food for Grace.",
    "assigneeKeys": [
      "grace"
    ],
    "tentative": false,
    "seedIndex": 1
  },
  {
    "key": "2027-04-04-dance-practice",
    "date": "2027-04-04",
    "startMin": 450,
    "endMin": 510,
    "title": "Dance practice",
    "category": "Dance",
    "location": "Dreams Playa Mujeres — space TBC",
    "notes": "Grace + Sagar daily practice. First dance 'Lucky' (second half TBC) + Bollywood/English combo (song TBC).",
    "assigneeKeys": [
      "grace",
      "sagar"
    ],
    "tentative": false,
    "seedIndex": 7
  },
  {
    "key": "2027-04-04-get-dressed-first-look-photos",
    "date": "2027-04-04",
    "startMin": 510,
    "endMin": 570,
    "title": "Get dressed + first look / photos",
    "category": "Prep & beauty",
    "location": "Getting-ready room",
    "notes": "Ceremony outfit, first look/photos. Dupattas for gathbandhan ready.",
    "assigneeKeys": [
      "grace",
      "sagar",
      "take-it-photo"
    ],
    "tentative": false,
    "seedIndex": 10
  },
  {
    "key": "2027-04-04-baraat-labh-9-46",
    "date": "2027-04-04",
    "startMin": 570,
    "endMin": 600,
    "title": "Baraat (Labh 9:46)",
    "category": "Ritual",
    "location": "Baraat route TBC",
    "notes": "Labh from 9:46. Route, dhol/mobile DJ, agni/fire permission unconfirmed. Water/shade for guests.",
    "assigneeKeys": [
      "sagar",
      "samir",
      "eunice",
      "monica"
    ],
    "tentative": false,
    "seedIndex": 13
  },
  {
    "key": "2027-04-04-ceremony-swagatam",
    "date": "2027-04-04",
    "startMin": 600,
    "endMin": 615,
    "title": "Ceremony: Swagatam",
    "category": "Ritual",
    "location": "Ceremony venue — Central Garden vs beach gazebo TBC",
    "notes": "Nina+Dilan program as base; priest to confirm order/timing. Labh 9:46-11:18, Amrit 11:18-12:51. Puja items + dupattas ready.",
    "assigneeKeys": [
      "grace",
      "sagar",
      "priest"
    ],
    "tentative": false,
    "seedIndex": 17
  },
  {
    "key": "2027-04-04-ceremony-ganesh-pooja",
    "date": "2027-04-04",
    "startMin": 615,
    "endMin": 630,
    "title": "Ceremony: Ganesh Pooja",
    "category": "Ritual",
    "location": "Ceremony venue — Central Garden vs beach gazebo TBC",
    "notes": "Nina+Dilan program as base; priest to confirm order/timing. Labh 9:46-11:18, Amrit 11:18-12:51. Puja items + dupattas ready.",
    "assigneeKeys": [
      "grace",
      "sagar",
      "priest"
    ],
    "tentative": false,
    "seedIndex": 19
  },
  {
    "key": "2027-04-04-ceremony-kanya-aagman",
    "date": "2027-04-04",
    "startMin": 630,
    "endMin": 645,
    "title": "Ceremony: Kanya Aagman",
    "category": "Ritual",
    "location": "Ceremony venue — Central Garden vs beach gazebo TBC",
    "notes": "Nina+Dilan program as base; priest to confirm order/timing. Labh 9:46-11:18, Amrit 11:18-12:51. Puja items + dupattas ready.",
    "assigneeKeys": [
      "grace",
      "sagar",
      "priest"
    ],
    "tentative": false,
    "seedIndex": 22
  },
  {
    "key": "2027-04-04-ceremony-jaimala-varmala",
    "date": "2027-04-04",
    "startMin": 645,
    "endMin": 660,
    "title": "Ceremony: Jaimala & Varmala",
    "category": "Ritual",
    "location": "Ceremony venue — Central Garden vs beach gazebo TBC",
    "notes": "Nina+Dilan program as base; priest to confirm order/timing. Labh 9:46-11:18, Amrit 11:18-12:51. Puja items + dupattas ready.",
    "assigneeKeys": [
      "grace",
      "sagar",
      "priest"
    ],
    "tentative": false,
    "seedIndex": 23
  },
  {
    "key": "2027-04-04-ceremony-kanya-daan-hasta-melap",
    "date": "2027-04-04",
    "startMin": 660,
    "endMin": 675,
    "title": "Ceremony: Kanya Daan & Hasta Melap",
    "category": "Ritual",
    "location": "Ceremony venue — Central Garden vs beach gazebo TBC",
    "notes": "Nina+Dilan program as base; priest to confirm order/timing. Labh 9:46-11:18, Amrit 11:18-12:51. Puja items + dupattas ready.",
    "assigneeKeys": [
      "grace",
      "sagar",
      "priest"
    ],
    "tentative": false,
    "seedIndex": 24
  },
  {
    "key": "2027-04-04-ceremony-mangalpheras",
    "date": "2027-04-04",
    "startMin": 675,
    "endMin": 690,
    "title": "Ceremony: Mangalpheras",
    "category": "Ritual",
    "location": "Ceremony venue — Central Garden vs beach gazebo TBC",
    "notes": "Nina+Dilan program as base; priest to confirm order/timing. Labh 9:46-11:18, Amrit 11:18-12:51. Puja items + dupattas ready.",
    "assigneeKeys": [
      "grace",
      "sagar",
      "priest"
    ],
    "tentative": false,
    "seedIndex": 25
  },
  {
    "key": "2027-04-04-ceremony-saptapadi",
    "date": "2027-04-04",
    "startMin": 690,
    "endMin": 705,
    "title": "Ceremony: Saptapadi",
    "category": "Ritual",
    "location": "Ceremony venue — Central Garden vs beach gazebo TBC",
    "notes": "Nina+Dilan program as base; priest to confirm order/timing. Labh 9:46-11:18, Amrit 11:18-12:51. Puja items + dupattas ready.",
    "assigneeKeys": [
      "grace",
      "sagar",
      "priest"
    ],
    "tentative": false,
    "seedIndex": 26
  },
  {
    "key": "2027-04-04-ceremony-mangalsutra-sindoor-ring",
    "date": "2027-04-04",
    "startMin": 705,
    "endMin": 720,
    "title": "Ceremony: Mangalsutra/Sindoor/Ring",
    "category": "Ritual",
    "location": "Ceremony venue — Central Garden vs beach gazebo TBC",
    "notes": "Nina+Dilan program as base; priest to confirm order/timing. Labh 9:46-11:18, Amrit 11:18-12:51. Puja items + dupattas ready.",
    "assigneeKeys": [
      "grace",
      "sagar",
      "priest"
    ],
    "tentative": false,
    "seedIndex": 28
  },
  {
    "key": "2027-04-04-ceremony-akhand-saubhagyavati",
    "date": "2027-04-04",
    "startMin": 720,
    "endMin": 735,
    "title": "Ceremony: Akhand Saubhagyavati",
    "category": "Ritual",
    "location": "Ceremony venue — Central Garden vs beach gazebo TBC",
    "notes": "Nina+Dilan program as base; priest to confirm order/timing. Labh 9:46-11:18, Amrit 11:18-12:51. Puja items + dupattas ready.",
    "assigneeKeys": [
      "grace",
      "sagar",
      "priest"
    ],
    "tentative": false,
    "seedIndex": 31
  },
  {
    "key": "2027-04-04-ceremony-aashirwad",
    "date": "2027-04-04",
    "startMin": 735,
    "endMin": 750,
    "title": "Ceremony: Aashirwad",
    "category": "Ritual",
    "location": "Ceremony venue — Central Garden vs beach gazebo TBC",
    "notes": "Nina+Dilan program as base; priest to confirm order/timing. Labh 9:46-11:18, Amrit 11:18-12:51. Puja items + dupattas ready.",
    "assigneeKeys": [
      "grace",
      "sagar",
      "priest"
    ],
    "tentative": false,
    "seedIndex": 32
  },
  {
    "key": "2027-04-04-ceremony-lunch-coconut-bar",
    "date": "2027-04-04",
    "startMin": 750,
    "endMin": 840,
    "title": "Ceremony lunch + coconut bar",
    "category": "Ritual",
    "location": "Ceremony venue / lunch TBC",
    "notes": "South Indian lunch proposed (Patravali/Dreams unconfirmed) + coconut bar. Nut-free, Jain, eggless desserts.",
    "assigneeKeys": [
      "grace",
      "sagar",
      "eunice",
      "faride"
    ],
    "tentative": false,
    "seedIndex": 33
  },
  {
    "key": "2027-04-04-rest-outfit-change",
    "date": "2027-04-04",
    "startMin": 840,
    "endMin": 930,
    "title": "Rest / outfit change",
    "category": "Rest & buffer",
    "location": "Room",
    "notes": "Rest, hydrate, reception outfit change.",
    "assigneeKeys": [
      "grace",
      "sagar"
    ],
    "tentative": false,
    "seedIndex": 37
  },
  {
    "key": "2027-04-04-touch-up-portraits",
    "date": "2027-04-04",
    "startMin": 930,
    "endMin": 990,
    "title": "Touch-up + portraits",
    "category": "Prep & beauty",
    "location": "Getting-ready room",
    "notes": "Touch-up + portraits before cocktail hour.",
    "assigneeKeys": [
      "grace",
      "sagar",
      "take-it-photo"
    ],
    "tentative": false,
    "seedIndex": 41
  },
  {
    "key": "2027-04-04-cocktail-hour",
    "date": "2027-04-04",
    "startMin": 990,
    "endMin": 1050,
    "title": "Cocktail hour",
    "category": "Food & drink",
    "location": "Cocktail venue TBC",
    "notes": "Global small bites proposed — most interesting event. Roving sax idea unbooked; confirm outside-vendor fee/sound. Nut-free checks.",
    "assigneeKeys": [
      "grace",
      "sagar",
      "eunice",
      "samir"
    ],
    "tentative": false,
    "seedIndex": 45
  },
  {
    "key": "2027-04-04-buffer-guest-arrival",
    "date": "2027-04-04",
    "startMin": 1050,
    "endMin": 1080,
    "title": "Buffer / guest arrival",
    "category": "Rest & buffer",
    "location": "Dreams Playa Mujeres",
    "notes": "Buffer / guest arrival. Water, shade, seating, signage.",
    "assigneeKeys": [
      "eunice",
      "monica"
    ],
    "tentative": false,
    "seedIndex": 49
  },
  {
    "key": "2027-04-04-reception-entrance-first-dance",
    "date": "2027-04-04",
    "startMin": 1080,
    "endMin": 1110,
    "title": "Reception: entrance + first dance",
    "category": "Dance",
    "location": "Reception venue TBC",
    "notes": "Entrance + first dance 'Lucky' by Jason Mraz (second half TBC).",
    "assigneeKeys": [
      "grace",
      "sagar",
      "samir",
      "take-it-photo"
    ],
    "tentative": false,
    "seedIndex": 52
  },
  {
    "key": "2027-04-04-reception-dinner",
    "date": "2027-04-04",
    "startMin": 1110,
    "endMin": 1170,
    "title": "Reception: dinner",
    "category": "Food & drink",
    "location": "Reception venue TBC",
    "notes": "Continental/Indian proposed. Sea-glass place cards at seats + seating chart at entrance (Grace preference name-only). Jain/nut-free/eggless.",
    "assigneeKeys": [
      "grace",
      "sagar",
      "eunice"
    ],
    "tentative": false,
    "seedIndex": 55
  },
  {
    "key": "2027-04-04-reception-toasts",
    "date": "2027-04-04",
    "startMin": 1170,
    "endMin": 1200,
    "title": "Reception: toasts",
    "category": "Party",
    "location": "Reception venue TBC",
    "notes": "Toasts run order + mic/AV check with Samir.",
    "assigneeKeys": [
      "grace",
      "sagar",
      "samir"
    ],
    "tentative": false,
    "seedIndex": 60
  },
  {
    "key": "2027-04-04-reception-open-dance-floor",
    "date": "2027-04-04",
    "startMin": 1200,
    "endMin": 1320,
    "title": "Reception: open dance floor",
    "category": "Dance",
    "location": "Reception venue TBC",
    "notes": "Dancy Build/Peak, not singalongs; ~35% Indian/55% Western/10% Latin steering.",
    "assigneeKeys": [
      "grace",
      "sagar",
      "samir"
    ],
    "tentative": false,
    "seedIndex": 63
  },
  {
    "key": "2027-04-04-afterparty-dreams-secrets-nightclub",
    "date": "2027-04-04",
    "startMin": 1320,
    "endMin": 1560,
    "title": "Afterparty — Dreams/Secrets nightclub",
    "category": "Party",
    "location": "Dreams/Secrets nightclub",
    "notes": "Post-reception afterparty until 2am. Confirm entry/age/transport within resort.",
    "assigneeKeys": [
      "grace",
      "sagar"
    ],
    "tentative": false,
    "seedIndex": 65
  },
  // Monday 2027-04-05
  {
    "key": "2027-04-05-free-farewell",
    "date": "2027-04-05",
    "startMin": 600,
    "endMin": 720,
    "title": "Free / farewell",
    "category": "Rest & buffer",
    "location": "Dreams Playa Mujeres",
    "notes": "Free day/farewell. Collect decor, posters, leftover welcome bags, vendor items.",
    "assigneeKeys": [
      "grace",
      "sagar"
    ],
    "tentative": false,
    "seedIndex": 18
  },
  // Tuesday 2027-04-06
  {
    "key": "2027-04-06-flight-cun-jfk-3-20-8-18",
    "date": "2027-04-06",
    "startMin": 900,
    "endMin": 1230,
    "title": "✈ Flight CUN→JFK 3:20–8:18",
    "category": "Travel",
    "location": "CUN → JFK (Delta)",
    "notes": "Grace, Sagar and Velia. Carry-on only.",
    "assigneeKeys": [
      "grace",
      "sagar",
      "velia"
    ],
    "tentative": false,
    "seedIndex": 39
  },
];

export const TASK_SEED: ScheduleSeedTask[] = [
  // Before the trip, then day-of jobs that are more than the event itself.
  // Before the trip
  {
    "key": "task-001",
    "title": "Book Laura's hotel together",
    "assigneeKeys": [
      "grace",
      "sagar"
    ],
    "date": "2027-01-02",
    "startMin": 540,
    "endMin": 600,
    "location": "",
    "notes": "Grace wants both reminded morning Jan 2; book together.",
    "eventKey": null,
    "done": false,
    "seedIndex": 0,
    "waitingOn": "",
    "followUpDate": null
  },
  {
    "key": "task-002",
    "title": "SUIT CLUB appointment — custom suits/shirts/slacks",
    "assigneeKeys": [
      "sagar"
    ],
    "date": "2027-01-02",
    "startMin": 690,
    "endMin": 765,
    "location": "551 Madison Ave, 9th Floor, New York",
    "notes": "Test breathability first (Dreams heat), pink-palette fit second.",
    "eventKey": null,
    "done": false,
    "seedIndex": 1,
    "waitingOn": "",
    "followUpDate": null
  },
  {
    "key": "task-003",
    "title": "Send Jan 4 coordinator notice: guest count over 79?",
    "assigneeKeys": [
      "sagar",
      "grace"
    ],
    "date": "2027-01-04",
    "startMin": null,
    "endMin": null,
    "location": "",
    "notes": "80 current / 81 named incl 10 vendors. Ask Monica cc Eunice/Grace: do vendors count toward 79? Extra ~$247.59/adult all-in if counted. Confirm ~150-guest contract figure superseded. Draft exists, not sent.",
    "eventKey": null,
    "done": false,
    "seedIndex": 2,
    "waitingOn": "",
    "followUpDate": null
  },
  {
    "key": "task-006",
    "title": "Confirm Loto Mehndi deposit + payment link",
    "assigneeKeys": [
      "sagar",
      "monica",
      "gaby"
    ],
    "date": "2027-01-08",
    "startMin": null,
    "endMin": null,
    "location": "",
    "notes": "Monica: blocking Gaby needs deposit through resort. $962.80 inferred 50% of $1,925.60 — Gaby must confirm amount. Coconut/olive-oil-only aftercare for Grace.",
    "eventKey": null,
    "done": false,
    "seedIndex": 5,
    "waitingOn": "Monica",
    "followUpDate": "2027-01-08"
  },
  {
    "key": "task-007",
    "title": "Decide Patravali scope: widen beyond Haldi/Sangeet/Ceremony?",
    "assigneeKeys": [
      "grace",
      "sagar",
      "eunice"
    ],
    "date": "2027-01-08",
    "startMin": null,
    "endMin": null,
    "location": "",
    "notes": "Eunice emailed Faride Dec 29 for Haldi snacks/Sangeet/Ceremony ~80. Proposed menu also Welcome/cocktail/Reception, 81 incl vendors. Confirm intentional or widen before proposal.",
    "eventKey": null,
    "done": false,
    "seedIndex": 6,
    "waitingOn": "",
    "followUpDate": null
  },
  {
    "key": "task-023",
    "title": "Send Take It Photo thank-you + share gallery",
    "assigneeKeys": [
      "sagar",
      "grace"
    ],
    "date": "2027-01-08",
    "startMin": null,
    "endMin": null,
    "location": "",
    "notes": "Gallery ready Dec 26. Draft reply-all cc Eunice/Grace unsent — review before sending.",
    "eventKey": null,
    "done": false,
    "seedIndex": 22,
    "waitingOn": "",
    "followUpDate": null
  },
  {
    "key": "task-004",
    "title": "Dance lesson 5 with Kalli",
    "assigneeKeys": [
      "grace",
      "sagar",
      "kalli"
    ],
    "date": "2027-01-09",
    "startMin": 660,
    "endMin": 720,
    "location": "Wedding Dance Vows",
    "notes": "Songs still undecided: Lucky second half + Bollywood/English combo.",
    "eventKey": null,
    "done": false,
    "seedIndex": 3,
    "waitingOn": "",
    "followUpDate": null
  },
  {
    "key": "task-005",
    "title": "Room-block final drop/keep decision (17 nights)",
    "assigneeKeys": [
      "sagar",
      "grace",
      "jess",
      "ateet"
    ],
    "date": "2027-01-14",
    "startMin": null,
    "endMin": null,
    "location": "",
    "notes": "Extension granted to Jan 14. Keep 2 Pool View Apr 2-4 for uncertain guests, drop other 11; if unused drop 6 by Jan 14 = 17 allowance, no penalty. Ateet out Jan 7-12.",
    "eventKey": null,
    "done": false,
    "seedIndex": 4,
    "waitingOn": "",
    "followUpDate": null
  },
  {
    "key": "task-015",
    "title": "Confirm Nikunj welcome-bag inventory + quantities",
    "assigneeKeys": [
      "sagar",
      "nikunj"
    ],
    "date": "2027-01-15",
    "startMin": null,
    "endMin": null,
    "location": "",
    "notes": "Already purchased via Nikunj: bottle/flask, fan, tote etc. Exact counts/colors; magnets still to buy. Transport to Cancun / luggage allowance.",
    "eventKey": null,
    "done": false,
    "seedIndex": 14,
    "waitingOn": "Nikunj",
    "followUpDate": "2027-01-15"
  },
  {
    "key": "task-024",
    "title": "Confirm DJ Samir deposit gap + Haldi add-on",
    "assigneeKeys": [
      "sagar",
      "samir",
      "eunice"
    ],
    "date": "2027-01-20",
    "startMin": null,
    "endMin": null,
    "location": "",
    "notes": "$250 deposit gap + $400 Haldi add-on open. Team names/DOBs for vendor room if still needed.",
    "eventKey": null,
    "done": false,
    "seedIndex": 23,
    "waitingOn": "Samir",
    "followUpDate": "2027-01-20"
  },
  {
    "key": "task-025",
    "title": "Confirm Paola/Pistilo centerpieces + mockup credit",
    "assigneeKeys": [
      "grace",
      "sagar",
      "paola",
      "eunice"
    ],
    "date": "2027-01-20",
    "startMin": null,
    "endMin": null,
    "location": "",
    "notes": "$753 settled; mockup credit + Eunice $800 vs Paola $860 open. Marigold substitute, table count.",
    "eventKey": null,
    "done": false,
    "seedIndex": 24,
    "waitingOn": "Paola",
    "followUpDate": "2027-01-20"
  },
  {
    "key": "task-008",
    "title": "Get Patravali formal proposal + minimums/fees in writing",
    "assigneeKeys": [
      "eunice",
      "faride",
      "grace",
      "sagar"
    ],
    "date": "2027-01-20",
    "startMin": null,
    "endMin": null,
    "location": "",
    "notes": "Per-event minimums ($5k/event catalogue conflict), Dreams outside-catering fee, headcount/menu deadlines, nut-free/Jain/eggless, live counters. Trimmed menu est $10k-$15.1k outside contract before VAT/fees.",
    "eventKey": null,
    "done": false,
    "seedIndex": 7,
    "waitingOn": "Faride",
    "followUpDate": "2027-01-20"
  },
  {
    "key": "task-011",
    "title": "Monica/Eunice written confirmations — baraat + fire + sound",
    "assigneeKeys": [
      "sagar",
      "eunice",
      "monica",
      "samir"
    ],
    "date": "2027-01-20",
    "startMin": null,
    "endMin": null,
    "location": "",
    "notes": "Baraat route, dhol/mobile DJ, agni/fire permission, cocktail speakers/roving sax, LED floor/cold fireworks, drone, extension leeway + per-30-min price + what follows each event.",
    "eventKey": null,
    "done": false,
    "seedIndex": 10,
    "waitingOn": "Monica",
    "followUpDate": "2027-01-20"
  },
  {
    "key": "task-009",
    "title": "Monica/Eunice written confirmations — decor + grandfathering",
    "assigneeKeys": [
      "sagar",
      "grace",
      "eunice",
      "monica"
    ],
    "date": "2027-01-20",
    "startMin": null,
    "endMin": null,
    "location": "",
    "notes": "Decor allowed/not-allowed, Jan 18 2026 contract grandfathering, welcome signage/stands, Pistilo reuse, centerpieces, table count 13 vs 17.",
    "eventKey": null,
    "done": false,
    "seedIndex": 8,
    "waitingOn": "Monica",
    "followUpDate": "2027-01-20"
  },
  {
    "key": "task-012",
    "title": "Monica/Eunice written confirmations — food + allergy protocol",
    "assigneeKeys": [
      "grace",
      "sagar",
      "eunice",
      "monica"
    ],
    "date": "2027-01-20",
    "startMin": null,
    "endMin": null,
    "location": "",
    "notes": "Grace peanut/tree-nut allergy dish-by-dish, eggless nut-free desserts, Jain count settle (Preeti: no onion/garlic/potatoes, vegetarian). Do not assume any caterer's role/menu without written confirmation.",
    "eventKey": null,
    "done": false,
    "seedIndex": 11,
    "waitingOn": "Monica",
    "followUpDate": "2027-01-20"
  },
  {
    "key": "task-010",
    "title": "Monica/Eunice written confirmations — venues + rain backup",
    "assigneeKeys": [
      "sagar",
      "grace",
      "eunice",
      "monica"
    ],
    "date": "2027-01-20",
    "startMin": null,
    "endMin": null,
    "location": "",
    "notes": "Central Garden vs beach gazebo, rain backup, beach Welcome Fri 6-10 lock, lighting/noise, firm sand access, Haldi venue/rinse, garba floor, stage/flip.",
    "eventKey": null,
    "done": false,
    "seedIndex": 9,
    "waitingOn": "Monica",
    "followUpDate": "2027-01-20"
  },
  {
    "key": "task-013",
    "title": "Choose + order wedding magnets (~90, small 2in)",
    "assigneeKeys": [
      "grace",
      "sagar"
    ],
    "date": "2027-01-31",
    "startMin": null,
    "endMin": null,
    "location": "",
    "notes": "Design-first, beach/wedding evocative, flat/light. Favorite resin too large. Shortlist 2in printed ~$252-$285/90; VistaPrint custom $57.99/100. Confirm Nikunj inventory first.",
    "eventKey": null,
    "done": false,
    "seedIndex": 12,
    "waitingOn": "",
    "followUpDate": null
  },
  {
    "key": "task-021",
    "title": "Dandiya decision for ~80 (parked)",
    "assigneeKeys": [
      "grace",
      "sagar"
    ],
    "date": "2027-01-31",
    "startMin": null,
    "endMin": null,
    "location": "",
    "notes": "Parked, not ordered. Don't leave past Jan 2027 if wanted; confirm allowed + transport.",
    "eventKey": null,
    "done": false,
    "seedIndex": 20,
    "waitingOn": "",
    "followUpDate": null
  },
  {
    "key": "task-014",
    "title": "Sea-glass place cards: sample, size, name-only vs table",
    "assigneeKeys": [
      "grace",
      "sagar"
    ],
    "date": "2027-01-31",
    "startMin": null,
    "endMin": null,
    "location": "",
    "notes": "Quill & Paper sample ordered Dec 29 (3, regular). Grace prefers name-only + seating chart at entrance, cards at seats. ~90 with extras. Correct Jen: wedding April, not March.",
    "eventKey": null,
    "done": false,
    "seedIndex": 13,
    "waitingOn": "",
    "followUpDate": null
  },
  {
    "key": "task-019",
    "title": "Priest confirm ceremony order + auspicious timings",
    "assigneeKeys": [
      "priest",
      "grace",
      "sagar",
      "hiren"
    ],
    "date": "2027-02-15",
    "startMin": null,
    "endMin": null,
    "location": "",
    "notes": "Base: Swagatam, Ganesh Pooja, Kanya Aagman, Jaimala/Varmala, Kanya Daan/Hasta Melap, Mangalpheras, Saptapadi, Mangalsutra/Sindoor/Ring, Akhand Saubhagyavati, Aashirwad. Haldi Rog + Sangeet Kala guidance.",
    "eventKey": null,
    "done": false,
    "seedIndex": 18,
    "waitingOn": "Priest",
    "followUpDate": "2027-02-15"
  },
  {
    "key": "task-018",
    "title": "Triple-check ALL puja items with priest",
    "assigneeKeys": [
      "hiren",
      "priest",
      "grace",
      "sagar"
    ],
    "date": "2027-02-15",
    "startMin": null,
    "endMin": null,
    "location": "",
    "notes": "Graha Shanti 34 + Wedding 10 from Dad Dec 28. Confirm quantities, reuse next day, dupattas for gathbandhan, what resort provides vs bring, customs/luggage.",
    "eventKey": null,
    "done": false,
    "seedIndex": 17,
    "waitingOn": "Priest",
    "followUpDate": "2027-02-15"
  },
  {
    "key": "task-016",
    "title": "Welcome-bag fillers + delivery fee decision",
    "assigneeKeys": [
      "grace",
      "sagar",
      "eunice",
      "monica"
    ],
    "date": "2027-02-15",
    "startMin": null,
    "endMin": null,
    "location": "",
    "notes": "Sunscreen/aloe/Advil/Pepto/stain stick etc. Identical bags handout vs named/in-room fee. QR to graceandsagar.com/events.",
    "eventKey": null,
    "done": false,
    "seedIndex": 15,
    "waitingOn": "",
    "followUpDate": null
  },
  {
    "key": "task-020",
    "title": "Finalize menu + dietary counts",
    "assigneeKeys": [
      "grace",
      "sagar",
      "eunice"
    ],
    "date": "2027-02-28",
    "startMin": null,
    "endMin": null,
    "location": "",
    "notes": "81 to feed incl vendors (80 current). Jain count, nut-free, eggless desserts, vendor meals. Clean stale rows in Eunice menu doc before sending.",
    "eventKey": null,
    "done": false,
    "seedIndex": 19,
    "waitingOn": "",
    "followUpDate": null
  },
  {
    "key": "task-017",
    "title": "Print posters: ceremony Mix 3, Haldi final, Sangeet final",
    "assigneeKeys": [
      "grace",
      "sagar"
    ],
    "date": "2027-02-28",
    "startMin": null,
    "endMin": null,
    "location": "",
    "notes": "Ceremony Mix 3 locked (no B&W, no white border). Haldi blush 'Love is in the air... and so is turmeric' locked. Sangeet neon 'Neon lights & Bollywood nights' locked. Confirm print size/stands allowed at Dreams.",
    "eventKey": null,
    "done": false,
    "seedIndex": 16,
    "waitingOn": "",
    "followUpDate": null
  },
  {
    "key": "task-026",
    "title": "Final guest list, seating chart, place-card names",
    "assigneeKeys": [
      "grace",
      "sagar"
    ],
    "date": "2027-03-01",
    "startMin": null,
    "endMin": null,
    "location": "",
    "notes": "First+last names; Grace Capati maiden name for cards. Seating chart at entrance.",
    "eventKey": null,
    "done": false,
    "seedIndex": 25,
    "waitingOn": "",
    "followUpDate": null
  },
  {
    "key": "task-022",
    "title": "Tip envelopes: decide amounts + prefill",
    "assigneeKeys": [
      "grace",
      "sagar"
    ],
    "date": "2027-03-15",
    "startMin": null,
    "endMin": null,
    "location": "",
    "notes": "Amounts undecided. Vendors: Eunice, Monica, DJ, photo/video, mehndi, priest, florals, catering.",
    "eventKey": null,
    "done": false,
    "seedIndex": 21,
    "waitingOn": "",
    "followUpDate": null
  },
  {
    "key": "task-027",
    "title": "Packing list: outfits, puja, posters, bags, cards",
    "assigneeKeys": [
      "grace",
      "sagar"
    ],
    "date": "2027-03-22",
    "startMin": null,
    "endMin": null,
    "location": "",
    "notes": "Carry-on essentials; Dreams limited allowance — bring in luggage, don't ship to Mexico (customs).",
    "eventKey": null,
    "done": false,
    "seedIndex": 26,
    "waitingOn": "",
    "followUpDate": null
  },
  {
    "key": "task-028",
    "title": "Share schedule private links with family/vendors",
    "assigneeKeys": [
      "sagar",
      "grace"
    ],
    "date": "2027-03-22",
    "startMin": null,
    "endMin": null,
    "location": "",
    "notes": "People links /my-tasks; family view shareable outside Muse. Add phone numbers before key contacts show.",
    "eventKey": null,
    "done": false,
    "seedIndex": 27,
    "waitingOn": "",
    "followUpDate": null
  },
  // Day-of
  {
    "key": "task-029",
    "title": "Collect luggage from Eunice + inventory",
    "assigneeKeys": [
      "sagar",
      "eunice"
    ],
    "date": null,
    "startMin": null,
    "endMin": null,
    "location": "",
    "notes": "",
    "eventKey": "2027-03-29-get-luggage-from-eunice",
    "done": false,
    "seedIndex": 28,
    "waitingOn": "",
    "followUpDate": null
  },
  {
    "key": "task-031",
    "title": "Confirm welcome-bag handout at check-in",
    "assigneeKeys": [
      "sagar",
      "eunice",
      "monica"
    ],
    "date": null,
    "startMin": null,
    "endMin": null,
    "location": "",
    "notes": "",
    "eventKey": "2027-03-31-welcome-bag-delivery-decor-check",
    "done": false,
    "seedIndex": 30,
    "waitingOn": "",
    "followUpDate": null
  },
  {
    "key": "task-033",
    "title": "Loto aftercare: coconut/olive oil only for Grace",
    "assigneeKeys": [
      "grace",
      "gaby"
    ],
    "date": null,
    "startMin": null,
    "endMin": null,
    "location": "",
    "notes": "",
    "eventKey": "2027-04-01-loto-mehndi-family-bridal",
    "done": false,
    "seedIndex": 32,
    "waitingOn": "",
    "followUpDate": null
  },
  {
    "key": "task-034",
    "title": "Haldi towels/rinse/change kit ready",
    "assigneeKeys": [
      "aakash",
      "amita"
    ],
    "date": null,
    "startMin": null,
    "endMin": null,
    "location": "",
    "notes": "",
    "eventKey": "2027-04-03-haldi-water-photoshoot-ocean-run",
    "done": false,
    "seedIndex": 33,
    "waitingOn": "",
    "followUpDate": null
  },
  {
    "key": "task-035",
    "title": "Ceremony puja items + dupattas to venue",
    "assigneeKeys": [
      "hiren",
      "priest"
    ],
    "date": null,
    "startMin": null,
    "endMin": null,
    "location": "",
    "notes": "",
    "eventKey": "2027-04-04-ceremony-swagatam",
    "done": false,
    "seedIndex": 34,
    "waitingOn": "",
    "followUpDate": null
  },
  {
    "key": "task-036",
    "title": "Sea-glass cards + seating chart to reception",
    "assigneeKeys": [
      "aakash",
      "eunice"
    ],
    "date": null,
    "startMin": null,
    "endMin": null,
    "location": "",
    "notes": "",
    "eventKey": "2027-04-04-reception-dinner",
    "done": false,
    "seedIndex": 35,
    "waitingOn": "",
    "followUpDate": null
  },
  {
    "key": "task-037",
    "title": "Tip envelopes to vendors",
    "assigneeKeys": [
      "sagar",
      "grace"
    ],
    "date": null,
    "startMin": null,
    "endMin": null,
    "location": "",
    "notes": "",
    "eventKey": "2027-04-04-reception-open-dance-floor",
    "done": false,
    "seedIndex": 36,
    "waitingOn": "",
    "followUpDate": null
  },
  {
    "key": "task-038",
    "title": "Collect posters/decor/leftovers",
    "assigneeKeys": [
      "aakash",
      "eunice"
    ],
    "date": null,
    "startMin": null,
    "endMin": null,
    "location": "",
    "notes": "",
    "eventKey": "2027-04-05-free-farewell",
    "done": false,
    "seedIndex": 37,
    "waitingOn": "",
    "followUpDate": null
  },
];

export const PUJA_SEED: PujaSeedItem[] = [
  // Graha Shanti
  {
    "list": "Graha Shanti",
    "item": "Coconut - 2",
    "ownerKey": "hiren",
    "seedIndex": 0,
    "bag": "Puja bag"
  },
  {
    "list": "Graha Shanti",
    "item": "Sopari - 15",
    "ownerKey": "hiren",
    "seedIndex": 1,
    "bag": "Puja bag"
  },
  {
    "list": "Graha Shanti",
    "item": "Jaggery",
    "ownerKey": "hiren",
    "seedIndex": 2,
    "bag": "Puja bag"
  },
  {
    "list": "Graha Shanti",
    "item": "Rice grain - 1/2 LB",
    "ownerKey": "hiren",
    "seedIndex": 3,
    "bag": "Puja bag"
  },
  {
    "list": "Graha Shanti",
    "item": "Nadachhadi",
    "ownerKey": "hiren",
    "seedIndex": 4,
    "bag": "Puja bag"
  },
  {
    "list": "Graha Shanti",
    "item": "Kapur",
    "ownerKey": "hiren",
    "seedIndex": 5,
    "bag": "Puja bag"
  },
  {
    "list": "Graha Shanti",
    "item": "Havan samagri - 1 package",
    "ownerKey": "hiren",
    "seedIndex": 6,
    "bag": "Puja bag"
  },
  {
    "list": "Graha Shanti",
    "item": "Ghee - 500g",
    "ownerKey": "hiren",
    "seedIndex": 7,
    "bag": "Puja bag"
  },
  {
    "list": "Graha Shanti",
    "item": "Match box, Agarbati, Diya",
    "ownerKey": "hiren",
    "seedIndex": 8,
    "bag": "Puja bag"
  },
  {
    "list": "Graha Shanti",
    "item": "Puja po (Kanku, Abil, gulal)",
    "ownerKey": "hiren",
    "seedIndex": 9,
    "bag": "Puja bag"
  },
  {
    "list": "Graha Shanti",
    "item": "Red and white cloth - 1 meter",
    "ownerKey": "hiren",
    "seedIndex": 10,
    "bag": "Puja bag"
  },
  {
    "list": "Graha Shanti",
    "item": "Minthal - 4",
    "ownerKey": "hiren",
    "seedIndex": 11,
    "bag": "Puja bag"
  },
  {
    "list": "Graha Shanti",
    "item": "Manek sthambh - 2",
    "ownerKey": "hiren",
    "seedIndex": 12,
    "bag": "Puja bag"
  },
  {
    "list": "Graha Shanti",
    "item": "Pithi",
    "ownerKey": "hiren",
    "seedIndex": 13,
    "bag": "Puja bag"
  },
  {
    "list": "Graha Shanti",
    "item": "Khesh",
    "ownerKey": "hiren",
    "seedIndex": 14,
    "bag": "Puja bag"
  },
  {
    "list": "Graha Shanti",
    "item": "Flower garland if needed",
    "ownerKey": "hiren",
    "seedIndex": 15,
    "bag": "Puja bag"
  },
  {
    "list": "Graha Shanti",
    "item": "Jav - 250g",
    "ownerKey": "hiren",
    "seedIndex": 16,
    "bag": "Puja bag"
  },
  {
    "list": "Graha Shanti",
    "item": "Sesame - 250g",
    "ownerKey": "hiren",
    "seedIndex": 17,
    "bag": "Puja bag"
  },
  {
    "list": "Graha Shanti",
    "item": "Panchamrut",
    "ownerKey": "hiren",
    "seedIndex": 18,
    "bag": "Puja bag"
  },
  {
    "list": "Graha Shanti",
    "item": "Sweet",
    "ownerKey": "hiren",
    "seedIndex": 19,
    "bag": "Puja bag"
  },
  {
    "list": "Graha Shanti",
    "item": "Flower",
    "ownerKey": "hiren",
    "seedIndex": 20,
    "bag": "Puja bag"
  },
  {
    "list": "Graha Shanti",
    "item": "Fruit",
    "ownerKey": "hiren",
    "seedIndex": 21,
    "bag": "Puja bag"
  },
  {
    "list": "Graha Shanti",
    "item": "Bajath - 3",
    "ownerKey": "hiren",
    "seedIndex": 22,
    "bag": "Puja bag"
  },
  {
    "list": "Graha Shanti",
    "item": "Ganesh statue",
    "ownerKey": "hiren",
    "seedIndex": 23,
    "bag": "Puja bag"
  },
  {
    "list": "Graha Shanti",
    "item": "Havan kund",
    "ownerKey": "hiren",
    "seedIndex": 24,
    "bag": "Puja bag"
  },
  {
    "list": "Graha Shanti",
    "item": "Nagarvel pan leaves - 20",
    "ownerKey": "hiren",
    "seedIndex": 25,
    "bag": "Puja bag"
  },
  {
    "list": "Graha Shanti",
    "item": "Foil aluminum",
    "ownerKey": "hiren",
    "seedIndex": 26,
    "bag": "Puja bag"
  },
  {
    "list": "Graha Shanti",
    "item": "Foil tray",
    "ownerKey": "hiren",
    "seedIndex": 27,
    "bag": "Puja bag"
  },
  {
    "list": "Graha Shanti",
    "item": "Thali steel - 3",
    "ownerKey": "hiren",
    "seedIndex": 28,
    "bag": "Puja bag"
  },
  {
    "list": "Graha Shanti",
    "item": "Spoon - 3",
    "ownerKey": "hiren",
    "seedIndex": 29,
    "bag": "Puja bag"
  },
  {
    "list": "Graha Shanti",
    "item": "Copper kalash",
    "ownerKey": "hiren",
    "seedIndex": 30,
    "bag": "Puja bag"
  },
  {
    "list": "Graha Shanti",
    "item": "Paper napkin",
    "ownerKey": "hiren",
    "seedIndex": 31,
    "bag": "Puja bag"
  },
  {
    "list": "Graha Shanti",
    "item": "Dry coconut",
    "ownerKey": "hiren",
    "seedIndex": 32,
    "bag": "Puja bag"
  },
  {
    "list": "Graha Shanti",
    "item": "Kanshar",
    "ownerKey": "hiren",
    "seedIndex": 33,
    "bag": "Puja bag"
  },
  // Wedding
  {
    "list": "Wedding",
    "item": "Chuni or dupatta for gathbandhan",
    "ownerKey": "hiren",
    "seedIndex": 34,
    "bag": "Puja bag"
  },
  {
    "list": "Wedding",
    "item": "Garland - 2",
    "ownerKey": "hiren",
    "seedIndex": 35,
    "bag": "Puja bag"
  },
  {
    "list": "Wedding",
    "item": "Dry coconut",
    "ownerKey": "hiren",
    "seedIndex": 36,
    "bag": "Puja bag"
  },
  {
    "list": "Wedding",
    "item": "Flowers",
    "ownerKey": "hiren",
    "seedIndex": 37,
    "bag": "Puja bag"
  },
  {
    "list": "Wedding",
    "item": "Sweet",
    "ownerKey": "hiren",
    "seedIndex": 38,
    "bag": "Puja bag"
  },
  {
    "list": "Wedding",
    "item": "Nagarvel pan / pan ke patte - 10",
    "ownerKey": "hiren",
    "seedIndex": 39,
    "bag": "Puja bag"
  },
  {
    "list": "Wedding",
    "item": "Ganesh ji statue",
    "ownerKey": "hiren",
    "seedIndex": 40,
    "bag": "Puja bag"
  },
  {
    "list": "Wedding",
    "item": "Kalash",
    "ownerKey": "hiren",
    "seedIndex": 41,
    "bag": "Puja bag"
  },
  {
    "list": "Wedding",
    "item": "Coconut",
    "ownerKey": "hiren",
    "seedIndex": 42,
    "bag": "Puja bag"
  },
  {
    "list": "Wedding",
    "item": "Bride + groom dupattas to tie the knot",
    "ownerKey": "hiren",
    "seedIndex": 43,
    "bag": "Puja bag"
  },
  // Welcome bags
  {
    "seedIndex": 44,
    "list": "Welcome bags",
    "bag": "Welcome bags",
    "item": "Tote",
    "ownerKey": "nikunj"
  },
  {
    "seedIndex": 45,
    "list": "Welcome bags",
    "bag": "Welcome bags",
    "item": "Flask / bottle",
    "ownerKey": "nikunj"
  },
  {
    "seedIndex": 46,
    "list": "Welcome bags",
    "bag": "Welcome bags",
    "item": "Fan",
    "ownerKey": "nikunj"
  },
  {
    "seedIndex": 47,
    "list": "Welcome bags",
    "bag": "Welcome bags",
    "item": "Magnet — still to buy",
    "ownerKey": "grace"
  },
  {
    "seedIndex": 48,
    "list": "Welcome bags",
    "bag": "Welcome bags",
    "item": "Sunscreen",
    "ownerKey": "grace"
  },
  {
    "seedIndex": 49,
    "list": "Welcome bags",
    "bag": "Welcome bags",
    "item": "Aloe",
    "ownerKey": "grace"
  },
  {
    "seedIndex": 50,
    "list": "Welcome bags",
    "bag": "Welcome bags",
    "item": "Advil",
    "ownerKey": "grace"
  },
  {
    "seedIndex": 51,
    "list": "Welcome bags",
    "bag": "Welcome bags",
    "item": "Pepto",
    "ownerKey": "grace"
  },
  {
    "seedIndex": 52,
    "list": "Welcome bags",
    "bag": "Welcome bags",
    "item": "Stain stick",
    "ownerKey": "grace"
  },
  {
    "seedIndex": 53,
    "list": "Welcome bags",
    "bag": "Welcome bags",
    "item": "QR card for graceandsagar.com/events",
    "ownerKey": "grace"
  },
];
