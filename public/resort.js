import {hotels} from './hotels.js?v=154';

// Local coordinates are metres east and north of each map origin.
function place(name, kind, east, north, feet) {
  return {name, kind, ground:[east,north], feet};
}
const lodge = (name,x,y) => place(name,'lodge',x,y);
const peak = (name,x,y,feet) => place(name,'peak',x,y,feet);
const town = (name,x,y) => place(name,'town',x,y);
const area = (name,x,y) => place(name,'area',x,y);
const view = (name,yaw,east,north,zoom) => ({name,yaw,target:[east,north],zoom});
const cameras = rows => Object.fromEntries(rows.map(([id,name,video])=>[id,{name,video}]));
const jackson = 'https://www.jacksonhole.com';
const bigSky = 'https://www.bigskyresort.com';
const snowmass = 'https://www.aspensnowmass.com/four-mountains/snowmass';
const snowbasin = 'https://www.snowbasin.com/the-mountain';
const northstar = 'https://www.northstarcalifornia.com';
const purgatory = 'https://www.purgatory.ski/mountain';
const palisades = 'https://www.palisadestahoe.com/mountain-information/';
const telluride = 'https://tellurideskiresort.com/';
const snowbird = 'https://www.snowbird.com/the-mountain/';
const birdCam = 'https://manage.hdrelay.com/snapshot/';
const alta = 'https://www.alta.com/';
const altaCam = 'https://alta-webcams.sfo3.cdn.digitaloceanspaces.com/';
const brianHead = 'https://www.brianhead.com/';
const udot = ['UDOT','https://www.udottraffic.utah.gov/'];
const cotrip = ['COtrip','https://www.cotrip.org/'];
const mdt = ['MDT','https://www.511mt.net/'];
const club = 'https://yellowstoneclub.com/';
const brighton = 'https://www.brightonresort.com';
const solitude = 'https://www.solitudemountain.com/mountain-and-village/';
const copper = 'https://www.coppercolorado.com/the-mountain/';
const abasin = 'https://www.arapahoebasin.com/';
const abasinCam = 'https://dirigo-resorts-f4e2bde5azc2cne6.z02.azurefd.net/arapahoe/images/medium/webcams/abasincam';
const mammoth = 'https://www.mammothmountain.com/on-the-mountain';
const steam = 'https://www.steamboat.com/the-mountain';
const wp = 'https://www.winterparkresort.com/the-mountain';
const killington = 'https://killington.com';
const caltrans = ['Caltrans','https://quickmap.dot.ca.gov/'];
const bigBearSite = 'https://www.bigbearmountainresort.com';
const bigBearMap = bigBearSite+'/mountain-information/trail-maps';
function bigBearCameras(id,area,feeds) {
  return Object.fromEntries(feeds.map(([key,name,video])=>[key,{
    name:area+' · '+name,video,url:bigBearSite+'/webcams/'+id
  }]));
}
function internationalMap(site, zone) {
  return {site, zone, report:site, map:site, parks:site, parking:site, camera:site, roads:null,
    international:true, mapOnly:true, patrol:[], cameras:{}};
}
const washington = {startArea:'all',state:'Washington',zone:'America/Los_Angeles',
  roads:['WSDOT','https://wsdot.com/travel/real-time/mountainpasses/']};
const crystal = 'https://www.crystalmountainresort.com';
const stevens = 'https://www.stevenspass.com';
const summit = 'https://www.summitatsnoqualmie.com';
const baker = 'https://www.mtbaker.us';
const sunPeaks = 'https://www.sunpeaksresort.com';
const sunCam = sunPeaks+'/sites/default/files/spr_website_data/webcams/';
const bigWhite = 'https://www.bigwhite.com';
const whiteCam = bigWhite+'/sites/default/files/';
const blueMountain = 'https://www.bluemountain.ca';
const additions = {
  'crystal-mountain': {
    ...washington, name:'Crystal Mountain', origin:[-121.488,46.929], metres:76100,
    site:crystal, report:crystal+'/the-mountain/mountain-report-and-webcams',
    map:crystal+'/the-mountain/trail-maps', parks:crystal+'/the-mountain/trail-maps',
    camera:crystal+'/the-mountain/mountain-report-and-webcams', cameras:{},
    parking:crystal+'/-/media/Parking-Maps/Crystal/Crystal-winter-parking-app-map.png',
    meadow:'Discover Meadow', patrol:['Lucky Shot','Broadway','Queens'],
    presets:{mountain:view('Base',252,200,479,2.02),all:{name:'Resort',yaw:343},
      north:view('Northway',213,-436,2120,2.95),south:view('Campbell',263,-485,-558,2.9)},
    landmarks:[lodge('Base Area',1064,712),lodge('Summit House',-957,749),lodge('Campbell Basin Lodge',-1045,-562),
      area('Northway',-20,3002),area('Green Valley',-162,1207),area('Gold Hills',1502,191)],
  },
  'stevens-pass': {
    ...washington, name:'Stevens Pass', origin:[-121.089,47.736], metres:75000,
    site:stevens, report:stevens+'/the-mountain/mountain-conditions/lift-and-terrain-status.aspx',
    map:stevens+'/the-mountain/about-the-mountain/trail-maps.aspx', parks:stevens+'/the-mountain/about-the-mountain/trail-maps.aspx',
    parking:stevens+'/explore-the-resort/about-the-resort/getting-here-and-parking.aspx',
    meadow:'Easy Street', patrol:['Showcase','SkyLine','Gemini'],
    presets:{mountain:view('Front Side',194,-324,275,2.4),all:{name:'Resort',yaw:114},
      back:view('Mill Valley',313,785,-606,3.28)},
    landmarks:[lodge('Stevens Pass Base',-151,948),area('Brooks',-1324,222),area('Tye Mill',285,-490),
      area('Mill Valley',1468,-602),area('Seventh Heaven',-1110,-263)],
    cameras:cameras([['snowstake','Snow Stake','stevenspasssnowstake'],['courtyard','Courtyard','stevenspasscourtyard'],
      ['school','Ski School','stevenspassschool'],['jupiterexpress','Jupiter','stevenspassjupiter'],['skylineexpress','Skyline','stevenspassskyline']]),
  },
  snoqualmie: {
    ...washington, name:'The Summit at Snoqualmie', origin:[-121.418,47.419], metres:75400,
    site:summit, report:summit+'/mountain-report', map:summit+'/trail-maps', parks:summit+'/trail-maps',
    parking:summit+'/parking-guide', camera:summit+'/webcams',
    meadow:'Little Thunder', patrol:['Dodge Ridge','Holiday','East Peak','Sessel'],
    presets:{all:{name:'All',yaw:338},alpental:view('Alpental',231,-1310,2380,3.68),
      west:view('West',235,-214,170,4.3),mountain:view('Central',234,98,-1600,3.44),
      east:view('East',214,942,-3485,3.86)},
    landmarks:[lodge('Alpental Base',-676,2960),lodge('Summit West',126,631),lodge('Summit Central',417,-1146),
      lodge('Silver Fir Lodge',791,-2001),lodge('Summit East',1667,-3149),
      peak('Mt. Hyak',986,-3877,3745),area('Hidden Valley',551,-4205)],
    cameras:cameras([
      ['armstrongexpress', 'Alpental Base', 'NGuSbRSJyOJLLfafRPZsW8AR5KwumAsKQehw7Gwy'],
      ['alpentalmid', 'Alpental Mid-Mountain', '1YTKigZZMcTdoGQChDNXgUCOKbiPlb1IpAszCo7p'],
      ['edelweisschair', 'Alpental Top', 'a9V1ciODovvZjDVJ7ySHFMBhfRq5Z8Dhs4wYbBMw'],
      ['pacificcrestchair', 'Summit West Base', 'PZyoJBnQWsgYwwHoRAmjihHkxPi4lD8yZSOFkJZk'],
      ['silverfirexpress', 'Silver Fir Base', 'QOEw0n5iYoDuo29nGI2ROCZhB3nwB2KSF5jEPy99'],
      ['centralexpress', 'Summit Central Top', 'QmtJtO3Wu8E9ENHmhB7piw3WgETrtRAW18bz69ib'],
      ['centralbase', 'Summit Central Base', 'fd40qLVRwed5kxqpbDiphgPpYnRZRoEP9bCGBE20']
    ]),
  },
  'mt-baker': {
    ...washington, name:'Mt. Baker', origin:[-121.673,48.856], metres:73400,
    site:baker, report:baker+'/snow-report/', map:baker+'/the-mountain/trail-map/',
    parks:baker+'/the-mountain/trail-map/', parking:baker+'/getting-here/parking-travel-tips/',
    mapOnly:true, cameras:{}, patrol:[],
    presets:{mountain:view('Heather Meadows',171,-64,119,3.6),all:{name:'Resort',yaw:105},
      white:view('White Salmon',200,1146,-129,3.75)},
    landmarks:[lodge('Heather Meadows',-528,681),lodge('White Salmon',1390,648),lodge('Raven Hut',910,207),
      peak('Panorama Dome',-211,-202,5020),area('Shuksan Side',579,-816)],
  },
  mammoth: {
    name:'Mammoth Mountain', state:'California', origin:[-119.032,37.638], metres:88100, zone:'America/Los_Angeles',
    site:mammoth, report:mammoth+'/mountain-report', map:mammoth+'/winter-trail-map', parks:mammoth+'/winter-trail-map',
    camera:mammoth+'/mammoth-webcam', parking:'https://www.mammothmountain.com/discover-mammoth/getting-around/parking', roads:caltrans,
    meadow:'Apple Pie', patrol:['Broadway','Stump Alley','Sesame Street'],
    presets:{mountain:view('Main',190,300,380,2),all:{name:'Resort',yaw:216},
      canyon:view('Canyon',240,1950,300,3),eagle:view('Eagle',255,3000,-200,3)},
    landmarks:[lodge('Main Lodge',-520,1430),lodge('Canyon Lodge',2610,739),lodge('Eagle Lodge',3640,-160),
      peak('Mammoth Mountain',-108,-816,11053),town('The Village',4116,1336),lodge('McCoy Station',144,500)],
    cameras:cameras([['panoramalower','Main Lodge','Q1mIJCvtx-8'],['summit','Summit','awxz_oIlJE0'],
      ['schoolyardexpress17','Canyon Lodge','9--ZgYEZBhk'],['panoramaupper','McCoy Station','jFK8bVYad0M'],['village','The Village','MwHWDokyUhw']]),
  },
  'big-bear': {
    name:'Big Bear', state:'California', origin:[-116.890,34.228], metres:92000, zone:'America/Los_Angeles',
    site:bigBearSite, map:bigBearMap, parks:bigBearMap, report:bigBearSite+'/mountain-information',
    camera:bigBearSite+'/webcams', parking:bigBearSite+'/transportation/parking', roads:caltrans,
    meadow:'Bear Bottom Beginner Area', patrol:['Cruiser','Miracle Mile (Lower)','Inspiration','Easy Street'],
    presets:{mountain:view('Snow Summit',190,0,0,3.65),all:{name:'Both',yaw:104,fit:[[155,1999],[643,1986],[1900,1292]]},
      bear:view('Bear Mountain',181,2760,-906,3.6)},
    landmarks:[lodge('Snow Summit Base',90,860),lodge('Skyline Taphouse',-90,-765),
      lodge('Bear Mountain Base',2670,-13),area('Bear Bottom',380,755),
      area('Beginner Area',2810,-86),area('Goldmine Mountain',2181,-1676),
      peak('Bear Peak',3605,-1974,8805),town('Moonridge',1860,764),town('Big Bear Lake',-2180,1740),
      area('Summit shuttle area',122,926),area('Bear shuttle area',2680,69)],
    cameras:{
      ...bigBearCameras('snow-summit','Snow Summit',[
        ['snowsummitchair1', 'Base Area', 'PuHd0uQzzwr4J7jK90OdQ4pb8RkzONcnrcF6LKUD'],
        ['mile', 'Miracle Mile', '6voUqxnwy6czzHMjNExPov1rHCMR2cKvz8Hk5OlO'],
        ['deck', 'Slopeside Deck', 'bvSqCwu5muNnNKavjrONMrV6kVWRvcsi2sEN2SHV'],
        ['west', 'Westridge', 'QkEwge5ZJvR25YiLsWfbZlfb3lZvIdpYhE6d3oOs']]),
      ...bigBearCameras('bear-mountain','Bear Mountain',[
        ['bearmountainchair9', 'Base Area', 'r7wclUUoi5yQNSU1UOaqLOLBsFoIHq6r9cRj216e'],
        ['bearmountainchair8', 'Bear Peak', 'CGe2VBFnva0Xtz4cUkELesjftjTPM4nEJIByGTj7'],
        ['beginner', 'Beginner Area', 'RdgRi1B65dxntTAVheSuzfxyuMVx27oyhUC8ACuw'],
        ['scene', 'The Scene', 'fGUbAbUZbkh6VmHADXzMCNWhCyYY8UsDFMtb4iXY']]),
    },
  },
  steamboat: {
    name:'Steamboat', state:'Colorado', origin:[-106.77,40.45], metres:84800,
    site:steam, report:steam+'/mountain-report', map:steam+'/trail-maps', parks:steam+'/trail-maps',
    parking:'https://www.steamboat.com/plan-your-trip/getting-here/parking', camera:steam+'/live-cams', roads:cotrip,
    meadow:"Barrows' Bend", patrol:['Arc','BC Ski Way'],
    presets:{mountain:view('Gondola',102,-100,560,1.4),all:{name:'Resort',yaw:93},
      storm:view('Storm',119,1270,720,2.5),sun:view('Sunshine',33,1340,-900,2.6)},
    landmarks:[lodge('Steamboat Square',-2828,887),lodge('Thunderhead',-332,368),lodge('Four Points',1170,531),
      peak('Storm Peak',1711,254,10372),area('Sunshine',1211,-1681),town('Steamboat Springs',-5300,3900)],
    cameras:{},
  },
  'winter-park': {
    name:'Winter Park', state:'Colorado', origin:[-105.779,39.872], metres:85400,
    site:wp, report:wp+'/mountain-report', map:wp+'/mountain-information/maps', parks:wp+'/mountain-information/maps',
    parking:'https://www.winterparkresort.com/plan-your-trip/getting-here/resort-parking', camera:wp+'/mountain-cams', roads:cotrip,
    meadow:'Allan Phipps', patrol:['Bill Wilsons Way','Bobcat'],
    presets:{mountain:view('Winter Park',200,0,-440,1.45),all:{name:'Resort',yaw:202},
      jane:view('Mary Jane',213,1110,-970,2.3),bowl:view('Parsenn',237,460,-2380,3)},
    landmarks:[lodge('Winter Park Village',1360,1544),lodge('Mary Jane Base',1595,307),lodge('Lunch Rock',599,-1480),
      area('Parsenn Bowl',-246,-3077),area('Wild Spur',-1428,1787)],
    cameras:cameras([
      ['stake', 'Snow Stake', 'mXhcYGDptt4PPiSEJVwxPNmUZjj1CNAjSkrBdj3s'],
      ['gondola', 'West Portal', 'c909b9be0f94f0d/S-50783'],
      ['supergaugeexpress', 'Lunch Rock', 'FkuQtJjEJaLOpalZiTsiVrZUw5IG3fCjMS3Vcc8h'],
      ['explorerexpress', 'Snoasis', 'e6H5OSc0NDBQR7KCR0zZnKCV0qqX1YF1b8egwy8x'],
      ['hill', 'Tubing Hill', '8v334V7UDYwodQScLzh63Y6BaqoAQNmj5qhEjsjF']]),
  },
  killington: {
    name:'Killington', state:'Vermont', origin:[-72.798,43.619], metres:80700, zone:'America/New_York',
    site:killington, report:killington+'/lifts-and-trails-status', map:killington+'/winter-trail-map', parks:killington+'/winter-trail-map',
    parking:killington+'/transportation-parking-and-shuttles', camera:killington+'/webcams', roads:['New England 511','https://newengland511.org/'],
    meadow:'Learn-to-Ski & Snowboard Area', patrol:['Highlander','Idler'],
    presets:{mountain:view('K-1',218,-560,-540,1.8),all:{name:'Resort',yaw:226},
      bear:view('Bear',279,540,-1660,2.95),sky:view('Skyeship',251,1850,-510,2.2)},
    landmarks:[lodge('K-1 Lodge',-441,-134),lodge('Snowshed',172,691),lodge('Bear Mountain Lodge',1106,-1856),
      peak('Killington Peak',-1669,-1584,4241),area('Ramshead',-122,764),lodge('Skyeship Base',3325,-494)],
    cameras:{k1expressgondola:{name:'K-1 Lodge',video:'https://killington.roundshot.com/baselodge/#/',embed:true}},
  },
  'sun-peaks': {
    name:'Sun Peaks', state:'British Columbia', origin:[-119.89394,50.89107], metres:70220,
    site:sunPeaks, zone:'Etc/GMT+7', roads:['DriveBC','https://www.drivebc.ca/'],
    report:sunPeaks+'/ski-ride/weather-conditions-cams/lifts-trail-status',
    camera:sunPeaks+'/ski-ride/weather-conditions-cams/webcams', parking:sunPeaks+'/explore/getting-here-around/parking',
    map:sunPeaks+'/ski-ride/the-mountain/trail-maps-stats', parks:sunPeaks+'/ski-ride/the-mountain/terrain-parks',
    meadow:'Homesteader Lower', patrol:['Cruiser Lower','5 Mile Lower','Sundance Lower'],
    presets:{mountain:view('Village',344,-50,70,1.44),all:{name:'Resort',yaw:350},
      tod:view('Tod',315,-1270,590,2.46), west:view('West Bowl',12,-2200,790,2.8),
      sundance:view('Sundance',12,960,230,2.63),morrisey:view('Morrisey',209,1010,-1870,2.6),
      orient:view('Orient',28,1780,-470,3.8)},
    landmarks:[town('Sun Peaks Village',695,-787),lodge('Village Day Lodge',565,-738),area('Tod Mountain',-1810,1070),
      area('Mount Morrisey',630,-2630),area('Sundance',1000,1250),area('West Bowl',-2420,1070),area('Orient Ridge',2030,-10)],
    cameras:cameras([['sundanceexpress','Sundance',sunCam+'sundance.jpg'],['elevation','Elevation',sunCam+'ele_view_of_morrisey.jpg'],
      ['westbowlexpress','Top of the World',sunCam+'westbowl-totw.jpg'],['valley','Valley',sunCam+'Valley.jpg'],
      ['village','Village Day Lodge',sunCam+'Village%20Day%20Lodge%20Slopeside.jpg']]),
  },
  'big-white': {
    name:'Big White', state:'British Columbia', origin:[-118.94687,49.73746], metres:71945,
    site:bigWhite, zone:'Etc/GMT+7', roads:['DriveBC','https://www.drivebc.ca/'],
    report:bigWhite+'/grooming-report',camera:bigWhite+'/mountain-conditions/webcams',
    parking:bigWhite+'/explore/transport/driving-big-white-day-parking-free',
    map:bigWhite+'/explore/mountain-info/maps',parks:bigWhite+'/park-conditions',
    meadow:'Easy Street',patrol:['Highway 33','Sundance',"Serwa's"],
    presets:{mountain:view('Village',344,800,-990,1.89),all:{name:'Resort',yaw:352},
      gem:view('Gem Lake',92,-1200,800,2.48),cliff:view('Cliff',257,1200,480,3.8),
      forest:view('Black Forest',330,1980,-820,3),happy:view('Happy Valley',318,1750,-1970,4.6)},
    landmarks:[town('Big White Village',1510,-1750),lodge('Happy Valley Day Lodge',1900,-2210),
      area('Gem Lake',-2320,840),area('Black Forest',2240,-1390),area('The Cliff',1130,565)],
    cameras:cameras([['village','Village',whiteCam+'village_706.jpg'],['bulletexpressquad','Bullet Express',whiteCam+'bullet_714.jpg'],
      ['snowghostexpress6pack','Snow Ghost',whiteCam+'snowghost_707.jpg'],['gemlakeexpressquad','Gem Lake',whiteCam+'gemlake_761.jpg'],
      ['blackforestexpressquad','Black Forest',whiteCam+'blackforest_707.jpg'],['happyvalley','Happy Valley',whiteCam+'happyvalley_706.jpg']]),
  },
  'blue-mountain': {
    name:'Blue Mountain', state:'Ontario', origin:[-80.31776,44.4996], metres:79400,
    site:blueMountain, zone:'America/Toronto', roads:['Ontario 511','https://511on.ca/'],
    report:blueMountain+'/mountain/mountain-report', camera:blueMountain+'/mountain/webcams',
    parking:blueMountain+'/discover-blue/getting-here/parking',map:blueMountain+'/about-us/maps',parks:blueMountain+'/about-us/maps',
    meadow:'Easy Rider',patrol:['Happy Valley','Smart Alec','Cruiser'],
    presets:{mountain:view('Village',228,143,75,4.28),all:{name:'Resort',yaw:228},
      orchard:view('Orchard',231,740,-873,4.3),south:view('South',225,442,-476,4.9),
      valley:view('Valley',232,-270,430,4.6),north:view('North',220,-693,836,4.85)},
    landmarks:[town('Blue Mountain Village',427,363),area('Orchard',1167,-535),area('South Base',815,-110),
      area('Valley',16,705),area('North Base',-476,1142)],
    cameras:{silverbullet:{name:'Village',video:'https://www.skaping.com/blue-mountain/village',embed:true},
      top:{name:'Mountain Top',video:'https://www.skaping.com/blue-mountain/mountain-top',embed:true}},
  },
  'lake-louise': {
    ...internationalMap('https://www.skilouise.com/explore-winter/winter-ski-ride/lift-runs-parks-status/','America/Edmonton'),
    name:'Lake Louise', state:'Alberta', origin:[-116.13254,51.45554], metres:69366,
    camera:'https://www.skilouise.com/snow-conditions/',
    presets:{mountain:view('Front Side',42,-640,-218,2.13),all:{name:'Resort',yaw:47},
      bowls:view('Back Bowls',298,545,430,2.52),larch:view('Larch',150,1510,-1410,3.4),
      ridge:view('Richardson’s',353,1380,510,3.15)},
    landmarks:[area('Lake Louise Base',-1974,-1482),area('West Bowl',-1590,960),
      area('Larch',1146,-860),area('Paradise',1068,431),peak('Summit',-567,1252,8650)],
  },
  'banff-sunshine': {
    ...internationalMap('https://www.skibanff.com/the-mountain/mountain-report/lifts-trails-report','America/Edmonton'),
    name:'Banff Sunshine', state:'Alberta', origin:[-115.76911,51.09171], metres:69917,
    camera:'https://www.skibanff.com/webcams',
    map:'https://www.skibanff.com/the-mountain/lifts-terrain/trail-maps',
    presets:{mountain:view('Village',106,-310,-1450,2.48),all:{name:'Resort',yaw:178},
      goat:view('Goat’s Eye',88,495,375,2.55),divide:view('Divide',84,240,-2070,3.3),
      base:view('Gondola',186,-180,1230,2.35)},
    landmarks:[area('Sunshine Village',-890,-1383),area('Gondola Base',385,2582),
      area('Goat’s Eye',-235,468),area('Great Divide',-623,-2195)],
  },
  'tremblant': {
    ...internationalMap('https://www.tremblant.ca/mountain-village/mountain-report','America/Toronto'),
    name:'Mont Tremblant', state:'Québec', origin:[-74.55611,46.21647], metres:77026,
    presets:{mountain:view('Sud',72,-780,-155,2.24),all:{name:'Resort',yaw:78},
      nord:view('Nord',258,1350,816,2.35),soleil:view('Soleil',27,-332,-556,2.8),
      edge:view('Edge',262,875,1680,3.8)},
    landmarks:[town('Village',-2180,-415),area('Versant Nord',2543,856),
      area('Versant Soleil',-782,-1541),area('Edge',1369,1865),peak('Mont Tremblant',250,441,2871)],
  },
  'chamonix': {
    ...internationalMap('https://www.montblancnaturalresort.com/en/info-live','Europe/Paris'),
    name:'Chamonix', state:'France', origin:[6.84083,45.95676], metres:77390,
    camera:'https://www.montblancnaturalresort.com/en/webcam',
    presets:{mountain:view('Brévent',330,1120,-1960,1.94),all:{name:'Valley',yaw:42},
      flegere:view('Flégère',352,3350,255,1.97),montets:view('Grands Montets',158,7720,870,2.15),
      balme:view('Balme',27,8780,7340,1.69),houches:view('Les Houches',224,-6160,-7800,1.67)},
    landmarks:[town('Chamonix',2220,-3710),town('Les Houches',-3340,-7360),
      town('Argentière',7050,3090),town('Vallorcine',7150,8516),town('Le Tour',8246,5260),
      area('Flégère',3576,397),area('Grands Montets',7910,1320),peak('Le Brévent',-225,-2600,8284)],
  },
  'courchevel': {
    ...internationalMap('https://www.les3vallees.com/en','Europe/Paris'),
    name:'Les 3 Vallées', state:'France', origin:[6.58549,45.32908], metres:78262,
    presets:{mountain:view('Courchevel',194,3605,7876,1.05),all:{name:'Resort',yaw:180},
      meribel:view('Méribel',184,-1598,5872,1.72),valthorens:view('Val Thorens',100,1207,-4009,1.72),
      lesmenuires:view('Les Menuires',118,-2839,-159,1.72),orelle:view('Orelle',20,-1400,-9550,1.0),
      moriond:view('Moriond',175,5354,8386,2.1),tania:view('La Tania',164,1586,10056,2.35)},
    landmarks:[town('Courchevel 1850',3723,9518),area('Méribel',-1367,6863),
      area('Val Thorens',-751,-3733),area('Les Menuires',-3643,-733),
      area('Orelle',-3079,-13482),town('Le Praz',2642,11390),
      town('Moriond',5226,9778),town('La Tania',956,11385),
      town('Village 1550',4474,10282),peak('Saulire',1958,6036,8983)],
  },
  'paradiski': {
    ...internationalMap('https://paradiski.com/','Europe/Paris'),
    name:'Paradiski', state:'France', origin:[6.75226,45.53471], metres:77977,
    presets:{mountain:view('La Plagne',159,-5490,-3820,1.55),all:{name:'Resort',yaw:34},
      lesarcs:view('Les Arcs',130,2881,3460,1.72),vallandry:view('Vallandry',110,2064,2018,1.72),
      montalbert:view('Montalbert',155,-8337,-1306,1.72),villaroger:view('Villaroger',233,7677,5885,1.72)},
    landmarks:[area('La Plagne',-5896,-3313),area('Les Arcs',2097,4072),
      area('Vallandry',824,2421),area('Montalbert',-8977,-20),
      area('Villaroger',8748,6660)],
  },
  'ski-arlberg': {
    ...internationalMap('https://www.skiarlberg.at/','Europe/Vienna'),
    name:'Ski Arlberg', state:'Austria', origin:[10.18845,47.18304], metres:75660,
    presets:{mountain:view('St. Anton',288,4054,-5902,1.36),all:{name:'Resort',yaw:160},
      lech:view('Lech',111,-2274,2302,1.72),zurs:view('Zürs',144,-1064,-2700,1.72),
      warth:view('Warth',212,-1600,7600,1.72),stuben:view('Stuben',190,-868,-6295,1.72)},
    landmarks:[area('St. Anton',5638,-6097),area('Lech',-3474,2757),
      area('Zürs',-1808,-1659),area('Warth',-463,8323),
      area('Stuben',-597,-4968)],
  },
  'saalbach': {
    ...internationalMap('https://www.saalbach.com/','Europe/Vienna'),
    name:'Saalbach Skicircus', state:'Austria', origin:[12.64682,47.40696], metres:75340,
    presets:{mountain:view('Saalbach',318,-1800,-770,1.36),all:{name:'Resort',yaw:55},
      hinterglemm:view('Hinterglemm',330,-4146,-2390,1.72),leogang:view('Leogang',201,5185,2736,1.72),
      fieberbrunn:view('Fieberbrunn',205,-7712,5945,1.72)},
    landmarks:[area('Saalbach',-818,-1545),area('Hinterglemm',-3770,-3047),
      area('Leogang',5425,3586),area('Fieberbrunn',-7209,6694)],
  },
  'skiwelt': {
    ...internationalMap('https://www.skiwelt.at/','Europe/Vienna'),
    name:'SkiWelt', state:'Austria', origin:[12.24689,47.45808], metres:75267,
    presets:{mountain:view('Ellmau',218,2502,4500,1.36),all:{name:'Resort',yaw:177},
      scheffau:view('Scheffau',181,-43,4842,1.72),brixen:view('Brixen',179,-198,-3112,1.72),
      westendorf:view('Westendorf',73,-917,-4557,1.72)},
    landmarks:[area('Ellmau',3480,5526),area('Scheffau',0,6837),
      area('Brixen',-223,-1013),area('Westendorf',-2257,-4984)],
  },
  'ischgl': {
    ...internationalMap('https://www.ischgl.com/','Europe/Vienna'),
    name:'Ischgl – Samnaun', state:'Austria', origin:[10.32149,46.96758], metres:75966,
    presets:{mountain:view('Ischgl',141,-588,3483,1.36),all:{name:'Resort',yaw:204},
      samnaun:view('Samnaun',343,3628,-457,1.72),gampen:view('Gampen',112,-1679,-1708,1.72)},
    landmarks:[area('Ischgl',-2050,5009),area('Samnaun',4044,-1797),
      area('Gampen',-3041,-1172)],
  },
  'campiglio': {
    ...internationalMap('https://www.campigliodolomiti.it/en','Europe/Rome'),
    name:'Madonna di Campiglio', state:'Italy', origin:[10.83409,46.24115], metres:76992,
    presets:{mountain:view('Campiglio',186,-260,-960,1.39),all:{name:'Resort',yaw:185},
      pinzolo:view('Pinzolo',45,-3400,-7050,1.35),folgarida:view('Folgarida',195,1525,5989,1.72),
      daolasa:view('Daolasa',178,190,7500,1.72)},
    landmarks:[area('Campiglio',-634,-1203),area('Pinzolo',-5265,-8621),
      area('Folgarida',1910,6903),area('Daolasa',163,8665)],
  },
  'verbier': {
    name:"Verbier · 4 Vallées", state:'Switzerland', origin:[7.28813,46.11995], metres:77162,
    ...internationalMap('https://verbier4vallees.ch/en','Europe/Zurich'),
    presets:{mountain:view("Verbier",98,-2880,-3130,1.44),
      all:{name:'Resort',yaw:180},
      view1:view("Nendaz",197,-113,5511,1.8),
      view2:view("Veysonnaz",133,5248,7430,1.8),
      view3:view("La Tzoumaz",204,-4859,1373,1.8),
      view4:view("Siviez",288,1202,2006,1.8),
      view5:view("Bruson",215,-6476,-5748,1.8)},
    landmarks:[area("Verbier",-4208,-2924),
      area("Nendaz",235,6649),
      area("Veysonnaz",4233,8393),
      area("La Tzoumaz",-4245,2761),
      area("Siviez",2132,1705),
      area("Bruson",-7078,-6614),
      peak('Mont Fort',2332,-4430)],
  },
  'tignes': {
    name:"Tignes – Val d’Isère", state:'France', origin:[6.96494,45.45942], metres:78081,
    ...internationalMap('https://en.tignes.net/skiing/ski-area','Europe/Paris'),
    presets:{mountain:view("Tignes",145,-3954,192,1.44),
      all:{name:'Resort',yaw:90},
      view1:view("Val d’Isère",142,1705,-2327,1.8),
      view2:view("Val Claret",190,-5470,-2604,1.8),
      view3:view("La Daille",255,-1000,-88,1.8),
      view4:view("Le Fornet",151,3909,-1490,1.8)},
    landmarks:[area("Tignes",-4506,979),
      area("Val d’Isère",977,-1394),
      area("Val Claret",-5157,-828),
      area("La Daille",-87,149),
      area("Le Fornet",3641,-1006),
      peak('Grande Motte',-7057,-5090)],
  },
  'stowe': {
    name:"Stowe", state:'Vermont', origin:[-72.79027,44.53083], metres:79357,
    site:'https://www.stowe.com', zone:'America/New_York', roads:['New England 511','https://newengland511.org/'],
    cameras:cameras([['village','Stowe','stowevillage2'],['stake','Snow stake','stowesnowstake'],
      ['sunnysprucequad','Spruce Peak Village','stowevillage'],['mansfieldgondola','Gondola','stowemidwaybasestation']]),
    presets:{mountain:view("Mansfield",289,-989,446,2.9),
      all:{name:'Resort',yaw:180},
      view1:view("Spruce Peak",353,641,709,2.9)},
    landmarks:[area("Mansfield",218,37),
      area("Spruce Peak",719,66),
      lodge('Spruce Peak Village',755,12),
      area('Toll House',1816,-2231)],
  },
  'kitzbuhel': {
    name:"Kitzbühel", state:'Austria', origin:[12.38277,47.37911], metres:75380,
    ...internationalMap('https://www.kitzski.at/','Europe/Vienna'),
    presets:{mountain:view("Hahnenkamm",215,-227,6081,1.44),
      all:{name:'Resort',yaw:180},
      view1:view("Fleckalm",155,-2617,5860,1.8),
      view2:view("Horn",33,1465,8741,1.8),
      view3:view("Jochberg",246,909,-762,1.8),
      view4:view("Panoramabahn",293,819,-8360,1.8)},
    landmarks:[area("Hahnenkamm",497,7121),
      area("Fleckalm",-3595,7914),
      area("Horn",910,7892),
      area("Jochberg",1571,-474),
      area("Panoramabahn",1906,-8816),
      peak('Kitzbüheler Horn',3504,10666)],
  },
  'rusutsu': {
    name:"Rusutsu", state:'Japan', origin:[140.9147,42.73133], metres:81769,
    ...internationalMap('https://rusutsu.com/en/','Asia/Tokyo'),
    presets:{mountain:view("East Mountain",148,-705,1214,2.1),
      all:{name:'Resort',yaw:180},
      view1:view("West Mountain",285,-1804,2141,2.1),
      view2:view("Isola",189,898,-1044,2.1)},
    landmarks:[area("East Mountain",-1191,2005),
      area("West Mountain",-1237,1988),
      area("Isola",719,-2230),
      peak('West summit',-2231,2256)],
  },
  'portes-du-soleil': {
    name:"Portes du Soleil", state:'France', origin:[6.72145,46.21886], metres:77023,
    ...internationalMap('https://www.portesdusoleil.com/','Europe/Paris'),
    presets:{mountain:view("Morzine",212,-1907,-4976,1.44),
      all:{name:'Resort',yaw:90},
      view1:view("Avoriaz",97,4200,-3060,1.8),
      view2:view("Les Gets",123,-2965,-7640,1.8),
      view3:view("Champéry",271,10416,-4858,1.8),
      view4:view("Châtel",85,9966,5367,1.8),
      view5:view("Morgins",169,10666,1242,1.8)},
    landmarks:[area("Morzine",-1503,-4326),
      area("Avoriaz",4111,-3493),
      area("Les Gets",-4095,-6894),
      area("Champéry",11535,-4873),
      area("Châtel",9316,5312),
      area("Morgins",10527,1980)],
  },
  'st-moritz': {
    name:"St. Moritz", state:'Switzerland', origin:[9.89598,46.47452], metres:76664,
    ...internationalMap('https://www.engadin.ch/en/','Europe/Zurich'),
    presets:{mountain:view("Corviglia",327,-5292,1675,1.44),
      all:{name:'Resort',yaw:90},
      view1:view("Corvatsch",163,-5863,-3601,1.8),
      view2:view("Celerina",281,-4521,4503,1.8),
      view3:view("Diavolezza",204,5918,-5534,1.8),
      view4:view("Lagalb",110,8760,-4625,1.8)},
    landmarks:[area("Corviglia",-4854,1001),
      area("Corvatsch",-6298,-2189),
      area("Celerina",-3304,4257),
      area("Diavolezza",6706,-3724),
      area("Lagalb",7574,-4192),
      peak('Piz Nair',-8300,3430),
      town('St. Moritz',-4398,2555)],
  },
  'hakuba': {
    name:"Hakuba Valley", state:'Japan', origin:[137.84102,36.67266], metres:89285,
    ...internationalMap('https://www.hakubavalley.com/en/','Asia/Tokyo'),
    presets:{mountain:view("Happo-One",256,-1435,2965,2.25),
      all:{name:'Valley',yaw:180},
      view1:view("Goryu",269,-1581,-1008,2.25),
      view2:view("Hakuba 47",228,-1750,810,2.25),
      view3:view("Iwatake",308,641,5645,2.25),
      view4:view("Tsugaike",296,625,9550,2.25),
      view5:view("Norikura",300,2671,10629,2.25),
      view6:view("Cortina",304,3631,11866,2.25),
      view7:view("Sanosaka",207,-172,-5418,2.25),
      view8:view("Kashimayari",277,-738,-8617,2.25),
      view9:view("Jiigatake",294,-3835,-12534,2.25)},
    landmarks:[area("Happo-One",-357,3239),
      area("Goryu",-540,-998),
      area("Hakuba 47",-1187,1321),
      area("Iwatake",1572,4930),
      area("Tsugaike",2663,8547),
      area("Norikura",3204,10321),
      area("Cortina",4137,11525),
      area("Sanosaka",70,-4938),
      area("Kashimayari",-247,-8677),
      area("Jiigatake",-3407,-12726)],
  },
  'grandvalira': {
    name:"Grandvalira", state:'Andorra', origin:[1.66086,42.54854], metres:82010,
    ...internationalMap('https://www.grandvalira.com/en','Europe/Andorra'),
    presets:{mountain:view("Soldeu",193,441,2310,1.44),
      all:{name:'Resort',yaw:90},
      view1:view("El Tarter",193,-1362,2702,1.8),
      view2:view("Pas de la Casa",216,5324,-1648,1.8),
      view3:view("Canillo",132,-4187,1295,1.8),
      view4:view("Encamp",82,-3980,-1184,1.8)},
    landmarks:[area("Soldeu",616,3062),
      area("El Tarter",-1212,3328),
      area("Pas de la Casa",5913,-848),
      area("Canillo",-4872,1919),
      area("Encamp",-6009,-1453)],
  },
  'solden': {
    name:"Sölden", state:'Austria', origin:[10.96487,46.94782], metres:75994,
    ...internationalMap('https://www.soelden.com/en','Europe/Vienna'),
    presets:{mountain:view("Giggijoch",277,1913,2916,1.7),
      all:{name:'Resort',yaw:180},
      view1:view("Gaislachkogl",238,2457,780,1.7),
      view2:view("Tiefenbach",263,-2664,-2911,1.7),
      view3:view("Rettenbach",216,-2833,-1170,1.7)},
    landmarks:[area("Giggijoch",3329,2741),
      area("Gaislachkogl",3385,1352),
      area("Tiefenbach",-1527,-2762),
      area("Rettenbach",-2530,-753),
      peak('Gaislachkogl summit',177,-594)],
  },
  'val-gardena': {
    name:"Val Gardena · Sella Ronda", state:'Italy', origin:[11.76216,46.52103], metres:76598,
    ...internationalMap('https://www.dolomitisuperski.com/en/','Europe/Rome'),
    presets:{mountain:view("Sella Ronda",180,3300,-600,0.49),
      all:{name:'Resort',yaw:90},
      selva:view('Selva',175,100,2620,1.6),
      view1:view("Corvara",195,7991,1679,1.8),
      view2:view("Arabba",193,8281,-4256,1.8),
      view3:view("Canazei",54,1551,-4752,1.8),
      view4:view("Colfosco",352,6872,4016,1.8),
      view5:view("La Villa",167,10859,5675,1.8),
      view6:view("Campitello",8,-984,-3815,1.8),
      view7:view("Ortisei",55,-5487,6989,1.8),
      view8:view("Santa Cristina",149,-2001,3134,1.8),
      view9:view("Alpe di Siusi",149,-10000,3800,1.25),
      view10:view("Marmolada",308,10809,-9920,1.8)},
    landmarks:[area("Selva",-32,3585),
      area("Corvara",8376,3078),
      area("Arabba",8601,-2844),
      area("Canazei",967,-5182),
      area("Colfosco",6978,3241),
      area("La Villa",10640,6654),
      area("Campitello",-1184,-5168),
      area("Ortisei",-6671,6151),
      area("Santa Cristina",-2509,3997),
      area("Alpe di Siusi",-10000,3800),
      area("Marmolada",11383,-10367),
      peak('Punta Rocca',7677,-9704),
      area('Alta Badia',9900,5070),
      area('Val di Fassa',665,-4550),
      area('Sella',4550,-460)],
  },
  zermatt: {
    ...internationalMap('https://www.matterhornparadise.ch/en/information/lifts-and-pistes','Europe/Zurich'),
    name:'Zermatt', state:'Switzerland', origin:[7.683,45.976], metres:77400, meadow:'14 Baby Cretaz',
    presets:{mountain:view('Zermatt',195,4600,1500,.89),all:{name:'Resort',yaw:172},
      sun:view('Sunnegga',132,7530,3640,1.6),italy:view('Cervinia',32,-1770,-4860,1.16)},
    landmarks:[town('Zermatt',4618,4500),area('Sunnegga',6727,4595),town('Breuil-Cervinia',-3820,-4650),
      peak('Matterhorn',-1892,33,14692),peak('Klein Matterhorn',3572,-4196,12740),area('Trockener Steg',2969,-494)],
  },
  cortina: {
    ...internationalMap('https://www.dolomitisuperski.com/en/areas/cortina-d-ampezzo','Europe/Rome'),
    name:'Cortina d’Ampezzo', state:'Italy', origin:[12.12,46.536], metres:76700, meadow:'Campo scuola',
    presets:{mountain:view('Tofana',265,-1300,750,1.6),all:{name:'Resort',yaw:188},
      east:view('Faloria',80,4000,1000,1.6),west:view('5 Torri',198,-6150,-3100,1.6)},
    landmarks:[town('Cortina d’Ampezzo',1300,240),area('Socrepes',74,-90),area('Rio Gere',5321,1752),
      area('Cinque Torri',-5636,-3082),area('Faloria',4040,-376),area('Ra Valles',-2672,1326)],
  },
  niseko: {
    ...internationalMap('https://www.niseko.ne.jp/en/niseko-lift-status/','Asia/Tokyo'),
    name:'Niseko United', state:'Japan', origin:[140.669,42.858], metres:81700, meadow:'Alpen',
    presets:{mountain:view('Hirafu',293,900,1070,1.45),all:{name:'Resort',yaw:324},
      west:view('Annupuri',20,-1170,0,2.2),north:view('Hanazono',231,1250,2610,2.3)},
    landmarks:[town('Grand Hirafu',2350,383),town('Niseko Village',1242,-1227),town('Hanazono',2484,3725),
      area('Annupuri',-1719,-1156),peak('Niseko Annupuri',-893,1940,4291)],
  },
  'valle-nevado': {
    ...internationalMap('https://www.vallenevado.com/en/mountain-report/','America/Santiago'),
    name:'Valle Nevado', state:'Chile', origin:[-70.247,-33.34], metres:93100, meadow:'Camino Bajo',
    presets:{mountain:view('Andes',7,-40,300,1.95),all:{name:'Resort',yaw:0},high:view('Tres Puntas',47,680,1510,3.25)},
    landmarks:[lodge('Valle Nevado',-501,-1766),lodge('Bajo Cero',-470,-783),area('Prado',-781,-1752),
      area('Tres Puntas',1415,2129),area('Valle del Inca',-747,1866)],
  },
  'yellowstone-club': {
    name:'Yellowstone Club', state:'Montana', origin:[-111.429,45.238], metres:78500, mapOnly:true,
    site:club, report:club, parks:club, map:club, parking:club, camera:club, roads:mdt,
    meadow:'Lazy Bear', patrol:[],
    presets:{mountain:view('Pioneer',253,-200,170,1.95),all:{name:'Resort',yaw:174},
      south:view('Eglise',168,590,-2000,2.9),north:view('Andesite',8,1350,2210,2.8)},
    landmarks:[lodge('Village',1370,360),area('Lake',-1705,1430),area('Eglise',890,-2132),
      peak('Pioneer Mountain',-1690,-680),area('Andesite Ridge',1273,2548),area('Great Bear',60,-3340)],
    cameras:{},
  },
  brighton: {
    name:'Brighton', state:'Utah', origin:[-111.580,40.594], metres:84700,
    site:brighton, report:brighton+'/conditions', camera:brighton+'/conditions', parking:brighton+'/parking',
    map:brighton+'/trail-maps',parks:brighton+'/terrain-parks',roads:udot,meadow:'Explorer Main',patrol:['Lower Majestic','Scout'],
    presets:{mountain:view('Crest',155,-25,-180,3.78),all:{name:'Resort',yaw:170},
      west:view('Milly',233,-944,285,5.1),east:view('Western',110,742,155,3.92)},
    landmarks:[lodge('Brighton Center',-337,480),lodge('Milly Chalet',-533,637),lodge('Majestic Base',-270,405),
      area('Crest',343,-1137),area('Great Western',1557,-155),area('Snake Creek',868,-1187)],
    cameras:cameras([['stake','Snow Stake','27MpP4lUHLU'],['molly','Molly Green’s','uZ24vqOWEkQ'],
      ['crest6','Top of Crest 6','Zv8HYwaXjBg'],['majestic','Majestic Base','Y4jUF38n3gM'],
      ['explorer','Explorer','vMwQRjlfqtA'],['millyexpress','Milly Base','N-d3MuOagLg']]),
  },
  solitude: {
    name:'Solitude', state:'Utah', origin:[-111.604,40.613], metres:84700,
    site:solitude,report:solitude+'conditions-and-maps',camera:solitude+'webcams',map:solitude+'conditions-and-maps',
    parks:solitude+'conditions-and-maps',parking:'https://www.solitudemountain.com/discover-solitude/getting-here-parking',roads:udot,meadow:'Easy Street',patrol:['Same Street','Little Dollie'],
    presets:{mountain:view('Moonbeam',207,142,396,3.6),all:{name:'Resort',yaw:195},
      apex:view('Apex',202,620,192,5.45),summit:view('Summit',210,11,-1030,4.8)},
    landmarks:[lodge('Moonbeam Lodge',465,1260),lodge('Solitude Village',924,757),lodge('Roundhouse',-6,542),
      area('Eagle Ridge',-402,256),area('Summit',-207,-1569),area('Honeycomb Canyon',-749,-572)],
    cameras:cameras([['honeycomb','Honeycomb Canyon','ta-4QZbfMXc'],['powderhornii','Powderhorn','xNER0JHrqLg'],
      ['sunshine','Sunshine Bowl','Lnznapxh2xM'],['stake','Snow Stake','lkEM6EC8NVA'],['parking','Moonbeam Parking','k5Lg7GsnMRs'],
      ['moonbeamexpress','Moonbeam Express','NSiItCGabfo']]),
  },
  'copper-mountain': {
    name:'Copper Mountain', state:'Colorado',origin:[-106.162,39.479],metres:86000,
    site:copper,report:copper+'trail-lift-info/winter-trail-report/',camera:copper+'webcams/',map:copper+'trail-lift-info/winter-trail-report/',
    parks:copper+'trail-lift-info/winter-trail-report/',parking:'https://www.coppercolorado.com/',roads:cotrip,
    meadow:'Green Acres',patrol:['Carefree (L)','Green Acres','Main Vein'],
    presets:{mountain:view('Center',178,304,936,2.76),all:{name:'Resort',yaw:180},
      east:view('East',193,1370,774,3.5),bowl:view('Bowl',8,-330,-1688,3.55)},
    landmarks:[lodge('Center Village',433,2321),lodge('East Village',1416,2263),lodge('West Village',-228,2332),
      area('Copper Bowl',-574,-1660),area('Tucker Mountain',-815,-2522),area('Union Peak',-1160,-1180)],
    cameras:cameras([['stake','Snow Stake','https://img.hdrelay.com/frames/fb469125-f1f3-459f-aeb4-98cb674e395f/default/last.jpg'],
      ['prairie','Prairie','https://img.hdrelay.com/frames/671bcfb507697ecebbaffc13/default/last.jpg']]),
  },
  'arapahoe-basin': {
    name:'Arapahoe Basin',state:'Colorado',origin:[-105.875,39.629],metres:85800,
    site:abasin,report:abasin+'snow-report/',camera:abasin+'mountain-cams/',map:abasin+'trail-maps/',parks:abasin+'trail-maps/',
    parking:abasin+'parking/',roads:cotrip,meadow:'Molly Hogan',patrol:['Wrangler','Sundance'],
    presets:{mountain:view('Front Side',183,208,495,3.66),all:{name:'Resort',yaw:185},
      beavers:view('Beavers',137,-715,-210,5.1),zuma:view('Zuma',18,-296,-1189,4.55)},
    landmarks:[lodge('Base Area',173,1440),lodge('Black Mountain Lodge',404,527),lodge('Steilhang Hut',666,511),
      area('Montezuma Bowl',-302,-1167),area('The Beavers',-746,-217),area('Pallavicini',-80,377)],
    cameras:cameras([['blackmountainexpresslift','Base Area',abasinCam+'1001m.jpg'],['zumalift','Montezuma Bowl',abasinCam+'5.jpg']]),
  },

  breckenridge: {
    name:'Breckenridge', state:'Colorado', origin:[-106.080,39.477], metres:86000,
    site:'https://www.breckenridge.com', parks:'https://www.breckenridge.com/the-mountain/about-the-mountain/trail-map.aspx',
    roads:['COtrip','https://www.cotrip.org/'], meadow:'Silverthorne', patrol:['Springmeier','Monte Cristo','Bonanza'],
    presets:{
      mountain:view('Peak 8',264,520,-115,2.20), all:{name:'Resort',yaw:270},
      north:view('6 & 7',275,-840,1160,2.63), south:view('9 & 10',242,969,-1345,2.58),
    },
    landmarks:[lodge('Peak 8 Base',1126,452),lodge('Peak 7 Base',1072,978),lodge('Beaver Run',2466,-415),
      lodge('The Village',2776,-98),lodge('TenMile Station',1758,-1530),lodge('Vista Haus',-445,-765),
      peak('Peak 6',-2701,1856),peak('Peak 8',-1949,-476),peak('Peak 9',-2175,-2808),peak('Peak 10',-1964,-3741),
      town('Breckenridge',3040,459),town('Gondola Plaza',2783,983)],
    cameras:cameras([
      ['beaverrunsuperchair','Peak 9','breckenridge10'],['coloradosuperchair','Peak 8 from Peak 9','breckenridge9'],
      ['independencesuperchair','Peak 7','breckenridge7'],
    ]),
  },
  keystone: {
    name:'Keystone', state:'Colorado', origin:[-105.957,39.581], metres:85900,
    site:'https://www.keystoneresort.com', parks:'https://www.keystoneresort.com/the-mountain/about-the-mountain/trail-map.aspx',
    roads:['COtrip','https://www.cotrip.org/'], meadow:'Schoolmarm', patrol:['Spring Dipper','River Run','Ten Mile'],
    presets:{
      mountain:view('Dercum',178,896,1340,2.91), all:{name:'Resort',yaw:164},
      bergman:view('Bergman',115,2310,-2050,2.93), outback:view('Outback',96,2620,-3690,3.1),
    },
    landmarks:[lodge('River Run Village',1330,2920),lodge('Mountain House',241,2650),lodge('Summit House',1325,-155),
      lodge('Outpost',2080,-2340),peak('Dercum Mountain',1386,-152),peak('North Peak',1856,-2419),
      peak('The Outback',3281,-3998),area('Bergman Bowl',3062,-2068),town('Lakeside Village',-647,2870)],
    cameras:cameras([
      ['summitexpress','Dercum Mountain','keystonedercum'],['outpostgondola','North Peak View','keystonenorthpeak'],
      ['bergmanexpress','Bergman','keystonebergman'],['riverrungondola','River Run','keystoneriverrun'],
      ['lakeside','Lakeside Village','keystonelakeside'],
    ]),
  },
  heavenly: {
    name:'Heavenly', state:'California', origin:[-119.916,38.936], metres:86700,
    site:'https://www.skiheavenly.com', parking:'https://www.skiheavenly.com/explore-the-resort/about-the-resort/getting-here-and-parking.aspx',
    parks:'https://www.skiheavenly.com/the-mountain/about-the-mountain/safety/terrain-parks.aspx',
    roads:['Caltrans','https://quickmap.dot.ca.gov/'], meadow:"Maggie's", patrol:['Ridge Run Upper','Boulder Bowl','Comet'],
    presets:{
      mountain:view('California',146,-670,-318,2.23), all:{name:'Resort',yaw:163},
      nevada:view('Nevada',207,1608,800,2.02), tamarack:view('Gondola',129,-795,967,2.67),
    },
    landmarks:[lodge('California Lodge',-2051,53),lodge('Tamarack Lodge',559,-79),lodge('East Peak Lodge',1620,550),
      lodge('Boulder Lodge',2277,3334),lodge('Stagecoach Lodge',2564,2791),peak('Monument Peak',1588,-1447),
      peak('East Peak',751,719),town('Heavenly Village',-2355,2410),town('Stateline',-1920,2830)],
    cameras:cameras([
      ['dipper','Top of Dipper','heavenlydipper'],['gondola','Gondola Midstation','heavenlymidstation'],
      ['thetram','Top of Tram','heavenlytram'],['comet','East Peak','heavenlyeastpeak'],
    ]),
  },
  'brian-head': {
    name:'Brian Head', state:'Utah', origin:[-112.847,37.692], metres:88200,
    report:brianHead+'weather-conditions-webcams/', camera:brianHead+'weather-conditions-webcams/webcams/',
    parking:brianHead+'getting-here/', map:brianHead+'trail-map/', parks:brianHead+'terrain-parks/',
    meadow:'Navajo', patrol:['Bear Paw','Kodachrome','Heavenly Daze'],
    presets:{
      mountain:view('Giant Steps',154,750,-410,4.53), all:{name:'Resort',yaw:129},
      navajo:view('Navajo',211,-780,401,5.25), wildflower:view('Wildflower',255,-939,-268,6.35),
    },
    landmarks:[lodge('Navajo Lodge',-273,1167),lodge('Summit Patrol',1032,-957),lodge('Giant Steps Lodge',-83,134),
      peak('Brian Head Peak',1397,-1195,11307),peak('Navajo Peak',-1644,-651,10575),area('Ski Bridge',-476,-419)],
    cameras:cameras([
      ['giantstepsexpress','Giant Steps Base','bcca39a1-43c0-477f-9389-5b039c797c5d'],
      ['navajoexpress','Navajo Express Base','6eb6815f-7f56-40cf-b38f-4ec985956b43'],
      ['summit','Giant Steps Summit','1fbebe18-f211-4fec-a185-0024cbc0838c'],
      ['stake','Snow Stake','66e069aee2c05fceb65b6688'],
    ]),
  },
  alta: {
    name:'Alta', state:'Utah', origin:[-111.625,40.578], metres:84700,
    report:alta+'lift-terrain-status', camera:alta+'weather#mountain-cams', parking:alta+'getting-here/parking-info',
    map:alta+'plan-your-trip#maps', parks:alta+'plan-your-trip#maps',
    meadow:'Crooked Mile', patrol:['Mambo','Corkscrew','Home Run'],
    presets:{
      mountain:view('Collins',178,-684,170,2.88), all:{name:'Resort',yaw:180},
      albion:view('Albion',158,418,578,3.36), supreme:view('Supreme',125,1167,-220,3.6),
    },
    landmarks:[lodge('Wildcat Base',-1110,1137),lodge('Albion Base',-311,1355),lodge('Alf’s Restaurant',421,180),
      lodge('Watson Shelter',-1100,380),peak('Mount Baldy',-1134,-1117,11068),
      peak('Sugarloaf Peak',7,-1351,11051),peak('Devil’s Castle',1015,-1409,10920),
      area('Supreme Bowl',1400,-365)],
    cameras:cameras([
      ['sunnyside','Albion Basin','https://app.prismcam.com/public/helpers/realtime_preview.php?c=65&s=720'],
      ['collins','Mount Baldy','https://app.prismcam.com/public/helpers/realtime_preview.php?c=88&s=720'],
      ['stake','Collins Snow Stake',altaCam+'Collins_Snow_Stake.jpg'],
      ['wildcat','High Rustler',altaCam+'Highrustler.jpg'],['sugarloaf','Sugarloaf Peak',altaCam+'sugar_peak.jpg'],
      ['greeley','East Greeley',altaCam+'Greeley.jpg'],['superior','Mount Superior',altaCam+'Superior.jpg'],
      ['valley','Salt Lake Valley',altaCam+'collins_dtc.jpg'],
    ]),
  },
  palisades: {
    name:'Palisades Tahoe', state:'California', origin:[-120.247,39.177], metres:86300,
    report:palisades+'mountain-report', camera:palisades+'webcams', parking:palisades+'parking-and-road-conditions',
    map:palisades+'trail-maps', parks:'https://www.palisadestahoe.com/footer/safety/terrain-parks',
    roads:['Caltrans','https://quickmap.dot.ca.gov/'], meadow:'Shooting Star', patrol:['Mountain Run','Gold Coast','Alpine Bowl'],
    presets:{
      mountain:view('Palisades',253,-695,1440,2.43), all:{name:'Both',yaw:235},
      alpine:view('Alpine',190,693,-2375,1.93), granite:view('Granite',170,-2300,2200,3.4),
    },
    landmarks:[lodge('Olympic Valley',1030,2170),lodge('High Camp',-1222,2042),lodge('Alpine Lodge',725,-1430),
      lodge('Gold Coast',-1540,1340),peak('Granite Chief',-3450,2359,9006),peak('KT-22',414,681,8070),
      peak('Ward Peak',82,-3180,8637),peak('Scott Peak',1678,-1910,8289),peak('Emigrant Peak',-2511,1712,8774)],
    cameras:cameras([
      ['funitel','Palisades Base','EMB_ZIGI00000147'],['aerialtram','High Camp','EMB_EIFC0000015B'],
      ['siberiaexpress','Siberia','EMB_OBCE00000ECB'],['fareastexpress','Far East','EMB_EMST000001C4'],
      ['summitexpress','Alpine Peak','EMB_VPAY0000014C'],['race','Alpine Race','EMB_KIYV000003C2'],
      ['chalet','Alpine Chalet','EMB_FPOI000010AB'],
    ]),
  },
  telluride: {
    name:'Telluride', state:'Colorado', origin:[-107.845,37.914], metres:87900,
    report:telluride+'snow-report/', camera:telluride+'webcams/', parking:telluride+'travel/#Parking',
    map:telluride+'mountain/#TRAIL%20MAPS', parks:telluride+'mountain/#TRAIL%20MAPS',
    roads:['COtrip','https://www.cotrip.org/'], meadow:'Meadows – North', patrol:['Village Bypass','Misty Maiden – Upper','Double Cabin (Lower)'],
    presets:{
      mountain:view('Village',164,500,865,1.77), all:{name:'Resort',yaw:173},
      town:view('Town',204,1940,1510,2.85), gold:view('Gold Hill',150,1120,-1360,2.38),
    },
    landmarks:[lodge('Mountain Village',-45,2462),lodge('Gorrono Ranch',495,1590),lodge('San Sophia',1054,1923),
      lodge('Telluride',2728,2447),lodge('Big Billie’s',-999,2820),peak('Gold Hill',1969,-1650,12515),
      peak('Bald Mountain',-153,-1930),area('Revelation Bowl',2160,-1400),area('Prospect Bowl',468,-1640)],
    cameras:cameras([
      ['villageexpress','Mountain Village','https://g1.ipcamlive.com/player/snapshot.php?alias=plazacam'],
      ['plungelift','See Forever','https://g1.ipcamlive.com/player/snapshot.php?alias=jointpoint'],
      ['stake','Pow Cam','powcam'],
    ]),
  },
  snowbird: {
    name:'Snowbird', state:'Utah', origin:[-111.651,40.569], metres:84700,
    report:snowbird+'mountain-report/lift-trail-report/', camera:snowbird+'webcams/view-all-webcams/',
    parking:snowbird+'parking/parking-overview/', map:snowbird+'maps/winter-trail-map/', parks:snowbird+'maps/winter-trail-map/',
    meadow:'Chickadee', patrol:['Rothman Way','Middle Emma','Lower Bassackwards'],
    presets:{
      mountain:view('Tram',165,-112,267,2.45), all:{name:'Resort',yaw:158},
      gad:view('Gad',151,-963,136,3.12), mineral:view('Mineral',328,1060,-1320,3.25),
    },
    landmarks:[lodge('Snowbird Center',-453,1333),lodge('Creekside',-1380,1010),lodge('Mid-Gad',-575,-10),
      peak('Hidden Peak',490,-882,11000),area('Mineral Basin',1100,-1450),area('Peruvian Gulch',328,340),area('Gad Valley',-904,335)],
    cameras:cameras([
      ['aerialtram','Tram Bullpen',birdCam+'61b2490be101c00b9c48374f'],
      ['peruvian','Peruvian Gulch',birdCam+'544432bd-3910-4888-aa9f-14b6f51a7eb5'],
      ['mineralbasin','Mineral Basin',birdCam+'5780754f-8da1-4223-ab8a-6755d84cbc10'],
      ['littlecloud','Little Cloud',birdCam+'db2a69c5-66e9-4c48-a713-919eaf191fc1'],
      ['peak','Hidden Peak','https://backend.roundshot.com/cams/44cfff4ff2a218a1178dbb105d95846a/medium'],
      ['stake','Snow Stake',birdCam+'8611e276-7ee5-42c0-b8cd-d9e1890e1cd4'],
    ]),
  },
  snowmass: {
    name:'Aspen Snowmass', state:'Colorado', origin:[-106.89646,39.17063], metres:86303,
    report:'https://www.aspensnowmass.com/four-mountains', camera:snowmass+'/mountain-cams',
    parking:'https://www.snowmasstransit.com/', map:snowmass+'/trail-maps', parks:snowmass+'/trail-maps',
    roads:['COtrip','https://www.cotrip.org/'], meadow:'Fanny Hill', patrol:['Max Park','Fanny Hill','Banzai Ridge'],
    presets:{
      mountain:view('Snowmass',193,-5190,2250,1.75), all:{name:'All four',yaw:80},
      ajax:view('Ajax',180,6640,-365,2.45), 'aspen-highlands':view('Highlands',194,2980,-1070,2.08),
      buttermilk:view('Buttermilk',209,2460,2600,3.2), burn:view('Big Burn',198,-6160,1185,2.63),
      elk:view('Elk Camp',161,-3450,2005,2.32), bowl:view('Highland Bowl',185,2490,-3750,3.8),
    },
    landmarks:[lodge('Base Village',-4557,4241),lodge('Highlands Village',3517,1205),lodge('Buttermilk Base',3152,3907),
      town('Aspen',6610,1935),area('Aspen Mountain',6660,-490),area('Snowmass',-5500,2400),
      area('Aspen Highlands',2880,-570),area('Buttermilk',2300,2550),
      lodge('Elk Camp',-3399,1891),lodge('Sam’s',-6528,1920),town('Snowmass Mall',-4994,3916),
      lodge('Two Creeks',-2070,4691),peak('The Cirque',-5892,-1189,12510),peak('Burnt Mountain',-2270,61),
      area('Big Burn',-6280,763),area('Hanging Valley',-4248,261),lodge('Tiehack Base',3650,2301),
      lodge('Cliffhouse',1804,1303),area('West Buttermilk',1343,1775),area('Panda Peak',3054,3559),
      lodge('Cloud Nine',2239,-2273),lodge('Merry-Go-Round',2762,-1582),
      area('Highland Bowl',2509,-3923),peak('Loge Peak',2045,-3102,11175),area('Deep Temerity',3047,-3174),
      lodge('Gondola Plaza',6754,1752),lodge('Sundeck',6648,-2144),area('Hero’s',7220,-2080)],
    cameras:cameras([['samsknob','Sam’s Knob','d06c2257c923777ee36fee23722ea2c2'],
      ['snowmass','Snowmass','88'],['panorama','Power of Four','90'],['exhibition','Aspen Highlands','89'],
      ['summitexpress','Buttermilk','87']]),
  },
  snowbasin: {
    name:'Snowbasin', state:'Utah', origin:[-111.870,41.206], metres:83900,
    report:snowbasin+'/mountain-report/', camera:snowbasin+'/web-cams/',
    parking:'https://www.snowbasin.com/about/getting-here/', map:snowbasin+'/trail-maps/', parks:snowbasin+'/trail-maps/',
    meadow:'Littlecat', patrol:['Bear Hollow','Sweet Revenge','Needles'],
    presets:{
      mountain:view('Needles',221,480,-152,2.12), all:{name:'Resort',yaw:244},
      john:view('John Paul',243,-187,256,3.05), berry:view('Strawberry',249,1200,-1670,2.97),
    },
    landmarks:[lodge('Earl’s Lodge',1080,1100),lodge('Needles Lodge',-321,-1322),lodge('John Paul Lodge',-830,-146),
      lodge('Strawberry Patio',2440,-1197),peak('Allen Peak',-1205,-136),peak('Strawberry Peak',-217,-2220)],
    cameras:cameras([
      ['middlebowlexpress','Middle Bowl Base','62101a0b8db58d080b9eac83'],
      ['demoisyexpress','Top of DeMoisy','64cd66793523045919f02c58'],
      ['stake','Snow Stake','09f922af-169d-4949-9bb7-295c6a859daa'],
    ]),
  },
  northstar: {
    name:'Northstar California', state:'California', origin:[-120.130,39.251], metres:86300,
    site:northstar, parks:northstar+'/the-mountain/about-the-mountain/trail-map.aspx',
    roads:['Caltrans','https://quickmap.dot.ca.gov/'], meadow:'Lower Main Street', patrol:['East Ridge','Washoe','West Ridge'],
    presets:{
      mountain:view('Pluto',200,-12,673,2.21), all:{name:'Resort',yaw:200},
      back:view('Backside',134,-1535,-444,3.3), lookout:view('Lookout',172,-1290,1920,3.02),
    },
    landmarks:[lodge('Northstar Village',877,2600),lodge('Big Springs Lodge',335,1452),lodge('Summit Smokehouse',-823,-1032),
      lodge('Zephyr Lodge',-785,351),peak('Mount Pluto',-918,-1121,8610),peak('Lookout Mountain',-1455,1283,8120),
      area('The Backside',-1678,-550)],
    cameras:cameras([
      ['comstockexpress','Mount Pluto','northstarspluto'],['bigspringsexpressgondola','Mid Mountain','northstarmidmountain'],
      ['villageexpress','Northstar Village','northstarvillage'],['stake','Snow Stake','northstarsnowstake'],
    ]),
  },
  purgatory: {
    name:'Purgatory', state:'Colorado', origin:[-107.842,37.624], metres:88200,
    report:purgatory+'/weather-conditions-webcams/', camera:purgatory+'/weather-conditions-webcams/webcams/',
    parking:'https://www.purgatory.ski/transportation-and-shuttle-services/',
    map:purgatory+'/purgatory-mountain/trail-maps/', parks:purgatory+'/purgatory-mountain/trail-maps/',
    roads:['COtrip','https://www.cotrip.org/'], meadow:'Lower Demon', patrol:['Yellow Brick Road','Nirvana','Legends'],
    presets:{
      mountain:view('Frontside',218,1644,48,2.75), all:{name:'Resort',yaw:202},
      back:view('Backside',182,108,205,3.14), legends:view('Legends',164,-983,31,3.55),
    },
    landmarks:[lodge('Purgatory Village',2390,667),lodge('Paradise Lodge',1168,340),lodge('Dante’s Lodge',-278,-44),
      lodge('Powerhouse',972,-857),peak('Legends Summit',-985,-681),area('Columbine',2630,460)],
    cameras:cameras([
      ['purgatoryexpress1','Purgatory Plaza','purgatoryplaza'],['engineerdouble2','Paradise','purgatoryparadise'],
      ['legendsexpress8','Ray’s Ridge','purgatoryraysridge'],['stake','Snow Stake','purgatorysnowstake1/live'],
    ]),
  },
  'jackson-hole': {
    name:'Jackson Hole', state:'Wyoming', origin:[-110.857,43.595], metres:80700,
    report:jackson+'/mountain-report', camera:jackson+'/live-mountain-cams', parking:jackson+'/getting-around',
    map:jackson+'/maps/mountain-winter', parks:jackson+'/terrain-parks', roads:['WYDOT','https://www.wyoroad.info/'],
    meadow:'Antelope Flats (Lower)', patrol:['Moran (Lower)','Werner (Middle)','Sundance (Lower)'],
    presets:{
      mountain:view('Teton',298,1330,65,2.2), all:{name:'Resort',yaw:271},
      tram:view('Tram',279,-322,-257,2.65), casper:view('Casper',320,1210,722,3.8),
    },
    landmarks:[lodge('Teton Village',2340,-778),lodge('Solitude Station',1950,-232),
      lodge('Rendezvous Lodge',264,733),lodge('Casper Restaurant',1480,100),
      peak('Rendezvous Mountain',-1150,262,10450),peak('Après Vous',1842,1603),
      area('The Hobacks',-45,-1240),area('Corbet’s',-906,110)],
    cameras:cameras([
      ['aerialtram','Tram Station','trambase'],['bridgergondola','Bridger Gondola','gondi_bottom'],
      ['teewinotquad','Teewinot / Sweetwater','teewinot'],['sweetwatergondola','Solitude Station','solitudestation'],
      ['sublettequad','Sublette Base','guncam'],['thunderquad','Thunder Chair','tower2'],
      ['tetonquad','Teton Summit','teton_lift_summit'],['casperquad','Casper Chair','casperchair'],
      ['apresvousquad','Après Vous','AV-base'],['stake','Snow Stake','raymersnowstake'],['cody','Cody Bowl','codybowl'],
    ]),
  },
  'big-sky': {
    name:'Big Sky', state:'Montana', origin:[-111.432,45.283], metres:78500,
    report:bigSky+'/current-conditions', camera:bigSky+'/current-conditions/webcams',
    parking:bigSky+'/getting-here/parking', map:bigSky+'/trail-maps', parks:bigSky+'/trail-maps',
    roads:['MDT','https://www.511mt.net/'], meadow:'Mr. K', patrol:['Ambush','Mr. K','Cinnabar','Elk Park Ridge'],
    presets:{
      mountain:view('Lone Peak',266,645,-269,2), all:{name:'Resort',yaw:290},
      north:view('Madison',181,45,1580,2.32), south:view('Andesite',160,3460,-1570,2.1),
    },
    landmarks:[lodge('Mountain Village',2400,112),lodge('Madison Base',-420,3290),
      lodge('Everett’s 8800',2860,-1244),lodge('Shedhorn Grill',-856,-1390),
      peak('Lone Peak',-1459,-531,11166),peak('Andesite Mountain',2616,-1370,8800),
      area('Spanish Peaks',4840,-2495),area('The Headwaters',-627,274)],
    cameras:cameras([
      ['lonepeaktram','Lone Peak Tram','hcsmYlCWjirEU86zfXwaFGyX7w6GL3xJ3M3TkbZf'],
      ['ramcharger8','Everett’s 8800','dmy0fkeL3LXtkQnzlK5Td1QrVGSt08aM8IVVmE08'],
      ['headwaters2','Headwaters Snow Stake','79477d2888e3958/S-53010'],
      ['andesite','Andesite Snow Stake','d769e9f2b4ef400/S-47977'],
    ]),
  },
  'whistler-blackcomb': {
    name:'Whistler Blackcomb', state:'British Columbia', origin:[-122.949,50.087], metres:71500,
    site:'https://www.whistlerblackcomb.com', roads:['DriveBC','https://www.drivebc.ca/'],
    map:'https://www.whistlerblackcomb.com/the-mountain/about-the-mountain/trail-maps.aspx',
    meadow:'Ego Bowl Upper', patrol:['Whiskey Jack Upper','Easy Out','Ego Bowl Lower'],
    presets:{
      mountain:view('Whistler',169,-160,-750,1.68), all:{name:'Both',yaw:152},
      blackcomb:view('Blackcomb',117,2900,1430,1.72), creek:view('Creekside',132,-1520,-971,2.18),
    },
    landmarks:[lodge('Whistler Village',-347,2920),lodge('Rendezvous Lodge',3410,970),
      lodge('Roundhouse Lodge',139,-1965),town('Upper Village',210,3370),lodge('Creekside',-2838,760),lodge('Glacier Creek',3463,2181),
      peak('Whistler Mountain',-602,-3154,7160),peak('Blackcomb Peak',6087,-87,8016),
      area('7th Heaven',4193,-555),area('Symphony',1837,-3892)],
    cameras:cameras([
      ['whistlervillagegondolaupper','Roundhouse','whistlerroundhouse'],
      ['blackcombgondolaupper','Blackcomb','whistlerblackcomb'],['glacierexpress','Glacier Express','whistlerglacier'],
      ['stake','Snow Stake','whistlersnowstack'],['fitzsimmonsexpress','Whistler Village','whistlervillagefitz'],
      ['blackcombgondolalower','Blackcomb Base','whistlervillage'],['creeksidegondola','Creekside','whistlercreekside'],
    ]),
  },
  'beaver-creek': {
    name:'Beaver Creek', state:'Colorado', origin:[-106.536,39.609], metres:85800,
    site:'https://www.beavercreek.com', parking:'https://www.beavercreek.com/explore-the-resort/planning-your-stay/getting-here.aspx',
    parks:'https://www.beavercreek.com/the-mountain/about-the-mountain/trail-map.aspx',
    roads:['COtrip','https://www.cotrip.org/'], meadow:'Haymeadow', patrol:['Red Buffalo','Haymeadow','Cinch - Upper'],
    presets:{
      mountain:view('Village',168,1920,-2390,1.92), all:{name:'Resort',yaw:170},
      west:view('Arrowhead',162,-1225,765,2.22), south:view('McCoy',163,-635,-1852,2.73),
    },
    landmarks:[lodge('Beaver Creek Village',1640,-630),lodge('Bachelor Gulch',-483,1534),
      lodge('Spruce Saddle',2273,-2900),lodge('Talons',926,-2640),lodge('Arrowhead Village',-2320,2644),
      peak('Beaver Creek Mountain',2350,-4760,11440),area('Grouse Mountain',1056,-4339),
      area('McCoy Park',-983,-1985),area('Rose Bowl',3110,-2726),town('Avon',928,3015)],
    cameras:cameras([
      ['snowstake','Snow Stake','bcsnowstake2'],['centennialexpresschair6','Spruce Saddle','bcspruce'],
      ['redbuffaloexpress','Red Buffalo','bcredbuffalo'],['bachelorgulchexpress','Bachelor Gulch','BCRitzCarlton'],
      ['mccoyparkexpress','McCoy Park','bcmccoy'],['birdsofpreyexpress','Talons','bctalons'],
      ['arrowbahnexpress','Arrowhead','bcahoutsidebar'],['village','Beaver Creek Village','bcvillage'],
      ['rink','Village Ice Rink','bcvillageicerink'],
    ]),
  },
};

// An explicit link wins. Remember the last resort for standalone and offline launches.
const requested = new URLSearchParams(location.search).get('resort');
// Start existing installations on Park City too, then honor subsequent choices.
const preference = 'echo-resort-v2';
let saved;
try { saved = localStorage.getItem(preference); } catch {}
// Old bookmarks and installed apps still open the requested side of the shared map.
const destination = requested ?? saved;
const aspenSide = {'aspen-highlands':'aspen-highlands',buttermilk:'buttermilk','aspen-mountain':'ajax',ajax:'ajax','aspen-snowmass':'mountain'};
const chosen = Object.hasOwn(aspenSide,destination) ? 'snowmass' : destination==='sella-ronda' ? 'val-gardena' : ['bear-mountain','snow-summit'].includes(destination) ? 'big-bear' : destination;
const names = {'park-city':'Park City', snowbowl:'Snowbowl', vail:'Vail', 'deer-valley':'Deer Valley'};
for (const [id, config] of Object.entries(additions)) names[id] = config.name;
export const resort = Object.hasOwn(names, chosen) ? chosen : 'park-city';
export const name = names[resort];
const config = additions[resort];
export const startArea = Object.hasOwn(aspenSide,destination) ? aspenSide[destination] : destination==='bear-mountain' ? 'bear' : (config?.startArea ?? 'mountain');
export const international = !!config?.international;
export const mapOnly = !!config?.mapOnly;
export const whistler = resort === 'whistler-blackcomb';
export const roads = config?.roads ?? (resort === 'vail' ? ['COtrip','https://www.cotrip.org/'] : ['UDOT','https://www.udottraffic.utah.gov/']);
export const patrol = config?.patrol;
export const largeMap = resort !== 'snowbowl';
export const parkCity = resort === 'park-city';
export const deerValley = resort === 'deer-valley';
export const vail = resort === 'vail';
if (chosen && chosen === resort) {
  try { localStorage.setItem(preference, resort); } catch {}
}
export const assetRoot = './assets/' + (largeMap ? resort + '/' : '');
// B.C. moved to permanent UTC−7 in March 2026. Older WebKit still falls back in November.
export const zone = config?.zone ?? (resort === 'northstar' || resort === 'palisades' || resort === 'heavenly' ? 'America/Los_Angeles' : whistler ? 'Etc/GMT+7' : largeMap ? 'America/Denver' : 'America/Phoenix');
export const state = config?.state ?? (vail ? 'Colorado' : largeMap ? 'Utah' : 'Arizona');
export const origin = config?.origin ?? (vail ? [-106.351,39.603] : deerValley ? [-111.484,40.615] :
  parkCity ? [-111.549,40.654] : [-111.696,35.331]);
export const metresPerDegree = [config?.metres ?? (vail ? 85800 : largeMap ? 84600 : 90880), largeMap ? 111050 : 110946];

const site = config?.site ?? (vail ? 'https://www.vail.com' : 'https://www.parkcitymountain.com');
const conditions = site + '/the-mountain/mountain-conditions/';
const deerBase = 'https://www.deervalley.com/explore-the-mountain/';
export const reportUrl = config?.report ?? (deerValley ? deerBase+'mountain-report' : conditions+'terrain-and-lift-status.aspx');
export const forecastUrl = config || deerValley ? reportUrl : conditions+'snow-and-weather-report.aspx';
export const cameraUrl = config?.camera ?? (deerValley ? deerBase+'webcams' : conditions+'mountain-cams.aspx');
export const parkingUrl = config?.parking ?? (deerValley ? 'https://www.deervalley.com/plan-your-trip/getting-here'
  : site+'/explore-the-resort/about-the-resort/getting-here.aspx');
export const trailMapUrl = config?.map ?? (deerValley ? deerBase+'interactive-grooming-map' : site+'/the-mountain/about-the-mountain/trail-map.aspx');
export const parksUrl = config?.parks ?? site+'/the-mountain/about-the-mountain/terrain-parks.aspx';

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
  town('Old Town',4340,-960),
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
export const resortCameras = config?.cameras ?? (deerValley ? deerCameras : vail ? vailCameras : parkCityCameras);

// Ground coordinates are metres east and north of the local origin.
// The first three lodges also anchor the building lights and après scenes.
const vailLandmarks = [
  {name:'Vail Village',kind:'town',ground:[-1900,4070]},
  {name:'Lionshead',kind:'town',ground:[-3220,4435],side:-1},
  {name:'Mid-Vail',kind:'lodge',ground:[-1430,1300],feet:10190},
  {name:"Eagle's Nest",kind:'lodge',ground:[-3010,1690]},
  {name:'Two Elk Lodge',kind:'lodge',ground:[1530,278]},
  {name:'Wildwood',kind:'lodge',ground:[-1640,240],feet:10981},
  {name:'Patrol HQ',kind:'lodge',ground:[-489,196],feet:11250},
  {name:"Belle’s Camp",kind:'lodge',ground:[1880,-4400]},
  {name:"Pete’s Bowl",kind:'area',ground:[3060,-3260]},
  {name:'China Bowl',kind:'area',ground:[2120,-995]},
  {name:'Blue Sky Basin',kind:'area',ground:[2060,-3600]},
  town('Cascade Village',-4300,3900),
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
// Published property coordinates (latitude, longitude). Keep the full names in
// the place picker and use shorter captions on the terrain.
const properties = (hotels[resort] ?? []).map(({lat,lon,...hotel})=>({
  ...hotel, kind:'hotel',
  ground:[(lon-origin[0])*metresPerDegree[0],(lat-origin[1])*metresPerDegree[1]],
}));
const mountainPlaces = config?.landmarks ?? (deerValley ? deerLandmarks : vail ? vailLandmarks : parkCityLandmarks);
export const landmarks = [...mountainPlaces,...properties];
export const meadow = config?.meadow ?? (vail ? 'Gopher Hill' : deerValley ? 'Wide West' : parkCity ? 'Mellow Moose' : 'Aspen Meadows');
// Area presets use a fixed bearing and focus. The overview fits the full route envelope.
export const presets = config?.presets ?? (vail ? {
  mountain: {name:'Front Side',target:[-2620,2370],yaw:170,zoom:1.85},
  all: {name:'Resort',yaw:144},
  bowls: {name:'Bowls',target:[440,-845],yaw:0,zoom:1.62},
  basin: {name:'Blue Sky',target:[2020,-3240],yaw:162,zoom:2.56},
} : deerValley ? {
  mountain: {name:'Snow Park',target:[-110,1010],yaw:186,zoom:2.7},
  all: {name:'Resort',yaw:250},
  empire: {name:'Empire',target:[-2400,63],yaw:198,zoom:2.92},
  east: {name:'East Village',target:[2170,-155],yaw:246,zoom:2.32},
} : null);
