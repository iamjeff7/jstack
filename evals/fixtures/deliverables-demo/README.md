# deliverables demo

One deliverable (`D1`) with two sub-tasks (`D1.1`, `D1.2`). Drives the real CLI through
start -> proof -> close and asserts the deliverable ends DONE.

```
node evals/fixtures/deliverables-demo/run.mjs
node evals/fixtures/deliverables-demo/run.mjs --keep
```

The demo creates a throwaway project under the OS temp dir. Nothing is written to this
fixture directory.
