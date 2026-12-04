# Unlock ladder

## What it does

When someone enters a wrong PIN, password or code for a locked element too many times, the lock asks them to wait before trying again. The unlock ladder replaces part of that waiting with small challenges, so a person who really owns the lock can get back in sooner, while guessing stays slow.

## How it works

1. After five wrong attempts the element waits, starting at 30 seconds and doubling up to one hour for repeated failures.
2. While waiting, the person can take a challenge instead. Challenges come in a fixed order: name a **dim sum** dish from its photo, solve **ten sums**, hit the **moles** on a 3 by 3 grid, and finally wait out the **clock**.
3. Five wrong dish answers move on to the sums. In School mode the ladder starts at the sums.
4. Challenge use is limited to three per hour, and every answer is graded in the main process, never in the page.

## Current state

Built: waiting with growing delays, the dish, sums and moles challenges, the clock, the hourly limit and the School mode start.

In progress: the complete ladder exercised end to end in a built application, and one-time server-side tokens for every challenge.

## Suggested articles

- [Built-in authenticator](authenticator.md)
- [School mode](school-mode.md)
- [Dim sum surprise and catalogue](dim-sum.md)
