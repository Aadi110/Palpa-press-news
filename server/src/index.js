import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import { timingSafeEqual } from 'node:crypto';
import { Article, Admin } from './models.js';

const app = express();
const port = process.env.PORT || 5000;
const configuredOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
const productionFrontendOrigin = 'https://palpapressroom.vercel.app';
const localOrigins = new Set([5173, 5174, 5175, 5176, 5177, 5178, 5179].flatMap((port) => [`http://localhost:${port}`, `http://127.0.0.1:${port}`]));
app.use(cors({ origin: (origin, callback) => callback(null, !origin || origin === configuredOrigin || origin === productionFrontendOrigin || localOrigins.has(origin)) }));
app.use(express.json({ limit: '1mb' }));

const acceptedImageTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => acceptedImageTypes.has(file.mimetype)
    ? callback(null, true)
    : callback(new Error('कृपया JPG, PNG वा WebP तस्बिर छान्नुहोस्।'))
});

const slugify = (value) => value.toLowerCase().trim().normalize('NFC').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
const publicArticle = (article) => {
  const { author, publishedBy, ...data } = article.toObject();
  return { ...data, id: article._id };
};
const adminArticle = (article, adminId) => {
  const isPublisher = String(article.publishedBy || '') === String(adminId);
  return { ...article.toObject(), id: article._id, canEdit: isPublisher, canDelete: isPublisher };
};

function requireAdmin(req, res, next) {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ message: 'कृपया लगइन गर्नुहोस्।' });
  try {
    req.adminId = jwt.verify(token, process.env.JWT_SECRET).sub;
    next();
  } catch {
    res.status(401).json({ message: 'सत्र सकिएको छ। फेरि लगइन गर्नुहोस्।' });
  }
}

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

app.post('/api/auth/login', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').toLowerCase().trim();
    const admin = await Admin.findOne({ email });
    if (!admin || !await bcrypt.compare(String(req.body.password || ''), admin.passwordHash)) {
      return res.status(401).json({ message: 'इमेल वा पासवर्ड मिलेन।' });
    }
    const token = jwt.sign({}, process.env.JWT_SECRET, { subject: admin.id, expiresIn: '12h' });
    res.json({ token, admin: { email: admin.email } });
  } catch (error) { next(error); }
});

app.post('/api/auth/register', async (req, res, next) => {
  try {
    const configuredKey = process.env.ADMIN_REGISTRATION_KEY || '';
    const providedKey = String(req.body.inviteKey || '');
    const keyMatches = configuredKey.length > 0 && providedKey.length === configuredKey.length && timingSafeEqual(Buffer.from(providedKey), Buffer.from(configuredKey));
    if (!keyMatches) return res.status(403).json({ message: 'निमन्त्रणा कुञ्जी मिलेन।' });

    const email = String(req.body.email || '').toLowerCase().trim();
    const password = String(req.body.password || '');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ message: 'कृपया मान्य इमेल ठेगाना राख्नुहोस्।' });
    if (password.length < 12) return res.status(400).json({ message: 'पासवर्ड कम्तीमा १२ अक्षरको हुनुपर्छ।' });

    const admin = await Admin.create({ email, passwordHash: await bcrypt.hash(password, 12) });
    const token = jwt.sign({}, process.env.JWT_SECRET, { subject: admin.id, expiresIn: '12h' });
    res.status(201).json({ token, admin: { email: admin.email } });
  } catch (error) { next(error); }
});

app.post('/api/admin/upload', requireAdmin, imageUpload.single('image'), (req, res, next) => {
  if (!req.file) return res.status(400).json({ message: 'अपलोड गर्न तस्बिर छान्नुहोस्।' });
  const bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'articleImages' });
  const uploadStream = bucket.openUploadStream(req.file.originalname, { metadata: { contentType: req.file.mimetype } });
  uploadStream.once('error', next);
  uploadStream.once('finish', () => res.status(201).json({ imageUrl: `/uploads/${uploadStream.id.toString()}` }));
  uploadStream.end(req.file.buffer);
});

app.get('/uploads/:id', async (req, res, next) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(404).end();
  try {
    const id = new mongoose.Types.ObjectId(req.params.id);
    const bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'articleImages' });
    const file = await bucket.find({ _id: id }).next();
    if (!file) return res.status(404).end();
    res.set('Content-Type', file.metadata?.contentType || 'application/octet-stream');
    res.set('Cache-Control', 'public, max-age=31536000, immutable');
    res.set('X-Content-Type-Options', 'nosniff');
    bucket.openDownloadStream(id).on('error', next).pipe(res);
  } catch (error) { next(error); }
});

app.get('/api/articles', async (req, res, next) => {
  try {
    const query = { status: 'published' };
    if (req.query.category === 'opinion') query.category = { $in: ['opinion', 'blog'] };
    else if (['news', 'business', 'lifestyle', 'entertainment', 'sports', 'other', 'blog'].includes(req.query.category)) query.category = req.query.category;
    const articles = await Article.find(query).sort({ publishedAt: -1, createdAt: -1 }).limit(100);
    res.json(articles.map(publicArticle));
  } catch (error) { next(error); }
});

app.get('/api/articles/:slug', async (req, res, next) => {
  try {
    const article = await Article.findOne({ slug: req.params.slug, status: 'published' });
    if (!article) return res.status(404).json({ message: 'समाचार भेटिएन।' });
    res.json(publicArticle(article));
  } catch (error) { next(error); }
});

app.get('/api/admin/articles', requireAdmin, async (_req, res, next) => {
  try { res.json((await Article.find().sort({ updatedAt: -1 })).map((article) => adminArticle(article, _req.adminId))); }
  catch (error) { next(error); }
});

app.get('/api/admin/me', requireAdmin, async (req, res, next) => {
  try {
    const admin = await Admin.findById(req.adminId).select('email');
    if (!admin) return res.status(404).json({ message: 'सम्पादक खाता भेटिएन।' });
    res.json({ id: admin.id, email: admin.email });
  } catch (error) { next(error); }
});

app.post('/api/admin/articles', requireAdmin, async (req, res, next) => {
  try {
    const data = { ...req.body, slug: slugify(req.body.title || ''), publishedBy: req.adminId };
    if (!data.slug) return res.status(400).json({ message: 'शीर्षक आवश्यक छ।' });
    if (data.status === 'published') data.publishedAt = new Date();
    const article = await Article.create(data);
    res.status(201).json(adminArticle(article, req.adminId));
  } catch (error) { next(error); }
});

app.put('/api/admin/articles/:id', requireAdmin, async (req, res, next) => {
  try {
    const data = { ...req.body };
    delete data.publishedBy;
    if (data.slug || data.title) data.slug = slugify(data.slug || data.title);
    if (data.status === 'published' && !data.publishedAt) data.publishedAt = new Date();
    if (data.status === 'draft') data.publishedAt = null;
    const article = await Article.findOneAndUpdate({ _id: req.params.id, publishedBy: req.adminId }, data, { new: true, runValidators: true });
    if (!article) return res.status(404).json({ message: 'समाचार भेटिएन।' });
    res.json(adminArticle(article, req.adminId));
  } catch (error) { next(error); }
});

app.delete('/api/admin/articles/:id', requireAdmin, async (req, res, next) => {
  try {
    const article = await Article.findOne({ _id: req.params.id, publishedBy: req.adminId });
    if (!article) return res.status(404).json({ message: 'समाचार भेटिएन।' });
    await article.deleteOne();
    res.status(204).end();
  } catch (error) { next(error); }
});

app.use((error, _req, res, _next) => {
  if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ message: 'तस्बिरको आकार ८ MB भन्दा कम हुनुपर्छ।' });
  if (error.message?.startsWith('कृपया JPG')) return res.status(415).json({ message: error.message });
  if (error.code === 11000) return res.status(409).json({ message: error.keyPattern?.email ? 'यो इमेल ठेगाना पहिले नै दर्ता छ।' : 'यो URL पहिले नै प्रयोगमा छ।' });
  if (error.name === 'ValidationError') return res.status(400).json({ message: 'कृपया आवश्यक विवरण जाँचेर फेरि प्रयास गर्नुहोस्।' });
  console.error(error);
  res.status(500).json({ message: 'केही समस्या भयो। कृपया फेरि प्रयास गर्नुहोस्।' });
});

async function start() {
  if (!process.env.JWT_SECRET) throw new Error('Set JWT_SECRET in server/.env.');
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/pressroom');
  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    const email = process.env.ADMIN_EMAIL.toLowerCase().trim();
    if (!await Admin.exists({ email })) {
      await Admin.create({ email, passwordHash: await bcrypt.hash(process.env.ADMIN_PASSWORD, 12) });
      console.log(`Created initial admin: ${email}`);
    }
  }
  app.listen(port, () => console.log(`Palpa PressRoom API listening on ${port}`));
}

start().catch((error) => { console.error(error); process.exit(1); });
