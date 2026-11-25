// Simple JSON-file storage for leads (quotes, enrollments, job profiles...) and analytics.
// Swap for a real database (PostgreSQL / MongoDB) in production.
import fs from 'fs';

const DIR = './storage';
if (!fs.existsSync(DIR)) fs.mkdirSync(DIR);

function file(name, fallback) {
  const p = `${DIR}/${name}.json`;
  return {
    read: () => (fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : structuredClone(fallback)),
    write: data => fs.writeFileSync(p, JSON.stringify(data, null, 2)),
  };
}

const leadsFile = file('leads', []);
const statsFile = file('analytics', { conversations: 0, messages: 0, toolCalls: {}, languages: {} });

const PREFIX = { quote: 'RFQ', training: 'TRN', job_seeker: 'JOB', employer: 'EMP', consultation: 'CON', support: 'SUP' };

export function addLead(type, data) {
  const leads = leadsFile.read();
  const count = leads.filter(l => l.type === type).length;
  const lead = { id: `${PREFIX[type] || 'LEAD'}-${1001 + count}`, type, ...data, status: 'New', createdAt: new Date().toISOString() };
  leads.push(lead);
  leadsFile.write(leads);
  return lead;
}
export const getLeads = () => leadsFile.read();
export function updateLeadStatus(id, status) {
  const leads = leadsFile.read();
  const lead = leads.find(l => l.id === id);
  if (lead) { lead.status = status; leadsFile.write(leads); }
  return lead;
}

export function track(event, value) {
  const s = statsFile.read();
  if (event === 'conversation') s.conversations++;
  if (event === 'message') s.messages++;
  if (event === 'tool') s.toolCalls[value] = (s.toolCalls[value] || 0) + 1;
  if (event === 'language') s.languages[value] = (s.languages[value] || 0) + 1;
  statsFile.write(s);
}
export const getStats = () => statsFile.read();
