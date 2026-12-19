# Expensplit

Expensplit tracks shared expenses in Turkish lira. Groups can split a trip, a household budget or a custom list. A single receipt can have several payers. The amount each person contributed is independent of the percentage they owe.

## Docker Compose

Run `docker compose up -d --build` in this folder. Visit http://127.0.0.1:8081/health and run `docker compose ps`. Use `PORT=8081 node demo.js` to send traffic from the Mac. Run `docker compose down` to stop the service while keeping the named volume.

## Monitoring

1. After Compose starts, check [Prometheus targets](http://localhost:9090/targets). Wait for expensplit to be UP. Prometheus scrapes app:4010 every five seconds.
2. Open [Grafana](http://localhost:3000), sign in with the initial local administrator credentials and set a new password. Add Prometheus as the default data source with URL `http://prometheus:9090`. Save and test the connection.
3. In Dashboards, choose Import and upload `expensplit-dashboard.json`. Use a 15-minute range and five-second refresh.
4. After a baseline scrape, run `PORT=8081 node demo.js`. Wait for another scrape. Success should increase by 35 and invalid by 5. The timing panel shows a rolling one-minute mean in milliseconds and has gaps when no requests arrive.
5. Use `docker compose logs app` to inspect the validation warnings. The Compose volumes retain the database and dashboard settings when services stop.

## Logging with Grafana Loki

Compose starts Loki on the internal network and mounts grafana-loki.yml in Grafana to register **Expensplit Loki**. The Node server keeps its JSON console logs and sends a copy to Loki when LOKI_URL is set. Delivery is best effort. A failed log delivery does not fail a calculation.

After the services have started, wait about 30 seconds. Run `PORT=8081 node demo.js`. In Grafana Explore choose **Expensplit Loki**, switch to Code and set the range to the last 15 minutes.

- Search for calculations with `{app="expensplit"} |= "Trip calculated"`.
- Filter warnings with `{app="expensplit", level="warning"}`.

One demo adds 35 matching calculations and five validation warnings. Prior runs in the same time range add to these counts.

## GitHub Actions

On push or manual dispatch, .github/workflows/ci.yml checks JavaScript syntax and assembles the application files, runs the tests and builds a Docker image tagged with the commit SHA on the runner.

## Run locally

Use Node.js 24 with its built-in SQLite and test runner. No npm install is needed. Run these commands in the folder containing server.js.

```sh
node --test
node server.js
```

Open http://127.0.0.1:4010 and choose the sample or create a group. Keep the server running. In another terminal run

```sh
curl http://127.0.0.1:4010/health
curl http://127.0.0.1:4010/metrics
node demo.js
curl http://127.0.0.1:4010/metrics
```

A fresh process starts with zero counters. The demo takes about 30 seconds. Of 40 requests, 35 should succeed and 5 should return HTTP 400 for a negative expense. The error counter should stay at zero. Restarting the server clears these counters.

PORT overrides 4010 for both scripts. HOST defaults to 127.0.0.1. For a container set HOST to 0.0.0.0 and publish the port to the host. Group data lives in .data/groups.sqlite and needs persistent storage across container replacements. Never publish that directory, private codes or exported groups.

## Try a payment

1. Create a group, keep the sign-in code private, and start a split. People using the same code can edit all records and see saved pins.
2. Add two people. Set equal shares or enter percentages that add up to 100.
3. Add a ₺2,000 receipt with multiple payers. Enter ₺1,200 and ₺800. The second person owes the first ₺200.
4. The gear edits categories. Review shows spending by category or by person and exports a PDF.
5. For optional locations use GPS on HTTPS or localhost or pick a point on the map. The map loads tiles from OpenStreetMap and needs internet access.

## API

| Route | Purpose |
| --- | --- |
| GET /health | Returns the process status. |
| GET /metrics | Exposes split API counters and accumulated processing time in seconds. |
| POST /api/split | Calculates paid totals, shares and transfers using integer kuruş and zero-based payer indexes. |
| GET or PUT /api/group | Reads or updates shared group records with the group code and revision checks. |

```sh
curl -H 'Content-Type: application/json' -d '{"people":2,"expenses":[{"amount":200000,"parts":[{"payer":0,"amount":120000},{"payer":1,"amount":80000}]}]}' http://127.0.0.1:4010/api/split
```

The result has paid amounts [120000, 80000], shares [100000, 100000] and a transfer of 20000 from person 1 to person 0. Optional weights are hundredths of one percent and must sum to 10000.

The browser uses web/split.js locally. The server uses the same function for POST /api/split. Only calls to this endpoint change expensplit_requests_total and expensplit_duration_seconds_count. Divide the change in expensplit_duration_seconds_sum by the change in count over the same interval to find mean processing time when count increases. Logs go to standard output as JSON.

## Public demo

[Mobile site](https://expensplit-yol.giddyhoop256.chatgpt.site) uses a separate hosted database and a Worker for group sync. Run the Node server above to test the course API. The hosted site does not expose the course monitoring stack.

Assets include DM Sans, Lucide icons and Leaflet. License files are in web/assets. Map data © OpenStreetMap contributors. The cover art was generated with ImageGen.
