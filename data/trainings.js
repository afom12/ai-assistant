// TESBINN short trainings (from the TESBINN company profile)
const list = [
  'International Trade & Import/Export', 'Digital Marketing for International Trade', 'Stock Market & Capital Market',
  'International Trade & Stock Market Brokerage', 'Customer Service Excellence', 'Coffee Cupping & Quality Assessment',
  'Sales & Marketing Strategies', 'Business Leadership & Management', 'Business Development for International Trade',
  'Entrepreneurship & Startups', 'Import/Export Marketing & Strategy', 'English for Business', 'Chinese for Business',
  'Basic Gemstone Training', 'Logistics & Transport Management', 'Coffee Business Sustainability', 'Agri-Business Management',
  'E-Commerce & Online Trade', 'AI for Business Applications', 'AI & Machine Learning for Business App Development', 'Branding',
  'Diaspora Marketing', 'Valuation', 'Content Writing Skills', 'Telemarketing', 'Data Science', 'Public Speaking',
  'Proposal Writing', 'Human Resource & ERP Systems', 'Office Administration & Secretarial Skills', 'Ticketing', 'Reception',
  'Business Support', 'Business Law', 'Personal Development', 'Emotional Intelligence & Personal Development',
  'Tour Guiding & Hospitality Management', 'Basic Accounting for Beginners', 'Hotel Reception & Front Desk Operations',
  'Language & Communication for Business', 'Specialized Industry Training', 'Digital Business & Technology',
  'Branding, Marketing & Customer Engagement', 'Business Operations & Management', 'Personal & Professional Development',
  'Hospitality, Tourism & Front Desk Management', 'Supply Chain Management',
];

const area = name => {
  const n = name.toLowerCase();
  if (/trade|import|export|logistic|supply|diaspora/.test(n)) return 'International Trade & Logistics';
  if (/stock|capital|valuation|accounting|brokerage/.test(n)) return 'Finance & Investment';
  if (/coffee|gemstone|agri/.test(n)) return 'Coffee, Agriculture & Gemstones';
  if (/ai |ai&|data|digital|e-commerce|machine/.test(n + ' ')) return 'Technology & Digital';
  if (/marketing|sales|brand|content|telemarketing|customer/.test(n)) return 'Marketing & Sales';
  if (/english|chinese|language|public speaking/.test(n)) return 'Languages & Communication';
  if (/hotel|tour|hospitality|ticketing|reception|front desk/.test(n)) return 'Hospitality & Tourism';
  return 'Business & Personal Development';
};

export const trainings = list.map((name, i) => ({
  id: `TS${String(i + 1).padStart(2, '0')}`,
  name,
  area: area(name),
  formats: ['Online', 'Physical classroom'],
}));
