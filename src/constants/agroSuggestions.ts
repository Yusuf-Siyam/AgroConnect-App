/**
 * Local, offline suggestion dictionary for agro and location text fields.
 * Matching lives in `src/utils/suggestions.ts`; this file is data only.
 *
 * Bangla names are the primary display value for the Bangla locale, while the
 * English name and common Banglish spellings stay searchable in both locales.
 */

export type SuggestionCategory = 'district' | 'crop' | 'product' | 'variety';

export type SuggestionItem = {
  /** Stable identifier; dynamic user values are prefixed with `dynamic:`. */
  id: string;
  category: SuggestionCategory;
  en: string;
  bn: string;
  /** Optional Banglish and common alternate spellings. */
  aliases?: string[];
};

type DistrictRow = [en: string, bn: string, aliases?: string[]];
type SuggestionRow = [en: string, bn: string, aliases?: string[]];

const DISTRICT_ROWS: DistrictRow[] = [
  ['Dhaka', 'ঢাকা', ['dhaka']],
  ['Faridpur', 'ফরিদপুর', ['faridpur']],
  ['Gazipur', 'গাজীপুর', ['gazipur', 'gazipur']],
  ['Gopalganj', 'গোপালগঞ্জ', ['gopalganj']],
  ['Kishoreganj', 'কিশোরগঞ্জ', ['kishoreganj']],
  ['Madaripur', 'মাদারীপুর', ['madaripur']],
  ['Manikganj', 'মানিকগঞ্জ', ['manikganj']],
  ['Munshiganj', 'মুন্সিগঞ্জ', ['munshiganj', 'munshigonj']],
  ['Narayanganj', 'নারায়ণগঞ্জ', ['narayanganj', 'narayangonj']],
  ['Narsingdi', 'নরসিংদী', ['narsingdi']],
  ['Rajbari', 'রাজবাড়ী', ['rajbari']],
  ['Shariatpur', 'শরীয়তপুর', ['shariatpur']],
  ['Tangail', 'টাঙ্গাইল', ['tangail']],
  ['Chattogram', 'চট্টগ্রাম', ['chattogram', 'chittagong']],
  ['Bandarban', 'বান্দরবান', ['bandarban']],
  ['Brahmanbaria', 'ব্রাহ্মণবাড়িয়া', ['brahmanbaria']],
  ['Chandpur', 'চাঁদপুর', ['chandpur']],
  ['Cumilla', 'কুমিল্লা', ['cumilla', 'comilla']],
  ["Cox's Bazar", 'কক্সবাজার', ['coxs bazar', 'cox bazar', 'coxsbazar']],
  ['Feni', 'ফেনী', ['feni']],
  ['Khagrachhari', 'খাগড়াছড়ি', ['khagrachhari', 'khagrachari']],
  ['Lakshmipur', 'লক্ষ্মীপুর', ['lakshmipur', 'laxmipur']],
  ['Noakhali', 'নোয়াখালী', ['noakhali']],
  ['Rangamati', 'রাঙ্গামাটি', ['rangamati']],
  ['Sylhet', 'সিলেট', ['sylhet']],
  ['Habiganj', 'হবিগঞ্জ', ['habiganj']],
  ['Moulvibazar', 'মৌলভীবাজার', ['moulvibazar', 'maulvibazar']],
  ['Sunamganj', 'সুনামগঞ্জ', ['sunamganj']],
  ['Rajshahi', 'রাজশাহী', ['rajshahi']],
  ['Bogura', 'বগুড়া', ['bogura', 'bogra']],
  ['Joypurhat', 'জয়পুরহাট', ['joypurhat', 'jaipurhat']],
  ['Naogaon', 'নওগাঁ', ['naogaon', 'nowgaon']],
  ['Natore', 'নাটোর', ['natore']],
  ['Chapainawabganj', 'চাঁপাইনবাবগঞ্জ', ['chapainawabganj', 'nawabganj']],
  ['Pabna', 'পাবনা', ['pabna']],
  ['Sirajganj', 'সিরাজগঞ্জ', ['sirajganj']],
  ['Khulna', 'খুলনা', ['khulna']],
  ['Bagerhat', 'বাগেরহাট', ['bagerhat']],
  ['Chuadanga', 'চুয়াডাঙ্গা', ['chuadanga']],
  ['Jashore', 'যশোর', ['jashore', 'jessore']],
  ['Jhenaidah', 'ঝিনাইদহ', ['jhenaidah', 'jinaidaha']],
  ['Kushtia', 'কুষ্টিয়া', ['kushtia']],
  ['Magura', 'মাগুরা', ['magura']],
  ['Meherpur', 'মেহেরপুর', ['meherpur']],
  ['Narail', 'নড়াইল', ['narail']],
  ['Satkhira', 'সাতক্ষীরা', ['satkhira']],
  ['Barishal', 'বরিশাল', ['barishal', 'barisal']],
  ['Barguna', 'বরগুনা', ['barguna']],
  ['Bhola', 'ভোলা', ['bhola']],
  ['Jhalokathi', 'ঝালকাঠি', ['jhalokathi', 'jhalokati']],
  ['Patuakhali', 'পটুয়াখালী', ['patuakhali']],
  ['Pirojpur', 'পিরোজপুর', ['pirojpur']],
  ['Rangpur', 'রংপুর', ['rangpur']],
  ['Dinajpur', 'দিনাজপুর', ['dinajpur']],
  ['Gaibandha', 'গাইবান্ধা', ['gaibandha']],
  ['Kurigram', 'কুড়িগ্রাম', ['kurigram']],
  ['Lalmonirhat', 'লালমনিরহাট', ['lalmonirhat']],
  ['Nilphamari', 'নীলফামারী', ['nilphamari']],
  ['Panchagarh', 'পঞ্চগড়', ['panchagarh']],
  ['Thakurgaon', 'ঠাকুরগাঁও', ['thakurgaon']],
  ['Mymensingh', 'ময়মনসিংহ', ['mymensingh']],
  ['Jamalpur', 'জামালপুর', ['jamalpur']],
  ['Netrokona', 'নেত্রকোণা', ['netrokona']],
  ['Sherpur', 'শেরপুর', ['sherpur']],
];

const CROP_ROWS: SuggestionRow[] = [
  ['Rice', 'ধান', ['paddy', 'dhan']],
  ['Wheat', 'গম', ['gom']],
  ['Maize', 'ভুট্টা', ['corn', 'bhutta']],
  ['Potato', 'আলু', ['alu']],
  ['Tomato', 'টমেটো', ['tomato']],
  ['Brinjal', 'বেগুন', ['begun', 'eggplant', 'aubergine']],
  ['Okra', 'ঢেঁড়স', ['dherosh', 'lady finger', 'ladyfinger']],
  ['Onion', 'পেঁয়াজ', ['peyaj', 'piaz']],
  ['Garlic', 'রসুন', ['roshun']],
  ['Ginger', 'আদা', ['ada']],
  ['Turmeric', 'হলুদ', ['holud']],
  ['Chili', 'মরিচ', ['morich', 'chilli', 'pepper']],
  ['Cabbage', 'বাঁধাকপি', ['bandhakopi']],
  ['Cauliflower', 'ফুলকপি', ['fulkopi']],
  ['Carrot', 'গাজর', ['gajor']],
  ['Radish', 'মুলা', ['mula']],
  ['Spinach', 'পালং শাক', ['palong shak', 'palang shak']],
  ['Amaranth', 'লাল শাক', ['lal shak']],
  ['Bottle gourd', 'লাউ', ['lau']],
  ['Bitter gourd', 'করলা', ['korola']],
  ['Cucumber', 'শসা', ['shosa']],
  ['Pumpkin', 'মিষ্টি কুমড়া', ['misti kumra']],
  ['Snake gourd', 'চিচিঙ্গা', ['chichinga']],
  ['Pointed gourd', 'পটল', ['potol']],
  ['Ridge gourd', 'ঝিঙা', ['jhinga']],
  ['Sponge gourd', 'ধুন্দল', ['dhundol']],
  ['Bean', 'শিম', ['shim']],
  ['Pea', 'মটরশুঁটি', ['motorshuti']],
  ['Lentil', 'মসুর ডাল', ['mosur dal', 'masur dal']],
  ['Chickpea', 'ছোলা', ['chola']],
  ['Black gram', 'মাসকলাই ডাল', ['maskalai']],
  ['Mustard', 'সরিষা', ['sorisha']],
  ['Sesame', 'তিল', ['til']],
  ['Groundnut', 'চিনাবাদাম', ['chinabadam', 'peanut']],
  ['Soybean', 'সয়াবিন', ['soyabean']],
  ['Sunflower', 'সূর্যমুখী', ['surjomukhi']],
  ['Jute', 'পাট', ['pat']],
  ['Sugarcane', 'আখ', ['akh']],
  ['Banana', 'কলা', ['kola']],
  ['Mango', 'আম', ['aam']],
  ['Jackfruit', 'কাঁঠাল', ['kathal']],
  ['Litchi', 'লিচু', ['lichu', 'lychee']],
  ['Guava', 'পেয়ারা', ['peyara']],
  ['Papaya', 'পেঁপে', ['pepe']],
  ['Pineapple', 'আনারস', ['anaros']],
  ['Coconut', 'নারকেল', ['narkel']],
  ['Lemon', 'লেবু', ['lebu']],
  ['Orange', 'কমলা', ['komola']],
  ['Watermelon', 'তরমুজ', ['tormuj']],
  ['Melon', 'খরমুজ', ['khormuj']],
  ['Strawberry', 'স্ট্রবেরি', ['strawberry']],
  ['Tea', 'চা', ['cha']],
  ['Cotton', 'তুলা', ['tula']],
  ['Betel leaf', 'পানের পাতা', ['pan']],
  ['Betel nut', 'সুপারি', ['supari']],
  ['Flowers', 'ফুল', ['ful']],
  ['Mushroom', 'মাশরুম', ['mashroom']],
];

const PRODUCT_ROWS: SuggestionRow[] = [
  ['Honey', 'মধু', ['modhu']],
  ['Fish', 'মাছ', ['mach']],
  ['Milk', 'দুধ', ['dudh']],
  ['Egg', 'ডিম', ['dim']],
  ['Chicken', 'মুরগি', ['murgi']],
  ['Duck', 'হাঁস', ['hash']],
  ['Goat', 'ছাগল', ['chagol']],
  ['Cow', 'গরু', ['goru']],
  ['Buffalo', 'মহিষ', ['mohish']],
  ['Rice bran', 'কুঁড়া', ['kura']],
  ['Compost', 'কম্পোস্ট', ['compost', 'gobar']],
  ['Seedling', 'চারা', ['chara']],
];

const VARIETY_ROWS: SuggestionRow[] = [
  ['BRRI dhan28', 'বিআরআরআই ধান২৮', ['brri 28', 'brri dhan 28']],
  ['BRRI dhan29', 'বিআরআরআই ধান২৯', ['brri 29', 'brri dhan 29']],
  ['BRRI dhan49', 'বিআরআরআই ধান৪৯', ['brri 49']],
  ['BRRI dhan64', 'বিআরআরআই ধান৬৪', ['brri 64']],
  ['BRRI dhan75', 'বিআরআরআই ধান৭৫', ['brri 75']],
  ['BRRI dhan89', 'বিআরআরআই ধান৮৯', ['brri 89']],
  ['BRRI dhan92', 'বিআরআরআই ধান৯২', ['brri 92']],
  ['BINA dhan7', 'বিনা ধান৭', ['bina 7']],
  ['BINA dhan17', 'বিনা ধান১৭', ['bina 17']],
  ['BR11', 'বিআর১১', ['br 11']],
  ['BR22', 'বিআর২২', ['br 22']],
  ['Pajam', 'পাজাম', ['pajam']],
  ['BARI Gom 25', 'বারি গম ২৫', ['bari gom25', 'gom 25']],
  ['BARI Gom 26', 'বারি গম ২৬', ['bari gom26', 'gom 26']],
  ['BARI Gom 30', 'বারি গম ৩০', ['bari gom30', 'gom 30']],
  ['BARI Gom 33', 'বারি গম ৩৩', ['bari gom33', 'gom 33']],
  ['BARI Hybrid Bhutta 9', 'বারি হাইব্রিড ভুট্টা ৯', ['bhutta 9']],
  ['BARI Hybrid Bhutta 11', 'বারি হাইব্রিড ভুট্টা ১১', ['bhutta 11']],
  ['NK-40', 'এনকে-৪০', ['nk40']],
  ['Pioneer 30V92', 'পায়োনিয়ার ৩০ভি৯২', ['pioneer']],
  ['Diamant', 'ডায়মন্ড', ['diamant']],
  ['Cardinal', 'কার্ডিনাল', ['cardinal']],
  ['Granola', 'গ্রানোলা', ['granola']],
  ['Asterix', 'অ্যাস্টেরিক্স', ['asterix']],
  ['BARI Alu 7', 'বারি আলু ৭', ['alu 7']],
  ['BARI Alu 25', 'বারি আলু ২৫', ['alu 25']],
  ['BARI Alu 41', 'বারি আলু ৪১', ['alu 41']],
  ['BARI Tomato 2', 'বারি টমেটো ২', ['tomato 2']],
  ['BARI Tomato 14', 'বারি টমেটো ১৪', ['tomato 14']],
  ['BARI Tomato 15', 'বারি টমেটো ১৫', ['tomato 15']],
  ['Ratan', 'রতন', ['ratan']],
  ['Minto', 'মিন্টো', ['minto']],
  ['Roma VF', 'রোমা ভিএফ', ['roma']],
  ['BARI Begun 5', 'বারি বেগুন ৫', ['begun 5']],
  ['BARI Begun 8', 'বারি বেগুন ৮', ['begun 8']],
  ['BARI Begun 10', 'বারি বেগুন ১০', ['begun 10']],
  ['Nayankajal', 'নয়নকাজল', ['nayankajal']],
  ['Singnath', 'সিংনাথ', ['singnath']],
  ['Himsagar', 'হিমসাগর', ['himsagar']],
  ['Langra', 'ল্যাংড়া', ['langra']],
  ['Amrapali', 'আম্রপালি', ['amrapali']],
  ['Fazli', 'ফজলি', ['fazli']],
  ['Khirsapati', 'খিরসাপাতি', ['khirsapati']],
  ['Gopalbhog', 'গোপালভোগ', ['gopalbhog']],
  ['Sagor', 'সাগর', ['sagor']],
  ['Sabri', 'সবরি', ['sabri']],
  ['Chini Champa', 'চিনি চম্পা', ['chini champa']],
  ['BARI Kola 1', 'বারি কলা ১', ['kola 1']],
];

function toItems(category: SuggestionCategory, rows: SuggestionRow[]): SuggestionItem[] {
  return rows.map(([en, bn, aliases]) => ({
    id: `${category}:${en.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    category,
    en,
    bn,
    ...(aliases && aliases.length > 0 ? { aliases } : {}),
  }));
}

export const BANGLADESH_DISTRICT_SUGGESTIONS: SuggestionItem[] = toItems('district', DISTRICT_ROWS);
export const CROP_SUGGESTIONS: SuggestionItem[] = toItems('crop', CROP_ROWS);
export const PRODUCT_SUGGESTIONS: SuggestionItem[] = toItems('product', PRODUCT_ROWS);
export const VARIETY_SUGGESTIONS: SuggestionItem[] = toItems('variety', VARIETY_ROWS);

/** Crops first, then other farm products; use with `CROP_SUGGESTIONS` when only crops fit. */
export const AGRO_PRODUCT_SUGGESTIONS: SuggestionItem[] = [...CROP_SUGGESTIONS, ...PRODUCT_SUGGESTIONS];

export const AGRO_SUGGESTIONS: SuggestionItem[] = [
  ...AGRO_PRODUCT_SUGGESTIONS,
  ...VARIETY_SUGGESTIONS,
  ...BANGLADESH_DISTRICT_SUGGESTIONS,
];
