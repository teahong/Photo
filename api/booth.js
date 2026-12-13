const {timingSafeEqual, createHmac} = require('node:crypto');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  const url = process.env.GAS_URL?.trim() || '';
  const token = process.env.GAS_TOKEN?.trim() || '';
  const key = process.env.BOOTH_KEY?.trim() || '';
  const configured = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url)
    && /^[\w-]{32,128}$/.test(token) && key.length >= 12 && key.length <= 256 && key !== token;
  if (req.method === 'GET') return res.status(200).json({configured});
  if (req.method !== 'POST') return res.status(405).end();
  if (!configured) return res.status(503).json({ok:false});
  const body = req.body;
  if (typeof body?.key !== 'string' || body.key.length > 256 ||
      Buffer.byteLength(body.key) !== Buffer.byteLength(key) ||
      !timingSafeEqual(Buffer.from(body.key), Buffer.from(key))) {
    return res.status(403).json({ok:false});
  }
  // The browser sends student records straight to GAS, never through this function.
  const expires = Date.now() + 10 * 60 * 60 * 1000;
  const signature = createHmac('sha256',token)
    .update('photo-upload-v1:' + expires).digest('base64');
  return res.status(200).json({ok:true, url, ticket:{expires,signature}});
};
