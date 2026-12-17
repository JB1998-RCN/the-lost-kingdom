# The Lost Kingdom — Save System Test Build

## Run the game
1. Extract the ZIP file.
2. Open `index.html` in a modern desktop browser (Chrome or Edge recommended).
3. The **Adventure Save** panel is directly above the game. It contains Save Game, Load Game, Delete Save, and Start New Game.

## Test the save system
1. Move around and collect a few Golden Berries or Ancient Crystals.
2. Click **Save Game**. The status should say `Saved on this browser · verified`.
3. Refresh the page or close and reopen `index.html` from the same extracted folder and browser.
4. Click **Load Game**. Your position, health, inventory, quest progress, cave progress, enemies, chests, and other adventure state should restore.
5. The game also autosaves every 10 seconds after play begins and when the page is closed.

## Important
This test build stores saves in the browser's local storage, on the same device and browser profile. Browser privacy settings, private/incognito windows, clearing site data, or opening the game under a different file path/browser can prevent the same save from being available. For the cleanest test, keep the extracted game folder in one location and use the same Chrome/Edge profile. The save status reports whether browser storage is available and verifies each manual save after writing it.

`Delete Save` removes the local save. `Start New Game` asks for confirmation, then clears the save and restarts.


Update: The menu now labels the existing restore function as **Load Game**. It loads the same browser-local save slot and preserves compatibility with saves created by the previous Save/Continue version.
