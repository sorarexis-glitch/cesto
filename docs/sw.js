// ============================================================
// FUNCIONAR SEM REDE
// Guarda uma cópia da app e dos preços no telemóvel. Abre logo com
// a cópia e, por trás, vai buscar a versão nova para a próxima vez.
// ============================================================
const CAIXA = 'cesto-14';
const FICHEIROS = ['./', 'index.html', 'estilo.css', 'app.js', 'ecra.js', 'ecra-plano.js', 'ecra-camara.js', 'codigos.js', 'leitor.js', 'corredores.js', 'plano.js', 'nutricao.js', 'gostos.js', 'ingredientes.js', 'precos.js', 'dados-familia.js', 'config.js',
  'vendor/supabase.js', 'manifest.webmanifest', 'icones/icone-192.png', 'icones/icone-512.png', 'dados/precos.json', 'dados/receitas.json', 'dados/codigos.json', 'dados/nomes.json', 'dados/nomes-lojas.json'];

// 'reload' = ir mesmo à internet, sem aproveitar cópias antigas do browser
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CAIXA).then((c) => c.addAll(FICHEIROS.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  // Tira as cópias de versões antigas desta app
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('cesto-') && k !== CAIXA).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  // Só os ficheiros da app. Os pedidos à base de dados passam direto.
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const rede = caches.open(CAIXA).then(async (c) => {
    const r = await fetch(e.request, { cache: 'no-cache' });
    if (r.ok) await c.put(e.request, r.clone());
    return r;
  });
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((copia) => copia ?? rede));
  e.waitUntil(rede.catch(() => {}));
});
