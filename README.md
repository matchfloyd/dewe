# Turnos Online

Aplicación web simple para gestión de turnos con vistas por rol:

- **Usuario**: reserva turnos en 4 pasos, ve y cancela sus turnos.
- **Profesional**: ve agenda agrupada por día, confirma/cancela, filtra por fecha y estado.
- **Admin**: gestiona todos los turnos, bloquea horarios/días y da turnos manualmente.
- **SuperAdmin**: todo lo anterior + CRUD de profesionales, cambio de roles de usuarios y bloqueos recurrentes por día.

## Ejecutar en VS Code

1. Abrí la carpeta en VS Code.
2. En terminal integrada ejecutá:

```bash
npm install
npm run dev
```

3. Abrí el enlace local que muestra Vite (por defecto `http://localhost:5173`).

> Los datos se guardan en `localStorage`, sin backend.
