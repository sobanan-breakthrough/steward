/* Date helpers and the made-up demo data. Every person and organisation here is fictional. */
(function (g) {
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
  const diffDays = (a, b) => Math.round((parse(a) - parse(b)) / 864e5);
  const weekday = s => parse(s).getDay();
  /* Moves weekend dates to the following Monday. */
  const workday = s => { while ([0, 6].includes(weekday(s))) s = addDays(s, 1); return s; };
  let n = 0;
  const uid = p => `${p}_${Date.now().toString(36)}${(n++).toString(36)}${Math.random().toString(36).slice(2, 5)}`;

  const blank = () => ({
    v: 1,
    settings: { org: 'Your organisation', you: '', email: '', currency: '£', terms: 30, demo: false },
    contacts: [], programmes: [], sessions: [], team: [], messages: [], outbox: [], todos: [],
    quotes: [], invoices: [], feedback: [], kit: [], checks: [],
    autos: {}, custom: [], fired: {}, runs: [], dismissed: {}
  });

  function demo(now = new Date()) {
    const T = iso(now), at = (days, h = 9, m = 0) => `${addDays(T, days)}T${pad(h)}:${pad(m)}`;
    const s = blank();
    s.settings = { org: 'Brightpath Community', you: 'Sam', email: 'hello@brightpath.example', currency: '£', terms: 30, demo: true };
    const c = (id, type, name, org, extra = {}) => s.contacts.push({
      id, type, name, org, email: name.toLowerCase().replace(/[^a-z]+/g, '.') + '@' + (type === 'partner' ? org.toLowerCase().replace(/[^a-z]+/g, '') : 'mail') + '.example',
      phone: '', note: '', lastContact: addDays(T, -12), ...extra });
    c('p1', 'partner', 'Helen Marsh', 'Northgate Council', { note: 'Prefers email. Budget year ends in March.' });
    c('p2', 'partner', 'Dev Anand', 'Orchard Housing', { lastContact: addDays(T, -4) });
    c('p3', 'partner', 'Ruth Okafor', 'Millbrook College', { lastContact: addDays(T, -2) });
    c('p4', 'partner', 'Tomasz Zielny', 'Harbour Works', { lastContact: addDays(T, -118), note: 'Hired two associates last year.' });
    c('p5', 'partner', 'Grace Liddell', 'The Fenwick Trust', { lastContact: addDays(T, -104) });
    c('p6', 'partner', 'Omar Siddiq', 'Castle Street Library', { lastContact: T });
    c('p7', 'partner', 'Lena Voss', 'Peak Digital', { lastContact: T });
    c('p8', 'partner', 'Helen Marsh', 'Northgate Council', { email: 'helen.marsh@northgatecouncil.example', phone: '01632 960101', note: 'Added from the web form.' });
    c('a1', 'associate', 'Aisha Rahman', 'AI Foundations', { stage: 'On programme' });
    c('a2', 'associate', 'Jordan Pike', 'AI Foundations', { stage: 'On programme' });
    c('a3', 'associate', 'Mei Tanaka', 'Digital Confidence', { stage: 'On programme' });
    c('a4', 'associate', 'Callum Byrne', 'Digital Confidence', { stage: 'Completed' });
    c('a5', 'associate', 'Nadia Hussain', 'Data Bootcamp', { stage: 'In work' });
    c('a6', 'associate', 'Leon Grant', 'Data Bootcamp', { stage: 'In work', email: '' });

    s.team = [
      { id: 't1', name: 'Priya Nair', role: 'Lead facilitator', dayRate: 260, email: 'priya@brightpath.example', skills: 'AI, data' },
      { id: 't2', name: 'Marcus Bell', role: 'Facilitator', dayRate: 220, email: 'marcus@brightpath.example', skills: 'Digital skills' },
      { id: 't3', name: 'Ify Eze', role: 'Employment coach', dayRate: 230, email: 'ify@brightpath.example', skills: 'Coaching, employers' },
      { id: 't4', name: 'Rob Tanner', role: 'Associate trainer', dayRate: 200, email: 'rob@brightpath.example', skills: 'Digital skills' }
    ];
    s.programmes = [
      { id: 'g1', name: 'AI Foundations', contactId: 'p1', start: addDays(T, -40), end: addDays(T, 24), value: 14500, costs: 2100 },
      { id: 'g2', name: 'Digital Confidence', contactId: 'p2', start: addDays(T, -25), end: addDays(T, 60), value: 8200, costs: 1450 },
      { id: 'g3', name: 'Data Bootcamp', contactId: 'p3', start: addDays(T, -70), end: addDays(T, 12), value: 11800, costs: 3900 },
      { id: 'g4', name: 'Employer Workshops', contactId: 'p7', start: addDays(T, -15), end: addDays(T, 90), value: 4600, costs: 380 }
    ];
    const ses = (title, g, date, a, b, team, place, extra = {}) => s.sessions.push({ id: uid('s'), title, programmeId: g,
      contactId: s.programmes.find(p => p.id === g).contactId, date, start: a * 60, end: b * 60, teamId: team, place, expected: 12, attended: null, ...extra });
    ses('Prompting basics', 'g1', T, 9, 11, 't1', 'Northgate Hub');
    ses('AI ethics workshop', 'g1', T, 12, 14.5, 't1', 'Northgate Hub');
    ses('1:1 progress reviews', 'g1', T, 15.5, 17, 't1', 'Online');
    ses('Getting online safely', 'g2', T, 9.5, 12, 't2', 'Orchard Community Room');
    ses('Email and calendars', 'g2', T, 13, 15.5, 't2', 'Orchard Community Room');
    ses('CV and LinkedIn clinic', 'g3', T, 10, 13, 't3', 'Millbrook College');
    ses('Employer panel', 'g4', T, 14, 16, 't3', 'Peak Digital office');
    ses('Spreadsheets lab', 'g3', T, 9, 12.5, 't4', 'Millbrook College');
    ses('Portfolio drop-in', 'g3', T, 14.5, 17, 't4', 'Millbrook College');
    const wd = k => workday(addDays(T, k));
    ses('Building your first assistant', 'g1', addDays(T, 1), 10, 13, 't1', 'Northgate Hub');
    ses('Video calls with confidence', 'g2', addDays(T, 1), 10, 12, 't2', 'Orchard Community Room');
    ses('Interview practice', 'g3', addDays(T, 2), 13, 16, '', 'Millbrook College');
    ses('AI for hiring managers', 'g4', wd(4), 9.5, 12, 't3', 'Peak Digital office');
    ses('Data storytelling', 'g3', wd(5), 10, 15, 't4', 'Millbrook College');
    ses('Online banking and forms', 'g2', wd(6), 10, 12, 't2', 'Orchard Community Room');
    ses('Taster session', 'g4', '', 10, 12, '', 'To be agreed');
    ses('Celebration event', 'g3', '', 14, 17, '', 'Millbrook College');
    [[-1, 'What AI can and cannot do', 'g1', 't1', 11], [-2, 'Files and folders', 'g2', 't2', 9], [-3, 'Python warm-up', 'g3', 't4', 12],
     [-6, 'Employer breakfast', 'g4', 't3', 18], [-9, 'Welcome day', 'g1', 't1', 12], [-13, 'Charts that make sense', 'g3', 't4', 10], [-16, 'Phones and apps', 'g2', 't2', 11], [-23, 'Meet your cohort', 'g3', 't3', 12]
    ].forEach(([d, t, g, tm, n]) => ses(t, g, addDays(T, d), 10, 13, tm, 'On site', { attended: n }));

    const q = (id, no, contactId, title, amount, status, sent) => s.quotes.push({ id, no, contactId, title, lines: [{ d: title, q: 1, p: amount }], status, sentAt: sent == null ? '' : addDays(T, sent) });
    q('q1', 'P-031', 'p2', 'Digital Confidence, second cohort', 8400, 'sent', -8);
    q('q2', 'P-032', 'p6', 'Six library drop-in sessions', 2700, 'sent', -2);
    q('q3', 'P-033', 'p7', 'AI for managers, half day', 1450, 'accepted', -6);
    q('q4', 'P-030', 'p5', 'Community leaders programme', 6200, 'declined', -40);
    q('q5', 'P-034', 'p3', 'Summer bootcamp', 12500, 'draft', null);
    const inv = (no, contactId, title, amount, issued, due, paid) => s.invoices.push({ id: uid('i'), no, contactId, title, amount, issued: addDays(T, issued), due: addDays(T, due), paidAt: paid == null ? '' : addDays(T, paid), chases: [] });
    inv('1041', 'p3', 'Data Bootcamp, part 1', 5900, -65, -35, -38);
    inv('1042', 'p1', 'AI Foundations, part 1', 7250, -38, -8, null);
    inv('1043', 'p4', 'Employer workshop', 1180, -46, -16, null);
    inv('1044', 'p2', 'Digital Confidence, part 1', 4100, -27, 3, null);
    inv('1045', 'p7', 'Employer breakfast', 950, -6, 24, null);
    inv('1040', 'p5', 'Leadership day', 1600, -98, -68, -70);
    inv('1039', 'p2', 'Digital skills pilot', 3200, -128, -98, -95);
    inv('1038', 'p1', 'Discovery workshops', 2400, -160, -130, -133);

    const msg = (contactId, dir, channel, text, when, read = true) => s.messages.push({ id: uid('m'), contactId, dir, channel, text, at: when, read });
    msg('p6', 'in', 'web', 'Hi, we have a room free on weekday mornings and would love some digital drop-ins for our regulars. Could we talk about dates?', at(0, 7, 12), false);
    msg('p7', 'in', 'email', 'The breakfast went really well, thank you. Could you send over some dates for a half day with our managers?', at(-1, 16, 40), false);
    msg('p2', 'in', 'call', 'Voicemail: Dev is asking whether the second cohort could start a week later.', at(-1, 11, 5), false);
    msg('p3', 'in', 'email', 'Room 2.14 is confirmed for the interview practice.', at(-2, 10, 20));
    msg('p3', 'out', 'email', 'Perfect, thank you Ruth. We will bring the laptops.', at(-2, 10, 48));
    msg('a1', 'in', 'text', 'Running ten minutes late today, sorry!', at(0, 8, 20), false);
    msg('p1', 'out', 'email', 'Attendance for the first four weeks is attached.', at(-12, 14, 0));

    const fb = (who, org, score, text, d) => s.feedback.push({ id: uid('f'), contactId: who, programmeId: org, score, text, at: addDays(T, d) });
    fb('p7', 'g4', 5, 'Practical, warm and well paced. Our managers are still talking about it.', -5);
    fb('a3', 'g2', 5, 'I sent my first email with an attachment. Small thing, big day.', -2);
    fb('a2', 'g1', 4, 'Good pace. More time on the exercises would be useful.', -1);
    fb('a5', 'g3', 5, 'The portfolio project is what got me the interview.', -13);
    fb('a4', 'g2', 2, 'The room was too noisy to follow the second half.', -2);

    s.kit = [
      { id: uid('k'), name: 'Laptop set A (12)', holder: 't1', condition: 'Ready', checkDue: addDays(T, 40) },
      { id: uid('k'), name: 'Laptop set B (10)', holder: 't4', condition: '2 need repair', checkDue: addDays(T, 5) },
      { id: uid('k'), name: 'Projector', holder: 't2', condition: 'Ready', checkDue: addDays(T, 120) },
      { id: uid('k'), name: 'Mobile Wi-Fi router', holder: 't3', condition: 'Ready', checkDue: addDays(T, 75) }
    ];
    const ck = (name, teamId, exp) => s.checks.push({ id: uid('c'), name, teamId, expires: addDays(T, exp) });
    ck('Enhanced DBS', 't1', 210); ck('Enhanced DBS', 't2', 19); ck('Safeguarding training', 't3', 6); ck('Enhanced DBS', 't4', 330);
    ck('Safeguarding training', 't4', -3); ck('Public liability insurance', '', 48); ck('Data protection registration', '', 95);
    return s;
  }
  g.Data = { iso, parse, addDays, diffDays, weekday, workday, uid, blank, demo, pad };
})(globalThis);
