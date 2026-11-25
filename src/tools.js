// Agent tools: what the AI can look up and do across TradeEthiopia, TESBINN and Enisra.
import { products, categories, totalOffers } from '../data/products.js';
import { trainings } from '../data/trainings.js';
import { searchKnowledge } from './knowledge.js';
import { addLead, getLeads } from './store.js';
import { getLinks } from '../data/links.js';

const S = (type, extra = {}) => ({ type, ...extra });

export const toolDeclarations = [
  {
    name: 'searchKnowledge',
    description: 'Search official company knowledge about TradeEthiopia Group, its services, sister companies, TESBINN (training) and Enisra (jobs): about, services, contacts, addresses, partners, numbers. Use for any question about the companies.',
    parameters: S('object', {
      properties: {
        query: S('string', { description: 'Search words in English' }),
        platform: S('string', { enum: ['tradeethiopia', 'tesbinn', 'enisra'], description: 'Optional: limit to one platform' }),
      },
      required: ['query'],
    }),
  },
  {
    name: 'listMarketplaceCategories',
    description: 'List the TradeEthiopia B2B marketplace product categories with offer counts.',
    parameters: S('object', { properties: {} }),
  },
  {
    name: 'searchProducts',
    description: 'Search real TradeEthiopia B2B marketplace listings by keyword, category or supplier location.',
    parameters: S('object', {
      properties: {
        query: S('string', { description: 'English keywords, e.g. "coffee", "sesame", "solar", "roaster"' }),
        category: S('string'),
        location: S('string', { description: 'e.g. "Harar", "China"' }),
      },
    }),
  },
  {
    name: 'compareProducts',
    description: 'Compare 2-4 marketplace products side by side (price, MOQ, grade, location).',
    parameters: S('object', {
      properties: { productIds: S('array', { items: S('string') }) },
      required: ['productIds'],
    }),
  },
  {
    name: 'searchTrainings',
    description: 'Search TESBINN training courses by topic or area.',
    parameters: S('object', { properties: { query: S('string', { description: 'Topic in English, e.g. "coffee", "AI", "export"' }) } }),
  },
  {
    name: 'prepareRequest',
    description: `Prepare a request to submit for the user. Does NOT submit. Types:
quote = request for quotation for a marketplace product (needs productId, quantity, destination),
training = TESBINN enrollment interest (needs trainingId, format),
job_seeker = Enisra job seeker profile (needs jobTitle, skills, experience, city),
employer = Enisra hiring request (needs company, jobTitle, numberOfPositions, city),
consultation = TradeEthiopia service inquiry (needs service, message).
All types need name and contact (phone or email). After calling, show the summary and ask the user to confirm.`,
    parameters: S('object', {
      properties: {
        type: S('string', { enum: ['quote', 'training', 'job_seeker', 'employer', 'consultation'] }),
        name: S('string'), contact: S('string'), company: S('string'),
        productId: S('string'), quantity: S('string'), destination: S('string'),
        trainingId: S('string'), format: S('string', { enum: ['Online', 'Physical classroom'] }),
        jobTitle: S('string'), skills: S('string'), experience: S('string'), city: S('string'), numberOfPositions: S('string'),
        service: S('string'), message: S('string'),
      },
      required: ['type'],
    }),
  },
  {
    name: 'confirmRequest',
    description: 'Submit the prepared request. Only call after the user clearly confirms in a NEW message.',
    parameters: S('object', { properties: {} }),
  },
  {
    name: 'cancelRequest',
    description: 'Cancel the prepared request if the user does not want to submit it.',
    parameters: S('object', { properties: {} }),
  },
  {
    name: 'checkMyRequests',
    description: "List the signed-in user's submitted requests and their status. Requires sign-in.",
    parameters: S('object', { properties: { reference: S('string', { description: 'Optional reference number, e.g. RFQ-1001' }) } }),
  },
  {
    name: 'getLinks',
    description: 'Get official website, page and social media links (Facebook, Instagram, X, LinkedIn, YouTube, Telegram) and contact details. Shows clickable link buttons. Use ONLY when the user explicitly asks for a website, social media, contact details, or how to follow or reach us. Return only the platform the user asked about (use "all" only if they ask for all platforms).',
    parameters: S('object', {
      properties: { platform: S('string', { enum: ['tradeethiopia', 'tesbinn', 'enisra', 'expo', 'africatradegate', 'shebalandtour', 'shebalandcoffee', 'bunatale', 'delalaaddis', 'all'] }) },
      required: ['platform'],
    }),
  },
  {
    name: 'handoffToHuman',
    description: 'Create a support ticket so a human staff member calls the user back. Use when the user asks for a person, is unhappy, or the question cannot be answered.',
    parameters: S('object', {
      properties: { reason: S('string'), name: S('string'), contact: S('string'), platform: S('string') },
      required: ['reason', 'contact'],
    }),
  },
];

const REQUIRED = {
  quote: ['productId', 'quantity', 'destination', 'name', 'contact'],
  training: ['trainingId', 'format', 'name', 'contact'],
  job_seeker: ['jobTitle', 'skills', 'experience', 'city', 'name', 'contact'],
  employer: ['company', 'jobTitle', 'numberOfPositions', 'city', 'name', 'contact'],
  consultation: ['service', 'message', 'name', 'contact'],
};
const PLATFORM = { quote: 'TradeEthiopia', training: 'TESBINN', job_seeker: 'Enisra', employer: 'Enisra', consultation: 'TradeEthiopia' };
const PLATFORM_KEY = { TradeEthiopia: 'tradeethiopia', TESBINN: 'tesbinn', Enisra: 'enisra' };
const ACTION_NAME = { quote: 'request a quote', training: 'enroll in a training', job_seeker: 'create a job seeker profile', employer: 'post a hiring request', consultation: 'request a consultation' };

function matchProducts({ query = '', category = '', location = '' }) {
  const words = query.toLowerCase().split(/\s+/).filter(w => w.length > 2).map(w => w.replace(/s$/, ''));
  return products.filter(p => {
    const text = `${p.name} ${p.category} ${p.location}`.toLowerCase();
    return (!words.length || words.some(w => text.includes(w)))
      && (!category || p.category.toLowerCase().includes(category.toLowerCase()))
      && (!location || p.location.toLowerCase().includes(location.toLowerCase()));
  });
}

// ctx = { session, turnId, emit, user }   emit() sends UI events (cards, confirmations) to the browser
export function runTool(name, args = {}, ctx) {
  const { session, turnId, emit, user } = ctx;

  // Login gate: every action that submits something needs a signed-in account
  const requireLogin = action => {
    emit({ type: 'login', action });
    return { loginRequired: true, note: `The user must sign in or create an account before they can ${action}. Ask them to use the Sign in button shown in the chat. Their details are kept; continue once they say they signed in. Never ask for their password in chat.` };
  };

  if (name === 'searchKnowledge') {
    const results = searchKnowledge(args.query || '', args.platform);
    emit({ type: 'sources', items: results.map(r => ({ platform: r.platform, section: r.section })) });
    return results.length ? { results } : { message: 'No matching information in the company knowledge base.' };
  }
  if (name === 'listMarketplaceCategories') return { totalOffers, categories };
  if (name === 'searchProducts') {
    const results = matchProducts(args).slice(0, 6);
    if (results.length) emit({ type: 'products', items: results });
    return { count: results.length, results };
  }
  if (name === 'compareProducts') {
    const items = (args.productIds || []).map(id => products.find(p => p.id === id)).filter(Boolean);
    if (items.length) emit({ type: 'compare', items });
    return items.length >= 2 ? { comparison: items } : { error: 'Need at least 2 valid product ids' };
  }
  if (name === 'searchTrainings') {
    const q = (args.query || '').toLowerCase().split(/\s+/).filter(w => w.length > 1);
    const results = trainings.filter(t => !q.length || q.some(w => `${t.name} ${t.area}`.toLowerCase().includes(w))).slice(0, 6);
    if (results.length) emit({ type: 'trainings', items: results });
    return { count: results.length, results, note: 'Prices and schedules: contact TESBINN or submit an enrollment request.' };
  }
  if (name === 'prepareRequest') {
    const type = args.type;
    if (!REQUIRED[type]) return { error: 'Unknown request type' };
    if (!user) return requireLogin(ACTION_NAME[type]);
    // fill name / contact / company from the signed-in account
    args = { ...args, name: args.name || user.name, contact: args.contact || user.email || user.phone };
    if (!args.company && user.company) args.company = user.company;
    const missing = REQUIRED[type].filter(f => !args[f]);
    if (missing.length) return { missingFields: missing, note: 'Ask the user for these details first.' };
    const details = { ...args };
    if (type === 'quote') {
      const p = products.find(x => x.id === args.productId);
      if (!p) return { error: 'Product not found' };
      Object.assign(details, { product: p.name, listedPrice: p.price, moq: p.moq });
    }
    if (type === 'training') {
      const t = trainings.find(x => x.id === args.trainingId);
      if (!t) return { error: 'Training not found' };
      details.training = t.name;
    }
    session.pending = { type, platform: PLATFORM[type], details, turnId };
    emit({ type: 'confirm', request: { type, platform: PLATFORM[type], details } });
    return { summary: session.pending, note: 'Not submitted yet. Ask the user to confirm (they can also click Confirm).' };
  }
  if (name === 'confirmRequest') {
    // SAFETY: the server, not the AI, checks the user confirmed in a later message.
    if (!session.pending) return { error: 'There is no prepared request.' };
    if (!user) return requireLogin('submit this request');
    if (session.pending.turnId === turnId) return { error: 'User has not confirmed yet. Show the summary and wait.' };
    const { type, platform, details } = session.pending;
    const lead = addLead(type, { platform, ...details, userId: user.id, account: user.email || user.phone, sessionId: session.id });
    session.pending = null;
    emit({ type: 'submitted', lead });
    return { submitted: { id: lead.id, platform, status: lead.status }, note: 'Give the user the reference number. A team member will follow up.' };
  }
  if (name === 'cancelRequest') {
    session.pending = null;
    return { cancelled: true };
  }
  if (name === 'checkMyRequests') {
    if (!user) return requireLogin('see your requests');
    const ref = (args.reference || '').toLowerCase().trim();
    const mine = getLeads().filter(l => l.userId === user.id && (!ref || l.id.toLowerCase() === ref))
      .map(({ id, type, platform, status, createdAt, product, training, jobTitle, service }) =>
        ({ id, type, platform, status, createdAt, about: product || training || jobTitle || service }));
    return mine.length ? { requests: mine } : { message: 'No requests found.' };
  }
  if (name === 'getLinks') {
    const items = getLinks(args.platform === 'all' ? null : args.platform);
    if (items.length) emit({ type: 'links', items });
    return items.length ? { links: items, note: 'Link buttons are shown to the user; mention them briefly instead of listing every URL.' } : { error: 'Unknown platform' };
  }
  if (name === 'handoffToHuman') {
    // support stays open to everyone, signed in or not
    const lead = addLead('support', { platform: args.platform || 'TradeEthiopia', ...args, userId: user?.id, sessionId: session.id });
    emit({ type: 'submitted', lead });
    return { ticket: lead.id, note: 'Tell the user a team member will call them. Office hours phone: +251 904 004 400.' };
  }
  return { error: `Unknown tool ${name}` };
}