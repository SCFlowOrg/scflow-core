# Declared rules

A rule states what must be true of the instances of a schema. It only refuses:
it never writes. The normative text is
[Rules](spec/meta-model.md#rules) in the specification.

| Rule | Declared as | Checked |
| --- | --- | --- |
| A condition on one instance | `checks` entry with `require` | at the end of the transaction |
| An instance that must exist | `checks` entry with `exists` | at the end of the transaction |
| No two instances share values | `unique` group | at the end of the transaction |
| No cycle in a relation | `acyclic` on the relation | at the end of the transaction |
| No cycle through several relations | `acyclic` groups on the schema | at the end of the transaction |
| A value set once | `set_once` on the property | by the command |
| Consent to a delete | `on_delete: confirm` on the relation | by the `delete` (see [authoring.md](authoring.md), Deleting the target) |

```yaml
name: flow
checks:
  - name: carried_item_domain
    message: the domain of the item must be among the domains of the types of both actors
    when: { item: { exists: true } }
    require:
      and:
        - item.domain: { in: "${this.source.type.domains}" }
        - item.domain: { in: "${this.destination.type.domains}" }
  - name: flow_ends_hold_item
    when: { item: { exists: true } }
    each: ["${this.source}", "${this.destination}"]
    exists: { schema: holding, with: { actor: "${each}", item: "${this.item}" } }
properties:
  - { name: source, type: actor, mandatory: }
  - { name: destination, type: actor, mandatory: }
  - { name: item, type: item }
```

```yaml
name: holding
unique:
  - name: held_once
    properties: [actor, item]
```

## `checks`

- `when` and `require` are [filters](commands.md#filters) on one instance. An
  operand can be a path on that instance, `"${this.source.type.domains}"`.
- `exists` names a schema and the values of `with`; it holds when at least one
  instance of that schema, own or imported, has them. A value of `with` is a
  literal, `${this.path}` or `${each}`.
- `each`, with `exists` only, is a list (or one `${this...}` giving one): each
  value is tested in turn as `${each}`.
- A path crosses single-valued relations only. There is no quantifier over
  instances.
- A path can read a property that only schemas extending the reached one
  declare, such as `holder.route_type`; on an instance that does not have it,
  the path reaches nothing.

## `unique`, `acyclic`, `set_once`

- A `unique` group lists direct scalars or single-valued relations. A group with
  a null relation does not count, unless `empty_counts` lists it: the null of
  a relation named there is a value like another, so two flows between the
  same two items, both with no route, break `properties: [source, destination,
  route]` with `empty_counts: [route]`. `empty_counts` names relations of the
  group only. With `extends`, a group declared on a base schema covers its
  descendants together.
- `acyclic` goes on a single-valued relation to its own schema or an ancestor:
  following it from an instance never leads back to that instance. The rule of a
  breach is named after the property.
- `acyclic` can also be a list of named groups on the schema, for a cycle that
  alternates between schemas. Each group has a `follow`, a list of paths of
  single-valued relations (derived ones included) that start at an instance of
  the schema and reach an instance of the schema or of an ancestor: a hop
  follows one of them, and no sequence of hops leads back to the instance it
  started from. A path that meets a null relation stops that hop. The rule of a
  breach is named after the group. The `acyclic` of one relation is the group
  `follow: [relation]`.

  ```yaml
  name: scope
  acyclic:
    - name: scope_containment
      follow: [parent_scope, holder.scope]
      message: a scope cannot contain itself, directly or through an actor
  ```
- `set_once` lets a value go from no value (a null relation, or `""`, `0`,
  `false`) to a value once. Setting the same value again is accepted; any other
  change or clearing it fails with `constraint_violation` at once.

## Derived relation

`chain_root: relation` on a relation makes it the root of the chain of an
`acyclic` relation of the same schema: `level` with `chain_root: parent_scope`
is the scope at the top of the parents of a scope, the scope itself when it has
none. It is computed when read, never stored, and a path of a filter or a rule
crosses it like any relation. Giving it a value on `create` or `update` fails
with `constraint_violation`, as does a declaration that follows a relation that
is not `acyclic`, or that carries `mandatory`, `default_value`, `constant`,
`set_once`, `owns`, `owner`, `on_delete` or an inverse. The engine reads it in
`derivedRelation.ts`; the specification is Derived relation in
`spec/meta-model.md`.

A schema extending another keeps the `checks` and `unique` groups of its parent
and adds its own.

## When rules are checked

- In an `ApiSession` transaction, the rules are checked by
  `prepareTransaction` (or a commit that prepares). A composite creation may be
  invalid on the way. A breach throws `rule_violation`; the transaction stays
  open and the caller rolls it back.
- A command, a script or a `ScriptSession` run outside a transaction is a
  transaction of its own: a breach undoes every write of that call and throws
  `rule_violation`, and the data version is not bumped. A script is checked once,
  at its end.
- A rule is re-evaluated for the instances written, and for every instance of
  its schema when a path it reads goes through a schema whose instances changed:
  a rule on `flow` reading `item.domain` runs again when an item changes. An
  `exists` rule runs again when an instance of its schema is written or deleted.
- `upgradeDataset` and `upgradeModule` check every rule on every instance; an
  upgrade that breaks one is refused, changing nothing.

A `checks` entry and a `unique` group take an optional `message`, saying in
words what they require. The message of a refusal names the instance at fault
and the rule, then gives that text, or what failed when the rule has none:

```
the "scflow.flow" with source "Plant", destination "Pharmacy", type "Order" breaks the rule "flow_type_end_domain": the domain of the flow type must be among the domains of the types of both actors
```

The instance is named by what survives the rollback: its qualified name, else
its `name`, else what its single-valued relations link, and its id only when it
has none of these.

`rule_violation` carries `details`: `rule`, `schema` and `key` of the first
breach, and `violations`, the list of every breach found, which an upgrade uses
to give the instances at fault.

## Declarations

Schema processing refuses with `constraint_violation` a rule name declared twice
on a schema, a `checks` entry with both or neither of `require` and `exists`,
`each` without `exists`, a path that crosses a relation to several instances, a
`unique` group naming a path, an array, a map or a generated relation, `acyclic`
on anything but a relation to the schema or an ancestor, and `set_once` with
`constant`, on an array or on a map. The schema of an `exists` that does not
resolve fails with `unknown_schema`. In a module, it is written like a property
type: a short name of the module, or a qualified one.

Not covered yet: rules declared on a facet are not evaluated, and a path does not
cross a virtual relation (see [limitations.md](limitations.md)).
