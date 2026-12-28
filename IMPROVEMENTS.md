# Making the site better

What could make this site much stronger, agreed 2026-12-28. Tick things off as they ship. This replaces `TODO.md`, which belongs to v0.1.

**The rule behind the list:** the dive is stronger than what it leads to, so work on what people do *after* it first.

## 1. Launch
- [x] v0.1 kept at its own address (uv-i-v01.vercel.app, Vercel project `uv-i-v01`, branch `archive/v0.1`)
- [x] "The path here" page (`/path`)
- [x] Remove the old 3D world from v1.0
- [x] Record where people quit the dive (Vercel > Analytics > Pages, `/dive/...`)
- [ ] Own domain, then change `siteUrl` in `src/content/data/config.ts`
- [x] Send one real message through the contact form (2026-12-28; if it stops: reconnect the account in EmailJS > Email Services)
- [ ] Check the link preview in WhatsApp and LinkedIn
- [x] Gemini stays on the free plan for launch (owner, 2026-12-28). If billing is turned on, add a per-visitor limit first: there is no per-visitor limit on the AI route. Seen 2026-12-28: free tier, 15 requests a minute shared by all visitors and all three AI tools; past that they show their offline replies
- [x] Fonts stored in the project (`src/fonts`), so a build does not depend on Google
- [x] Leo no longer stops mid-sentence (12 of 12 answers complete on the preview)
- [x] Final check of the whole site (2026-12-28, at `2824aab`): 49 pages, no broken link, picture or heading link, nothing scrolls sideways at 360 px, every address on the old live site still works. If anything changes before launch, check that part again
- [ ] Go live on 1 January 2027 (owner's yes needed): `git push origin unfinished-game:master`
- [ ] Game artwork on the Games page (`public/games`) belongs to the studios and clients: get their OK, or remove a picture if asked

## 2. Prove
- [x] Games: a picture, the studio's credit and a link for every game (2026-12-28)
- [x] Games: gameplay on YouTube for each game, linked (2026-12-28)
- [ ] First case study: a browser game cut from 34.9 MB to 18 MB (needs an OK to publish from Visceral and Shopsy)
- [ ] Test every published lesson in Unity, start to finish
- [x] A clear next step at the ending: See the games, Learn to build one, Work with me
- [x] A 15-second clip of the dive for LinkedIn and YouTube, wide and tall (2026-12-28, in `clip/`, not in git). Post it after the site is live: it ends on the address

## 3. Delight
- [x] 60-second MergeVerse in the arcade machine: tap the lit machine at the ending, or play it from Games (2026-12-28)
- [x] A 10-second toy at each light: gravity, paint, whale call, lamp, juice (2026-12-28)
- [x] Every animal, coral, fossil and the shipwreck rebuilt from photos; haze in the dive and on the pages (2026-12-28)
- [x] New submarine from real two-seaters, claw and drill kept (2026-12-28)
- [x] Speed pass: only what is in view is drawn, the world builds in half the time (2026-12-28). Not measured on a real phone
- [x] Separate switches for music and sounds, music fades between pages (2026-12-28)
- [x] Music that gains one instrument per light, written by hand in code (2026-12-28; the owner still has to judge it by ear)
- [x] Phone vibration on pickups and bumps (Android only: iPhones do not allow it; 2026-12-28)
- [x] Stronger claw snap: opens wider, shuts in 0.05 s, bounces, punches forward, has its own click (2026-12-28)
- [x] Fish scatter and the whale reacts when you come close (2026-12-28)
- [x] Two hidden things that change every dive: a bottle with a note, and sea turtles passing by (2026-12-28)

## By area
**Aesthetics and visuals**
- [x] Carry the ocean into Games, Dev Lab, Contact and The path here (2026-12-28)
- [x] Water seen from above: you can look into the shallows, with rings round boats and jetty (2026-12-28)
- [x] Turtles live in the block all the time, and the hammerhead swims behind the pages (2026-12-28)
- [x] A stronger mood per depth; darker and lonelier before Light (2026-12-28)

**Performance**
- [x] First visit on 4G in 3 s or less (2026-12-28: 4.3 s -> 2.75 s on a simulated mid phone; confirm on the owner's phone)
- [x] Remove the last loading freeze (2026-12-28: it was the browser decoding a 7480 px tab icon)
- [ ] Test on a cheap Android phone

**Polish**
- [x] A camera move from the dive into the next page (2026-12-28)
- [x] Sounds for buttons and menus, one sound setting for the whole site, switch in the footer (2026-12-28)

**UX and accessibility**
- [x] Returning visitors can continue, or skip to the ending (2026-12-28)
- [x] Full keyboard test, and everything a screen reader needs checked by machine (2026-12-28). A listen with a real screen reader is still worth ten minutes.

## Not doing
- More objects in the ocean: each one weakens the submarine as the star.
- More effects or a longer dive: phones pay for the first, visitors leave during the second.
- Holding the launch until this list is done.
