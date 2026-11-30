# Progreso

## Estado por fases

| Fase | Estado | Tests |
|---|---|---|
| 0. Base | ✅ Completa | pytest `/health`; e2e: la app abre y el backend responde |
| 1. Datos y Dashboard | ⏳ | |
| 2. Editor común | ⏳ | |
| 3. Exportación | ⏳ | |
| 4. Pasatiempos | ⏳ | |
| 5. Caligrafía | ⏳ | |
| 6. Colorear | ⏳ | |
| 7. Pulido | ⏳ | |
| 8. Empaquetado (opcional) | ⏳ | |

## Fase 0: Base
- Monorepo: `app/` (Electron + electron-vite + React + TS + Tailwind) y `backend/` (FastAPI).
- Electron lanza el backend (`backend/.venv`) en un puerto libre, espera a `/health` y avisa al renderer. Si el proceso cae, reintenta hasta 5 veces y después muestra un aviso con el botón «Reintentar».
- Scripts: `npm run setup`, `npm run dev` y `npm test` (más `test:py`, `test:unit` y `test:e2e`).
