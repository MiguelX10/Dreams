# Oneiro — guía de sueños lúcidos con IA y voz

Web app (PWA) que guía hacia sueños lúcidos con una voz de IA que habla, escucha en tiempo real y adapta la guía según lo que dices.

- Requerimientos: [`docs/srs.md`](docs/srs.md)
- Plan de implementación: [`docs/plan.md`](docs/plan.md)

## Stack

| Capa | Tecnología |
| --- | --- |
| Frontend | Next.js 16 (App Router) + React 19 + TypeScript + Tailwind 4, PWA |
| Auth y datos | Firebase Auth, Firestore, Cloud Storage |
| Servidor | Route Handlers de Next.js (Node.js) |
| IA de texto | Claude (Anthropic SDK) |
| Voz | VAD local (Silero / `@ricky0123/vad-web`) + canal realtime o pipeline STT → LLM → TTS |
| Pruebas | Vitest |

## Requisitos

- Node.js 24 (`.nvmrc`)
- Un proyecto de Firebase
- Llaves de API de los proveedores de IA (solo en el servidor)

## Arranque local

```bash
npm install
cp .env.example .env.local   # llena los valores
npm run dev
```
