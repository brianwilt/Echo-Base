"""Public mountain reports and local ski-hour outlooks for additional maps."""
from datetime import datetime, timedelta
from html import unescape
import json
from pathlib import Path
import re
from zoneinfo import ZoneInfo

import deervalley
import mtnfeed
import snowbowl
import outlook
import parkcity
from snowbowl import retain_today

BASIN = "https://www.snowbasin.com/the-mountain/mountain-report/"
BRIAN_HEAD = "https://www.brianhead.com/weather-conditions-webcams/"
PURGATORY = "https://www.purgatory.ski/mountain/weather-conditions-webcams/"
TELLURIDE = "https://tellurideskiresort.com/snow-report/"
SNOWBIRD = "https://api.snowbird.com/api/v1/dor/agent-friendly/"
ALTA = "https://www.alta.com/"
COPPER = "https://api.coppercolorado.com/api/v1/dor/agent-friendly/"
BRIGHTON = "https://www.brightonresort.com/api/reportpal?resortName=br&useReportPal=true"
ASPEN = {"snowmass": "Snowmass", "aspen-highlands": "AspenHighlands", "buttermilk": "Buttermilk", "ajax": "AspenMountain"}
KILLINGTON = "https://killington.com/lifts-and-trails-status"
BIG_BEAR = "https://www.bigbearmountainresort.com/mountain-information"
BAKER = "https://www.mtbaker.us/snow-report/"
SNOQUALMIE = "https://www.summitatsnoqualmie.com/api/reportpal?resortName=ss&useReportPal=true"
SUN_PEAKS = "https://www.sunpeaksresort.com/ski-ride/weather-conditions-cams/"
BIG_WHITE = "https://www.bigwhite.com/"
SUN_VALLEY = "https://www.sunvalley.com/the-mountain/mountain-report"
BACHELOR = "https://api.mtbachelor.com/api/v1/dor/agent-friendly/"
TAOS = "https://www.skitaos.com/weather"
WIDGETS = {
    "stratton": ("stratton", "Stratton", "https://www.stratton.com/the-mountain/mountain-report"),
    "sugarbush": ("sugarbush", "Sugarbush", "https://www.sugarbush.com/mountain/conditions"),
    "schweitzer": ("schweitzer", "Schweitzer", "https://www.schweitzer.com/mountain-info/mountain-report"),
    "june-mountain": ("june-mountain", "June Mountain", "https://www.junemountain.com/mountain-information/mountain-report"),
    "blue-mountain": ("blue-mountain", "Blue", "https://www.bluemountain.ca/mountain/mountain-report"),
    "crystal-mountain": ("crystal-mountain", "Crystal Mountain", "https://www.crystalmountainresort.com/the-mountain/mountain-report-and-webcams"),
    "mammoth": ("mammoth", "Mammoth Mountain", "https://www.mammothmountain.com/on-the-mountain/mountain-report"),
    "big-bear": ("big-bear-mountain", "Snow Summit", BIG_BEAR),
    "winter-park": ("winter-park", "Winter Park", "https://www.winterparkresort.com/the-mountain/mountain-report"),
    "steamboat": ("steamboat", "Steamboat", "https://www.steamboat.com/the-mountain/mountain-report"),
    "palisades": ("palisades-tahoe", "Palisades Tahoe", "https://www.palisadestahoe.com/mountain-information/mountain-report"),
    "solitude": ("solitude", "Solitude", "https://www.solitudemountain.com/mountain-and-village/conditions-and-maps"),
    "arapahoe-basin": ("arapahoe-basin", "Arapahoe Basin", "https://www.arapahoebasin.com/snow-report/"),
}
MAP_ONLY = {
    "mayrhofen": "https://www.zillertal.at/en/winter/holidays/ski-areas/ski-und-gletscherwelt-3000.html",
    "zillertal": "https://www.zillertalarena.com/",
    "thredbo": "https://www.thredbo.com.au/",
    "perisher": "https://www.perisher.com.au/",
    "baqueira": "https://www.baqueira.es/",
    "andermatt": "https://andermatt-sedrun-disentis.ch",
    "laax": "https://www.laax.com/",
    "arosa": "https://arosalenzerheide.swiss/en",
    "serfaus": "https://www.serfaus-fiss-ladis.at/de/winter",
    "schladming": "https://www.schladming-dachstein.at/de/aktivitaeten/skifahren/4berge-skischaukel",
    "via-lattea": "https://www.vialattea.it",
    "les-sybelles": "https://www.sybelles.ski/",
    "deux-alpes": "https://www.les2alpes.com",
    "alpe-dhuez": "https://www.alpedhuez.com/",
    "grand-massif": "https://www.grand-massif.com/",
    "megeve": "https://forfait.megeve.com/",
    "crans-montana": "https://www.crans-montana.ch/en/etat_des_pistes_et_installations",
    "fernie": "https://skifernie.com/conditions/snow-report/",
    "revelstoke": "https://www.revelstokemountainresort.com/mountain/conditions/lifts-grooming/",
    "solden": "https://www.soelden.com/en",
    "grandvalira": "https://www.grandvalira.com/en",
    "hakuba": "https://www.hakubavalley.com/en/",
    "st-moritz": "https://www.engadin.ch/en/",
    "portes-du-soleil": "https://www.portesdusoleil.com/",
    "rusutsu": "https://rusutsu.com/en/",
    "kitzbuhel": "https://www.kitzski.at/",
    "tignes": "https://en.tignes.net/skiing/ski-area",
    "verbier": "https://verbier4vallees.ch/en",
    "chamonix": "https://www.montblancnaturalresort.com/en/info-live",
    "tremblant": "https://www.tremblant.ca/mountain-village/mountain-report",
    "banff-sunshine": "https://www.skibanff.com/the-mountain/mountain-report/lifts-trails-report",
    "lake-louise": "https://www.skilouise.com/explore-winter/winter-ski-ride/lift-runs-parks-status/",
    "val-gardena": "https://www.dolomitisuperski.com/en/",
    "campiglio": "https://www.campigliodolomiti.it/en",
    "ischgl": "https://www.ischgl.com/",
    "skiwelt": "https://www.skiwelt.at/",
    "saalbach": "https://www.saalbach.com/",
    "ski-arlberg": "https://www.skiarlberg.at/",
    "paradiski": "https://paradiski.com/",
    "yellowstone-club": "https://yellowstoneclub.com/",
    "courchevel": "https://www.les3vallees.com/en",
    "zermatt": "https://www.matterhornparadise.ch/en/information/lifts-and-pistes",
    "cortina": "https://www.dolomitisuperski.com/en/areas/cortina-d-ampezzo",
    "niseko": "https://www.niseko.ne.jp/en/niseko-lift-status/",
    "valle-nevado": "https://www.vallenevado.com/en/mountain-report/",
}
TIME_ZONES = {
    "mayrhofen": "Europe/Vienna",
    "zillertal": "Europe/Vienna",
    "thredbo": "Australia/Sydney",
    "perisher": "Australia/Sydney",
    "baqueira": "Europe/Madrid",
    "andermatt": "Europe/Zurich",
    "laax": "Europe/Zurich",
    "arosa": "Europe/Zurich",
    "serfaus": "Europe/Vienna",
    "schladming": "Europe/Vienna",
    "via-lattea": "Europe/Rome",
    "les-sybelles": "Europe/Paris",
    "deux-alpes": "Europe/Paris",
    "alpe-dhuez": "Europe/Paris",
    "grand-massif": "Europe/Paris",
    "megeve": "Europe/Paris",
    "crested-butte": "America/Denver",
    "kirkwood": "America/Los_Angeles",
    "fernie": "America/Edmonton",
    "mount-snow": "America/New_York",
    "hunter": "America/New_York",
    "stratton": "America/New_York",
    "sugarbush": "America/New_York",
    "wildcat": "America/New_York",
    "attitash": "America/New_York",
    "seven-springs": "America/New_York",
    "sunapee": "America/New_York",
    "loon": "America/New_York",
    "sunday-river": "America/New_York",
    "okemo": "America/New_York",
    "crans-montana": "Europe/Zurich",
    "sun-valley": "America/Boise",
    "mt-bachelor": "America/Los_Angeles",
    "revelstoke": "Etc/GMT+7",
    "schweitzer": "America/Los_Angeles",
    "taos": "America/Denver",
    "june-mountain": "America/Los_Angeles",
    "solden": "Europe/Vienna",
    "grandvalira": "Europe/Andorra",
    "hakuba": "Asia/Tokyo",
    "st-moritz": "Europe/Zurich",
    "portes-du-soleil": "Europe/Paris",
    "rusutsu": "Asia/Tokyo",
    "kitzbuhel": "Europe/Vienna",
    "stowe": "America/New_York",
    "tignes": "Europe/Paris",
    "verbier": "Europe/Zurich",
    "chamonix": "Europe/Paris",
    "tremblant": "America/Toronto",
    "sun-peaks": "Etc/GMT+7",
    "big-white": "Etc/GMT+7",
    "blue-mountain": "America/Toronto",
    "banff-sunshine": "America/Edmonton",
    "lake-louise": "America/Edmonton",
    "crystal-mountain": "America/Los_Angeles",
    "stevens-pass": "America/Los_Angeles",
    "snoqualmie": "America/Los_Angeles",
    "mt-baker": "America/Los_Angeles",
    "val-gardena": "Europe/Rome",
    "campiglio": "Europe/Rome",
    "ischgl": "Europe/Vienna",
    "skiwelt": "Europe/Vienna",
    "saalbach": "Europe/Vienna",
    "ski-arlberg": "Europe/Vienna",
    "paradiski": "Europe/Paris",
    "killington": "America/New_York", "courchevel": "Europe/Paris", "zermatt": "Europe/Zurich",
    "cortina": "Europe/Rome", "niseko": "Asia/Tokyo", "valle-nevado": "America/Santiago",
}
POINTS = {
    "mayrhofen": (47.1694, 11.845),
    "zillertal": (47.238, 11.9112),
    "thredbo": (-36.4988, 148.2957),
    "perisher": (-36.4032, 148.4011),
    "baqueira": (42.6963, 0.9597),
    "andermatt": (46.6494, 8.6142),
    "laax": (46.8277, 9.2395),
    "arosa": (46.7699, 9.6403),
    "serfaus": (47.0404, 10.5796),
    "schladming": (47.3875, 13.7005),
    "via-lattea": (44.9596, 6.8686),
    "les-sybelles": (45.2385, 6.2549),
    "deux-alpes": (45.0037, 6.1493),
    "alpe-dhuez": (45.1018, 6.0774),
    "grand-massif": (45.9945, 6.7093),
    "megeve": (45.856, 6.6471),
    "crested-butte": (38.89696, -106.94365),
    "kirkwood": (38.67385, -120.06466),
    "fernie": (49.45703, -115.10618),
    "mount-snow": (42.96006, -72.90694),
    "hunter": (42.20313, -74.225),
    "stratton": (43.10125, -72.90763),
    "sugarbush": (44.15237, -72.91127),
    "wildcat": (44.25715, -71.2323),
    "attitash": (44.07382, -71.23547),
    "seven-springs": (40.02276, -79.30301),
    "sunapee": (43.32393, -72.07572),
    "loon": (44.04571, -71.63965),
    "sunday-river": (44.47472, -70.87787),
    "okemo": (43.40727, -72.73328),
    "crans-montana": (46.33566, 7.50115),
    "sun-valley": (43.66598, -114.37304),
    "mt-bachelor": (43.98421, -121.68382),
    "revelstoke": (50.96868, -118.12641),
    "schweitzer": (48.378, -116.62085),
    "taos": (36.5789, -105.45018),
    "june-mountain": (37.75502, -119.07452),
    "solden": (46.9739, 10.9923),
    "grandvalira": (42.5702, 1.6665),
    "hakuba": (36.6997, 137.8264),
    "st-moritz": (46.4889, 9.8276),
    "portes-du-soleil": (46.1748, 6.6973),
    "rusutsu": (42.7431, 140.9054),
    "kitzbuhel": (47.435, 12.3809),
    "stowe": (44.5344, -72.8009),
    "tignes": (45.462, 6.9134),
    "verbier": (46.0924, 7.2432),
    "chamonix": (45.9299, 6.8579),
    "tremblant": (46.2167, -74.5686),
    "sun-peaks": (50.893, -119.898),
    "big-white": (49.725, -118.934),
    "blue-mountain": (44.4996, -80.3178),
    "banff-sunshine": (51.0764, -115.7717),
    "lake-louise": (51.448, -116.1434),
    "crystal-mountain": (46.929, -121.488),
    "stevens-pass": (47.736, -121.089),
    "snoqualmie": (47.419, -121.418),
    "mt-baker": (48.856, -121.673),
    "val-gardena": (46.546, 11.7576),
    "campiglio": (46.2283, 10.8135),
    "ischgl": (47.0021, 10.3093),
    "skiwelt": (47.5007, 12.2831),
    "saalbach": (47.3984, 12.6259),
    "ski-arlberg": (47.1295, 10.2469),
    "paradiski": (45.4992, 6.6781),
    "mammoth": (37.638, -119.032),
    "big-bear": (34.228, -116.890),
    "steamboat": (40.45, -106.77),
    "winter-park": (39.872, -105.779),
    "killington": (43.619, -72.798),
    "courchevel": (45.397, 6.639),
    "zermatt": (45.989, 7.732),
    "cortina": (46.533, 12.088),
    "niseko": (42.863, 140.679),
    "valle-nevado": (-33.34, -70.247),
    "yellowstone-club": (45.237, -111.437),
    "brighton": (40.594, -111.58),
    "solitude": (40.613, -111.604),
    "copper-mountain": (39.479, -106.162),
    "arapahoe-basin": (39.629, -105.875),
    "breckenridge": (39.473, -106.083),
    "keystone": (39.589, -105.954),
    "heavenly": (38.936, -119.919),
    "brian-head": (37.689, -112.841),
    "alta": (40.581, -111.626),
    "telluride": (37.921, -107.842),
    "snowbird": (40.571, -111.652),
    "palisades": (39.19, -120.265),
    "snowmass": (39.191, -106.96),
    "snowbasin": (41.207, -111.87),
    "northstar": (39.253, -120.135),
    "purgatory": (37.625, -107.833),
    "jackson-hole": (43.597, -110.846),
    "big-sky": (45.285, -111.421),
    "whistler-blackcomb": (50.082, -122.946),
    "beaver-creek": (39.585, -106.511),
}
# Official destination URL, local clock and forecast point on a main lift.
# Map-only entries never trigger resort operations or snow-report requests.
DESTINATIONS = {
    "crotched": ("https://www.crotchedmtn.com/", "America/New_York", (43.00658, -71.8782)),
    "hidden-valley-pa": ("https://www.hiddenvalleyresort.com/", "America/New_York", (40.05829, -79.25007)),
    "laurel-mountain": ("https://www.laurelmountainski.com/", "America/New_York", (40.16718, -79.16654)),
    "liberty": ("https://www.libertymountainresort.com/", "America/New_York", (39.75946, -77.37112)),
    "roundtop": ("https://www.skiroundtop.com/", "America/New_York", (40.10505, -76.92334)),
    "whitetail": ("https://www.skiwhitetail.com/", "America/New_York", (39.74418, -77.93837)),
    "jack-frost": ("https://jfbb.com", "America/New_York", (41.11019, -75.64806)),
    "big-boulder": ("https://jfbb.com/", "America/New_York", (41.04706, -75.60134)),
    "mt-brighton": ("https://www.mtbrighton.com/", "America/Detroit", (42.538, -83.80784)),
    "wilmot": ("https://www.wilmotmountain.com/", "America/Chicago", (42.49541, -88.19004)),
    "afton-alps": ("https://www.aftonalps.com/", "America/Chicago", (44.85202, -92.78634)),
    "paoli-peaks": ("https://www.paolipeaks.com/", "America/Indiana/Indianapolis", (38.55669, -86.50898)),
    "alpine-valley": ("https://www.alpinevalleyohio.com/", "America/New_York", (41.52925, -81.26298)),
    "boston-mills": ("https://www.bmbw.com/", "America/New_York", (41.26404, -81.5672)),
    "brandywine": ("https://www.bmbw.com/", "America/New_York", (41.28414, -81.5552)),
    "mad-river": ("https://www.skimadriver.com/", "America/New_York", (40.31636, -83.67344)),
    "hidden-valley-mo": ("https://www.hiddenvalleyski.com/", "America/Chicago", (38.53537, -90.65921)),
    "snow-creek": ("https://skisnowcreek.com/", "America/Chicago", (39.46494, -94.96976)),
    "kicking-horse": ("https://kickinghorseresort.com/", "America/Edmonton", (51.28543, -117.06444)),
    "kimberley": ("https://www.skikimberley.com", "America/Edmonton", (49.68468, -116.01743)),
    "nakiska": ("https://www.skinakiska.com", "America/Edmonton", (50.94849, -115.16581)),
    "mont-sainte-anne": ("https://mont-sainte-anne.com/", "America/Toronto", (47.08107, -70.92077)),
    "stoneham": ("https://ski-stoneham.com/fr-ca/accueil.aspx", "America/Toronto", (47.02941, -71.39446)),
    "eldora": ("https://www.eldora.com/", "America/Denver", (39.93713, -105.59079)),
    "sierra-at-tahoe": ("https://www.sierraattahoe.com/", "America/Los_Angeles", (38.79805, -120.07026)),
    "snow-valley": ("https://www.bigbearmountainresort.com/", "America/Los_Angeles", (34.21774, -117.03523)),
    "alyeska": ("https://www.alyeskaresort.com/", "America/Anchorage", (60.95872, -149.09642)),
    "pico": ("https://www.picomountain.com/", "America/New_York", (43.64627, -72.83798)),
    "sugarloaf": ("https://www.sugarloaf.com/", "America/New_York", (45.0534, -70.32245)),
    "camelback": ("https://www.camelbackresort.com/", "America/New_York", (41.04761, -75.34797)),
    "blue-mountain-pa": ("https://www.skibluemt.com/", "America/New_York", (40.81471, -75.51008)),
    "snowshoe": ("https://www.snowshoemtn.com/", "America/New_York", (38.41908, -80.005)),
    "highlands": ("https://www.highlandsharborsprings.com/", "America/Detroit", (45.47795, -84.94466)),
    "boyne": ("https://www.boynemountain.com/", "America/Detroit", (45.1652, -84.9494)),
    "snowriver": ("https://www.snowriver.com/", "America/Chicago", (46.50163, -89.97719)),
    "lutsen": ("https://www.lutsen.com/", "America/Chicago", (47.66305, -90.72723)),
    "granite-peak": ("https://www.skigranitepeak.com/", "America/Chicago", (44.92358, -89.68748)),
    "red-mountain": ("https://www.redresort.com/", "Etc/GMT+7", (49.10238, -117.84202)),
    "panorama": ("https://www.panoramaresort.com", "America/Edmonton", (50.43894, -116.22101)),
    "silverstar": ("https://www.skisilverstar.com/", "Etc/GMT+7", (50.38624, -119.0355)),
    "cypress": ("https://cypressmountain.com/", "Etc/GMT+7", (49.38937, -123.20406)),
    "norquay": ("https://www.banffnorquay.com/", "America/Edmonton", (51.20856, -115.61039)),
    "le-massif": ("https://www.lemassif.com/", "America/Toronto", (47.2805, -70.59399)),
    "montafon": ("https://www.silvretta-montafon.at", "Europe/Vienna", (47.03641, 9.97842)),
    "hochzillertal": ("https://www.hochzillertal.com/", "Europe/Vienna", (47.28157, 11.86261)),
    "zell-am-see": ("https://www.schmitten.at", "Europe/Vienna", (47.3252, 12.75397)),
    "kaprun": ("https://www.kitzsteinhorn.at/", "Europe/Vienna", (47.26889, 12.73393)),
    "falls-creek": ("https://www.skifalls.com.au/", "Australia/Melbourne", (-36.86206, 147.26971)),
    "hotham": ("https://www.mthotham.com.au/", "Australia/Melbourne", (-36.97554, 147.14404)),
    "buller": ("https://www.mtbuller.com.au/", "Australia/Melbourne", (-37.14078, 146.44809)),
    "coronet-peak": ("https://www.coronetpeak.co.nz/", "Pacific/Auckland", (-44.92308, 168.73112)),
    "remarkables": ("https://www.theremarkables.co.nz/", "Pacific/Auckland", (-45.05263, 168.82372)),
    "mt-hutt": ("https://www.mthutt.co.nz/", "Pacific/Auckland", (-43.48952, 171.53569)),
    "snow-space": ("https://www.snow-space.com/", "Europe/Vienna", (47.34397, 13.37163)),
    "salen": ("https://www.skistar.com/en/ski-destinations/salen", "Europe/Stockholm", (61.15261, 13.16004)),
    "hintertux": ("https://www.hintertuxergletscher.at", "Europe/Vienna", (47.08989, 11.66627)),
    "disentis": ("https://andermatt-sedrun-disentis.ch", "Europe/Zurich", (46.70276, 8.82817)),
    "tonale": ("https://www.pontedilegnotonale.com/", "Europe/Rome", (46.25353, 10.52478)),
    "pejo": ("https://www.skipejo.it/", "Europe/Rome", (46.37723, 10.64462)),
    "paganella": ("https://www.paganella.net/", "Europe/Rome", (46.15431, 11.0137)),
    "monte-bondone": ("https://www.skimontebondone.it/", "Europe/Rome", (46.03352, 11.04702)),
    "alpe-cimbra": ("https://www.alpecimbra.it/de/skigebiet-alpe-cimbra/lavarone-folgaria-skigebiet/46-0.html", "Europe/Rome", (45.8931, 11.19503)),
    "ordino": ("https://www.ordinoarcalis.com/", "Europe/Andorra", (42.62364, 1.49236)),
    "pal-arinsal": ("https://www.palarinsal.com/", "Europe/Andorra", (42.54358, 1.5055)),
    "courmayeur": ("https://www.courmayeur-montblanc.com/", "Europe/Rome", (45.84412, 6.93368)),
    "la-thuile": ("https://www.espacesanbernardo.ski/", "Europe/Rome", (45.69098, 6.93576)),
    "monterosa": ("https://monterosaski.eu/en", "Europe/Rome", (45.87243, 7.8851)),
    "pila": ("https://www.pila.it/", "Europe/Rome", (45.71733, 7.3154)),
    "kronplatz": ("https://www.kronplatz.com/", "Europe/Rome", (46.77306, 11.96887)),
    "tre-cime": ("https://www.dreizinnen.com/de", "Europe/Rome", (46.72485, 12.34502)),
    "latemar": ("https://www.latemar.it/", "Europe/Rome", (46.33392, 11.59062)),
    "san-martino": ("https://www.sanmartino.com/", "Europe/Rome", (46.24866, 11.78864)),
    "gitschberg": ("https://www.gitschberg-jochtal.com", "Europe/Rome", (46.84626, 11.63484)),
    "plose": ("https://www.plose.org/", "Europe/Rome", (46.68693, 11.71673)),
    "alpe-lusia": ("https://www.skiareaalpelusia.it/", "Europe/Rome", (46.33707, 11.70903)),
    "civetta": ("https://www.skicivetta.com/", "Europe/Rome", (46.41314, 12.05492)),
    "carezza": ("https://carezza.it/", "Europe/Rome", (46.43806, 11.56669)),
    "arai": ("https://www.lottehotel.com/arai-resort/en.html", "Asia/Tokyo", (36.9908, 138.17008)),
    "shiga-kogen": ("https://www.shigakogen.gr.jp/", "Asia/Tokyo", (36.75411, 138.51639)),
    "mt-t": ("https://tanigawadake-joch.com/mt-t/", "Asia/Tokyo", (36.82469, 138.95415)),
    "myoko": ("https://www.princehotels.co.jp/ski/myoko/", "Asia/Tokyo", (36.86264, 138.14353)),
    "appi": ("https://www.appi.co.jp/ski/", "Asia/Tokyo", (39.98896, 140.96561)),
    "furano": ("https://www.princehotels.com/en/ski/furano/", "Asia/Tokyo", (43.34035, 142.34286)),
    "nekoma": ("https://www.nekoma.co.jp/", "Asia/Tokyo", (37.5956, 140.03237)),
    "zao": ("https://www.zao-ski.or.jp/", "Asia/Tokyo", (38.15335, 140.42195)),
    "madarao": ("https://www.madarao.jp/", "Asia/Tokyo", (36.84753, 138.28228)),
    "yunding": ("https://www.secretgardenresorts.com/", "Asia/Shanghai", (40.94851, 115.41894)),
    "beidahu": ("https://www.beidahu.com/", "Asia/Shanghai", (43.413, 126.64014)),
    "lake-songhua": ("https://www.ctgii.com/scenic/holiday/1233", "Asia/Shanghai", (43.67156, 126.6217)),
    "yongpyong": ("https://www.yongpyong.co.kr/", "Asia/Seoul", (37.62739, 128.67534)),
    "serre-chevalier": ("https://www.serre-chevalier.com/", "Europe/Paris", (44.93327, 6.54052)),
    "are": ("https://www.skistar.com/en/ski-destinations/are/", "Europe/Stockholm", (63.40709, 13.11315)),
}
for _key, (_site, _zone, _point) in DESTINATIONS.items():
    MAP_ONLY[_key] = _site
    TIME_ZONES[_key] = _zone
    POINTS[_key] = _point

EPIC = {
    "crested-butte": "https://www.skicb.com/the-mountain/mountain-conditions/",
    "attitash": "https://www.attitash.com/the-mountain/mountain-conditions/",
    "wildcat": "https://www.skiwildcat.com/the-mountain/mountain-conditions/",
    "seven-springs": "https://www.7springs.com/the-mountain/mountain-conditions/",
    "sunapee": "https://www.mountsunapee.com/the-mountain/mountain-conditions/",
    "hunter": "https://www.huntermtn.com/the-mountain/mountain-conditions/",
    "mount-snow": "https://www.mountsnow.com/the-mountain/mountain-conditions/",
    "okemo": "https://www.okemo.com/the-mountain/mountain-conditions/",
    "kirkwood": "https://www.kirkwood.com/the-mountain/mountain-conditions/",
    "stowe": "https://www.stowe.com/the-mountain/mountain-conditions/",
    "stevens-pass": "https://www.stevenspass.com/the-mountain/mountain-conditions/",
    "breckenridge": "https://www.breckenridge.com/the-mountain/mountain-conditions/",
    "keystone": "https://www.keystoneresort.com/the-mountain/mountain-conditions/",
    "heavenly": "https://www.skiheavenly.com/the-mountain/mountain-conditions/",
    "northstar": "https://www.northstarcalifornia.com/the-mountain/mountain-conditions/",
    "whistler-blackcomb": "https://www.whistlerblackcomb.com/the-mountain/mountain-conditions/",
    "beaver-creek": "https://www.beavercreek.com/the-mountain/mountain-conditions/",
}
JACKSON = "https://jacksonhole-prod.zaneray.com/api/all.json"
BOYNE_EAST = {
    "loon": ("https://www.loonmtn.com", "lm"),
    "sunday-river": ("https://www.sundayriver.com", "sr"),
}
BIG_SKY = "https://www.bigskyresort.com/api/reportpal?resortName=bs&useReportPal=true"


def eastern_report(resort):
    site, code = BOYNE_EAST[resort]
    return json.loads(parkcity.page(f"{site}/api/reportpal?resortName={code}&useReportPal=true"))


def zone(resort):
    if resort in TIME_ZONES:
        return ZoneInfo(TIME_ZONES[resort])
    if resort in ("northstar", "palisades", "heavenly", "mammoth", "big-bear"):
        return ZoneInfo("America/Los_Angeles")
    return ZoneInfo("Etc/GMT+7") if resort == "whistler-blackcomb" else parkcity.UTAH


def point(resort):
    return ",".join(map(str, POINTS[resort])) if resort != "whistler-blackcomb" else None


def status(value):
    label = re.sub("[^a-z]+", "-", (value or "unknown").lower()).strip("-")
    if label.startswith("closed-"):
        return "closed"
    if "hold" in label:
        return "on-hold"
    if "delay" in label:
        return "delayed"
    return label


def clean(text):
    return " ".join(unescape(re.sub(r"<[^>]+>", " ", text or "")).split())


def report(resort, previous=None):
    if resort in EPIC:
        url = EPIC[resort] + ("lift-and-terrain-status.aspx" if resort in ("stevens-pass", "crested-butte", "okemo", "attitash", "sunapee", "seven-springs") else "terrain-and-lift-status.aspx")
        result = parkcity.terrain(parkcity.page(url), url, previous, point(resort))
        unique = {}
        gates = []
        for item in result["trails"]:
            if resort == "kirkwood" and item["area"] == "Cross Country Center":
                continue
            if resort == "breckenridge" and item["grade"] == "unknown" and "Gate" in item["name"]:
                gates.append(item)
                continue
            # Expressway is a separate trail on each mountain. Keep both statuses.
            if resort == "whistler-blackcomb" and item["name"] == "Expressway":
                item["name"] += " (Blackcomb)" if item["area"] == "7th Heaven" else " (Whistler)"
            if item["name"] == "Roughlock" and item["area"] == "Resort Skiways":
                item["name"] = "Roughlock (Skiway)"
            unique[item["name"]] = item
        if gates:
            closed = [g["name"] for g in gates if g["status"] != "open"]
            result["mountainUpdate"].append(f"Access gates open · {len(gates)-len(closed)}/{len(gates)}")
            if 0 < len(closed) < len(gates):
                result["mountainUpdate"].append("Closed gates · " + ", ".join(closed))
        result["trails"] = list(unique.values())
        return result

    if resort == "mt-baker":
        result = baker_report(parkcity.page(BAKER))
    elif resort == "snoqualmie":
        result = big_sky(json.loads(parkcity.page(SNOQUALMIE)), snoqualmie=True)
    elif resort == "alta":
        result = alta(alta_data("lift-terrain-status"))
    elif resort == "snowbird":
        try:
            update = parkcity.page(SNOWBIRD + "snow-reports")
        except Exception:
            update = ""
        result = snowbird(parkcity.page(SNOWBIRD + "trails"), parkcity.page(SNOWBIRD + "lifts"), update)
    elif resort == "telluride":
        result = telluride(parkcity.page(TELLURIDE))
    elif resort == "big-bear":
        result = big_bear_report()
    elif resort == "sun-peaks":
        result = sun_peaks(parkcity.page(SUN_PEAKS + "lifts-trail-status"))
    elif resort == "big-white":
        result = big_white(parkcity.page(BIG_WHITE + "grooming-report"), parkcity.page(BIG_WHITE + "lift-status-hours"))
    elif resort == "taos":
        result = taos(parkcity.page(TAOS))
    elif resort == "sun-valley":
        result = snowbasin(parkcity.page(SUN_VALLEY))
        result["sourceUrl"] = SUN_VALLEY
    elif resort == "mt-bachelor":
        result = snowbird(parkcity.page(BACHELOR + "trails"), parkcity.page(BACHELOR + "lifts"),
                          parkcity.page(BACHELOR + "snow-reports"), bachelor=True)
        result["sourceUrl"] = "https://www.mtbachelor.com/the-mountain/mountain-report/"
    elif resort in WIDGETS:
        result = palisades(mtnfeed.feed(*WIDGETS[resort][:2]), resort)
    elif resort == "snowmass":
        result = aspen_report()
    elif resort in BOYNE_EAST:
        result = big_sky(eastern_report(resort), east=resort)
    elif resort == "brighton":
        result = big_sky(json.loads(parkcity.page(BRIGHTON)), brighton=True)
    elif resort == "copper-mountain":
        result = snowbird(parkcity.page(COPPER + "trails"), parkcity.page(COPPER + "lifts"),
                          parkcity.page(COPPER + "snow-reports"), copper=True)
    elif resort == "killington":
        result = killington(parkcity.page(KILLINGTON))
    elif resort in MAP_ONLY:
        # No verified operations adapter. A map never implies open terrain.
        folder = Path(__file__).resolve().parents[1] / "public/assets" / resort
        result = json.loads((folder / "catalog.json").read_text())
        for row in result["trails"] + result["lifts"]:
            row.update(status="unknown", groomed=False)
        result.update(fetchedAt=datetime.now(zone(resort)).isoformat(), mapOnly=True,
                      sourceUrl=MAP_ONLY[resort], mountainUpdate=[
                          "Private ski area. Lift, trail and grooming status are unavailable."
                          if resort == "yellowstone-club" else
                          "Check the resort for current lift, trail and grooming status."])
    elif resort == "snowbasin":
        result = snowbasin(parkcity.page(BASIN))
    elif resort in ("purgatory", "brian-head"):
        url = BRIAN_HEAD if resort == "brian-head" else PURGATORY
        result = power_report(parkcity.page(url), url)
    elif resort == "jackson-hole":
        result = jackson(json.loads(parkcity.page(JACKSON)))
    else:
        result = big_sky(json.loads(parkcity.page(BIG_SKY)))
    if resort == "brighton":
        for row in result["trails"]:
            if row["grade"] == "park" and row["name"] == "Lower Majestic":
                row["name"] += " Park"
    if not result["trails"] or not result["lifts"]:
        raise ValueError("Incomplete mountain report")
    result["parks"] = [r for r in result["trails"] if r["grade"] == "park"]
    # The National Weather Service alert endpoint covers US coordinates only.
    us_weather = resort not in MAP_ONLY and resort not in ("sun-peaks", "big-white", "blue-mountain")
    alerts = parkcity.weather_alerts(point(resort)) if us_weather else []
    if alerts is None:
        alerts = [dict(a, saved=True) for a in (previous or {}).get("alerts", []) if a.get("weather")]
    if resort == "mammoth":
        closure = mammoth_suspension(result)
        if closure:
            alerts = [closure, *alerts]
    for lift in result["lifts"]:
        if lift.get("status") in ("on-hold", "delayed"):
            key = re.sub("[^a-z0-9]", "", lift["name"].lower())
            alerts.append(dict(title=lift["name"], text=lift["status"].replace("-", " "),
                               lifts={key: lift["status"]}))
    result["alerts"] = alerts
    return result


def alta_data(page):
    html = parkcity.page(ALTA + page)
    start = re.search(r"window\.Alta\s*=\s*", html)
    if not start:
        raise ValueError("Missing Alta report")
    return json.JSONDecoder().raw_decode(html[start.end():])[0]


def alta(data):
    operations = data["liftStatus"]
    lifts, runs, updates = [], {}, []
    for lift in operations["lifts"]:
        name = lift["name"]
        lifts.append(dict(name=name, area=name, liftType="chairlift", capacity=lift.get("capacity"),
                          status="open" if lift["open"] else "closed", closes=lift.get("closing_at")))
        if lift.get("notes"):
            updates.append(name + " · " + clean(lift["notes"]))
        for run in lift["runs"]:
            # Shared runs occur under multiple lifts. The "Groomed" label
            # can persist even while open is false.
            entry = runs.setdefault(run["id"], dict(
                name=run["name"], grade=run["difficulty"], area=name, areas=[],
                status="open" if run["open"] else "closed", groomed=bool(run["open"] and run["groomed"])))
            entry["areas"].append(name)
    gates = operations.get("accessGates", [])
    if gates:
        opened = [g["name"] for g in gates if g["open"]]
        updates.append("Gates to Snowbird · " + ("Open at " + ", ".join(opened) if opened else "All closed"))
    for alert in data.get("alerts", []):
        if alert.get("publishable") and alert.get("enabled") and alert.get("type") in ("road-status", "parking-status"):
            updates.append(alert["name"] + " · " + clean(alert.get("message") or alert["status"]))
    return dict(fetchedAt=datetime.now(parkcity.UTAH).isoformat(), trails=list(runs.values()), lifts=lifts,
                sourceUrl=ALTA + "lift-terrain-status", mountainUpdate=updates)


def alta_snow(data):
    conditions = data["conditions"]
    stamp = datetime.fromisoformat(conditions["dated_at"]).replace(tzinfo=parkcity.UTAH)
    values = {key: f"{float(conditions[field]):g}″" for key, field in
              (("last24", "last24"), ("base", "base_depth"), ("season", "year_to_date"))
              if conditions.get(field) is not None}
    history = {r["reported_at"]: float(r["new_snow"]) for r in data["weather"]["snowfall"]["history"]
               if r.get("new_snow") is not None}
    # The history is reported by completed local calendar day.
    week = [(stamp.date() - timedelta(days=i)).isoformat() for i in range(1, 8)]
    if all(day in history for day in week):
        values["last7"] = f"{sum(history[day] for day in week):g}″"
    return dict(values=values, updatedAt=stamp.isoformat())


def taos(html):
    # The weather page includes the resort's per-sector report as escaped JSON.
    text = html.replace(r'\"', '"')
    areas, _ = json.JSONDecoder().raw_decode(text, text.index('{"areas":'))
    grades = {"easy": "green", "intermediate": "blue", "expert": "black", "extreme-terrain": "expert"}
    trails, lifts = [], []
    for area in areas["areas"]:
        for row in area["slopes"]:
            grade = "park" if row["difficulty"].startswith("terrain-park") else grades[row["difficulty"]]
            trails.append(dict(name=row["name"], area=area["name"], grade=grade,
                               status="open" if row["open"] else "closed",
                               groomed=row["open"] and str(row.get("conditions")).startswith("grooming")))
        for lift in area["lifts"]:
            name = lift["name"]
            lifts.append(dict(name=name, status=status(lift["status"]),
                              liftType="gondola" if name == "Gondolita" else
                              "conveyor" if name.startswith("Zipper") else lift_type(name)))
    return dict(trails=trails, lifts=lifts, fetchedAt=datetime.now(zone("taos")).isoformat(),
                sourceUrl=TAOS, mountainUpdate=[])


def snowbird(trail_text, lift_text, update, copper=False, bachelor=False):
    grades = {"easiest": "green", "more_difficult": "blue", "most_difficult": "black", "extreme": "expert", "extreme_terrain": "expert"}
    trails, lifts = [], []

    def rows(text):
        for line in text.splitlines():
            if line.startswith("| ") and not line.startswith("| Name |"):
                yield [cell.strip() for cell in line.strip("|").split("|")]

    winter = {"FRONTSIDE", "EASTSIDE", "WESTSIDE", "SUMMIT", "WOODWARD MOUNTAIN PARKS"}
    for name, area, state, difficulty, grooming, *_ in rows(trail_text):
        if bachelor and area not in winter:
            continue
        # The same feed includes a separate summer hiking/biking inventory,
        # including a second Rothman Way without winter grooming.
        if area.endswith(" Trails") or (copper and (area in ("Hiking", "Mountain Biking", "Cross Country Skiing") or difficulty=="N/A")):
            continue
        park = area in ("Woodward Mountain Park", "WOODWARD MOUNTAIN PARKS")
        trails.append(dict(name=name, area=area, grade="park" if park else grades[difficulty],
                           status=status(state), groomed=status(state) == "open" and
                           grooming in ("groomed", "groomed_am", "groomed_pm")))
    for name, area, state, kind, rise, hours, *_ in rows(lift_text):
        if bachelor and area not in winter:
            continue
        lift = dict(name=name, area=area, status=status(state),
                    liftType={"carpet": "conveyor", "tram": "tram"}.get(kind, "chairlift"),
                    capacity={"quad": 4, "double": 2}.get(kind))
        end = re.search(r"(\d+)(?::(\d+))? pm$", hours)
        if end:
            lift["closes"] = f"{int(end[1]) % 12 + 12}:{end[2] or '00'}"
        lifts.append(lift)
    paragraphs = update.partition("Written Report Information:")[2].split("\n\n")
    return dict(fetchedAt=datetime.now(parkcity.UTAH).isoformat(), trails=trails, lifts=lifts,
                sourceUrl=("https://www.coppercolorado.com/the-mountain/trail-lift-info/winter-trail-report/" if copper
                           else "https://www.snowbird.com/the-mountain/mountain-report/lift-trail-report/"),
                mountainUpdate=[clean(p) for p in paragraphs if len(clean(p)) > 30 and not p.strip().startswith("**")])


def telluride(html):
    grades = {"novice": "green", "advanced_novice": "green", "intermediate": "blue",
              "advanced_intermediate": "blue", "expert": "black", "extreme": "expert"}
    trails, lifts = [], []
    for row in re.findall(r"<tr\b[^>]*>(.*?)</tr>", html, re.S):
        cells = re.findall(r"<td\b[^>]*>(.*?)</td>", row, re.S)
        if len(cells) < 4 or "tsr-report-app-icon-" not in cells[0]:
            continue
        name, area, hours = map(clean, cells[1:4])
        kind = "gondola" if name == "Chondola" or "Gondola" in name else lift_type(name)
        state = re.search(r"tsr-report-app-icon-([\w-]+)", cells[0])[1]
        lift = dict(name=name, area=area, liftType=kind, status=status(state))
        end = re.search(r"(\d+):(\d+)pm$", hours)
        if end:
            lift["closes"] = f"{int(end[1]) % 12 + 12}:{end[2]}"
        lifts.append(lift)
    sections = re.split(r'tsr-report-app-trail-list-lift">\s*<h4>(.*?)</h4>', html, flags=re.S)
    for area, section in zip(sections[1::2], sections[2::2]):
        for attrs, content in re.findall(r'tsr-report-app-trail-list-trail"([^>]*)>(.*?)</p>', section, re.S):
            info = dict(re.findall(r'data-(\w+)="([^"]*)"', attrs))
            level, name = info["level"], clean(content)
            state = "on-hold" if info["hold"] == "1" else "closed" if info["closed"] == "1" else "open"
            park = name.startswith("Hoot Brown") or name == "Beginner Park"
            trails.append(dict(name=name, area=clean(area), grade="park" if park else grades[level],
                               doubleBlue=level == "advanced_intermediate", status=state,
                               groomed=state == "open" and info["groomed"] == "1"))
    return dict(fetchedAt=datetime.now(parkcity.UTAH).isoformat(), trails=trails, lifts=lifts,
                sourceUrl=TELLURIDE, mountainUpdate=[])


def measured_snow(resort, text):
    if resort in ("snowbird", "copper-mountain", "mt-bachelor"):
        labels = dict(last24="24 Hour Total", last48="48 Hour Total", last7="7 Day Total",
                      base="Base Depth", season="Season Total")
        timestamp = re.search(r"Published Date: ([\d :-]+)", text)
        fmt = "%Y-%m-%d %H:%M:%S"
    else:
        text = clean(text)
        labels = dict(last24="Last 24 hours", last48="Last 48 hours", last7="Last 7 days",
                      base="Snow depth", season="Season total")
        timestamp = re.search(r"Last Updated: (\w+ \d+, \d+ at \d+:\d+[ap]m)", text, re.I)
        fmt = "%B %d, %Y at %I:%M%p"
    values = {}
    for field, label in labels.items():
        match = re.search(r"\b" + label + r":?\s+(\d+(?:\.\d+)?)", text, re.I)
        if match:
            values[field] = match[1] + "″"
    if not values:
        raise ValueError("Missing snow totals")
    stamp = datetime.strptime(timestamp[1].strip(), fmt).replace(tzinfo=zone(resort)) if timestamp else None
    return dict(values=values, updatedAt=stamp.isoformat() if stamp else None)


def mammoth_suspension(result):
    """Trail rows can lag an explicit, dated shutdown in the resort bulletin."""
    if not result["lifts"] or any(lift["status"] != "closed" for lift in result["lifts"]):
        return None
    now = datetime.fromisoformat(result["fetchedAt"]).astimezone(zone("mammoth"))
    day = f"{now:%B} {now.day}, {now.year}"
    statement = re.compile(r"all operations at Mammoth Mountain are suspended for the remainder of the day", re.I)
    if not any(day in text[:55] and statement.search(text) for text in result["mountainUpdate"]):
        return None
    for trail in result["trails"]:
        trail.update(status="closed", groomed=False)
    tomorrow = (now + timedelta(days=1)).replace(hour=0, minute=0, second=0, microsecond=0)
    return dict(title="Operations suspended", resortClosed=True, expiresAt=tomorrow.isoformat(),
                text="Mammoth Mountain suspended all operations for the rest of the day.")


def killington(html):
    """Use the global lift list once and read individual alpine trail cards."""
    grades = {"green": "green", "blue": "blue", "black": "black", "double_black": "expert"}
    lifts, trails = {}, {}
    for card in html.split('class="item lift-card lift-row"')[1:]:
        label = re.search(r'class="lift-name">\s*<span[^>]*>.*?</span>\s*([^<]+)</div>', card, re.S)
        state = re.search(r'data-lift-status="([^"]+)"', card.partition(">")[0])
        if state and label:
            name = clean(label[1])
            kind = "conveyor" if 'data-lift-type="Carpet"' in card.partition(">")[0] else lift_type(name)
            lifts.setdefault(name, dict(name=name, status=status(state[1]), liftType=kind))
    for card in html.split('class="item trail-card trail-row"')[1:]:
        attrs = dict(re.findall(r'data-([a-z-]+)="([^"]*)"', card.partition(">")[0]))
        if attrs.get("type") not in ("alpine_trail", "terrain_park_trail"):
            continue
        label = re.search(r'class="trail-name">([^<]+)</span>', card)
        if not label:
            continue
        name = clean(label[1])
        state = status(attrs.get("trail-status"))
        grade = "park" if attrs["type"] == "terrain_park_trail" else grades.get(attrs.get("difficulty"), "unknown")
        groomed = state == "open" and "trail-feature::groomed" in attrs.get("filter-values", "").split("|")
        trails[name] = dict(name=name, grade=grade, status=state, groomed=groomed)
    return dict(trails=list(trails.values()), lifts=list(lifts.values()), sourceUrl=KILLINGTON,
                fetchedAt=datetime.now(zone("killington")).isoformat(), mountainUpdate=[])


BIG_BEAR_AREAS = ("Snow Summit", "Bear Mountain")


def big_bear_report():
    """The two ski areas share a feed and reuse chair numbers. Keep each lift distinct."""
    result = dict(trails=[], lifts=[], mountainUpdate=[], areaUpdates={}, sourceUrl=BIG_BEAR,
                  fetchedAt=datetime.now(zone("big-bear")).isoformat())
    for area in BIG_BEAR_AREAS:
        part = palisades(mtnfeed.feed(WIDGETS["big-bear"][0], area), "big-bear")
        if not part["trails"] or not part["lifts"]:
            raise ValueError(f"Incomplete report for {area}")
        for kind in ("trails", "lifts"):
            for item in part[kind]:
                item["area"] = area
                if kind == "lifts":
                    item["name"] = area + " · " + item["name"]
                result[kind].append(item)
        result["areaUpdates"][area] = part["mountainUpdate"]
        result["mountainUpdate"].extend(part["mountainUpdate"])
    return result


def palisades(data, resort="palisades"):
    """Keep both base areas and the two directions of the connector distinct."""
    grades = {**deervalley.GRADES, "Park": "park", "Halfpipe": "park", "BlueBlackSquare": "blue",
              "ExtremeTerrain": "expert", "PurpleStar": "park"}
    hardware = {"Tram": "tram", "Gondola": "gondola", "Funitel": "gondola", "Cabriolet": "gondola",
                "Rope Tow": "surface", "Sled": "surface", "Magic Carpet": "conveyor"}
    duplicates = {"Sun Bowl", "Summer Road", "Yellow Trail", "High Traverse", "Rock Garden"}
    trails, lifts = [], []
    now = datetime.now(zone(resort))
    for area in data["MountainAreas"]:
        group = area["Name"]
        if group in ("Nordic", "Cross Country Trails", "Boundary Access Gates", "Snowshoe Trails", "Uphill Routes"):
            continue
        alpine = group in ("Summit Peak", "Scott/Lakeview Peak", "Sherwood Bowl")
        for row in area["Trails"]:
            if row["TrailIcon"] in ("UphillArrow", "Snowshoe"):
                continue
            state = status(row["StatusEnglish"])
            name = row["Name"].strip()
            if resort == "june-mountain" and name == "Surprise Fun Zone":
                row = dict(row, TrailIcon="Park")
            if resort == "palisades" and name in duplicates:
                name += " (Alpine)" if alpine else " (Palisades)"
            trails.append(dict(name=name, area=group, grade=grades.get(row["TrailIcon"], "unknown"),
                               status=state, groomed=state == "open" and
                               row.get("Grooming") in ("Yes", "First Shift", "Second Shift", "Nightly")))
            if row["TrailIcon"] == "BlueBlackSquare":
                trails[-1]["doubleBlue"] = True
        for row in area["Lifts"]:
            state = status(row["StatusEnglish"])
            kind = row["LiftType"]
            lift = dict(name=row["Name"].strip(), area=group, status=state, liftType=hardware.get(kind, "chairlift"),
                        capacity=deervalley.CAPACITY.get(kind))
            if state == "open-to-mid-station-only":
                lift.update(status="open", midOnly=True)
            close = (row.get("Hours") or {}).get(now.strftime("%A"), {}).get("Close")
            if re.fullmatch(r"\d{1,2}:\d{2} [AP]M", close or ""):
                lift["closes"] = datetime.strptime(close, "%I:%M %p").strftime("%H:%M")
            lifts.append(lift)
    snow = data["SnowReport"]
    updates = [clean(snow.get(k)) for k in ("Alert", "LiftNotification")]
    updates.extend(clean(p) for p in re.split(r"</(?:p|div)>", (snow.get("Report") or "").split("<ul>")[0]))
    return dict(fetchedAt=now.isoformat(), trails=trails, lifts=lifts,
                mountainUpdate=[v for v in updates if v and v != "--"],
                sourceUrl=WIDGETS[resort][2])


def sun_peaks(html):
    grades = {"1": "green", "2": "blue", "3": "black", "4": "expert", "5": "park", "6": "black"}
    trails, lifts = [], []
    for kind, classes, row in re.findall(r'<article[^>]*node-type-(lift|trail) ([^>]+)>(.*?)</article>', html, re.S):
        title = re.search(r'field--name-title[^>]*>([^<]+)', row)
        if not title:
            raise ValueError("Missing Sun Peaks name")
        name = clean(title[1])
        groomed = 'icon-tick groomed' in row
        if "icon-close" in row:
            state = "closed"
        elif "icon-hold" in row:
            state = "on-hold"
        else:
            state = "open" if groomed or "icon-open" in row else "unknown"
        if kind == "lift":
            name = name.removesuffix(" Chairlift")
            lifts.append(dict(name=name, liftType="poma" if "Platter" in name else lift_type(name),
                              area="Sun Peaks", status=state))
        else:
            mountain = re.search(r'cat-([a-z-]+) ', classes)
            level = re.search(r'icon-trail_(\d)-', row)
            area = mountain[1].replace("-", " ").title() if mountain else "Sun Peaks"
            trails.append(dict(name=name, grade=grades.get(level[1], "unknown") if level else "unknown",
                               area=area, status=state, groomed=state == "open" and groomed))
    if (len(lifts) < 8 or len(trails) < 120 or not any(t["status"] != "unknown" for t in trails)
            or not any(lift["status"] != "unknown" for lift in lifts)):
        raise ValueError("Incomplete Sun Peaks status table")
    return dict(trails=trails, lifts=lifts, sourceUrl=SUN_PEAKS + "lifts-trail-status",
                fetchedAt=datetime.now(zone("sun-peaks")).isoformat(), mountainUpdate=[])


def big_white(grooming, operations):
    trails, lifts = [], []

    def lift_name(raw):
        return clean(raw).replace("’", "'").removesuffix(" (free access)")

    for icon, raw in re.findall(r'columns (\w+)_icon">\s*<strong[^>]*>([^<]+)', operations):
        name = lift_name(raw)
        kind = {"Beginner Area Lifts": "conveyor", "Tube Park Lift": "surface"}.get(name, lift_type(name))
        lifts.append(dict(name=name, area="Big White", liftType=kind,
                          status=icon if icon in ("open", "closed") else "unknown"))
    for panel in grooming.split('<div class="panel">')[1:]:
        heading = re.search(r'<strong[^>]*>([^<]+)', panel)
        if not heading:
            continue
        for row in panel.split('class="row run-line">')[1:]:
            title = re.search(r'columns run-name">\s*([^<]+)', row)
            level = re.search(r'/grooming/(\w+)_run\.png', row)
            icon = re.search(r'/grooming/(\w+)_icon\.png', row)
            if not title or not level or not icon:
                raise ValueError("Incomplete Big White run")
            state = {"open": "open", "groomed": "open", "closed": "closed"}.get(icon[1], "unknown")
            name = clean(title[1]).replace("’", "'")
            if name in ("Nordic Trails", "Ice Skating Rink"):
                continue
            grade = "expert" if level[1] == "double_black" else level[1]
            trails.append(dict(name=name, area=lift_name(heading[1]), grade="park" if name == "TELUS Park" else grade,
                               status=state, groomed=icon[1] == "groomed"))
    if (len(lifts) < 10 or len(trails) < 90 or not any(t["status"] != "unknown" for t in trails)
            or not any(lift["status"] != "unknown" for lift in lifts)):
        raise ValueError("Incomplete Big White report")
    return dict(trails=trails, lifts=lifts, sourceUrl=BIG_WHITE + "grooming-report",
                fetchedAt=datetime.now(zone("big-white")).isoformat(), mountainUpdate=[])


def bc_snow(resort, html):
    # Read only the resort's metric fields. Echo Base displays inches.
    text = clean(re.sub(r"<!--.*?-->", "", html, flags=re.S))
    labels = ({"last24": "24 Hr", "last48": "48 Hr", "last7": "7 Days", "base": "Mid Mountain"}
              if resort == "sun-peaks" else
              {"last24": "New Snow (24hrs)", "last7": "New Snow (7 Days)",
               "base": "Alpine snow Base", "season": "Cumulative snowfall"})
    values = {}
    for key, label in labels.items():
        match = re.search(re.escape(label) + r"\s*(\d+(?:\.\d+)?)\s*cm\b", text, re.I)
        if match:
            values[key] = f"{float(match[1])/2.54:.1f}".removesuffix(".0") + "″"
    if not values:
        raise ValueError("Missing metric snow measurements")
    return dict(values=values)


def lift_type(name):
    for text, kind in (("carpet", "conveyor"), ("gondola", "gondola"), ("tram", "tram"),
                       ("t-bar", "t-bar"), ("surface", "surface"), ("rope", "rope tow")):
        if text in name.lower():
            return kind
    return "chairlift"


ASPEN_AREAS = {"snowmass": "Snowmass", "ajax": "Ajax", "aspen-highlands": "Highlands", "buttermilk": "Buttermilk"}
ASPEN_POINTS = {"ajax": (39.168, -106.820), "aspen-highlands": (39.158, -106.863), "buttermilk": (39.194, -106.87)}


def aspen_report():
    """Refresh all four mountains together. A partial feed cannot replace a good snapshot."""
    result = dict(trails=[], lifts=[], areaUpdates={}, mountainUpdate=[],
                  sourceUrl="https://www.aspensnowmass.com/four-mountains",
                  fetchedAt=datetime.now(zone("snowmass")).isoformat())
    for slug, label in ASPEN_AREAS.items():
        part = snowmass(snowmass_feed("GroomingReport", slug), snowmass_feed("LiftStatus", slug))
        if not part["trails"] or not part["lifts"]:
            raise ValueError("Incomplete Aspen Snowmass feed for " + label)
        for kind in ("trails", "lifts"):
            for row in part[kind]:
                # Stable names keep similarly named runs independent, even on partial days.
                if (slug, row["name"]) in {("buttermilk", "Ridge Trail"), ("ajax", "Jim's")}:
                    row["name"] += " (" + row["grade"].title() + ")"
                if slug != "snowmass" and row["name"].lower() in {"powerline", "buckskin", "ptarmigan", "norway", "mousetrap"}:
                    row["name"] += " (" + label + ")"
                row["area"] = label
                result[kind].append(row)
        result["areaUpdates"][label] = part["mountainUpdate"]
    return result


def snowmass_feed(name, resort="snowmass"):
    return json.loads(parkcity.page(f"https://www.aspensnowmass.com/AspenSnowmass/{name}/Feed?mountain={ASPEN[resort]}"))


def snowmass(grooming, operations):
    grades = {"beginner": "green", "intermediate": "blue", "advanced": "black",
              "expert": "expert", "extreme": "expert", "terrain-park": "park"}
    trails, lifts = [], []
    for area in grooming["areas"]:
        if area["name"] == "Uphill Routes":
            continue
        for row in area["trails"]:
            trails.append(dict(name=row["name"].strip(), area=area["name"], grade=grades[row["difficulty"]],
                               status="open" if row["isOpen"] else "closed",
                               groomed=bool(row["isOpen"] and row["isGroomed"])))
    for row in operations["liftStatuses"]:
        name = row["liftName"]
        lifts.append(dict(name=name, area=row["area"], liftType=lift_type(name), status=status(row["status"])))
    return dict(fetchedAt=datetime.now(parkcity.UTAH).isoformat(), trails=trails, lifts=lifts,
                sourceUrl="https://www.aspensnowmass.com/four-mountains/snowmass/snow-and-grooming-report",
                mountainUpdate=list(filter(None, [clean(grooming.get("noonGroom"))])))


def snowbasin(html):
    grades = {"easy": "green", "moderate": "blue", "difficult": "black",
              "most-difficult": "expert", "terrain-park": "park"}
    trails, lifts = [], []
    sections = re.split(r'class="accordion__toggle js-accordion__toggle[^"]*"[^>]*>([^<]*)', html)
    for title, section in zip(sections[1::2], sections[2::2]):
        area = clean(title)
        if area == "Access Gates":
            continue
        for kind, table in re.findall(r'<table class="mc__table mc-(trails|lifts)__table[^>]*>(.*?)</table>', section, re.S):
            for row in re.findall(r'<tr[^>]*>(.*?)</tr>', table, re.S):
                cells = re.findall(r'<td[^>]*>(.*?)</td>', row, re.S)
                if not cells or not clean(cells[0]):
                    continue
                icons = re.findall(r'mc__icon-([a-z-]+)', row)
                state = status(next((s for s in icons if s in ("open", "closed", "hold", "on-hold",
                                                               "delayed", "scheduled", "expected")), None))
                name = clean(cells[0])
                if kind == "lifts":
                    lifts.append(dict(name=name, status=state, liftType=lift_type(clean(cells[1]) + " " + name)))
                else:
                    grade = next((grades[i] for i in icons if i in grades), None)
                    if grade:
                        trails.append(dict(name=name, status=state, area=area, grade=grade,
                                           groomed=state == "open" and "groomed" in icons))
    summary = re.search(r'forecast-text">.*?<p\b[^>]*>(.*?)</p>', html, re.S)
    return dict(fetchedAt=datetime.now(parkcity.UTAH).isoformat(), sourceUrl=BASIN, trails=trails,
                lifts=lifts, mountainUpdate=[clean(summary[1])] if summary else [])


def power_report(html, url):
    parser = snowbowl.ReportParser()
    parser.feed(html)
    parser.close()
    for trail in parser.trails:
        trail["area"] = trail.pop("access", None)
        # Brian Head lists the park in Blackfoot's blue trails table.
        if url == BRIAN_HEAD and trail["name"] == "Overtime/Giant Steps Terrain Park":
            trail["grade"] = "park"
        if trail["grade"] == "double-blue":
            trail.update(grade="blue", doubleBlue=True)
        if trail["grade"] in ("double-black", "double-black-extreme-terrain"):
            trail["grade"] = "expert"
        trail["groomed"] = trail["status"] == "open" and trail["groomed"]
    for lift in parser.lifts:
        lift["liftType"] = lift_type(lift["name"])
    parks = [dict(row, grade="park", groomed=False, area="Terrain parks") for row in parser.parks]
    return dict(fetchedAt=datetime.now(parkcity.UTAH).isoformat(), sourceUrl=url,
                trails=parser.trails + parks, lifts=parser.lifts,
                mountainUpdate=[clean(p) for p in "".join(parser.message).split("\n\n") if clean(p)])


def jackson(data):
    grades = dict(GREEN_CIRCLE="green", BLUE_SQUARE="blue", DOUBLE_BLUE_SQUARE="blue",
                  BLACK_DIAMOND="black", DOUBLE_BLACK_DIAMOND="expert", TERRAIN_PARKS="park")
    trails, lifts = [], []
    for row in data["trails"].values():
        state = status(row.get("openingStatus"))
        trails.append(dict(name=row["name"], grade=grades[row["trailLevel"]], status=state,
                           doubleBlue=row["trailLevel"] == "DOUBLE_BLUE_SQUARE",
                           groomed=state == "open" and (row.get("groomingStatus") or "").startswith("Groomed")))
    for row in data["lifts"].values():
        kind = row["liftType"].lower()
        lifts.append(dict(name=row["name"], status=status(row.get("openingStatus")),
                          liftType=kind if kind in ("gondola", "tram") else "chairlift"))
    snow = data["snow"]
    updates = [clean(snow.get("psa")), clean(snow.get("detail"))]
    if str(snow.get("inversion")).lower() == "true":
        updates.insert(0, clean(snow.get("inversionMessage")))
    return dict(fetchedAt=data["respTimestamp"], sourceUrl="https://www.jacksonhole.com/mountain-report",
                trails=trails, lifts=lifts, mountainUpdate=list(filter(None, updates)))


def baker_report(html):
    """Baker posts a dated operating plan, not live trail or chair status."""
    catalog = Path(__file__).resolve().parents[1] / "public/assets/mt-baker/catalog.json"
    result = json.loads(catalog.read_text())
    date = re.search(r'conditions-update_ops_show_date[^>]*>\s*([^<]+)', html)
    if not date:
        raise ValueError("Missing Baker operations date")
    day = datetime.strptime(date[1].strip(), "%B %d, %Y").date()
    plan = {}
    for row in re.findall(r"<tr\b[^>]*>(.*?)</tr>", html, re.S):
        lift = re.search(r'(?:chair|tow)-num">\s*([1-8]|HM|WS)\s*<', row)
        state = re.search(r'lift-status[^>]*>.*?status-icon status-([a-z-]+)', row, re.S)
        if lift and state:
            name = {"HM": "Heather Meadows Tow", "WS": "White Salmon Tow"}.get(lift[1], "Chair " + lift[1])
            plan[name] = {"open": "planned", "closed": "not-planned"}.get(state[1], "unknown")
    if not any(name.startswith("Chair ") for name in plan):
        raise ValueError("Missing Baker chair plan")
    for lift in result["lifts"]:
        lift["status"] = plan.get(lift["name"], "unknown")
    for trail in result["trails"]:
        trail.update(status="unknown", groomed=False)
    expected = ", ".join(name for name, state in plan.items() if state == "planned")
    message = "Lift plan for " + day.strftime("%a, %b %d") + " · " + (expected or "No openings listed")
    result.update(fetchedAt=datetime.now(zone("mt-baker")).isoformat(), sourceUrl=BAKER,
                  planDate=day.isoformat(), mountainUpdate=[message, "Individual trail openings and grooming are unreported."])
    return result


def baker_snow(html):
    values = {}
    for field, key in (("snow_24", "last24"), ("snow_48", "last48"), ("base_hm", "base")):
        match = re.search(r'conditions-stat_' + field + r' unit-i">\s*([0-9.]+)<', html)
        if match and parkcity.inches(match[1]):
            values[key] = match[1] + "″"
    if not values:
        raise ValueError("Missing Baker measurements")
    date = re.search(r'conditions-reportdate[^>]*>([^<]+)', html)
    time = re.search(r'Last Updated\s*</span>\s*([^<]+)', html)
    result = dict(values=values, conditions="Base at Heather Meadows")
    if date and time:
        stamp = datetime.strptime(date[1].strip() + " " + time[1].strip(), "%B %d, %Y %I:%M %p")
        result["updatedAt"] = stamp.replace(tzinfo=zone("mt-baker")).isoformat()
    return result


def big_sky(data, brighton=False, snoqualmie=False, east=None):
    grades = {"beginner": "green", "intermediate": "blue", "advanced intermediate": "blue",
              "advanced": "black", "expert": "expert", "high exposure": "expert"}
    trails, lifts = [], []
    for area in data["facilities"]["areas"]["area"]:
        if east and area["name"].lower() in ("uphill routes", "nordic"):
            continue
        if snoqualmie and area["name"] not in {"Alpental", "Summit West", "Summit Central", "Summit East", "Terrain Parks"}:
            continue
        for row in area["trails"]["trail"] or []:
            state = status(row["status"])
            level = row["difficultyIcon"] if brighton or snoqualmie or east else row["difficulty"]
            trails.append(dict(name=row["name"], status=state, grade=grades[level], area=area["name"],
                               groomed=state == "open" and bool(row["groomed"]),
                               doubleBlue=level == "advanced intermediate", tripleBlack=level == "high exposure"))
        for row in (area["freestyleTerrain"]["parks"] or {}).get("park", []):
            # Loon publishes independent grooming and park-feature statuses for the same slope.
            name = "Loon Mountain Park Features" if east == "loon" and row["name"] == "Loon Mountain Park" else row["name"]
            trails.append(dict(name=name, status=status(row["status"]), area=area["name"],
                               grade="park", groomed=False))
        for row in area["lifts"]["lift"] or []:
            kind = row["type"].lower()
            if "carpet" in row["name"].lower() or "carpet" in kind:
                kind = "conveyor"
            if "tram" in row["name"].lower():
                kind = "tram"
            lifts.append(dict(name=row["name"], status=status(row["status"]), area=area["name"],
                              liftType=kind, capacity=row.get("capacity"), closes=row.get("closeTime")))
    updates = [clean(row["text"]) for row in data["comments"]["comment"] if row.get("text")]
    return dict(fetchedAt=data["updated"], trails=trails, lifts=lifts,
                sourceUrl=BOYNE_EAST[east][0] + "/mountain-report" if east else
                "https://www.summitatsnoqualmie.com/mountain-report" if snoqualmie else
                "https://www.brightonresort.com/conditions" if brighton else "https://www.bigskyresort.com/current-conditions", mountainUpdate=updates)


def snowfall(resort, area=None):
    if resort == "mt-baker":
        return baker_snow(parkcity.page(BAKER))
    if resort in ("sun-peaks", "big-white"):
        url = SUN_PEAKS + "weather-snow-report" if resort == "sun-peaks" else BIG_WHITE + "daily-snow-report"
        return bc_snow(resort, parkcity.page(url))
    if resort == "taos":
        text = clean(parkcity.page(TAOS))
        fields = {"24 Hours": "last24", "48 Hours": "last48", "7 Day": "last7", "Base Depth": "base"}
        values = {fields[k]: v + "″" for k, v in re.findall(r'(24 Hours|48 Hours|7 Day|Base Depth)\s*(\d+)"', text)}
        return dict(values=values) if values else None
    if resort == "mt-bachelor":
        return measured_snow(resort, parkcity.page(BACHELOR + "snow-reports"))
    if resort in MAP_ONLY or resort == "killington":
        return None
    if resort == "copper-mountain":
        return measured_snow(resort, parkcity.page(COPPER + "snow-reports"))
    if resort == "alta":
        return alta_snow(alta_data("weather"))
    if resort in ("telluride", "snowbird"):
        return measured_snow(resort, parkcity.page(TELLURIDE if resort == "telluride" else SNOWBIRD + "snow-reports"))
    if resort in WIDGETS:
        slug, name, _ = WIDGETS[resort]
        snow = mtnfeed.feed(slug, area or name)["SnowReport"]
        mid = snow["MidMountainArea"]
        if resort in ("big-bear", "schweitzer", "june-mountain") and not parkcity.inches(mid.get("BaseIn")):
            mid = snow.get("BaseArea") or mid
        values = dict(last24=mid.get("Last24HoursIn"), last48=mid.get("Last48HoursIn"),
                      last7=mid.get("Last7DaysIn"), base=mid.get("BaseIn"), season=snow.get("SeasonTotalIn"))
        return dict(values={k: str(v) + "″" for k, v in values.items() if parkcity.inches(v)},
                    conditions=clean(snow.get("BaseConditions")) if snow.get("BaseConditions") != "--" else "",
                    updatedAt=datetime.fromisoformat(snow["LastUpdate"]).isoformat())
    if resort in ("purgatory", "brian-head"):
        host, site_id = ("www.brianhead.com", 7) if resort == "brian-head" else ("www.purgatory.ski", 2)
        url = f"https://{host}/wp-content/uploads/sites/{site_id}/m-json/weather.json"
        weather = json.loads(parkcity.page(url))
        return snowbowl.reported_snow(weather, zone(resort))
    if resort in ("snowbasin", "sun-valley"):
        fields = {"Base": "base", "24 hours": "last24", "48 hours": "last48", "Season": "season", "7 days": "last7"}
        rows = re.findall(r'<h3 class="mc__heading mc__h3">([^<]+)</h3>\s*<p class="mc__num mc__num-lg">(\d+)(?:&#8221;|″|")',
                          parkcity.page(BASIN if resort == "snowbasin" else SUN_VALLEY))
        values = {fields[k]: v + "″" for k, v in rows if k in fields}
        if not values:
            raise ValueError("Missing snow totals")
        return dict(values=values)
    if resort in ASPEN:
        snow = snowmass_feed("SnowReport", resort)
        values = [snow[field]["inches"] for field in ("snow24Hours", "snow48Hours", "snow7Days", "snowBase")]
        stamp = datetime.strptime(snow["lastUpdated"], "%I:%M %p %b %d, %Y").replace(tzinfo=zone(resort)).isoformat()
    elif resort == "jackson-hole":
        data = json.loads(parkcity.page(JACKSON))
        snow = data["snow"]["midMountain"]
        fields = ["newSnowLast24H", "newSnowLast48H", "newSnowLast7D", "totalSnowDepth", "seasonTotalSnow"]
        values = [(snow.get(field) or {}).get("value") for field in fields]
        stamp = data["lastModified"]
    elif resort in ("big-sky", "brighton", "snoqualmie") or resort in BOYNE_EAST:
        urls = {"brighton": BRIGHTON, "snoqualmie": SNOQUALMIE, "big-sky": BIG_SKY}
        data = eastern_report(resort) if resort in BOYNE_EAST else json.loads(parkcity.page(urls[resort]))
        stations = data["currentConditions"]["resortLocations"]["location"]
        snow = next(r for r in stations if r["name"] == "Alpental") if resort == "snoqualmie" else stations[0]
        fields = ["snow24Hours", "snow48Hours", "snow7Days", "base", "snowSeasonTotal"]
        values = [(snow.get(field) or {}).get("inches") for field in fields]
        stamp = data["updated"]
        if resort == "snoqualmie":
            # The upstream can send a placeholder zero for a missing weekly total.
            week = parkcity.inches(values[2])
            if week and any(parkcity.inches(v) and parkcity.inches(v)[0] > week[1] for v in values[:2]):
                values[2] = None
            return dict(values={k: str(v) + "″" for k, v in zip(parkcity.TOTALS, values) if parkcity.inches(v)},
                        updatedAt=stamp, conditions="Measured at Alpental")
    else:
        page = "weather-report.aspx" if resort in ("stevens-pass", "crested-butte", "mount-snow") else "snow-and-weather-report.aspx"
        snow = parkcity.field(parkcity.page(EPIC[resort] + page), "snowReportData")
        values = [(snow.get(field) or {}).get("Inches") for field in parkcity.TOTALS.values()]
        text = re.sub(r" [EMP][SD]T$", "", snow["LastUpdatedText"])
        stamp = datetime.strptime(text, "Updated %B %d, %Y at %I:%M %p").replace(tzinfo=zone(resort)).isoformat()
    return dict(values={k: str(v) + "″" for k, v in zip(parkcity.TOTALS, values) if parkcity.inches(v)},
                updatedAt=stamp)


def forecast(resort, previous=None):
    if resort == "snowmass":
        areas = {}
        for slug, coords in ASPEN_POINTS.items():
            areas[slug] = mountain_forecast(slug, coords, (previous or {}).get("areas", {}).get(slug))
        return dict(mountain_forecast(resort, POINTS[resort], previous), areas=areas)
    if resort != "big-bear":
        return mountain_forecast(resort, POINTS[resort], previous)
    # Keep both locations and their measured totals in one offline snapshot.
    summit = mountain_forecast(resort, POINTS[resort], previous, "Snow Summit")
    bear = mountain_forecast(resort, (34.222, -116.860), (previous or {}).get("bear"), "Bear Mountain")
    return {**summit, "bear": bear}


def mountain_forecast(resort, coordinates, previous, area=None):
    previous = previous or {}
    now = datetime.now(zone(resort))
    hourly = outlook.hourly_at(*coordinates, now.tzinfo)
    days = outlook.model_days(hourly, [now.date() + timedelta(days=i) for i in range(10)])
    for day in days[:5]:
        del day["extended"]
    retain_today(days, previous.get("days", []), now, {}, None)
    try:
        snow = snowfall(resort, area)
    except Exception as error:
        print(f"{resort}: snow report unavailable ({error})")
        snow = previous.get("reportedSnow")
    return dict(fetchedAt=now.isoformat(), updatedAt=now.isoformat(), sourceUrl="https://open-meteo.com/",
                source="Open-Meteo", days=days, daysOutlookAt=now.isoformat(), reportedSnow=snow,
                modelSnow5d=outlook.recent_snow(hourly, now))
