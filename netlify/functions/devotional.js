// Netlify Function: /api/devotional?date=YYYY-MM-DD
// Busca o devocional oficial Pao Diario (Our Daily Bread em Portugues, site_id=4) para a data pedida.
// Sem chaves privadas; apenas proxy seguro contra CORS com cache HTTP.

exports.handler = async (event) => {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'public, max-age=3600',
    'X-Content-Type-Options': 'nosniff'
  };

  if (event.httpMethod !== 'GET') {
    return { statusCode: 405, headers, body: JSON.stringify({ error: 'Method Not Allowed' }) };
  }

  const rawDate = (event.queryStringParameters && event.queryStringParameters.date) || '';
  let dateIso = rawDate.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateIso)) {
    const now = new Date();
    dateIso = now.toISOString().slice(0, 10);
  }

  const [yyyy, mm, dd] = dateIso.split('-');
  const odbDate = `${mm}-${dd}-${yyyy}`;
  const apiUrl = `https://api.experience.odb.org/devotionals/v2?site_id=4&status=publish&on=${encodeURIComponent(odbDate)}`;

  try {
    const res = await fetch(apiUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; ASCD-App/1.0)',
        'Accept': 'application/json'
      }
    });

    if (!res.ok) {
      return { statusCode: res.status, headers, body: JSON.stringify({ error: `ODB upstream HTTP ${res.status}` }) };
    }

    const list = await res.json();
    if (!Array.isArray(list) || !list[0]) {
      return { statusCode: 404, headers, body: JSON.stringify({ error: 'Devotional not found for date' }) };
    }

    const item = list[0];
    const cleanText = (s) => (typeof s === 'string' ? s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim() : '');

    const devotional = {
      title: cleanText(item.title) || 'Pão Diário',
      dateIso,
      scripture: cleanText(item.passage_reference) || 'Salmos 23',
      bibleVerse: cleanText(item.passage_reference) || '',
      keyVerseText: cleanText(item.verse) || '',
      body: typeof item.content === 'string' ? item.content : '',
      reflect: item.response ? `<p><strong>${cleanText(item.response)}</strong></p>` : '',
      prayer: item.thought ? `<p><em>${cleanText(item.thought)}</em></p>` : '',
      bibleInAYear: cleanText(item.bible_in_a_year_references) || '',
      author: cleanText(item.author_name) || 'Ministérios Pão Diário',
      url: item.slug ? `https://www.odbm.org/pt/devocional/categoria-de-devocional/${item.slug}` : 'https://paodiario.org',
      source: 'online'
    };

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify(devotional)
    };
  } catch (err) {
    console.warn('Devotional fetch error:', err.message);
    return {
      statusCode: 502,
      headers,
      body: JSON.stringify({ error: 'Failed to fetch live devotional' })
    };
  }
};
