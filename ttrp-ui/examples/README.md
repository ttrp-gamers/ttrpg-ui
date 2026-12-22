# Lobby commands and monadic actions

A **command** is what a player types. An **action** is one reusable operation in its
`steps` array. `/roll` calls two actions: `rollDice` and `send`.

[chat.commands.json](./chat.commands.json) contains the complete JSON array for both
commands. The lobby currently reads `CHAT_COMMANDS` in
[chat.commands.ts](../src/pages/lobby/components/chat.commands.ts). Add new commands
there to make them available in chat and suggestions. Keep the JSON example in sync;
the app does not fetch it at runtime.

## How the two commands work

| Chat input | Inputs resolved by `createCommand` | Steps and chat output |
| --- | --- | --- |
| `/shrug oh well` | `text = "oh well"` | `append` adds the literal `suffix` with one space. `send` posts `result.get`. |
| `/shrug` | `text = ""` | `append` returns just the suffix, without a leading space. |
| `/roll 2d6+3 stealth check` | `dice = "2d6+3"`, `text = "stealth check"` | `rollDice` supplies a numeric total. `send` posts `result.description`. |
| `/roll` | `dice` is missing | The UI asks for dice before rolling. Reply with `2d6+3` or press Esc to cancel. |

For example, dice showing 4 and 4 produce this **runtime context entry**:

```json
{
  "result": {
    "get": 11,
    "description": "rolled 2d6+3 for stealth check: [4, 4]+3 = 11"
  }
}
```

To use that roll in another calculation, read `result` as a `number`. To post the
breakdown, read the same key as a `string` with `useDescription: true`. `/shrug`
omits that flag because its raw value is already the message.

## Writing a command in JSON

Each entry in the array has a lowercase `name` without `/`, a `description`, optional
`usage` for suggestions, and an ordered `steps` array. `usage` is display text;
the following fields control execution:

| Field | How to choose it |
| --- | --- |
| `id` | Give this occurrence of the step a distinct label for prompts and errors. |
| `execute` | Use the exact key from the [action registry](../src/pages/lobby/components/chat.actions.ts). |
| `args` | List arguments in the order the handler reads them. Use `[]` for none. |
| `args[].name` | Name a shared context entry. Reuse an earlier `supply.name` to read its output. |
| `args[].type` | Choose `string`, `number`, `boolean` or `json`. This is the type the handler receives after selecting the raw value or description. |
| `args[].isUserInput` | `true` consumes one positional word per distinct name, in step and argument order. If still missing at setup, ask the player. `false` requires context or a default. |
| `args[].value` | Optional typed literal stored only when the key is absent. Use different names for different constants. |
| `args[].prompt` | Optional question shown when user input is missing. |
| `args[].useDescription` | If `true`, read the description, falling back to the raw value. A numeric fallback will fail a `string` type check. |
| `supply` | Optional single output: `{ "name": "total", "type": "number" }`. Omit it if later steps do not need the result. |

Inline input splits on whitespace. Remaining words become `text` unless already
assigned. For an inline array use `[2,4,6]` without spaces. A prompt accepts the
entire reply for one argument. Invalid typed replies keep the prompt open.

If a supply is missing or its value is `""`, the executor tries `supply.defaultValue`,
then `supply.prompt`, then fails. A supply prompt resumes **after** the handler.
`0` and `false` are valid results. Reusing a supply name overwrites its prior value
when the handler returns a new one; use separate names to retain both results.

## Registry reference

Use these `execute` values in a step. Each item in the middle column corresponds
to one `args` entry, in order. The names are yours to choose; position matters.

| `execute` | Arguments in order | Output |
| --- | --- | --- |
| `rollDice` | Dice string such as `d20` or `2d6+3`, optional label string | Number with a roll breakdown. Supports 1-100 dice with 2-1000 sides. |
| `summation` | One or more numbers or numeric arrays (`json`) | Number, e.g. `Sum(7 + 3) = 10`. |
| `subtraction` | Two numbers: left, right | Left minus right. `substraction` is a legacy alias. |
| `greatestOf` | One or more numbers or numeric arrays | Largest number. |
| `smallestOf` | One or more numbers or numeric arrays | Smallest number. |
| `concat` | Parts in order | String joined without separators. |
| `append` | Base string, suffix string | String with a space before the suffix if the base is nonempty. |
| `getData` | Lookup key string | Value and description from `ctx.getUserData`. The lobby does not currently inject this service. |
| `send` | Message string | Posts the message, returns its text and seals undo history after success. Usually the last step. |

## Adding an action and calling it from JSON

If the existing actions can do the work, only add a command definition. For a new
operation, add a handler to the object returned by `createStepRegistry` in
[chat.actions.ts](../src/pages/lobby/components/chat.actions.ts). For example, this
handler converts an ability score to its modifier:

```ts
abilityModifier: (monad) => {
  const score = monad.asNumber(monad.first());
  if (score === undefined || !Number.isInteger(score)) {
    return monad.fail("Enter a whole number for the ability score.");
  }
  const modifier = Math.floor((score - 10) / 2);
  return monad.return(modifier, `Modifier for ${score} = ${modifier}`);
},
```

`first()` consumes one argument, `take(n)` consumes up to `n`, and `all()` consumes
the rest. `at(0)` inspects the original `{ get, description }` without advancing the
cursor. Check conversion failures against `undefined`, so zero stays valid.
Return the monad from every path. Inject external services through `ChatCommandContext`,
await them in async handlers, and call `sealHistory()` after irreversible effects
such as sending a message.

Once the handler exists, add this **one command object** to the array:

```json
{
  "name": "mod",
  "description": "Calculate an ability modifier",
  "usage": "/mod [score]",
  "steps": [
    {
      "id": "calculate",
      "execute": "abilityModifier",
      "args": [
        { "name": "score", "type": "number", "isUserInput": true, "prompt": "Ability score?" }
      ],
      "supply": { "name": "modifier", "type": "number" }
    },
    {
      "id": "post",
      "execute": "send",
      "args": [
        { "name": "modifier", "type": "string", "isUserInput": false, "useDescription": true }
      ]
    }
  ]
}
```

`/mod 16` would post `Modifier for 16 = 3`. `/mod` would prompt for the score.
The handler never needs to know the key `modifier`: the command chooses it.

## Running a definition outside chat

Given a parsed command object `command` and a registry from `createStepRegistry`,
use [monadExecutor.ts](../src/pages/lobby/components/monadExecutor.ts) to run it:

```ts
// For the exported "roll" command, omit dice to exercise the prompt.
let state = await runCommand(createCommand(command.steps, [], registry));
if (state.status === "needs_input" && state.pause) {
  const arg = state.pause.missingSpecs[0];
  state = await runCommand(state.resume({ [arg.name]: "2d6+3" }));
}
```

Keep the returned state for each prompt. `rollback("answer")` reopens the prior
accepted prompt; `rollback()` restores the state before step setup. Neither runs a
handler by itself. After a successful `send`, rollback cannot cross that boundary.
Run `npm test` from `ttrp-ui/` for the [execution and undo examples](../tests/monad.test.mjs).
