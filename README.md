# Study Sync: start here

Study Sync is a study planner and AI tutor for high school and college students. It keeps classes and deadlines on a calendar, and helps with homework, flashcards, practice tests, summaries and video lessons.

This is a **test version**. It runs only on your own computer, payments are not real, and some parts are not finished.

## What you need

- A Mac or Windows computer
- Google Chrome
- A free [GitHub](https://github.com) account
- [GitHub Desktop](https://desktop.github.com)

## Set it up (once)

1. Accept the project invite in your email.
2. Open GitHub Desktop and sign in.
3. Choose **File > Clone repository**, pick **Study-Sync**, and click **Clone**. This puts your own copy on your computer.
4. Click **Show in Finder** (Mac) or **Show in Explorer** (Windows) to open the folder.
5. Start the website:
   - **Mac:** double-click **Start Study Sync (Mac)**.
   - **Windows:** double-click **Start Study Sync**.

   If your computer warns you about the file, check that it came from this project before you allow it.
6. The website opens at http://localhost:5180. If it does not load right away, refresh the page.

Keep the window with the text open while you use the website. Close it when you are done.

## Look around

Click **Look around first** on the homepage to try it with a sample class. You do not need an account.

- **Home:** what to do next
- **Calendar:** due dates, study days and the to-do list. Click work to edit it, or drag it to another day
- **Classes:** each class in the side menu has its own page
- **Files:** open a PDF, highlight it and ask about it
- **Study:** homework help, flashcards, tests, lessons and videos
- **Settings:** dark mode, colors, lettering, reminders and more

Anything you add stays in your own browser. Nobody else on the project can see it.

## Each time you work on it

1. **Get the latest version.** In GitHub Desktop, click **Fetch origin**. If the button changes to **Pull origin**, click it.
2. **Say what you are working on,** so two people do not change the same part.
3. **Make your changes,** then refresh the website to check that it still works.
4. **Save them.** Write a short note in **Summary**, such as "Made the buttons bigger", and click **Commit to main**.
5. **Send them.** Click **Push origin**. Nobody else sees your changes until you do this.

Send small changes often. It is much easier than one big change at the end of the week.

## Make changes with Claude Code

Open the project folder in Claude Code and say what you want in plain words, such as "make the calendar easier to read on a phone". Claude reads `CLAUDE.md` first, which explains how the project works and what has been decided.

You use your own Claude account for this.

## The AI inside the website

Without a key, the website uses Chrome's free AI. It needs a download of several GB, runs slowly on many laptops, and does not work on every computer.

For faster answers, you can use your own Claude API key. It costs money for each answer.

1. Make a file named `claude-key.txt` in the main project folder, next to **Start Study Sync**.
2. Paste your key into it, save it, and refresh the website.

**Never share a key.** Do not put one in the code, a message or a screenshot. GitHub Desktop is set to skip `claude-key.txt`, so leave that name as it is.

## If something goes wrong

| Problem | Try this |
|---|---|
| The page does not load | Check that the window with the text is still open, then refresh |
| The window shows an error | Study Sync may already be running. Close the other window and try again |
| On a Mac, the start file will not open | Open the Terminal app, type `bash` and a space, drag **Start Study Sync (Mac)** into the window, and press Return |
| Your change does not show up | Save the file, then refresh the page |
| You cannot see someone's changes | Click **Fetch origin**, then **Pull origin**. They also need to have pushed them |
| GitHub Desktop says there is a **conflict** | You both changed the same lines. Do not guess: talk to each other, or ask Claude Code to help you combine them |
| You broke something | In **History**, right-click the change and choose **Revert changes in commit** |
