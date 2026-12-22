<div align="center">
  <img src=".github/assets/banner.png" alt="SelectionQX" width="100%" />
</div>

<h4 align="center">
  A self-hosted web application that helps school staff score, rank and select the students who
  apply to their courses.
</h4>

<div align="center">

[![Release](https://img.shields.io/github/v/release/mqxewww/selection-qx)](https://github.com/mqxewww/selection-qx/releases)
[![CI](https://github.com/mqxewww/selection-qx/actions/workflows/ci.yml/badge.svg)](https://github.com/mqxewww/selection-qx/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/github/license/mqxewww/selection-qx)](LICENSE.md)

<a href="https://skillicons.dev">
  <picture>
    <source
      media="(prefers-color-scheme: dark)"
      srcset="
        https://skillicons.dev/icons?i=bun%2Cts%2Cvuejs%2Cvite%2Ctailwindcss%2Csqlite%2Cdocker&theme=dark
      "
    />
    <img
      alt="Built with Bun, TypeScript, Vue.js, Vite, Tailwind CSS, SQLite and Docker"
      src="https://skillicons.dev/icons?i=bun,ts,vuejs,vite,tailwindcss,sqlite,docker&theme=light"
    />
  </picture>
</a>

</div>

## Description

Every student who applies to a course gets an evaluation grid, in which the staff pick one mark for each
criterion of the course. The grid gives the applicant a score, the scores give a ranking, and the ranking
compared with the capacity of the course tells who is accepted and who goes on the waiting list.

- Each course has a title, a description, a capacity, a training period and a background image. It is archived
  and becomes read-only once its period is over, and the staff can also archive it by hand.
- Each course defines its own evaluation criteria, and each criterion has its own ordered list of marks with a
  label and a value, which can be negative.
- The application computes the scores, the ranking and the outcome itself, so nobody has to type them in. Only
  one person can edit a grid at a time, and the others can see who is editing it.
- The ranking can be exported as a CSV file that includes the outcome of each applicant.
- Deleted courses, criteria and applications stay in the trash for 30 days, during which they can be restored.
- There are three roles. The admin manages the accounts, the secretariat manages the courses and their
  criteria, and the evaluators fill in the grids. Each user chooses their own password when they first sign in.
- The interface is available in French and English, has a light and a dark theme and can be used with the
  keyboard alone.

## Screenshots

<picture>
  <source
    media="(prefers-color-scheme: dark)"
    srcset=".github/assets/screenshots/courses-dark.webp"
  />
  <img alt="The list of courses" src=".github/assets/screenshots/courses-light.webp" />
</picture>

<picture>
  <source
    media="(prefers-color-scheme: dark)"
    srcset=".github/assets/screenshots/applications-dark.png"
  />
  <img
    alt="The ranked applications of a course with their outcome"
    src=".github/assets/screenshots/applications-light.png"
  />
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/assets/screenshots/grid-dark.png" />
  <img alt="The evaluation grid of an applicant" src=".github/assets/screenshots/grid-light.png" />
</picture>

## Installation

The application ships as a single Docker image, `ghcr.io/mqxewww/selection-qx`, which is published for
`linux/amd64` with every release and tagged `x.y.z`, `x.y` and `latest`. You only need
[Docker](https://docs.docker.com/engine/install/) with its Compose plugin to run it.

<!-- TODO(5.6): check these commands once compose.yaml runs the GHCR image without building. -->

```bash
mkdir selection-qx && cd selection-qx
curl -O https://raw.githubusercontent.com/mqxewww/selection-qx/main/compose.yaml
docker compose up -d
docker compose exec app bun src/create-admin.ts <first-name> <last-name>
```

The application is then available at <http://localhost:8080>. The `create-admin` command prints a login and a
one-time code, which you use to sign in for the first time before choosing your password. You can then create
every other account from the "Accounts" page. The same command also lets you regain access if the admin password
is ever lost.

The container runs as a non-root user, has no shell and cannot write anywhere except in the `data` volume,
which holds the SQLite database and the uploaded images.

## Usage

1. The admin creates an account for each member of the staff.
2. The secretariat creates a course and adds its criteria, each with its own marks.
3. The evaluators add an application for each student and pick a mark for every criterion.
4. The "Applications" tab of the course shows the ranking, with the accepted students and the waiting list, and
   lets you export it as a CSV file.

When it starts and then every hour, the server archives the courses whose end date has passed and permanently
deletes the items that have spent more than 30 days in the trash. It uses its own date to decide, which is UTC
in the image unless you set the `TZ` variable.

## Deployment on a local network

<!-- TODO(5.6): fill in once the session cookie setting and the backup job exist. -->

In production the session cookie is marked `Secure`, so browsers only send it over HTTPS and sign-in fails on
an address such as `http://192.168.1.20`. Set `TODO_COOKIE_VARIABLE` to serve the application over plain HTTP
on a trusted network, or put a reverse proxy that handles TLS in front of it.

Failed sign-ins are limited per IP address, as seen by the server. Behind a reverse proxy every client appears
with the address of the proxy, so they all share the same limit.

### Updating

```bash
docker compose pull
docker compose up -d
```

The server applies any pending database migration when it starts.

### Backups

All the data lives in the `data` volume, which contains the `selectionqx.sqlite` database and the `uploads`
folder with the course images.

<!-- TODO(5.6): scheduled `VACUUM INTO` copy and off-machine transfer, and the tested restore procedure. -->

## Development

### Architecture

The project is a [Bun](https://bun.com) workspaces monorepo with two packages.

| Package | Path          | Stack                                                                   |
| ------- | ------------- | ----------------------------------------------------------------------- |
| Server  | `apps/server` | Hono, Drizzle ORM on `bun:sqlite`, Zod, pino                            |
| Web     | `apps/web`    | Vue 3, vue-router, Tailwind CSS 4, Hono RPC client (types from the API) |

The API is served under `/api`, and the browser only ever talks to one origin. In development Vite forwards
`/api` to the server, and in Docker the server also serves the web build, so there is no CORS to set up and no
API address to configure in the web application.

The code is linted and formatted with Biome, type-checked with `tsc` and `vue-tsc`, and tested with `bun test`.

### Setup

You need [Bun](https://bun.com/docs/installation), in the version set by the `packageManager` field of
`package.json`.

```bash
git clone https://github.com/mqxewww/selection-qx.git
cd selection-qx
bun install
bun run --cwd apps/server create-admin <first-name> <last-name>
bun run dev
```

The application is then available at <http://localhost:5173> and the API at <http://localhost:3000/api>.

### Environment variables

The server reads its settings from the environment, or from `apps/server/.env` in development, as shown in
`apps/server/.env.template`. Every variable has a default value, and the server refuses to start if one of them
is invalid.

| Variable        | Default                     | Description                                                      |
| --------------- | --------------------------- | ---------------------------------------------------------------- |
| `NODE_ENV`      | `development`               | `development`, `production` or `test`                            |
| `PORT`          | `3000`                      | Port the API listens on                                          |
| `DATABASE_PATH` | `./data/selectionqx.sqlite` | SQLite file, relative to `apps/server`, created if it is missing |

The uploaded images are stored in an `uploads` folder next to the database file. The web application needs no
variable, and its development proxy expects the API on port 3000.

### Database migrations

The tables are defined with Drizzle in `apps/server/src/db/schema/`. After changing them, generate a migration
and commit the files it creates.

```bash
bun run --cwd apps/server db:generate   # writes a new SQL migration in apps/server/drizzle/
bun run --cwd apps/server db:migrate    # applies the pending migrations to DATABASE_PATH
```

A migration must never be edited once it has been merged. The server applies the pending migrations every time
it starts, with `bun run dev` and in Docker alike, so you rarely need to run `db:migrate` yourself.

### Scripts

These scripts run from the root of the repository.

| Script              | Purpose                                               |
| ------------------- | ----------------------------------------------------- |
| `bun run dev`       | Starts the API in watch mode and the Vite dev server  |
| `bun run check`     | Runs Biome, then type-checks both packages            |
| `bun run check:fix` | Applies the safe fixes and the formatting of Biome    |
| `bun run test`      | Runs the server tests on an in-memory SQLite database |
| `bun run build`     | Builds the web application into `apps/web/dist`       |

### Building the Docker image

The `Dockerfile` at the root of the repository builds an image that contains the server, its production
dependencies and the web build it serves. It is based on
[Docker Hardened Images](https://docs.docker.com/dhi/) (`dhi.io/bun`), so building it requires you to run
`docker login dhi.io` with a Docker Hub account first.

```bash
docker compose up -d --build
```

## License

This project is released under the [MIT License](LICENSE.md).

---

<div align="center">

Portfolio [mqxewww.dev](https://mqxewww.dev/) •
LinkedIn [@maxence-noizet-2a4a2526b](https://linkedin.com/in/maxence-noizet-2a4a2526b) •
GitHub [@mqxewww](https://github.com/mqxewww)

</div>
