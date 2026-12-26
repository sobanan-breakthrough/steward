# Steward

One dashboard for organisations that run programmes: sessions, partners, associates, proposals, invoices and the follow-ups that slip through.

**Try it:** https://sobanan-breakthrough.github.io/steward/

It opens with a made-up organisation. Press **Start with my own** to clear it and add yours.

## What it does

- **Delivery board:** drag sessions between people and times, and find free slots
- **Automations:** 18 built in, such as enquiry replies, session reminders, overdue invoices and expiring DBS checks, plus your own
- **Ask:** type "remind everyone over 14 days" or "who's free tomorrow?". It shows its plan before changing anything
- **Opportunities:** programmes ending, proposals with no answer and partners gone quiet, each with a suggested message
- **Money:** proposals that become invoices, reminders and margin for each programme
- **The rest:** inbox, feedback, printable partner page, team, kit, checks, reports and a duplicate finder

## Good to know

- Your data stays in your own browser. It isn't shared between people or devices. Use **Setup** to download a backup and restore it elsewhere.
- Steward never sends messages. Automations write drafts, and you send them from your own email app.
- Automations run while the page is open.
- Ask matches set phrases. It isn't connected to an AI service.
- It has no login, so avoid keeping sensitive notes about people in it.

## Run your own copy

No build step and no dependencies. Fork this repository and turn on GitHub Pages, or download it and open `index.html`.

- `data.js`: demo data and dates
- `engine.js`: automations, opportunities, tidy-ups and Ask
- `app.js`, `styles.css`: the interface
- `node --test tests/` runs the tests

Inspired by a reel from [@tomxsystems](https://www.instagram.com/reel/DhF5YxjNjB5/). All code, names and data here are original.
