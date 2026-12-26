
## Invitation app (expo/)
- The app is one screen (`expo/app/index.tsx`) that sequences the opening; its parts live in `expo/components/invitation/`. Why: the whole product is one choreographed moment.
- All printed wording lives in `expo/lib/invitation.ts`. Why: one place to change names, dates and phone numbers.
- `expo/lib/ink.ts` is generated: pen-stroke centre lines traced from the script typeface, with timings. Regenerate it when the handwritten wording changes; never edit by hand. Why: the handwriting is revealed stroke by stroke through an SVG mask, not by fading letters.
- Sound goes through `expo/lib/sound.ts` and starts only from a tap. Why: no sound before the guest touches the screen, and silence where audio is unavailable.
