# Política de seguridad

## Reportar una vulnerabilidad

No abras un issue público. Usa **Security → Report a vulnerability** en este repositorio (aviso privado de GitHub) e incluye:

- Qué encontraste y cómo reproducirlo.
- El impacto (qué datos o acciones quedan expuestos).

Respondemos en un máximo de 5 días hábiles. Por favor no accedas a datos de otras personas ni hagas pruebas de carga contra producción.

## Alcance

- La app web (Next.js), su API (`/api/*`) y las reglas de Firestore/Storage de este repositorio.
- Fuera de alcance: servicios de terceros (Firebase, Anthropic, OpenAI) salvo una mala configuración nuestra.

El diseño de seguridad y la lista de configuración están en [`docs/seguridad.md`](docs/seguridad.md).
