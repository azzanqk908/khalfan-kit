// Copy this file to lib/topics/<your-topic>.js (no leading underscore) to add a page.
// Files that start with "_" are not loaded. See docs/TOPICS.md for every card type.
export default {
  id: 'example',
  title: 'Example',
  icon: 'star',
  order: 50,
  ttl: 600, // seconds to keep the result before load() runs again
  // Hide the topic until its settings exist:
  enabled: env => Boolean(env.EXAMPLE_API_KEY),
  async load({ env, data, tasks }) {
    // Read real data here: an API, a file in data/, a script's JSON output.
    // Never return made-up values. Throw an Error when the source fails;
    // the app shows the message.
    const r = await fetch('https://example.com/api', { headers: { Authorization: `Bearer ${env.EXAMPLE_API_KEY}` } });
    if (!r.ok) throw new Error(`Example API answered ${r.status}`);
    const rows = await r.json();
    return {
      summary: `${rows.length} items`,
      cards: [
        { type: 'stats', items: [{ label: 'Items', value: rows.length }] },
        { type: 'list', title: 'Latest', items: rows.slice(0, 10).map(x => ({ title: x.name, meta: x.date })) },
      ],
    };
  },
};
