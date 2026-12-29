# Sahamati सहमति

[![tests](https://github.com/anuzyadav/sahamati/actions/workflows/tests.yml/badge.svg)](https://github.com/anuzyadav/sahamati/actions/workflows/tests.yml)

Five servers must agree, even when some of them fail. Switch one off and watch the others vote.

**[Open it in your browser](https://anuzyadav.github.io/sahamati/)**

[![Sahamati: how servers agree on a leader](preview.jpg)](https://anuzyadav.github.io/sahamati/)

You can also download it and double-click `index.html`. Nothing to install, and it works offline. There is also a [PDF guide](Guide.pdf).

## How to use it

1. Wait a moment. The servers choose a leader, shown with a crown.
2. Press the leader to switch it off. The others notice, vote, and choose a new one.
3. Press Save an order. The leader copies it to the others. A solid square is safe on most servers.
4. Switch off three servers. The rest cannot get a majority, so nothing new becomes safe.

## How it works

The logic is in [`engine.js`](engine.js), apart from the page, with no libraries.

- This is a model of Raft, a method from 2014 that many databases use.
- Each server waits a random time. If it hears no leader, it asks for votes. More than half of the votes make a leader.
- Every election has a number, called a term. A leader with an older term steps down.
- An order is safe when more than half of the servers have it. A server with missing orders cannot win a vote.

## What it cannot do

- It is a teaching model. Messages are never lost here, except to servers that are off.
- It leaves out snapshots and changing the number of servers.

## Tests

```
npm test
```

## Credits

Fonts: Kurale, Karma, SIL Open Font License 1.1.

Developed by [Anuz Yadav](https://www.instagram.com/anuzz_yadu/). MIT licence.
