// Editorial layer: which places matter, how long they take, what they suit.
// Facts (coordinates, descriptions, photos, hours) are fetched by scripts/fetch-data.ts, never typed here.

import { PLACES, type Climate } from "./places";
import { GREETINGS, dish, note, stateInfo, type Greeting } from "./states";

export type Slot = "sunrise" | "morning" | "afternoon" | "evening";
export type Tag =
  | "beach" | "historical" | "museum" | "religious" | "viewpoint" | "nature"
  | "adventure" | "shopping" | "family" | "nightlife" | "romantic" | "food";

/** [Wikipedia title, display name, tags, minutes to spend, best slot, mostly indoors] */
type Pick = [string, string, Tag[], number, Slot, boolean?];

export interface Curated {
  slug: string;
  name: string;
  hindi: string;
  local?: string;
  state: string;
  query: string; // geocoding name
  wiki: string;
  tagline: string;
  bestMonths: number[]; // 1-12
  monsoon: number[];
  idealDays: [number, number];
  iata?: string;
  airportNote?: string;
  station?: { code: string; name: string };
  stationNote?: string;
  gettingAround: string[];
  seasons: { winter: string; summer: string; monsoon: string };
  dishes: { name: string; veg: boolean; note: string }[];
  famous: { name: string; note: string }[];
  greeting: Greeting;
  picks: Pick[];
}

const DETAILED: Omit<Curated, "greeting" | "famous">[] = [
  {
    slug: "visakhapatnam", name: "Visakhapatnam", hindi: "विशाखपट्टणम", local: "విశాఖపట్నం", state: "Andhra Pradesh",
    query: "Visakhapatnam", wiki: "Visakhapatnam",
    tagline: "A port city with beaches on one side and the Eastern Ghats on the other",
    bestMonths: [10, 11, 12, 1, 2], monsoon: [6, 7, 8, 9], idealDays: [3, 4],
    iata: "VTZ", station: { code: "VSKP", name: "Visakhapatnam Jn" },
    gettingAround: ["Auto-rickshaws and app cabs cover the city", "City buses run along Beach Road", "Hire a car for the day for Araku and Borra Caves"],
    seasons: {
      winter: "Clear mornings suit Araku Valley and the Beach Road sights.",
      summer: "Hot and humid by late morning. Keep outdoor stops to early morning and after 4 pm.",
      monsoon: "Swimming is unsafe in rough seas and ghat roads to Araku can be affected by landslides. Museums still work well.",
    },
    dishes: [
      { name: "Andhra meals", veg: true, note: "Rice with pappu, pickles and podi, served on a leaf" },
      { name: "Punugulu", veg: true, note: "Crisp fried batter balls, an evening snack" },
      { name: "Bamboo chicken", veg: false, note: "Araku speciality cooked inside bamboo" },
      { name: "Royyala iguru", veg: false, note: "Dry prawn curry from the coast" },
    ],
    picks: [
      ["INS Kursura (S20)", "INS Kursura Submarine Museum", ["museum", "family", "historical"], 60, "afternoon", true],
      ["Ramakrishna Mission Beach", "RK Beach", ["beach", "family", "food", "romantic"], 90, "evening"],
      ["Kailasagiri", "Kailasagiri", ["viewpoint", "family", "romantic", "nature"], 120, "afternoon"],
      ["Rushikonda", "Rushikonda Beach", ["beach", "adventure", "romantic"], 120, "morning"],
      ["Simhachalam Temple", "Simhachalam Temple", ["religious", "historical"], 90, "morning"],
      ["Borra Caves", "Borra Caves", ["nature", "adventure", "family"], 105, "morning"],
      ["Araku Valley", "Araku Valley", ["nature", "viewpoint", "romantic"], 180, "afternoon"],
      ["Thotlakonda", "Thotlakonda Buddhist Complex", ["historical", "viewpoint"], 60, "morning"],
      ["Visakha Museum", "Visakha Museum", ["museum", "historical"], 60, "afternoon", true],
      ["Indira Gandhi Zoological Park", "Indira Gandhi Zoological Park", ["nature", "family"], 150, "morning"],
      ["Bheemunipatnam", "Bheemili Beach", ["beach", "historical", "romantic"], 90, "evening"],
      ["Bavikonda", "Bavikonda", ["historical"], 45, "morning"],
    ],
  },
  {
    slug: "delhi", name: "Delhi", hindi: "दिल्ली", state: "Delhi", query: "Delhi", wiki: "Delhi",
    tagline: "Seven centuries of capitals, one very good metro",
    bestMonths: [10, 11, 2, 3], monsoon: [7, 8, 9], idealDays: [3, 4],
    iata: "DEL", station: { code: "NDLS", name: "New Delhi" },
    gettingAround: ["The metro reaches nearly every major sight", "App cabs and autos for the last stretch", "Old Delhi lanes are quickest by cycle-rickshaw or on foot"],
    seasons: {
      winter: "Pleasant days, but dense fog in late December and January delays trains and flights. Air quality can be poor.",
      summer: "Often above 40°C. See monuments at opening time and spend afternoons in museums.",
      monsoon: "Short heavy showers cause waterlogging. Keep an indoor alternative each day.",
    },
    dishes: [
      { name: "Chole bhature", veg: true, note: "Spiced chickpeas with fried bread" },
      { name: "Paranthas", veg: true, note: "Stuffed and fried, famous in Chandni Chowk" },
      { name: "Nihari", veg: false, note: "Slow-cooked stew, traditionally a breakfast" },
      { name: "Daulat ki chaat", veg: true, note: "Milk foam dessert sold only in winter" },
    ],
    picks: [
      ["Red Fort", "Red Fort", ["historical", "family"], 120, "morning"],
      ["Jama Masjid, Delhi", "Jama Masjid", ["religious", "historical"], 45, "morning"],
      ["Chandni Chowk", "Chandni Chowk", ["shopping", "food", "historical"], 120, "afternoon"],
      ["Humayun's Tomb", "Humayun's Tomb", ["historical", "romantic"], 90, "morning"],
      ["Qutb Minar", "Qutub Minar", ["historical", "family"], 90, "morning"],
      ["India Gate", "India Gate", ["historical", "family"], 45, "evening"],
      ["Lotus Temple", "Lotus Temple", ["religious", "family"], 60, "afternoon"],
      ["Swaminarayan Akshardham (Delhi)", "Akshardham Temple", ["religious", "family"], 180, "afternoon"],
      ["National Museum, New Delhi", "National Museum", ["museum", "historical"], 120, "afternoon", true],
      ["Lodi Gardens", "Lodhi Gardens", ["nature", "historical", "romantic"], 60, "morning"],
      ["Dilli Haat", "Dilli Haat", ["shopping", "food"], 90, "evening"],
      ["Hauz Khas Complex", "Hauz Khas", ["historical", "nightlife", "romantic"], 90, "evening"],
      ["Gurdwara Bangla Sahib", "Gurdwara Bangla Sahib", ["religious", "food"], 60, "evening"],
    ],
  },
  {
    slug: "goa", name: "Goa", hindi: "गोवा", local: "गोंय", state: "Goa", query: "Panjim", wiki: "Goa",
    tagline: "Beaches in the north, quiet in the south, old churches in between",
    bestMonths: [11, 12, 1, 2], monsoon: [6, 7, 8, 9], idealDays: [3, 5],
    iata: "GOI", airportNote: "Goa has two airports: Dabolim (GOI) in the south and Mopa (GOX) in the north.",
    station: { code: "MAO", name: "Madgaon Jn" },
    gettingAround: ["Rental scooters are common. Carry a licence and wear a helmet", "Kadamba buses link the main towns", "Agree taxi fares before you set off or use the state taxi app"],
    seasons: {
      winter: "Peak season: calm sea, open shacks and higher room prices, above all around New Year.",
      summer: "Hot and humid, with lower prices. The sea roughens towards June.",
      monsoon: "Swimming is prohibited on many beaches and shacks close. Waterfalls and spice farms are at their best.",
    },
    dishes: [
      { name: "Goan fish curry rice", veg: false, note: "The everyday plate" },
      { name: "Pork vindaloo", veg: false, note: "Vinegar and garlic, not just heat" },
      { name: "Bebinca", veg: true, note: "Layered coconut pudding" },
      { name: "Poi", veg: true, note: "Local leavened bread, best in the morning" },
    ],
    picks: [
      ["Basilica of Bom Jesus", "Basilica of Bom Jesus", ["historical", "religious"], 60, "morning", true],
      ["Se Cathedral", "Sé Cathedral", ["historical", "religious"], 45, "morning", true],
      ["Fort Aguada", "Fort Aguada", ["historical", "viewpoint"], 75, "afternoon"],
      ["Calangute", "Calangute Beach", ["beach", "adventure", "family", "nightlife"], 120, "morning"],
      ["Baga, Goa", "Baga Beach", ["beach", "nightlife", "food"], 120, "evening"],
      ["Chapora Fort", "Chapora Fort", ["viewpoint", "historical", "romantic"], 60, "evening"],
      ["Anjuna", "Anjuna", ["beach", "shopping", "nightlife"], 90, "afternoon"],
      ["Dudhsagar Falls", "Dudhsagar Falls", ["nature", "adventure"], 180, "morning"],
      ["Palolem Beach", "Palolem Beach", ["beach", "romantic", "nature"], 150, "afternoon"],
      ["Colva", "Colva Beach", ["beach", "family"], 90, "evening"],
      ["Fontainhas", "Fontainhas Latin Quarter", ["historical", "food", "romantic"], 75, "afternoon"],
      ["Shanta Durga Temple", "Shanta Durga Temple", ["religious", "historical"], 45, "morning"],
    ],
  },
  {
    slug: "manali", name: "Manali", hindi: "मनाली", state: "Himachal Pradesh", query: "Manali", wiki: "Manali, Himachal Pradesh",
    tagline: "Cedar forests, cold rivers and the road to Lahaul",
    bestMonths: [3, 4, 5, 6, 10], monsoon: [7, 8, 9], idealDays: [3, 5],
    iata: "KUU", airportNote: "Kullu–Manali Airport at Bhuntar is about 50 km away with few flights. Many travellers fly to Chandigarh and continue by road.",
    station: { code: "CDG", name: "Chandigarh" }, stationNote: "No broad-gauge station nearby. Take the train to Chandigarh, then a bus or cab for the last 280 km or so.",
    gettingAround: ["Old Manali and Mall Road are walkable", "Local taxi union cabs for Solang and Atal Tunnel", "HRTC buses run through the valley"],
    seasons: {
      winter: "Snow is likely at Solang. Roads can close at short notice and nights go below freezing.",
      summer: "Best weather, and the busiest roads. Start early for Rohtang and Atal Tunnel.",
      monsoon: "Landslides regularly block the Kullu–Manali highway. Avoid river banks and keep a spare day.",
    },
    dishes: [
      { name: "Siddu", veg: true, note: "Steamed stuffed bread with ghee" },
      { name: "Kullu trout", veg: false, note: "River trout, usually pan-fried" },
      { name: "Himachali dham", veg: true, note: "Festive meal of rice, lentils and curd curries" },
      { name: "Thukpa", veg: true, note: "Noodle soup, veg and non-veg" },
    ],
    picks: [
      ["Hidimba Devi Temple", "Hadimba Devi Temple", ["religious", "historical", "nature"], 60, "morning"],
      ["Solang Valley", "Solang Valley", ["adventure", "nature", "family"], 180, "morning"],
      ["Rohtang Pass", "Rohtang Pass", ["viewpoint", "adventure", "nature"], 150, "morning"],
      ["Atal Tunnel", "Atal Tunnel", ["viewpoint", "adventure"], 60, "afternoon"],
      ["Vashisht", "Vashisht hot springs and temple", ["religious", "nature"], 75, "afternoon"],
      ["Naggar", "Naggar Castle and village", ["historical", "viewpoint", "museum"], 120, "morning"],
      ["Jogini waterfall", "Jogini Waterfall", ["nature", "adventure"], 150, "morning"],
      ["Old Manali", "Old Manali", ["food", "nightlife", "shopping"], 90, "evening"],
      ["Kullu", "Kullu", ["shopping", "adventure"], 120, "afternoon"],
      ["Manikaran", "Manikaran", ["religious", "nature"], 120, "afternoon"],
    ],
  },
  {
    slug: "jaipur", name: "Jaipur", hindi: "जयपुर", state: "Rajasthan", query: "Jaipur", wiki: "Jaipur",
    tagline: "Hill forts above a planned pink city",
    bestMonths: [10, 11, 12, 1, 2, 3], monsoon: [7, 8, 9], idealDays: [2, 3],
    iata: "JAI", station: { code: "JP", name: "Jaipur Jn" },
    gettingAround: ["Autos and app cabs are easy to find", "The metro crosses the old city", "The walled city is best on foot"],
    seasons: {
      winter: "Warm days and cold nights. This is the best time for the forts.",
      summer: "Above 40°C. Reach Amber when it opens and rest through the afternoon.",
      monsoon: "Light rain greens the Aravallis. Fort paths can be slippery.",
    },
    dishes: [
      { name: "Dal baati churma", veg: true, note: "Baked wheat balls, lentils and sweet crumble" },
      { name: "Laal maas", veg: false, note: "Fiery mutton curry" },
      { name: "Pyaaz kachori", veg: true, note: "Onion-filled breakfast pastry" },
      { name: "Ghewar", veg: true, note: "Honeycomb sweet, traditional around Teej" },
    ],
    picks: [
      ["Amber Fort", "Amber Fort", ["historical", "viewpoint", "family"], 150, "morning"],
      ["Hawa Mahal", "Hawa Mahal", ["historical", "family"], 45, "morning"],
      ["City Palace, Jaipur", "City Palace", ["historical", "museum"], 90, "afternoon"],
      ["Jantar Mantar, Jaipur", "Jantar Mantar", ["historical", "museum", "family"], 60, "afternoon"],
      ["Nahargarh Fort", "Nahargarh Fort", ["viewpoint", "historical", "romantic"], 90, "evening"],
      ["Jaigarh Fort", "Jaigarh Fort", ["historical", "viewpoint"], 75, "morning"],
      ["Jal Mahal", "Jal Mahal", ["viewpoint", "romantic"], 30, "evening"],
      ["Albert Hall Museum", "Albert Hall Museum", ["museum", "family"], 75, "afternoon", true],
      ["Birla Mandir, Jaipur", "Birla Mandir", ["religious"], 45, "evening"],
      ["Galtaji", "Galtaji", ["religious", "nature"], 75, "morning"],
      ["Bapu Bazaar", "Bapu Bazaar", ["shopping", "food"], 90, "evening"],
      ["Sisodia Rani Palace and Garden", "Sisodia Rani Garden", ["nature", "romantic"], 45, "afternoon"],
    ],
  },
  {
    slug: "mumbai", name: "Mumbai", hindi: "मुंबई", state: "Maharashtra", query: "Mumbai", wiki: "Mumbai",
    tagline: "Art Deco sea fronts, island caves and very late dinners",
    bestMonths: [11, 12, 1, 2], monsoon: [6, 7, 8, 9], idealDays: [2, 4],
    iata: "BOM", station: { code: "CSMT", name: "Mumbai CSMT" },
    gettingAround: ["Local trains are fastest outside rush hour", "Metered taxis in the south, autos from Bandra north", "The metro links the airport with the south of the city"],
    seasons: {
      winter: "Dry and mild. The best walking weather.",
      summer: "Humid. Plan sea-facing evenings.",
      monsoon: "Heavy rain can stop local trains. Elephanta ferries are suspended in rough weather.",
    },
    dishes: [
      { name: "Vada pav", veg: true, note: "Potato fritter in a bun with dry garlic chutney" },
      { name: "Pav bhaji", veg: true, note: "Buttery vegetable mash with bread" },
      { name: "Bombil fry", veg: false, note: "Crisp fried Bombay duck, which is a fish" },
      { name: "Berry pulao", veg: false, note: "Irani café classic" },
    ],
    picks: [
      ["Gateway of India", "Gateway of India", ["historical", "family"], 45, "morning"],
      ["Elephanta Caves", "Elephanta Caves", ["historical", "religious"], 210, "morning"],
      ["Marine Drive, Mumbai", "Marine Drive", ["viewpoint", "romantic", "family"], 75, "evening"],
      ["Chhatrapati Shivaji Terminus", "Chhatrapati Shivaji Maharaj Terminus", ["historical"], 30, "afternoon"],
      ["Chhatrapati Shivaji Maharaj Vastu Sangrahalaya", "CSMVS Museum", ["museum", "historical", "family"], 120, "afternoon", true],
      ["Colaba Causeway", "Colaba Causeway", ["shopping", "food", "nightlife"], 90, "evening"],
      ["Siddhivinayak Temple, Mumbai", "Siddhivinayak Temple", ["religious"], 60, "morning"],
      ["Haji Ali Dargah", "Haji Ali Dargah", ["religious", "viewpoint"], 60, "afternoon"],
      ["Juhu", "Juhu Beach", ["beach", "food", "family"], 90, "evening"],
      ["Kanheri Caves", "Kanheri Caves", ["historical", "nature"], 150, "morning"],
      ["Bandra–Worli Sea Link", "Bandra–Worli Sea Link", ["viewpoint"], 30, "evening"],
      ["Crawford Market", "Crawford Market", ["shopping", "food"], 60, "afternoon"],
    ],
  },
  {
    slug: "kerala", name: "Kerala", hindi: "केरल", local: "കേരളം", state: "Kerala", query: "Kochi", wiki: "Kerala",
    tagline: "Kochi's harbour streets, backwaters and tea hills",
    bestMonths: [10, 11, 12, 1, 2, 3], monsoon: [6, 7, 8, 9], idealDays: [5, 7],
    iata: "COK", station: { code: "ERS", name: "Ernakulam Jn" },
    gettingAround: ["Ferries and the water metro cross Kochi harbour", "Trains link Kochi and Alappuzha", "Hire a car for Munnar. The hill road takes around four hours"],
    seasons: {
      winter: "Dry and comfortable for both coast and hills.",
      summer: "Humid on the coast. Munnar stays cooler.",
      monsoon: "Lush, and the traditional ayurveda season. Watch for landslide warnings on hill roads.",
    },
    dishes: [
      { name: "Kerala sadya", veg: true, note: "A full vegetarian meal on a banana leaf" },
      { name: "Karimeen pollichathu", veg: false, note: "Pearl spot fish grilled in banana leaf" },
      { name: "Appam and stew", veg: true, note: "Lacy rice pancakes, veg or meat stew" },
      { name: "Puttu and kadala", veg: true, note: "Steamed rice cakes with black chickpeas" },
    ],
    picks: [
      ["Fort Kochi", "Fort Kochi", ["historical", "food", "romantic"], 120, "morning"],
      ["Mattancherry Palace", "Mattancherry Palace", ["museum", "historical"], 60, "morning", true],
      ["Paradesi Synagogue", "Paradesi Synagogue", ["religious", "historical"], 45, "afternoon", true],
      ["Chinese fishing nets", "Chinese Fishing Nets", ["viewpoint", "romantic"], 45, "evening"],
      ["Marine Drive, Kochi", "Marine Drive, Kochi", ["family", "shopping", "romantic"], 60, "evening"],
      ["Hill Palace, Tripunithura", "Hill Palace Museum", ["museum", "historical", "family"], 90, "afternoon", true],
      ["Alappuzha", "Alappuzha backwaters", ["nature", "romantic", "family"], 240, "morning"],
      ["Athirappilly Falls", "Athirappilly Falls", ["nature", "adventure"], 120, "morning"],
      ["Munnar", "Munnar tea hills", ["nature", "viewpoint", "romantic"], 240, "morning"],
      ["Eravikulam National Park", "Eravikulam National Park", ["nature", "adventure"], 150, "morning"],
      ["Cherai Beach", "Cherai Beach", ["beach", "family"], 90, "evening"],
      ["St. Francis Church, Kochi", "St. Francis Church", ["religious", "historical"], 30, "morning", true],
    ],
  },
  {
    slug: "kashmir", name: "Kashmir", hindi: "कश्मीर", local: "کٔشیٖر", state: "Jammu and Kashmir", query: "Srinagar", wiki: "Kashmir Valley",
    tagline: "Srinagar's lakes and gardens, with meadows a day trip away",
    bestMonths: [4, 5, 6, 9, 10], monsoon: [7, 8], idealDays: [4, 6],
    iata: "SXR", station: { code: "SINA", name: "Srinagar" }, stationNote: "Train choices into the valley are limited and may need a change at Katra. Check the current timetable on NTES.",
    gettingAround: ["Shikaras on Dal Lake", "Union taxis for Gulmarg, Pahalgam and Sonamarg", "Prepaid SIMs from other states may not work. Postpaid roaming usually does"],
    seasons: {
      winter: "Snow and skiing at Gulmarg. Flights and highways are often disrupted.",
      summer: "Mild days. Gardens and high meadows are open.",
      monsoon: "Less rain than most of India, though mountain roads can still be hit by landslides.",
    },
    dishes: [
      { name: "Rogan josh", veg: false, note: "Aromatic lamb curry" },
      { name: "Gushtaba", veg: false, note: "Pounded mutton balls in yoghurt, the wazwan finale" },
      { name: "Nadru yakhni", veg: true, note: "Lotus stem in yoghurt gravy" },
      { name: "Kahwa", veg: true, note: "Green tea with saffron and almonds" },
    ],
    picks: [
      ["Dal Lake", "Dal Lake", ["nature", "romantic", "family"], 120, "evening"],
      ["Shalimar Bagh, Srinagar", "Shalimar Bagh", ["historical", "nature", "romantic"], 60, "afternoon"],
      ["Nishat Bagh", "Nishat Bagh", ["historical", "nature", "viewpoint"], 60, "afternoon"],
      ["Shankaracharya Temple", "Shankaracharya Temple", ["religious", "viewpoint"], 75, "morning"],
      ["Hazratbal Shrine", "Hazratbal Shrine", ["religious"], 45, "afternoon"],
      ["Jamia Masjid, Srinagar", "Jamia Masjid", ["religious", "historical"], 45, "morning"],
      ["Gulmarg", "Gulmarg", ["adventure", "nature", "viewpoint", "family"], 300, "morning"],
      ["Pahalgam", "Pahalgam", ["nature", "adventure", "family"], 270, "morning"],
      ["Sonamarg", "Sonamarg", ["nature", "adventure"], 240, "morning"],
      ["Pari Mahal", "Pari Mahal", ["historical", "viewpoint", "romantic"], 45, "evening"],
      ["Indira Gandhi Memorial Tulip Garden", "Tulip Garden", ["nature", "family"], 75, "morning"],
    ],
  },
  {
    slug: "varanasi", name: "Varanasi", hindi: "वाराणसी", state: "Uttar Pradesh", query: "Varanasi", wiki: "Varanasi",
    tagline: "Boats at sunrise, aarti at dusk, lanes in between",
    bestMonths: [10, 11, 12, 1, 2, 3], monsoon: [7, 8, 9], idealDays: [2, 3],
    iata: "VNS", station: { code: "BSB", name: "Varanasi Jn" },
    gettingAround: ["The ghats and old lanes are walk-only", "E-rickshaws reach the edge of the old city", "Agree boat prices before boarding"],
    seasons: {
      winter: "Good walking weather, with morning fog that can delay trains and hide the sunrise.",
      summer: "Very hot. Keep to dawn and dusk on the river.",
      monsoon: "High water covers the lower ghats and boat rides may be suspended.",
    },
    dishes: [
      { name: "Kachori sabzi", veg: true, note: "The standard Banarasi breakfast" },
      { name: "Tamatar chaat", veg: true, note: "Hot spiced tomato chaat" },
      { name: "Banarasi paan", veg: true, note: "Betel leaf, sweet or plain" },
      { name: "Malaiyo", veg: true, note: "Saffron milk foam, winter mornings only" },
    ],
    picks: [
      ["Dashashwamedh Ghat", "Dashashwamedh Ghat", ["religious", "romantic", "family"], 90, "evening"],
      ["Kashi Vishwanath Temple", "Kashi Vishwanath Temple", ["religious", "historical"], 90, "morning"],
      ["Assi Ghat", "Assi Ghat", ["religious", "nature", "romantic"], 75, "sunrise"],
      ["Sarnath", "Sarnath", ["historical", "religious", "museum"], 150, "morning"],
      ["Ramnagar Fort", "Ramnagar Fort", ["historical", "museum"], 90, "afternoon"],
      ["Manikarnika Ghat", "Manikarnika Ghat", ["religious"], 30, "afternoon"],
      ["Banaras Hindu University", "Banaras Hindu University", ["religious", "museum"], 90, "afternoon"],
      ["Sankat Mochan Hanuman Temple", "Sankat Mochan Temple", ["religious"], 45, "afternoon"],
      ["Tulsi Manas Mandir", "Tulsi Manas Mandir", ["religious"], 30, "afternoon"],
      ["Dhamek Stupa", "Dhamek Stupa", ["historical", "religious"], 45, "morning"],
    ],
  },
  {
    slug: "udaipur", name: "Udaipur", hindi: "उदयपुर", state: "Rajasthan", query: "Udaipur", wiki: "Udaipur",
    tagline: "White palaces around a chain of lakes",
    bestMonths: [9, 10, 11, 12, 1, 2, 3], monsoon: [7, 8], idealDays: [2, 3],
    iata: "UDR", station: { code: "UDZ", name: "Udaipur City" },
    gettingAround: ["The old city is small and walkable", "Autos for Fateh Sagar and Saheliyon ki Bari", "Hire a cab for Kumbhalgarh"],
    seasons: {
      winter: "Cool and dry. This is the most popular season.",
      summer: "Hot, and the lakes can run low.",
      monsoon: "Lakes fill and hills turn green. A good value season with short showers.",
    },
    dishes: [
      { name: "Gatte ki sabzi", veg: true, note: "Gram flour dumplings in yoghurt gravy" },
      { name: "Dal baati churma", veg: true, note: "Best as an unlimited thali" },
      { name: "Safed maas", veg: false, note: "White mutton curry" },
      { name: "Mirchi vada", veg: true, note: "Stuffed chilli fritters" },
    ],
    picks: [
      ["City Palace, Udaipur", "City Palace, Udaipur", ["historical", "museum", "family"], 150, "morning"],
      ["Lake Pichola", "Lake Pichola", ["romantic", "nature", "viewpoint"], 90, "evening"],
      ["Jagdish Temple, Udaipur", "Jagdish Temple", ["religious", "historical"], 30, "morning"],
      ["Saheliyon-ki-Bari", "Saheliyon ki Bari", ["nature", "historical", "romantic"], 60, "afternoon"],
      ["Fateh Sagar Lake", "Fateh Sagar Lake", ["nature", "family", "food"], 75, "evening"],
      ["Monsoon Palace", "Sajjangarh Monsoon Palace", ["viewpoint", "romantic", "historical"], 90, "evening"],
      ["Bagore-ki-Haveli", "Bagore ki Haveli", ["museum", "historical", "nightlife"], 75, "evening", true],
      ["Shilpgram", "Shilpgram", ["shopping", "museum", "family"], 90, "afternoon"],
      ["Kumbhalgarh", "Kumbhalgarh Fort", ["historical", "adventure", "viewpoint"], 180, "morning"],
      ["Ranakpur Jain temple", "Ranakpur Jain Temple", ["religious", "historical"], 90, "afternoon"],
    ],
  },
];

const FAMOUS: Record<string, string[]> = {
  visakhapatnam: ["Etikoppaka toys: Lacquered wood in natural colours", "Araku coffee: Grown by tribal farmers in the hills", "Eastern Naval Command: A submarine you can walk through"],
  delhi: ["Chandni Chowk: Silver, spices and wedding shopping", "Mughal and Sultanate monuments: Three World Heritage Sites", "Qawwali at Nizamuddin: Devotional singing on Thursday evenings"],
  goa: ["Feni: Spirit distilled from cashew apple or coconut", "Carnival: Street parades before Lent", "Beach life: Shacks, music and water sports in season"],
  manali: ["Kullu shawls: Wool with bright geometric borders", "Snow and paragliding: At Solang Valley", "Kullu Dussehra: Village gods gather for a week in October"],
  jaipur: ["Block printing: From Sanganer and Bagru", "Blue pottery: Glazed ware in cobalt and turquoise", "Gemstones and lac bangles: Around Johari Bazaar"],
  mumbai: ["Bollywood: The home of Hindi cinema", "Ganeshotsav: Ten days ending at Chowpatty", "Local trains and dabbawalas: The city's daily clockwork"],
  kerala: ["Kathakali: Dance drama with elaborate make-up", "Spices: Cardamom, pepper and cloves from the hills", "Ayurveda: Traditional treatments, so choose a licensed centre"],
  kashmir: ["Pashmina: Fine hand-spun shawls", "Houseboats and shikaras: On Dal Lake", "Pampore saffron: Harvested in late October"],
  varanasi: ["Banarasi silk: Brocade sarees woven in the old lanes", "Ganga Aarti: Every evening at Dashashwamedh Ghat", "Banarasi paan: Betel leaf with fillings"],
  udaipur: ["Miniature painting: Fine brushwork sold around the palace", "Lakes: Boat rides past the Lake Palace", "Puppets and Ghoomar: Shows at Bagore ki Haveli"],
};
const LETTER: Record<string, Tag> = { b: "beach", h: "historical", u: "museum", r: "religious", v: "viewpoint", n: "nature", a: "adventure", s: "shopping", f: "family", l: "nightlife", o: "romantic", e: "food" };
const SLOT: Record<string, Slot> = { s: "sunrise", m: "morning", a: "afternoon", e: "evening" };
const HILLS = ["Shared jeeps and local buses link the towns", "Hire a car for day trips and avoid driving hill roads after dark"], CITY = ["Auto-rickshaws and app cabs cover the city", "Hire a car for the day for sights outside town"];
/** General advice by climate. A destination's own notes come first. */
const CLIMATE: Record<Climate, { monsoon: number[]; around: string[]; seasons: Curated["seasons"] }> = {
  hills: { monsoon: [7, 8, 9], around: HILLS, seasons: { winter: "Cold, with snow on higher ground. Roads can close after heavy falls.", summer: "Pleasant days and cool nights. This is peak season, so book early.", monsoon: "Landslides can block hill roads. Check conditions and keep a spare day." } },
  high: { monsoon: [], around: ["Hire a car with a local driver, as roads are rough and fuel is scarce", "Shared taxis run between the main towns"], seasons: { winter: "Extremely cold. Many roads and guest houses close.", summer: "The main season. Rest for two days on arrival to adjust to the height.", monsoon: "Mostly dry here, but rain lower down can block the roads in." } },
  plains: { monsoon: [7, 8, 9], around: CITY, seasons: { winter: "Pleasant days and cool nights. Fog can delay trains in the north.", summer: "Very hot. See outdoor sights early and rest in the afternoon.", monsoon: "Green, with heavy showers. Wildlife parks usually close their main zones." } },
  desert: { monsoon: [7, 8, 9], around: ["Auto-rickshaws cover the old town", "Hire a car or jeep for the desert and nearby villages"], seasons: { winter: "Warm days and cold nights. This is the best and busiest season.", summer: "Often above 42°C. Travel only if you can stay indoors at midday.", monsoon: "Little rain, but it stays hot and humid." } },
  west: { monsoon: [6, 7, 8, 9], around: ["Auto-rickshaws and rented scooters cover short distances", "Hire a car for the day for sights further along the coast"], seasons: { winter: "Calm sea and dry days. Weekends and New Year are busiest.", summer: "Hot and humid. Mornings and evenings are best outdoors.", monsoon: "Very heavy rain. Swimming is unsafe and many boats stop." } },
  east: { monsoon: [6, 7, 8, 9], around: CITY, seasons: { winter: "Dry and mild. This is the best season.", summer: "Hot and very humid. Cyclones are possible in May.", monsoon: "Heavy rain and rough seas. Check cyclone alerts." } },
  south: { monsoon: [6, 7, 8], around: HILLS, seasons: { winter: "Clear and cool, with cold nights on the hills.", summer: "Milder than the plains, so holidays are busy.", monsoon: "Green and misty. Heavy rain can cause landslides on ghat roads." } },
  tamil: { monsoon: [10, 11, 12], around: CITY, seasons: { winter: "Warm and mostly dry after December.", summer: "Very hot. See temples early in the morning or after 5 pm.", monsoon: "The main rains come from October to December. Check cyclone alerts." } },
  northeast: { monsoon: [5, 6, 7, 8, 9], around: ["Shared sumos and taxis link the towns", "Hire a car with a local driver for day trips"], seasons: { winter: "Dry with clear views. Nights are cold on the hills.", summer: "Mild, with showers building up from April.", monsoon: "Very heavy rain, landslides and some closed parks." } },
  islands: { monsoon: [5, 6, 7, 8, 9], around: ["Ferries link the islands, so book ahead", "Scooters and autos cover each island"], seasons: { winter: "Calm, clear water. This is the best time for snorkelling.", summer: "Hot, with good sea conditions until the rains arrive.", monsoon: "Rough seas cancel ferries and water sports." } },
};
const greet = (state: string, hi?: keyof typeof GREETINGS) => GREETINGS[hi ?? stateInfo(state)?.hi ?? "hindi"];
export const CURATED: Curated[] = [
  ...DETAILED.map((d) => ({ ...d, famous: FAMOUS[d.slug].map(note), greeting: greet(d.state, d.slug === "varanasi" ? "bhojpuri" : undefined) })),
  ...PLACES.map(({ slug, name, hindi, local, state, tagline, best, climate, days, iata, station, note: more, query, wiki, hi, eat = [], famous, picks }): Curated => {
    const c = CLIMATE[climate], own = eat.map(dish);
    return {
      slug, name, hindi, local, state, tagline, query: query ?? name, wiki: wiki ?? name, bestMonths: [...best].sort((a, b) => a - b), monsoon: c.monsoon.filter((m) => !best.includes(m)), idealDays: days, iata,
      station: station && { code: station[0], name: station[1] }, stationNote: more, gettingAround: c.around, seasons: c.seasons, greeting: greet(state, hi), famous: famous.map(note),
      dishes: [...own, ...stateInfo(state)!.eat.map(dish).filter((d) => !own.some((o) => o.name === d.name))].slice(0, 4),
      picks: picks.map(([title, tags, mins, slot, label, indoor]) => [title, label ?? title, [...tags].map((t) => LETTER[t]), mins, SLOT[slot], indoor]),
    };
  }),
];

/** Cities people start from. Codes are only used to search flights and label stations. */
export const ORIGINS: { name: string; lat: number; lon: number; iata?: string; station?: string }[] = [
  { name: "Nagpur", lat: 21.146, lon: 79.088, iata: "NAG", station: "NGP" },
  { name: "Delhi", lat: 28.644, lon: 77.216, iata: "DEL", station: "NDLS" },
  { name: "Mumbai", lat: 19.076, lon: 72.878, iata: "BOM", station: "CSMT" },
  { name: "Bengaluru", lat: 12.972, lon: 77.594, iata: "BLR", station: "SBC" },
  { name: "Hyderabad", lat: 17.385, lon: 78.487, iata: "HYD", station: "SC" },
  { name: "Chennai", lat: 13.083, lon: 80.271, iata: "MAA", station: "MAS" },
  { name: "Kolkata", lat: 22.573, lon: 88.364, iata: "CCU", station: "HWH" },
  { name: "Pune", lat: 18.52, lon: 73.857, iata: "PNQ", station: "PUNE" },
  { name: "Ahmedabad", lat: 23.023, lon: 72.571, iata: "AMD", station: "ADI" },
  { name: "Lucknow", lat: 26.847, lon: 80.946, iata: "LKO", station: "LKO" },
  { name: "Bhopal", lat: 23.26, lon: 77.413, iata: "BHO", station: "BPL" },
  { name: "Indore", lat: 22.72, lon: 75.858, iata: "IDR", station: "INDB" },
  { name: "Patna", lat: 25.594, lon: 85.138, iata: "PAT", station: "PNBE" },
  { name: "Raipur", lat: 21.251, lon: 81.63, iata: "RPR", station: "R" },
  { name: "Chandigarh", lat: 30.733, lon: 76.779, iata: "IXC", station: "CDG" },
  { name: "Guwahati", lat: 26.145, lon: 91.736, iata: "GAU", station: "GHY" },
  { name: "Coimbatore", lat: 11.017, lon: 76.956, iata: "CJB", station: "CBE" },
  { name: "Surat", lat: 21.17, lon: 72.831, iata: "STV", station: "ST" },
  { name: "Kochi", lat: 9.931, lon: 76.267, iata: "COK", station: "ERS" },
  { name: "Jaipur", lat: 26.912, lon: 75.787, iata: "JAI", station: "JP" },
  { name: "Visakhapatnam", lat: 17.687, lon: 83.218, iata: "VTZ", station: "VSKP" },
];
