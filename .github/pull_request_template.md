Before submitting your PR:

- Name the PR using [conventional commits](https://www.conventionalcommits.org)
  (enforced by CI). The scope is a folder in `src/`, eg. `feat(find): …`
- Check that knex cannot do it already: k adds only what knex cannot type or
  nest, see "Add Relations to knex, never hide it" in `docs/SPEC.md`

---

## Primary

1. Add `count` to the `where` of a `many` relation

## Secondary

1. Fix the result type of a `one` include

## Checklist

- [ ] Consult the promises in `docs/SPEC.md`, and its pages in `docs/spec/`
- [ ] Tests (runtime + type), 100% coverage, on SQLite and on Postgres
- [ ] An error message that names the part at fault, what it accepts and what it
      got
- [ ] Update `README.md` and `.ai/skills/use-asd14-k/SKILL.md` when a fact they
      copy changes
