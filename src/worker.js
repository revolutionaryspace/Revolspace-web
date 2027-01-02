const TO = 'revolspace.in@gmail.com';
const FROM = { email: 'enquiry@revolspace.in', name: 'REVOLSPACE Website' };
const ORIGINS = ['https://revolspace.in', 'https://www.revolspace.in'];
// Keep these in step with the <option> values in the enquiry form
const TYPES = ['Business Website Development', 'Landing Page Development', 'Service-Based Websites', 'Website Redesign', 'WhatsApp Integration', 'Contact Form Integration'];
const PLANS = ['Not sure yet', 'Starter', 'Business', 'Premium'];
const MAX_BYTES = 32 * 1024;

const isEmail = v => /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(v);
const isPhone = v => /^\+?[\d\s()-]+$/.test(v) && /^\d{7,15}$/.test(v.replace(/\D/g, ''));
const clean = v => typeof v === 'string' ? v.trim() : '';
const oneLine = v => clean(v).replace(/[\u0000-\u001f\u007f]+/g, ' ');

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/api/enquiry') return env.ASSETS.fetch(request);

    const origin = request.headers.get('Origin');
    const allowed = origin !== null && (ORIGINS.includes(origin) || origin === url.origin);
    const headers = { 'Cache-Control': 'no-store', Vary: 'Origin' };
    if (allowed) {
      headers['Access-Control-Allow-Origin'] = origin;
      headers['Access-Control-Allow-Methods'] = 'POST, OPTIONS';
      headers['Access-Control-Allow-Headers'] = 'Content-Type';
    }
    const reply = (status, error) =>
      Response.json(error ? { success: false, error } : { success: true }, { status, headers });

    if (!allowed) return reply(403, 'Origin not allowed.');
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST') {
      headers.Allow = 'POST, OPTIONS';
      return reply(405, 'Method not allowed.');
    }
    if (!(request.headers.get('Content-Type') || '').startsWith('application/json')) {
      return reply(415, 'Send JSON.');
    }

    let data;
    try {
      const raw = await request.arrayBuffer();
      if (raw.byteLength > MAX_BYTES) return reply(413, 'Enquiry is too large.');
      data = JSON.parse(new TextDecoder().decode(raw));
    } catch {
      return reply(400, 'Invalid JSON.');
    }
    if (!data || typeof data !== 'object') return reply(400, 'Invalid JSON.');

    const name = oneLine(data.name);
    const contact = oneLine(data.contact);
    const { type, plan } = data;
    const about = clean(data.about);

    if (!name || name.length > 100) return reply(400, 'Invalid name.');
    if (contact.length > 254 || !(isEmail(contact) || isPhone(contact))) return reply(400, 'Invalid contact.');
    if (!TYPES.includes(type)) return reply(400, 'Invalid service.');
    if (!PLANS.includes(plan)) return reply(400, 'Invalid plan.');
    if (!about || about.length > 5000) return reply(400, 'Invalid project details.');

    try {
      await env.EMAIL.send({
        to: TO,
        from: FROM,
        ...(isEmail(contact) && { replyTo: contact }),
        subject: `${type}: enquiry from ${name}`,
        text: `Name: ${name}\nContact: ${contact}\nService: ${type}\nPlan: ${plan}\n\n${about}`
      });
    } catch (err) {
      console.error('Email send failed:', err.code, err.message);
      return reply(502, 'Email could not be sent.');
    }
    return reply(200);
  }
};
