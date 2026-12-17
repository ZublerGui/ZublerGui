// Gera tests/fixtures/horas-exemplo.json: dados FICTÍCIOS só para testes e screenshots.
// Nunca vai para data/hours.json.
import { writeFileSync } from 'node:fs';
let s = 20261217;
const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
const fim = Date.UTC(2026, 11, 17);
const dados = {};
for (let i = 0; i < 371; i++) {
  const d = new Date(fim - i * 86400000);
  const fds = d.getUTCDay() === 0 || d.getUTCDay() === 6;
  if (rnd() < (fds ? 0.45 : 0.15)) continue;
  const h = Math.round(rnd() * rnd() * (fds ? 6 : 12.5) * 4) / 4;
  if (h > 0) dados[d.toISOString().slice(0, 10)] = h;
}
writeFileSync(new URL('./horas-exemplo.json', import.meta.url), JSON.stringify(dados, null, 2) + '\n');
console.log(Object.keys(dados).length, 'dias');
