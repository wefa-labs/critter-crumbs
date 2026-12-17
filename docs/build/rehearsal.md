# Rehearsal run sheet

Use the [protected mainnet Preview](deployment.md#rehearse-on-mainnet-in-preview) for rehearsals. Share the exact Preview address with the group and use synthetic data. Save [crittercrumbs.app](https://crittercrumbs.app) for production.

For the first live allocation, rehearse with about six contributors on the protected mainnet Preview. Use fake statements and predetermined example scatters. Keep results within the burrow. Use the Preview address throughout, including for the solo smoke test below. The Chiado timings in the historical instructions do not predict mainnet finality.

Confirm that statements stay hidden during gathering and that nobody can open a scatter early. Replace one scatter, leave one participant without a scatter, and compare the latest expected totals, CSV and result hash on independent devices after release. Stop on missing receipts, unreadable scatters or any mismatch. The production access target is December 17, 2026. The live feast has no fixed date.

## Readiness checked on 12 October 2026

In October the hosted testnet passed read-only checks against Chiado and Base Sepolia. Those checks covered the first eight migrations and the former testnet configuration.

Run the solo smoke feast below before inviting the group: these checks do not prove a new live registration, encrypted scatter or timed key release. Browser rehearsal tests use the local mock stack; they cannot supply that live proof. Use fake statements and a test allocation, with at least three connected members for the people feast. Keep “Who sees the result?” on “Burrow only”: hosted public-result recording is disabled in this build. Connecting and scattering need no funds.

Check for “Beta · Mainnet rehearsal” on Preview. If you see “Live · Mainnet”, stop and check the URL. Complete the [Preview preflight](deployment.md#rehearse-on-mainnet-in-preview) before inviting the group.

## 1. The day before: a solo smoke feast

**Who:** Afolabi, about 40 minutes.

Verify registration, encryption, key release and the local tally on the protected Preview before inviting the group. Keep results within the burrow.

1. Open the protected Preview in a desktop browser that has MetaMask or another extension. Connect, give a name and keep a critter.
2. Create a burrow with only you in it.
3. Set up an options feast with four options. Close gathering 20 minutes from now and scattering 10 minutes after that. Leave "Who sees the result?" on "Burrow only", as the form first stands.
4. Open the feast once. Leave “Setting the table” open while it checks for confirmation. Gathering starts automatically when the registration is final. Back stops future checks and leaves the draft available. After 30 pending responses, choose “Keep checking” to continue. If a connection error appears, retry manually. If the Gathering deadline passes first, start a new draft with later times.
5. During gathering, write a statement for each option.
6. When scattering opens:
   1. Read the statements, then give all your crumbs.
   2. Confirm. If your extension requests a network switch, verify it says Base on the mainnet Preview before signing. Expect "Scattered.".
   3. Change the scatter once and save again. The latest one counts.
7. When scattering closes:
   1. The circle dims, then "The feast is being laid out" appears.
   2. Wait for the key release. Record the time and any errors.
   3. The feast plays, and the results settle.
   4. Download the CSV.

**Pass:**
- every step above works;
- the CSV's totals match your scatter.

**If something fails:**
- note the time and the step;
- a registration or key release problem is for the Shutter team, who check their logs by time;
- if the results say "Nobody scattered, so there's nothing to share out.", your scatter was saved and could not be opened. That is a problem with the key, not a missing scatter;
- for anything else, Vercel's function logs show the address and the status of the request that failed, and no more: the store writes no messages of its own.

## 2. What each member needs

Send this before the rehearsal.

- **On a phone:** try Connect with Reown from the invited browser, then return after signing. Also check the browser inside your account app.
- **On a computer:** use a browser with one of those extensions.
- **Connecting** signs a short message. It costs nothing.
- **Scattering** may ask you to switch to Base on the mainnet Preview. Check the network before signing.

## 3. The rehearsal

1. **People feast.**
   - The creator adds every member by address or ENS name. There must be at least three.
   - The creator leaves "Who sees the result?" on "Burrow only".
   - Everyone writes a fake statement during gathering.
   - Gathering and scattering can be short, for example 30 minutes each.
2. **Options feast:** four fake options, the same way.
3. **The feel checklist.** Each person runs Game Design §10 on their own phone:

| # | Check | Pass | Notes |
|---|---|---|---|
| F1 | A tap replies on the same frame: the count changes and the critter bumps before the finger lifts | | |
| F2 | A 100-crumb pour empties in 3–4 s and stops within ± 2 crumbs of where you meant | | |
| F3 | The pour sounds like a pour on iOS Safari and Android Chrome | | |
| F4 | Minus feels as good as plus | | |
| F5 | The heap reads as progress from arm's length; empty is unmistakable | | |
| F6 | Idle critters look alive on video and still in a screenshot | | |
| F7 | No critter looks sad at the results | | |
| F8 | The feast plays in under 8 s, the numbers are readable at the settle, and Skip to results works from the first frame | | |
| F9 | With Still critters on, only crossfades move | | |
| F10 | With Sounds off nothing is confusing; with Music on, which is the default, nobody asks how to turn it off | | |
| F11 | 30 fps or better on the slowest phone with a pour running | | |
| F12 | Nobody notices the moment 3D replaced the portraits | | |

4. **Trust checks:**
   - every device shows the same totals and the same Result fingerprint;
   - the burrow is told who did not scatter;
   - the CSV downloads and matches the results.
5. **Worth trying:**
   - change a scatter after saving;
   - one person on a computer while the rest are on phones;
   - Still critters on;
   - Sounds off, and Music off;
   - on a phone, whether the first tap starts the sound, with the silent switch off and on.

## 4. After

- Write down every issue. Decide for each: fix before October, or accept it knowingly. File the fixes as issues.
- Record the outcome before making a separate [production decision](deployment.md#moving-production-to-mainnet).

## Known rough edges on testnet

- **Opening a feast takes a few minutes,** while the registration finalizes.
- **Chiado runs on one node** and has had outages of a few hours. If the key is late, the feast waits and polls; nothing is lost. If Shutter cannot be reached at all, the waiting screen says "Something went wrong. Nothing you did was lost." and asks again every minute.
- **A lost registration means cancelling the draft and setting the feast up again.** The adapter never registers twice on its own.
- **Do not deploy while a feast is running.** A page left open across a deployment goes blank the next time it opens a feast or starts reading. Reloading it brings it back.
- **Results stay with the burrow.** On a feast set to "Public", members still see the result, but a visitor with the link never does: nobody can record one from this build.
- **Use the configured origin.** Open rehearsal links on the protected Preview. Production links use `https://crittercrumbs.app`. Writes from a different origin fail.
- **ENS names come from a free public RPC.**
