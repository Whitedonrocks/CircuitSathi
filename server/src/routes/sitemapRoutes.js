const express = require('express');
const { Listing } = require('../models');
const env = require('../config/env');

const router = express.Router();

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

router.get('/sitemap.xml', async (_req, res, next) => {
  try {
    const base = env.clientUrl.replace(/\/+$/, '');
    const staticPaths = [
      '/',
      '/catalog',
      '/kit-builder',
      '/help/compatibility',
      '/legal/terms',
      '/legal/privacy',
      '/legal/rental-policy',
    ];

    const listings = await Listing.find({ status: 'approved', deletedAt: null })
      .select('_id updatedAt')
      .sort({ updatedAt: -1 })
      .limit(500)
      .lean();

    const urls = [
      ...staticPaths.map((p) => `<url><loc>${escapeXml(`${base}${p}`)}</loc><changefreq>weekly</changefreq></url>`),
      ...listings.map(
        (l) =>
          `<url><loc>${escapeXml(`${base}/listings/${l._id}`)}</loc><lastmod>${new Date(l.updatedAt).toISOString().slice(0, 10)}</lastmod><changefreq>daily</changefreq></url>`
      ),
    ];

    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`;
    res.set('Content-Type', 'application/xml');
    res.send(xml);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
