// To do: the open tasks, the ones due soon, and the done count for the last 14 days.
export default {
  id: 'tasks',
  title: 'To do',
  icon: 'check',
  order: 10,
  ttl: 0,
  async load({ tasks }) {
    const all = tasks.list();
    const open = all.filter(t => !t.done);
    const today = new Date().toISOString().slice(0, 10);
    const overdue = open.filter(t => t.due && t.due < today);
    const days = [...Array(14)].map((_, i) => {
      const d = new Date(Date.now() - (13 - i) * 86400000).toISOString().slice(0, 10);
      return { label: d.slice(5), value: all.filter(t => t.doneAt && new Date(t.doneAt).toISOString().slice(0, 10) === d).length };
    });
    return {
      summary: open.length ? `${open.length} open${overdue.length ? `, ${overdue.length} overdue` : ''}` : 'Nothing open',
      cards: [
        { type: 'stats', items: [
          { label: 'Open', value: open.length },
          { label: 'Overdue', value: overdue.length, tone: overdue.length ? 'warn' : 'ok' },
          { label: 'Done (14 days)', value: days.reduce((s, d) => s + d.value, 0) },
        ] },
        { type: 'bars', title: 'Done each day', series: days },
        { type: 'list', title: 'Open', empty: 'No open tasks.', items: open
          .sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'))
          .slice(0, 30)
          .map(t => ({ title: t.title, meta: t.due ? `Due ${t.due}` : '', tone: t.due && t.due < today ? 'warn' : null })) },
      ],
    };
  },
};
