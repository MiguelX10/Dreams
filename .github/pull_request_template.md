## Qué cambia

<!-- Requerimientos del SRS que toca: RF-xx, RNF-xx, SEG-xx, BIE-xx -->

## Checklist de privacidad y seguridad

- [ ] Ningún audio crudo se guarda sin opt-in (SEG-02)
- [ ] Ninguna llave de API llega al cliente (SEG-09)
- [ ] Toda ruta nueva de /api usa `guard()` y valida con zod
- [ ] Si cambia un prompt: subí `PROMPT_VERSION` y lo probé con el set de audio
- [ ] Si cambian reglas de Firestore/Storage: agregué pruebas en `tests/rules`
- [ ] Probado en el celular, acostado y con la luz apagada (si toca la sesión)
