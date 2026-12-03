export type Answers = Record<string, string | string[]>;
export function isAnswerName(name: string) {
 return !['__proto__','prototype','constructor'].includes(name);
}
function clean(value: unknown): Answers {
 if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
 return Object.fromEntries(Object.entries(value).filter(([name,answer]) =>
  isAnswerName(name) && (typeof answer === 'string' || Array.isArray(answer) && answer.every(item => typeof item === 'string'))
 ).map(([name,answer]) => [name,Array.isArray(answer) ? [...answer] : answer]));
}
export function createStore(storage: Storage, key: string) {
 let memory: Answers = {};
 return {
  read(): Answers { try { memory = clean(JSON.parse(storage.getItem(key) || '{}')); } catch {} return clean(memory); },
  write(value: Answers) { memory = clean(value); try { storage.setItem(key, JSON.stringify(memory)); } catch {} },
  clear() { memory = {}; try { storage.removeItem(key); } catch {} }
 };
}
