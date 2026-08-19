# The Car Brochure Project

## Full-stack React, .NET, PostgreSQL, eBay API, and image-processing portfolio

This repository belongs to **Ryan Tinnerman**.

It is a brief showcase of a side project and passion project that I maintain. Most of my professional work is proprietary, so this repository represents a small but meaningful project I was able to build in my own time.

My grandfather, **Dave Tinnerman**, got into a post-retirement hobby of buying, selling, and collecting antique car brochures. As he got older, he was no longer able to keep up with the small business he had built around that hobby. I offered to help, and in the process, I fell into the hobby myself.

After selling on eBay for the better part of a year, I wanted to create both a public showcase and a private toolset to support the project. This is a live, fully functioning React + ASP.NET Core web application built to:

- Give an established eBay store and catalog a dedicated website presence.
- Create a communication base for buyers, sellers, and collectors outside of eBay.
- Provide a data analytics tool for tracking financials and catalog performance.
- Support a custom listing tool that:
  - Uses a custom, work-in-progress image-processing system.
  - Uses eBay API services to pull similar current and historical listings through image likeness and recognition workflows.
  - Uses matched listings to help identify year, make, model, and recommended starting price.
  - Uses the eBay API to publish and confirm listings end to end.

Technical details surrounding the application are outlined below.

This repository is centered on **Car-Brochures.com**, a premium automotive brochure archive and collector marketplace tool. The repo name remains `expwaste`, but the application inside it showcases production-minded full-stack development: public browsing experiences, admin workflows, marketplace integrations, authentication, database-backed catalog data, image processing, analytics, and operational tooling.

The main showcase project is **Car Brochure Archive**, a collector-focused application for browsing, managing, appraising, and listing original automotive sales literature.

## Featured Project: Car Brochure Archive

Car Brochure Archive is built around a real-world niche: classic vehicle sales brochures, dealership literature, model archives, and active marketplace listings. The application combines a polished public collector experience with a deeper admin/listing system for catalog management and eBay selling workflows.

![Car-Brochures.com home page](docs/screenshots/car-brochures-home.png)

### What It Demonstrates

- **Full-stack application architecture** with a React/Vite client and ASP.NET Core API.
- **Database-driven catalog browsing** for makes, models, years, listings, users, seller records, and image metadata.
- **Production-style API design** for public browsing, authenticated user settings, admin tools, analytics, and marketplace operations.
- **eBay integration** including OAuth, seller policies, active listing sync, sold item appraisal support, image proxying, and listing publication workflows.
- **Image-processing workflows** for listing photos, including resize rules, rotation/crop candidate generation, manual audit feedback, and versioned processor tuning.
- **Collector-first UI design** with responsive layouts, dark archive styling, image-forward cards, search, filters, and make/model detail pages.
- **Authentication and account flows** using JWT, email MFA, signup challenges, password reset flows, and user preference management.
- **Operational polish** such as CORS/domain handling, canonical host redirects, browser caching considerations, API request safeguards, and feedback telemetry.

## Core Features

### Public Archive Experience

- Home page designed as a modern collector archive landing experience.
- Make pages and model pages for browsing automotive literature by manufacturer and model.
- Listing detail pages with brochure imagery, metadata, seller context, and collector-friendly presentation.
- Search and browse flows that support make/model suggestions and custom user searches.
- SEO-minded document titles and metadata for home, make, model, listing, settings, and support pages.
- Responsive layouts tuned for desktop, tablet, and mobile.

![Chevrolet make page with featured brochure and model cards](docs/screenshots/make-page-chevrolet.png)

![Chevrolet archive browse results with filters and listing cards](docs/screenshots/browse-chevrolet-results.png)

### Admin And Catalog Management

- Admin dashboard and system settings areas.
- Data management tools for make/model/catalog cleanup.
- User management and seller management workflows.
- Reusable global UI components such as data grids, dropdown lists, tooltips, message bars, and icon buttons.
- Documentation and mapping screens for operational maintenance.

![Admin data manager with eBay maintenance jobs](docs/screenshots/admin-data-manager.png)

![Admin system settings screen](docs/screenshots/admin-system-settings.png)

### Listing Tool

- eBay listing workflow for creating and publishing brochure listings.
- Sold item appraisal tooling with comparable listing review.
- Recommended price calculations and configurable appraisal settings.
- Description templates with variables for reusable listing copy.
- Country of origin, category, condition, shipping, seller policy, and inventory location support.
- Image dropbox with sorting, previewing, removal, processing, and audit tooling.

![Car Brochure Archive listing tool](docs/screenshots/listing-tool-admin.png)

### Image Processing And Feedback

- Client-side image processing pipeline using browser canvas, smartcrop, and OpenCV.js.
- Automatic resize safeguards for eBay picture requirements.
- Rotation and crop candidate generation with versioned feedback records.
- Human audit feedback for crop and rotation decisions.
- Multi-correct crop candidate feedback so multiple acceptable candidates can be rewarded.
- Manual crop recording for future algorithm tuning.
- Analysis utilities for reviewing candidate/judge performance across processor versions.

### Backend Services

- ASP.NET Core API with controllers for public listings, make/model catalogs, eBay operations, users, system settings, analytics, and image feedback.
- PostgreSQL persistence through Entity Framework Core and Npgsql.
- JWT authentication with configurable issuer/audience validation.
- Email-backed MFA, account signup challenges, and password reset support.
- eBay OAuth and seller policy integrations.
- In-memory catalog caching middleware to reduce repeat database reads.

## Technology Stack

### Frontend

- React 19
- React Router
- Vite
- Modern CSS modules/feature files
- Browser Canvas APIs
- OpenCV.js
- smartcrop
- heic2any
- ESLint

### Backend

- ASP.NET Core / .NET 10
- Entity Framework Core
- PostgreSQL
- Npgsql
- JWT Bearer Authentication
- SMTP email services
- SixLabors ImageSharp
- eBay Inventory, Browse, Account, and OAuth integrations

### Architecture Highlights

- Multi-site routing for Car-Brochures.com, Grind-Set, and the Expwaste landing domain.
- Shared global components across site areas.
- Public, authenticated, and admin-only workflows.
- API/domain configuration for local and production environments.
- Versioned image-processing feedback loop for data-driven algorithm improvement.

## Why This Project Matters

Car Brochure Archive is more than a demo CRUD app. It is a practical, evolving product with the kinds of concerns that show up in real software:

- messy external APIs,
- image quality constraints,
- marketplace listing rules,
- user-facing error handling,
- admin workflows,
- domain-specific search,
- responsive interface polish,
- data cleanup,
- caching,
- authentication,
- and iterative algorithm tuning from real user feedback.

That makes it a useful snapshot of how I build: start with working product behavior, refine the rough edges, instrument what matters, and keep pushing the interface toward something people can actually use.

## Showcase Repository

This public repository is intentionally **not** a full production export. It is a portfolio-safe showcase that includes the project story, screenshots, and selected code samples that represent the most interesting parts of the Car Brochure Archive system.

The complete private application includes additional configuration, database schema, deployment files, environment-specific settings, and operational code that are not included here.

## Repository Layout

```text
docs/screenshots/       Screenshots used by this portfolio README
showcase-code/frontend/ Selected React, CSS, UI, and image-processing examples
showcase-code/backend/  Selected ASP.NET Core API and caching examples
```

## Included Code Samples

- **Listing Tool UI:** A React admin workflow for uploading, processing, auditing, appraising, and preparing brochure listings.
- **Image Processing:** Client-side image-processing logic for crop/rotation candidates, resize safeguards, and feedback telemetry.
- **Reusable Components:** Shared icon button and dropdown/list controls used across the application.
- **Feedback API:** ASP.NET Core controller code for recording image-processing audit decisions.
- **Catalog Cache:** Middleware and cache services for reducing repeat catalog/database work while preserving manual refresh behavior.

These samples are meant to be read as representative project code. They are not packaged as a standalone runnable application.

## Status

This repository is actively evolving. The current focus is production-readiness polish: stronger image-processing feedback loops, cleaner admin workflows, responsive UI improvements, better caching, safer API behavior, and a more presentable public project surface.

Screenshots and deeper walkthroughs will be added as the project showcase is built out.
