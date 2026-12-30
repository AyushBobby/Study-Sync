# Study Sync: start here

Study Sync is a study planner and AI tutor for high school and college students. It keeps classes and deadlines on a calendar, and helps with homework, flashcards, practice tests, summaries and video lessons.

This is a **test version**. It runs only on your own computer, payments are not real, and some parts are not finished.

## Run the downloaded edition

Extract the whole folder. Stop other copies of Study Sync on port 5180. Use Chrome on Mac or Windows. No GitHub login or build step is needed for the extracted app. GitHub Desktop is optional for contributors.

For a quick start, open **Study Sync Portable.html** directly in Chrome. Keep the file in the same location. File storage varies by browser, is separate from localhost and can be lost when moving the file or clearing browser data. Export important decks first. The portable build supports local planning and review without a server. Cloud AI and calendar subscriptions require a launcher. PDF and image tools can require an internet connection to load libraries.

Start the full website
   - **Mac:** double-click **Start Study Sync (Mac)**.
   - **Windows:** double-click **Start Study Sync**.

   If your computer warns you about the file, check that it came from this project before you allow it.
6. The website opens at http://localhost:5180. If it does not load right away, refresh the page.

Keep the window with the text open while you use the website. Close it when you are done.

## Look around

Click **Try a sample class** on the homepage to try it with a sample class. You do not need an account.

- **Home:** what to do next
- **Calendar:** due dates, study days and the to-do list. Click work to edit it, or drag it to another day
- **Classes:** each class in the side menu has its own page
- **Files:** open a PDF, highlight it and ask about it
- **Study:** homework help, flashcards, tests, lessons and videos
- **Settings:** dark mode, colors, lettering, reminders and more

Anything you add stays in your own browser. Nobody else on the project can see it.

## New in the cross-platform edition

- My week shows logged focus minutes, an adjustable missed-deadline window and a seven-day forecast. Pick a forecast date to open the calendar.
- Quick quiz uses your existing flashcard pairs. Answers affect review timing. Try the sample biology deck on a new guest profile. Retry only missed cards.
- Share deck exports a reviewed JSON copy. Study → Import deck adds a new copy without previous review history. Decks support up to 1,000 cards and 4 MB. The regular account JSON download is a separate format.
- Search checks the contents of saved cards. Storage failures show a warning.
- Both desktop launchers start the browser only after the local server starts. The browser opens to localhost using the same port as the earlier edition.
- To rebuild the single-file edition after source changes, run `python tests/portable.py` from the project root. To run the same browser tests with PowerShell 7 or the standalone file, set SERVER to pwsh or file. The default uses Perl.

## Earlier improvements

- Home now uses the same completion and Undo logic as Calendar, including repeating tasks.
- Plan my time splits a budget into sequential estimates in priority order. Choose one block at a time. Task dates never change. The active timer survives a refresh. Use Finish to record whole minutes or discard the session. Marking a task complete outside Finish clears the timer without recording minutes. Time estimates follow checklist progress, so logging minutes alone does not mark tasks done.
- Bulk paste in Flashcards accepts up to 300 distinct pairs. Type an optional recall attempt before revealing an answer. Only your self-rating affects review scheduling.
- The grade preview uses the same weights as the target calculator. Only enter an overall score for the ungraded portion. The preview never changes official marks.
- Export upcoming deadlines from Settings as an .ics snapshot. Repeated imports may duplicate events in some calendar apps.
- Browser tests live in tests/smoke.py. Run with Python 3, Perl and Playwright Chromium installed. Set CHROME_BIN to use an existing browser. Tests use an isolated browser profile, a separate local port and no live AI.

## Each time you work on it (contributors with a Git checkout)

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
