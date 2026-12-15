/**
 * Real Official Broadcast TV Channel Logo Catalog & Multi-Stage Resolver.
 *
 * - Maps 160+ real Indian, Pakistani, Sports, News, Movies, Kids, Music, Bhakti, Regional & World TV channels
 *   to verified real PNG broadcast logos (tv-logo/tv-logos CDN).
 * - Automatically proxies `http://` logos through `/api/iptv/logo?url=...` so HTTPS mixed-content never blocks them.
 * - Provides ordered fallback candidates:
 *     1) Original channel `logoUrl` (direct if HTTPS, proxied if HTTP)
 *     2) Server-proxied original `logoUrl` (bypasses CORS / hotlink / referer blocks)
 *     3) Verified real broadcast PNG logo matched by channel name (direct + proxied)
 */

const TV_LOGO_IN =
  'https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/india';
const TV_LOGO_PK =
  'https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/pakistan';
const TV_LOGO_UK =
  'https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/united-kingdom';
const TV_LOGO_US =
  'https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/united-states';
const TV_LOGO_INT =
  'https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/international';
const TV_LOGO_DE =
  'https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/germany';
const TV_LOGO_FR =
  'https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/france';
const TV_LOGO_QA =
  'https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/qatar';
const TV_LOGO_JP =
  'https://raw.githubusercontent.com/tv-logo/tv-logos/main/countries/japan';

interface LogoRule {
  /** Normalized lowercase keywords — ALL tokens in one of the patterns must match */
  patterns: string[];
  url: string;
}

/**
 * Ordered from MOST specific to LEAST specific so e.g. "star sports select 1"
 * matches before "star sports 1" or "star sports", and "sony sab" matches before "sony".
 */
const REAL_CHANNEL_LOGO_RULES: LogoRule[] = [
  // ==================== INDIA ENTERTAINMENT ====================
  { patterns: ['star plus', 'starplus'], url: `${TV_LOGO_IN}/star-plus-in.png` },
  { patterns: ['star bharat', 'starbharat'], url: `${TV_LOGO_IN}/star-bharat-in.png` },
  { patterns: ['star utsav movies'], url: `${TV_LOGO_IN}/star-utsav-movies-in.png` },
  { patterns: ['star utsav', 'starutsav'], url: `${TV_LOGO_IN}/star-utsav-in.png` },
  { patterns: ['sony sab', 'sab tv', 'asian sab'], url: `${TV_LOGO_IN}/sony-sab-in.png` },
  { patterns: ['sony pal', 'sonypal'], url: `${TV_LOGO_IN}/sony-pal-in.png` },
  { patterns: ['sony entertainment', 'sony tv', 'set hd', 'set india', 'sony set'], url: `${TV_LOGO_IN}/sony-entertainment-television-in.png` },
  { patterns: ['colors rishtey'], url: `${TV_LOGO_IN}/colors-rishtey-in.png` },
  { patterns: ['colors cineplex superhits'], url: `${TV_LOGO_IN}/colors-cineplex-superhits-in.png` },
  { patterns: ['colors cineplex bollywood'], url: `${TV_LOGO_IN}/colors-cineplex-bollywood-in.png` },
  { patterns: ['colors cineplex'], url: `${TV_LOGO_IN}/colors-cineplex-in.png` },
  { patterns: ['colors marathi'], url: `${TV_LOGO_IN}/colors-marathi-in.png` },
  { patterns: ['colors bangla'], url: `${TV_LOGO_IN}/colors-bangla-in.png` },
  { patterns: ['colors kannada'], url: `${TV_LOGO_IN}/colors-kannada-in.png` },
  { patterns: ['colors tamil'], url: `${TV_LOGO_IN}/colors-tamil-in.png` },
  { patterns: ['colors gujarati'], url: `${TV_LOGO_IN}/colors-gujarati-in.png` },
  { patterns: ['colors infinity'], url: `${TV_LOGO_IN}/colors-infinity-in.png` },
  { patterns: ['colors'], url: `${TV_LOGO_IN}/colors-tv-in.png` },
  { patterns: ['zee anmol cinema'], url: `${TV_LOGO_IN}/zee-anmol-cinema-in.png` },
  { patterns: ['zee anmol'], url: `${TV_LOGO_IN}/zee-anmol-in.png` },
  { patterns: ['zee cinema'], url: `${TV_LOGO_IN}/zee-cinema-in.png` },
  { patterns: ['zee bollywood'], url: `${TV_LOGO_IN}/zee-bollywood-in.png` },
  { patterns: ['zee action'], url: `${TV_LOGO_IN}/zee-action-in.png` },
  { patterns: ['zee classic'], url: `${TV_LOGO_IN}/zee-classic-in.png` },
  { patterns: ['zee cafe'], url: `${TV_LOGO_IN}/zee-cafe-in.png` },
  { patterns: ['zee news'], url: `${TV_LOGO_IN}/zee-news-in.png` },
  { patterns: ['zee business'], url: `${TV_LOGO_IN}/zee-business-in.png` },
  { patterns: ['zee marathi'], url: `${TV_LOGO_IN}/zee-marathi-in.png` },
  { patterns: ['zee bangla'], url: `${TV_LOGO_IN}/zee-bangla-in.png` },
  { patterns: ['zee telugu'], url: `${TV_LOGO_IN}/zee-telugu-in.png` },
  { patterns: ['zee tamil'], url: `${TV_LOGO_IN}/zee-tamil-in.png` },
  { patterns: ['zee kannada'], url: `${TV_LOGO_IN}/zee-kannada-in.png` },
  { patterns: ['zee punjabi'], url: `${TV_LOGO_IN}/zee-punjabi-in.png` },
  { patterns: ['zee biskope'], url: `${TV_LOGO_IN}/zee-biskope-in.png` },
  { patterns: ['zee sarthak'], url: `${TV_LOGO_IN}/zee-sarthak-in.png` },
  { patterns: ['zee 24 taas'], url: `${TV_LOGO_IN}/zee-24-taas-in.png` },
  { patterns: ['zee 24 kalak'], url: `${TV_LOGO_IN}/zee-24-kalak-in.png` },
  { patterns: ['zee tv', 'zeetv'], url: `${TV_LOGO_IN}/zee-tv-in.png` },
  { patterns: ['&pictures', 'and pictures', '& pictures'], url: `${TV_LOGO_IN}/and-pictures-in.png` },
  { patterns: ['&flix', 'and flix', '& flix'], url: `${TV_LOGO_IN}/and-flix-in.png` },
  { patterns: ['&prive', 'and prive'], url: `${TV_LOGO_IN}/and-prive-hd-in.png` },
  { patterns: ['&xplor', 'and xplor'], url: `${TV_LOGO_IN}/and-xplor-hd-in.png` },
  { patterns: ['&tv', 'and tv', '& tv'], url: `${TV_LOGO_IN}/and-tv-in.png` },
  { patterns: ['dangal 2', 'dangal2'], url: `${TV_LOGO_IN}/dangal-2-in.png` },
  { patterns: ['dangal'], url: `${TV_LOGO_IN}/dangal-in.png` },
  { patterns: ['shemaroo umang'], url: `${TV_LOGO_IN}/shemaroo-umang-in.png` },
  { patterns: ['shemaroo marathibana'], url: `${TV_LOGO_IN}/shemaroo-marathibana-in.png` },
  { patterns: ['shemaroo'], url: `${TV_LOGO_IN}/shemaroo-tv-in.png` },
  { patterns: ['big magic'], url: `${TV_LOGO_IN}/big-magic-in.png` },
  { patterns: ['epic tv', 'the epic'], url: `${TV_LOGO_IN}/epic-in.png` },
  { patterns: ['ishara'], url: `${TV_LOGO_IN}/ishara-tv-in.png` },
  { patterns: ['nazara'], url: `${TV_LOGO_IN}/nazara-tv-in.png` },
  { patterns: ['dd national', 'dd1'], url: `${TV_LOGO_IN}/dd-national-in.png` },
  { patterns: ['dd bharati'], url: `${TV_LOGO_IN}/dd-bharati-in.png` },
  { patterns: ['dd retro'], url: `${TV_LOGO_IN}/dd-retro-in.png` },
  { patterns: ['dd kisan'], url: `${TV_LOGO_IN}/dd-kisan-in.png` },
  { patterns: ['dd india'], url: `${TV_LOGO_IN}/dd-india-in.png` },

  // ==================== INDIA & HOLLYWOOD MOVIES ====================
  { patterns: ['star gold select'], url: `${TV_LOGO_IN}/star-gold-select-in.png` },
  { patterns: ['star gold 2'], url: `${TV_LOGO_IN}/star-gold-2-in.png` },
  { patterns: ['star gold thrills'], url: `${TV_LOGO_IN}/star-gold-thrills-in.png` },
  { patterns: ['star gold romance'], url: `${TV_LOGO_IN}/star-gold-romance-in.png` },
  { patterns: ['star gold', 'stargold'], url: `${TV_LOGO_IN}/star-gold-in.png` },
  { patterns: ['star movies select'], url: `${TV_LOGO_IN}/star-movies-select-in.png` },
  { patterns: ['star movies'], url: `${TV_LOGO_IN}/star-movies-in.png` },
  { patterns: ['sony max 2', 'sony max2'], url: `${TV_LOGO_IN}/sony-max-2-in.png` },
  { patterns: ['sony max', 'sonymax', 'set max'], url: `${TV_LOGO_IN}/sony-max-in.png` },
  { patterns: ['sony wah'], url: `${TV_LOGO_IN}/sony-wah-in.png` },
  { patterns: ['sony pix'], url: `${TV_LOGO_IN}/sony-pix-in.png` },
  { patterns: ['b4u kadak'], url: `${TV_LOGO_IN}/b4u-kadak-in.png` },
  { patterns: ['b4u bhojpuri'], url: `${TV_LOGO_IN}/b4u-bhojpuri-in.png` },
  { patterns: ['b4u movies'], url: `${TV_LOGO_IN}/b4u-movies-in.png` },
  { patterns: ['b4u music'], url: `${TV_LOGO_IN}/b4u-music-in.png` },
  { patterns: ['goldmines bollywood'], url: `${TV_LOGO_IN}/goldmines-bollywood-in.png` },
  { patterns: ['goldmines movies'], url: `${TV_LOGO_IN}/goldmines-movies-in.png` },
  { patterns: ['goldmines'], url: `${TV_LOGO_IN}/goldmines-in.png` },
  { patterns: ['utv action'], url: `${TV_LOGO_IN}/utv-action-in.png` },
  { patterns: ['utv movies'], url: `${TV_LOGO_IN}/utv-movies-in.png` },
  { patterns: ['movies now'], url: `${TV_LOGO_IN}/movies-now-in.png` },
  { patterns: ['mnx'], url: `${TV_LOGO_IN}/mnx-in.png` },
  { patterns: ['romedy now'], url: `${TV_LOGO_IN}/romedy-now-in.png` },
  { patterns: ['hbo'], url: `${TV_LOGO_US}/hbo-us.png` },

  // ==================== LIVE SPORTS & CRICKET ====================
  { patterns: ['star sports select 1'], url: `${TV_LOGO_IN}/star-sports-select-1-in.png` },
  { patterns: ['star sports select 2'], url: `${TV_LOGO_IN}/star-sports-select-2-in.png` },
  { patterns: ['star sports 1 hindi', 'star sports hindi'], url: `${TV_LOGO_IN}/star-sports-1-hindi-in.png` },
  { patterns: ['star sports 1 tamil'], url: `${TV_LOGO_IN}/star-sports-1-tamil-in.png` },
  { patterns: ['star sports 1 telugu'], url: `${TV_LOGO_IN}/star-sports-1-telugu-in.png` },
  { patterns: ['star sports 1 kannada'], url: `${TV_LOGO_IN}/star-sports-1-kannada-in.png` },
  { patterns: ['star sports 1', 'star sports1', 'starsports 1'], url: `${TV_LOGO_IN}/star-sports-1-in.png` },
  { patterns: ['star sports 2', 'star sports2', 'starsports 2'], url: `${TV_LOGO_IN}/star-sports-2-in.png` },
  { patterns: ['star sports 3'], url: `${TV_LOGO_IN}/star-sports-3-in.png` },
  { patterns: ['star sports first'], url: `${TV_LOGO_IN}/star-sports-first-in.png` },
  { patterns: ['star sports'], url: `${TV_LOGO_IN}/star-sports-1-in.png` },
  { patterns: ['sony ten 1', 'sony sports ten 1', 'ten 1'], url: `${TV_LOGO_IN}/sony-sports-ten-1-in.png` },
  { patterns: ['sony ten 2', 'sony sports ten 2', 'ten 2'], url: `${TV_LOGO_IN}/sony-sports-ten-2-in.png` },
  { patterns: ['sony ten 3', 'sony sports ten 3', 'ten 3'], url: `${TV_LOGO_IN}/sony-sports-ten-3-in.png` },
  { patterns: ['sony ten 4', 'sony sports ten 4', 'ten 4'], url: `${TV_LOGO_IN}/sony-sports-ten-4-in.png` },
  { patterns: ['sony ten 5', 'sony sports ten 5', 'sony six'], url: `${TV_LOGO_IN}/sony-sports-ten-5-in.png` },
  { patterns: ['sports18 1', 'sports 18 1', 'sports18'], url: `${TV_LOGO_IN}/sports-18-1-in.png` },
  { patterns: ['sports18 khel', 'sports 18 khel'], url: `${TV_LOGO_IN}/sports-18-khel-in.png` },
  { patterns: ['dd sports'], url: `${TV_LOGO_IN}/dd-sports-in.png` },
  { patterns: ['eurosport'], url: `${TV_LOGO_IN}/eurosport-in.png` },
  { patterns: ['ptv sports'], url: `${TV_LOGO_PK}/ptv-sports-pk.png` },
  { patterns: ['ten sports'], url: `${TV_LOGO_PK}/ten-sports-pk.png` },
  { patterns: ['a sports'], url: `${TV_LOGO_PK}/a-sports-pk.png` },
  { patterns: ['willow'], url: `${TV_LOGO_US}/willow-cricket-us.png` },
  { patterns: ['sky sports cricket'], url: `${TV_LOGO_UK}/sky-sports-cricket-uk.png` },
  { patterns: ['sky sports main'], url: `${TV_LOGO_UK}/sky-sports-main-event-uk.png` },
  { patterns: ['sky sports'], url: `${TV_LOGO_UK}/sky-sports-action-uk.png` },
  { patterns: ['espn'], url: `${TV_LOGO_US}/espn-us.png` },
  { patterns: ['fox sports'], url: `${TV_LOGO_US}/fox-sports-1-us.png` },
  { patterns: ['bein sports'], url: `${TV_LOGO_INT}/bein-sports-1-int.png` },

  // ==================== NEWS (HINDI, ENGLISH & WORLD) ====================
  { patterns: ['aaj tak', 'aajtak'], url: `${TV_LOGO_IN}/aaj-tak-in.png` },
  { patterns: ['abp ananda'], url: `${TV_LOGO_IN}/abp-ananda-in.png` },
  { patterns: ['abp majha'], url: `${TV_LOGO_IN}/abp-majha-in.png` },
  { patterns: ['abp asmita'], url: `${TV_LOGO_IN}/abp-asmita-in.png` },
  { patterns: ['abp ganga'], url: `${TV_LOGO_IN}/abp-ganga-in.png` },
  { patterns: ['abp news', 'abp'], url: `${TV_LOGO_IN}/abp-news-in.png` },
  { patterns: ['ndtv 24x7', 'ndtv 24'], url: `${TV_LOGO_IN}/ndtv-24x7-in.png` },
  { patterns: ['ndtv profit'], url: `${TV_LOGO_IN}/ndtv-profit-in.png` },
  { patterns: ['ndtv india', 'ndtv'], url: `${TV_LOGO_IN}/ndtv-india-in.png` },
  { patterns: ['cnn news18', 'cnn-news18'], url: `${TV_LOGO_IN}/cnn-news18-in.png` },
  { patterns: ['news18 india', 'news 18 india', 'news18'], url: `${TV_LOGO_IN}/news18-india-in.png` },
  { patterns: ['india today'], url: `${TV_LOGO_IN}/india-today-in.png` },
  { patterns: ['india tv', 'indiatv'], url: `${TV_LOGO_IN}/india-tv-in.png` },
  { patterns: ['republic bharat'], url: `${TV_LOGO_IN}/republic-bharat-in.png` },
  { patterns: ['republic tv', 'republic world'], url: `${TV_LOGO_IN}/republic-tv-in.png` },
  { patterns: ['dd news'], url: `${TV_LOGO_IN}/dd-news-in.png` },
  { patterns: ['times now navbharat'], url: `${TV_LOGO_IN}/times-now-navbharat-in.png` },
  { patterns: ['times now'], url: `${TV_LOGO_IN}/times-now-in.png` },
  { patterns: ['tv9 bharatvarsh'], url: `${TV_LOGO_IN}/tv9-bharatvarsh-in.png` },
  { patterns: ['tv9 marathi'], url: `${TV_LOGO_IN}/tv9-marathi-in.png` },
  { patterns: ['tv9 telugu'], url: `${TV_LOGO_IN}/tv9-telugu-in.png` },
  { patterns: ['tv9 kannada'], url: `${TV_LOGO_IN}/tv9-kannada-in.png` },
  { patterns: ['news 24', 'news24'], url: `${TV_LOGO_IN}/news-24-in.png` },
  { patterns: ['news nation'], url: `${TV_LOGO_IN}/news-nation-in.png` },
  { patterns: ['good news today', 'gnt'], url: `${TV_LOGO_IN}/good-news-today-in.png` },
  { patterns: ['wion'], url: `${TV_LOGO_IN}/wion-in.png` },
  { patterns: ['cnbc awaaz'], url: `${TV_LOGO_IN}/cnbc-awaaz-in.png` },
  { patterns: ['cnbc tv18', 'cnbc-tv18'], url: `${TV_LOGO_IN}/cnbc-tv18-in.png` },
  { patterns: ['et now'], url: `${TV_LOGO_IN}/et-now-in.png` },
  { patterns: ['mirror now'], url: `${TV_LOGO_IN}/mirror-now-in.png` },
  { patterns: ['bbc news', 'bbc world'], url: `${TV_LOGO_UK}/bbc-news-uk.png` },
  { patterns: ['cnn'], url: `${TV_LOGO_US}/cnn-us.png` },
  { patterns: ['al jazeera'], url: `${TV_LOGO_QA}/al-jazeera-english-qa.png` },
  { patterns: ['dw news', 'dw english', 'deutsche welle'], url: `${TV_LOGO_DE}/dw-english-de.png` },
  { patterns: ['france 24'], url: `${TV_LOGO_FR}/france-24-en-fr.png` },
  { patterns: ['sky news'], url: `${TV_LOGO_UK}/sky-news-uk.png` },
  { patterns: ['nhk world'], url: `${TV_LOGO_JP}/nhk-world-japan-jp.png` },
  { patterns: ['bloomberg'], url: `${TV_LOGO_US}/bloomberg-tv-us.png` },

  // ==================== MUSIC TV ====================
  { patterns: ['9xm', '9x m'], url: `${TV_LOGO_IN}/9xm-in.png` },
  { patterns: ['9x jalwa', '9xjalwa'], url: `${TV_LOGO_IN}/9x-jalwa-in.png` },
  { patterns: ['9x tashan'], url: `${TV_LOGO_IN}/9x-tashan-in.png` },
  { patterns: ['9x jhakaas'], url: `${TV_LOGO_IN}/9x-jhakaas-in.png` },
  { patterns: ['mastiii', 'masti music'], url: `${TV_LOGO_IN}/mastiii-in.png` },
  { patterns: ['mtv beats'], url: `${TV_LOGO_IN}/mtv-beats-in.png` },
  { patterns: ['mtv'], url: `${TV_LOGO_IN}/mtv-in.png` },
  { patterns: ['zing'], url: `${TV_LOGO_IN}/zing-in.png` },
  { patterns: ['zoom'], url: `${TV_LOGO_IN}/zoom-in.png` },
  { patterns: ['showbox'], url: `${TV_LOGO_IN}/showbox-in.png` },
  { patterns: ['e24'], url: `${TV_LOGO_IN}/e24-in.png` },
  { patterns: ['vh1'], url: `${TV_LOGO_IN}/vh1-in.png` },
  { patterns: ['music india'], url: `${TV_LOGO_IN}/music-india-in.png` },

  // ==================== KIDS ====================
  { patterns: ['cartoon network'], url: `${TV_LOGO_IN}/cartoon-network-in.png` },
  { patterns: ['pogo'], url: `${TV_LOGO_IN}/pogo-in.png` },
  { patterns: ['nick jr'], url: `${TV_LOGO_IN}/nick-jr-in.png` },
  { patterns: ['nickelodeon', 'nick hd', 'nick india'], url: `${TV_LOGO_IN}/nick-in.png` },
  { patterns: ['sonic'], url: `${TV_LOGO_IN}/sonic-nickelodeon-in.png` },
  { patterns: ['disney junior'], url: `${TV_LOGO_IN}/disney-junior-in.png` },
  { patterns: ['disney channel', 'disney'], url: `${TV_LOGO_IN}/disney-channel-in.png` },
  { patterns: ['super hungama'], url: `${TV_LOGO_IN}/super-hungama-in.png` },
  { patterns: ['hungama'], url: `${TV_LOGO_IN}/hungama-tv-in.png` },
  { patterns: ['sony yay'], url: `${TV_LOGO_IN}/sony-yay-in.png` },
  { patterns: ['discovery kids'], url: `${TV_LOGO_IN}/discovery-kids-in.png` },
  { patterns: ['gubbare'], url: `${TV_LOGO_IN}/gubbare-in.png` },

  // ==================== DOCUMENTARY & INFOTAINMENT ====================
  { patterns: ['discovery science'], url: `${TV_LOGO_IN}/discovery-science-in.png` },
  { patterns: ['discovery turbo'], url: `${TV_LOGO_IN}/discovery-turbo-in.png` },
  { patterns: ['discovery'], url: `${TV_LOGO_IN}/discovery-channel-in.png` },
  { patterns: ['animal planet'], url: `${TV_LOGO_IN}/animal-planet-in.png` },
  { patterns: ['tlc'], url: `${TV_LOGO_IN}/tlc-in.png` },
  { patterns: ['nat geo wild', 'national geographic wild'], url: `${TV_LOGO_IN}/national-geographic-wild-in.png` },
  { patterns: ['nat geo', 'national geographic'], url: `${TV_LOGO_IN}/national-geographic-in.png` },
  { patterns: ['history tv18', 'history tv', 'history'], url: `${TV_LOGO_IN}/history-tv18-in.png` },
  { patterns: ['sony bbc earth', 'bbc earth'], url: `${TV_LOGO_IN}/sony-bbc-earth-in.png` },
  { patterns: ['fox life'], url: `${TV_LOGO_IN}/fox-life-in.png` },

  // ==================== BHAKTI & DEVOTIONAL ====================
  { patterns: ['aastha bhajan'], url: `${TV_LOGO_IN}/aastha-bhajan-in.png` },
  { patterns: ['aastha'], url: `${TV_LOGO_IN}/aastha-in.png` },
  { patterns: ['sanskar'], url: `${TV_LOGO_IN}/sanskar-in.png` },
  { patterns: ['satsang'], url: `${TV_LOGO_IN}/satsang-in.png` },
  { patterns: ['sadhna'], url: `${TV_LOGO_IN}/sadhna-tv-in.png` },
  { patterns: ['peace of mind'], url: `${TV_LOGO_IN}/peace-of-mind-tv-in.png` },
  { patterns: ['shraddha'], url: `${TV_LOGO_IN}/mh1-shraddha-in.png` },

  // ==================== REGIONAL INDIA & PAKISTAN ====================
  { patterns: ['ptc chak de'], url: `${TV_LOGO_IN}/ptc-chak-de-in.png` },
  { patterns: ['ptc news'], url: `${TV_LOGO_IN}/ptc-news-in.png` },
  { patterns: ['ptc punjabi', 'ptc'], url: `${TV_LOGO_IN}/ptc-punjabi-in.png` },
  { patterns: ['pitaara'], url: `${TV_LOGO_IN}/pitaara-tv-in.png` },
  { patterns: ['mh one', 'mh1'], url: `${TV_LOGO_IN}/mh1-music-in.png` },
  { patterns: ['filamchi'], url: `${TV_LOGO_IN}/filamchi-bhojpuri-in.png` },
  { patterns: ['star pravah'], url: `${TV_LOGO_IN}/star-pravah-in.png` },
  { patterns: ['sony marathi'], url: `${TV_LOGO_IN}/sony-marathi-in.png` },
  { patterns: ['fakt marathi'], url: `${TV_LOGO_IN}/fakt-marathi-in.png` },
  { patterns: ['star jalsha'], url: `${TV_LOGO_IN}/star-jalsha-in.png` },
  { patterns: ['sony aath'], url: `${TV_LOGO_IN}/sony-aath-in.png` },
  { patterns: ['sun tv'], url: `${TV_LOGO_IN}/sun-tv-in.png` },
  { patterns: ['sun music'], url: `${TV_LOGO_IN}/sun-music-in.png` },
  { patterns: ['ktv'], url: `${TV_LOGO_IN}/ktv-in.png` },
  { patterns: ['star vijay', 'vijay tv'], url: `${TV_LOGO_IN}/star-vijay-in.png` },
  { patterns: ['star maa'], url: `${TV_LOGO_IN}/star-maa-in.png` },
  { patterns: ['gemini tv'], url: `${TV_LOGO_IN}/gemini-tv-in.png` },
  { patterns: ['etv telugu', 'etv hd'], url: `${TV_LOGO_IN}/etv-in.png` },
  { patterns: ['asianet'], url: `${TV_LOGO_IN}/asianet-in.png` },
  { patterns: ['mazhavil manorama'], url: `${TV_LOGO_IN}/mazhavil-manorama-in.png` },
  { patterns: ['surya tv'], url: `${TV_LOGO_IN}/surya-tv-in.png` },
  { patterns: ['flowers tv'], url: `${TV_LOGO_IN}/flowers-in.png` },
  { patterns: ['star suvarna'], url: `${TV_LOGO_IN}/star-suvarna-in.png` },
  { patterns: ['udaya tv'], url: `${TV_LOGO_IN}/udaya-tv-in.png` },
  { patterns: ['tarang'], url: `${TV_LOGO_IN}/tarang-tv-in.png` },
  { patterns: ['geo news'], url: `${TV_LOGO_PK}/geo-news-pk.png` },
  { patterns: ['geo super'], url: `${TV_LOGO_PK}/geo-super-pk.png` },
  { patterns: ['geo entertainment', 'geo tv', 'harpal geo'], url: `${TV_LOGO_PK}/geo-entertainment-pk.png` },
  { patterns: ['ary news'], url: `${TV_LOGO_PK}/ary-news-pk.png` },
  { patterns: ['ary digital', 'ary zindagi'], url: `${TV_LOGO_PK}/ary-digital-pk.png` },
  { patterns: ['hum news'], url: `${TV_LOGO_PK}/hum-news-pk.png` },
  { patterns: ['hum masala'], url: `${TV_LOGO_PK}/hum-masala-pk.png` },
  { patterns: ['hum tv', 'hum sitaray'], url: `${TV_LOGO_PK}/hum-tv-pk.png` },
  { patterns: ['samaa'], url: `${TV_LOGO_PK}/samaa-tv-pk.png` },
  { patterns: ['dawn news'], url: `${TV_LOGO_PK}/dawn-news-pk.png` },
  { patterns: ['express news'], url: `${TV_LOGO_PK}/express-news-pk.png` },
  { patterns: ['express entertainment'], url: `${TV_LOGO_PK}/express-entertainment-pk.png` },
  { patterns: ['bol news'], url: `${TV_LOGO_PK}/bol-news-pk.png` },
];

/** Clean channel name for reliable matching (strips country prefixes like "IN|", "HI:", "4K", "FHD", "HD") */
export function normalizeChannelNameForLogo(rawName: string): string {
  return rawName
    .toLowerCase()
    .replace(/^[a-z]{2,4}\s*[|:\-/]+\s*/g, ' ')
    .replace(/\b(4k|uhd|fhd|hd|sd|hevc|h265|vip|live|1080p|720p|backup|raw|multi|audio|english|hindi)\b/g, ' ')
    .replace(/[|·•\-_.:/()[\]]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Find a verified real official PNG logo URL for any channel by name */
export function findCuratedChannelLogo(channelName: string): string | null {
  if (!channelName) return null;
  const rawLower = channelName.toLowerCase();
  const norm = normalizeChannelNameForLogo(channelName);

  for (const rule of REAL_CHANNEL_LOGO_RULES) {
    for (const pat of rule.patterns) {
      if (rawLower.includes(pat) || norm.includes(pat)) {
        return rule.url;
      }
    }
  }
  return null;
}

/** Build our server-side cached logo proxy URL (solves HTTP mixed-content & CORS/hotlink blocks) */
export function toProxiedLogoUrl(url: string): string {
  return `/api/iptv/logo?url=${encodeURIComponent(url)}`;
}

/**
 * Returns an ordered, deduplicated list of real logo image URLs to try for a channel.
 * - `https://` logos try direct first, then server proxy fallback
 * - `http://` logos go straight to server proxy (never blocked by HTTPS mixed-content!)
 * - Always appends the matched real broadcast PNG logo (direct + proxied) so even
 *   channels with broken/missing `tvg-logo` display their real official broadcast emblem!
 */
export function resolveChannelLogoCandidates(
  channelName: string,
  rawLogoUrl?: string | null
): string[] {
  const out: string[] = [];
  const pushUnique = (u: string | null | undefined) => {
    if (!u) return;
    if (!out.includes(u)) out.push(u);
  };

  const trimmed = (rawLogoUrl || '').trim();
  const isHttp = /^http:\/\//i.test(trimmed);
  const isHttps = /^https:\/\//i.test(trimmed);
  const isRelative = trimmed.startsWith('/') && !trimmed.startsWith('//');

  if (isRelative) {
    pushUnique(trimmed);
  } else if (isHttps) {
    pushUnique(trimmed);
    pushUnique(toProxiedLogoUrl(trimmed));
  } else if (isHttp) {
    // Route HTTP logos directly through server proxy to avoid mixed-content browser blocks
    pushUnique(toProxiedLogoUrl(trimmed));
  }

  const curated = findCuratedChannelLogo(channelName);
  if (curated) {
    pushUnique(curated);
    pushUnique(toProxiedLogoUrl(curated));
  }

  return out;
}
