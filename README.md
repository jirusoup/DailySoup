# DailySoup

A cute Tamagotchi-inspired virtual pet game with a daily planner.

Take care of your **Soupling**, complete habits, play mini-games, and customize your pet!

## How to Play (Local)

1. Download or clone this repository
2. Open `index.html` in your browser  
   (Keep the whole folder together, including the HTML, CSS, JavaScript files, and `assets` folder.)

## How to Put This on GitHub

### Option A – Using the GitHub website (easiest)

1. Go to [https://github.com](https://github.com) and sign in
2. Click the **+** button → **New repository**
3. Name it `dailysoup` (or any name you like)
4. Click **Create repository**
5. On the next page, click **uploading an existing file**
6. Drag the entire contents of the `dailysoup` folder into the upload area:
   - `index.html`
   - `style.css`
   - All JavaScript files
   - `README.md`
   - `assets` folder (with everything inside it)
7. Click **Commit changes**

### Option B – Enable free online play (GitHub Pages)

After the files are on GitHub:

1. Go to your repository
2. Click **Settings** → **Pages** (left sidebar)
3. Under "Source", select **Deploy from a branch**
4. Choose branch `main` and folder `/ (root)`
5. Click **Save**
6. After a minute, your game will be live at:  
   `https://YOUR-USERNAME.github.io/dailysoup/`

## Current Features (Phase 1)

- New Souplings start as eggs and hatch after two hours, even while the game is closed
- Feed your Soupling from the purchased food inventory
- Hunger, Happiness, and Energy status bars
- Hunger reaches 0 after 12 hours; Happiness reaches 0 after 18 hours
- Hidden Health declines after Hunger stays at or below 10 for 6 hours
- Energy declines after either Hunger or Happiness stays at or below 10 for 6 hours
- Pet sprite changes to sad below 50 and angry below 35 in any status
- Status decay continues while the game is closed and is calculated from elapsed time
- Hidden cleanliness decreases over time; poop appears below 50, and the clean button restores it to 100
- The food bowl appears empty when Hunger is below 50
- The bedroom changes between day (8am–4:59pm) and night (5pm–7:59am) using the player's local time
- Add or delete real-life tasks and earn 5 coins for each completion
- Set tasks to repeat daily or weekly on selected weekdays; repeating tasks can be completed once per scheduled local calendar day
- Decay and care balance settings are configurable in `STATUS_CONFIG` in `game.js`
- Daily gift awards 5, 10, or 15 coins once per local calendar day
- Coin balance and daily gift claims save with the player profile
- Grocery shop sells Apple, Banana, Fried Egg, and Milk for 2 coins; Candy, Dango, and Popsicle for 5 coins; and Meat for 10 coins
- Purchased food stays in the player's saved inventory until fed; feeding adds the item's Hunger points and 10 Happiness
- Food images are stored in `assets/assets/shop/food` using the item filenames shown in the shop (for example, `apple.png`)
- Toys shop (Shop > Toys) sells Console for 25 coins and Rocking Duck for 15 coins (one-time purchases); owned toys appear on the home screen's toy button, and using one plays its gif (`playconsole.gif`/`playduck.gif`) once in place of the pet sprite and adds 25 Energy and 15 Happiness
- Announcements (a red dot appears on the notification icon until a player opens Notifications): edit `announcements.json` (a list of `{ "date": "YYYY-MM-DD", "title": "...", "message": "..." }`, newest first) and push to show messages to all players in the Notifications screen
- Progress saves in the browser
- Mobile-friendly layout
- Fishing mini-game: open Games, cast, and tap Reel when a fish bites. Small, Medium, and Large catches each have a 30% chance and award 1, 3, and 5 coins; Rare catches have a 10% chance and award 15 coins. Fish within a category are equally likely.
- Fishing images are in `assets/assets/shop/fishing`
- Catching a fish adds 10 Energy; staying above 50 Hunger for an hour earns 10 Happiness per additional well-fed hour

The fishing scene uses 180×320 coordinates. Adjust `bobberWater` in `fishing.js` to move the bobber's resting position.

## Coming Soon

- Daily Planner habits
- Clothes shopping and additional shop categories
- More mini-games
- Multiple Souplings

## Credits

Art by the creator of DailySoup  
Code structure by Grok
