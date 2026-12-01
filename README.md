# NAMEFORM — An Interactive Digital Identity

<p align="center">
  <img src="https://img.shields.io/badge/PROJECT-CREATIVE%20DEVELOPMENT-000000?style=for-the-badge" />
  <img src="https://img.shields.io/badge/WEBGL-POWERED-blue?style=for-the-badge" />
  <img src="https://img.shields.io/badge/TYPESCRIPT-ENABLED-3178C6?style=for-the-badge&logo=typescript&logoColor=white" />
</p>

<p align="center">
  <strong>A name is more than text. It's an experience.</strong>
</p>

<p align="center">
  A minimalist, interactive digital identity experiment that transforms typography into a living particle-based visual composition.
</p>

<p align="center">
  <a href="https://github.com/Guruvishnu444/Nameform">Repository</a> •
  <a href="#-overview">Overview</a> •
  <a href="#-technology-stack">Technology</a> •
  <a href="#-getting-started">Installation</a>
</p>

---

## ✦ Overview

**NAMEFORM** is an experimental interactive portfolio experience built around the visual representation of personal identity.

Instead of presenting a conventional static landing page, the project uses real-time graphics and motion to turn a personal name into an expressive digital composition.

The experience combines particle-based typography, WebGL rendering, pointer-responsive movement, and scroll-driven animation to create an immersive visual presentation.

Every interaction contributes to the experience, making the interface feel dynamic, fluid, and alive.

### Design Philosophy

- **Minimalism:** Focus on typography, movement, and negative space.
- **Interaction:** Let user movement influence the visual experience.
- **Motion:** Use smooth transitions to create visual continuity.
- **Performance:** Adapt rendering complexity to available hardware.
- **Accessibility:** Respect system-level reduced-motion preferences.

---

## ✨ Core Features

| Feature | Description |
|---|---|
| Particle Typography | Converts personal text into a particle-based visual composition. |
| Interactive WebGL | Renders real-time visual effects through a WebGL canvas. |
| Mouse Interaction | Responds to pointer movement with dynamic particle behavior. |
| Scroll Animation | Connects scroll progress with visual transformations. |
| Particle Network | Creates connections between particles for added visual depth. |
| Adaptive Rendering | Adjusts particle density according to viewport and graphics capabilities. |
| Responsive Canvas | Recalculates the visual composition when the viewport changes. |
| Reduced Motion | Detects system accessibility preferences and adjusts animation behavior. |
| Custom Typography | Uses locally hosted geometric font assets. |

---

## 🛠 Technology Stack

The project uses a lightweight graphics-focused development stack.

| Technology | Purpose |
|---|---|
| TypeScript | Application logic and type safety |
| Three.js | 3D graphics and WebGL rendering |
| GSAP | Animation tooling |
| Lenis | Smooth scrolling library |
| Vite | Development server and build tooling |
| HTML5 Canvas | Rendering surface |
| CSS3 | Layout and visual styling |

---

## 🏗 Project Architecture

The codebase follows a modular structure that separates rendering, animation, particle generation, and interaction logic.

```text
Nameform/
│
├── public/
│   └── fonts/
│       └── Custom font assets
│
├── src/
│   ├── core/
│   │   ├── renderer
│   │   ├── scroll
│   │   └── loop
│   │
│   ├── particles/
│   │   ├── sampleText
│   │   ├── particleSystem
│   │   └── network
│   │
│   ├── utils/
│   │   └── easing
│   │
│   ├── main.ts
│   └── style.css
│
├── index.html
├── package.json
├── package-lock.json
├── tsconfig.json
└── vite.config.ts
```

*Note: The tree represents the observed source-module organization. File extensions are omitted for readability.*

### Architecture Highlights

- **Core Renderer:** Manages the graphics scene and rendering lifecycle.
- **Scroll Controller:** Tracks and smooths scroll-based progress.
- **Animation Loop:** Coordinates continuous visual updates.
- **Particle System:** Controls the text-based particle composition.
- **Particle Network:** Generates and updates particle connections.
- **Text Sampling:** Converts typography into particle coordinates.
- **Easing Utilities:** Provides smooth interpolation and motion behavior.

---

## 🚀 Getting Started

Run the project locally using the following steps.

### Prerequisites

- Node.js
- npm
- Git
- A modern browser with WebGL support

### 1. Clone the repository

```bash
git clone https://github.com/Guruvishnu444/Nameform.git
```

### 2. Navigate into the project

```bash
cd Nameform
```

### 3. Install dependencies

```bash
npm install
```

### 4. Start the development server

```bash
npm run dev
```

### 5. Open in your browser

```text
http://localhost:5173
```

---

## 📦 Production Build

Create an optimized production build:

```bash
npm run build
```

Preview the production build locally:

```bash
npm run preview
```

The production-ready files are generated inside the `dist/` directory.

---

## 🎨 Visual Experience

The visual direction of NAMEFORM is built around:

- Dark, minimal visual presentation.
- Large geometric typography.
- Interactive particle formations.
- Smooth, continuous animation.
- Subtle pointer-responsive effects.
- Scroll-controlled visual progression.

### Screenshots

Add your actual project screenshots here after capturing them.

| Main Experience | Interactive Particle Effect |
|---|---|
| ![Main Experience](./assets/nameform-main.png) | ![Particle Interaction](./assets/nameform-interaction.png) |

| Responsive View | Animation Detail |
|---|---|
| ![Responsive View](./assets/nameform-mobile.png) | ![Animation Detail](./assets/nameform-animation.png) |

---

## ⚡ Performance & Accessibility

Performance and accessibility are considered part of the visual experience.

- Adaptive particle counts based on rendering capabilities.
- Debounced viewport resizing.
- Smooth interpolation for pointer and scroll movement.
- WebGL resource cleanup.
- Reduced-motion preference detection.
- Touch devices are handled separately from desktop pointer interactions.

---

## 🔮 Future Improvements

Potential directions for future development:

- [ ] Additional particle formation presets.
- [ ] More interactive typography experiences.
- [ ] Enhanced mobile rendering optimizations.
- [ ] Customizable visual themes.
- [ ] Additional transition and animation variations.
- [ ] Expanded accessibility controls.

---

## 👨‍💻 Developer

**Guru Vishnu S**

An aspiring full-stack developer interested in creative development, interactive interfaces, modern web technologies, and experimental digital experiences.

- GitHub: [@Guruvishnu444](https://github.com/Guruvishnu444)
- Repository: [Nameform](https://github.com/Guruvishnu444/Nameform)

---

## 🤝 Contributing

Suggestions, improvements, and contributions are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Implement your improvements.
4. Commit your changes.
5. Submit a pull request.

---

## 📄 License

**NAMEFORM** is licensed under the [MIT License](./LICENSE).

Copyright © 2026 Vishnu.

Permission is granted to use, copy, modify, merge, publish, distribute, sublicense, and sell copies of this software, subject to the conditions outlined in the MIT License.

See the [`LICENSE`](./LICENSE) file for the complete license terms.

---

<p align="center">
  <strong>NAMEFORM</strong>
  <br/>
  <sub>Identity expressed through motion, mathematics, and digital creativity.</sub>
  <br/><br/>
  Built with curiosity by Guru Vishnu S.
</p>
