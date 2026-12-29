# Invoice PDFs on the local PC, 29 December 2026

**Keep pdfme as the default pending review.** For an interactive 1,000-row export, Gotenberg is the stronger candidate if memory allows. Across five warm trials it used 37% less backend-plus-renderer CPU and 33% less CPU including PostgreSQL per valid report. It cut median service time by 45%, but its estimated combined peak was 60% higher. In the authenticated single-download test, ordinary read p95 was 54 ms with Gotenberg and 2,670 ms with pdfme. The short test alone cannot predict production latency.

For occasional small exports on a memory-constrained host, pdfme avoids a standing browser service and a second template. For frequent interactive reports, test Gotenberg with admission control. Five simultaneous 1,000-row conversions worked here. At ten one request failed. Do not provision from these numbers alone. CPU milliseconds, memory residency and missed requests have different costs, and production memory limits and request mix remain open.

## Service results

Each pair gives **pdfme / Gotenberg**. Time and CPU are in milliseconds. Throughput counts valid reports per minute over the batch wall time. CPU per success includes work on failed requests. Full stack includes PostgreSQL. Single batches have very small samples, especially for tail latency.

| Rows × requests | Valid | Batch wall | Request median | Request p95 | Reports/min | Combined CPU/success | Full CPU/success |
|---|---|---|---|---|---|---|---|
| 100 × 1 | 1 / 1 | 878 / 640 | 864 / 636 | 864 / 636 | 68 / 94 | 1,206 / 729 | 1,425 / 952 |
| 1,000 × 1 first | 1 / 1 | 2,945 / 1,413 | 2,941 / 1,411 | 2,941 / 1,411 | 20 / 42 | 4,200 / 1,640 | 4,419 / 1,854 |
| 1,000 × 1 warm | 5 / 5 across five runs | 2,412 / 1,330 | 2,411 / 1,328 | one per batch | 25 / 45 | 2,560 / 1,621 | 2,786 / 1,868 |
| 1,000 × 2 | 2 / 2 | 5,048 / 2,519 | 5,043 / 1,986 | 5,044 / 2,512 | 24 / 48 | 3,488 / 1,667 | 3,715 / 1,885 |
| 1,000 × 5 | 5 / 5 | 10,964 / 5,850 | 6,918 / 3,861 | 10,958 / 5,846 | 27 / 51 | 2,832 / 1,624 | 3,127 / 1,930 |
| 1,000 × 10 | 10 / 9 | 21,128 / 11,090 | 16,972 / 6,607 | 21,122 / 11,084 | 28 / 49 | 2,722 / 1,709 | 3,160 / 2,199 |

The ten-request Gotenberg round returned one service-unavailable error (503) after 1,104 ms. Successful latency excludes this failure. The other rows above had no report errors. The single-request warm medians include database fetch 259 / 258 ms, preparation 5.7 / 7.4 ms and the PDF pipeline 2,157 / 1,030 ms. The latter includes formatting. Gotenberg spent 1,013 ms in the round trip. Chromium-only and queue times are unavailable separately. Medians are independent and need not sum to the median total.

| Workload | Node CPU/batch | Gotenberg CPU/batch | PostgreSQL CPU/batch | Combined idle MiB | Combined peak MiB | Combined recovery MiB | Full peak MiB |
|---|---|---|---|---|---|---|---|
| 100 × 1 | 1,206 / 173 | — / 556 | 218 / 223 | 335 / 554 | 349 / 648 | 349 / 573 | 434 / 736 |
| 1,000 × 1 first | 4,200 / 217 | — / 1,422 | 218 / 215 | 336 / 549 | 378 / 823 | 378 / 565 | 463 / 911 |
| 1,000 × 1 warm | 2,560 / 107 | — / 1,441 | 243 / 241 | 449 / 449 | 451 / 722 | 450 / 453 | 539 / 810 |
| 1,000 × 2 | 6,976 / 369 | — / 2,964 | 455 / 438 | 336 / 651 | 452 / 933 | 452 / 665 | 541 / 1,028 |
| 1,000 × 5 | 14,158 / 705 | — / 7,413 | 1,477 / 1,532 | 337 / 650 | 623 / 953 | 623 / 648 | 721 / 1,050 |
| 1,000 × 10 | 27,219 / 1,331 | — / 14,053 | 4,381 / 4,410 | 336 / 613 | 913 / 925 | 910 / 473 | 996 / 1,037 |

**Renderer only.** On one shared 1,000-row snapshot, first render time was 2,690 / 1,368 ms and CPU was 4,081 / 1,898 ms (108 ms Node plus 1,790 ms container for Gotenberg). Estimated combined idle was 313 / 627 MiB and peak was 356 / 935 MiB. This comparison excludes the query. Memory after a batch can include retained heaps and filesystem cache. The roughly equal warm idle medians do not mean Chromium is free.

## Authenticated HTTP

Both engines returned a valid PDF in the single-request trial. First body byte arrived after 2,966 / 1,416 ms, complete download after 2,968 / 1,417 ms. Combined CPU was 4,276 / 2,044 ms, PostgreSQL 1,634 / 1,194 ms and full CPU 5,910 / 3,238 ms. Full peak memory was 526 / 1,050 MiB. These totals include ordinary reads. Each engine had 60 idle and 30 completed loaded probes, with no errors. Both idle medians were about 33 ms and idle p95 was 78 ms. Loaded median rose to 2,094 ms with pdfme and measured 30 ms with Gotenberg. The respective p95 values were 2,670 and 54 ms. Maximum event-loop delay was 2,626 / 37 ms. pdfme stalled 24 probes beyond 500 ms and missed 30. Gotenberg stalled and missed zero.

**Five simultaneous 1,000-row downloads, six rounds.** Both engines delivered 30/30 valid HTTP 200 PDFs. The ordinary reads tell a different story. In the table below the sample counts pool all six rounds. Successful latencies exclude timeouts.

| Probe measurement | pdfme | Gotenberg |
|---|---:|---:|
| Idle samples | 122 | 120 |
| Idle median / p95 ms | 28 / 59 | 32 / 57 |
| Loaded attempts | 326 | 810 |
| Timed out at 10 s | 139 (42.6%) | 0 |
| Missed launches | 1,068 | 0 |
| Stalled attempts | 272 | 0 |
| Loaded median / p95 ms | 827 / 2,203 | 40 / 85 |
| Worst event-loop delay ms | 6,677 | 72 |
| Recovery samples | 120 | 120 |
| Recovery median / p95 ms | 29 / 64 | 28 / 55 |

Warm medians of batches 2–6 were 9,210 / 4,140 ms to first byte, 9,210 / 4,140 ms to full download and 25 / 46 valid reports per minute. Combined CPU per report was 2,550 / 1,918 ms and full CPU 3,547 / 3,234 ms. Combined idle was 720 / 528 MiB and peak 728 / 852 MiB, full peak 846 / 959 MiB. The warm median event-loop p95 was 2,181 / 11 ms. Gotenberg served more ordinary traffic while generating the reports. The first load attempt was interrupted in round five. The completed run used a one-second idle and recovery period per batch to fit the command deadline. The interrupted attempt is excluded. Local test sessions from a forced exit may remain until normal expiry.

## Output checks

Both engines passed the 100 and 1,000 row checks including invoice order, student names and codes, classes, dates, all three payment statuses, money, balances, counts, totals, filters, headings and footers. At 100 rows the PDFs had four pages each and were 58.0 / 56.5 decimal KB. At 1,000 rows they had 36 / 38 pages and were 416.4 / 238.3 KB. The Gotenberg multipart body at 1,000 was 1,037,453 bytes including both fonts. Searchable text was extracted with Poppler after timing. Visual inspection of first, middle and final pages showed aligned columns, complete rows, page numbers, headings and totals. A zoomed sample showed राम correctly in both. The check covers the fixture vocabulary and cannot guarantee all Nepali shaping or arbitrary designer changes.

Empty and single-row synthetic reports each produced one page per engine. Both printed zero totals for the empty selection. The long mixed-language name wrapped within its cell, and special characters in the search filter and student name printed literally. The synthetic layout check uses separate visual review because the stored-fixture text validator assumes one extracted line per invoice.

## Stress boundary and recommendation

At **10,000 rows** pdfme completed one valid 358-page, 3,998 KB document. Service time was 34.64 s, including 464 ms fetch, 72 ms preparation and 34.07 s PDF pipeline. It used 44.02 CPU seconds in Node and 44.29 CPU seconds including PostgreSQL. Estimated peak was 1,004 MiB combined and 1,085 MiB including PostgreSQL. I inspected pages 1, 179 and 358. The table and totals were intact. This is the largest validated case. A long synchronous render in a shared API process remains a responsiveness risk. For this size evaluate a background job or isolated worker before relying on interactive export.

Gotenberg produced **no PDF**. Its cgroup reached 1,199.9 MiB and recorded one OOM and one OOM kill. The driver stopped the worker. Through the last sample at 5.71 s, combined CPU was already at least 6.89 CPU seconds and full CPU 7.13 CPU seconds (partial counters using sampled Node CPU). Combined peak reached 1,551 MiB and full peak 1,637 MiB. This is a failure, with no valid latency or per-success cost. The 1,200 MiB limit was an experimental safeguard. This result does not establish the maximum size under a larger limit.

During that round host available memory fell to 2,042 MiB and used swap rose from 2,296 to 2,542 MiB. The retained, inactive pdfme worker also occupied host memory outside the measured configuration. The driver now releases finished single-pass service workers earlier and labels guard reasons explicitly. The stop condition was a measured container OOM. I skipped larger and concurrent stress tests after it. The preflight requires 2,000 MiB plus 0.06 MiB per requested row across in-flight reports, or 8,000 MiB available for 100,000 rows. Each worker has a 1,536 MiB old-space limit. Guards also stop on available RAM below 1,500 MiB, Node RSS above 1,900 MiB or a swap increase above 384 MiB in a batch. These guardrails cannot guarantee completion.

With 100–1,000 rows the observed median sampling intervals were about 100 ms and maxima below 104 ms. The Gotenberg cgroup recorded about 5.47 s of CPU throttling across the six five-download rounds, including baseline and recovery windows. No container OOM was recorded in those trials. Gotenberg logs confirmed the ten-request failure was a full queue. The browser service adds another failure domain and requires patching, monitoring and keeping the HTML template aligned with designer changes. Preserve the current default until the target deployment has a RAM budget and a defined concurrency policy.

## How to reproduce

Local main was `8da8f1ed0488436a8fbf35b781414410a863cb25` plus the experiment working tree. The PC ran Pop!_OS, Linux 7.3.9-76070309-generic, Intel Core i5-10300H (8 logical CPUs), 15,816 MiB RAM, Node 24.21.0, Nest 12.7.2, pdfme generator 6.2.8, Prisma Client 7.10.1, Better Auth 1.7.32, Poppler 24.02.0, Docker 29.1.3 and native PostgreSQL 16.16. There were 100,025 invoices including 100,000 PDFT records. The existing local database stayed in place. No seed or reset. The HTTP test uses normal session creation and sign-out.

Gotenberg 8.25.0 image digest was `sha256:e304e45acee3c400f8ef76afa195c76b1d0eaf0ab6fe9651e305067ab6a1560c`. The optional profile binds only 127.0.0.1 port 3001 and uses POST `/forms/chromium/convert/html`, two CPU equivalents, 1,200 MiB memory with no container swap, a queue of eight and a browser restart after 100 conversions. This image rejected the max-concurrency switch. No custom internal concurrency was set. The client drove independent requests. Chromium JavaScript was disabled and the URL allowlist limited to local temporary files. Conversion server deadline was 60 s, client 65 s, download 90 s, worker operation 120 s. A health check and a sample conversion preceded comparisons. First requests include worker font loading. Actual cold service startup was outside the measurements.

From the root with dependencies installed and local test settings as described in the [README](../README.md), the run sequence was as follows. Direct driver calls used the compiled backend from the preceding npm command. The npm equivalents compile first. The driver never starts an external-facing API.

```bash
docker compose up -d gotenberg
curl -fsS http://127.0.0.1:3001/health
cd backend
npm run benchmark:pdf -- 100 --engine both --save-all
npm run benchmark:pdf -- 1000 --engine both --repeat --save-all
node tools/pdf/driver.mjs 1000 --load --engine both --save
node tools/pdf/driver.mjs 1000 --renderer --engine both --save
for c in 2 5 10; do
  node tools/pdf/driver.mjs 1000 --engine both --concurrency "$c" --save
done
npm run benchmark:pdf:load -- 1000 --engine both --concurrency 5 --repeat --save
# Completed retry of the previous command
node tools/pdf/driver.mjs 1000 --load --engine both --concurrency 5 --repeat --save
node tools/pdf/check-layout.mjs
node tools/pdf/driver.mjs 10000 --engine both --save-all
cd ..
docker compose stop gotenberg
cd backend
npm run benchmark:pdf -- 100 --save-all
npm test
npx tsc --noEmit
npm run build
npm run designer
```

After stopping Gotenberg the default benchmark saved a valid four-page PDF. The designer served the invoice layout and generated a three-page A4 preview for 60 rows. All 66 tests in eight files passed with loopback enabled, including PDF and XLSX response tests, engine selection, escaping, multipart assets, timeout, connection reset, bad PDF, overload, aggregation and artifact checks. TypeScript and the Nest build passed. Timeout and malformed responses were simulated. The full queue and container OOM were observed live. No production credentials, frontend changes or migrations were required.

Skipped commands, to run only after reviewing capacity and the failure above with the service restarted, from `backend/`.

```bash
npm run benchmark:pdf -- 10000 --engine both --concurrency 2 --save
npm run benchmark:pdf -- 10000 --engine both --concurrency 5 --save
npm run benchmark:pdf:load -- 10000 --engine both --save
npm run benchmark:pdf -- 100000 --engine both --save
```

### Reading the measurements

- The snapshot query verified the exact contiguous IDs before conversion. The filters were PDFT-000 for 100, PDFT-00 for 1,000 and PDFT-0 for 10,000. Service and load requests repeat the query and compare the ordered report with the original snapshot using a shared generation time. This check contributes to total time and CPU. HTML and JSON are read per request. Fonts are cached per process and sent with every HTML conversion. Separate engine workers ran in sequence with pdfme first, reversing each repeat. The container remained running throughout. Only the Gotenberg configuration is charged its idle footprint.
- Each batch has one CPU window. Node uses process CPU time, Chromium and PostgreSQL use cgroup v2 CPU counters. The external driver records Node RSS and cgroup memory at roughly 100 ms plus explicit boundaries. Peaks are simultaneous sums. Mixed RSS and cgroup values are estimates and include caches. Sampling can miss spikes. Process lifetime high-water RSS is separate. Standalone idle and recovery windows were 500 and 600 ms. OS and Docker daemon overhead, driver, post-generation Poppler inspection and saving are excluded. Other activity in the PostgreSQL slice can contribute. The PC had other workloads and swap in use.
- HTTP uses real authenticated reads of both lists at page 1, limit 10 every 100 ms with at most 24 pending, 10 s timeout and three seconds each before and after a single batch (one second each for repeat mode). Missed probes include skipped launches when saturated. Stalls exceed 500 ms and can overlap failures. Latency percentiles use successful probes. The driver waits for pending probes to drain, so HTTP wall and cgroup windows can extend past the final PDF. Node CPU and event-loop monitoring end at download completion. Treat HTTP CPU as approximate, especially when requests stall. Use service trials to compare generation costs.
- Local raw JSON under `backend/benchmark-output/reports/` records run order, UTC timestamps, template and lockfile hashes, raw probes and samples, individual timings and percent changes. PDF samples are in the sibling `pdfs/` directory. Neither directory is tracked. The local clock identified the first comparison at 10:20:58 UTC. A delta is 100 × (Gotenberg − pdfme) / pdfme with N/A for missing or zero baselines. Later runs also capture framed multipart bytes and explicit sampling intervals. Earlier samples retain monotonic timestamps and asset bytes.

## Follow-up with five concurrent 10,000-row requests

**Neither engine returned a validated report in this batch.** On 29 December 2026 I increased the Gotenberg memory and memory-plus-swap limits from 1,200 to 2,048 MiB, kept the two-CPU limit and raised the Chromium queue from 8 to 16. Docker inspection confirmed the new settings and the health check passed. These settings supersede the earlier Compose configuration. The 10,000 × 5 service trial previously listed as skipped was run under these new conditions.

| Observed before the batch stopped | pdfme | Gotenberg |
|---|---:|---:|
| Validated PDFs returned to driver | 0 of 5 | 0 of 5 |
| Time to failure or guard stop | 106.94 s | 8.42 s |
| Node peak RSS | 1,690 MiB | 459 MiB |
| Container peak | — | 2,048 MiB |
| Simultaneous Node + renderer peak | 1,690 MiB | 2,507 MiB |
| Peak including PostgreSQL | 1,794 MiB | 2,609 MiB |
| Partial Node + renderer CPU | 171.95 s | 10.52 s |
| Partial CPU including PostgreSQL | 173.99 s | 12.26 s |
| Minimum available host memory | 2,506 MiB | 2,164 MiB |
| Maximum swap growth during sampling | 28 MiB | 138 MiB |

pdfme exhausted the worker's 1,536 MiB V8 old-space allowance. RSS also includes memory outside that heap. The final sample lost RSS as the process exited. The table uses the maximum of the preceding valid simultaneous samples. The sampler now handles that case. Gotenberg recorded a cgroup OOM kill and the guard cancelled its Node worker. The container logged printing errors while outstanding conversions were still draining. Work after cancellation is outside the sampled counters. A larger queue cannot supply rendering memory.

These are partial batch costs. Neither completion latency nor CPU per successful report can be compared. The worker returns its buffers together, so the measurements do not establish how many requests reached an intermediate rendering stage before the batch failed. Do not offer five simultaneous 10,000-row exports with these settings. The earlier single 10,000-row pdfme success supports trying a [bounded background worker](pdfme-background-worker.md) with one active render first.

I ran each engine separately against the same unchanged local PDFT-0 range, with independent preflight snapshots and generation timestamps. Gotenberg was stopped during pdfme. The original 5,000 MiB preflight estimate exceeded available RAM. For these isolated, non-repeated service runs the driver used a 3,800 MiB requirement for pdfme and about 4,195 MiB for Gotenberg, accounting for unused container capacity. The existing 1,500 MiB host reserve, 1,900 MiB worker RSS cutoff, 384 MiB swap growth cutoff and 120 s deadline stayed active. Automated comparison commands using both engines still use the original preflight estimate. Local JSON reports end in `7a99783d` and `0f3234d6`.

To reproduce from the root with the backend already built and the optional service initially stopped, run each step separately and check available memory before the next batch. Both benchmark commands exited unsuccessfully in this trial.

```bash
cd backend
(ulimit -c 0; node tools/pdf/driver.mjs 10000 --engine pdfme --concurrency 5 --save-all)
cd ..
docker compose up -d gotenberg
curl -fsS http://127.0.0.1:3001/health
cd backend
node tools/pdf/driver.mjs 10000 --engine gotenberg --concurrency 5 --save-all
cd ..
docker compose stop gotenberg
```
