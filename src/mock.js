// Offline mock of the Gemini response shape, used when MOCK_AI=1 (testing the UI without an API key).
const lastUserText = contents => {
  for (let i = contents.length - 1; i >= 0; i--) {
    const t = contents[i].parts?.find(p => p.text)?.text;
    if (contents[i].role === 'user' && t) return t.toLowerCase();
  }
  return '';
};

const call = (name, args) => ({
  functionCalls: [{ name, args }],
  candidates: [{ content: { role: 'model', parts: [{ functionCall: { name, args } }] } }],
  text: undefined,
});
const say = text => ({ functionCalls: undefined, text, candidates: [{ content: { role: 'model', parts: [{ text }] } }] });

export async function mockGenerate({ contents }) {
  const last = contents[contents.length - 1];
  const fr = last.parts?.find(p => p.functionResponse)?.functionResponse;
  if (fr) {
    const r = fr.response.result;
    if (r.results?.[0]?.content) return say(`${r.results[0].content}\n\nSUGGESTIONS: Tell me about TESBINN | What services do you offer? | Contact details`);
    if (r.results) return say(`I found ${r.count} result(s): ${r.results.map(x => x.name).join(', ')}.\n\nSUGGESTIONS: Request a quote | Compare products | Talk to a person`);
    if (r.loginRequired) return say('To continue, please **sign in** or create a free TradeEthiopia account using the button below. Your request details are saved.');
    if (r.links) return say('Here are our official links. Follow us to stay updated!');
    if (r.summary) return say('Here is your request summary. Please confirm to submit it.');
    if (r.submitted) return say(`Submitted! Your reference number is **${r.submitted.id}**.`);
    if (r.requests) return say(`You have ${r.requests.length} request(s): ${r.requests.map(x => `${x.id} (${x.status})`).join(', ')}.`);
    if (r.missingFields) return say(`To continue I need: ${r.missingFields.join(', ')}.`);
    return say('Done. (mock mode)');
  }
  const q = lastUserText(contents);
  if (/^(yes|confirm|አዎ)/.test(q)) return call('confirmRequest', {});
  if (/quote|signed in/.test(q)) return call('prepareRequest', { type: 'quote', productId: 'TE01', quantity: '2 containers', destination: 'Dubai' });
  if (/social|follow|website|link|facebook|telegram/.test(q)) return call('getLinks', { platform: /tesbinn/.test(q) ? 'tesbinn' : /enisra/.test(q) ? 'enisra' : 'tradeethiopia' });
  if (/my requests/.test(q)) return call('checkMyRequests', {});
  if (/coffee|sesame|solar|bean|product|ቡና|ሰሊጥ/.test(q)) return call('searchProducts', { query: /ሰሊጥ/.test(q) ? 'sesame' : q.match(/coffee|sesame|solar|bean/)?.[0] || 'coffee' });
  if (/training|course|tesbinn/.test(q)) return call('searchTrainings', { query: q.includes('coffee') ? 'coffee' : '' });
  return call('searchKnowledge', { query: q });
}
