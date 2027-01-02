# Play together

[Handbook](README.md) · [First mission](player-walkthrough.md#clear-break-room) · [Pair a controller](#pair-a-controller) · [Button guide](#button-guide) · [Troubleshooting](#troubleshooting)

**Got an invite?** Open the game or the game link your host sent. Choose **Online**, paste the full invitation into **Paste invite** and select **Use invite**. Check the server and five-character room code. Enter the room password last, then select **Join with code**. [Ready up and start a mission](#join-and-start-a-mission).

| Who’s playing? | Where to start |
| --- | --- |
| Just me, with a controller | [Pair the controller](#pair-a-controller), then choose **Start digging** or **Continue**. |
| Two to four people at one computer | [Same screen](#one-screen) with controllers, a keyboard or both. No network needed. |
| Friends on the same home network | [Host on a PC or Mac](#same-home-network). Guests can use a browser, including on a phone. |
| Different homes, separate LANs or mobile data | [Use a shared server](#different-networks-or-the-internet). Everyone connects to the same address. |
| I want to watch or join later | [Spectate or take a seat](#watch-or-join-late). |

An online room holds **four players and two spectators**. Each online player needs a separate device. One crew can include a Windows PC with an Xbox pad, a Mac with a PlayStation pad, an iPhone and an Android tablet. Players sharing a screen play locally.

## Open the game

Use the same build for everyone, including the server. This guide covers **protocol 12**. Get the matching package and `SHA256SUMS.txt` from [Releases](https://github.com/Protonmatter/rubble-republic/releases) when available, or use a trusted host’s browser version. A feature on the main branch may still be awaiting release.

| Device | First launch |
| --- | --- |
| Windows PC | Check [Settings → System → About → System type](https://support.microsoft.com/en-us/windows/experience/compatibility/32-bit-and-64-bit-windows-frequently-asked-questions). Use `win-arm64` for an Arm processor or `win-x64` for x64. Extract the entire ZIP and run `Rubble Republic.exe`. |
| Mac | Check [Apple menu → About This Mac](https://support.apple.com/en-us/102767). Use `mac-arm64` for an Apple chip or `mac-x64` for an Intel processor. Unzip and open `Rubble Republic.app`. |
| Linux PC | Extract the matching `linux-x64` or `linux-arm64` archive. Open a terminal in the extracted directory and run `./rubble-republic`. |
| iPhone or iPad | Open the game link in Safari. Try landscape for more space. Use [touch](#touch-controls) or a compatible paired controller. |
| Android phone or tablet | Open the link in Chrome. Dismiss the keyboard after entering the room details. Rotate to landscape and try touch or a paired controller. |
| Desktop browser | Open the server’s game link. For offline play, open the downloaded `rubble-republic.html` directly. The desktop app includes a local server. The HTML file needs an existing server for network play. |

**Check your download before extracting it.** In the download folder, run the command for your system. Replace `PACKAGE` with the archive filename.

- Windows PowerShell — `Get-FileHash -Algorithm SHA256 .\PACKAGE`
- Mac Terminal — `shasum -a 256 PACKAGE`
- Linux terminal — `sha256sum PACKAGE`

Compare the result with the hash beside that filename in `SHA256SUMS.txt`. Stop if the values differ. If your system blocks launch, keep its protections in place and use a trusted browser version while you verify the package.

## Pair a controller

Pair each controller with the **device running the game**. You can mix Xbox and PlayStation pads. Support depends on your operating system, browser and controller model. You won’t need to run the game on a console.

### 1. Connect by cable or Bluetooth

On a computer, try a USB **data** cable first if your controller and operating system support it. A charging light alone doesn’t confirm a data connection. For Bluetooth, unplug the cable and follow the row for your controller.

| Controller | How to enter pairing mode |
| --- | --- |
| [Xbox Wireless Controller](https://www.microsoft.com/en-us/windows/tips/controller) with Bluetooth | Press **Xbox** to turn it on. Hold the small **Pair** button for about three seconds until the Xbox light flashes. Older models may require USB. [Check Apple’s supported models](https://support.apple.com/en-us/111101). |
| [PlayStation 5 DualSense](https://www.playstation.com/en-us/support/hardware/pair-dualsense-controller-bluetooth/) | Turn the controller off. Hold **Create** to the left of the touchpad, then hold **PS** with it until the light bar blinks. USB-C is the wired option. |
| [PlayStation 4 DUALSHOCK 4](https://www.playstation.com/en-us/support/hardware/ps4-pair-dualshock-4-wireless-with-pc-or-mac/) | With the controller off, hold **SHARE** and **PS** together until the light bar flashes. On Windows, use a compatible Micro-USB data cable or Sony’s USB wireless adapter. |

### 2. Choose the pad on your device

- **Windows 11** — Open **Settings → Bluetooth & devices**, enable Bluetooth, select **Add device → Bluetooth** and pick the controller.
- **Mac** — Open **System Settings → Bluetooth** and select **Connect** next to the controller.
- **iPhone or iPad** — Open **Settings → Bluetooth**. Tap the controller under **Other Devices**. [Apple’s pairing guide](https://support.apple.com/en-us/111099) also covers reconnecting.
- **Android** — Touch and hold **Bluetooth** in Quick Settings, then tap **Pair new device** and choose the pad. [Some devices show Available devices instead](https://support.google.com/android/answer/9417604?hl=en).
- **Linux with GNOME** — Open [Bluetooth settings](https://help.gnome.org/gnome-help/bluetooth-connect-device.html), turn Bluetooth on and select the controller. Driver support varies.

### 3. Check the connection in the game

Bring the game to the front and press a direction on each pad in turn. Open **Same screen** and watch the **Gamepads** count as you connect each pad. Some [browsers require a button press](https://developer.mozilla.org/en-US/docs/Web/API/Gamepad_API/Using_the_Gamepad_API) while the page is visible. For browser controllers, prefer the HTTPS game link. A plain HTTP page on a LAN can lack [access to gamepads](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Secure_Contexts/features_restricted_to_secure_contexts).

**Try solo play.** Return to the title. Choose **Start digging → Normal → Declare independence** for a new profile or **Continue** for an existing one. After the briefing, move with the left stick, jump with **A / Cross**, then open and close the menu with **Menu / Options**. Keep a keyboard or touchscreen handy for names, codes and passwords.

## One screen

Choose **Same screen** from the title. Select the row that matches what’s plugged in. Wait for gameplay and close any menus before joining with each additional pad.

| Setup | Selection | Who controls whom |
| --- | --- | --- |
| Two to four pads | **Start with gamepads** | The first pad controls P1. On each extra pad press Xbox **Menu** or PlayStation **Options** once, in turn, to join. |
| One keyboard and one to three pads | **Keyboard + gamepads** | P1 uses the full keyboard. Press **Menu / Options** on each pad to take the next open seat. |
| Two people on a keyboard, with up to two pads | **Share a keyboard** | P1 uses the left keys and P2 uses the right. Each pad can join with **Menu / Options**. |

During local play **F2** toggles the second keyboard player. The left player uses **WASD**, **Space**, **F**, **G**, **H** for movement, jump, fire, special and melee. The right player uses **arrows**, **Enter**, **Quote**, **Semicolon**, **L** in that order. See [all keyboard shortcuts](player-walkthrough.md#controls-within-reach).

**Replacing a controller mid-game?** Disconnect the old pad, connect the new one and return to play. If it gets a different controller number, press **Menu / Options** on the new extra pad. It takes the first disconnected controller seat. If the old number was reused, the pad already has its seat and Menu opens the pause screen.

**Check seats before leaving spawn.** Take turns jumping. Each person should move a different hero. If all four seats are in use, pause and choose **Dismiss an AI teammate** if available. The camera splits as players separate. Move together to reunite, or use **Regroup at spawn** at Home Turf. Everyone on one screen shares the local profile.

## Button guide

The same actions work solo, in local co-op and in online missions. Prompts may use Xbox labels on either controller. Read **Start** as **Menu / Options**. The game expects the [standard gamepad layout](https://www.w3.org/TR/gamepad/). System shortcuts may intercept some buttons.

| Action | Xbox | PlayStation | Touch |
| --- | --- | --- | --- |
| Move, aim or climb | Left stick or D-pad | Left stick or D-pad | Left thumb |
| Jump | A | Cross | JUMP |
| Fire | X or RT | Square or R2 | FIRE |
| Special | Y or RB | Triangle or R1 | SPEC |
| Melee, dig or lift | B | Circle | DIG |
| Taunt or hold for belt | LB | L1 | ! |
| Reserve action at rank III | LT | L2 | ALT |
| Mark or give an order | Click left stick | L3 | PING |
| Skip a briefing | View / Back | Create / SHARE | SKIP |
| Pause locally or open room menu | Menu | Options | II |

In menus use the first controller. Press **Up / Down** to move, **Left / Right** to change a selection, **A / Cross** to confirm and **B / Circle** to go back. **Controls** lets you rebind the full keyboard layout. Controller assignments follow the layout above.

### Touch controls

Tap the game to show the controls. Put your left thumb on the left half of the screen and slide to move. Keep it down while you press **JUMP** or **FIRE** with the other thumb. Hold Down and tap **DIG** to cut below you. Hold **!** and tap **DIG** to cycle tools, then tap **SPEC** while still holding **!** to use one. Tap **PING** to mark a target. Tap **II** to open the menu. Touch provides one set of controls per device.

## Same home network

Use this route on a trusted private LAN. A computer on Ethernet and a phone on Wi-Fi can play together if the network lets them reach each other. The desktop app serves both the game page and the room. Keep it open and awake.

1. **Host on a computer.** In the desktop app choose **Online**, enter **Your name** and **Room name**, then set a temporary password. Choose **Hide from the room list** to keep it out of the public list. Select **Host on this computer**. The address field is for joining or using a separate server.
2. **Get the address.** Open the room menu with **Esc**, **P** or **Menu / Options**. Read **Friends on your network join** and **Room code**. If the menu lists several addresses, use the host’s active home Wi-Fi or Ethernet address. Copy the exact port shown, usually `7777`. A busy port can make it change. If the menu shows only a port, find the computer’s IPv4 address in the active network’s connection details and add the displayed port.
3. **Send the game link and invite.** If the address is `192.168.1.20:7777`, the browser link is `http://192.168.1.20:7777/`. Select **Copy invite** for the room details. If it picked the wrong adapter, send the correct address and room code manually. Send the password separately. Replace this example address with yours. `localhost` and `127.0.0.1` point back to the guest’s own device.
4. **Guests on phones or computers** open that link. In **Online**, leave **Server address** empty when playing on the server that loaded the page. Alternatively, in the desktop app enter the exact `192.168.1.20:7777` shown by the host. [Join the room](#join-and-start-a-mission).
5. **Check the connection.** Everyone should see their own name in **Roster & voting**. If a guest cannot open the game page at all, [check the network first](#troubleshooting).

**Room privacy.** The built-in server uses unencrypted HTTP and WebSocket. Hiding a room only removes it from the list. Anyone with the code can join if you leave the password blank. Pick a unique password of up to 24 printable ASCII characters. Spaces inside a password are fine. The game rejects spaces at either end, accented letters and emoji. Share the password separately from the invite.

Leave router port forwarding off. Leaving a room that you hosted **on this computer** ends that server’s matches for everyone.

**Already playing solo?** Pause and choose **Open to friends** to bring the current run into a room. Finish a results screen first and dismiss any AI teammates. If you have other local players, start an online room from the title with a separate device for each person.

## Different networks or the internet

Use this route for different homes, mobile data, separate LANs or isolated guest Wi-Fi. You need a shared, reachable game server, also called a relay. Ask whoever runs it for the **HTTPS game link**. If your group is setting up its own, start with the [hosting guide](hosting.md). The addresses below are examples.

| Where to enter an address | Example |
| --- | --- |
| Browser address bar | `https://play.example.org/` |
| **Online → Server address** in the desktop app | `https://play.example.org` or `wss://play.example.org` |
| **Paste invite** in the game | `Rubble Republic  wss://play.example.org  Room ABCDE` |

1. **One person creates the room.** In a browser, open the HTTPS game link and choose **Online**. Clear any old **Server address** so the game uses that site. In the desktop app, type the full HTTPS address instead.
2. Set your name, room name and a unique password of up to 24 printable ASCII characters. Use **Hide from the room list** if only invited friends should see the room details. A blank password lets anyone with the code join. In the browser select **Open a room**. In the desktop app select **Open on server**. **Host on this computer** starts a separate local server. Select the button explicitly if you’re using a keyboard.
3. Open the room menu and select **Copy invite**. Send the HTTPS link to browser guests and the copied invite to everyone. Check that the invite names the shared server. If copying is unavailable, read out the server and code. Share the password privately.
4. Everyone else follows [Join and start a mission](#join-and-start-a-mission). Each person uses their own device and its first controller, keyboard or touch controls. **Menu / Options** opens the room menu online.

Include `https://` or `wss://` in **Server address**, followed by the server name and any supplied port. Leave off page paths, query strings and account details. A [secure game page requires a secure connection](https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API/Writing_WebSocket_client_applications). If the browser warns about a certificate, stop and check the link with the operator.

**Two private networks with an existing route** can use a common private relay if both sides are allowed to reach its address and port. Test the game page from both networks. If it fails, use the shared HTTPS service. Friends joining an internet relay do not need inbound router rules.

## Join and start a mission

1. Open **Online** and set **Your name**. Use a nickname of up to 14 printable ASCII characters that your crew will recognize.
2. Paste a trusted invite and choose **Use invite**. Verify **Server address** and **Room code**. You can also enter both manually. **Use invite** clears any previously entered join password.
3. Enter the password in the **Join** section. Select **Join with code**. For a listed room you can instead choose **Refresh** under **Open rooms** and select it. Enter the password first if it shows **locked**. A hidden room needs the code.
4. At **Home Turf** open **Room menu → Roster & voting** with **Esc**, **P**, controller **Menu / Options** or touch **II**. Look for **(you)** beside your name. For a first game choose **Campaign**, an available **Hero**, **1. Break Room** and **Normal**.
5. Each player, including the host, chooses **Submit & ready**. **Wait** takes you out of ready status. Check for **READY** by each player. The host selects **Launch vote**. A new host proposal for job, site or difficulty, or sharing a Workshop map, clears readiness. Submit again after a change.
6. The crew votes on job, site and difficulty separately. The host wins a tie if their choice is among the leaders, then seat order decides any remaining tie. Each player keeps their own hero choice where the job permits it. [Clear Break Room](player-walkthrough.md#clear-break-room) together.

**Play continues while the online menu is open.** Move somewhere safe before checking the roster. On a keyboard, press **Enter** to type a message, then **Enter** to send or **Esc** to cancel. To mark a target, tap **Q**, click the left stick or tap **PING**. At the results screen **Jump** or **Fire** votes for next, **Special** for replay and **Melee** for home.

### Watch or join late

Use the same server, room code and password. Choose **Spectate** to watch without a player seat or campaign credit. In **Roster & voting**, select **Follow** beside a player or **Watch the crew** for the group. At Home Turf choose **Take a free seat** when space opens. For a mid-mission entry, use **Join with code** directly if a player seat is free.

### Leave, reconnect and keep progress

- **Leaving** — Choose **Room menu → Leave the room**. On a dedicated relay another active player can become host. Check for **HOST** in the roster. Spectators alone cannot keep the room open. A relay restart ends the room.
- **Lost connection** — If the rejoin message appears, wait up to 30 seconds. Opening another menu cancels recovery. After a successful rejoin check your fresh seat. If retries end, use the latest invite again. The message **Server closed. Playing on alone.** means your game has switched to local play. Create or join a room to reunite.
- **Saving** — Guest players keep eligible campaign clears earned with the crew. The host’s previous history stays on their device. Use **Options → Save & recovery → Export progress** before switching devices, browsers or server websites. [Restore a save or recover from Session only](player-walkthrough.md#protect-your-save).

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| The host can play but my phone cannot load the LAN link | Join the same private network, check the port and try another listed LAN address. [Client isolation](https://www.asus.com/support/faq/1044821/) can block devices even on the same Wi-Fi. Try the shared HTTPS server on a guest or managed network. |
| The host computer rejects a LAN connection | Keep the firewall on. On Windows, allow the trusted game app only on a private network using [Windows Firewall](https://support.microsoft.com/en-us/windows/security/firewall/risks-of-allowing-apps-through-windows-firewall). On Mac, check [Local Network](https://support.apple.com/guide/mac-help/control-access-to-your-local-network-on-mac-mchla4f49138/mac) under **System Settings → Privacy & Security** and the game’s incoming connections under **Network → Firewall → Options**. On iPhone or iPad, check [Local Network permissions](https://support.apple.com/en-us/102229) if prompted. |
| The page opens but **Server unavailable** appears | Clear a stale address if using the server’s own game page. Check HTTPS or WSS on the internet. Select **Refresh**. If everyone sees the same failure, ask the operator to check the WebSocket connection. |
| **No room with that code** or an empty list | Check the exact server and port with the host. Ask for a fresh code. Hidden rooms never appear under **Open rooms**. |
| **Wrong password** | Re-enter it under **Join** after using the invite. Match uppercase and lowercase letters exactly. If creating a room, avoid emoji, accented characters and spaces at either end. |
| **Version mismatch** | Check for the same release on every device and the relay. Close old tabs and reload the current server page. |
| **That room is full** | Ask whether a player or spectator spot is open. If all four players are present, try **Spectate**. |
| I can’t vote or launch | Return to Home Turf, check that you have a player seat and look for everyone’s **READY**. Only the current **HOST** can launch. |
| A paired pad is missing or buttons are swapped | Focus the game and press a direction. Check **Same screen** again. Try a data cable, an HTTPS page or the desktop app. If a system remap is active, test the default layout. Keep touch or keyboard as a fallback. |
| One hero responds to both keyboard and pad | For two separate local players, choose **Same screen → Keyboard + gamepads**. Press **Menu / Options** on the pad during play. |
| Play stalls on mobile | Keep the game visible, avoid switching networks mid-run and try **Options → Picture & accessibility → Low**. If disconnected, wait for the recovery message. |

[All controls and first missions](player-walkthrough.md) · [Room rules and reconnect timing](rfc/RR-0002-netcode.md) · [Set up a server](hosting.md)
