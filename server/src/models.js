import mongoose from 'mongoose';

const articleSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 180 },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
  summary: { type: String, required: true, maxlength: 400 },
  body: { type: String, required: true },
  category: { type: String, enum: ['news', 'business', 'lifestyle', 'entertainment', 'opinion', 'sports', 'other', 'blog'], default: 'news' },
  imageUrl: { type: String, required: true, trim: true },
  author: { type: String, default: 'सम्पादकीय टोली' },
  publishedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', default: null, index: true },
  tags: [{ type: String, trim: true }],
  status: { type: String, enum: ['draft', 'published'], default: 'draft' },
  publishedAt: { type: Date, default: null }
}, { timestamps: true });

export const Article = mongoose.model('Article', articleSchema);

const adminSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true }
}, { timestamps: true });

export const Admin = mongoose.model('Admin', adminSchema);
