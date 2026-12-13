// An explicit link wins. Remember the last resort for standalone and offline launches.
const chosen = new URLSearchParams(location.search).get('resort');
// Start existing installations on Park City too, then honor subsequent choices.
const preference = 'echo-resort-v2';
let saved;
try { saved = localStorage.getItem(preference); } catch {}
export const pc = (chosen ?? saved) !== 'snowbowl';
export const resort = pc ? 'park-city' : 'snowbowl';
if (chosen && chosen === resort) {
  try { localStorage.setItem(preference, resort); } catch {}
}
export const assetRoot = pc ? './assets/park-city/' : './assets/';
export const name = pc ? 'Park City' : 'Snowbowl';
export const zone = pc ? 'America/Denver' : 'America/Phoenix';
export const conditions = 'https://www.parkcitymountain.com/the-mountain/mountain-conditions/';
export const parkCameras = {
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
export const landmarks = [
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
