# 0058 — Public design tweaks
2026-11-05. Accepted within the owner request for live tweaks on all public dev pages.
- App wrapper covers /, /login and /public/*. Protected workspaces receive no preview styling.
- Save settings stores only Zod-validated visual preferences in browser localStorage (takeroom.public-tweaks.v1); no tokens or personal data.
- Reset removes saved settings; Compare preserves the draft; tweaks=untouched opens an original tab and persists through SPA navigation.
- Original typography remains intact until adjusted. Root palette overrides are cleaned up on private routes.
- Browser IntersectionObserver/Web Animations and SVG/CSS provide motion without dependencies; reduced-motion is respected.
