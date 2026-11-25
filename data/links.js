// Official links for every platform.
// Websites and handles below come from the official company profiles.
// Leave a value as '' to hide it. FILL IN the ones marked TODO with the real page URLs.

export const links = {
  tradeethiopia: {
    name: 'TradeEthiopia',
    website: 'https://tradethiopia.com',
    pages: {
      'B2B Marketplace': 'https://tradethiopia.com/marketplace/b2b/products',
      'Local Market': 'https://tradethiopia.com/marketplace/local/products',
      'Global Market': 'https://tradethiopia.com/global/products',
      'Consultancy': 'https://tradethiopia.com/consultancy',
    },
    social: {
      instagram: 'https://www.instagram.com/trade_ethiopia', // @trade_ethiopia (from company profile)
      x: 'https://x.com/EthiopiaTrad',                       // @EthiopiaTrad (from company profile)
      facebook: '',  // TODO: Facebook page "TradeEthiopia"
      linkedin: '',  // TODO: LinkedIn page "TradeEthiopia"
      youtube: '',   // TODO: YouTube "TradeEthiopia Channel"
      telegram: '',  // TODO: Telegram "TradeEthiopia B2B Group"
    },
    contact: { phone: '+251 904 004 400', email: 'md@tradethiopia.com', address: 'Bole Medhanialem, Helzer Tower, 8th Floor, Addis Ababa' },
  },
  tesbinn: {
    name: 'TESBINN',
    website: 'https://www.tesbinn.com',
    pages: {},
    social: {
      x: 'https://x.com/TESBINN', // @TESBINN (from company profile)
      facebook: '',  // TODO: Facebook "TESBINN"
      linkedin: '',  // TODO: LinkedIn "TESBINN"
      instagram: '', // TODO: Instagram "TESBINN"
      youtube: '',   // TODO: YouTube "TESBINN"
      telegram: '',  // TODO
    },
    contact: { phone: '+251 90 400 4400', address: 'Bole Medhanialem, Helzer Tower, 8th Floor, Addis Ababa' },
  },
  enisra: {
    name: 'Enisra',
    website: 'https://www.enisra.com',
    pages: {},
    social: {
      facebook: 'https://www.facebook.com/enisra.com', // from company profile
      x: '',         // TODO: company profile says "@enisra.com"; confirm the real X handle
      linkedin: '',  // TODO
      telegram: '',  // TODO
      instagram: '', // TODO
      youtube: '',   // TODO
    },
    contact: { phone: '+251 929 243 367', email: 'job@enisra.com', address: 'Bole Medhanialem, Helzer Tower, 8th floor, offices 802/803/809, Addis Ababa' },
  },
  expo: {
    name: 'Ethio International Expo',
    website: 'https://www.ethiointernationalexpo.com',
    pages: {},
    social: { x: 'https://x.com/EthioExpo', instagram: 'https://www.instagram.com/EthioInternationalExpo' },
    contact: {},
  },
  africatradegate: { name: 'Africa Trade Gate', website: 'https://www.africatradegate.com', pages: {}, social: {}, contact: {} },
  shebalandtour: { name: 'ShebaLand Tour', website: 'https://www.shebalandtour.com', pages: {}, social: {}, contact: {} },
  shebalandcoffee: { name: 'ShebaLand Coffee', website: 'https://www.shebalandcoffee.com', pages: {}, social: {}, contact: {} },
  bunatale: { name: 'BunaTale Coffee China', website: 'https://www.bunnacoffee.com', pages: {}, social: {}, contact: {} },
  delalaaddis: { name: 'Delala Addis', website: 'https://www.delalaaddis.com', pages: {}, social: {}, contact: {} },
};

// Clean copy without empty values (sent to the browser and the AI)
export function getLinks(platform) {
  const keys = platform && links[platform] ? [platform] : Object.keys(links);
  return keys.map(k => {
    const l = links[k];
    const social = Object.fromEntries(Object.entries(l.social || {}).filter(([, v]) => v));
    return { key: k, name: l.name, website: l.website, pages: l.pages || {}, social, contact: l.contact || {} };
  });
}
