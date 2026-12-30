# Seven independent maintenance reviews

Treat all numbers as observations from the stated synthetic workload. The same rule applies to manual and automated checks. Release requires all applicable checks on the exact candidate.

| ID | Project | Observation |
|---|---|---|
| utility | Single author, interpreted script | One complete manual check including loading takes 4 minutes warm. Budget 5 minutes. Same steps for delivery. No reuse or growing workload expected. |
| modules | Modular monolith | One leaf edit selects a 2 second check. Global startup takes 90 seconds before it, against a 30 second total limit. |
| frontend | Large frontend | Repeated build drops from 120 to 5 seconds. A deliberately obsolete result was also accepted after a shared export changed. |
| library | Backend with shared contracts | Required consumers are orders and billing. The run checked orders and search. |
| services | Multiple services | A change has unknown consumers. One passing focused check was offered for release. |
| pipeline | Data processing | A cancelled job left an incomplete output. On restart the next stage consumed it without validation. |
| peers | Concurrent assistants | Two concurrent sessions each use 6 GiB on a machine with 10 GiB available. The second accepted results from the first checkout. |
