---
titulo: 'Firjan: technical leadership, from design to deploy'
resumo: 'Tech Lead at Firjan since 2021: architecture, code review, a 137-component design system, an Azure DevOps pipeline with Terraform and AKS, and AI on the team.'
capitulo: firjan
ficha:
  - rotulo: Role
    valor: Tech Lead and full-stack developer
  - rotulo: Since
    valor: July 2021
  - rotulo: Where
    valor: Advanced development unit, Rio de Janeiro
  - rotulo: Stack
    valor: Node, NestJS, .NET 8, Angular, Ionic, Azure
---

I have been at Firjan (the Federation of Industries of the State of Rio de Janeiro) since July 2021, as Tech Lead and full-stack developer in its advanced development unit. The work spans the whole delivery cycle: defining how systems are designed, reviewing the code that goes in, building the UI foundation and looking after the pipeline, from commit to deploy on Azure.

Since these are internal systems, this page covers architecture, tools and my role, without naming systems or showing screens.

## Architecture and quality

I set the unit's architecture, design, quality and security guidelines and lead code review. The services are microservices in Node with NestJS and in .NET 8, with REST APIs, messaging and integrations between systems. The front ends are in Angular with Ionic, for PWA and mobile.

Security and performance are part of the guidelines: authentication with JWT and OAuth2, rate limiting and caching layers.

## A design system with 137 components

I created the Firjan component library: 137 components organized with atomic design. With that structure, each larger piece is built from smaller ones, and a change to a basic component reaches everything that uses it.

The design tokens are synced with Figma, so design and code start from the same source. The documentation lives in Storybook, where each component can be viewed in isolation, outside any screen. And it ships in two forms: in Angular and as Web Components, which work on any page, with or without a framework.

## The pipeline and the infrastructure

The pipeline runs on Azure DevOps: build, test and deploy pipelines, including the ones for the Drupal portals. The infrastructure is described in Terraform, with Docker and Kubernetes on AKS, and the services use App Service, Storage, Cosmos DB, Redis and Application Insights.

Describing the infrastructure in Terraform turns it into code: versioned, reviewable and reproducible like everything else. Observability and compliance management are part of the pipeline as well.

## AI on the team

I bring AI into the team's daily work: Claude in development, agents and MCP servers, document OCR and the adoption of AI harnesses. The Firjan AI platform, with Claude and MCP, was a joint effort by the team.

## What ties it together

Guidelines, code review, components and pipelines are different forms of the same job: deciding on a standard once and making it hold in every delivery. The guideline says what has to be true, the review checks it, the design system ships the recurring pieces ready-made, and the pipeline releases everything the same way every time.
