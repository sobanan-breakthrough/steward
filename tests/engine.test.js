const test = require('node:test'), assert = require('node:assert');
require('../data.js'); require('../engine.js');
const { Data, Engine: E } = globalThis;
const now = new Date(2027, 0, 13, 12, 30), fresh = () => Data.demo(now);

test('automations run once and only once', () => {
  const s = fresh(); assert.ok(E.runAutomations(s, now) > 10); assert.equal(E.runAutomations(s, now), 0);
  for (const a of E.AUTOS) assert.ok(s.runs.some(r => r.autoId === a.id), a.id + ' never ran on demo data');
});
test('switched-off automations do nothing', () => {
  const s = fresh(); E.allAutos(s).forEach(a => { s.autos[a.id] = false; }); assert.equal(E.runAutomations(s, now), 0);
});
test('accepted proposal makes one invoice', () => {
  const s = fresh(), n = s.invoices.length; E.runAutomations(s, now); E.runAutomations(s, now);
  assert.equal(s.invoices.length, n + 1); assert.equal(s.invoices[0].amount, 1450); assert.equal(s.invoices[0].no, '1046');
});
test('empty workspace is safe', () => {
  const s = Data.blank(); assert.equal(E.runAutomations(s, now), 0); assert.deepEqual(E.opportunities(s, now), []); assert.deepEqual(E.tidy(s), []);
  for (const q of ['who owes me money?', 'who is free tomorrow', "what's on today?", 'create an invoice', 'hello', 'margins']) assert.ok(E.ask(s, q, now).text);
});
test('ask changes nothing until confirmed', () => {
  const s = fresh(), before = JSON.stringify(s);
  const r = E.ask(s, 'Send a reminder to everyone over 14 days', now); assert.equal(r.steps.length, 1); assert.equal(JSON.stringify(s), before);
  r.run(); assert.equal(s.outbox.length, 1); assert.match(s.outbox[0].body, /1043/);
});
test('ask toggles, invoices and builds', () => {
  const s = fresh();
  E.ask(s, 'Turn off feedback requests', now).run(); assert.equal(s.autos.thanks, false);
  E.ask(s, 'turn the daily run sheet off', now).run(); assert.equal(s.autos.runsheet, false);
  E.ask(s, 'Turn on the daily run sheet', now).run(); assert.equal(s.autos.runsheet, true);
  E.ask(s, 'Create an invoice for Peak Digital for £1,250 for a managers workshop', now).run();
  assert.equal(s.invoices[0].amount, 1250); assert.equal(s.invoices[0].title, 'a managers workshop'); assert.equal(s.invoices[0].contactId, 'p7');
  assert.equal(E.ask(s, 'When an invoice is 21 days overdue then remind me', now).build.days, 21);
  assert.equal(E.ask(s, "What's on tomorrow?", now).rows.length, 2);
  assert.match(E.ask(s, 'Who owes us money?', now).text, /£13,480|£14,730/);
});
test('merge moves records and removes the copy', () => {
  const s = fresh(), d = E.tidy(s).find(x => x.type === 'duplicate'); s.invoices[0].contactId = d.b.id;
  E.merge(s, d.a.id, d.b.id); assert.equal(s.invoices[0].contactId, d.a.id); assert.ok(!E.tidy(s).some(x => x.type === 'duplicate')); assert.equal(d.a.phone, '01632 960101');
});
test('sent mail counts as contact and a chase', () => {
  const s = fresh(); E.runAutomations(s, now); const d = s.outbox.find(x => x.invoiceId); E.markSent(s, d, now);
  assert.equal(E.by(s.invoices, d.invoiceId).chases.length, 1); assert.equal(E.by(s.contacts, d.contactId).lastContact, '2027-01-13');
});
test('custom automation fills its placeholders', () => {
  const s = fresh(); E.AUTOS.forEach(a => { s.autos[a.id] = false; });
  s.custom.push({ id: 'x1', name: 'Hello', trigger: 'session_before', days: 1, action: 'draft', subject: 'About {thing}', text: 'Hi {name}, {date}' });
  assert.equal(E.runAutomations(s, now), 2); assert.ok(!/[{}]/.test(s.outbox[0].subject + s.outbox[0].body));
});
