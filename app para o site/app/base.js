// Utilidades: textos, datas, dinheiro, armazenamento no aparelho, avisos e folhas (janelas de baixo para cima).
import { icone } from './icones.js';
export { icone };

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const sim = (v) => ['1', 'true', 'sim', 's'].includes(String(v).toLowerCase());
export const vazio = (v) => v === null || v === undefined || String(v).trim() === '';
export const clonar = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));

const dois = (n) => String(n).padStart(2, '0');
export const isoDe = (d) => `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
export const hoje = () => isoDe(new Date());
export const somarDias = (iso, n) => { const [a, m, d] = iso.split('-').map(Number); return isoDe(new Date(a, m - 1, d + n)); };
export const dataBR = (iso) => (/^\d{4}-\d{2}-\d{2}/.test(iso || '') ? iso.slice(0, 10).split('-').reverse().join('/') : iso || '');
export const horaBR = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : `${dataBR(isoDe(d))} às ${dois(d.getHours())}:${dois(d.getMinutes())}`; };
export const agoraLocal = () => { const d = new Date(); return `${isoDe(d)}T${dois(d.getHours())}:${dois(d.getMinutes())}`; };
export const diasAte = (iso) => { const [a, m, d] = iso.slice(0, 10).split('-').map(Number); const h = new Date(); return Math.round((Date.UTC(a, m - 1, d) - Date.UTC(h.getFullYear(), h.getMonth(), h.getDate())) / 864e5); };

export const moeda = (v) => 'R$ ' + Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const numBR = (v) => Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** '1.500,00', '1500.5', 'R$ 2.000' → número; vazio ou inválido → null (mesma regra do programa). */
export function numero(s) {
  if (typeof s === 'number') return s;
  s = String(s ?? '').replace('R$', '').replace(/\s/g, '');
  if (!s) return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  return /^-?\d*\.?\d+$|^-?\d+\.$/.test(s) ? parseFloat(s) : null;
}

// ------------------------------------------------------------- armazenamento (IndexedDB)
let bd;
const abrir = () => bd ||= new Promise((ok, erro) => {
  const r = indexedDB.open('tmt-projetos', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('kv'); r.result.createObjectStore('ops', { keyPath: 'nome' }); r.result.createObjectStore('anexos', { keyPath: 'nome' }); };
  r.onsuccess = () => ok(r.result);
  r.onerror = () => erro(r.error);
});
async function tx(loja, modo, fn) {
  const b = await abrir();
  return new Promise((ok, erro) => {
    const t = b.transaction(loja, modo);
    const r = fn(t.objectStore(loja));
    t.oncomplete = () => ok(r?.result);
    t.onerror = t.onabort = () => erro(t.error);
  });
}
export const db = {
  ler: (k) => tx('kv', 'readonly', (s) => s.get(k)),
  gravar: (k, v) => tx('kv', 'readwrite', (s) => s.put(v, k)),
  apagar: (k) => tx('kv', 'readwrite', (s) => s.delete(k)),
  ops: () => tx('ops', 'readonly', (s) => s.getAll()),
  gravarOp: (o) => tx('ops', 'readwrite', (s) => s.put(o)),
  apagarOp: (n) => tx('ops', 'readwrite', (s) => s.delete(n)),
  anexo: (n) => tx('anexos', 'readonly', (s) => s.get(n)),
  gravarAnexo: (a) => tx('anexos', 'readwrite', (s) => s.put(a)),
  apagarAnexo: (n) => tx('anexos', 'readwrite', (s) => s.delete(n)),
  limpar: async () => { for (const l of ['kv', 'ops', 'anexos']) await tx(l, 'readwrite', (s) => s.clear()); },
};

// ------------------------------------------------------------- avisos e folhas
let tempo;
export function aviso(txt, tipo = '') {
  const t = $('#aviso');
  t.textContent = txt;
  t.className = 'mostrar ' + tipo;
  clearTimeout(tempo);
  tempo = setTimeout(() => { t.className = ''; }, tipo === 'erro' ? 6000 : 3000);
}

/** Folha por cima da tela. montar(corpo, fechar) preenche. O botão voltar do celular fecha a folha. */
let ignorar = 0;
export function folha(titulo, html, montar, { aoFechar } = {}) {
  const d = document.createElement('dialog');
  d.className = 'folha';
  d.innerHTML = `<header><h2>${esc(titulo)}</h2><button type="button" class="ico" data-fechar aria-label="Fechar">${icone('x')}</button></header><div class="corpo">${html}</div>`;
  document.body.append(d);
  let aberta = true;
  const tirar = () => { aberta = false; window.removeEventListener('popstate', noVoltar); d.close(); d.remove(); };
  const noVoltar = () => { if (!ignorar && d === $$('dialog.folha').at(-1)) { tirar(); aoFechar?.(); } };
  // a promessa só termina quando o histórico já voltou, para poder trocar de tela em seguida
  const fechar = () => new Promise((ok) => {
    if (!aberta) return ok();
    tirar();
    ignorar++;
    window.addEventListener('popstate', () => { ignorar--; aoFechar?.(); ok(); }, { once: true });
    history.back();
  });
  history.pushState({ folha: true }, '');
  window.addEventListener('popstate', noVoltar);
  d.addEventListener('cancel', (e) => { e.preventDefault(); fechar(); });
  d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-fechar]')) fechar(); });
  d.showModal();
  montar?.($('.corpo', d), fechar, d);
  return fechar;
}

export const perguntar = (titulo, texto, sim_ = 'Confirmar', perigo = false) => new Promise((ok) => {
  let r = false;
  folha(titulo, `<p class="texto">${esc(texto)}</p><div class="botoes"><button type="button" class="bt" data-fechar>Cancelar</button><button type="button" class="bt ${perigo ? 'perigo' : 'forte'}" id="pg-sim">${esc(sim_)}</button></div>`,
    (c, fechar) => { $('#pg-sim', c).onclick = () => { r = true; fechar(); }; }, { aoFechar: () => ok(r) });
});
