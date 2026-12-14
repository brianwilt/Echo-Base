// An explicit link wins. Remember the last resort for standalone and offline launches.
const chosen = new URLSearchParams(location.search).get('resort');
// Start existing installations on Park City too, then honor subsequent choices.
const preference = 'echo-resort-v2';
let saved;
try { saved = localStorage.getItem(preference); } catch {}
const names = {'park-city':'Park City', snowbowl:'Snowbowl', vail:'Vail', 'deer-valley':'Deer Valley'};
export const resort = Object.hasOwn(names, chosen ?? saved) ? chosen ?? saved : 'park-city';
export const name = names[resort];
export const largeMap = resort !== 'snowbowl';
export const parkCity = resort === 'park-city';
export const deerValley = resort === 'deer-valley';
export const vail = resort === 'vail';
if (chosen && chosen === resort) {
  try { localStorage.setItem(preference, resort); } catch {}
}
export const assetRoot = './assets/' + (largeMap ? resort + '/' : '');
export const zone = largeMap ? 'America/Denver' : 'America/Phoenix';
export const state = vail ? 'Colorado' : largeMap ? 'Utah' : 'Arizona';
export const origin = vail ? [-106.351,39.603] : deerValley ? [-111.484,40.615] :
  parkCity ? [-111.549,40.654] : [-111.696,35.331];
export const metresPerDegree = [vail ? 85800 : largeMap ? 84600 : 90880, largeMap ? 111050 : 110946];

const site = vail ? 'https://www.vail.com' : 'https://www.parkcitymountain.com';
const conditions = site + '/the-mountain/mountain-conditions/';
const deerBase = 'https://www.deervalley.com/explore-the-mountain/';
export const reportUrl = deerValley ? deerBase+'mountain-report' : conditions+'terrain-and-lift-status.aspx';
export const forecastUrl = deerValley ? reportUrl : conditions+'snow-and-weather-report.aspx';
export const cameraUrl = deerValley ? deerBase+'webcams' : conditions+'mountain-cams.aspx';
export const parkingUrl = deerValley ? 'https://www.deervalley.com/plan-your-trip/getting-here'
  : site+'/explore-the-resort/about-the-resort/getting-here.aspx';
export const trailMapUrl = deerValley ? deerBase+'interactive-grooming-map' : site+'/the-mountain/about-the-mountain/trail-map.aspx';
export const parksUrl = site+'/the-mountain/about-the-mountain/terrain-parks.aspx';

const parkCityCameras = {
  paydaylift: {name:'Mountain Village', video:'parkcitymtnvillage'},
  crescentlift: {name:'Top of Crescent', video:'parkcitytopcrescent'},
  ridge: {name:'Crescent Ridge', video:'parkcitycrescentridge'},
  mvstake: {name:'Mountain Village Snow Stake', video:'parkcitymvsnowstake'},
  redpinegondola: {name:'Canyons Village Ski Beach', video:'parkcitycnskibeach'},
  highmeadow: {name:'High Meadow', video:'parkcityhighmeadow'},
  orangebubbleexpress: {name:'Top of Orange Bubble Express', video:'parkcitytopobx'},
  shortcut: {name:'Lookout Cabin', video:'parkcitylookoutcabin'},
  cvstake: {name:'Canyons Village Snow Stake', video:'parkcitycvsnowstake'},
};
const parkCityLandmarks = [
  {name:'Mountain Village',kind:'lodge',ground:[3505,-274],side:-1},
  {name:'Canyons Village',kind:'lodge',ground:[-600,3525],side:1},
  {name:'Red Pine Lodge',kind:'lodge',ground:[-2370,2670],side:-1},
  {name:'Miners Camp',kind:'lodge',ground:[1660,-1460]},
  {name:'Summit House',kind:'lodge',ground:[1590,-3080]},
  {name:'Mid Mountain Lodge',kind:'lodge',ground:[2358,-3325]},
  // Park City 2026–27 winter map. Jupiter and Jupiter Peak are separate summits.
  {name:'Jupiter Peak',kind:'peak',ground:[774,-4512],feet:9998},
  {name:'Jupiter',kind:'peak',ground:[-350,-4970],feet:10026},
  {name:'Ninety-Nine 90',kind:'peak',ground:[-3955,455],feet:9990},
  {name:'Murdock Peak',kind:'peak',ground:[-4760,4375],feet:9602},
  // Hyatt Place Park City, 4377 North Hwy 224. Hyatt's published hotel coordinates.
  // https://www.hyatt.com/hyatt-place/en-US/slczp-hyatt-place-park-city
  {name:'Hyatt Place',kind:'hotel',ground:[(-111.544833+111.549)*84600,(40.694268-40.654)*111050]},
  {name:'Old Town',kind:'area',ground:[4273,-734]},
];

const vailCameras = {
  sunupexpress9: {name:'Sun Up Bowl Overlook', video:'vailch11'},
  backbowls: {name:'The Back Bowls', video:'vailch21'},
  gorerange: {name:'Gore Range', video:'vailch2'},
  eaglebahngondola19: {name:"Eagle's Nest", video:'vaileaglesnest'},
  summit: {name:'Snow Stake Summit', video:'vailsnowsummit'},
};
const deerCameras = {
  sterlingexpress: {name:'Sterling Express Chairlift', video:'85gYTybAhS5pjj2NpJ6n93R4VQwgn6aLdHWhpFDx'},
  sultanexpress: {name:'Sultan Express Chairlift', video:'WHHs0IGromJCpEcQUtsBvCiYCOQfueb4CM5nq6XC'},
  silverlakelodge: {name:'Silver Lake Lodge', video:'oCzfMDDSJHRGJXfQug4D8FhLpuU7GwaphZjuO00Z'},
  galenaexpress: {name:'Galena Express Chairlift', video:'lgOzg0AxWR6BOLOBlZnaN7hhB6RnEOUaaWErbdxH'},
  snowparklodge: {name:'Snow Park Lodge', video:'M5ToybhwNTDP6Y5Yt6lIr9hylOONXTv892poZIyH'},
  hoodooexpress: {name:'Hoodoo Express Chairlift', video:'r5HqNCcbTMOt3gyc1tFVYWWxhLSdTikzwsOxVrRY'},
  ontariosnowstake: {name:'Ontario Snow Stake', video:'yDfseDxIMslaR2Ae0x4rur2uWvwFjBKNOIZu0CqW'},
  parkpeaksnowstake: {name:'Park Peak Snow Stake', video:'b1STE780bp1s4jglWG9ohL1s6YOI5EaKT51Ni5XO'},
};
export const resortCameras = deerValley ? deerCameras : vail ? vailCameras : parkCityCameras;

// Ground coordinates are metres east and north of the local origin.
// The first three lodges also anchor the building lights and après scenes.
const vailLandmarks = [
  {name:'Vail Village',kind:'lodge',ground:[-1900,4070]},
  {name:'Lionshead',kind:'lodge',ground:[-3220,4435],side:-1},
  {name:'Mid-Vail',kind:'lodge',ground:[-1430,1300],feet:10190},
  {name:"Eagle's Nest",kind:'lodge',ground:[-3010,1690]},
  {name:'Two Elk Lodge',kind:'lodge',ground:[1530,278]},
  {name:'Wildwood',kind:'lodge',ground:[-1640,240],feet:10981},
  {name:'Patrol HQ',kind:'lodge',ground:[-489,196],feet:11250},
  {name:"Belle’s Camp",kind:'lodge',ground:[1880,-4400]},
  {name:"Pete’s Bowl",kind:'area',ground:[3060,-3260]},
  {name:'China Bowl',kind:'area',ground:[2120,-995]},
  {name:'Blue Sky Basin',kind:'area',ground:[2060,-3600]},
  // Hyatt's published coordinates for 1300 Westhaven Drive, Vail.
  {name:'Grand Hyatt Vail',kind:'hotel',ground:[
    (-106.402777-origin[0])*metresPerDegree[0],(39.636944-origin[1])*metresPerDegree[1],
  ]},
];
const deerLandmarks = [
  {name:'Snow Park Lodge',kind:'lodge',ground:[385,2580],feet:7200},
  {name:'East Village',kind:'lodge',ground:[3520,515],feet:6530},
  {name:'Silver Lake Lodge',kind:'lodge',ground:[-365,703],feet:8100},
  {name:'Empire Canyon Lodge',kind:'lodge',ground:[-2210,-20],feet:8300},
  {name:'Empire',kind:'peak',ground:[-3683,-291],feet:9570},
  {name:'Lady Morgan',kind:'peak',ground:[-2836,542]},
  {name:'Flagstaff Mountain',kind:'peak',ground:[-1530,-492],feet:9100},
  {name:'Bald Mountain',kind:'peak',ground:[175,-615],feet:9400},
  {name:'Bald Eagle',kind:'peak',ground:[-62,1130],feet:8400},
  {name:'Park Peak',kind:'peak',ground:[-184,-1496]},
  {name:'Little Baldy Peak',kind:'peak',ground:[1170,2110],feet:7950},
  {name:'Big Dutch Peak',kind:'peak',ground:[1965,-1051],feet:8170},
  {name:'Pioche Point',kind:'peak',ground:[2060,1440],feet:7244},
  {name:'Hail Peak',kind:'peak',ground:[3450,-1075],feet:7585},
];
export const landmarks = deerValley ? deerLandmarks : vail ? vailLandmarks : parkCityLandmarks;
export const meadow = vail ? 'Gopher Hill' : deerValley ? 'Wide West' : parkCity ? 'Mellow Moose' : 'Aspen Meadows';
// Area presets use a fixed bearing and focus. The overview fits the full route envelope.
export const presets = vail ? {
  mountain: {name:'Front Side',target:[-2620,2370],yaw:170,zoom:1.85},
  all: {name:'Resort',yaw:144},
  bowls: {name:'Bowls',target:[440,-845],yaw:0,zoom:1.62},
  basin: {name:'Blue Sky',target:[2020,-3240],yaw:162,zoom:2.56},
} : deerValley ? {
  mountain: {name:'Snow Park',target:[-110,1010],yaw:186,zoom:2.7},
  all: {name:'Resort',yaw:250},
  empire: {name:'Empire',target:[-2400,63],yaw:198,zoom:2.92},
  east: {name:'East Village',target:[2170,-155],yaw:246,zoom:2.32},
} : null;
