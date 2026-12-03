import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { LayoutDashboard, Package, Users, ShoppingBag, ArrowUpRight, ArrowLeft, ArrowRight, Search, X, RefreshCw, Truck, Check, BarChart3 } from 'lucide-react';
import './style.css';

const labels = { en_attente: 'En attente', confirmee: 'Confirmée', en_cours: 'En cours', livree: 'Livrée', annulee: 'Annulée' };
const money = value => `${new Intl.NumberFormat('fr-TN', { minimumFractionDigits: 3, maximumFractionDigits: 3 }).format((value || 0) / 1000)} DT`;
const number = value => new Intl.NumberFormat('fr-FR').format(value || 0);
const day = value => new Date(value).toLocaleDateString('fr-FR', { timeZone: 'UTC' });
async function api(path, options = {}) {
  const response = await fetch(`/api${path}`, options);
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || 'La requête a échoué.');
  return body;
}
function useData(path, revision = 0) {
  const [state, setState] = useState({ loading: true });
  useEffect(() => {
    const controller = new AbortController();
    setState({ loading: true });
    api(path, { signal: controller.signal }).then(data => setState({ data, loading: false })).catch(error => { if (error.name !== 'AbortError') setState({ error: error.message, loading: false }); });
    return () => controller.abort();
  }, [path, revision]);
  return state;
}
function query(values) { return new URLSearchParams(Object.entries(values).filter(([, value]) => value !== '' && value !== undefined)).toString(); }
function Badge({ status }) { return <span className={`badge ${status}`}><i/>{labels[status] || status}</span>; }
function Feedback({ state, retry }) {
  if (state.error) return <div className="feedback error" role="alert"><b>Connexion interrompue</b><p>{state.error}</p>{retry && <button onClick={retry}>Réessayer</button>}</div>;
  if (state.loading) return <div className="feedback" role="status"><RefreshCw className="spin" size={22}/> Chargement des données…</div>;
  return null;
}
function Stat({ label, value, detail, icon: Icon }) { return <article className="stat"><div className="stat-head">{label}<Icon size={19}/></div><strong>{value}</strong><small>{detail}</small></article>; }
function DateFilters({ value, onChange, analytics = false }) {
  return <><label>Statut<select value={value.statut} onChange={event => onChange({ ...value, statut: event.target.value })}><option value="tous">Tous les statuts</option>{Object.entries(labels).map(([key, label]) => <option value={key} key={key}>{label}</option>)}</select></label><label>Du<input type="date" value={value.debut} onChange={event => onChange({ ...value, debut: event.target.value })}/></label><label>Au<input type="date" value={value.fin} onChange={event => onChange({ ...value, fin: event.target.value })}/></label><button type="button" className="quiet" onClick={() => onChange({ ...value, statut: analytics ? 'livree' : 'tous', debut: '', fin: '' })}>Réinitialiser</button></>;
}
function MonthlyChart({ rows }) {
  const maximum = Math.max(1, ...rows.map(row => row.montantMillimes));
  if (!rows.length) return <p className="empty">Aucune donnée sur cette période.</p>;
  return <div className="chart" aria-label="Montants par mois"><div className="chart-scale"><span>{money(maximum)}</span><span>{money(maximum / 2)}</span><span>0 DT</span></div><div className="bars">{rows.map(row => <div className="bar-column" key={row._id}><div className="bar-area"><div className="bar" style={{ height: `${Math.max(1, row.montantMillimes / maximum * 100)}%` }} title={`${row._id} · ${money(row.montantMillimes)} · ${row.commandes} commandes`}/></div><span>{row._id.slice(2)}</span></div>)}</div></div>;
}
function Dashboard({ revision, refresh }) {
  const [filter, setFilter] = useState({ statut: 'livree', debut: '', fin: '' });
  const state = useData(`/analytics?${query(filter)}`, revision);
  const data = state.data;
  const [showMonthly, setShowMonthly] = useState(false);
  return <><div className="page-heading"><div><div className="eyebrow">VUE D’ENSEMBLE</div><h1>Chaque commande compte.</h1><p>Suivez votre activité, du panier à la livraison.</p></div><button className="outline" onClick={refresh}><RefreshCw size={16}/>Actualiser</button></div><div className="filter-row"><DateFilters value={filter} onChange={setFilter} analytics/><span className="utc">Dates de commande · UTC</span></div><Feedback state={state} retry={refresh}/>{data && <>
    <div className="stats"><Stat label="Commandes sélectionnées" value={number(data.summary.commandes)} detail={filter.statut === 'tous' ? 'Tous les statuts' : labels[filter.statut]} icon={ShoppingBag}/><Stat label="Valeur des articles" value={money(data.summary.montantMillimes)} detail="Prix enregistrés à la commande" icon={BarChart3}/><Stat label="Articles commandés" value={number(data.summary.quantite)} detail="Somme des quantités" icon={Package}/><Stat label="Panier moyen" value={money(data.summary.commandes ? data.summary.montantMillimes / data.summary.commandes : 0)} detail="Valeur / nombre de commandes" icon={Truck}/></div>
    <div className="dashboard-grid"><section className="panel monthly"><div className="panel-heading"><div><h2>Au fil des mois</h2><p>Valeur des articles, selon les filtres ci-dessus</p></div><span className="tag">DT</span></div><MonthlyChart rows={data.monthly}/><button className="text-button" onClick={() => setShowMonthly(!showMonthly)}>{showMonthly ? 'Masquer' : 'Afficher'} les valeurs mensuelles <ArrowUpRight size={14}/></button>{showMonthly && <div className="table-scroll"><table><thead><tr><th>Mois</th><th>Commandes</th><th>Montant</th></tr></thead><tbody>{data.monthly.map(row => <tr key={row._id}><td>{row._id}</td><td>{number(row.commandes)}</td><td>{money(row.montantMillimes)}</td></tr>)}</tbody></table></div>}</section>
    <section className="panel platforms"><div className="panel-heading"><div><h2>Vos plateformes</h2><p>Contribution au montant sélectionné</p></div><ArrowUpRight size={18}/></div>{data.platforms.map((row, index) => <div className="platform" key={row._id}><div className={`platform-icon platform-${index}`}>{row.nom?.slice(0, 1)}</div><div className="platform-body"><div><b>{row.nom}</b><strong>{money(row.montantMillimes)}</strong></div><div className="progress"><span style={{ width: `${data.summary.montantMillimes ? row.montantMillimes / data.summary.montantMillimes * 100 : 0}%` }}/></div><small>{number(row.commandes)} commandes · {number(row.quantite)} articles</small></div></div>)}{!data.platforms.length && <p className="empty">Aucune plateforme sur cette période.</p>}<p className="note">Une commande peut contenir des produits de plusieurs plateformes.</p></section>
    <section className="panel"><div className="panel-heading"><div><h2>Produits les plus commandés</h2><p>Top 10 par quantité</p></div><Package size={18}/></div><div className="table-scroll"><table><thead><tr><th>Produit</th><th>Plateforme</th><th>Quantité</th><th>Montant</th></tr></thead><tbody>{data.products.map((row, index) => <tr key={row._id}><td><span className="rank">{String(index + 1).padStart(2, '0')}</span>{row.nom}</td><td>{row.plateforme}</td><td>{number(row.quantite)}</td><td>{money(row.montantMillimes)}</td></tr>)}</tbody></table>{!data.products.length && <p className="empty">Aucun produit.</p>}</div></section>
    <section className="panel"><div className="panel-heading"><div><h2>Clients les plus actifs</h2><p>Top 5 par nombre de commandes</p></div><Users size={18}/></div>{data.clients.map((row, index) => <div className="client-row" key={row._id}><span className="avatar">{index + 1}</span><div><b>{row.nom}</b><small>{row.gouvernorat}</small></div><strong>{row.commandes}<small>commandes</small></strong></div>)}{!data.clients.length && <p className="empty">Aucun client.</p>}</section></div><p className="footnote">Les montants représentent la valeur des articles. Le filtre initial porte sur les commandes livrées, selon leur date de commande.</p>
  </>}</>;
}
function OrderDetail({ orderId, close, onSaved, revision }) {
  const state = useData(`/commandes/${orderId}`, revision);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const dialog = useRef(null);
  useEffect(() => { dialog.current.showModal(); }, []);
  useEffect(() => { if (state.data) setStatus(state.data.statut); }, [state.data]);
  const order = state.data;
  async function save(event) {
    event.preventDefault(); setBusy(true); setMessage('');
    try {
      await api(`/commandes/${orderId}/statut`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ statut: status, ancienStatut: order.statut }) });
      onSaved(); setMessage('Statut enregistré.');
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }
  return <dialog ref={dialog} onCancel={event => { if (busy) event.preventDefault(); else close(); }} onClick={event => { if (event.target === dialog.current && !busy) close(); }} aria-labelledby="detail-title"><div className="dialog-content"><div className="panel-heading"><div><div className="eyebrow">DÉTAIL DE LA COMMANDE</div><h2 id="detail-title">{order?.numero || 'Chargement…'}</h2></div><button className="icon-button" aria-label="Fermer" disabled={busy} onClick={close}><X/></button></div><Feedback state={state}/>{order && <><div className="order-summary"><div><small>CLIENT</small><b>{order.client?.nom || 'Référence client manquante'}</b><span>{order.client?.gouvernorat}</span></div><div><small>DATE DE COMMANDE</small><b>{day(order.dateCommande)}</b><Badge status={order.statut}/></div></div><div className="table-scroll"><table><thead><tr><th>Produit</th><th>Qté</th><th>Prix unitaire</th><th>Total</th></tr></thead><tbody>{order.lignes.map((line, index) => { const product = order.produits.find(item => item._id === line.produitId); const platform = order.plateformes.find(item => item._id === product?.plateformeId); return <tr key={index}><td><b>{product?.nom || 'Produit manquant'}</b><small>{platform?.nom} · {product?.categorie}</small></td><td>{line.quantite}</td><td>{money(line.prixUnitaireMillimes)}</td><td>{money(line.quantite * line.prixUnitaireMillimes)}</td></tr>; })}</tbody></table></div><div className="order-total">Total des articles<strong>{money(order.totalMillimes)}</strong></div><form onSubmit={save} className="status-form"><label>Nouveau statut<select value={status} onChange={event => setStatus(event.target.value)} disabled={busy}>{Object.entries(labels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label><button className="primary" disabled={busy || status === order.statut}><Check size={16}/>{busy ? 'Enregistrement…' : 'Enregistrer'}</button></form><p role="status" className="save-message">{message}</p></>}</div></dialog>;
}
function Orders({ meta, revision, refresh, open }) {
  const initial = { statut: 'tous', debut: '', fin: '', recherche: '', plateformeId: '', clientId: '', produitId: '', tri: 'recent', limit: '20' };
  const [draft, setDraft] = useState(initial);
  const [active, setActive] = useState(initial);
  const [page, setPage] = useState(1);
  const state = useData(`/commandes?${query({ ...active, page })}`, revision);
  const data = state.data;
  return <><div className="page-heading"><div><div className="eyebrow">SUIVI OPÉRATIONNEL</div><h1>Les commandes, en clair.</h1><p>Recherchez une commande et suivez son avancement.</p></div><button className="outline" onClick={refresh}><RefreshCw size={16}/>Actualiser</button></div><form className="panel order-filters" onSubmit={event => { event.preventDefault(); setActive({ ...draft }); setPage(1); }}><div className="search-box"><Search size={18}/><input aria-label="Rechercher une commande" placeholder="Rechercher par numéro, ex. CMD-00001" value={draft.recherche} maxLength={60} onChange={event => setDraft({ ...draft, recherche: event.target.value })}/></div><div className="filter-row"><DateFilters value={draft} onChange={setDraft}/><label>Plateforme<select value={draft.plateformeId} onChange={event => setDraft({ ...draft, plateformeId: event.target.value })}><option value="">Toutes</option>{meta.plateformes.map(item => <option key={item._id} value={item._id}>{item.nom}</option>)}</select></label><label>Client<select value={draft.clientId} onChange={event => setDraft({ ...draft, clientId: event.target.value })}><option value="">Tous</option>{meta.clients.map(item => <option key={item._id} value={item._id}>{item.nom}</option>)}</select></label><label>Produit<select value={draft.produitId} onChange={event => setDraft({ ...draft, produitId: event.target.value })}><option value="">Tous</option>{meta.produits.map(item => <option key={item._id} value={item._id}>{item.nom} · {meta.plateformes.find(platform => platform._id === item.plateformeId)?.nom}</option>)}</select></label><label>Tri<select value={draft.tri} onChange={event => setDraft({ ...draft, tri: event.target.value })}><option value="recent">Plus récentes</option><option value="ancien">Plus anciennes</option></select></label><button className="primary" type="submit">Appliquer les filtres</button><button type="button" className="quiet" onClick={() => { setDraft(initial); setActive(initial); setPage(1); }}>Tout effacer</button></div></form><Feedback state={state} retry={refresh}/>{data && <section className="panel"><div className="panel-heading"><div><h2>{number(data.total)} commandes</h2><p>Montants complets, toutes les lignes de chaque commande</p></div><label className="inline-label">Par page<select aria-label="Commandes par page" value={active.limit} onChange={event => { setDraft({ ...draft, limit: event.target.value }); setActive({ ...active, limit: event.target.value }); setPage(1); }}>{['10', '20', '50', '100'].map(value => <option key={value}>{value}</option>)}</select></label></div><div className="table-scroll"><table><thead><tr><th>Commande</th><th>Client</th><th>Date UTC</th><th>Statut</th><th>Montant</th><th><span className="sr-only">Détails</span></th></tr></thead><tbody>{data.items.map(order => <tr key={order._id}><td><button className="order-link" onClick={() => open(order._id)}>{order.numero}</button></td><td>{order.client?.nom || 'Client manquant'}<small>{order.client?.gouvernorat}</small></td><td>{day(order.dateCommande)}</td><td><Badge status={order.statut}/></td><td className="amount">{money(order.totalMillimes)}</td><td><button className="icon-button" aria-label={`Ouvrir ${order.numero}`} onClick={() => open(order._id)}><ArrowUpRight size={17}/></button></td></tr>)}</tbody></table>{!data.items.length && <p className="empty">Aucune commande ne correspond à vos filtres.</p>}</div><div className="pagination"><span>Page {page} sur {Math.max(1, data.pages)}</span><div><button className="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}><ArrowLeft size={15}/>Précédent</button><button className="outline" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Suivant<ArrowRight size={15}/></button></div></div></section>}</>;
}
function Directory({ meta, tab }) {
  const [search, setSearch] = useState('');
  const products = tab === 'produits';
  const rows = meta[tab].filter(item => `${item.nom} ${item.gouvernorat || item.categorie || ''}`.toLocaleLowerCase('fr').includes(search.toLocaleLowerCase('fr')));
  return <><div className="page-heading"><div><div className="eyebrow">{products ? 'CATALOGUE' : 'RÉPERTOIRE'}</div><h1>{products ? 'Les produits TunExpress.' : 'Vos clients.'}</h1><p>{number(meta[tab].length)} {products ? 'produits référencés' : 'clients enregistrés'}</p></div></div><section className="panel"><div className="search-box"><Search size={18}/><input aria-label="Rechercher" value={search} onChange={event => setSearch(event.target.value)} placeholder={products ? 'Rechercher un produit ou une catégorie…' : 'Rechercher un client ou un gouvernorat…'}/></div><div className="table-scroll"><table><thead><tr><th>Nom</th><th>{products ? 'Catégorie' : 'Gouvernorat'}</th>{products && <><th>Plateforme</th><th>Prix catalogue</th></>}</tr></thead><tbody>{rows.map(item => <tr key={item._id}><td>{item.nom}</td><td>{item.categorie || item.gouvernorat}</td>{products && <><td>{meta.plateformes.find(platform => platform._id === item.plateformeId)?.nom}</td><td>{money(item.prixCatalogueMillimes)}</td></>}</tr>)}</tbody></table>{!rows.length && <p className="empty">Aucun résultat.</p>}</div></section></>;
}
function App() {
  const [tab, setTab] = useState('dashboard');
  const [revision, setRevision] = useState(0);
  const refresh = () => setRevision(value => value + 1);
  const [metaRevision, setMetaRevision] = useState(0);
  const retriedMeta = useData('/meta', metaRevision);
  const meta = retriedMeta.data;
  const [selected, setSelected] = useState(null);
  const nav = [['dashboard', 'Tableau de bord', LayoutDashboard], ['commandes', 'Commandes', ShoppingBag], ['produits', 'Produits', Package], ['clients', 'Clients', Users]];
  return <div className="app"><aside className="sidebar"><a className="brand" href="#" onClick={event => { event.preventDefault(); setTab('dashboard'); }}><span className="brand-symbol">t<span>↗</span></span>TunExpress<span className="brand-dot">.</span></a><div className="workspace-label">ESPACE DE GESTION</div><nav>{nav.map(([key, label, Icon]) => <button key={key} className={tab === key ? 'active' : ''} onClick={() => setTab(key)}><Icon size={19}/><span>{label}</span>{tab === key && <span className="nav-dot"/>}</button>)}</nav><div className="sidebar-bottom"><span className="live-dot"/><div>Base locale<small>tunexpress_bd</small></div></div></aside><div className="main"><header className="topbar"><span>Gestion des achats <span className="breadcrumb">/ {nav.find(item => item[0] === tab)[1]}</span></span><span className="local-tag">ESPACE ÉTUDIANT<span className="avatar">TE</span></span></header><main>{!meta ? <Feedback state={retriedMeta} retry={() => setMetaRevision(value => value + 1)}/> : tab === 'dashboard' ? <Dashboard revision={revision} refresh={refresh}/> : tab === 'commandes' ? <Orders meta={meta} revision={revision} refresh={refresh} open={setSelected}/> : <Directory key={tab} meta={meta} tab={tab}/>}</main><footer>TunExpress <span>AliExpress · SHEIN · Temu</span><span>Mini-projet MERN</span></footer></div>{selected && <OrderDetail key={selected} orderId={selected} close={() => setSelected(null)} onSaved={refresh} revision={revision}/>}</div>;
}
createRoot(document.getElementById('root')).render(<App/>);
