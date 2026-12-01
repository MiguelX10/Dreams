# Oneiro — guía de sueños lúcidos con IA y voz

Web app (PWA) que guía hacia sueños lúcidos con una voz de IA que habla, escucha en tiempo real y adapta la guía según lo que dices.

- Requerimientos: [`docs/srs.md`](docs/srs.md)
- Plan de implementación: [`docs/plan.md`](docs/plan.md)
- Decisiones técnicas: [`docs/decisiones.md`](docs/decisiones.md)
- Seguridad (y lista de configuración pendiente): [`docs/seguridad.md`](docs/seguridad.md)

## Stack

| Capa | Tecnología |
| --- | --- |
| Frontend | Next.js 16 (App Router) + React 19 + TypeScript + Tailwind 4, PWA |
| Animación | GSAP 3 (SplitText, ScrollTrigger, DrawSVG) con `prefers-reduced-motion` |
| Auth y datos | Firebase Auth, Firestore, Cloud Storage (+ App Check) |
| Servidor | Route Handlers de Next.js (Node.js) |
| IA de texto | Claude (`@anthropic-ai/sdk`) con salida estructurada |
| Voz | Silero VAD local + pipeline STT → LLM → TTS, o canal realtime (WebRTC) |
| Pruebas | Vitest (unitarias, cobertura ≥ 70 %) + emulador de Firebase (reglas) |

## Estructura

```
app/
  (marketing)/        landing pública
  (app)/              inicio, diario, sesion, progreso, ajustes (requieren sesión)
  entrar/ onboarding/ privacidad/ lab/
  api/                me, dreams, session, stats, token, voice
lib/
  ai/                 prompts versionados, clasificador, guiones, análisis
  voice/              VAD, reproductor, transporte, estado de sesión
  safety/             protocolo de calma y crisis
  security/           CSP, auth, CSRF, cifrado, rate limit
  server/             acceso a datos (Admin SDK)
components/           UI y animaciones (components/motion)
tests/unit            pruebas unitarias
tests/rules           pruebas de reglas contra el emulador
```

## Requisitos

- Node.js 24 (`.nvmrc`)
- Proyecto de Firebase y cuenta de servicio del Admin SDK
- Llaves de Anthropic y OpenAI (solo en el servidor)
- Java 21 para correr las pruebas de reglas localmente

## Arranque local

```bash
npm install
cp .env.example .env.local     # llena los valores (ver comentarios)
npm run dev                    # http://localhost:3000
```

## Scripts

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run build` / `npm start` | Build y servidor de producción |
| `npm run lint` / `npm run typecheck` | Calidad de código |
| `npm test` / `npm run test:coverage` | Pruebas unitarias / con cobertura |
| `npm run test:rules` | Reglas de Firestore/Storage en el emulador |

## Estado

- Fase 0 (prototipo de voz): página `/lab` lista para medir latencia y barge-in. Falta medir y decidir (D-01).
- Fase 1 (MVP): cuentas, onboarding, consentimientos, diario por voz, sesiones MILD/WBTB/WILD/SSILD con escucha activa, protocolo de calma, exportar/borrar cuenta, PWA.
- Fase 2 parcial: dream signs, estadísticas, voces y palabra clave. Faltan chequeos de realidad con push (RF-29–31).
- Fase 3: pendiente (panel admin, premium, pruebas de carga).
