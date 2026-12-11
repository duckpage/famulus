# Writing a module

A module is a package whose `package.json` has a `famulus` field naming its entry and what it ships:

```json
"famulus": { "module": "dist/index.js", "skills": "skills", "tools": "tools", "views": "views", "static": "static" }
```

The entry exports `MODULE` (or `MODULES`): instances of a class extending `BaseModule` from `@duckpage/famulus`, a
peer dependency that always resolves to the running core.

| member | what it is for |
|---|---|
| `name`, `description`, `requiredConfig`, `isAvailable(config)` | when the module is on (usually: its config section is present) |
| `dependsOn` | modules that must be loaded and set up first |
| `setup(config, ctx)`, `poll()`, `teardown()` | life cycle; `ctx` has the modules, the task registry, the event bus (`task.finished`) and `runPipeline` |
| `tasks` | queued work, by `kind` (`ctx.modules.get('database').enqueueTask(...)`) |
| `hooks` | handlers of named pipelines, e.g. `email.received`, with an optional priority |
| `sessionEnv(config)` | variables for the agent's sessions and tools (written by `famulus prepare` before PI Web starts) |
| `configTabs` | a tab in `/config`: declared fields, or the module's own template with `save()` |
| `webui(app, ctx)`, `publicRoutes(app, ctx)`, `navItems` | Web UI pages behind login, webhooks, menu entries |
| `statusLabel`, `getHealthStatus()` | an item in the status bar |

Skills go to every agent project, tools are linked into `/app/tools`, views join the Web UI templates and static
files are served under `/static/modules/<name>/`. `famulus new module` starts one with all of this in place.

## Cloud consultations

The core exports `CONSULT`, the [cloud consult](cloud-consult.md) service. A module can observe every
consultation and pause them:

```ts
import { CONSULT } from '@duckpage/famulus';

const stop = CONSULT.onConsult((event) => {
  // event.source: 'tool' | 'escalation'; event.question; event.result.status, .reasons, .answer
});
CONSULT.paused = true;   // consultations are refused until set back to false
```

`@duckpage/famulus-chat` uses it to copy consultations into the chat and to let the owner write `stop` and `start`.

## A module of its own

A module meant for other projects lives in its own repository, like
[`famulus-chat`](https://github.com/duckpage/famulus-chat), with a README and a `docs/` folder. A module only for
one agent stays in the project's `modules/` folder ([Projects](projects.md)).
