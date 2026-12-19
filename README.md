# Cistella 🧺

Llista de la compra compartida i historial de preus dels supermercats, amb preus entrats manualment.

- **Web:** https://joanguellamoros.github.io/cistella/
- **Sense comptes ni contrasenyes:** un espai compartit per codi (`#/w/<codi>`).
- **Mòbil primer:** PWA instal·lable, funciona sense connexió i se sincronitza quan torna la xarxa.
- **Cost 0 €:** GitHub Pages (estàtic) + Supabase free tier (dades i Realtime).

## Funcionalitats

- Llistes de la compra compartides en temps real, amb quantitats i unitats (kg, g, L, ml, unitat).
- Afegir ítems de cop: es trien diversos productes del catàleg amb un toc (multiselecció) i s'afegeixen tots a la llista.
- Cada llista pot tenir un **supermercat assignat**: a cada ítem es mostra l'últim preu registrat en aquell supermercat, i un toc al preu permet registrar-ne un de nou (també amb foto) ja emplenat amb aquell supermercat. Sense supermercat assignat, es mostra el preu més barat per unitat entre botigues i el supermercat on és.
- Catàleg de productes propi (sense catàleg inicial: el crees tu a mesura que el necessites).
- Supermercats inicials: Carrefour Express, Mercadona, Lidl, Plusfresc, Dia, BonÀrea, Consum i Caprabo.
- Registre manual de preus per producte i supermercat (preu, mida del pack, data, nota).
- **Lectura de preus per foto (OCR):** fes una foto d'una etiqueta de prestatge o d'un tiquet de
  compra i l'app proposa el producte, el preu, el format i el supermercat. Sempre es mostra una
  pantalla de revisió abans de desar res. El text es llegeix **en el mateix dispositiu** (Tesseract.js,
  sense núvol ni servidors): la primera vegada cal connexió per baixar el motor (~6 MB) i després
  funciona sense xarxa.
- Càlcul automàtic de €/kg, €/L o €/unitat i preu més barat per producte.
- Historial de preus per producte.
- Mode offline amb cua de canvis pendents i sincronització automàtica.
- Exportació i importació de totes les dades en JSON.

## Desenvolupament

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # genera dist/ (abans prepara els fitxers de l'OCR)
npm run preview  # serveix dist/ en local
npm test         # proves unitàries dels parsers d'OCR (vitest)
```

Els fitxers del motor OCR (worker, nuclis WASM i dades dels idiomes `cat` i `spa`) no es versionen:
`scripts/prepare-ocr.mjs` els copia o baixa a `public/tesseract/` abans de `dev` i de `build`.
Es cachegen al navegador la primera vegada que es fa una foto, no durant la instal·lació de la PWA.

### Mode local vs. sincronitzat

Sense variables d'entorn, l'app funciona **en mode local**: totes les dades es guarden a l'IndexedDB
del navegador (només en aquell dispositiu).

Per activar la sincronització entre dispositius:

1. Crea un projecte gratuït a [supabase.com](https://supabase.com).
2. Al **SQL Editor**, executa un rere l'altre tots els fitxers de `supabase/migrations/`
   (`0001_init.sql`, `0002_llista_supermercat.sql`).
3. Copia `.env.example` a `.env.local` i omple `VITE_SUPABASE_URL` i `VITE_SUPABASE_ANON_KEY`
   (Project Settings → API).
4. A GitHub, defineix les mateixes dues variables a *Settings → Secrets and variables → Actions → Variables*
   perquè el desplegament les inclogui.

> La clau `anon` és pública per disseny i les regles RLS són obertes: qualsevol que tingui l'enllaç
> pot llegir i editar l'espai. No hi guardis dades personals sensibles.

## Desplegament

Cada push a `main` dispara `.github/workflows/deploy.yml`, que compila i publica `dist/` a GitHub Pages.
El workflow `keepalive.yml` fa una consulta setmanal a Supabase perquè el projecte gratuït no es pausi
per inactivitat.

## Estructura

```
src/
  lib/         db (Dexie/IndexedDB), sync (Supabase + outbox), accions, export, unitats, format
  lib/ocr/     motor Tesseract.js, preprocessat d'imatge, parsers d'etiqueta/tiquet i catàleg
  components/  Layout, Sheet, SyncBadge, AddItemSheet, CapturaFotoOcr, EscanejarSheet, ui
  pages/       Onboarding, ListsPage, ListDetailPage, ProductsPage, ProductDetailPage, StoresPage, SettingsPage
scripts/prepare-ocr.mjs
supabase/migrations/ 0001_init.sql, 0002_llista_supermercat.sql
.github/workflows/  deploy.yml, keepalive.yml
```
