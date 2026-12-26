/* Everything Steward works out: statuses, money, automations, opportunities, tidy-ups and the Ask panel.
   No page code in here, so it can be tested with Node. */
(function (g) {
  const { iso, addDays, diffDays, uid, pad } = g.Data;
  const by = (list, id) => list.find(x => x.id === id);
  const first = n => (n || '').trim().split(/\s+/)[0] || 'there';
  const today = now => iso(now || new Date());
  const mins = now => { const d = now || new Date(); return d.getHours() * 60 + d.getMinutes(); };
  const time = m => `${pad(Math.floor(m / 60))}:${pad(Math.round(m % 60))}`;
  const money = (s, n) => s.settings.currency + Number(n || 0).toLocaleString('en-GB', { maximumFractionDigits: 2 });
  const day = d => d ? g.Data.parse(d).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) : 'No date';
  const who = c => c ? (c.type === 'partner' && c.org ? `${c.name}, ${c.org}` : c.name) : 'No contact';
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const total = q => q.lines.reduce((t, l) => t + (+l.q || 0) * (+l.p || 0), 0);

  function sessionStatus(x, now) {
    if (!x.date || !x.teamId) return 'waiting';
    const T = today(now), m = mins(now);
    if (x.date < T || (x.date === T && x.end <= m)) return 'done';
    return x.date === T && x.start <= m ? 'on now' : 'booked';
  }
  const overdue = (i, now) => i.paidAt ? 0 : Math.max(0, diffDays(today(now), i.due));
  const owed = s => s.invoices.filter(i => !i.paidAt).reduce((t, i) => t + +i.amount, 0);
  const nextNo = (list, prefix, start) => prefix + String(Math.max(start, ...list.map(x => +String(x.no).replace(/\D/g, '') || 0)) + 1).padStart(prefix ? 3 : 0, '0');

  /* Two-hour gaps in working hours over the next working days. */
  function freeSlots(s, count = 3, now) {
    const out = []; let d = addDays(today(now), 1);
    for (let i = 0; i < 30 && out.length < count; i++, d = addDays(d, 1)) {
      if ([0, 6].includes(g.Data.weekday(d))) continue;
      for (const a of [600, 840]) {
        const t = s.team.find(p => !s.sessions.some(x => x.date === d && x.teamId === p.id && x.start < a + 120 && x.end > a));
        if (t) { out.push({ date: d, start: a, teamId: t.id }); break; }
      }
    }
    return out;
  }
  const slotText = (s, now) => freeSlots(s, 3, now).map(x => `- ${day(x.date)} at ${time(x.start)}`).join('\n');
  const sign = s => `\n\n${s.settings.you || 'The team'}\n${s.settings.org}`;

  /* find(state, now) lists what is due; each item is handled once, tracked by its key. */
  const mail = (key, c, subject, body) => ({ key, kind: 'draft', contactId: c && c.type ? c.id : '', teamId: c && !c.type ? c.id : '', subject, body });
  const todo = (key, text, route) => ({ key, kind: 'todo', text, route });
  const between = (n, a, b) => n >= a && n <= b;

  const AUTOS = [
    { id: 'enquiry', group: 'Enquiries', name: 'Reply to new enquiries', when: 'a web enquiry arrives', then: 'draft a reply offering three free slots', save: 6,
      find: (s, now) => s.messages.filter(m => m.dir === 'in' && m.channel === 'web' && !answered(s, m)).map(m => { const c = by(s.contacts, m.contactId); return c && mail(m.id, c, 'Thanks for getting in touch',
        `Hi ${first(c.name)},\n\nThank you for your message. We would be glad to talk it through.\n\n${freeSlots(s, 3, now).length ? `Would one of these work for a short call?\n${slotText(s, now)}` : 'When would suit you for a short call?'}\n\nIt would also help to know roughly how many people would take part, and what you would like them to be able to do afterwards.${sign(s)}`); }) },
    { id: 'unanswered', group: 'Enquiries', name: 'Unanswered message nudge', when: 'a message has had no reply for a day', then: 'add it to your to-dos', save: 3,
      find: (s, now) => s.messages.filter(m => m.dir === 'in' && !answered(s, m) && diffDays(today(now), m.at.slice(0, 10)) >= 1 && diffDays(today(now), m.at.slice(0, 10)) < 30 && !m.read).map(m => todo(m.id, `Reply to ${who(by(s.contacts, m.contactId))}`, 'inbox')) },
    { id: 'confirm', group: 'Delivery', name: 'Session confirmation', when: 'a session is booked for the next two weeks', then: 'draft a confirmation to the partner', save: 5,
      find: (s, now) => s.sessions.filter(x => sessionStatus(x, now) === 'booked' && between(diffDays(x.date, today(now)), 2, 14)).map(x => { const c = by(s.contacts, x.contactId); return c && mail(x.id, c, `Confirmed: ${x.title}, ${day(x.date)}`,
        `Hi ${first(c.name)},\n\nThis is to confirm ${x.title} on ${day(x.date)}, ${time(x.start)} to ${time(x.end)}, at ${x.place || 'a place to be agreed'}. ${by(s.team, x.teamId).name} will be leading.\n\nPlease let us know about any access needs before the day.${sign(s)}`); }) },
    { id: 'reminder', group: 'Delivery', name: 'Reminder the day before', when: 'a session is tomorrow', then: 'draft a reminder with time and place', save: 4,
      find: (s, now) => s.sessions.filter(x => x.teamId && x.date === addDays(today(now), 1)).map(x => { const c = by(s.contacts, x.contactId); return c && mail(x.id + x.date, c, `Tomorrow: ${x.title}`,
        `Hi ${first(c.name)},\n\nA quick reminder that ${x.title} is tomorrow, ${time(x.start)} to ${time(x.end)}, at ${x.place || 'the usual place'}.\n\nSee you there.${sign(s)}`); }) },
    { id: 'runsheet', group: 'Delivery', name: 'Daily run sheet', when: 'someone has sessions today', then: 'draft them their times and places', save: 8,
      find: (s, now) => s.team.map(t => { const L = s.sessions.filter(x => x.teamId === t.id && x.date === today(now)).sort((a, b) => a.start - b.start); return L.length && mail(t.id + today(now), t, `Your day, ${day(today(now))}`,
        `Morning ${first(t.name)},\n\n${L.map(x => `${time(x.start)} to ${time(x.end)}: ${x.title}, ${x.place || 'place to be agreed'}`).join('\n')}${sign(s)}`); }) },
    { id: 'unstaffed', group: 'Delivery', name: 'Session with nobody on it', when: 'a session within a week has no facilitator', then: 'raise a to-do', save: 5,
      find: (s, now) => s.sessions.filter(x => x.date && !x.teamId && between(diffDays(x.date, today(now)), 0, 7)).map(x => todo(x.id, `Find someone for ${x.title}, ${day(x.date)}`, 'delivery:' + x.date)) },
    { id: 'thanks', group: 'Delivery', name: 'Thank you and feedback request', when: 'a session finished in the last three days', then: 'draft a thank you that asks for feedback', save: 5,
      find: (s, now) => s.sessions.filter(x => sessionStatus(x, now) === 'done' && between(diffDays(today(now), x.date), 1, 3)).map(x => { const c = by(s.contacts, x.contactId); return c && mail(x.id, c, `Thank you: ${x.title}`,
        `Hi ${first(c.name)},\n\nThank you for hosting ${x.title}.${x.attended ? ` ${x.attended} people took part.` : ''}\n\nCould you reply with a score from 1 to 5, and one thing we could do better?${sign(s)}`); }) },
    { id: 'lowscore', group: 'Delivery', name: 'Low score alert', when: 'feedback of 1 or 2 comes in', then: 'raise a to-do to call them', save: 3,
      find: (s) => s.feedback.filter(f => f.score <= 2).map(f => todo(f.id, `Call ${who(by(s.contacts, f.contactId))} about a ${f.score}/5 score`, 'feedback')) },
    { id: 'accepted', group: 'Money', name: 'Invoice on acceptance', when: 'a proposal is accepted', then: 'create the invoice', save: 10,
      find: (s) => s.quotes.filter(q => q.status === 'accepted' && !s.invoices.some(i => i.quoteId === q.id)).map(q => ({ key: q.id, kind: 'invoice', quote: q })) },
    { id: 'duesoon', group: 'Money', name: 'Invoice due soon', when: 'an invoice is due within three days', then: 'draft a friendly heads-up', save: 4,
      find: (s, now) => s.invoices.filter(i => !i.paidAt && between(diffDays(i.due, today(now)), 0, 3)).map(i => chase(s, i, now)) },
    { id: 'overdue7', group: 'Money', name: 'First overdue reminder', when: 'an invoice is 1 to 13 days overdue', then: 'draft a polite reminder', save: 6,
      find: (s, now) => s.invoices.filter(i => between(overdue(i, now), 1, 13)).map(i => chase(s, i, now)) },
    { id: 'overdue14', group: 'Money', name: 'Second overdue reminder', when: 'an invoice is 14 or more days overdue', then: 'draft a firmer reminder', save: 8,
      find: (s, now) => s.invoices.filter(i => overdue(i, now) >= 14).map(i => chase(s, i, now)) },
    { id: 'proposal', group: 'Money', name: 'Proposal follow-up', when: 'a proposal has had no answer for five days', then: 'draft a follow-up', save: 6,
      find: (s, now) => s.quotes.filter(q => q.status === 'sent' && q.sentAt && diffDays(today(now), q.sentAt) >= 5).map(q => { const c = by(s.contacts, q.contactId); return c && mail(q.id, c, `${q.title}: any questions?`,
        `Hi ${first(c.name)},\n\nI wanted to check whether you had any questions about our proposal for ${q.title} (${money(s, total(q))}). We can adjust the dates, group size or content.\n\nWould a short call help?${sign(s)}`); }) },
    { id: 'ending', group: 'Keeping in touch', name: 'Programme ending', when: 'a programme ends within 30 days', then: 'draft a note about what comes next', save: 8,
      find: (s, now) => s.programmes.filter(p => p.end && between(diffDays(p.end, today(now)), 0, 30)).map(p => { const c = by(s.contacts, p.contactId); return c && mail(p.id + p.end, c, `What comes after ${p.name}?`, renewText(s, p, c)); }) },
    { id: 'quiet', group: 'Keeping in touch', name: 'Quiet partner check-in', when: 'a partner has not been in touch for 90 days', then: 'draft a hello', save: 6,
      find: (s, now) => quiet(s, now).map(c => mail(c.id + c.lastContact, c, 'Catching up', quietText(s, c))) },
    { id: 'testimonial', group: 'Keeping in touch', name: 'Ask for a quote', when: 'a partner scores you 5 out of 5', then: 'draft a request to use their words', save: 5,
      find: (s) => s.feedback.filter(f => f.score === 5 && (by(s.contacts, f.contactId) || {}).type === 'partner').map(f => { const c = by(s.contacts, f.contactId); return mail(f.id, c, 'May we quote you?',
        `Hi ${first(c.name)},\n\nThank you for your feedback:\n\n"${f.text}"\n\nWould you be happy for us to use it, with your name and organisation?${sign(s)}`); }) },
    { id: 'checks', group: 'Team and checks', name: 'Check or certificate expiring', when: 'a check runs out within 30 days', then: 'raise a to-do', save: 5,
      find: (s, now) => s.checks.filter(c => diffDays(c.expires, today(now)) <= 30).map(c => { const t = by(s.team, c.teamId), d = diffDays(c.expires, today(now)); return todo(c.id + c.expires, `Renew ${c.name}${t ? ` for ${t.name}` : ''}, ${d < 0 ? 'expired' : 'expires'} ${day(c.expires)}`, 'checks'); }) },
    { id: 'kit', group: 'Team and checks', name: 'Kit check due', when: 'kit is due a check within a week', then: 'raise a to-do', save: 3,
      find: (s, now) => s.kit.filter(k => k.checkDue && diffDays(k.checkDue, today(now)) <= 7).map(k => todo(k.id + k.checkDue, `Check ${k.name} by ${day(k.checkDue)}`, 'kit')) }
  ];

  function answered(s, m) { return s.messages.some(o => o.contactId === m.contactId && o.dir === 'out' && o.at > m.at); }
  function quiet(s, now) { return s.contacts.filter(c => c.type === 'partner' && c.lastContact && diffDays(today(now), c.lastContact) >= 90); }
  const quietText = (s, c) => `Hi ${first(c.name)},\n\nIt has been a while, and I wanted to see how things are at ${c.org || 'your end'}.\n\nWe are planning the next few months of sessions. Is there anything your team or community would find useful?${sign(s)}`;
  const renewText = (s, p, c) => `Hi ${first(c.name)},\n\n${p.name} finishes on ${day(p.end)}. Thank you for making it happen with us.\n\nWould it be useful to talk about a next step for this group, or a new cohort? I can send a short proposal.${sign(s)}`;
  function chase(s, i, now) {
    const c = by(s.contacts, i.contactId), n = overdue(i, now); if (!c) return null;
    const lead = n >= 14 ? `Invoice ${i.no} for ${money(s, i.amount)} is now ${n} days overdue. Could you tell me today when it will be paid, or whether something is holding it up?`
      : n > 0 ? `Invoice ${i.no} for ${money(s, i.amount)} was due on ${day(i.due)}. It may have slipped through, so could you check when it will be paid?`
      : `A heads-up that invoice ${i.no} for ${money(s, i.amount)} is due on ${day(i.due)}. Nothing to do if it is already on its way.`;
    return { ...mail(i.id, c, `Invoice ${i.no}: ${n ? 'overdue' : 'due soon'}`, `Hi ${first(c.name)},\n\n${lead}\n\nIt covers: ${i.title}.${sign(s)}`), invoiceId: i.id };
  }

  /* Triggers people can use in their own automations. */
  const TRIGGERS = {
    session_before: { label: 'days before a session', list: (s, n, now) => s.sessions.filter(x => x.date && diffDays(x.date, today(now)) === n).map(x => ({ key: x.id + x.date, c: by(s.contacts, x.contactId), thing: x.title, date: x.date })) },
    session_after: { label: 'days after a session', list: (s, n, now) => s.sessions.filter(x => x.date && x.teamId && diffDays(today(now), x.date) === n).map(x => ({ key: x.id, c: by(s.contacts, x.contactId), thing: x.title, date: x.date })) },
    invoice_overdue: { label: 'days or more after an invoice was due', list: (s, n, now) => s.invoices.filter(i => !i.paidAt && diffDays(today(now), i.due) >= n).map(i => ({ key: i.id, c: by(s.contacts, i.contactId), thing: `invoice ${i.no}`, date: i.due })) },
    no_contact: { label: 'days or more without contact with a partner', list: (s, n, now) => s.contacts.filter(c => c.type === 'partner' && c.lastContact && diffDays(today(now), c.lastContact) >= n).map(c => ({ key: c.id + c.lastContact, c, thing: c.org || c.name, date: c.lastContact })) },
    programme_ends: { label: 'days or fewer before a programme ends', list: (s, n, now) => s.programmes.filter(p => p.end && between(diffDays(p.end, today(now)), 0, n)).map(p => ({ key: p.id + p.end, c: by(s.contacts, p.contactId), thing: p.name, date: p.end })) }
  };
  const fill = (t, x, s) => t.replace(/\{(name|thing|date|org)\}/g, (_, k) => ({ name: first(x.c && x.c.name), thing: x.thing, date: day(x.date), org: s.settings.org })[k]);
  function allAutos(s) {
    return AUTOS.concat(s.custom.map(a => ({ id: a.id, custom: true, group: 'Your own', name: a.name, save: 5,
      when: `it is ${a.days} ${TRIGGERS[a.trigger].label}`, then: a.action === 'todo' ? 'raise a to-do' : 'draft a message',
      find: (st, now) => TRIGGERS[a.trigger].list(st, +a.days, now).map(x => a.action === 'todo' ? todo(x.key, fill(a.text, x, st), 'home') : x.c && mail(x.key, x.c, fill(a.subject || a.name, x, st), fill(a.text, x, st))) })));
  }
  const isOn = (s, id) => s.autos[id] !== false;

  /* Runs everything that is switched on. Returns how many things were done. */
  function runAutomations(s, now) {
    let count = 0; const at = stamp(now);
    for (const a of allAutos(s)) {
      if (!isOn(s, a.id)) continue;
      for (const r of a.find(s, now)) {
        if (!r) continue; const key = a.id + ':' + r.key; if (s.fired[key]) continue;
        s.fired[key] = today(now); count++;
        let what;
        if (r.kind === 'draft') { addDraft(s, r, a.id, now); const to = by(s.contacts, r.contactId) || by(s.team, r.teamId); what = `Drafted "${r.subject}" to ${to.name}`; }
        else if (r.kind === 'todo') { s.todos.push({ id: uid('d'), text: r.text, route: r.route, done: false, at, autoId: a.id }); what = `To-do: ${r.text}`; }
        else { const i = invoiceFrom(s, r.quote, now); what = `Created invoice ${i.no} for ${money(s, i.amount)}`; }
        s.runs.unshift({ id: uid('r'), autoId: a.id, name: a.name, at, what, save: a.save });
      }
    }
    s.runs = s.runs.slice(0, 500);
    return count;
  }
  const stamp = now => { const d = now || new Date(); return `${iso(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  function addDraft(s, r, autoId, now) {
    const d = { id: uid('o'), contactId: r.contactId || '', teamId: r.teamId || '', invoiceId: r.invoiceId || '', subject: r.subject, body: r.body, at: stamp(now), status: 'draft', autoId: autoId || '' };
    s.outbox.unshift(d); return d;
  }
  function invoiceFrom(s, q, now) {
    const T = today(now), i = { id: uid('i'), no: nextNo(s.invoices, '', 1000), contactId: q.contactId, title: q.title, amount: total(q), issued: T, due: addDays(T, +s.settings.terms || 30), paidAt: '', chases: [], quoteId: q.id };
    s.invoices.unshift(i); return i;
  }
  function markSent(s, d, now) {
    const T = today(now); d.status = 'sent'; d.sentAt = stamp(now);
    const c = by(s.contacts, d.contactId);
    if (c) { c.lastContact = T; s.messages.push({ id: uid('m'), contactId: c.id, dir: 'out', channel: 'email', text: `${d.subject}\n\n${d.body}`, at: stamp(now), read: true });
      s.messages.forEach(m => { if (m.contactId === c.id) m.read = true; }); }
    const i = by(s.invoices, d.invoiceId); if (i) i.chases.push(T);
  }

  function opportunities(s, now) {
    const T = today(now), out = [], add = o => { if (!s.dismissed[o.key]) out.push(o); };
    s.programmes.forEach(p => { const n = p.end ? diffDays(p.end, T) : 999, c = by(s.contacts, p.contactId);
      if (c && between(n, 0, 45) && !s.quotes.some(q => q.contactId === c.id && ['sent', 'draft'].includes(q.status)))
        add({ key: 'end:' + p.id, type: 'Programme ending', c, value: +p.value, why: `${p.name} ends in ${plural(n, 'day')} and there is no proposal for what comes next.`, title: `${p.name}, next cohort`, subject: `What comes after ${p.name}?`, body: renewText(s, p, c) }); });
    quiet(s, now).forEach(c => { const last = s.invoices.filter(i => i.contactId === c.id).sort((a, b) => b.issued.localeCompare(a.issued))[0];
      add({ key: 'quiet:' + c.id + c.lastContact, type: 'Gone quiet', c, value: last ? +last.amount : 0, why: `No contact for ${diffDays(T, c.lastContact)} days.${last ? ` Last bought: ${last.title}.` : ''}`, title: last ? last.title : 'New programme', subject: 'Catching up', body: quietText(s, c) }); });
    s.quotes.filter(q => q.status === 'sent' && q.sentAt && diffDays(T, q.sentAt) >= 5).forEach(q => { const c = by(s.contacts, q.contactId);
      if (c) add({ key: 'quote:' + q.id, type: 'Proposal waiting', c, value: total(q), quoteId: q.id, why: `${q.title} was sent ${plural(diffDays(T, q.sentAt), 'day')} ago with no answer.`, title: q.title, subject: `${q.title}: any questions?`, body: `Hi ${first(c.name)},\n\nI wanted to check whether you had any questions about our proposal for ${q.title}. We can adjust the dates, group size or content.\n\nWould a short call help?${sign(s)}` }); });
    s.feedback.filter(f => f.score === 5).forEach(f => { const c = by(s.contacts, f.contactId);
      if (c && c.type === 'partner' && !s.quotes.some(q => q.contactId === c.id && q.status === 'sent')) add({ key: 'happy:' + f.id, type: 'Happy partner', c, value: 0, why: `Scored you 5 out of 5: "${f.text}"`, title: 'Follow-on programme', subject: 'Who else should we meet?', body: `Hi ${first(c.name)},\n\nWe are so pleased the session worked well for you. Is there another team or organisation you think would find it useful? An introduction would mean a lot.${sign(s)}` }); });
    return out.sort((a, b) => b.value - a.value);
  }

  function tidy(s) {
    const out = [], seen = {};
    s.contacts.forEach(c => { const keys = [c.email && 'e' + c.email.toLowerCase().trim(), 'n' + (c.name + '|' + c.org).toLowerCase().trim()].filter(Boolean);
      const hit = keys.map(k => seen[k]).find(Boolean);
      if (hit) out.push({ type: 'duplicate', a: hit, b: c, text: `${who(c)} is in here twice.` }); else keys.forEach(k => { seen[k] = c; }); });
    s.contacts.filter(c => !c.email && !c.phone).forEach(c => out.push({ type: 'contact', id: c.id, text: `${who(c)} has no email or phone.` }));
    s.sessions.filter(x => x.date && !x.place).forEach(x => out.push({ type: 'session', id: x.id, text: `${x.title} on ${day(x.date)} has no place.` }));
    s.sessions.filter(x => x.date && x.date < today() && x.teamId && x.attended == null).forEach(x => out.push({ type: 'session', id: x.id, text: `${x.title} on ${day(x.date)} has no attendance.` }));
    s.sessions.forEach((x, n) => s.sessions.slice(n + 1).forEach(y => { if (x.date && x.date >= today() && x.date === y.date && x.teamId && x.teamId === y.teamId && x.start < y.end && y.start < x.end)
      out.push({ type: 'session', id: y.id, text: `${by(s.team, x.teamId).name} is double-booked on ${day(x.date)}: ${x.title} and ${y.title}.` }); }));
    return out;
  }
  function merge(s, keepId, dropId) {
    const a = by(s.contacts, keepId), b = by(s.contacts, dropId); if (!a || !b || a === b) return;
    ['email', 'phone', 'org', 'stage'].forEach(k => { if (!a[k]) a[k] = b[k]; });
    if (b.note && b.note !== a.note) a.note = [a.note, b.note].filter(Boolean).join('\n');
    if ((b.lastContact || '') > (a.lastContact || '')) a.lastContact = b.lastContact;
    ['programmes', 'sessions', 'messages', 'outbox', 'quotes', 'invoices', 'feedback'].forEach(k => s[k].forEach(x => { if (x.contactId === dropId) x.contactId = keepId; }));
    s.contacts = s.contacts.filter(c => c.id !== dropId);
  }
  function margin(s, p) {
    const days = s.sessions.filter(x => x.programmeId === p.id && x.date && x.teamId).reduce((t, x) => { const m = by(s.team, x.teamId); return t + (m ? (x.end - x.start) / 420 * +m.dayRate : 0); }, 0);
    const cost = Math.round(days + +(p.costs || 0)), left = +p.value - cost;
    return { staff: Math.round(days), cost, left, pct: +p.value ? Math.round(left / p.value * 100) : 0 };
  }

  /* Ask: matches plain sentences to things Steward can do. Anything that changes data returns a plan first. */
  const words = t => t.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w.length > 2 && !['the', 'and', 'for', 'automation', 'automations', 'turn', 'off', 'request', 'requests'].includes(w)).map(w => w.replace(/s$/, ''));
  function matchAuto(s, text) {
    const w = words(text); let best = null, score = 0;
    allAutos(s).forEach(a => { const hay = words(a.name + ' ' + a.when + ' ' + a.then), name = words(a.name); const n = w.reduce((t, x) => t + (name.includes(x) ? 2 : hay.includes(x) ? 1 : 0), 0); if (n > score) { score = n; best = a; } });
    return best;
  }
  function matchContact(s, text) {
    const t = ' ' + text.toLowerCase() + ' ';
    return s.contacts.find(c => c.org && c.type === 'partner' && t.includes(c.org.toLowerCase())) || s.contacts.find(c => t.includes(c.name.toLowerCase())) ||
      s.contacts.find(c => new RegExp(`\\b${first(c.name).toLowerCase().replace(/[^a-z]/g, '')}\\b`).test(t) && first(c.name).length > 2);
  }
  function whenIn(t, now) {
    const T = today(now); if (/tomorrow/.test(t)) return addDays(T, 1); if (/today|tonight/.test(t)) return T;
    const i = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'].findIndex(d => t.includes(d));
    return i < 0 ? '' : addDays(T, ((i - g.Data.weekday(T) + 7) % 7) || 7);
  }
  function ask(s, text, now) {
    const t = text.toLowerCase().trim(), T = today(now), say = (msg, rows = [], route) => ({ text: msg, rows, route }), plan = (msg, steps, run) => ({ text: msg, steps, run });
    let m;
    if ((m = t.match(/\b(?:turn|switch) (on|off)\b(.*)/)) || (m = t.match(/\b(?:turn|switch) (.*) (on|off)\b/)) || (m = t.match(/\b(pause|stop|resume|start) (.*)/))) {
      const on = m.includes('on') || /^(resume|start)$/.test(m[1]), rest = [m[1], m[2]].find(x => !/^(on|off|pause|stop|resume|start)$/.test(x)) || '';
      if (/\b(all|everything|every)\b/.test(rest)) return plan(`I will turn every automation ${on ? 'on' : 'off'}.`, [`${plural(allAutos(s).length, 'automation')} turned ${on ? 'on' : 'off'}`], () => { allAutos(s).forEach(a => { s.autos[a.id] = on; }); return 'Done.'; });
      const a = matchAuto(s, rest);
      if (a) return plan(`I will turn ${on ? 'on' : 'off'} "${a.name}".`, [`When ${a.when}, ${a.then}: ${on ? 'on' : 'off'}`], () => { s.autos[a.id] = on; return `Done. "${a.name}" is ${on ? 'on' : 'off'}.`; });
      return say('I could not tell which automation you mean. They are all listed on the Automations page.', [], 'automations');
    }
    if (/(remind|chase|nudge)/.test(t) && !/\bwhen\b/.test(t)) {
      m = t.match(/(\d+)\s*day/); const n = m ? +m[1] : 1, c = matchContact(s, t), L = s.invoices.filter(i => overdue(i, now) >= n && (!c || i.contactId === c.id) && by(s.contacts, i.contactId));
      if (!L.length) return say(`Nobody${c ? ' there' : ''} is ${n} or more days overdue.`);
      return plan(`I read that as ${n} or more days overdue. I will draft ${plural(L.length, 'reminder')} for you to check and send.`, L.map(i => `${who(by(s.contacts, i.contactId))}: invoice ${i.no}, ${money(s, i.amount)}, ${plural(overdue(i, now), 'day')} overdue`),
        () => { L.forEach(i => { s.outbox = s.outbox.filter(d => !(d.status === 'draft' && d.invoiceId === i.id)); addDraft(s, chase(s, i, now), '', now); }); return `Done. ${plural(L.length, 'reminder')} waiting in Outbox, ${money(s, L.reduce((a, i) => a + +i.amount, 0))} in total.`; });
    }
    if ((m = t.match(/\b(invoice|proposal|quote)\b/)) && /\b(create|make|raise|new|write|draft|send)\b/.test(t)) {
      const c = matchContact(s, t), am = text.replace(/,(?=\d{3})/g, '').match(/[£$€]\s?(\d+(?:\.\d+)?)/) || text.replace(/,(?=\d{3})/g, '').match(/\b(\d{2,7}(?:\.\d+)?)\b/), kind = m[1] === 'invoice' ? 'invoice' : 'proposal';
      if (!c || !am) return say(`Tell me who it is for and how much, for example: "${kind === 'invoice' ? 'Create an invoice' : 'Make a proposal'} for ${s.contacts[0] ? s.contacts[0].org || s.contacts[0].name : 'Acme'} for ${s.settings.currency}500 for a workshop".`);
      const tail = text.match(/\bfor (?!.*\bfor )(.+)$/i), title = tail && !/^[£$€\d]/.test(tail[1].trim()) && !matchContact({ contacts: [c] }, tail[1]) ? tail[1].trim().replace(/[.]$/, '') : 'Programme delivery', amt = +am[1];
      return plan(`I will create ${kind === 'invoice' ? 'an invoice' : 'a draft proposal'}.`, [who(c), title, money(s, amt)], () => {
        const q = { id: uid('q'), no: nextNo(s.quotes, 'P-', 0), contactId: c.id, title, lines: [{ d: title, q: 1, p: amt }], status: 'draft', sentAt: '' };
        if (kind === 'proposal') { s.quotes.unshift(q); return `Done. Proposal ${q.no} is in Proposals.`; }
        const i = invoiceFrom(s, q, now); delete i.quoteId; return `Done. Invoice ${i.no} is in Invoices, due ${day(i.due)}.`; });
    }
    if (/(describe|new|build|create|make).*automation|\bwhen(ever)?\b.*\b(then|draft|remind|send|tell)\b/.test(t)) {
      const n = +(t.match(/(\d+)\s*day/) || [])[1] || 0, trig = /overdue|invoice|paid/.test(t) ? 'invoice_overdue' : /quiet|contact|heard/.test(t) ? 'no_contact' : /programme|ends/.test(t) ? 'programme_ends' : /after/.test(t) ? 'session_after' : 'session_before';
      return { ...say('I have started it for you. Check the details, then save.'), build: { trigger: trig, days: n || ({ no_contact: 60, programme_ends: 21 })[trig] || 3, action: /to.?do|remind me|tell me/.test(t) ? 'todo' : 'draft' } };
    }
    if (/ow(e|es|ed|ing)\b|overdue|unpaid/.test(t)) { const L = s.invoices.filter(i => !i.paidAt).sort((a, b) => a.due.localeCompare(b.due)); return say(L.length ? `${money(s, owed(s))} is owed to you across ${plural(L.length, 'invoice')}.` : 'Nobody owes you anything.', L.map(i => [`${i.no}, ${who(by(s.contacts, i.contactId))}`, `${money(s, i.amount)}${overdue(i, now) ? `, ${overdue(i, now)} days late` : ''}`]), 'invoices'); }
    if (/\b(free|available|slot|slots)\b/.test(t)) { const d = whenIn(t, now); if (d) { const L = s.team.filter(p => !s.sessions.some(x => x.teamId === p.id && x.date === d)); return say(L.length ? `Free all day on ${day(d)}:` : `Everyone has something on ${day(d)}.`, L.map(p => [p.name, p.role]), 'delivery:' + d); }
      return say('Next free two-hour slots:', freeSlots(s, 5, now).map(x => [`${day(x.date)}, ${time(x.start)}`, by(s.team, x.teamId).name])); }
    if (/this week|next 7/.test(t) || whenIn(t, now)) { const d = whenIn(t, now), L = s.sessions.filter(x => d ? x.date === d : x.date >= T && x.date <= addDays(T, 6)).sort((a, b) => (a.date + pad(a.start)).localeCompare(b.date + pad(b.start)) || a.start - b.start);
      return say(L.length ? `${plural(L.length, 'session')} ${d ? 'on ' + day(d) : 'in the next seven days'}.` : `Nothing booked ${d ? 'on ' + day(d) : 'in the next seven days'}.`, L.map(x => [x.title, `${d ? '' : day(x.date) + ', '}${time(x.start)}, ${(by(s.team, x.teamId) || { name: 'nobody yet' }).name}`]), d ? 'delivery:' + d : 'schedule'); }
    if (/opportunit|missed|renew|quiet/.test(t)) { const L = opportunities(s, now); return say(L.length ? `${plural(L.length, 'opportunity').replace('opportunitys', 'opportunities')} worth ${money(s, L.reduce((a, o) => a + o.value, 0))} if everyone says yes.` : 'Nothing is waiting right now.', L.slice(0, 6).map(o => [who(o.c), o.type]), 'opportunities'); }
    if (/dbs|certificate|expir|checks?\b|safeguard/.test(t)) { const L = s.checks.filter(c => diffDays(c.expires, T) <= 60).sort((a, b) => a.expires.localeCompare(b.expires)); return say(L.length ? 'Running out within 60 days:' : 'Nothing runs out in the next 60 days.', L.map(c => [`${c.name}${c.teamId && by(s.team, c.teamId) ? ', ' + by(s.team, c.teamId).name : ''}`, day(c.expires)]), 'checks'); }
    if (/margin|profit/.test(t)) return say('What is left after facilitator time and other costs:', s.programmes.map(p => { const r = margin(s, p); return [p.name, `${money(s, r.left)} (${r.pct}%)`]; }), 'margin');
    if (/run log|what.*(done|did)/.test(t)) return say(s.runs.length ? 'Latest things done for you:' : 'Nothing has run yet.', s.runs.slice(0, 6).map(r => [r.what, r.at.slice(11)]), 'automations');
    const c = matchContact(s, t.replace(/^(find|show|open|who is)\s+/, ''));
    if (c) return { ...say(`${who(c)}${c.email ? `, ${c.email}` : ''}.`, [['Last contact', day(c.lastContact)], ['Owes', money(s, s.invoices.filter(i => !i.paidAt && i.contactId === c.id).reduce((a, i) => a + +i.amount, 0))]]), contactId: c.id };
    return say('I did not understand that. Try one of the suggestions, or start with "turn off", "remind everyone", "who owes", "create an invoice" or a name.');
  }
  g.Engine = { AUTOS, TRIGGERS, allAutos, isOn, runAutomations, addDraft, markSent, invoiceFrom, opportunities, tidy, merge, margin, ask, freeSlots, sessionStatus, overdue, owed, total, nextNo, money, day, time, who, first, plural, by, today, mins, stamp, chase, answered };
})(globalThis);
