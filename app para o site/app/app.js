// Telas do app.
import { $, $$, agoraLocal, aviso, clonar, dataBR, db, diasAte, esc, folha, hoje, horaBR, icone, moeda, numBR, numero, perguntar, sim, somarDias, vazio } from './base.js';
import * as D from './sinc.js';
import { ativar, campo, campoCadastro, distribuidoras, faltando, htmlCampo, htmlCampos, ler, listaFotos, por, valorTxt } from './campos.js';

const { S, achar, visao } = D;
const tela = $('#tela'), topo = $('#topo'), abas = $('#abas');
let navegou = 0, passo = 0;               // telas abertas dentro do app; passo da próxima troca de endereço
const ir = (h) => { if (location.hash !== '#/' + h) { passo = 1; location.hash = '#/' + h; } };
const trocar = (h) => { if (location.hash === '#/' + h) desenhar(); else { passo = 0.5; location.replace('#/' + h); } };

// ============================================================= peças
const tag = (t, c = '') => (t ? `<span class="tag ${c}">${esc(t)}</span>` : '');
const pend = (r) => (r._pendente ? tag(r._pendente === 2 ? 'aguardando o computador' : 'a enviar', 'atn') : '');
const li = ({ h, i, t, s, v, vs, c = '', d = '', tags = '' }) => `<${h ? `a href="#/${h}"` : 'button type="button"'} class="li ${c}" ${d}>${i ? icone(i) : ''}<span class="t"><b>${esc(t)}</b>${s ? `<small>${esc(s)}</small>` : ''}${tags ? `<span class="tags">${tags}</span>` : ''}</span>${v || vs ? `<span class="v">${esc(v || '')}${vs ? `<small>${esc(vs)}</small>` : ''}</span>` : ''}${h ? icone('seta') : ''}</${h ? 'a' : 'button'}>`;
const caixa = (itens, vazioTxt) => `<div class="cx">${itens.length ? itens.join('') : `<p class="vazio">${esc(vazioTxt)}</p>`}</div>`;
const sec = (t, acao = '') => `<h2 class="sec"><span>${esc(t)}</span>${acao}</h2>`;
const seg = (nome, itens, atual) => `<div class="seg" data-seg="${nome}">${itens.map(([k, r]) => `<button type="button" data-v="${k}" aria-pressed="${k === atual}">${esc(r)}</button>`).join('')}</div>`;
const dl = (pares) => `<dl class="dl p">${pares.filter(([, v]) => !vazio(v)).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd class="texto">${esc(v)}</dd></div>`).join('')}</dl>`;
const nota = (txt, c = '') => `<div class="nota ${c}">${icone('alerta')}<div>${txt}</div></div>`;
const nenhum = (oque) => ({ titulo: oque, volta: true, html: `<p class="vazio">Este registro não existe mais. Ele pode ter sido excluído no computador.</p>` });
const rot = (r) => `${r.codigo ? r.codigo + ' · ' : ''}${r.nome}`;
const servico = (k) => S.telas.servicos[k]?.nome || k;
const opClientes = () => [['', '(sem cliente)'], ...visao().clientes.map((c) => [c.id, rot(c)])];
const opObras = (cli) => [['', '(nenhum)'], ...visao().obras.filter((o) => !cli || !o.cliente_id || String(o.cliente_id) === String(cli)).map((o) => [o.id, rot(o)])];
const idCampo = (v) => (v === '' || v == null ? null : /^\d+$/.test(v) ? Number(v) : v);
const semAcento = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const COR_PROP = { 'dar retorno': 'atn', vencida: 'erro', recusada: 'erro', cancelada: '', cancelado: '', aceita: 'ok', assinado: 'ok', 'concluído': 'ok' };
const COR_SIT = { atrasado: 'erro', breve: 'atn', atrasada: 'erro', vencida: 'erro', 'vence em breve': 'atn', paga: 'ok' };
const memoria = {};                       // filtro e busca de cada lista, enquanto o app está aberto
const mapaUrl = (o) => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(o.coordenadas || [o.endereco, o.cidade, o.uf].filter(Boolean).join(', '));
const zap = (tel) => { let n = String(tel || '').replace(/\D/g, ''); if (!n) return ''; if (n.length <= 11) n = '55' + n; return 'https://wa.me/' + n; };

/** Formulário numa folha. aoSalvar devolve texto de erro, ou nada se deu certo. */
function formulario(titulo, campos, valores, aoSalvar, botao = 'Salvar', { extra = '', montar } = {}) {
  folha(titulo, htmlCampos(campos, valores) + extra + `<div class="botoes"><button type="button" class="bt forte" id="f-ok">${esc(botao)}</button></div>`, (c, fechar) => {
    ativar(c);
    montar?.(c);
    $('#f-ok', c).onclick = async (e) => {
      if (faltando(c, campos)) return;
      e.target.disabled = true;
      try {
        const v = ler(c);
        const erro = aoSalvar.length > 1 ? await aoSalvar(v, fechar) : (await fechar(), await aoSalvar(v));
        if (erro) { aviso(erro, 'erro'); e.target.disabled = false; }
      } catch (er) { aviso(er.message, 'erro'); e.target.disabled = false; }
    };
  });
}
/** Lista de escolhas numa folha. */
function escolher(titulo, itens, aoEscolher) {
  folha(titulo, itens.map((x, i) => li({ ...x, h: '', d: `data-i="${i}"` })).join('') || '<p class="vazio">Nada para escolher.</p>', (c, fechar) => {
    c.onclick = async (e) => { const b = e.target.closest('[data-i]'); if (b) { await fechar(); aoEscolher(itens[+b.dataset.i]); } };
  });
}
/** Busca que filtra os .li já desenhados. */
function filtrar(raiz, chave) {
  const inp = $('.busca input', raiz);
  if (!inp) return;
  const f = () => { const q = semAcento(inp.value); memoria[chave] = inp.value; let n = 0; $$('[data-busca]', raiz).forEach((e) => { const ok = !q || e.dataset.busca.includes(q); e.hidden = !ok; e.style.display = ok ? '' : 'none'; n += ok; }); const v = $('.nada', raiz); if (v) v.hidden = n > 0; };
  inp.value = memoria[chave] || '';
  inp.oninput = f;
  f();
}
const buscaHtml = (r) => `<div class="busca">${icone('busca')}<input type="search" placeholder="${esc(r)}" aria-label="${esc(r)}"></div>`;
const db_ = (...x) => `data-busca="${esc(semAcento(x.join(' ')))}"`;

// ---------------- rascunho: o que está sendo digitado não se perde se o app fechar
// (no localStorage porque grava na hora, mesmo com o app sendo fechado; as fotos ficam no IndexedDB)
const rasc = {
  t: 0, falta: null,
  guardar(k, f) { clearTimeout(this.t); this.falta = [k, f]; this.t = setTimeout(() => this.agora(), 300); },
  agora() { if (!this.falta) return; const [k, f] = this.falta; this.falta = null; clearTimeout(this.t); try { localStorage.setItem('r:' + k, JSON.stringify(f())); } catch { /* sem espaço: segue sem rascunho */ } },
  ler(k) { try { return JSON.parse(localStorage.getItem('r:' + k)); } catch { return null; } },
  apagar(k) { clearTimeout(this.t); this.falta = null; localStorage.removeItem('r:' + k); },
};
const htmlRascunho = `<div class="nota">${icone('editar')}<div>Continuando de onde você parou. <button type="button" id="descartar">Descartar o rascunho</button></div></div>`;

// ============================================================= início
const T = {};
T.inicio = () => {
  const v = visao(), av = [];
  const p = (peso, o) => av.push([peso, o]);
  for (const a of S.avisos.filter((x) => !x.visto && x.situacao !== 'ok')) p(-10, { h: 'sinc', i: 'alerta', c: 'erro', t: a.situacao === 'conflito' ? 'Alterado também no computador' : 'O computador não aplicou', s: `${a.titulo}: ${a.msg.length > 110 ? a.msg.slice(0, 110) + '…' : a.msg}` });
  for (const o of v.obras) { const [s, t] = D.prazo(o); if (s === 'atrasado' || s === 'breve') p(diasAte(o.prazo_entrega), { h: 'projeto/' + o.id, i: 'calendario', c: s === 'atrasado' ? 'erro' : 'atn', t: o.nome, s: t }); }
  for (const r of v.comerciais) if (D.situacaoProposta(r) === 'dar retorno') p(diasAte(r.retorno_em), { h: 'doc/' + r.id, i: 'telefone', c: 'atn', t: `Dar retorno: ${D.nomeCliente(r.cliente_id) || r.codigo}`, s: `${r.codigo} · ${moeda(D.valorDe(r))}` });
  for (const x of v.parcelas) { const s = D.situacaoParcela(x); if (s === 'atrasada' || s === 'vence em breve') p(diasAte(x.vencimento), { h: 'contas/receber', i: 'dinheiro', c: s === 'atrasada' ? 'erro' : 'atn', t: `Receber de ${D.nomeCliente(x.cliente_id) || 'cliente'}: ${moeda(x.valor)}`, s: `${s === 'atrasada' ? 'Venceu' : 'Vence'} em ${dataBR(x.vencimento)}` }); }
  for (const x of v.contas) { const [s, t] = D.situacaoConta(x); if (s === 'vencida' || s === 'breve') p(diasAte(x.vencimento), { h: 'contas/pagar', i: 'dinheiro', c: s === 'vencida' ? 'erro' : 'atn', t: `Pagar ${x.descricao}${x.valor ? ': ' + moeda(x.valor) : ''}`, s: t }); }
  for (const x of v.postagens) if (x.situacao !== 'Publicada' && x.data && x.data <= hoje()) p(diasAte(x.data), { h: 'postagem/' + x.id, i: 'artes', c: 'atn', t: x.titulo, s: x.data === hoje() ? 'Postagem para hoje' : `Postagem era para ${dataBR(x.data)}` });
  av.sort((a, b) => a[0] - b[0]);
  const todos = memoria.todosAvisos;
  const lista = (todos ? av : av.slice(0, 5)).map(([, o]) => li(o));
  const and = v.obras.filter((o) => !S.telas.encerradas.includes(o.situacao)).sort((a, b) => (a.prazo_entrega || '9').localeCompare(b.prazo_entrega || '9'));
  const at = (h, i, t) => `<${h.startsWith('!') ? `button type="button" data-ac="${h.slice(1)}"` : `a href="#/${h}"`}>${icone(i)}<span>${t}</span></${h.startsWith('!') ? 'button' : 'a'}>`;
  return {
    marca: true, aba: 'inicio',
    html: (S.erro ? nota(esc(S.erro)) : '') +
      sec('Precisa de atenção', av.length > 5 ? `<button type="button" id="todos">${todos ? 'Ver menos' : `Ver as ${av.length}`}</button>` : '') + caixa(lista, 'Nada vencido nem para os próximos dias.') +
      sec('Em campo') + `<div class="atalhos">${at('!foto', 'camera', 'Foto')}${at('!anotacao', 'nota', 'Anotação')}${at('checklists', 'checklist', 'Checklist')}${at('calculos', 'calculo', 'Cálculos')}${at('honorarios', 'honorarios', 'Honorários')}${at('postagens', 'artes', 'Postagens')}</div>` +
      sec('Projetos em andamento', '<a href="#/projetos">Todos</a>') + caixa(and.slice(0, 5).map(liObra), 'Nenhum projeto em andamento.') +
      sec('Últimas anotações', '<a href="#/anotacoes">Todas</a>') + caixa(v.anotacoes.slice(0, 3).map(liAnot), 'Nenhuma anotação.'),
    montar: () => { const b = $('#todos'); if (b) b.onclick = () => { memoria.todosAvisos = !todos; desenhar(); }; },
  };
};
const liObra = (o) => { const [s, t] = D.prazo(o); return li({ h: 'projeto/' + o.id, t: o.nome, s: [o.codigo, D.nomeCliente(o.cliente_id)].filter(Boolean).join(' · '), tags: tag(t, COR_SIT[s]) + (o.situacao && o.situacao !== 'Em andamento' && !S.telas.encerradas.includes(o.situacao) ? tag(o.situacao) : '') + pend(o), d: db_(o.codigo, o.nome, D.nomeCliente(o.cliente_id), o.endereco, o.cidade, o.tipo, o.uc) }); };
const liAnot = (a) => { const o = achar('obras', a.obra_id), c = achar('clientes', a.cliente_id); return li({ i: 'nota', t: (a.texto || a.tipo || '').slice(0, 140), s: [a.tipo, o?.nome || c?.nome || a.referencia, dataBR(a.carimbo)].filter(Boolean).join(' · '), v: a.tipo === 'Checklist de visita' ? '' : (a.valor || '').slice(0, 14), tags: pend(a), d: `data-anot="${esc(a.id)}" ` + db_(a.texto, a.tipo, o?.nome, c?.nome, a.referencia) }); };
const liDoc = (r) => { const s = D.situacaoProposta(r); return li({ h: 'doc/' + r.id, t: D.nomeCliente(r.cliente_id) || '(sem cliente)', s: `${r.codigo || (r.tipo === 'proposta' ? 'Proposta nova' : 'Contrato novo')} · ${servico(r.servico)}`, v: D.valorDe(r) ? numBR(D.valorDe(r)) : '', tags: tag(s, COR_PROP[s]) + pend(r), d: db_(r.codigo, D.nomeCliente(r.cliente_id), servico(r.servico), s) }); };
const liCalc = (c, comObra) => { const m = S.telas.modulos[c.modulo]; return li({ h: 'calculo/' + c.id, i: 'calculo', t: c.titulo || m?.nome_curto || c.modulo, s: [m?.sigla, c.revisao, comObra && achar('obras', c.obra_id)?.nome].filter(Boolean).join(' · '), tags: tag(c.resumo_curto || 'não calculado') + pend(c), d: db_(c.titulo, m?.sigla, m?.nome, achar('obras', c.obra_id)?.nome) }); };

// ============================================================= projetos
T.projetos = () => {
  const f = memoria.fobra ||= 'and', v = visao().obras;
  const sel = v.filter((o) => (f === 'todos' ? true : f === 'and' ? !S.telas.encerradas.includes(o.situacao) : ['atrasado', 'breve'].includes(D.prazo(o)[0])));
  return {
    titulo: 'Projetos', aba: 'projetos', mais: () => editarObra(),
    html: buscaHtml('Buscar por nome, cliente ou cidade') + seg('fobra', [['and', 'Em andamento'], ['prazo', 'Prazo'], ['todos', 'Todos']], f) + caixa(sel.map(liObra), f === 'prazo' ? 'Nenhuma entrega atrasada ou para os próximos 3 dias.' : 'Nenhum projeto aqui. Toque em + para cadastrar.') + '<p class="vazio nada" hidden>Nada encontrado. Confira o filtro acima.</p>',
    montar: () => filtrar(tela, 'busca-obra'),
  };
};
T.projeto = (id) => {
  const o = achar('obras', id), v = visao();
  if (!o) return nenhum('Projeto');
  const cli = achar('clientes', o.cliente_id), da = (t) => v[t].filter((x) => String(x.obra_id) === String(o.id));
  const calc = da('calculos'), docs = da('comerciais'), an = da('anotacoes'), [s, t] = D.prazo(o);
  return {
    titulo: o.nome, sub: o.codigo || 'Projeto novo', aba: 'projetos', volta: 'projetos', editar: () => editarObra(o),
    html: `<div class="cx p"><div class="tags" style="margin:0">${tag(o.tipo)}${tag(o.situacao)}${s !== 'encerrado' ? tag(t && `${dataBR(o.prazo_entrega)} · ${t}`, COR_SIT[s]) : ''}${pend(o)}</div></div>
      <div class="acoes"><button type="button" data-ac="foto">${icone('camera')}Foto</button><button type="button" data-ac="anotacao">${icone('nota')}Anotação</button><button type="button" data-ac="checklist">${icone('checklist')}Checklist</button>${o.endereco || o.coordenadas ? `<a href="${esc(mapaUrl(o))}" target="_blank" rel="noopener">${icone('mapa')}Mapa</a>` : ''}</div>` +
      sec('Dados') + `<div class="cx">${cli ? li({ h: 'cliente/' + cli.id, i: 'clientes', t: cli.nome, s: cli.telefone || cli.codigo }) : ''}${dl([['Endereço', [o.endereco, [o.cidade, o.uf].filter(Boolean).join('/')].filter(Boolean).join(', ')], ['Distribuidora', o.concessionaria], ['Unidade consumidora', o.uc], ['Observações', o.obs]])}</div>` +
      sec('Cálculos', `<button type="button" id="ncalc">${icone('mais')}Novo</button>`) + caixa(calc.map((c) => liCalc(c)), 'Nenhum cálculo neste projeto.') +
      sec('Propostas e contratos', `<button type="button" id="ndoc">${icone('mais')}Nova proposta</button>`) + caixa(docs.map(liDoc), 'Nenhuma proposta ou contrato neste projeto.') +
      sec('Anotações e arquivos de campo') + caixa(an.map(liAnot), 'Nenhuma anotação.') +
      htmlDrive(),
    montar: () => {
      $('#ncalc').onclick = () => novoCalculo(o.id);
      $('#ndoc').onclick = () => ir(`doc-editar/proposta?obra=${o.id}&cliente=${o.cliente_id || ''}`);
      drive(cli?.codigo, o.codigo);
    },
    contexto: { obra: o.id, cliente: o.cliente_id },
  };
};
const htmlDrive = () => sec('Documentos no Drive', '<button type="button" id="drive">Ver arquivos</button>') + '<div id="arqs"><div class="cx"><p class="vazio">PDFs, plantas e fotos guardados no Drive. Precisa de internet.</p></div></div>';
function drive(cliente, obra) {
  const b = $('#drive');
  b.onclick = async () => {
    const alvo = $('#arqs');
    if (!obra && !cliente) { alvo.innerHTML = caixa([], 'A pasta é criada quando o computador receber este cadastro.'); return; }
    b.disabled = true;
    alvo.innerHTML = caixa([], 'Procurando no Drive…');
    try {
      const l = await D.listarArquivos(cliente, obra);
      alvo.innerHTML = caixa(l.map(liArq), 'Nenhum documento nesta pasta ainda.');
    } catch (e) { alvo.innerHTML = nota(esc(e.message), 'erro'); }
    b.disabled = false;
  };
}
const liArq = (a) => `<a class="li" href="${esc(/^https:\/\/(drive|docs)\.google\.com\//.test(a.url) ? a.url : '#')}" target="_blank" rel="noopener">${icone(/\.pdf$/i.test(a.nome) ? 'pdf' : /\.(jpe?g|png|heic|webp)$/i.test(a.nome) ? 'artes' : 'arquivo')}<span class="t"><b>${esc(a.nome)}</b><small>${esc([a.pasta, horaBR(a.em)].filter(Boolean).join(' · '))}</small></span>${icone('externo')}</a>`;

function editarObra(o, cliente) {
  const L = S.telas;
  const cs = [
    { k: 'nome', r: 'Nome do projeto', t: 'texto', ob: true }, { k: 'cliente_id', r: 'Cliente', t: 'combo', o: opClientes() },
    { k: 'tipo', r: 'Tipo', t: 'combo_livre', o: L.tipos }, { k: 'situacao', r: 'Situação', t: 'combo', o: L.situacoes },
    { k: 'prazo_entrega', r: 'Prazo de entrega', t: 'data' }, { k: 'endereco', r: 'Endereço', t: 'texto' }, { k: 'cidade', r: 'Cidade', t: 'texto' },
    { k: 'uf', r: 'UF', t: 'combo', o: L.ufs }, { k: 'concessionaria', r: 'Distribuidora de energia', t: 'combo_livre', o: distribuidoras(o?.uf || 'PR'), dica: 'Vazio = a principal do estado.' },
    { k: 'uc', r: 'Unidade consumidora', t: 'texto' }, { k: 'coordenadas', r: 'Coordenadas', t: 'texto' }, { k: 'obs', r: 'Observações', t: 'longo' }];
  formulario(o ? 'Editar projeto' : 'Novo projeto', cs, o ? { ...o, cliente_id: o.cliente_id ?? '' } : { tipo: L.tipos[0], situacao: L.situacoes[0], cidade: 'Cascavel', uf: 'PR', cliente_id: cliente ?? '' }, async (v) => {
    v.cliente_id = idCampo(v.cliente_id);
    v.concessionaria = v.concessionaria.replace(/\s*\([A-Z]{2}\)\s*$/, '');
    if (!v.concessionaria || (/copel/i.test(v.concessionaria) && v.uf !== 'PR')) v.concessionaria = L.distribuidoras[v.uf]?.[0] || '';
    const id = await D.salvar('obras', o?.id, v, `Projeto ${v.nome}`, null, 'projeto/{id}');
    aviso('Projeto salvo');
    if (!o) ir('projeto/' + id);
  }, 'Salvar', {
    extra: `<button type="button" class="bt cheio" id="gps">${icone('mapa')}Usar a localização atual</button>`,
    montar: (c) => {
      $('[data-k=uf]', c).onchange = (e) => { $('#c-concessionaria-l', c).innerHTML = distribuidoras(e.target.value).map((d) => `<option value="${esc(d)}">`).join(''); };
      $('#gps', c).onclick = (e) => {
        const b = e.currentTarget;
        b.disabled = true;
        navigator.geolocation?.getCurrentPosition((p) => { por(c, 'coordenadas', `${p.coords.latitude.toFixed(6)}, ${p.coords.longitude.toFixed(6)}`); aviso(`Localização preenchida (precisão de ${Math.round(p.coords.accuracy)} m)`); b.disabled = false; },
          () => { aviso('Não consegui a localização. Confira a permissão do navegador.', 'erro'); b.disabled = false; }, { enableHighAccuracy: true, timeout: 20000 });
      };
    },
  });
}

// ============================================================= clientes
T.clientes = () => ({
  titulo: 'Clientes', aba: 'clientes', mais: () => editarCliente(),
  html: buscaHtml('Buscar por nome, telefone ou cidade') + caixa([...visao().clientes].sort((a, b) => a.nome.localeCompare(b.nome)).map((c) => li({ h: 'cliente/' + c.id, t: c.nome, s: [c.codigo, c.telefone, c.cidade].filter(Boolean).join(' · '), tags: pend(c), d: db_(c.nome, c.codigo, c.telefone, (c.telefone || '').replace(/\D/g, ''), c.email, c.cidade, c.cpf_cnpj) })), 'Nenhum cliente. Toque em + para cadastrar.') + '<p class="vazio nada" hidden>Nenhum cliente encontrado.</p>',
  montar: () => filtrar(tela, 'busca-cli'),
});
T.cliente = (id) => {
  const c = achar('clientes', id), v = visao();
  if (!c) return nenhum('Cliente');
  const do_ = (t) => v[t].filter((x) => String(x.cliente_id) === String(c.id));
  const tel = String(c.telefone || '').replace(/[^\d+]/g, '');
  return {
    titulo: c.nome, sub: c.codigo || 'Cliente novo', aba: 'clientes', volta: 'clientes', editar: () => editarCliente(c), contexto: { cliente: c.id },
    html: (c._pendente ? `<div class="cx p">${pend(c)}</div>` : '') + `<div class="acoes">${tel ? `<a href="${zap(tel)}" target="_blank" rel="noopener">${icone('zap')}WhatsApp</a><a href="tel:${esc(tel)}">${icone('telefone')}Ligar</a>` : ''}${c.email ? `<a href="mailto:${esc(c.email)}">${icone('email')}E-mail</a>` : ''}<button type="button" data-ac="anotacao">${icone('nota')}Anotação</button><button type="button" data-ac="foto">${icone('camera')}Documento</button></div>` +
      sec('Projetos', `<button type="button" id="nobra">${icone('mais')}Novo</button>`) + caixa(do_('obras').map(liObra), 'Nenhum projeto.') +
      sec('Propostas e contratos', `<button type="button" id="ndoc">${icone('mais')}Nova proposta</button>`) + caixa(do_('comerciais').map(liDoc), 'Nenhuma proposta ou contrato.') +
      sec('Dados') + `<div class="cx">${dl([['Telefone', c.telefone], ['E-mail', c.email], [c.tipo === 'PJ' ? 'CNPJ' : 'CPF', c.cpf_cnpj], ['RG', c.rg], ['Representante', c.representante], ['Nacionalidade', c.tipo === 'PJ' ? '' : c.nacionalidade], ['Estado civil', c.estado_civil], ['Profissão', c.profissao], ['Endereço', [c.endereco, c.bairro, [c.cidade, c.uf].filter(Boolean).join('/'), c.cep].filter(Boolean).join(', ')], ['Observações', c.obs]])}</div>` + htmlDrive(),
    montar: () => {
      $('#nobra').onclick = () => editarObra(null, c.id);
      $('#ndoc').onclick = () => ir(`doc-editar/proposta?cliente=${c.id}`);
      drive(c.codigo, '');
    },
  };
};
function editarCliente(c, depois) {
  const cs = S.telas.cliente.map(campoCadastro).map((x) => ({ ...x, ob: x.k === 'nome', t: x.k === 'obs' ? 'longo' : x.t }));
  formulario(c ? 'Editar cliente' : 'Novo cliente', cs, c || { tipo: 'PF', nacionalidade: 'brasileiro(a)', cidade: 'Cascavel', uf: 'PR' }, async (v) => {
    const id = await D.salvar('clientes', c?.id, v, `Cliente ${v.nome}`, null, 'cliente/{id}');
    aviso('Cliente salvo');
    if (depois) depois(id); else if (!c) ir('cliente/' + id);
  });
}

// ============================================================= anotações, fotos e checklists
T.anotacoes = () => ({
  titulo: 'Anotações', volta: '', mais: () => anotar({}),
  html: buscaHtml('Buscar nas anotações') + caixa(visao().anotacoes.map(liAnot), 'Nenhuma anotação.') + '<p class="vazio nada" hidden>Nada encontrado.</p>', montar: () => filtrar(tela, 'busca-anot'),
});
function verAnotacao(id) {
  const a = achar('anotacoes', id);
  if (!a) return;
  const o = achar('obras', a.obra_id);
  folha(a.tipo || 'Anotação', `<p class="texto">${esc(a.texto)}</p>${a.valor && a.tipo !== 'Checklist de visita' ? `<p style="margin-top:10px"><b>${esc(a.valor)}</b></p>` : ''}<p style="margin-top:12px;color:var(--suave)">${esc([o && rot(o), horaBR(a.carimbo)].filter(Boolean).join(' · '))}</p><div class="botoes">${o ? '<button type="button" class="bt" id="va-o">Abrir projeto</button>' : ''}<button type="button" class="bt forte" id="va-c">Copiar texto</button></div>`, (c, fechar) => {
    $('#va-c', c).onclick = () => copiar([a.texto, a.valor].filter(Boolean).join('\n'));
    const b = $('#va-o', c);
    if (b) b.onclick = async () => { await fechar(); ir('projeto/' + o.id); };
  });
}
const copiar = (t) => navigator.clipboard.writeText(t).then(() => aviso('Copiado'), () => aviso('Não consegui copiar', 'erro'));
const camposOnde = () => [{ k: 'obra_id', r: 'Projeto', t: 'combo', o: opObras() }, { k: 'cliente_id', r: 'Cliente (se não for de um projeto)', t: 'combo', o: opClientes() }];
const onde = (x) => ({ obra_id: x.obra ?? '', cliente_id: x.cliente ?? '' });

function anotar(ctx) {
  const cs = [{ k: 'tipo', r: 'Tipo', t: 'botoes', o: S.telas.tipos_anotacao }, { k: 'texto', r: 'Texto', t: 'longo', ob: true, dica: 'Dica: use o microfone do teclado para ditar.' }, { k: 'valor', r: 'Valor medido (opcional)', t: 'texto', dica: 'Ex.: 18,5 Ω' }, ...camposOnde()];
  formulario('Nova anotação', cs, { tipo: S.telas.tipos_anotacao[0], ...onde(ctx) }, async (v) => {
    const o = achar('obras', idCampo(v.obra_id));
    await D.salvar('anotacoes', null, { tipo: v.tipo || 'Anotação', texto: v.texto, valor: v.valor, obra_id: o?.id ?? null, cliente_id: o ? o.cliente_id ?? null : idCampo(v.cliente_id), carimbo: agoraLocal() }, `Anotação: ${v.texto.slice(0, 50)}`, null, 'anotacoes');
    aviso('Anotação salva');
  });
}
function fotografar(ctx) {
  const inp = Object.assign(document.createElement('input'), { type: 'file', multiple: true, accept: 'image/*,application/pdf,.dwg,.dxf,.docx,.xlsx' });
  inp.onchange = async () => {
    aviso('Preparando…');
    const as = [];
    for (const a of inp.files) try { as.push(await D.guardarArquivo(a)); } catch (e) { aviso(e.message, 'erro'); }
    if (!as.length) return;
    const cs = [{ k: 'legenda', r: 'Descrição (opcional)', t: 'texto' }, ...camposOnde()];
    const urls = as.filter((a) => /^image/.test(a.blob.type)).map((a) => URL.createObjectURL(a.blob));
    formulario(as.length === 1 ? 'Enviar arquivo' : `Enviar ${as.length} arquivos`, cs, onde(ctx), async (v, fechar) => {
      if (!v.obra_id && !v.cliente_id) return 'Escolha o projeto ou o cliente.';
      await fechar();
      for (const a of as) await D.enviarArquivo(a, { obra: idCampo(v.obra_id) ?? undefined, cliente: idCampo(v.cliente_id) ?? undefined, legenda: v.legenda });
      aviso('Na fila de envio');
    }, 'Enviar', { montar: (c) => c.insertAdjacentHTML('afterbegin', `<div class="fotos" style="margin-bottom:14px">${urls.map((u) => `<div class="mini"><img src="${u}" alt=""></div>`).join('')}${as.filter((a) => !/^image/.test(a.blob.type)).map((a) => `<div class="mini"><span class="nomefoto">${icone('arquivo')}${esc(a.original)}</span></div>`).join('')}</div>`) });
  };
  inp.click();
}

const porNumero = () => Object.entries(S.telas.servicos).sort((a, b) => a[1].numero.localeCompare(b[1].numero));
T.checklists = (_, q) => ({ titulo: 'Checklist de visita', volta: '', html: `<p class="vazio">Escolha o serviço. O PDF timbrado sai no computador, na pasta do projeto.</p>` + caixa(porNumero().map(([k, s]) => li({ h: `checklist/${k}${q.obra || q.cliente ? `?obra=${q.obra || ''}&cliente=${q.cliente || ''}` : ''}`, i: 'checklist', t: s.nome }))) });
T.checklist = async (serv, q) => {
  const s = S.telas.servicos[serv];
  if (!s) return nenhum('Checklist');
  const k = 'chk-' + serv, r = await rasc.ler(k), v = r || { ...onde(q) };
  const conv = (it) => ({ k: it.titulo, r: it.titulo.replace(/^.*: (itens feitos)/, 'Itens feitos').replace(/ \(\d\)$/, ''), t: { multipla: 'marcar', escolha: 'botoes', paragrafo: 'longo', data: 'datahora' }[it.tipo] || 'texto', o: it.opcoes });
  return {
    titulo: s.nome, sub: 'Checklist de visita', volta: 'checklists', edicao: true,
    html: (r ? htmlRascunho : '') + `<div class="cx p">${htmlCampos(camposOnde(), v)}${htmlCampo({ k: '_novo', r: S.telas.campo_novo, t: 'texto' }, v._novo)}</div>` +
      s.checklist.map((x, i) => `<details class="cx"${i < 2 || r ? ' open' : ''}><summary>${esc(x.titulo)}${icone('seta')}</summary><div class="p" style="padding-top:2px">${htmlCampos(x.itens.map(conv), v)}</div></details>`).join('') +
      `<div class="rodape"><button type="button" class="bt forte" id="env">${icone('enviar')}Enviar checklist</button></div>`,
    montar: () => {
      ativar(tela, () => rasc.guardar(k, () => ler(tela)));
      descarte(k);
      $('#env').onclick = async (e) => {
        const { obra_id, cliente_id, _novo, ...resp } = ler(tela);
        if (!obra_id && !cliente_id && !_novo) { aviso('Escolha o projeto, o cliente ou escreva o nome do contato.', 'erro'); return; }
        e.currentTarget.disabled = true;
        if (_novo) resp[S.telas.campo_novo] = _novo;
        for (const [a, b] of Object.entries(resp)) if (b === '' || (Array.isArray(b) && !b.length)) delete resp[a];
        const o = achar('obras', idCampo(obra_id)), c = achar('clientes', idCampo(cliente_id));
        await D.registrar(`Checklist ${s.nome}: ${o?.nome || c?.nome || _novo}`, { tipo: 'checklist', servico: serv, obra: o?.id, cliente: o ? undefined : c?.id, respostas: resp });
        await rasc.apagar(k);
        aviso('Checklist salvo. O PDF sai no computador.');
        history.length > 1 ? history.back() : trocar('');
      };
    },
  };
};
function descarte(k) { const b = $('#descartar'); if (b) b.onclick = async () => { if (await perguntar('Descartar o rascunho?', 'O que você preencheu e ainda não salvou será apagado.', 'Descartar', true)) { await rasc.apagar(k); desenhar(true); } }; }

// ============================================================= cálculos
T.calculos = () => ({
  titulo: 'Cálculos', volta: '', mais: () => novoCalculo(),
  html: buscaHtml('Buscar por título, projeto ou sigla') + caixa(visao().calculos.map((c) => liCalc(c, true)), 'Nenhum cálculo. Toque em + para começar.') + '<p class="vazio nada" hidden>Nada encontrado.</p>', montar: () => filtrar(tela, 'busca-calc'),
});
function novoCalculo(obra) {
  const mods = Object.values(S.telas.modulos);
  escolher('Qual cálculo?', mods.map((m) => ({ i: 'calculo', t: m.nome_curto, s: m.descricao, m })), ({ m }) => {
    const abrir = async (oid) => {
      const conc = achar('obras', oid)?.concessionaria || 'Copel';
      if (m.editor_proprio && !/copel/i.test(conc) && !await perguntar('Projeto fora da Copel', `Este projeto é atendido pela ${conc}. A entrada de energia segue a NTC 901100, que só vale para a Copel. Para outra distribuidora, use “Demanda e fornecimento”.`, 'Abrir mesmo assim')) return;
      ir(`calculo-novo/${m.chave}?obra=${oid}`);
    };
    if (obra) return abrir(obra);
    const os = visao().obras;
    if (!os.length) { aviso('Cadastre um projeto primeiro.', 'erro'); return; }
    escolher('Em qual projeto?', os.map((o) => ({ t: o.nome, s: [o.codigo, D.nomeCliente(o.cliente_id)].filter(Boolean).join(' · '), oid: o.id })), ({ oid }) => abrir(oid));
  });
}

/** A entrada de energia tem editor próprio no programa; aqui ganha a mesma descrição dos outros módulos. */
function specEE(m) {
  const L = S.telas, dec = (x) => { const n = numero(x); return n === null ? 0 : n; };
  return {
    ...m, campos: [
      { k: 'tipo', r: 'Atendimento', t: 'combo', p: 'individual', o: [['individual', 'Unidade individual'], ['agrupamento', 'Medição agrupada']] },
      { k: 'uso', r: 'Uso', t: 'combo', p: 'residencial', o: [['residencial', 'Residencial'], ['nao_residencial', 'Não residencial']] },
      { k: 'fases', r: 'Fases', t: 'combo', p: 'auto', o: [['auto', 'Automático'], '1', '2', '3'] },
      { k: 'ramal', r: 'Ramal de entrada', t: 'combo', p: 'aereo', o: [['aereo', 'Aéreo'], ['subterraneo', 'Subterrâneo']] },
      { k: 'isolacao', r: 'Isolação', t: 'combo', p: 'PVC', o: ['PVC', 'EPR'] },
      { k: 'comprimento_ramal_m', r: 'Comprimento do ramal (m)', t: 'texto', p: '' },
      { k: 'demanda_total_kva', r: 'Demanda total do agrupamento (kVA)', t: 'texto', p: '' },
      { k: 'area_rural', r: 'Área rural', t: 'check', p: false }],
    tabelas: [
      { chave: 'cargas', titulo: 'Relação de cargas', quando: (d) => d.tipo !== 'agrupamento', colunas: [
        { k: 'grupo', r: 'Grupo', t: 'combo', p: 'iluminacao_tug', o: Object.entries(L.grupos_ee) }, { k: 'descricao', r: 'Descrição', t: 'texto' }, { k: 'qtd', r: 'Quantidade', t: 'texto', p: '1' },
        { k: 'potencia_w', r: 'Potência unitária (W)', t: 'texto', ob: true }, { k: 'tensao', r: 'Tensão (V)', t: 'combo', p: '127', o: ['127', '220'] }, { k: 'fp', r: 'Fator de potência (opcional)', t: 'texto' },
        { k: 'fd', r: 'Fator de demanda (só em “Outras”)', t: 'texto' }, { k: 'trifasico', r: 'Motor trifásico', t: 'check' }],
      linha: (r) => ({ grupo: r.grupo, descricao: r.descricao, qtd: vazio(r.qtd) ? 1 : dec(r.qtd), potencia_w: dec(r.potencia_w), tensao: parseInt(r.tensao) || 127, ...(!vazio(r.fp) && { fp: dec(r.fp) }), ...(!vazio(r.fd) && { fd: dec(r.fd) }), ...(r.trifasico && { trifasico: true }) }),
      resumo: (l) => [l.descricao || L.grupos_ee[l.grupo], `${numBR(l.qtd).replace(/,00$/, '')} × ${numBR(l.potencia_w).replace(/,00$/, '')} W · ${l.tensao} V${l.descricao ? ' · ' + L.grupos_ee[l.grupo] : ''}`] },
      { chave: 'unidades', titulo: 'Unidades do agrupamento', quando: (d) => d.tipo === 'agrupamento', colunas: [
        { k: 'nome', r: 'Unidade', t: 'texto', ob: true }, { k: 'categoria', r: 'Categoria', t: 'combo', p: 12, o: L.categorias_ee }, { k: 'fases_fixas', r: 'Fases fixas (ex.: A, BC), opcional', t: 'texto' }],
      linha: (r) => ({ nome: r.nome || 'UC', categoria: parseInt(r.categoria), fases_fixas: (r.fases_fixas || '').toUpperCase().replace(/[, ]/g, '') }),
      resumo: (l) => [l.nome, (L.categorias_ee.find((c) => c[0] === Number(l.categoria)) || [])[1]] }],
    lerCampos: (d) => ({ ...d, comprimento_ramal_m: dec(d.comprimento_ramal_m) || null, demanda_total_kva: dec(d.demanda_total_kva) || null }),
  };
}
const specDe = (mod) => { const m = S.telas.modulos[mod]; return m?.editor_proprio ? specEE(m) : m; };
let ed = null;

T['calculo-novo'] = (mod, q) => telaCalculo(null, mod, q.obra);
T.calculo = (id) => { const c = achar('calculos', id); return c ? telaCalculo(c) : nenhum('Cálculo'); };

async function telaCalculo(c, mod, obra) {
  const m = specDe(c?.modulo || mod), ob = achar('obras', c?.obra_id ?? idCampo(obra));
  if (!m || !ob) return nenhum('Cálculo');
  const k = c ? 'calc-' + c.id : `calc-${mod}-${ob.id}`;
  const r = await rasc.ler(k);
  if (r) ed = r;
  else if (c) ed = { titulo: c.titulo, revisao: c.revisao || 'R00', dados: clonar(c.dados || {}), resultado: clonar(c.resultado) };
  else {
    ed = { titulo: m.nome_curto, revisao: 'R00', dados: {}, resultado: null };
    for (const x of m.campos.map(campo)) if (!x.k.startsWith('--')) ed.dados[x.k] = x.p ?? '';
    if ('concessionaria' in ed.dados) ed.dados.concessionaria = ob.concessionaria || 'Copel';
    if ('data_vistoria' in ed.dados) ed.dados.data_vistoria = dataBR(hoje());
    // roteiros (laudo) já vêm prontos; cargas e circuitos de exemplo, não, para não entrarem num projeto real
    for (const t of m.tabelas) ed.dados[t.chave] = m.chave === 'laudo' ? clonar(t.exemplo || []) : [];
  }
  const parte = memoria.parteCalc && ed.resultado ? 'res' : 'dados';
  memoria.parteCalc = false;
  return {
    titulo: ed.titulo || m.nome_curto, sub: `${m.sigla} · ${ob.nome}`, volta: 'projeto/' + ob.id, edicao: true, duplicar: c && (() => duplicarCalculo(c)),
    html: (r ? htmlRascunho : '') + (m.aviso ? nota(esc(m.aviso)) : '') + seg('calc', [['dados', 'Dados'], ['res', 'Resultado']], parte) + '<div id="p-dados"></div><div id="p-res"></div>' +
      `<div class="rodape"><button type="button" class="bt" id="calcular">${icone('calculo')}Calcular</button><button type="button" class="bt forte" id="salvar">${icone('ok')}Salvar</button></div>`,
    montar: () => montarCalculo(c, m, ob, k, parte),
  };
}

function montarCalculo(c, m, ob, k, parte) {
  const guardar = () => rasc.guardar(k, () => ed);
  const colher = () => { const v = ler($('#premissas')); ed.titulo = v._titulo; ed.revisao = v._revisao; delete v._titulo; delete v._revisao; Object.assign(ed.dados, m.lerCampos ? m.lerCampos(v) : v); };
  const mostrar = (p) => { $('#p-dados').hidden = p !== 'dados'; $('#p-res').hidden = p !== 'res'; $$('[data-seg=calc] button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === p)); if (p === 'res') resultado(); };
  const premissas = `<details class="cx"${m.chave === 'laudo' ? '' : ' open'}><summary>Premissas e identificação${icone('seta')}</summary><div class="p" id="premissas" style="padding-top:2px">${htmlCampo({ k: '_titulo', r: 'Título', t: 'texto' }, ed.titulo)}${htmlCampo({ k: '_revisao', r: 'Revisão', t: 'texto' }, ed.revisao)}${htmlCampos(m.campos, ed.dados)}</div></details>`;
  const tabs = m.tabelas.map((t) => `<details class="cx" open data-tab="${t.chave}"></details>`).join('');
  $('#p-dados').innerHTML = m.chave === 'laudo' ? tabs + premissas : premissas + tabs;
  const mudou = () => { ed.sujo = true; guardar(); };
  ativar($('#premissas'), () => { const era = ed.dados.tipo; colher(); mudou(); if (m.editor_proprio && era !== ed.dados.tipo) m.tabelas.forEach(tabela); });

  function tabela(t) {
    const el = $(`[data-tab="${t.chave}"]`);
    if (t.quando && !t.quando(ed.dados)) { el.hidden = true; el.style.display = 'none'; return; }
    el.hidden = false; el.style.display = '';
    const ls = ed.dados[t.chave] ||= [], cols = t.colunas.map(campo), marc = t.marcadores;
    let grupo = null;
    const itens = ls.map((l, i) => {
      if (marc) {
        const g = l.grupo !== grupo ? `<h3 class="grupo" style="padding:12px 14px 0;margin:0">${esc(grupo = l.grupo)}</h3>` : '';
        const det = [l.gravidade, l.obs, listaFotos(l.foto).length ? `${listaFotos(l.foto).length} foto(s)` : ''].filter(Boolean).join(' · ');
        return `${g}<div class="item"><button type="button" class="nome" data-ed="${i}">${esc(l.item || l[cols[1].k])}<small>${esc(det || l.ref || '')}</small></button><div class="escolha sit" data-i="${i}">${marc[1].filter((o) => o !== 'Não verificado').map((o) => `<button type="button" aria-checked="${l[marc[0]] === o}" data-m="${esc(o)}" data-v="${esc(o)}">${esc(o)}</button>`).join('')}</div></div>`;
      }
      let a, b;
      if (t.resumo) [a, b] = t.resumo(l);
      else {
        const v = (x) => (x.t === 'check' ? (sim(l[x.k]) ? x.r : '') : x.t === 'arquivo' ? `${listaFotos(l[x.k]).length} foto(s)` : vazio(l[x.k]) ? '' : l[x.k]);
        const pr = cols.filter((x) => v(x)), n = cols.find((x) => /^(desc|descricao|ponto|legenda|nome)$/.test(x.k) && v(x)) || pr[0];
        a = n ? v(n) : '(sem descrição)';
        b = pr.filter((x) => x !== n).slice(0, 5).map((x) => (x.t === 'check' || x.t === 'arquivo' ? v(x) : `${x.r.replace(/ \(vazio.*\)/, '')}: ${v(x)}`)).join(' · ');
      }
      return li({ t: a, s: b, d: `data-ed="${i}"` });
    });
    const feitos = marc ? ls.filter((l) => l[marc[0]] !== 'Não verificado').length : 0;
    el.innerHTML = `<summary>${esc(t.titulo)}<small>${marc ? `${feitos} de ${ls.length}` : ls.length || ''}</small>${icone('seta')}</summary>${itens.join('') || '<p class="vazio">Nenhum item.</p>'}<div class="item"><button type="button" class="bt cheio" data-novo>${icone('mais')}Adicionar</button></div>`;
    el.onclick = (e) => {
      const m1 = e.target.closest('[data-m]'), e1 = e.target.closest('[data-ed]');
      if (m1) {
        const l = ls[+m1.parentNode.dataset.i], ja = l[marc[0]] === m1.dataset.m;
        l[marc[0]] = ja ? 'Não verificado' : m1.dataset.m;
        mudou();
        tabela(t);
        if (!ja && m1.dataset.m === 'Não conforme') linha(t, +m1.parentNode.dataset.i);
      } else if (e1) linha(t, +e1.dataset.ed);
      else if (e.target.closest('[data-novo]')) linha(t, -1);
    };
  }
  function linha(t, i) {
    const ls = ed.dados[t.chave], cols = t.colunas.map(campo), nova = i < 0;
    let v = nova ? Object.fromEntries(cols.map((x) => [x.k, x.p ?? ''])) : ls[i];
    if (nova && ls.length) for (const h of t.herdar || []) v[h] = ls.at(-1)[h] ?? v[h];
    if (nova && t.numerar) v[t.numerar[0]] = `${t.numerar[1]}${ls.length + 1}`;
    folha(nova ? `Adicionar: ${t.titulo.toLowerCase()}` : 'Editar item', htmlCampos(cols, v) + `<div class="botoes">${nova ? '' : `<button type="button" class="bt perigo" id="l-x" aria-label="Remover">${icone('lixo')}</button><button type="button" class="bt" id="l-d" aria-label="Duplicar">${icone('duplicar')}</button>`}<button type="button" class="bt forte" id="l-ok" style="flex:3">${nova ? 'Adicionar' : 'Pronto'}</button></div>`, (c1, fechar) => {
      ativar(c1);
      const fim = async (f) => { f(); mudou(); await fechar(); tabela(t); };
      const pega = () => { const x = ler(c1); return t.linha ? t.linha(x) : { ...(nova ? {} : ls[i]), ...x }; };
      $('#l-ok', c1).onclick = () => { if (!faltando(c1, cols)) fim(() => (nova ? ls.push(pega()) : ls.splice(i, 1, pega()))); };
      if (!nova) {
        $('#l-x', c1).onclick = () => fim(() => ls.splice(i, 1));
        $('#l-d', c1).onclick = () => fim(() => ls.splice(i, 1, pega(), clonar(pega())));
      }
    });
  }
  function resultado() {
    const r = ed.resultado, el = $('#p-res');
    if (!r) { el.innerHTML = '<div class="cx"><p class="vazio">Toque em Calcular para ver o resultado.</p></div>'; return; }
    const nok = r.passos.filter((p) => p.situacao === 'NÃO ATENDE');
    const cor = (s) => ({ ATENDE: 'ok', 'NÃO ATENDE': 'erro' }[s] || 'atn');
    el.innerHTML = (ed.sujo ? nota('Você mudou os dados depois deste resultado. Calcule de novo.') : '') + (nok.length ? nota(`<b>Não atende:</b> ${nok.map((p) => esc(p.titulo)).join('; ')}`, 'erro') : '') +
      (r.resumo?._kv ? `<div class="cx p"><dl class="kv">${r.resumo._kv.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl></div>` : '') +
      (r.alertas?.length ? `<div style="height:12px"></div>` + nota(`<ul>${r.alertas.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>`) : '') +
      (r.resumo?._tabelas || []).map((t) => `<details class="cx"><summary>${esc(t.titulo)}${icone('seta')}</summary><div class="rol"><table><tr>${t.cabecalho.map((h) => `<th>${esc(h)}</th>`).join('')}</tr>${t.linhas.map((l) => `<tr>${l.map((x) => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</table></div></details>`).join('') +
      `<details class="cx"${r.resumo?._kv ? '' : ' open'}><summary>Memória de cálculo<small>${r.passos.length} passo${r.passos.length === 1 ? '' : 's'}</small>${icone('seta')}</summary>${r.passos.map((p) => `<div class="passo"><b>${esc(p.titulo)}</b>${p.formula ? `<code>${esc(p.formula)}</code>` : ''}${p.substituicao ? `<code>${esc(p.substituicao)}</code>` : ''}${p.resultado ? `<code class="r">${esc(p.resultado)}</code>` : ''}${p.situacao || p.referencia ? `<small>${tag(p.situacao, cor(p.situacao))} ${esc(p.referencia || '')}</small>` : ''}</div>`).join('')}</details>` +
      (m.editor_proprio ? `<details class="cx"${ed.dados.materiais?.length ? ' open' : ''}><summary>Lista de materiais<small>${ed.dados.materiais?.length || ''}</small>${icone('seta')}</summary>${(ed.dados.materiais || []).map((x) => li({ t: x.descricao, s: [x.especificacao, x.marca].filter(Boolean).join(' · '), v: `${x.qtd} ${x.unidade || ''}`, d: 'tabindex="-1"' })).join('')}<div class="item"><button type="button" class="bt cheio" id="mat">${icone('materiais')}Gerar a partir do cálculo</button></div></details>` : '') +
      `<div class="cx p" style="margin-top:14px"><p style="margin-bottom:12px">Memória, laudo, diagramas e planilhas saem no computador, no papel timbrado.</p><button type="button" class="bt cheio" id="gerar">${icone('pdf')}Pedir os documentos</button></div>`;
    $('#gerar').onclick = async () => { const id = await gravar(); if (id) { await pedirDocumento('calculos', id, ed.titulo); trocar('calculo/' + id); } };
    const b = $('#mat');
    if (b) b.onclick = async () => {
      if (ed.dados.materiais?.length && !await perguntar('Substituir a lista?', 'A lista atual será trocada pela gerada a partir do cálculo.', 'Substituir')) return;
      const l = await D.calcular('materiais', ed.dados, ed.resultado, S.estado.materiais).catch((e) => aviso(e.message, 'erro'));
      if (l?.length) { ed.dados.materiais = l; guardar(); resultado(); } else if (l) aviso('Calcule com sucesso antes de gerar a lista.', 'erro');
    };
  }
  async function calcular() {
    colher();
    const b = $('#calcular'), txt = b.innerHTML;
    b.disabled = true;
    b.textContent = D.motorLigado() ? 'Calculando…' : 'Abrindo os cálculos…';
    try {
      const r = await D.calcular('calcular', m.chave, ed.dados);
      ed.resultado = r.resultado; ed.resumo = r.resumo; ed.sujo = false;
      guardar();
      return true;
    } catch (e) { aviso(/^\w*Error/.test(e.message) ? `Confira os dados. ${e.message}` : e.message, 'erro'); return false; } finally { b.disabled = false; b.innerHTML = txt; }
  }
  async function gravar() {
    colher();
    if (ed.sujo || !ed.resultado) await calcular();
    // fotos do laudo: vão para a pasta do projeto antes do cálculo que as usa
    const ja = new Set(S.ops.map((o) => o.dados.anexo));
    for (const [, n] of JSON.stringify(ed.dados).matchAll(/cel:([\w.-]+)/g)) {
      const a = !ja.has(n) && await db.anexo(n);
      if (a) { ja.add(n); await D.enviarArquivo(a, { obra: ob.id, silencioso: true }); }
    }
    const local = ed.sujo || !ed.resultado ? null : { resultado: ed.resultado, resumo_curto: ed.resumo || c?.resumo_curto };
    const id = await D.salvar('calculos', c?.id, { titulo: ed.titulo || m.nome_curto, revisao: ed.revisao || 'R00', ...(!c && { obra_id: ob.id, modulo: m.chave }) }, `${m.sigla} ${ed.titulo}`, ed.dados, 'calculo/{id}', local);
    await rasc.apagar(k);
    return id;
  }
  m.tabelas.forEach(tabela);
  tela.onclick = (e) => { const s = e.target.closest('[data-seg=calc] button'); if (s) { colher(); mostrar(s.dataset.v); } };
  $('#calcular').onclick = async () => { if (await calcular()) { mostrar('res'); tela.scrollTop = 0; } };
  $('#salvar').onclick = async (e) => { e.currentTarget.disabled = true; const p = $('#p-res').hidden; const id = await gravar(); aviso('Cálculo salvo'); memoria.parteCalc = !p; if (c) desenhar(true); else trocar('calculo/' + id); };
  descarte(k);
  mostrar(parte);
}
async function duplicarCalculo(c) {
  const id = await D.salvar('calculos', null, { obra_id: c.obra_id, modulo: c.modulo, titulo: `${c.titulo || ''} (cópia)`, revisao: c.revisao }, `Cópia de ${c.titulo}`, c.dados, 'calculo/{id}', { resultado: c.resultado, resumo_curto: c.resumo_curto });
  aviso('Cálculo duplicado');
  ir('calculo/' + id);
}
async function pedirDocumento(tabela, reg, nome) {
  await D.registrar(`Documentos: ${nome}`, { tipo: 'gerar', tabela, reg }, (tabela === 'calculos' ? 'calculo/' : 'doc/') + reg);
  aviso('Pedido enviado. Sai assim que o programa do computador receber.');
}

// ============================================================= honorários
const prefill = (serv, d) => {
  const p = {}, U = ['residencial', 'multifamiliar', 'comercial'];
  if (d.area_m2) p.area_m2 = d.area_m2;
  if (serv === 'instalacoes' && U.includes(d.uso)) p.uso = d.uso;
  if (serv === 'spda' && d.uso) p.uso = [...U, 'industrial'].includes(d.uso) ? d.uso : 'comercial';
  if (serv === 'subestacoes') { p.kva = d.trafo_kva || ''; p.tipo = d.tipo_se === 'aérea' ? 'aérea' : 'abrigada'; }
  if (serv === 'paineis') p.colunas = d.colunas || '1';
  if (serv === 'pericias' && String(d.tipo_pericia || '').startsWith('perícia')) p.tipo = 'perícia (inclusive assistência técnica)';
  if (serv === 'consultoria') p.horas = String((numero(d.n_reunioes) || 1) * (numero(d.horas_reuniao) || 1) + 3);
  return p;
};
const virg = (x) => String(x ?? '').replace('.', ',');
function blocoHonorarios(raiz, serv, dados, aoUsar, rotUsar) {
  const s = S.telas.servicos[serv], H = S.estado.honorarios;
  raiz.innerHTML = `${htmlCampos(s.honorarios, prefill(serv, dados))}<div class="nums">${htmlCampo({ k: 'fator_escritorio', r: 'Fator do escritório', t: 'texto' }, virg(H.fator_escritorio))}${htmlCampo({ k: 'imposto_percentual', r: 'Imposto da nota (%)', t: 'texto' }, virg(H.imposto_percentual))}</div><button type="button" class="bt cheio" id="h-calc">${icone('calculo')}Calcular</button><div id="h-res" style="margin-top:14px"></div>`;
  $$('[data-k=fator_escritorio],[data-k=imposto_percentual]', raiz).forEach((e) => { e.inputMode = 'decimal'; });
  $('#h-calc', raiz).onclick = async (e) => {
    const b = e.currentTarget, el = $('#h-res', raiz);
    b.disabled = true;
    try {
      const { res, texto } = await D.calcular('honorarios', serv, ler(raiz));
      el.innerHTML = `<div class="nums"><div class="cx erro"><small>Mínimo</small><strong>${moeda(res.minimo)}</strong></div><div class="cx"><small>Sugerido</small><strong>${moeda(res.sugerido)}</strong></div></div>
        <div class="campo" style="margin-top:14px"><label for="h-d">Desconto</label><div style="display:flex;gap:8px"><input id="h-d" inputmode="decimal" value="0" style="flex:2"><select id="h-t" aria-label="Tipo do desconto" style="flex:1"><option>%</option><option>R$</option></select></div></div>
        <div class="cx p ok"><small style="color:var(--suave)">Valor final</small><strong id="h-f" style="display:block;font-size:26px"></strong><small id="h-a"></small></div>
        ${aoUsar ? `<button type="button" class="bt forte cheio" id="h-u" style="margin-top:12px">${rotUsar}</button>` : ''}
        <details class="cx" style="margin-top:12px"><summary>Como foi calculado${icone('seta')}</summary><div class="p"><pre class="memo">${esc(texto)}</pre></div></details>`;
      let dsc;
      const atu = async () => {
        dsc = await D.calcular('desconto', res, $('#h-t', el).value, $('#h-d', el).value || '0');
        $('#h-f', el).textContent = moeda(dsc.final);
        $('#h-a', el).innerHTML = dsc.limitado ? `<span class="tag erro">Travado no mínimo</span> desconto máximo ${moeda(dsc.desconto_max)}` : `Desconto máximo possível: ${moeda(dsc.desconto_max)} (${virg(dsc.desconto_max_pct.toFixed(1))}%)`;
      };
      $('#h-d', el).oninput = atu; $('#h-t', el).onchange = atu;
      await atu();
      if (aoUsar) $('#h-u', el).onclick = () => aoUsar({ valor: numBR(dsc.final), valor_minimo: numBR(res.minimo), valor_sem_desconto: dsc.desconto > 0 ? numBR(res.sugerido) : '' }, ler(raiz));
    } catch (er) { el.innerHTML = nota(esc(er.message), 'erro'); }
    b.disabled = false;
  };
}
T.honorarios = () => ({
  titulo: 'Honorários', volta: '', edicao: true,
  html: `<div class="cx p">${htmlCampo({ k: '_s', r: 'Serviço', t: 'combo', o: porNumero().map(([k, s]) => [k, s.nome]) }, memoria.hserv || 'instalacoes')}<div id="hon"></div></div>`,
  montar: () => {
    const sel = $('[data-k=_s]'), f = () => { memoria.hserv = sel.value; blocoHonorarios($('#hon'), sel.value, {}, (v, ent) => { memoria.valores = { ...v, ...(ent.area_m2 && { area_m2: ent.area_m2 }) }; ir('doc-editar/proposta?servico=' + sel.value); }, 'Criar proposta com este valor'); };
    sel.onchange = f; f();
  },
});

// ============================================================= propostas e contratos
T.comercial = (aba = 'proposta') => {
  const ls = visao().comerciais.filter((r) => r.tipo === aba);
  const ab = ls.filter((r) => ['enviada', 'dar retorno'].includes(D.situacaoProposta(r)));
  return {
    titulo: aba === 'proposta' ? 'Propostas' : 'Contratos', aba: 'comercial', mais: () => ir('doc-editar/' + aba),
    html: `<div class="seg"><button type="button" data-ir="comercial/proposta" aria-pressed="${aba === 'proposta'}">Propostas</button><button type="button" data-ir="comercial/contrato" aria-pressed="${aba !== 'proposta'}">Contratos</button></div>` +
      (aba === 'proposta' && ab.length ? `<div class="nums" style="margin-bottom:12px"><div class="cx"><small>Aguardando resposta</small><strong>${ab.length}</strong></div><div class="cx"><small>Valor em aberto</small><strong>${moeda(ab.reduce((s, r) => s + D.valorDe(r), 0))}</strong></div></div>` : '') +
      buscaHtml('Buscar por cliente, código ou serviço') + caixa(ls.map(liDoc), aba === 'proposta' ? 'Nenhuma proposta. Toque em + para criar.' : 'Nenhum contrato.') + '<p class="vazio nada" hidden>Nada encontrado.</p>',
    montar: () => filtrar(tela, 'busca-' + aba),
  };
};
T.doc = (id) => {
  const r = achar('comerciais', id);
  if (!r) return nenhum('Documento');
  const prop = r.tipo === 'proposta', s = D.situacaoProposta(r), cli = achar('clientes', r.cliente_id), o = achar('obras', r.obra_id), d = r.dados || {};
  const pars = visao().parcelas.filter((p) => String(p.comercial_id) === String(r.id));
  const nomeS = [r.servico, ...(d._adicionais || [])].map(servico).join(' + ');
  const cs = [...S.telas.servicos[r.servico].campos, ...S.telas[r.tipo]].map(campo).filter((c) => c.k !== 'valor' && c.k !== 'docs');
  const tel = zap(cli?.telefone);
  const ac = (idb, i, t) => `<button type="button" data-d="${idb}">${icone(i)}${t}</button>`;
  return {
    titulo: cli?.nome || (prop ? 'Proposta' : 'Contrato'), sub: `${r.codigo || (prop ? 'Proposta nova' : 'Contrato novo')} · ${nomeS}`, aba: 'comercial', volta: 'comercial/' + r.tipo, editar: () => ir('doc-editar/' + r.id),
    html: `<div class="cx p"><strong style="font-size:26px">${moeda(D.valorDe(r))}</strong><div class="tags">${tag(s, COR_PROP[s])}${pend(r)}</div>${prop && r.enviada_em ? `<p style="margin-top:8px;color:var(--suave)">Enviada em ${dataBR(r.enviada_em)}${r.retorno_em && r.status === 'enviada' ? ` · retorno em ${dataBR(r.retorno_em)}` : ''}</p>` : ''}${r.motivo ? `<p style="margin-top:8px">Motivo da recusa: ${esc(r.motivo)}</p>` : ''}</div>
      <div class="acoes">${prop ? (r.status === 'rascunho' ? ac('enviada', 'enviar', 'Marcar como enviada') : '') + (r.status === 'enviada' ? ac('aceita', 'ok', 'Aceita') + ac('retorno', 'calendario', 'Agendar retorno') + ac('recusada', 'x', 'Recusada') : '') + (r.status === 'aceita' ? ac('contrato', 'comercial', 'Gerar contrato') : '') : ac('situacao', 'ok', 'Mudar situação') + (pars.length ? '' : ac('parcelas', 'dinheiro', 'Gerar parcelas'))}${ac('gerar', 'pdf', 'Pedir o PDF')}${tel ? `<a href="${tel}" target="_blank" rel="noopener">${icone('zap')}WhatsApp</a>` : ''}</div>` +
      sec('PDF no Drive', '<button type="button" id="drive">Procurar</button>') + '<div id="arqs"><div class="cx"><p class="vazio">Mostra o documento já gerado, para abrir ou compartilhar.</p></div></div>' +
      sec('Ligações') + caixa([cli && li({ h: 'cliente/' + cli.id, i: 'clientes', t: cli.nome, s: cli.telefone }), o && li({ h: 'projeto/' + o.id, i: 'projetos', t: o.nome, s: o.codigo })].filter(Boolean), 'Sem cliente. Edite para escolher.') +
      (pars.length ? sec('Parcelas') + caixa(pars.map(liParcela)) : '') +
      sec('Condições') + `<div class="cx">${dl(cs.filter((c) => !vazio(d[c.k]) && d[c.k] !== false).map((c) => [c.r, c.t === 'check' ? (sim(d[c.k]) ? 'Sim' : 'Não') : d[c.k]]))}</div>`,
    montar: () => {
      $('#drive').onclick = async (e) => {
        const b = e.currentTarget, alvo = $('#arqs');
        if (!r.codigo || !cli?.codigo) { alvo.innerHTML = caixa([], 'Ainda não foi para o computador.'); return; }
        b.disabled = true; alvo.innerHTML = caixa([], 'Procurando no Drive…');
        try { alvo.innerHTML = caixa((await D.listarArquivos(cli.codigo, '')).filter((a) => a.nome.startsWith(r.codigo)).map(liArq), 'Ainda não foi gerado. Toque em “Pedir o PDF”.'); } catch (er) { alvo.innerHTML = nota(esc(er.message), 'erro'); }
        b.disabled = false;
      };
      tela.onclick = (e) => { const b = e.target.closest('[data-d]'); if (b) acaoDoc(b.dataset.d, r); };
    },
  };
};
function acaoDoc(a, r) {
  const nome = r.codigo || D.nomeCliente(r.cliente_id) || 'documento', rt = 'doc/' + r.id;
  const acomp = (campos, t) => D.registrar(`${nome}: ${t}`, { tipo: 'acompanhar', tabela: 'comerciais', reg: r.id, campos, base: { status: r.status } }, rt).then(() => aviso('Situação atualizada'));
  if (a === 'enviada') formulario('Proposta enviada', [{ k: 'em', r: 'Data do envio', t: 'data', ob: true }, { k: 'dias', r: 'Dar retorno em (dias)', t: 'texto' }], { em: hoje(), dias: '3' }, (v) => acomp({ status: 'enviada', enviada_em: v.em, retorno_em: somarDias(v.em, Math.trunc(numero(v.dias) ?? 3)) }, 'enviada'), 'Marcar como enviada');
  if (a === 'retorno') formulario('Agendar retorno', [{ k: 'em', r: 'Falar com o cliente em', t: 'data', ob: true }], { em: somarDias(hoje(), 3) }, (v) => acomp({ retorno_em: v.em }, 'retorno agendado'), 'Agendar');
  if (a === 'recusada') formulario('Proposta recusada', [{ k: 'motivo', r: 'Motivo', t: 'combo_livre', o: ['Preço', 'Prazo', 'Fechou com outro', 'Desistiu do projeto', 'Sem resposta'] }], {}, (v) => acomp({ status: 'recusada', motivo: v.motivo }, 'recusada'), 'Marcar como recusada');
  if (a === 'aceita') acomp({ status: 'aceita' }, 'aceita');
  if (a === 'situacao') escolher('Situação do contrato', S.telas.status.contrato.map((s) => ({ t: s, s: s === r.status ? 'atual' : '' })), ({ t }) => t !== r.status && acomp({ status: t }, t));
  if (a === 'gerar') pedirDocumento('comerciais', r.id, nome);
  if (a === 'contrato') perguntar('Gerar o contrato?', 'O computador cria o contrato com o serviço, o valor e as condições desta proposta. Depois você confere e completa por aqui ou no PC.', 'Gerar contrato').then((ok) => ok && D.registrar(`Contrato da ${nome}`, { tipo: 'contrato', tabela: 'comerciais', reg: r.id, novo_reg: D.novoId() }, 'comercial/contrato').then(() => aviso('Pedido enviado. O contrato aparece quando o computador receber.')));
  if (a === 'parcelas') formulario('Gerar parcelas', [{ k: 'assinatura', r: 'Data da assinatura (sinal)', t: 'data', ob: true }, { k: 'entrega', r: 'Data da entrega (saldo)', t: 'data', dica: 'Vazio = calculada pelo prazo do contrato.' }], { assinatura: hoje() }, (v) => D.registrar(`Parcelas de ${nome}`, { tipo: 'gerar_parcelas', tabela: 'comerciais', reg: r.id, ...v }, rt).then(() => aviso('Pedido enviado. As parcelas aparecem quando o computador receber.')), 'Gerar');
}

function padroesDoc(tipo, serv, o, c) {
  const d = clonar(S.telas.servicos[serv].padroes[tipo]), cu = (x) => `${x.cidade || ''}/${x.uf || ''}`;
  if (o?.endereco) d.endereco_obra = `${o.endereco}, ${cu(o)}`.replace(/^[, /]+|[, /]+$/g, '');
  else if (tipo === 'proposta' && c?.cidade) d.endereco_obra = `${c.endereco || ''} ${cu(c)}`.trim();
  else if (tipo === 'contrato' && c?.endereco) d.endereco_obra = [c.endereco, c.bairro && `bairro ${c.bairro}`, c.cidade && cu(c), c.cep && `CEP ${c.cep}`].filter(Boolean).join(', ');
  const uf = (o?.uf || c?.uf || 'PR').toUpperCase().trim();
  d.uf_obra = S.telas.ufs.includes(uf) ? uf : 'PR';
  if ('concessionaria' in d) d.concessionaria = o?.concessionaria || S.telas.distribuidoras[d.uf_obra]?.[0] || 'Copel';
  return d;
}
T['doc-editar'] = async (alvo, q) => {
  const novo = ['proposta', 'contrato'].includes(alvo), r = novo ? null : achar('comerciais', alvo);
  if (!novo && !r) return nenhum('Documento');
  const tipo = novo ? alvo : r.tipo, k = 'doc-' + (novo ? alvo : r.id), rs = await rasc.ler(k);
  let e;
  if (rs) e = rs;
  else if (r) e = { cliente_id: r.cliente_id, obra_id: r.obra_id, servico: r.servico, dados: { ...padroesDoc(tipo, r.servico), ...clonar(r.dados) } };
  else {
    const serv = q.servico || 'instalacoes', o = achar('obras', idCampo(q.obra)), c = achar('clientes', idCampo(q.cliente) ?? o?.cliente_id);
    e = { cliente_id: c?.id ?? null, obra_id: o?.id ?? null, servico: serv, dados: { ...padroesDoc(tipo, serv, o, c), ...memoria.valores } };
    memoria.valores = null;
  }
  return {
    titulo: r ? `Editar ${r.codigo || tipo}` : tipo === 'proposta' ? 'Nova proposta' : 'Novo contrato', volta: r ? 'doc/' + r.id : 'comercial/' + tipo, edicao: true,
    html: (rs ? htmlRascunho : '') + '<div id="doc"></div><div class="rodape"><button type="button" class="bt forte" id="salvar">' + icone('ok') + 'Salvar</button></div>',
    montar: () => montarDoc(e, r, tipo, k),
  };
};
function montarDoc(e, r, tipo, k) {
  const el = $('#doc'), L = S.telas;
  const ads = () => (e.dados._adicionais || []).filter((a) => a !== e.servico);
  const colher = () => { const v = ler(el); e.cliente_id = idCampo(v._cli); e.obra_id = idCampo(v._obra); e.servico = v._serv; for (const x of ['_cli', '_obra', '_serv']) delete v[x]; e.dados = { ...e.dados, ...v, _adicionais: e.dados._adicionais || [] }; };
  const item = (p) => [{ k: p ? `${p}__valor` : 'valor_item', r: 'Valor deste serviço (R$)', t: 'texto' }, { k: p ? `${p}__valor_minimo` : 'valor_item_minimo', r: 'Mínimo deste serviço (não aparece)', t: 'texto' }];
  const bloco = (t, h, ab = true) => `<details class="cx"${ab ? ' open' : ''}><summary>${esc(t)}${icone('seta')}</summary><div class="p" style="padding-top:2px">${h}</div></details>`;
  const hon = (s) => `<button type="button" class="bt cheio" data-hon="${s}">${icone('honorarios')}Calcular honorários</button>`;
  let pintou = false;
  function pintar() {
    const A = ads(), y = tela.scrollTop, semOb = (c) => ({ ...campo(c), ...(tipo === 'proposta' && { ob: false }) });
    el.innerHTML = `<div class="cx p">${htmlCampo({ k: '_cli', r: 'Cliente', t: 'combo', o: opClientes() }, e.cliente_id ?? '')}${htmlCampo({ k: '_obra', r: 'Projeto', t: 'combo', o: opObras(e.cliente_id) }, e.obra_id ?? '')}${htmlCampo({ k: '_serv', r: 'Serviço', t: 'combo', o: porNumero().map(([a, s]) => [a, s.nome]) }, e.servico)}<button type="button" class="bt cheio" id="ads">${icone('mais')}${A.length ? 'Também: ' + esc(A.map(servico).join(', ')) : 'Incluir outro serviço junto'}</button><button type="button" class="bt cheio" id="ncli" style="margin-top:10px">${icone('clientes')}Cadastrar cliente novo</button></div>` +
      bloco(`Serviço: ${servico(e.servico)}`, htmlCampos([...L.servicos[e.servico].campos.map(semOb), ...(A.length ? item('') : [])], e.dados) + hon(e.servico)) +
      A.map((a) => bloco(`Também: ${servico(a)}`, htmlCampos([...L.servicos[a].campos.map((c) => ({ ...semOb(c), k: `${a}__${c[0]}` })), ...item(a)], { ...Object.fromEntries(L.servicos[a].campos.map((c) => [`${a}__${c[0]}`, c[3]])), ...e.dados }) + hon(a))).join('') +
      (A.length ? `<button type="button" class="bt cheio" id="somar" style="margin:10px 0">Somar os serviços no valor total</button>` : '') +
      bloco('Condições comerciais', htmlCampos(L[tipo], e.dados));
    ativarFormas();
    tela.scrollTop = y;
    if (pintou) rasc.guardar(k, () => e);
    pintou = true;
  }
  function ativarFormas() {
    $('[data-k=_serv]', el).onchange = () => { const ant = e.servico; colher(); const com = new Set(L[tipo].map((c) => c[0])); com.delete('docs'); const novo = padroesDoc(tipo, e.servico, achar('obras', e.obra_id), achar('clientes', e.cliente_id)); if (ant !== e.servico) e.dados = { ...novo, ...Object.fromEntries(Object.entries(e.dados).filter(([a, b]) => (com.has(a) && !vazio(b)) || a.includes('__') || a === '_adicionais')) }; e.dados._adicionais = ads(); pintar(); };
    const local = (e1) => { colher(); if (e1.target.dataset.k === '_cli') e.obra_id = null; const p = padroesDoc(tipo, e.servico, achar('obras', e.obra_id), achar('clientes', e.cliente_id)); for (const x of ['endereco_obra', 'uf_obra', 'concessionaria']) if (p[x]) e.dados[x] = p[x]; pintar(); };
    $('[data-k=_cli]', el).onchange = local; $('[data-k=_obra]', el).onchange = local;
    $('#ncli', el).onclick = () => { colher(); editarCliente(null, (id) => { e.cliente_id = id; e.obra_id = null; pintar(); }); };
    $('#ads', el).onclick = () => { colher(); formulario('Incluir na mesma proposta', [{ k: 'a', r: 'Outros serviços, com uma só ART', t: 'marcar', o: porNumero().filter(([a]) => a !== e.servico).map(([, s]) => s.nome) }], { a: ads().map(servico) }, (v) => { e.dados._adicionais = porNumero().filter(([, s]) => v.a.includes(s.nome)).map(([a]) => a); pintar(); }, 'Pronto'); };
    const sm = $('#somar', el);
    if (sm) sm.onclick = async () => { colher(); try { const x = await D.calcular('somar', e.servico, e.dados); if (!x) aviso('Informe ou calcule o valor de cada serviço.', 'erro'); else { Object.assign(e.dados, x.campos); pintar(); aviso(`Total: ${moeda(x.total)}`); } } catch (er) { aviso(er.message, 'erro'); } };
    $$('[data-hon]', el).forEach((b) => { b.onclick = () => {
      colher();
      const s = b.dataset.hon, ad = s !== e.servico, pr = ad ? { ...e.dados, ...Object.fromEntries(Object.entries(e.dados).filter(([a]) => a.startsWith(s + '__')).map(([a, v]) => [a.slice(s.length + 2), v])) } : e.dados;
      folha(`Honorários: ${servico(s)}`, '<div id="hf"></div>', (c, fechar) => blocoHonorarios($('#hf', c), s, pr, async (v) => {
        const multi = ads().length > 0;
        if (multi) Object.assign(e.dados, ad ? { [`${s}__valor`]: v.valor, [`${s}__valor_minimo`]: v.valor_minimo } : { valor_item: v.valor, valor_item_minimo: v.valor_minimo });
        else Object.assign(e.dados, v);
        if (multi) { const x = await D.calcular('somar', e.servico, e.dados); if (x) Object.assign(e.dados, x.campos); }
        await fechar(); pintar(); rasc.guardar(k, () => e);
      }, 'Usar este valor'));
    }; });
  }
  pintar();
  ativar(el, () => { colher(); rasc.guardar(k, () => e); });
  descarte(k);
  $('#salvar').onclick = async () => {
    colher();
    const v = numero(e.dados.valor), mi = numero(e.dados.valor_minimo) || 0;
    if (!vazio(e.dados.valor) && v === null) { aviso('Confira o valor (ex.: 2.500,00).', 'erro'); return; }
    if (mi && v < mi && !await perguntar('Abaixo do mínimo', `O valor ${moeda(v)} está abaixo do mínimo calculado (${moeda(mi)}). Dá para salvar, mas o computador não gera o documento assim.`, 'Salvar assim mesmo')) return;
    const id = await D.salvar('comerciais', r?.id, { ...(!r && { tipo }), cliente_id: e.cliente_id, obra_id: e.obra_id, servico: e.servico }, `${tipo === 'proposta' ? 'Proposta' : 'Contrato'} ${r?.codigo || D.nomeCliente(e.cliente_id)}`, e.dados, 'doc/{id}');
    await rasc.apagar(k);
    aviso('Salvo');
    trocar('doc/' + id);
  };
}

// ============================================================= contas (a receber e a pagar)
const liParcela = (p) => { const s = D.situacaoParcela(p), c = achar('comerciais', p.comercial_id); return li({ t: D.nomeCliente(p.cliente_id) || '(sem cliente)', s: [p.descricao, c?.codigo].filter(Boolean).join(' · '), v: numBR(p.pago_em ? p.valor_pago ?? p.valor : p.valor), vs: p.pago_em ? `pago ${dataBR(p.pago_em)}` : dataBR(p.vencimento), tags: tag(s, COR_SIT[s]) + pend(p), d: `data-parc="${esc(p.id)}"` }); };
const liConta = (c) => { const [s, t] = D.situacaoConta(c); return li({ t: c.descricao, s: [c.categoria, c.repete && c.repete !== 'Não' ? c.repete.toLowerCase() : ''].filter(Boolean).join(' · '), v: c.valor != null ? numBR(c.valor) : '', vs: dataBR(c.vencimento), tags: tag(t, { vencida: 'erro', breve: 'atn', paga: 'ok' }[s]) + pend(c), d: `data-conta="${esc(c.id)}"` }); };
T.contas = (aba = 'receber') => {
  const v = visao(), rec = aba === 'receber', lista = rec ? v.parcelas : v.contas;
  const ab = lista.filter((x) => !x.pago_em).sort((a, b) => (a.vencimento || '9').localeCompare(b.vencimento || '9')), pg = lista.filter((x) => x.pago_em).sort((a, b) => b.pago_em.localeCompare(a.pago_em));
  const soma = (l, f = (x) => x.valor) => moeda(l.reduce((s, x) => s + (f(x) || 0), 0)), mes = hoje().slice(0, 7);
  const atr = ab.filter((x) => x.vencimento && x.vencimento < hoje());
  const nm = (r, t, c = '') => `<div class="cx ${c}"><small>${r}</small><strong>${t}</strong></div>`;
  return {
    titulo: rec ? 'A receber' : 'A pagar', aba: 'contas', mais: () => (rec ? editarParcela() : editarConta()),
    html: `<div class="seg"><button type="button" data-ir="contas/receber" aria-pressed="${rec}">A receber</button><button type="button" data-ir="contas/pagar" aria-pressed="${!rec}">A pagar</button></div><div class="nums">${nm('Em aberto', soma(ab))}${nm(rec ? 'Em atraso' : 'Vencidas', soma(atr), atr.length ? 'erro' : '')}${nm(rec ? 'Recebido no mês' : 'Pago no mês', soma(pg.filter((x) => x.pago_em.slice(0, 7) === mes), (x) => x.valor_pago ?? x.valor))}${nm(rec ? 'Previsto no mês' : 'Vence no mês', soma(ab.filter((x) => (x.vencimento || '').slice(0, 7) === mes)))}</div>` +
      sec('Em aberto') + caixa(ab.map(rec ? liParcela : liConta), rec ? 'Nada a receber.' : 'Nenhuma conta em aberto.') + (pg.length ? sec(rec ? 'Recebidas' : 'Pagas') + caixa(pg.slice(0, 30).map(rec ? liParcela : liConta)) : ''),
  };
};
const valorObrig = (v) => { const n = numero(v); return n === null ? 'Valor inválido (ex.: 189,90).' : null; };
function verParcela(id) {
  const p = achar('parcelas', id);
  if (!p) return;
  const t = `${D.nomeCliente(p.cliente_id)} ${p.descricao || ''}`.trim();
  folha(D.nomeCliente(p.cliente_id) || 'Parcela', `<strong style="font-size:26px">${moeda(p.valor)}</strong>${dl([['Descrição', p.descricao], ['Vencimento', dataBR(p.vencimento)], ['Pago em', dataBR(p.pago_em)], ['Valor recebido', p.valor_pago != null ? moeda(p.valor_pago) : ''], ['Forma', p.forma], ['Nota fiscal', p.nota_fiscal], ['Observação', p.obs]]).replace(' p"', '" style="margin-top:14px"')}<div class="botoes"><button type="button" class="bt" id="p-e">Editar</button><button type="button" class="bt forte" id="p-p">${p.pago_em ? 'Desfazer pagamento' : 'Registrar pagamento'}</button></div>`, (c, fechar) => {
    $('#p-e', c).onclick = async () => { await fechar(); editarParcela(p); };
    $('#p-p', c).onclick = async () => {
      await fechar();
      if (p.pago_em) { await D.salvar('parcelas', p.id, { pago_em: null, valor_pago: null }, `Pagamento desfeito: ${t}`, null, 'contas/receber'); aviso('Pagamento desfeito'); return; }
      formulario('Registrar pagamento', [{ k: 'pago_em', r: 'Data', t: 'data', ob: true }, { k: 'valor_pago', r: 'Valor recebido (R$)', t: 'texto', ob: true }, { k: 'forma', r: 'Forma', t: 'combo_livre', o: ['Pix', 'Transferência', 'Boleto', 'Dinheiro', 'Cartão'] }, { k: 'nota_fiscal', r: 'Nº da nota fiscal', t: 'texto' }], { pago_em: hoje(), valor_pago: numBR(p.valor), forma: 'Pix', nota_fiscal: p.nota_fiscal }, async (v, f2) => {
        const er = valorObrig(v.valor_pago); if (er) return er;
        await f2();
        await D.salvar('parcelas', p.id, { ...v, valor_pago: numero(v.valor_pago) }, `Recebido: ${t}`, null, 'contas/receber');
        aviso('Pagamento registrado');
      }, 'Registrar');
    };
  });
}
function editarParcela(p) {
  formulario(p ? 'Editar parcela' : 'Nova parcela', [{ k: 'cliente_id', r: 'Cliente', t: 'combo', o: opClientes() }, { k: 'descricao', r: 'Descrição', t: 'texto' }, { k: 'valor', r: 'Valor (R$)', t: 'texto', ob: true }, { k: 'vencimento', r: 'Vencimento', t: 'data', ob: true }, { k: 'obs', r: 'Observação', t: 'longo' }], p ? { ...p, cliente_id: p.cliente_id ?? '', valor: numBR(p.valor) } : { vencimento: hoje() }, async (v, fechar) => {
    const er = valorObrig(v.valor); if (er) return er;
    await fechar();
    await D.salvar('parcelas', p?.id, { ...v, cliente_id: idCampo(v.cliente_id), valor: numero(v.valor) }, `Parcela ${v.descricao || moeda(numero(v.valor))}`, null, 'contas/receber');
    aviso('Parcela salva');
  });
}
function verConta(id) {
  const c = achar('contas', id);
  if (!c) return;
  folha(c.descricao, `<strong style="font-size:26px">${c.valor != null ? moeda(c.valor) : 'Sem valor'}</strong>${dl([['Situação', D.situacaoConta(c)[1]], ['Vencimento', dataBR(c.vencimento)], ['Paga em', dataBR(c.pago_em)], ['Tipo', c.categoria], ['Repete', c.repete], ['Observação', c.obs]]).replace(' p"', '" style="margin-top:14px"')}<div class="botoes"><button type="button" class="bt" id="c-e">Editar</button><button type="button" class="bt forte" id="c-p">${c.pago_em ? 'Desfazer pagamento' : 'Marcar como paga'}</button></div>`, (x, fechar) => {
    $('#c-e', x).onclick = async () => { await fechar(); editarConta(c); };
    $('#c-p', x).onclick = async () => {
      await fechar();
      await D.registrar(`${c.pago_em ? 'Pagamento desfeito' : 'Paga'}: ${c.descricao}`, c.pago_em ? { tipo: 'desfazer_conta', tabela: 'contas', reg: c.id } : { tipo: 'pagar_conta', tabela: 'contas', reg: c.id, pago_em: hoje() }, 'contas/pagar');
      aviso(c.pago_em ? 'Pagamento desfeito' : c.repete && c.repete !== 'Não' ? 'Paga. O computador cria a próxima.' : 'Conta paga');
    };
  });
}
function editarConta(c) {
  const L = S.telas.contas;
  formulario(c ? 'Editar conta' : 'Nova conta a pagar', [{ k: 'descricao', r: 'Descrição', t: 'texto', ob: true }, { k: 'categoria', r: 'Tipo', t: 'combo_livre', o: L.categorias }, { k: 'valor', r: 'Valor (R$), pode ficar em branco', t: 'texto' }, { k: 'vencimento', r: 'Vencimento', t: 'data', dica: 'Em branco = sem aviso.' }, { k: 'repete', r: 'Repete', t: 'combo', o: L.repete }, { k: 'obs', r: 'Observação', t: 'longo' }], c ? { ...c, valor: valorTxt(c.valor), repete: c.repete || 'Não' } : { categoria: L.categorias[0], repete: 'Não' }, async (v, fechar) => {
    if (!vazio(v.valor) && valorObrig(v.valor)) return valorObrig(v.valor);
    await fechar();
    await D.salvar('contas', c?.id, { ...v, valor: numero(v.valor), vencimento: v.vencimento || null }, `Conta ${v.descricao}`, null, 'contas/pagar');
    aviso('Conta salva');
  });
}

// ============================================================= postagens
T.postagens = () => { const L = S.telas.postagem.situacoes, f = memoria.fpost ||= 'abertas'; return {
  titulo: 'Postagens', volta: '', mais: () => editarPostagem(),
  html: seg('fpost', [['abertas', 'A publicar'], ['todas', 'Todas']], f) + caixa(visao().postagens.filter((p) => f === 'todas' || p.situacao !== L.at(-1)).sort((a, b) => (f === 'todas' ? (b.data || '').localeCompare(a.data || '') : (a.data || '9').localeCompare(b.data || '9'))).map((p) => li({ h: 'postagem/' + p.id, i: 'artes', t: p.titulo, s: [p.canal, p.formato].filter(Boolean).join(' · '), vs: dataBR(p.data), tags: tag(p.situacao, p.situacao === L.at(-1) ? 'ok' : '') + pend(p) })), 'Nenhuma postagem.') }; };
T.postagem = (id) => {
  const p = achar('postagens', id);
  if (!p) return nenhum('Postagem');
  return {
    titulo: p.titulo, sub: 'Postagem', volta: 'postagens', editar: () => editarPostagem(p),
    html: `<div class="cx">${dl([['Situação', p.situacao], ['Data', [dataBR(p.data), p.hora].filter(Boolean).join(' às ')], ['Canal', p.canal], ['Formato', p.formato], ['Serviço', p.servico && servico(p.servico)], ['Observações', p.obs]])}${pend(p) ? `<div class="p" style="padding-top:0">${pend(p)}</div>` : ''}</div>` + sec('Legenda', p.legenda ? `<button type="button" id="cl">${icone('copiar')}Copiar</button>` : '') + `<div class="cx p"><p class="texto">${esc(p.legenda || 'Sem legenda.')}</p></div>` +
      (p.situacao !== 'Publicada' ? `<div class="botoes"><button type="button" class="bt forte" id="pub">${icone('ok')}Marcar como publicada</button></div>` : '') + '<p class="vazio">As artes ficam na pasta “Artes e postagens” do computador. Se o espelho estiver ligado em Escritório, elas também aparecem no app do Drive.</p>',
    montar: () => {
      const a = $('#cl'), b = $('#pub');
      if (a) a.onclick = () => copiar(p.legenda);
      if (b) b.onclick = async () => { await D.salvar('postagens', p.id, { situacao: 'Publicada' }, `Publicada: ${p.titulo}`, null, 'postagem/{id}'); aviso('Marcada como publicada'); };
    },
  };
};
function editarPostagem(p) {
  const L = S.telas.postagem;
  formulario(p ? 'Editar postagem' : 'Nova postagem', [{ k: 'titulo', r: 'Título', t: 'texto', ob: true }, { k: 'situacao', r: 'Situação', t: 'combo', o: L.situacoes }, { k: 'data', r: 'Data', t: 'data' }, { k: 'hora', r: 'Hora', t: 'texto' }, { k: 'canal', r: 'Canal', t: 'combo_livre', o: L.canais }, { k: 'formato', r: 'Formato', t: 'combo_livre', o: L.formatos }, { k: 'legenda', r: 'Legenda', t: 'longo' }, { k: 'link', r: 'Link', t: 'texto' }, { k: 'obs', r: 'Observações', t: 'longo' }], p || { situacao: L.situacoes[0], canal: L.canais[0], formato: L.formatos[0] }, async (v) => {
    const id = await D.salvar('postagens', p?.id, { ...v, data: v.data || null }, `Postagem ${v.titulo}`, null, 'postagem/{id}');
    aviso('Postagem salva');
    if (!p) ir('postagem/' + id);
  });
}

// ============================================================= sincronização e busca
T.sinc = () => {
  const n = S.ops.filter((o) => !o.enviada).length;
  const av = S.avisos.map((a) => li({ h: a.rota || 'sinc', i: a.situacao === 'ok' ? 'ok' : 'alerta', c: a.situacao === 'erro' ? 'erro' : a.situacao === 'conflito' ? 'atn' : '', t: a.titulo, s: `${a.situacao === 'conflito' ? 'Mudou nos dois lugares. ' : ''}${a.msg} · ${horaBR(a.em)}` }));
  return {
    titulo: 'Sincronização', volta: '',
    html: (S.erro ? nota(esc(S.erro), 'erro') : '') + `<div class="cx"><dl class="kv p"><div><dt>Dados do computador</dt><dd>${horaBR(S.estado.gerado_em)}</dd></div><div><dt>Última conversa com o Drive</dt><dd>${S.ultima ? horaBR(S.ultima) : 'nunca'}</dd></div><div><dt>Cálculos sem internet</dt><dd id="off">…</dd></div></dl><div class="p" style="padding-top:0"><button type="button" class="bt forte cheio" id="agora"${S.rodando ? ' disabled' : ''}>${icone('sinc')}${S.rodando ? 'Sincronizando…' : 'Sincronizar agora'}</button></div></div>` +
      sec(n ? `Na fila (${n} a enviar)` : 'Na fila') + caixa(S.ops.map((o) => li({ h: o.rota || '', i: o.enviada ? 'computador' : 'relogio', t: o.titulo, s: o.enviada ? 'No Drive, aguardando o programa do computador' : 'Guardada no celular, a enviar' })), 'Tudo aplicado no computador.') +
      sec('Avisos do computador') + caixa(av, 'Nenhum aviso.') +
      sec('Este celular') + `<div class="cx p"><p style="margin-bottom:12px;color:var(--suave)">Os cadastros ficam guardados neste aparelho. Use senha ou digital na tela de bloqueio.</p><button type="button" class="bt perigo cheio" id="sair">Desconectar e apagar os dados daqui</button></div>`,
    montar: async () => {
      if (S.avisos.some((a) => !a.visto)) D.limparAvisos();
      $('#agora').onclick = () => D.sincronizar();
      $('#sair').onclick = async () => {
        if (!await perguntar('Desconectar este celular?', (S.ops.some((o) => !o.enviada) ? 'Há alterações que ainda não foram enviadas e serão perdidas. ' : '') + 'Os dados saem deste aparelho. No computador e no Drive não muda nada.', 'Desconectar', true)) return;
        await D.desconectar(); localStorage.clear(); location.replace('./');
      };
      $('#off').textContent = await db.ler('motorBaixado') ? 'prontos' : 'baixando';
    },
  };
};
T.busca = () => {
  const v = visao();
  return {
    titulo: 'Buscar', volta: '',
    html: buscaHtml('Cliente, projeto, proposta, cálculo…') + '<div class="cx">' + [...v.obras.map(liObra), ...v.clientes.map((c) => li({ h: 'cliente/' + c.id, i: 'clientes', t: c.nome, s: [c.codigo, c.telefone].filter(Boolean).join(' · '), d: db_(c.nome, c.codigo, c.telefone, c.cidade) })), ...v.comerciais.map(liDoc), ...v.calculos.map((c) => liCalc(c, true))].join('') + '</div><p class="vazio nada" hidden>Nada encontrado.</p>',
    montar: () => { memoria.buscaGeral = ''; filtrar(tela, 'buscaGeral'); $('.busca input').focus(); },
  };
};

// ============================================================= conexão
function telaEntrada(txt = '') {
  document.body.classList.add('entrada');
  abas.innerHTML = '';
  tela.innerHTML = `<div class="boas"><img src="icones/simbolo.png" alt=""><h1>TMT Projetos</h1><p>Conecte este celular ao programa do computador: Menu › Do celular › App no celular.</p>${txt ? nota(esc(txt), 'erro') : ''}<button type="button" class="bt forte" id="qr">${icone('qr')}Ler o código do computador</button><button type="button" class="bt" id="colar">${icone('colar')}Colar o link de conexão</button></div>`;
  $('#qr').onclick = lerQR;
  $('#colar').onclick = async () => {
    let t = '';
    try { t = await navigator.clipboard.readText(); } catch { /* sem permissão: cola à mão */ }
    if (D.lerCodigo(t)) return entrar(D.lerCodigo(t));
    formulario('Colar o link', [{ k: 'l', r: 'Link copiado no computador', t: 'longo', ob: true }], {}, async (v, fechar) => { const c = D.lerCodigo(v.l); if (!c) return 'Este não é o link de conexão.'; await fechar(); entrar(c); }, 'Conectar');
  };
}
async function entrar(cfg) {
  telaEntrada();
  $('.boas').innerHTML = '<img src="icones/simbolo.png" alt=""><h1>Conectando…</h1><p>Trazendo os cadastros do computador.</p>';
  try { await D.conectar(cfg); } catch (e) { if (!S.estado) S.cfg = null; await db.apagar('cfg'); telaEntrada(e.message); return; }
  document.body.classList.remove('entrada');
  history.replaceState(null, '', '#/');
  desenhar();
  baixarMotor();
}
function lerQR() {
  let fluxo, vivo = true;
  folha('Aponte para o código', '<video class="leitor" playsinline muted></video><p style="margin-top:12px">O código está no programa do computador, na janela “App no celular”.</p>', async (c, fechar) => {
    try {
      if (!window.jsQR) await new Promise((ok, erro) => { const s = document.createElement('script'); s.src = 'jsqr.js'; s.onload = ok; s.onerror = erro; document.head.append(s); });
      fluxo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      if (!vivo) { fluxo.getTracks().forEach((t) => t.stop()); return; }
      const v = $('video', c), cv = document.createElement('canvas'), x = cv.getContext('2d', { willReadFrequently: true });
      v.srcObject = fluxo;
      await v.play();
      const ver = async () => {
        if (!vivo) return;
        if (v.videoWidth) {
          const f = Math.min(1, 900 / v.videoWidth);
          cv.width = v.videoWidth * f; cv.height = v.videoHeight * f;
          x.drawImage(v, 0, 0, cv.width, cv.height);
          const q = window.jsQR(x.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height), cfg = q && D.lerCodigo(q.data);
          if (cfg) { await fechar(); entrar(cfg); return; }
        }
        setTimeout(ver, 150);
      };
      ver();
    } catch { c.innerHTML = nota('Não consegui abrir a câmera. Dê a permissão ao app ou use “Colar o link de conexão”.', 'erro'); }
  }, { aoFechar: () => { vivo = false; fluxo?.getTracks().forEach((t) => t.stop()); } });
}
/** Deixa os cálculos prontos para uso sem internet logo depois de conectar. */
const baixarMotor = async () => { if (!await db.ler('motorBaixado')) D.ligarMotor().catch(() => {}); };

// ============================================================= navegação
let atual = { h: null, d: null }, vez = 0;
const rolagem = {};
async function desenhar(forcar) {
  if (!S.cfg || !S.estado || !S.telas) return;
  const h = location.hash.replace(/^#\/?/, ''), [cam, qs] = h.split('?'), [nome, ...arg] = (cam || 'inicio').split('/');
  const f = T[nome] || T.inicio, mesma = atual.h === h, y = tela.scrollTop, esta = ++vez;
  if (!mesma) rolagem[atual.h] = y;
  const d = await f(arg[0] && decodeURIComponent(arg[0]), Object.fromEntries(new URLSearchParams(qs || '')));
  if (esta !== vez) return;
  atual = { h, d };
  tela.onclick = null;

  topo.innerHTML = d.marca ? `<img src="icones/simbolo.png" alt=""><h1>TMT Projetos</h1><a class="ico" href="#/busca" aria-label="Buscar">${icone('busca')}</a>`
    : `${d.volta !== undefined ? `<button type="button" class="ico" id="voltar" aria-label="Voltar">${icone('voltar')}</button>` : '<span style="width:12px"></span>'}<h1>${esc(d.titulo)}${d.sub ? `<small>${esc(d.sub)}</small>` : ''}</h1>${d.duplicar ? `<button type="button" class="ico" id="t-dup" aria-label="Duplicar">${icone('duplicar')}</button>` : ''}${d.editar ? `<button type="button" class="ico" id="t-ed" aria-label="Editar">${icone('editar')}</button>` : ''}${d.mais ? `<button type="button" class="ico" id="t-mais" aria-label="Adicionar">${icone('mais')}</button>` : ''}`;
  topo.insertAdjacentHTML('beforeend', '<a class="ico" id="nuvem" href="#/sinc"></a>');
  nuvem();
  const q = (id, fn) => { const b = $(id); if (b) b.onclick = fn; };
  q('#voltar', () => (navegou > 0 ? history.back() : trocar(d.volta === true ? '' : d.volta)));
  q('#t-ed', d.editar); q('#t-mais', d.mais); q('#t-dup', d.duplicar);
  document.title = d.marca ? 'TMT Projetos' : `${d.titulo} · TMT`;
  abas.innerHTML = d.edicao ? '' : [['', 'house', 'Início', 'inicio'], ['projetos', 'projetos', 'Projetos', 'projetos'], ['clientes', 'clientes', 'Clientes', 'clientes'], ['comercial', 'comercial', 'Propostas', 'comercial'], ['contas', 'dinheiro', 'Contas', 'contas']].map(([a, i, t, k]) => `<a href="#/${a}"${d.aba === k ? ' aria-current="page"' : ''}>${icone(i)}${t}</a>`).join('');
  tela.replaceChildren();
  tela.innerHTML = d.html;
  d.montar?.();
  tela.scrollTop = mesma ? (forcar ? 0 : y) : voltando ? rolagem[h] || 0 : 0;
  voltando = false;
}
function nuvem() {
  const e = $('#nuvem');
  if (!e) return;
  const n = S.ops.filter((o) => !o.enviada).length, ruim = S.avisos.some((a) => !a.visto && a.situacao !== 'ok');
  e.classList.toggle('girando', S.rodando);
  e.innerHTML = icone(S.rodando ? 'sinc' : S.erro ? 'nuvemoff' : 'nuvem') + (n || ruim ? `<span class="n">${n || '!'}</span>` : '');
  e.setAttribute('aria-label', S.rodando ? 'Sincronizando' : n ? `Sincronização: ${n} a enviar` : S.erro ? 'Sincronização com problema' : 'Sincronizado');
}

// cliques comuns a todas as telas
document.addEventListener('click', (e) => {
  const s = e.target.closest('[data-seg]:not([data-seg=calc]) button');
  if (s) { memoria[s.parentNode.dataset.seg] = s.dataset.v; desenhar(); return; }
  const r = e.target.closest('[data-ir]');
  if (r) { trocar(r.dataset.ir); return; }
  const a = e.target.closest('[data-ac]'), ctx = atual.d?.contexto || {};
  if (a) {
    if (a.dataset.ac === 'foto') fotografar(ctx);
    if (a.dataset.ac === 'anotacao') anotar(ctx);
    if (a.dataset.ac === 'checklist') ir(`checklists?obra=${ctx.obra || ''}&cliente=${ctx.cliente || ''}`);
    return;
  }
  const t = e.target.closest('[data-anot],[data-parc],[data-conta]');
  if (t) t.dataset.anot ? verAnotacao(t.dataset.anot) : t.dataset.parc ? verParcela(t.dataset.parc) : verConta(t.dataset.conta);
});

document.addEventListener('click', (e) => { const a = e.target.closest('a[href^="#/"]'); if (a) { e.preventDefault(); ir(a.getAttribute('href').slice(2)); } });
let voltando = false;
window.addEventListener('hashchange', () => {
  const c = D.lerCodigo(location.hash.startsWith('#c=') ? location.hash : '');
  if (c) { receberCodigo(c); return; }
  voltando = !passo;
  rasc.agora();
  navegou = Math.max(0, navegou + (passo === 1 ? 1 : passo ? 0 : -1));
  passo = 0;
  desenhar();
});
async function receberCodigo(c) {
  history.replaceState(null, '', '#/');
  if (S.cfg && S.estado) {
    if (S.cfg.u === c.u && S.cfg.k === c.k) { desenhar(); return; }
    desenhar();
    if (!await perguntar('Trocar a conexão?', 'Este celular já está conectado. Só troque se você acabou de abrir este código no programa do seu computador.', 'Trocar')) return;
  }
  entrar(c);
}
D.aoMudar((que) => {
  nuvem();
  const h = atual.d;
  if (!h || $('dialog.folha') || h.edicao) return;                       // não mexe na tela de quem está digitando
  if (que === 'dados' || ['sinc', '', 'inicio'].includes(atual.h?.split('?')[0]) || atual.h === null) desenhar();
});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') rasc.agora(); });
window.addEventListener('pagehide', () => rasc.agora());
const acordar = () => { if (document.visibilityState === 'visible') D.sincronizar(); };
document.addEventListener('visibilitychange', acordar);
window.addEventListener('online', acordar);
setInterval(acordar, 45000);

(async () => {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  await D.carregar();
  const c = D.lerCodigo(location.hash.startsWith('#c=') ? location.hash : '');
  if (c) await receberCodigo(c);
  else if (!S.cfg || !S.estado || !S.telas) telaEntrada();
  else { desenhar(); D.sincronizar(); baixarMotor(); }
})();
