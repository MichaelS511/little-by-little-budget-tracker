# Little by little

A small, dependency-free savings goal and virtual dragon website for Sophie.

## Publish with GitHub Pages

Copy `index.html`, `styles.css`, `app.js`, `pet-creatures.png`, and `pet-dragon.png` into the root of a GitHub repository. In the repository's **Settings → Pages**, choose **Deploy from a branch**, select the branch and `/ (root)`, then save. No build command or server is needed.

Use **New pet** to choose a Dragon, Pegasus, Unicorn, Phoenix, or Griffin and set its savings goal, target amount, and deadline. Use the picker to switch between pets. Each one has its own mood, growth, balance, and recent activity. Use **Edit** to change a pet's type or deadline without losing its savings.

The dashboard warns you three calendar days before an unfinished goal is due. If the deadline passes with money still to save, that pet gets hungry and tired, and its glow fades. Complete the goal or move the deadline to help the pet recover. The browser stores each pet and its goal in `localStorage`. The tracker uses pretend money and does not connect to a bank or move real money.
