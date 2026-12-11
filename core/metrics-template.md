# METRICS.md (project-level)

Metric contract. Every displayed number has one formula and exactly one owner.

## Tabs

<!-- One line per tab: tab name, then every metric label displayed on it. -->
- Overview: Active projects, Revenue

## Metrics

<!-- tab | label | tooltip | formula | unit | owner (SQL, BE, or FE) -->
| Tab | Label | Tooltip | Formula | Unit | Owner |
| --- | --- | --- | --- | --- | --- |
| Overview | Active projects | Projects currently in progress | count(*) where status = 'active' | projects | BE |
| Overview | Revenue | Booked revenue this month | sum(amount) where booked_at >= date_trunc('month', now()) | USD | SQL |
