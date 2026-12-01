# Little by little

A dependency-free, static savings and spending tracker with a virtual dragon companion.

## Publish with GitHub Pages

This folder is ready to use as the root of a GitHub repository. In the repository's **Settings → Pages**, choose **Deploy from a branch**, select the `main` branch and `/ (root)`, then save. No build command or server is needed.

The default goal is a $60 Pokémon booster box with a suggested six-week deadline. Edit the goal, amount, deadline, and dragon name with the **Edit** button. Log money in or out with a name and amount, and the complete transaction history stays on the page. The goal, dragon, balance, and history are saved in the browser's `localStorage`. The dragon grows with progress and reaches level 100 at the target. After 18 hours without a money-in entry, an on-page warning appears. She gets hungry after 24 hours and loses one heart for each additional day she stays hungry. Logging money in restores one heart (up to five) and starts a new care timer. At zero hearts she rests and can recover when money comes in. Care timing updates while the page is open and catches up when it is reopened. The tracker records practice amounts and does not connect to a bank or move real money.
