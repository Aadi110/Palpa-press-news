import { useEffect, useState } from 'react';
import { Link, NavLink, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';

const API = import.meta.env.VITE_API_URL || (import.meta.env.PROD ? 'https://palpaback.vercel.app/api' : 'http://localhost:5000/api');
const API_ORIGIN = new URL(API).origin;
const imageSource = (url) => url?.startsWith('/uploads/') ? `${API_ORIGIN}${url}` : url;
const categoryLabels = { news: 'समाचार', business: 'बिजनेस', lifestyle: 'जीवनशैली', entertainment: 'मनोरञ्जन', opinion: 'विचार', blog: 'विचार', sports: 'खेलकुद', other: 'अन्य' };
const categoryName = (category) => categoryLabels[category] || 'समाचार';
const statusName = (status) => status === 'published' ? 'प्रकाशित' : 'ड्राफ्ट';
const date = (value) => value ? new Date(value).toLocaleDateString('ne-NP', { year: 'numeric', month: 'long', day: 'numeric' }) : 'भर्खरै';
const request = async (path, options = {}) => {
  const response = await fetch(`${API}${path}`, options);
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    const message = data.message || 'अनुरोध पूरा हुन सकेन। फेरि प्रयास गर्नुहोस्।';
    if (/email or password/i.test(message)) throw new Error('इमेल वा पासवर्ड मिलेन।');
    if (/session expired|please sign in/i.test(message)) throw new Error('सत्र सकिएको छ। फेरि लगइन गर्नुहोस्।');
    if (/already in use/i.test(message)) throw new Error('यो URL पहिले नै प्रयोगमा छ।');
    if (/article not found/i.test(message)) throw new Error('समाचार भेटिएन।');
    throw new Error(message);
  }
  if (response.status === 204) return null;
  return response.json();
};

function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  useEffect(() => setMenuOpen(false), [location.pathname]);
  return <header className="site-header">
    <Link className="brand-link" to="/" aria-label="Palpa PressRoom home"><img className="brand-logo brand-logo-full" src="/palpa-pressroom-logo.png" alt="Palpa PressRoom" /><img className="brand-logo brand-logo-mark" src="/palpa-pressroom-emblem.png" alt="" /></Link>
    <button className={`menu-toggle ${menuOpen ? 'is-open' : ''}`} type="button" aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'} aria-expanded={menuOpen} aria-controls="main-navigation" onClick={() => setMenuOpen((open) => !open)}><span /><span /><span /></button>
    <nav id="main-navigation" className={menuOpen ? 'is-open' : ''} aria-label="Main navigation"><NavLink to="/" end>{'\u0939\u094b\u092e\u092a\u0947\u091c'}</NavLink><NavLink to="/news">{categoryLabels.news}</NavLink><NavLink to="/business">{categoryLabels.business}</NavLink><NavLink to="/lifestyle">{categoryLabels.lifestyle}</NavLink><NavLink to="/entertainment">{categoryLabels.entertainment}</NavLink><NavLink to="/opinion">{categoryLabels.opinion}</NavLink><NavLink to="/sports">{categoryLabels.sports}</NavLink><NavLink to="/other">{categoryLabels.other}</NavLink><Link className="admin-link" to="/admin">{'\u0938\u092e\u094d\u092a\u093e\u0926\u0915 \u2197'}</Link></nav>
  </header>;
}

function Breadcrumbs() {
  const { pathname } = useLocation();
  const parts = pathname.split('/').filter(Boolean);
  if (parts[0] === 'admin') return null;
  const section = 'news';
  const label = categoryLabels[section] || categoryLabels.news;
  const current = parts[0] === 'article' && parts[1]
    ? decodeURIComponent(parts[1]).replace(/-/g, ' ')
    : (parts[0] === 'news' ? '\u0924\u093e\u091c\u093e \u0938\u092e\u093e\u091a\u093e\u0930' : (categoryLabels[parts[0]] || '\u0906\u091c\u0915\u093e \u0938\u092e\u093e\u091a\u093e\u0930'));
  return <nav className="breadcrumbs" aria-label="Breadcrumb"><Link to="/">{'\u0939\u094b\u092e\u092a\u0947\u091c'}</Link><span aria-hidden="true">/</span><Link to={`/${section}`}>{label}</Link><span aria-hidden="true">/</span><span className="breadcrumb-current" aria-current="page">{current}</span></nav>;
}

function LoadingScreen({ label = 'लोड हुँदैछ…' }) {
  return <main className="loading-screen" role="status" aria-live="polite"><span className="loading-emblem"><img src="/palpa-pressroom-emblem.png" alt="" /></span><p>{label}</p></main>;
}

function ArticleCard({ article, featured = false }) {
  return <Link to={`/article/${article.slug}`} className={`article-card ${featured ? 'featured' : ''}`}>
    <div className="card-image">{article.imageUrl ? <img src={imageSource(article.imageUrl)} alt="" /> : <div className="image-placeholder"><span>{article.category === 'news' ? 'पाल्पाका ताजा समाचार' : 'विचार र दृष्टिकोण'}</span></div>}<span className="category-pill">{categoryName(article.category)}</span></div>
    <div className="card-copy"><div className="eyebrow">{date(article.publishedAt)}</div><h2>{article.title}</h2><p>{article.summary}</p><span className="read-link">पूरा पढ्नुहोस् <b>↗</b></span></div>
  </Link>;
}

function Listing({ category }) {
  const [articles, setArticles] = useState([]); const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [searchText, setSearchText] = useState(''); const [activeSearch, setActiveSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState(category || 'all'); const [sortOrder, setSortOrder] = useState('newest');
  const [headlineIndex, setHeadlineIndex] = useState(0);
  useEffect(() => {
    setFilterCategory(category || 'all');
    setLoading(true); setError('');
    request('/articles').then(setArticles).catch((e) => setError(e.message)).finally(() => setLoading(false));
  }, [category]);
  const matchesCategory = (article, selected) => selected === 'opinion' ? ['opinion', 'blog'].includes(article.category) : article.category === selected;
  const headlineSlides = articles.filter((article) => category ? matchesCategory(article, category) : article.category === 'news').slice(0, 5);
  useEffect(() => { setHeadlineIndex(0); }, [category]);
  useEffect(() => {
    if (headlineSlides.length < 2) return;
    const timer = window.setInterval(() => setHeadlineIndex((index) => (index + 1) % headlineSlides.length), 6500);
    return () => window.clearInterval(timer);
  }, [headlineSlides.length]);
  const activeHeadline = headlineSlides[headlineIndex];
  const heading = category ? categoryLabels[category] : 'पाल्पाका कथा र समाचार';
  const visibleArticles = articles
    .filter((article) => filterCategory === 'all' || matchesCategory(article, filterCategory))
    .filter((article) => !activeSearch || `${article.title} ${article.summary} ${article.body} ${(article.tags || []).join(' ')}`.toLocaleLowerCase().includes(activeSearch.toLocaleLowerCase()))
    .sort((a, b) => sortOrder === 'oldest' ? new Date(a.publishedAt) - new Date(b.publishedAt) : new Date(b.publishedAt) - new Date(a.publishedAt));
  function submitSearch(event) { event.preventDefault(); setActiveSearch(searchText.trim()); }
  function clearDiscovery() { setSearchText(''); setActiveSearch(''); setFilterCategory(category || 'all'); setSortOrder('newest'); }
  if (loading) return <LoadingScreen label="ताजा समाचार लोड हुँदैछन्…" />;
  return <><section className="hero"><div className="hero-kicker"><span /> पाल्पाको आवाज, विश्वासिलो समाचार</div><div className="hero-title-row"><h1>{heading}<em>।</em></h1>{activeHeadline && <span className="headline-count">मुख्य शीर्षक {String(headlineIndex + 1).padStart(2, '0')} / {String(headlineSlides.length).padStart(2, '0')}</span>}</div>{activeHeadline ? <div className="headline-slider"><Link className="headline-image" to={`/article/${activeHeadline.slug}`} aria-label={`${activeHeadline.title} पढ्नुहोस्`}>{activeHeadline.imageUrl ? <img src={imageSource(activeHeadline.imageUrl)} alt="" /> : <div className="headline-image-placeholder"><span>पाल्पा प्रेसरूम</span></div>}</Link><div className="headline-copy"><span className="eyebrow">{['opinion', 'blog'].includes(category) ? 'आजको विचार' : 'आजका मुख्य समाचार'}</span><Link to={`/article/${activeHeadline.slug}`}><h2>{activeHeadline.title}</h2><p>{activeHeadline.summary}</p><span className="headline-read">पूरा पढ्नुहोस् ↗</span></Link></div>{headlineSlides.length > 1 && <div className="headline-controls"><button type="button" aria-label="अघिल्लो शीर्षक" onClick={() => setHeadlineIndex((headlineIndex - 1 + headlineSlides.length) % headlineSlides.length)}>←</button><div className="headline-dots">{headlineSlides.map((slide, index) => <button key={slide._id} type="button" className={index === headlineIndex ? 'active' : ''} aria-label={`शीर्षक ${index + 1}`} onClick={() => setHeadlineIndex(index)} />)}</div><button type="button" aria-label="अर्को शीर्षक" onClick={() => setHeadlineIndex((headlineIndex + 1) % headlineSlides.length)}>→</button></div>}</div> : <p>हाम्रो समुदायलाई असर गर्ने घटना, विचार र कथाहरूको निष्पक्ष प्रस्तुति।</p>}<div className="hero-bottom"><span>अंक नं. ०१</span><span>हरेक हप्ता नयाँ सामग्री</span><span>पाल्पा, नेपाल</span></div></section>
    <main className="content"><div className="section-heading"><div><span className="eyebrow">सम्पादकीय कक्षबाट</span><h2>{category ? (category === 'news' ? 'समाचार तथा जानकारी' : 'विचार तथा दृष्टिकोण') : 'नयाँ सामग्री'}</h2></div><span className="story-count">{visibleArticles.length.toLocaleString('ne-NP')} सामग्री</span></div>
    <section className="discovery-panel"><form className="search-form" onSubmit={submitSearch}><label htmlFor="article-search">समाचार वा लेख खोज्नुहोस्</label><div className="search-input-row"><input id="article-search" type="search" value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="शीर्षक, विषय वा शब्द लेख्नुहोस्…" /><button className="button" type="submit">खोज्नुहोस् <span>⌕</span></button></div></form><div className="filter-row"><label>विभाग<select value={filterCategory} onChange={(event) => setFilterCategory(event.target.value)}><option value="all">सबै सामग्री</option>{Object.entries(categoryLabels).filter(([value]) => value !== 'blog').map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><label>क्रम<select value={sortOrder} onChange={(event) => setSortOrder(event.target.value)}><option value="newest">नयाँ पहिले</option><option value="oldest">पुराना पहिले</option></select></label><button className="quiet-button" type="button" onClick={clearDiscovery}>फिल्टर हटाउनुहोस्</button></div></section>
    {error ? <p className="notice">{error}। केही समयपछि फेरि प्रयास गर्नुहोस्।</p> : visibleArticles.length ? <div className="article-grid">{visibleArticles.map((article, index) => <ArticleCard key={article._id} article={article} featured={!category && !activeSearch && filterCategory === 'all' && index === 0} />)}</div> : <div className="empty-state"><span>✳</span><h3>{articles.length ? 'खोज वा फिल्टरसँग मिल्ने सामग्री भेटिएन।' : 'नयाँ सामग्री चाँडै आउँदैछ।'}</h3><p>{articles.length ? 'अर्को शब्द वा विभाग छानेर फेरि खोज्नुहोस्।' : 'प्रकाशित समाचार र लेख यहाँ देखिनेछन्।'}</p></div>}</main><Footer /></>;
}

function ArticlePage() {
  const { slug } = useParams(); const [article, setArticle] = useState(null); const [error, setError] = useState('');
  useEffect(() => { request(`/articles/${slug}`).then(setArticle).catch((e) => setError(e.message)); }, [slug]);
  if (error) return <main className="content"><p className="notice">{error}</p><Link to="/">← सबै सामग्री</Link></main>;
  if (!article) return <main className="content"><p>समाचार खुल्दैछ…</p></main>;
  return <main className="story"><Link to="/" className="back-link">← सबै सामग्री</Link><div className="story-meta"><span className="category-pill">{categoryName(article.category)}</span><span>{date(article.publishedAt)}</span></div><h1>{article.title}</h1><p className="story-summary">{article.summary}</p>{article.imageUrl && <img className="story-image" src={imageSource(article.imageUrl)} alt="" />}<div className="story-body">{article.body.split(/\n\s*\n/).map((paragraph, i) => <p key={i}>{paragraph}</p>)}</div>{article.tags?.length > 0 && <div className="tags">{article.tags.map((tag) => <span key={tag}>#{tag}</span>)}</div>}</main>;
}

function Login() {
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [error, setError] = useState(''); const [submitting, setSubmitting] = useState(false); const navigate = useNavigate();
  async function submit(event) { event.preventDefault(); setError(''); setSubmitting(true); try { const data = await request('/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) }); localStorage.setItem('pressroom-token', data.token); navigate('/admin'); } catch (e) { setError(e.message); } finally { setSubmitting(false); } }
  return <main className="login-wrap"><div className="login-card"><Link to="/" className="back-link">← पाल्पा प्रेसरूममा फर्कनुहोस्</Link><span className="eyebrow">सम्पादकीय कक्ष</span><h1>स्वागत छ।</h1><p>समाचार व्यवस्थापन गर्न लगइन गर्नुहोस्।</p><form onSubmit={submit}><label>इमेल<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="username" /></label><label>पासवर्ड<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" /></label>{error && <p className="form-error">{error}</p>}<button className="button" type="submit" disabled={submitting}>{submitting ? <><span className="button-spinner" aria-hidden="true" /> लगइन हुँदैछ…</> : <>लगइन गर्नुहोस् <span>↗</span></>}</button></form><p className="register-prompt">नयाँ सम्पादक? <Link to="/admin/register">निमन्त्रणा कोडबाट खाता खोल्नुहोस्</Link></p></div></main>;
}

function Register() {
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [inviteKey, setInviteKey] = useState(''); const [error, setError] = useState(''); const navigate = useNavigate();
  async function submit(event) {
    event.preventDefault(); setError('');
    try {
      const data = await request('/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password, inviteKey }) });
      localStorage.setItem('pressroom-token', data.token); navigate('/admin');
    } catch (e) { setError(e.message); }
  }
  return <main className="login-wrap"><div className="login-card"><Link to="/admin/login" className="back-link">← सम्पादक लगइन</Link><span className="eyebrow">सम्पादकीय कक्ष</span><h1>सम्पादक खाता खोल्नुहोस्।</h1><p>खाता दर्ता गर्न व्यवस्थापकबाट पाएको निमन्त्रणा कुञ्जी आवश्यक छ।</p><form onSubmit={submit}><label>इमेल<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="username" /></label><label>पासवर्ड <span className="label-hint">कम्तीमा १२ अक्षर</span><input type="password" minLength="12" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="new-password" /></label><label>निमन्त्रणा कुञ्जी<input type="password" value={inviteKey} onChange={(e) => setInviteKey(e.target.value)} required autoComplete="off" /></label>{error && <p className="form-error">{error}</p>}<button className="button" type="submit">सम्पादक खाता बनाउनुहोस् <span>↗</span></button></form></div></main>;
}

const blank = { title: '', summary: '', body: '', category: 'news', imageUrl: '', author: 'सम्पादकीय टोली', tags: '', status: 'draft' };
function Admin() {
  const [articles, setArticles] = useState([]); const [currentAdmin, setCurrentAdmin] = useState(null); const [form, setForm] = useState(blank); const [editing, setEditing] = useState(''); const [deleting, setDeleting] = useState(null); const [isDeleting, setIsDeleting] = useState(false); const [error, setError] = useState(''); const [message, setMessage] = useState(''); const [uploading, setUploading] = useState(false); const [loading, setLoading] = useState(true); const navigate = useNavigate(); const token = localStorage.getItem('pressroom-token');
  const auth = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  async function load() { setLoading(true); try { const [admin, allArticles] = await Promise.all([request('/admin/me', { headers: auth }), request('/admin/articles', { headers: auth })]); setCurrentAdmin(admin); setArticles(allArticles); } catch (e) { if (e.message.includes('लगइन') || e.message.includes('सत्र')) { localStorage.removeItem('pressroom-token'); navigate('/admin/login'); } else setError(e.message); } finally { setLoading(false); } }
  useEffect(() => { if (!token) navigate('/admin/login'); else load(); }, []);
  if (loading) return <LoadingScreen label="सम्पादकीय कक्ष खुल्दैछ…" />;
  function update(key, value) { setForm((current) => ({ ...current, [key]: value })); }
  function edit(article) { setEditing(article._id); setForm({ ...article, category: article.category === 'blog' ? 'opinion' : article.category, tags: (article.tags || []).join(', ') }); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  async function uploadImage(file) { const data = new FormData(); data.append('image', file); setError(''); setMessage(''); setUploading(true); try { const result = await request('/admin/upload', { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: data }); update('imageUrl', result.imageUrl); setMessage('तस्बिर अपलोड भयो।'); } catch (e) { setError(e.message); } finally { setUploading(false); } }
  async function save(event) { event.preventDefault(); setError(''); setMessage(''); if (!form.imageUrl.trim()) { setError('कभर तस्बिरको URL राख्नुहोस् वा तस्बिर अपलोड गर्नुहोस्।'); return; } const payload = { ...form, slug: editing ? (form.slug || form.title) : form.title, tags: form.tags.split(',').map((tag) => tag.trim()).filter(Boolean) }; try { await request(editing ? `/admin/articles/${editing}` : '/admin/articles', { method: editing ? 'PUT' : 'POST', headers: auth, body: JSON.stringify(payload) }); setMessage(form.status === 'published' ? 'समाचार प्रकाशित भयो।' : 'ड्राफ्ट सुरक्षित भयो।'); setForm(blank); setEditing(''); await load(); } catch (e) { setError(e.message); } }
  async function remove() { if (!deleting) return; setIsDeleting(true); try { await request(`/admin/articles/${deleting._id}`, { method: 'DELETE', headers: auth }); setDeleting(null); await load(); } catch (e) { setError(e.message); setDeleting(null); } finally { setIsDeleting(false); } }
  function logout() { localStorage.removeItem('pressroom-token'); navigate('/admin/login'); }
  return <main className="admin-page"><div className="admin-top"><div><span className="eyebrow">सम्पादकीय कक्ष</span><h1>सामग्री व्यवस्थापन</h1><p>पाठकका लागि अर्को समाचार तयार गर्नुहोस्।</p>{currentAdmin?.email && <p className="logged-in-as">लगइन भएको खाता: <strong>{currentAdmin.email}</strong></p>}</div><button className="quiet-button" onClick={logout}>लगआउट ↗</button></div>
    <section className="editor-panel"><div className="panel-title"><div><span className="eyebrow">{editing ? 'सामग्री सच्याउनुहोस्' : 'नयाँ सामग्री तयार गर्नुहोस्'}</span><h2>{editing ? 'सम्पादन गर्नुहोस्' : 'नयाँ समाचार'}</h2></div>{editing && <button className="quiet-button" onClick={() => { setEditing(''); setForm(blank); }}>रद्द गर्नुहोस्</button>}</div>
      <form onSubmit={save} className="editor-form"><label>शीर्षक<input required maxLength="180" value={form.title} onChange={(e) => update('title', e.target.value)} placeholder="समाचारको शीर्षक लेख्नुहोस्" /></label><div className="form-row"><label>विभाग<select value={form.category} onChange={(e) => update('category', e.target.value)}>{Object.entries(categoryLabels).filter(([value]) => value !== 'blog').map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label></div><label>छोटो परिचय<textarea required maxLength="400" rows="2" value={form.summary} onChange={(e) => update('summary', e.target.value)} placeholder="समाचारको संक्षिप्त परिचय लेख्नुहोस्" /></label><label>समाचारको विवरण<textarea required rows="9" value={form.body} onChange={(e) => update('body', e.target.value)} placeholder="समाचार लेख्नुहोस्। अनुच्छेद छुट्याउन खाली लाइन राख्नुहोस्।" /></label><div className="form-row"><label>कभर तस्बिरको URL<input type="text" value={form.imageUrl} onChange={(e) => update('imageUrl', e.target.value)} placeholder="https://…" /></label><label>लेखक<input value={form.author} onChange={(e) => update('author', e.target.value)} /></label></div><label className="upload-field">वा तस्बिर अपलोड गर्नुहोस् <span className="label-hint">JPG, PNG वा WebP · अधिकतम ८ MB</span><input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; if (file) uploadImage(file); }} />{uploading && <span className="label-hint">तस्बिर अपलोड हुँदैछ…</span>}</label>{form.imageUrl && <div className="image-preview"><img src={imageSource(form.imageUrl)} alt="कभर तस्बिरको पूर्वावलोकन" /><span>कभर तस्बिर तयार छ</span></div>}<label>ट्याग <span className="label-hint">अल्पविरामले छुट्याउनुहोस्</span><input value={form.tags} onChange={(e) => update('tags', e.target.value)} placeholder="समुदाय, संस्कृति, विचार" /></label><div className="editor-actions"><label className="status-select">अवस्था<select value={form.status} onChange={(e) => update('status', e.target.value)}><option value="draft">ड्राफ्ट सुरक्षित गर्नुहोस्</option><option value="published">अहिले प्रकाशित गर्नुहोस्</option></select></label><button className="button" type="submit" disabled={uploading}>{uploading ? 'अपलोड हुँदैछ…' : form.status === 'published' ? 'प्रकाशित गर्नुहोस्' : 'ड्राफ्ट सुरक्षित गर्नुहोस्'} <span>↗</span></button></div>{error && <p className="form-error">{error}</p>}{message && <p className="form-success">{message}</p>}</form>
    </section><section className="manage-list"><div className="admin-notices"><aside className="access-notice"><span className="notice-icon" aria-hidden="true">✎</span><div><strong>सम्पादन पहुँच</strong><p>तपाईंले प्रकाशित गर्नुभएको समाचार मात्र सम्पादन गर्न सक्नुहुन्छ।</p></div></aside><aside className="delete-warning"><span className="notice-icon" aria-hidden="true">!</span><div><strong>मेटाउने सूचना</strong><p>मेटाइएको समाचार स्थायी रूपमा हट्छ र पुनः प्राप्त गर्न सकिँदैन।</p></div></aside></div><div className="section-heading"><div><span className="eyebrow">तपाईंको सामग्री</span><h2>सबै समाचार <small>{articles.length.toLocaleString('ne-NP')}</small></h2></div></div>{articles.length ? articles.map((article) => <div className="manage-row" key={article._id}><div className="manage-main"><span className={`status-dot ${article.status}`} /><div><h3>{article.title}</h3><p>{categoryName(article.category)} · {statusName(article.status)} · अद्यावधिक {date(article.updatedAt)}</p></div></div><div className="row-actions">{article.canEdit && <button onClick={() => edit(article)}>सम्पादन</button>}{article.canDelete && <button className="delete-action" onClick={() => setDeleting(article)}>मेटाउनुहोस्</button>}</div></div>) : <p className="empty-admin">तपाईंका ड्राफ्ट र प्रकाशित समाचार यहाँ देखिनेछन्।</p>}</section>{deleting && <div className="confirm-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !isDeleting) setDeleting(null); }}><section className="confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="delete-title" aria-describedby="delete-description"><span className="confirm-mark" aria-hidden="true">!</span><span className="eyebrow">स्थायी मेटाइ</span><h2 id="delete-title">समाचार मेटाउने?</h2><p id="delete-description"><strong>{deleting.title}</strong> स्थायी रूपमा हट्नेछ। यो कार्य फिर्ता गर्न सकिँदैन।</p><div className="confirm-actions"><button className="quiet-button" type="button" disabled={isDeleting} autoFocus onClick={() => setDeleting(null)}>रद्द गर्नुहोस्</button><button className="confirm-delete" type="button" disabled={isDeleting} onClick={remove}>{isDeleting ? 'मेटाउँदैछ…' : 'स्थायी रूपमा मेटाउनुहोस्'}</button></div></section></div>}</main>;
}

function Footer() { return <footer><Link className="brand-link" to="/" aria-label="Palpa PressRoom गृहपृष्ठ"><img className="brand-logo" src="/palpa-pressroom-logo.png" alt="Palpa PressRoom" /></Link><span>पाल्पाको आवाज, विश्वासिलो समाचार।</span><span>© २०२६ पाल्पा प्रेसरूम</span></footer>; }

export default function App() {
  return <><Header /><Breadcrumbs /><Routes><Route path="/" element={<Listing />} />{Object.keys(categoryLabels).filter((category) => category !== 'blog').map((category) => <Route key={category} path={`/${category}`} element={<Listing category={category} />} />)}<Route path="/blogs" element={<Listing category="opinion" />} /><Route path="/article/:slug" element={<ArticlePage />} /><Route path="/admin/login" element={<Login />} /><Route path="/admin/register" element={<Register />} /><Route path="/admin" element={<Admin />} /><Route path="*" element={<Listing />} /></Routes></>;
}
