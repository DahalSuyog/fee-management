### pdfme with a background worker

```text
                    NestJS Backend
                          │
              ┌───────────┴───────────┐
              │                       │
       Normal API requests       PDF Worker
              │                       │
       Students, invoices       pdfme generation
       payments, dashboard            │
              │                       │
              ▼                       ▼
          Response               PDF download
```

This could potentially give you:

- Lower memory consumption than Gotenberg
- Responsive API requests during PDF generation
- Existing visual report designer support
- No Chromium dependency
- Controlled simultaneous PDF generation
- Successful large-report generation

These potential benefits still need benchmarking. Moving pdfme into a worker may improve responsiveness while increasing memory consumption, and it does not inherently reduce CPU work.
