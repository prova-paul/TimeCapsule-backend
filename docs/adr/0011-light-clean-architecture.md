# Light Clean Architecture in both codebases

Partly supersedes ADR-0004 and spec › Code structure: Riverpod stays, but repositories now sit behind a domain contract. Each feature has three layers, and dependencies point inward to `domain`, which imports no framework, database or HTTP code.

- **Flutter**, `lib/features/<feature>/`: `domain/` (entities, an abstract `<Feature>Repository`, pure rule functions), `data/` (the `dio` repository that implements the contract, JSON mapping as plain functions, `AppError` mapping), `presentation/` (screens, widgets and the Riverpod notifiers). A `providers.dart` at the feature root wires the contract to the `dio` version, and tests override it with a fake. `core/` holds shared code.
- **NestJS**, `src/<module>/`: `domain/` (entity types, pure rules such as Unlock Moment and can-read/can-seal, and ports as abstract classes for outside services only: R2, mail, OpenAI), `application/` (the service, which holds the use cases), `infrastructure/` (Drizzle repository and port adapters), `presentation/` (controller and DTOs). `src/common/` holds the guard, error filter, database and config. Rules take `now` as an argument, and services read it from the database (ADR-0009).

We rejected the full pattern's extras because they add files and give tests nothing:
- a use-case class per action (controllers and services already fill that role; add one only when logic spans two or more repositories or screens);
- separate DTO and entity classes for identical shapes;
- backend repository interfaces (tests run against a real Postgres);
- get_it, freezed, dartz or injectable.

A layer file exists only when it holds real code.
