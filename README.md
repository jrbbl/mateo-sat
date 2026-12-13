# Mateo · SAT training

Daily 15–20 minute SAT practice site for Mateo, hosted on GitHub Pages.

- `index.html` – the whole app (practice sessions, mastery units, dashboard).
- `bank.json` – extra Reading & Writing questions added by the weekly update. Each item: `{"id","skill","level","stem","choices":[correct, wrong, wrong, wrong],"explanation"}`.
- `apps-script/Code.gs` – the Google Apps Script that saves progress to the "Mateo SAT Progress" Google Sheet.

Progress is stored in the Google Sheet, not in this repository.

## Feedback data
Each answer in a session log has `feel` ("easy" / "ok" / "hard"), which Mateo must pick after every question. The last item of each session's answers is `{"skill":"_session","feel":..., "comment":...}`: his rating of the whole session and an optional comment. Skills start at level 2 and a unit is mastered at level 3. A skill moves up a level immediately when he gets 80%+ and rates most of its questions easy.
