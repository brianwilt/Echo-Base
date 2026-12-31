// Property pins and relevant loading terminals. Access is researched separately
// from straight-line proximity. World of Hyatt directory categories, Dec 2026.
// Properties without a fixed category use variable pricing or club inventory.
export const hotels = {
  'aspen-highlands': [
    {
      name:"The Ritz-Carlton Club, Aspen Highlands", caption:"Ritz-Carlton Club",
      lat:39.181167, lon:-106.856775, program:"Ritz-Carlton Club",
      access:"Ski-in/ski-out", note:"At the Highlands base. Check rental availability directly with the club.",
      lifts:["Exhibition", "Thunderbowl"],
      url:"https://www.ritzcarltonclub.com/accommodations/ritz-carlton-club-destinations/aspen-highlands-colorado/",
    },
  ],
  'beaver-creek': [
    {
      name:"Park Hyatt Beaver Creek", caption:"Park Hyatt",
      lat:39.604845, lon:-106.515659, program:"World of Hyatt", category:8,
      access:"Ski-in/ski-out",
      lifts:["Haymeadow Express", "Centennial Express: Chair 6"],
      url:"https://www.hyatt.com/park-hyatt/en-US/beave-park-hyatt-beaver-creek-resort-and-spa",
    },
    {
      name:"The Ritz-Carlton, Bachelor Gulch", caption:"Ritz-Carlton",
      lat:39.622746, lon:-106.540728, program:"Marriott Bonvoy",
      access:"Ski-in/ski-out",
      lifts:["Bachelor Gulch Express"],
      url:"https://www.ritzcarlton.com/en/hotels/whrrz-the-ritz-carlton-bachelor-gulch/overview/",
    },
    {
      name:"Westin Riverfront Resort & Spa", caption:"Westin Riverfront",
      lat:39.633456, lon:-106.524467, program:"Marriott Bonvoy",
      access:"Gondola access", note:"Ride from the resort at 126 Riverfront Lane in Avon.",
      lifts:["Riverfront Express Gondola"],
      url:"https://www.marriott.com/en-us/hotels/egeav-the-westin-riverfront-resort-and-spa-avon-vail-valley/overview/",
    },
    {
      name:"Beaver Creek Lodge, Autograph Collection", caption:"Beaver Creek Lodge",
      lat:39.603944, lon:-106.518306, program:"Marriott Bonvoy",
      access:"Ski-in/ski-out", note:"Strawberry Park is the closest lift. Centennial serves the main village.",
      lifts:["Strawberry Park Express", "Centennial Express: Chair 6"],
      url:"https://www.marriott.com/en-us/hotels/egeak-beaver-creek-lodge-autograph-collection/overview/",
    },
    {
      name:"The Residences at Mountain Lodge", caption:"Mountain Lodge",
      lat:39.606275, lon:-106.517204, program:"World of Hyatt", category:6,
      access:"Ski-in/ski-out", note:"Near Market Square in Beaver Creek Village.",
      lifts:["Haymeadow Express", "Centennial Express: Chair 6"],
      url:"https://www.hyatt.com/hyatt-vacation-club/en-US/beash-the-residences-at-mountain-lodge",
    },
    {
      name:"The Westin Riverfront Mountain Villas", caption:"Westin Villas",
      lat:39.633671, lon:-106.525755, program:"Marriott Bonvoy",
      access:"Gondola access", note:"Ride from Avon to Beaver Creek. The villas at 218 Riverfront Lane are next to the Westin resort.",
      lifts:["Riverfront Express Gondola"],
      url:"https://www.marriott.com/en-us/hotels/egewr-the-westin-riverfront-mountain-villas-beaver-creek-mountain/overview/",
    },
  ],
  'breckenridge': [
    {
      name:"Marriott’s Mountain Valley Lodge", caption:"Mountain Valley",
      lat:39.47487, lon:-106.046207, program:"Marriott Bonvoy",
      access:"Walk to lift", note:"Head to Quicksilver at the Peak 9 base.",
      lifts:["Quicksilver SuperChair"],
      url:"https://www.marriott.com/en-us/hotels/qkbvi-marriotts-mountain-valley-lodge-at-breckenridge/overview/",
    },
    {
      name:"Residence Inn Breckenridge", caption:"Residence Inn",
      lat:39.475904, lon:-106.043078, program:"Marriott Bonvoy",
      access:"Walk or shuttle", note:"The hotel shuttle is an alternative to walking to Peak 9.",
      lifts:["Quicksilver SuperChair"],
      url:"https://www.marriott.com/en-us/hotels/qkbri-residence-inn-breckenridge/overview/",
    },
  ],
  'courchevel': [
    {
      name:"Portetta", caption:"Portetta",
      lat:45.417, lon:6.653139, program:"Mr & Mrs Smith · Hyatt",
      access:"Ski-in/ski-out", note:"On the snowfront at Courchevel Moriond (1650).",
      lifts:["Belvédère", "Ariondaz"],
      url:"https://www.hyatt.com/mr-and-mrs-smith/m0213-portetta",
    },
    {
      name:"Ultima Hotel Courchevel", caption:"Ultima Courchevel",
      lat:45.414799, lon:6.655549, program:"Mr & Mrs Smith · Hyatt",
      access:"Ski-in/ski-out", note:"Courchevel Moriond. The closest slope entrance varies by residence.",
      lifts:["Belvédère", "Ariondaz"],
      url:"https://www.hyatt.com/mr-and-mrs-smith/m1880-ultima-hotel-courchevel",
    },
    {
      name:"Le Fitz Roy", caption:"Le Fitz Roy",
      lat:45.298, lon:6.5815, program:"Mr & Mrs Smith · Hyatt",
      access:"Ski-in/ski-out", note:"On the central slopes of Val Thorens.",
      lifts:["Pionniers", "Castor Pollux"],
      url:"https://www.hyatt.com/mr-and-mrs-smith/m0422-le-fitz-roy",
    },
    {
      name:"Le Val Thorens", caption:"Le Val Thorens",
      lat:45.297699, lon:6.583289, program:"Mr & Mrs Smith · Hyatt",
      access:"Ski-in/ski-out", note:"On the Val Thorens snowfront near Le Fitz Roy.",
      lifts:["Pionniers", "Castor Pollux"],
      url:"https://www.hyatt.com/mr-and-mrs-smith/m0540-le-val-thorens",
    },
    {
      name:"M Lodge & Spa", caption:"M Lodge",
      lat:45.375599, lon:6.505239, program:"Mr & Mrs Smith · Hyatt",
      access:"Slope access", note:"Take the piste to the Saint Martin 1 gondola. Walking by road is longer.",
      lifts:["Saint Martin 1"],
      url:"https://www.hyatt.com/mr-and-mrs-smith/m0622-m-lodge",
    },
  ],
  'deer-valley': [
    {
      name:"Grand Hyatt Deer Valley", caption:"Grand Hyatt",
      lat:40.62072, lon:-111.44167, program:"World of Hyatt", category:6,
      access:"Slope access", note:"Start in East Village.",
      lifts:["Keetley Express", "East Village Gondola"],
      url:"https://www.hyatt.com/grand-hyatt/en-US/slcgp-grand-hyatt-deer-valley",
    },
    {
      name:"St. Regis Deer Valley", caption:"St. Regis",
      lat:40.6383155, lon:-111.4771152, program:"Marriott Bonvoy",
      access:"Ski-in/ski-out", note:"Above Snow Park.",
      lifts:["Carpenter Express", "Silver Lake Express"],
      url:"https://www.marriott.com/en-us/hotels/slcxr-the-st-regis-deer-valley/overview/",
    },
  ],
  'heavenly': [
    {
      name:"Marriott’s Timber Lodge", caption:"Timber Lodge",
      lat:38.957449, lon:-119.943067, program:"Marriott Bonvoy",
      access:"Gondola access", note:"Ride up and back from Heavenly Village.",
      lifts:["Gondola"],
      url:"https://www.marriott.com/en-us/hotels/rnotl-marriotts-timber-lodge/overview/",
    },
    {
      name:"Marriott Grand Residence Club, Lake Tahoe", caption:"Grand Residence",
      lat:38.955111, lon:-119.944167, program:"Marriott Bonvoy",
      access:"Gondola access", note:"Plan to ride the Heavenly Village gondola both up and down.",
      lifts:["Gondola"],
      url:"https://www.marriott.com/en-us/hotels/rnogr-marriott-grand-residence-club-lake-tahoe/overview/",
    },
  ],
  'jackson-hole': [
    {
      name:"Caldera House", caption:"Caldera House",
      lat:43.587299, lon:-110.828, program:"Mr & Mrs Smith · Hyatt",
      access:"Walk to lift", note:"Steps from the tram in Teton Village. Bridger and Sweetwater offer other starting points.",
      lifts:["Aerial Tram", "Bridger Gondola", "Sweetwater Gondola"],
      url:"https://www.hyatt.com/mr-and-mrs-smith/m0402-caldera-house",
    },
  ],
  'keystone': [
    {
      name:"Hyatt Place Keystone / Dillon", caption:"Hyatt Place",
      lat:39.607728, lon:-105.95323, program:"World of Hyatt", category:4,
      access:"Shuttle", note:"Take the in-town shuttle to the lifts.",
      lifts:["Peru Express"],
      url:"https://www.hyatt.com/hyatt-place/en-US/denzk-hyatt-place-keystone-dillon",
    },
  ],
  'mammoth': [
    {
      name:"The Westin Monache Resort, Mammoth", caption:"Westin Monache",
      lat:37.649161, lon:-118.986901, program:"Marriott Bonvoy",
      access:"Walk to lift", note:"About 360 m on foot to the seasonal Village Gondola for Canyon Lodge.",
      lifts:["Village Gondola"],
      url:"https://www.marriott.com/en-us/hotels/mmhwi-the-westin-monache-resort-mammoth/overview/",
    },
  ],
  'niseko': [
    {
      name:"Park Hyatt Niseko Hanazono", caption:"Park Hyatt",
      lat:42.894225, lon:140.698166, program:"World of Hyatt", category:8,
      access:"Ski-in/ski-out", note:"Start on the Hanazono side of Niseko United.",
      lifts:["Hanazono Symphony Gondola", "Hanazono Hooded Lift #1"],
      url:"https://www.hyatt.com/park-hyatt/en-US/ctsph-park-hyatt-niseko-hanazono",
    },
    {
      name:"Moxy Niseko Village", caption:"Moxy Niseko",
      lat:42.8479123, lon:140.684157, program:"Marriott Bonvoy",
      access:"Ski-in/ski-out", note:"Start at the Niseko Village base.",
      lifts:["Niseko Gondola", "Village Express"],
      url:"https://www.marriott.com/en-us/hotels/ctsox-moxy-niseko-village/overview/",
    },
    {
      name:"Higashiyama Niseko Village, a Ritz-Carlton Reserve", caption:"Higashiyama",
      lat:42.845738, lon:140.684978, program:"Marriott Bonvoy",
      access:"Walk to lift", note:"About 130 m on foot to Community Chair at Niseko Village.",
      lifts:["Community Chair", "Niseko Gondola"],
      url:"https://www.ritzcarlton.com/en/hotels/ctsrz-higashiyama-niseko-village-a-ritz-carlton-reserve/overview/",
    },
  ],
  'northstar': [
    {
      name:"The Ritz-Carlton, Lake Tahoe", caption:"Ritz-Carlton",
      lat:39.2674546, lon:-120.1278466, program:"Marriott Bonvoy",
      access:"Ski-in/ski-out", note:"Start at mid-mountain.",
      lifts:["The Big Easy Quad", "Tahoe Zephyr Express"],
      url:"https://www.ritzcarlton.com/en/hotels/rnorz-the-ritz-carlton-lake-tahoe/overview/",
    },
    {
      name:"One Village Place Residences", caption:"One Village Place",
      lat:39.274754, lon:-120.119683, program:"World of Hyatt", category:6,
      access:"Gondola access", note:"Stay above the Big Springs gondola station with private access to the lift.",
      lifts:["Big Springs Express Gondola"],
      url:"https://www.hyatt.com/hyatt-vacation-club/en-US/tvlsv-one-village-place-residences",
    },
    {
      name:"Hyatt Vacation Club at Northstar Lodge", caption:"Northstar Lodge",
      lat:39.276662, lon:-120.123008, program:"World of Hyatt", category:6,
      access:"Ski-in/ski-out", note:"The Highlands Gondola connects the village to the Ritz-Carlton at mid-mountain.",
      lifts:["Highlands Gondola", "Big Springs Express Gondola"],
      url:"https://www.hyatt.com/hyatt-vacation-club/en-US/tvlsn-hyatt-vacation-club-at-northstar-lodge",
    },
  ],
  'palisades': [
    {
      name:"Everline Resort & Spa", caption:"Everline",
      lat:39.199099, lon:-120.218074, program:"World of Hyatt", category:8,
      access:"Ski-in/ski-out", note:"Direct access depends on Resort Chair service.",
      lifts:["Resort Chair"],
      url:"https://www.hyatt.com/destination-by-hyatt/en-US/rnodh-everline-resort-and-spa-lake-tahoe",
    },
  ],
  'park-city': [
    {
      name:"Hyatt Place Park City", caption:"Hyatt Place",
      lat:40.694268, lon:-111.544833, program:"World of Hyatt", category:4,
      access:"Transfer required", note:"Off mountain on Highway 224. Plan a ride to Canyons Village.",
      lifts:["Frostwood Gondola", "Red Pine Gondola"],
      url:"https://www.hyatt.com/hyatt-place/en-US/slczp-hyatt-place-park-city",
    },
    {
      name:"Marriott’s MountainSide", caption:"MountainSide",
      lat:40.651414, lon:-111.506042, program:"Marriott Bonvoy",
      access:"Ski-in/ski-out", note:"Start in Mountain Village.",
      lifts:["PayDay Lift", "Crescent Lift"],
      url:"https://www.marriott.com/en-us/hotels/slcms-marriotts-mountainside/overview/",
    },
    {
      name:"Marriott’s Summit Watch", caption:"Summit Watch",
      lat:40.646142, lon:-111.497187, program:"Marriott Bonvoy",
      access:"Walk to lift", note:"Walk from Main Street to Town Lift.",
      lifts:["Town Lift"],
      url:"https://www.marriott.com/en-us/hotels/slcvi-marriotts-summit-watch/overview/",
    },
    {
      name:"Hyatt Centric Park City", caption:"Hyatt Centric",
      lat:40.682779, lon:-111.557116, program:"World of Hyatt", category:8,
      access:"Ski-in/ski-out", note:"Start in Canyons Village.",
      lifts:["Sunrise Gondola", "Red Pine Gondola"],
      url:"https://www.hyatt.com/hyatt-centric/en-US/slcpc-hyatt-centric-park-city",
    },
  ],
  'ski-arlberg': [
    {
      name:"Rote Wand Gourmet Hotel", caption:"Rote Wand",
      lat:47.200773, lon:10.109296, program:"Marriott Bonvoy",
      access:"Ski-in/ski-out", note:"In Zug near Lech. Check the return run before skiing back with beginners.",
      lifts:["Zugerbergbahn"],
      url:"https://www.marriott.com/en-us/hotels/innrw-rote-wand-gourmet-hotel-a-member-of-design-hotels/overview/",
    },
  ],
  'snowmass': [
    {
      name:"Viewline Resort Snowmass", caption:"Viewline Resort",
      lat:39.205937, lon:-106.953621, program:"Marriott Bonvoy",
      access:"Ski-in/ski-out",
      lifts:["Coney Express", "Village Express"],
      url:"https://www.marriott.com/en-us/hotels/aseak-viewline-resort-snowmass-autograph-collection/overview/",
    },
  ],
  'steamboat': [
    {
      name:"Sheraton Steamboat Resort Villas", caption:"Sheraton Villas",
      lat:40.4582748, lon:-106.8045066, program:"Marriott Bonvoy",
      access:"Ski-in/ski-out", note:"Beside Christie Peak Express at the main base.",
      lifts:["Christie Peak Express", "Wild Blue Gondola Lower", "Steamboat Gondola"],
      url:"https://www.marriott.com/en-us/hotels/hdnss-sheraton-steamboat-resort-villas/overview/",
    },
  ],
  'telluride': [
    {
      name:"Dunton Town House", caption:"Dunton Town House",
      lat:37.9365, lon:-107.813, program:"Mr & Mrs Smith · Hyatt",
      access:"Walk to lift", note:"About two minutes on foot to the free gondola from town to Mountain Village.",
      lifts:["Free Gondola – Town to MV"],
      url:"https://www.hyatt.com/mr-and-mrs-smith/m0325-dunton-town-house",
    },
  ],
  'tremblant': [
    {
      name:"Le Westin Tremblant", caption:"Le Westin",
      lat:46.2124365, lon:-74.5865805, program:"Marriott Bonvoy",
      access:"Walk to lift", note:"Walk through the pedestrian village.",
      lifts:["Télécabine Express", "Flying Mile Express"],
      url:"https://www.marriott.com/en-us/hotels/ymywi-le-westin-tremblant/overview/",
    },
    {
      name:"Residence Inn Mont Tremblant Manoir Labelle", caption:"Residence Inn",
      lat:46.210675, lon:-74.585334, program:"Marriott Bonvoy",
      access:"Walk to lift", note:"Start in the lower pedestrian village and head to the main gondola.",
      lifts:["Télécabine Express", "Flying Mile Express"],
      url:"https://www.marriott.com/en-us/hotels/ymymt-residence-inn-mont-tremblant-manoir-labelle/overview/",
    },
  ],
  'vail': [
    {
      name:"Grand Hyatt Vail",
      lat:39.636944, lon:-106.402777, program:"World of Hyatt", category:7,
      access:"Ski-in/ski-out", note:"Use Chair 20 at Cascade Village.",
      lifts:["Cascade Village #20"],
      url:"https://www.hyatt.com/grand-hyatt/en-US/egegh-grand-hyatt-vail-resort-and-spa",
    },
    {
      name:"Austria Haus", caption:"Austria Haus",
      lat:39.642184, lon:-106.37364, program:"World of Hyatt", category:7,
      access:"Walk to lift", note:"Allow about 630 m on public paths to Gondola One. Village shortcuts may be shorter.",
      lifts:["Gondola One"],
      url:"https://www.hyatt.com/destination-by-hyatt/en-US/denda-austria-haus",
    },
  ],
  'val-gardena': [
    {
      name:"Gardena Grödnerhof Hotel & Spa", caption:"Gardena Grödnerhof",
      lat:46.572299, lon:11.6737, program:"Mr & Mrs Smith · Hyatt",
      access:"Walk to lift", note:"About 320 m on foot to the Mont Sëuc cable car from Ortisei to Alpe di Siusi.",
      lifts:["Mont Sëuc"],
      url:"https://www.hyatt.com/mr-and-mrs-smith/m2086-gardena-grodnerhof-hotel-and-spa",
    },
  ],
  'whistler-blackcomb': [
    {
      name:"Westin Resort & Spa, Whistler", caption:"Westin Whistler",
      lat:50.112285, lon:-122.956431, program:"Marriott Bonvoy",
      access:"Walk to lift", note:"Reach the gondolas through Whistler Village.",
      lifts:["Whistler Village Gondola  - Lower", "Excalibur Gondola - Lower"],
      url:"https://www.marriott.com/en-us/hotels/ysewi-the-westin-resort-and-spa-whistler/overview/",
    },
  ],
};
