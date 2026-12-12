// Vercel Serverless Function: принимает заявку с сайта и пересылает её в Telegram-бот.
// Нужны переменные окружения в Vercel: TELEGRAM_BOT_TOKEN и TELEGRAM_CHAT_ID.
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'method' });
  }
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chat = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chat) return res.status(500).json({ ok: false, error: 'not_configured' });

  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = {}; } }
  b = b || {};
  if (b.website) return res.status(200).json({ ok: true }); // ловушка для спам-ботов

  const clip = (v, n = 600) => String(v ?? '').trim().slice(0, n);
  const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const name = clip(b.name, 100), contact = clip(b.contact, 100);
  if (!name || !contact) return res.status(400).json({ ok: false, error: 'required' });

  const rows = [
    ['Тип', b.mode === 'brief' ? 'Бриф' : 'Быстрая заявка'],
    ['Имя', name],
    ['Контакт', contact],
    ['Компания', clip(b.company, 200)],
    ['Бюджет', clip(b.budget, 60)],
    ['Цель', clip(b.goal, 300)],
    ['Примеры', clip(b.refs, 400)],
    ['Комментарий', clip(b.msg, 1500)],
    ['Источник', clip(b.source, 300)],
  ].filter((r) => r[1]);
  const text = '<b>Новая заявка с сайта MacroCorp</b>\n\n' + rows.map(([k, v]) => `<b>${k}:</b> ${esc(v)}`).join('\n');

  try {
    const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chat, text, parse_mode: 'HTML', disable_web_page_preview: true }),
    });
    const j = await r.json();
    if (!j.ok) return res.status(502).json({ ok: false, error: 'telegram' });
    return res.status(200).json({ ok: true });
  } catch {
    return res.status(502).json({ ok: false, error: 'network' });
  }
}
