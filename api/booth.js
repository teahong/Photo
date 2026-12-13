const {timingSafeEqual, createHmac} = require('node:crypto');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  const url = process.env.GAS_URL?.trim() || '';
  const token = process.env.GAS_TOKEN?.trim() || '';
  const key = process.env.BOOTH_KEY?.trim() || '';
  // Report only field names. Never include values or fragments of secrets.
  const missing = [];
  const invalid = [];
  if (!url) missing.push('GAS_URL');
  else if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url)) invalid.push('GAS_URL');
  if (!token) missing.push('GAS_TOKEN');
  else if (!/^[\w-]{32,128}$/.test(token)) invalid.push('GAS_TOKEN');
  if (!key) missing.push('BOOTH_KEY');
  else if (key.length < 12 || key.length > 256 || key === token) invalid.push('BOOTH_KEY');
  const configured = !missing.length && !invalid.length;
  if (req.method === 'GET') return res.status(200).json(configured ? {configured} : {configured, missing, invalid});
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
