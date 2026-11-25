// Knowledge base: loads knowledge/*.md, splits by "# " headings, and ranks sections with BM25.
// Runs locally, so it uses no AI quota.
import fs from 'fs';
import path from 'path';

const DIR = path.resolve('knowledge');
const STOP = new Set('the a an and or of to in on for with by is are be what how who where when do does can i you we our your it this that about tell me us'.split(' '));

const tokenize = s => s.toLowerCase().replace(/[^a-z0-9ሀ-፿\s]/g, ' ').split(/\s+/)
  .filter(w => w && !STOP.has(w)).map(w => w.replace(/(ies)$/, 'y').replace(/s$/, ''));

const chunks = [];
for (const file of fs.readdirSync(DIR).filter(f => f.endsWith('.md'))) {
  const platform = path.basename(file, '.md');
  const text = fs.readFileSync(path.join(DIR, file), 'utf8');
  for (const part of text.split(/^# /m).filter(p => p.trim())) {
    const [title, ...body] = part.split('\n');
    const content = body.join('\n').trim();
    chunks.push({ platform, title: title.trim(), content, tokens: tokenize(`${title} ${title} ${content}`) });
  }
}

const N = chunks.length;
const avgLen = chunks.reduce((s, c) => s + c.tokens.length, 0) / N;
const df = new Map();
for (const c of chunks) for (const t of new Set(c.tokens)) df.set(t, (df.get(t) || 0) + 1);

export function searchKnowledge(query, platform, k = 4) {
  const q = tokenize(query);
  const scored = chunks
    .filter(c => !platform || c.platform === platform)
    .map(c => {
      let score = 0;
      for (const t of q) {
        const tf = c.tokens.filter(x => x === t || (t.length > 4 && x.startsWith(t))).length;
        if (!tf) continue;
        const idf = Math.log(1 + (N - (df.get(t) || 0) + 0.5) / ((df.get(t) || 0) + 0.5));
        score += idf * (tf * 2.2) / (tf + 1.2 * (0.25 + 0.75 * c.tokens.length / avgLen));
      }
      return { c, score };
    })
    .filter(x => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
  return scored.map(({ c, score }) => ({ platform: c.platform, section: c.title, content: c.content, score: +score.toFixed(2) }));
}

export const knowledgeStats = () => ({ sections: N, platforms: [...new Set(chunks.map(c => c.platform))] });
