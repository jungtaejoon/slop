Paste an error message into an AI as-is and you usually get a long explanation plus five possible fixes at once. For someone still learning, that makes it harder to know what to do first. This prompt fixes the shape of the answer: one sentence of meaning, one likely cause, one thing to try.

## The prompt

```
I was [what you were doing, e.g. following a Python course and running my first program], and I am a beginner.
Explain the error message below. Answer in exactly this order and length.

1. Meaning: one sentence in plain words saying what this error is telling me. If you use a technical term, add a short explanation in brackets.
2. Where to look: quote the single most important line of the message as written, and point out the file name and line number if there is one.
3. Most common cause: only one. If you are not sure, label it "guess".
4. Try this first: only one thing. Give the exact command to type or the exact place to change, so I can follow it as written.
5. If that fails: name one thing I should paste so you can narrow it down (for example, the 10 lines of code around that line).

Do not give a list of other fixes, background theory, or a full rewrite of my code unless I ask.
Do not invent anything the message does not show (my file contents, installed versions and so on). Say you don't know instead.

Error message:
[paste the whole thing here, unedited]
```

## How to use it

- Paste the whole message without trimming it. The line that matters is often near the bottom.
- Before pasting, remove passwords, API keys and any path that contains your name.
- If step 4 does not work, paste what step 5 asked for and just say "that didn't work".

## What is good

- One action at a time, so you can tell which change fixed it.
- Step 2 slowly teaches you which line of an error message to read.
- It is not only for code. It works on printer errors, spreadsheet formulas and installer failures too.

## What is weak (honestly)

- The "most common cause" may not be your cause. With a rare cause you need two or three rounds, which is slower than getting a list.
- The AI cannot see your computer. The command in step 4 may not fit your setup, and it is safer to ask what a command does before running anything that deletes files or uses admin rights (sudo).
- It is frustrating for experienced people, who are faster with the full list of fixes.
- This has not been tested side by side across many errors. It is a template built on the idea that a fixed answer shape confuses beginners less.

Try it on the last error that stopped you and say how it went. Did the one-step-at-a-time answer help, or did it feel too slow? Gem or slop?
