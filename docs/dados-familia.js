// ============================================================
// LISTA PARTILHADA
// Guarda a lista no telemóvel E na base de dados da família.
//
// Como no supermercado muitas vezes não há rede, cada mudança é
// feita primeiro no telemóvel e fica numa "fila de espera".
// Quando há rede, a fila é enviada e os outros veem a mudança.
// ============================================================
import { SUPABASE_URL, SUPABASE_CHAVE } from './config.js';
import { cabem, codigoDe, juntarVoto } from './gostos.js';

export const temServidor = Boolean(SUPABASE_URL && SUPABASE_CHAVE);
const bd = temServidor ? window.supabase.createClient(SUPABASE_URL, SUPABASE_CHAVE) : null;

// ---------- Memória do telemóvel ----------
const ler = (chave, padrao) => { try { return JSON.parse(localStorage.getItem('cesto.' + chave)) ?? padrao; } catch { return padrao; } };
const gravar = (chave, valor) => localStorage.setItem('cesto.' + chave, JSON.stringify(valor));

export const estado = {
  familia: ler('familia', null),
  eu: ler('eu', ''),
  itens: ler('itens', []),
  codigos: ler('codigos', {}), // códigos de barras que a família já ensinou
  precosLidos: ler('precosLidos', {}), // preços do Intermarché escritos pela família
  fila: ler('fila', []),   // mudanças ainda por enviar
  ligado: false,
};
let avisar = () => {};     // a app diz-nos o que fazer quando algo muda
let avisarErro = () => {};
let canal = null;

function guardar() {
  for (const c of ['familia', 'eu', 'itens', 'codigos', 'precosLidos', 'fila']) gravar(c, estado[c]);
  avisar();
}

// ---------- Entrar ----------
export async function iniciar(aoMudar, aoErro) {
  avisar = aoMudar; avisarErro = aoErro;
  if (!temServidor) {
    // Sem servidor configurado: lista só neste telemóvel
    estado.familia ??= { id: 'local', nome: 'A minha lista' };
    guardar();
    return;
  }
  // Lista antiga, de quando a app ainda não era partilhada: pedir para entrar numa família
  if (estado.familia?.id === 'local') { estado.familia = null; guardar(); }
  if (estado.familia) ligar();
  addEventListener('online', sincronizar);
  // Ao voltar à app, vai buscar o que mudou entretanto
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sincronizar(); });
  setInterval(() => { if (estado.fila.length || !estado.ligado) sincronizar(); }, 15000);
}

// Cada telemóvel recebe uma identidade anónima; o código da família é que dá acesso
async function garantirSessao() {
  const { data } = await bd.auth.getSession();
  if (data.session) return;
  const { error } = await bd.auth.signInAnonymously();
  if (error) throw error;
}

async function pedirFamilia(funcao, argumentos, nome) {
  await garantirSessao();
  const { data, error } = await bd.rpc(funcao, argumentos);
  if (error) throw error;
  // O que já estava na lista deste telemóvel passa para a família
  const antigos = estado.itens.filter((i) => i.familia_id === 'local').map((i) => ({ ...i, familia_id: data.id }));
  Object.assign(estado, {
    familia: data, eu: nome, itens: antigos, codigos: {}, precosLidos: {},
    fila: antigos.map((i) => ({ tipo: 'criar', id: i.id, dados: { ...i } })),
  });
  guardar();
  ligar();
}
export const criarFamilia = (familia, nome) =>
  pedirFamilia('criar_familia', { nome_familia: familia, nome_pessoa: nome }, nome);
export const entrarFamilia = (codigo, nome) =>
  pedirFamilia('entrar_familia', { codigo_familia: codigo, nome_pessoa: nome }, nome);

// ---------- Tempo real ----------
function ligar() {
  if (canal) bd.removeChannel(canal);
  const tabela = { schema: 'public', table: 'itens' };
  const filtro = `familia_id=eq.${estado.familia.id}`;
  canal = bd.channel('lista')
    .on('postgres_changes', { ...tabela, event: 'INSERT', filter: filtro }, (m) => receber(m.new))
    .on('postgres_changes', { ...tabela, event: 'UPDATE', filter: filtro }, (m) => receber(m.new))
    // Ao apagar, o Supabase só envia o número do artigo; se não for nosso, nada acontece
    .on('postgres_changes', { ...tabela, event: 'DELETE' }, (m) => {
      if (!estado.itens.some((i) => i.id === m.old.id)) return;
      estado.itens = estado.itens.filter((i) => i.id !== m.old.id);
      guardar();
    })
    // Plano semanal ou nome da família mudados por outra pessoa
    .on('postgres_changes', { schema: 'public', table: 'familias', event: 'UPDATE', filter: `id=eq.${estado.familia.id}` }, (m) => {
      if (estado.fila.some((f) => f.tipo === 'plano' || f.tipo === 'voto')) return; // a nossa mudança é mais recente
      estado.familia = { ...estado.familia, ...m.new };
      guardar();
    })
    .subscribe((situacao) => {
      estado.ligado = situacao === 'SUBSCRIBED';
      avisar();
      if (estado.ligado) sincronizar();
    });
  sincronizar();
}

function receber(linha) {
  // Se temos uma mudança nossa por enviar para este artigo, a nossa é mais recente
  if (estado.fila.some((f) => f.id === linha.id)) return;
  const i = estado.itens.findIndex((x) => x.id === linha.id);
  if (i >= 0) estado.itens[i] = linha; else estado.itens.push(linha);
  guardar();
}

// ---------- Mudar a lista ----------
function mudar(operacao) {
  if (temServidor) estado.fila.push(operacao);
  guardar();
  sincronizar();
}

export function adicionar(nome, extra = {}) {
  const item = {
    id: crypto.randomUUID(), familia_id: estado.familia.id, nome: nome.trim().slice(0, 120), quantidade: 1,
    riscado: false, riscado_por: null, escolhas: {}, preco_manual: null, criado_em: new Date().toISOString(), ...extra,
  };
  estado.itens.push(item);
  mudar({ tipo: 'criar', id: item.id, dados: { ...item } });
}
export function alterar(id, dados) {
  const item = estado.itens.find((i) => i.id === id);
  if (!item) return;
  Object.assign(item, dados);
  mudar({ tipo: 'alterar', id, dados });
}
export function apagar(id) {
  estado.itens = estado.itens.filter((i) => i.id !== id);
  mudar({ tipo: 'apagar', id });
}
export async function definirFavorita(loja) {
  estado.familia.loja_favorita = loja || null;
  guardar();
  if (!temServidor) return;
  const { error } = await bd.from('familias').update({ loja_favorita: loja || null }).eq('id', estado.familia.id);
  if (error) avisarErro('Não consegui guardar o favorito. Tenta com rede.');
}
// O plano semanal e as respostas às perguntas são de toda a família
export function definirPlano(plano) {
  estado.familia.plano = plano;
  // Só interessa enviar a última versão do plano
  estado.fila = estado.fila.filter((f, i) => f.tipo !== 'plano' || (i === 0 && ocupado));
  mudar({ tipo: 'plano', id: estado.familia.id, dados: { plano } });
}

// 👍 (1), 👎 (-1) ou tirar o voto (0). Devolve falso se já não couberem mais votos
export function votar(link, voto) {
  const op = { tipo: 'voto', id: estado.familia.id, pessoa: estado.eu || 'Eu', codigo: codigoDe(link), voto };
  const gostos = juntarVoto(estado.familia.plano?.gostos, op.pessoa, op.codigo, voto);
  if (voto && !cabem(gostos)) return false;
  estado.familia.plano = { ...estado.familia.plano, gostos };
  mudar(op);
  return true;
}

// O plano e os votos estão guardados no mesmo sítio. Antes de enviar, vê-se o que lá está:
// assim, mudar o plano não apaga os votos que os outros deram entretanto, nem o contrário.
async function enviarPlano(op) {
  const tabela = () => bd.from('familias');
  const agora = await tabela().select('plano').eq('id', op.id).maybeSingle();
  if (agora.error) return agora;
  const la = agora.data?.plano;
  const plano = op.tipo === 'voto'
    ? { ...la, gostos: juntarVoto(la?.gostos, op.pessoa, op.codigo, op.voto) }
    : { ...op.dados.plano, gostos: la?.gostos };
  return tabela().update({ plano }).eq('id', op.id);
}

// "Este código de barras é o leite": fica para toda a família
export function aprenderCodigo(codigo, nome) {
  estado.codigos[codigo] = nome;
  mudar({ tipo: 'codigo', id: codigo, dados: { familia_id: estado.familia.id, codigo, nome } });
}

// Preço visto na prateleira do Intermarché
export function guardarPreco(codigo, preco) {
  const quando = new Date().toLocaleDateString('sv-SE'); // "2026-12-19"
  estado.precosLidos[codigo] = { preco, quando };
  mudar({ tipo: 'codigo', id: codigo, dados: { familia_id: estado.familia.id, codigo, nome: estado.codigos[codigo], preco_intermarche: preco, preco_em: quando } });
}

// ---------- Enviar a fila e ir buscar novidades ----------
let ocupado = false;
async function sincronizar() {
  if (!temServidor || !estado.familia || ocupado || !navigator.onLine) return;
  ocupado = true;
  try {
    await garantirSessao();
    while (estado.fila.length) {
      const op = estado.fila[0];
      const t = bd.from('itens');
      const { error, status } = await (
        op.tipo === 'criar' ? t.insert(op.dados)
          : op.tipo === 'codigo' ? bd.from('codigos').upsert(op.dados)
          : op.tipo === 'plano' || op.tipo === 'voto' ? enviarPlano(op)
            : op.tipo === 'alterar' ? t.update(op.dados).eq('id', op.id)
              : t.delete().eq('id', op.id));
      // 23505 = já lá estava (o envio anterior chegou, a resposta é que se perdeu)
      if (error && error.code !== '23505') {
        if (!status || status >= 500 || status === 401 || status === 429) return; // sem rede: fica na fila
        avisarErro('Uma mudança não foi aceite: ' + error.message);
      }
      estado.fila.shift();
      guardar();
    }
    const familia = await bd.from('familias').select('*').eq('id', estado.familia.id).maybeSingle();
    const { data, error } = await bd.from('itens').select('*').eq('familia_id', estado.familia.id).order('criado_em');
    const codigos = await bd.from('codigos').select('codigo, nome, preco_intermarche, preco_em').eq('familia_id', estado.familia.id);
    // Só aceitamos a versão do servidor se entretanto não mexemos em nada
    if (!error && !estado.fila.length) {
      estado.itens = data;
      if (familia.data) estado.familia = familia.data;
      if (codigos.data) {
        estado.codigos = Object.fromEntries(codigos.data.map((c) => [c.codigo, c.nome]));
        estado.precosLidos = Object.fromEntries(codigos.data.filter((c) => c.preco_intermarche)
          .map((c) => [c.codigo, { preco: Number(c.preco_intermarche), quando: c.preco_em }]));
      }
      guardar();
    }
  } catch (e) {
    console.warn('Sem ligação, tento mais tarde:', e.message);
  } finally {
    ocupado = false;
    // Mudou alguma coisa enquanto enviávamos? Volta a tentar daqui a pouco
    if (estado.fila.length && navigator.onLine) setTimeout(sincronizar, 2000);
  }
}
