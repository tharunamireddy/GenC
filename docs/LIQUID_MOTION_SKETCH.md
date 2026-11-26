# GenC liquid motion sketch

The public homepage, sign-in, and role dashboards share one motion language. A selection moves toward its destination, stretches slightly at speed, then settles. Similarly shaped controls use a common spring. Keep page and form content readable while small surfaces move around it.

```text
PUBLIC HOMEPAGE
┌───────────────────────────────────────────────────────────┐
│ GenC             Programs  Approach  For colleges  Log in │
├───────────────────────────────┬───────────────────────────┤
│ Learn it. Build it. Become it.│ Layered coding artwork    │
├───────────────────────────────┴───────────────────────────┤
│ Programs   [ All ◀────→ Programming | Development | … ]  │
│            [ Java + DSA ] [ Python + DSA ] [ MERN ]       │
│            Padded glass surfaces respond to hover/focus    │
├───────────────────────────────────────────────────────────┤
│ Our approach    [ Concept   ◀── draggable edge ──▶ Build ]│
│                 Optional liquid reveal at the image edge   │
├───────────────────────────────────────────────────────────┤
│ Footer          [ Contact ] [ Verified social links ]      │
└───────────────────────────────────────────────────────────┘

AUTH                               STUDENT PORTAL / MOBILE
┌───────────────────────────┐      ┌───────────────────────────┐
│ Sign in ⇄ Recover password│      │ Current section           │
│ Email stays in the form   │ ───▶ │ Cards and progress         │
│ Demo [ CSE ←→ IT | ECE ]  │      │ Home Practice Tests Profile│
└───────────────────────────┘      │      └ sliding lens ┘      │
                                   └───────────────────────────┘
```

| Component | Where it fits | Work needed before integration |
|---|---|---|
| [Skecher Liquid Glass Social](https://skecher-ui.com/docs/liquid-glass-social) | Footer contact and social actions. Reuse the moving highlight on neighboring cards and feature links. | The registry demo links to the author's accounts and uses Nucleo icons, utility classes, and a shared class helper. Supply GenC destinations, reuse the existing icon library, and translate the styles to GenC's CSS. Start with 12–16 px internal padding, 8–12 px gaps, and a 44 px minimum target. Connect the highlight to keyboard focus as well as pointer hover. |
| [Skecher Velocity Tabs](https://skecher-ui.com/docs/velocity-tabs) | First use in the demo branch selector, then public program categories and future assessment filters. | Motion already ships with GenC. Port the registry's utility styles and class helper to existing CSS, connect controlled selection, and support long category labels on phones. Use a lightly damped spring, with a small velocity-driven stretch on the indicator and crisp labels. Snap the indicator into position for reduced motion. |
| [Skecher Liquid Morphology](https://skecher-ui.com/docs/liquid-morphology-slideshow) | One feature in the public approach section, where a concept turns into a project. Borrow the reveal shape for the sign-in handoff and theme wipe. | The registry component is a Three.js slideshow and needs slides and styles. Adapt it to the existing comparison artwork, load it only near the viewport, and preserve the current keyboard-accessible slider as a fallback. Use a CSS mask or View Transition for sign-in and theme changes so interactive content can retain its state. |
| [Arc UI Liquid Tab Bar](https://uiarc.dev/components/liquid-tab-bar) | Mobile student navigation for Overview, Practice, Assessments, and Profile. Keep secondary destinations accessible through the workspace navigation. Align trainer and admin selection motion with their existing sidebar layouts. | Arc lists the source as Pro. With licensed access, wire it into role-aware navigation. Otherwise build an original GenC glass indicator with Motion, with tap and keyboard selection first and optional momentum-based dragging. Size for a phone viewport and keep the bottom safe area clear. |

Use Motion for shared layout, springs and velocity. Keep GSAP available for a page-level sequence if that sequence needs coordinated timing. Give each visual property one animation owner. Use the same selection and press behavior across public cards, tabs, and workspace controls. Keep decorative distortion out of assessment timers and answer controls.

The three Skecher registry entries were reviewed. Each needs styling or product wiring before it can be used safely in a live screen. The current frontend has no Tailwind or shadcn configuration. Arc UI source access requires Pro. This pass leaves integration for the next increment and uses GenC's existing class names and screens as the starting point for the sketch.
