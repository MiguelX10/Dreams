# Plan de implementación — Oneiro (guía de sueños lúcidos con IA y voz)

> Basado en el SRS v1 (01/12/2026). Los IDs (RF-xx, RNF-xx, SEG-xx, BIE-xx) apuntan a ese documento.
> Duración estimada: ~16 semanas en 4 fases. Ajusta según tu tiempo con la escuela y las prácticas.

---

## 0. Antes de escribir código (1–2 días)

- [ ] Definir nombre final y comprar dominio (o usar `oneiro.vercel.app` mientras).
- [ ] Crear repo `oneiro` en GitHub con `main` protegido y PRs para todo.
- [ ] Crear proyecto en Firebase (Auth, Firestore, Storage, Cloud Messaging).
- [ ] Sacar API keys de prueba de los proveedores de voz a evaluar (opción A y B del SRS §6.3).
- [ ] Poner un límite de gasto mensual en cada proveedor de IA.
- [ ] Grabar un **set de prueba de audio** (20–30 clips): susurros, voz adormilada, comandos ("para", "más lento", "repite"), ronquidos, ventilador, silencio. Se usa para medir RNF-03 y RNF-04.

---

## 1. Estructura del proyecto

```
oneiro/
├── app/
│   ├── (marketing)/            # landing pública
│   ├── (app)/
│   │   ├── inicio/
│   │   ├── diario/
│   │   ├── sesion/
│   │   │   ├── nueva/          # configurar técnica, duración, voz
│   │   │   └── [id]/           # pantalla de sesión en curso (oscura)
│   │   ├── progreso/
│   │   └── ajustes/            # consentimientos, privacidad, recordatorios
│   ├── onboarding/
│   └── api/
│       ├── session/route.ts            # POST: crea sesión + guion + token efímero
│       ├── session/[id]/events/route.ts
│       ├── dreams/route.ts
│       ├── stats/route.ts
│       └── me/route.ts                 # DELETE: borrar cuenta
├── lib/
│   ├── voice/
│   │   ├── vad.ts              # wrapper de Silero VAD (vad-web)
│   │   ├── transport.ts        # WebRTC / WebSocket
│   │   ├── player.ts           # mezcla TTS + audio ambiente + fade out
│   │   └── providers/          # adaptadores: realtime | pipeline
│   ├── ai/
│   │   ├── prompts/            # system prompts por técnica + seguridad
│   │   ├── classifier.ts       # pregunta | comando | estado | habla dormida | ruido
│   │   └── script-generator.ts # guion personalizado (RF-12)
│   ├── firebase/
│   │   ├── client.ts
│   │   └── admin.ts
│   └── safety/
│       └── calm-protocol.ts    # BIE-02, BIE-04
├── components/
├── public/
│   ├── audio/                  # ruido rosa, lluvia, guiones offline
│   └── manifest.json
├── firestore.rules
├── tests/
│   ├── audio-fixtures/         # el set de prueba del paso 0
│   └── unit/
└── docs/
    └── srs.md                  # copia del SRS
```

---

## 2. Fase 0 — Prototipo de voz (2 semanas)

**Objetivo:** responder con datos la pregunta más riesgosa del proyecto: ¿se puede lograr una conversación de voz natural, en susurros, con latencia ≤ 1.5 s y costo ≤ USD 0.15 por sesión?

### Semana 1 — Loop básico

- [ ] `npx create-next-app@latest oneiro --ts --tailwind --app`
- [ ] Página `/lab` con un botón "Iniciar" y un log en pantalla.
- [ ] Integrar VAD en el navegador (`@ricky0123/vad-web`) y mostrar cuándo detecta voz.
- [ ] Ruta `/api/token` que emite un token efímero (las llaves nunca van al cliente, SEG-09).
- [ ] **Opción A:** conectar una API realtime voz-a-voz y lograr ida y vuelta.
- [ ] **Opción B:** STT streaming → LLM → TTS streaming con los mismos prompts.

### Semana 2 — Medir y decidir

- [ ] Implementar barge-in: si el VAD detecta voz mientras la IA habla, cortar audio (meta ≤ 300 ms, RNF-02).
- [ ] Clasificador mínimo de intención (RF-19) con 5 categorías.
- [ ] Correr el set de prueba en ambas opciones y anotar en una tabla:

| Métrica | Opción A | Opción B | Meta |
| --- | --- | --- | --- |
| Latencia p50 / p95 | | | ≤ 1.0 s / ≤ 1.5 s |
| Corte por barge-in | | | ≤ 300 ms |
| Transcripción de susurros (WER) | | | ≤ 15 % |
| Respuestas indebidas a ruido | | | ≤ 1 por 8 h |
| Costo por sesión de 20 min + 8 h pasivo | | | ≤ USD 0.15 |

- [ ] Probar en **Safari iOS** con pantalla encendida + wake lock (el punto más frágil, SRS §2.5).
- [ ] **Decisión:** elegir opción A o B y documentarla en `docs/decisiones.md`.

**Listo cuando:** puedes susurrar "más despacio" acostado con el celular en el buró y la IA responde bien.

---

## 3. Fase 1 — MVP (6 semanas)

### Semana 3 — Base de la app

- [ ] Firebase Auth (correo + Google) — RF-01.
- [ ] Layout oscuro, tipografía y componentes base (botones ≥ 64 px en sesión, RNF-09).
- [ ] PWA: `manifest.json`, service worker, ícono, instalable — RNF-11.
- [ ] Modelo de datos en Firestore (SRS §7.2) + `firestore.rules` por usuario (SEG-10).
- [ ] Tests de reglas con el emulador de Firebase.

### Semana 4 — Onboarding y consentimientos

- [ ] Cuestionario de onboarding (RF-02) → guardar en `usuarios/{id}`.
- [ ] Pantalla de aviso de salud (BIE-01) obligatoria antes de usar WBTB/WILD.
- [ ] Consentimientos separados: micrófono, guardar audio, mejora del modelo (SEG-04).
- [ ] Aviso de privacidad LFPDPPP + página de derechos ARCO (SEG-05).

### Semana 5 — Diario de sueños

- [ ] Botón "Grabar sueño" de un toque (RF-05).
- [ ] Transcripción y edición (RF-06); audio descartado por defecto (SEG-02).
- [ ] Marcar lúcido + nivel de lucidez/control (RF-09).
- [ ] Lista y detalle del diario.

### Semana 6 — Sesión guiada (MILD)

- [ ] Pantalla de configurar sesión (RF-11).
- [ ] Generador de guion personalizado (RF-12) con prompts versionados en `lib/ai/prompts`.
- [ ] Reproductor: TTS + audio ambiente + fade out gradual (RF-13, RF-14).
- [ ] Pausar / reanudar / terminar por gesto y por voz (RF-15).
- [ ] Indicador de micrófono activo (RF-25).

### Semana 7 — Escucha activa + seguridad

- [ ] Llevar el loop de la Fase 0 a la sesión real (RF-17 a RF-22).
- [ ] Bitácora de eventos de sesión en `sesiones/{id}/eventos` (RF-21).
- [ ] Protocolo de calma (RF-23, BIE-02) y respuesta a crisis con Línea de la Vida (BIE-04).
- [ ] System prompt con límites: sin diagnósticos, sin sustancias, sin "interpretaciones proféticas" (BIE-03).
- [ ] Reconexión automática con audio pre-generado de respaldo (RNF-08).
- [ ] Rate limit y tope de minutos por día (SEG-11).

### Semana 8 — WBTB + cierre del MVP

- [ ] Cálculo de hora WBTB y alarma progresiva (RF-26, RF-27).
- [ ] Vigilia guiada → inducción (RF-28) y límite de noches por semana (BIE-05).
- [ ] Exportar y borrar cuenta (RF-04, `DELETE /api/me`).
- [ ] Pasar la checklist de aceptación del MVP (SRS §8.2).
- [ ] Beta cerrada con 5–10 personas de confianza.

**Listo cuando:** todos los criterios de §8.2 están en verde y la beta usó la app al menos 3 noches cada quien.

---

## 4. Fase 2 — Personalización (4 semanas)

- [ ] Resumen, emociones y etiquetas automáticas por sueño (RF-07).
- [ ] Detección de dream signs entre entradas (RF-08).
- [ ] Chequeos de realidad con notificaciones push (RF-29, RF-30, RF-31).
- [ ] Técnicas WILD y SSILD con sus guiones.
- [ ] Pantalla de progreso: semana, racha, tasa de recuerdo (RF-32).
- [ ] Palabra clave configurable para comandos (RF-24).
- [ ] Selector de voces, velocidad y tono (RF-03).

---

## 5. Fase 3 — Escala y monetización (4 semanas)

- [ ] Panel admin: editar guiones y prompts sin redeploy (RF-35), métricas agregadas y costo por sesión (RF-36).
- [ ] Plan premium (más minutos de voz, voces extra) — decidir freemium vs suscripción.
- [ ] Modo offline con guion pre-generado (RF-16).
- [ ] Comparativa de técnicas y resumen semanal con IA (RF-33, RF-34).
- [ ] Pruebas de carga: 500 sesiones simultáneas (RNF-12).
- [ ] Auditoría Lighthouse ≥ 90 y WCAG AA (RNF-10).

---

## 6. Prácticas durante todo el proyecto

- **Medir desde el día 1:** loggear latencia, minutos de voz y costo por sesión (Sentry + colección `metricas` en Firestore).
- **Probar en cama, no en escritorio:** cada feature de sesión se prueba acostado, con luz apagada y voz adormilada.
- **Privacidad por defecto:** antes de cada merge, revisar que ningún audio crudo se guarde sin opt-in.
- **Prompts versionados:** cada cambio de prompt lleva versión y se prueba contra el set de audio.
- **Tests:** cobertura ≥ 70 % en `lib/voice` y `lib/ai` (RNF-14).

---

## 7. Riesgos principales y plan B

| Riesgo | Señal temprana | Plan B |
| --- | --- | --- |
| Latencia alta en voz | p95 > 2 s en Fase 0 | Cambiar a opción A, respuestas más cortas, frases de relleno pre-grabadas ("mmm, claro") |
| Safari iOS corta el micrófono | La sesión se cae al bloquear pantalla | Pedir pantalla encendida con brillo mínimo + wake lock; evaluar app nativa con Expo en v2 |
| Costo por sesión alto | > USD 0.15 en pruebas | VAD más estricto, modelo más barato para clasificar, TTS cacheado para frases comunes |
| La IA responde a ronquidos | > 1 falso positivo por noche | Subir umbral de VAD, pedir mínimo de palabras, filtro de confianza del STT |
| Usuario asustado (parálisis del sueño) | Reportes en beta | Reforzar protocolo de calma y botón de "despertar" siempre visible |

---

## 8. Siguiente paso inmediato

1. Crear el repo y el proyecto de Firebase.
2. Grabar el set de audio de prueba.
3. Arrancar la página `/lab` de la Fase 0 con el VAD funcionando en el navegador.Si