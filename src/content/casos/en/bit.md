---
titulo: 'Bit: a live personal project, built and run solo'
resumo: 'How Bit works: gateway, NestJS API, RabbitMQ queues, MongoDB, an immutable ledger and 1,000+ active users.'
capitulo: bit
ficha:
  - rotulo: Role
    valor: Creator and sole developer
  - rotulo: Period
    valor: 2022 – present
  - rotulo: Runs on
    valor: WhatsApp, Discord and the web
  - rotulo: Stack
    valor: NestJS, RabbitMQ, MongoDB, Angular, Ionic
  - rotulo: On GitHub
    valor: diegofemello/bit
    href: https://github.com/diegofemello/bit
---

Bit is a community that lives in WhatsApp groups and continues on a website. It started in 2022 as a bot, got the website in 2024 and now runs on Discord too. Members collect cards and items, complete missions, join raids, bid in auctions and play dozens of minigames. The currency, ₿BC, and the inventory are the same in the group and on the site.

It is a personal project, outside my work at Firjan, that I built and run on my own. It started out written by hand, one command at a time; AI agents came later, once the project was already large, and the [harness](/en/harness) page explains how. The code is private. This page covers the problem, the architecture, the decisions and the numbers.

## The problem

In Bit, an item is worth currency and the currency buys things. So every command that pays, charges or trades changes someone's balance, at the same time in dozens of groups and on the site. Messages arrive whenever members send them, including in the middle of a deploy. A double click must not pay twice, and a crash halfway through must not wipe out what was already paid.

## Architecture

<figure>
  <a href="/diagramas/bit-arquitetura-en.svg">
    <img src="/diagramas/bit-arquitetura-en.svg" width="880" height="520" loading="lazy" decoding="async" alt="Isometric diagram of the Bit architecture. WhatsApp, with 49 groups, and Discord come in through the gateway, built in NestJS, which holds the sessions and hands each message straight to the API. The API, with 433 commands, uses MongoDB across 3 databases, requests images from the media service, which draws them on canvas, updates the PWA (Angular and Ionic) live, and sends replies back to the gateway through RabbitMQ queues, with a dead-letter queue." />
  </a>
</figure>

Bit is made of four services:

- **gateway**, in NestJS with Baileys: holds the WhatsApp and Discord sessions, hands each message to the API and carries out what the API sends back through RabbitMQ.
- **API**, in NestJS with MongoDB: the domain, the economy, the games and the bot's <span data-numero="comandos">410</span> commands; it serves the website over REST and WebSocket.
- **media**, in NestJS with node-canvas: draws the images the bot sends, such as cards, rankings and profiles.
- **PWA**, in zoneless Angular 22 with Ionic: the website, with games, collection, shop, auctions, raids and profile.

The API makes the decisions. The gateway bridges WhatsApp and Discord and hands each message straight to the API, over TCP. The instructions the API sends back, such as replying in the group, go through durable RabbitMQ queues and wait there if the gateway restarts. Whatever fails for good lands in a dead-letter queue, where it can be reprocessed. Image rendering lives in a separate service, isolated from the domain.

The data sits in three MongoDB databases: the main one, a runtime one and one just for game sessions.

## Decisions members never see

**The economy has an immutable ledger.** Each entry records the amount, the reason and the source, and none is ever deleted.

**The prize lock is durable.** It survives a process crash in the middle of a payout, so neither a double click nor a restart pays the same prize twice.

**Layers only import downward.** A ratchet check blocks any new import in the wrong direction. All four repositories have zero import cycles, and another check keeps it that way.

**Every log explains itself.** The four services send telemetry to Application Insights, and every warning or error log says what failed, where (command, group and pseudonymized user) and why, without opening the code.

**The backend ships before the website.** Deploys are automated and always follow that order, so the website never calls a route that does not exist yet. The tests that run for a change are worked out from the dependency graph, across repositories too.

**Mobile first.** No screen counts as done before it is checked in the browser at 390 px wide, and the components come from a design system of its own. Lists are paginated on the server and the games are drawn on canvas.

**Security and privacy.** Login with JWT and refresh tokens, roles checked on the server, pseudonymized personal data and an account deletion that keeps what has to stay, such as the rankings and the economy ledger.

## Built with the community

Much of what goes into Bit comes from its members. A suggestion arrives through the group or the website, with text and a screenshot. AI reads it, finds duplicates and assesses feasibility; the feasible ones join a queue ranked by impact; the change ships in the changelog and the author is notified. Of the <span data-numero="sugestoes">4,413</span> suggestions received, more than 2,000 have already become a fix or a new feature.

## How it evolves and runs today

Once the project grew large, I built an agent workflow on top of Claude Code so I could keep evolving it alone without losing quality: an `AGENTS.md` as the single source of rules, hooks that turn a recurring mistake into a machine-enforced block, skills for each domain and subagents that implement, review and check the screen. No delivery counts as done without the test output or proof in the browser. The four services add up to 6,000 commits and 4,300 test files.

To run it, I use an agent with more than 150 tools over the API, through MCP, with role-based permissions: reading the production state, handling suggestions, publishing the changelog, creating events. The same agent also answers by voice, in a personal Alexa skill.

## By the numbers

Today, Bit is in <span data-numero="grupos">49</span> groups, with 1,000+ active users and <span data-numero="comandos">410</span> commands live. The economy holds <span data-numero="lancamentosEconomia">1 million</span> ledger entries, members have <span data-numero="itensColecionados">324K</span> items already collected and the community has sent <span data-numero="sugestoes">4,413</span> suggestions.

## What I learned

In a product with an economy, what matters most is not on the screens. The immutable ledger and the durable lock let a member trust that their ₿BC will still be there tomorrow.

Since I run Bit alone, a delivery is only finished with logs that explain the failure, deploys in a fixed order and screens checked on a phone. That is what makes it possible to keep four services live and listen to the community.
