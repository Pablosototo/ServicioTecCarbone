```txt
========================================================
SISTEMA DE TICKETS - SERVICIO TÉCNICO
README / DOCUMENTACIÓN BÁSICA DE ENTREGA
========================================================

1. DESCRIPCIÓN GENERAL

Aplicativo interno para la gestión de tickets de servicio técnico, que permite
controlar el ciclo completo de un equipo desde su recepción hasta su cierre.

Incluye:
- Recepción de equipos
- Asignación de técnicos
- Diagnóstico
- Gestión de repuestos
- Cotizaciones (fuera de garantía)
- Caja (pagos)
- Operaciones (traslados / ERP)
- Rutas / Envíos
- Entrega final
- Reportes
- Dashboard

--------------------------------------------------------

2. STACK TECNOLÓGICO

Frontend:
- Next.js
- React
- TypeScript
- Tailwind CSS

Backend:
- Node.js
- Express

Base de Datos:
- PostgreSQL

Otros:
- Multer (subida de archivos)
- Archivos estáticos en /uploads

--------------------------------------------------------

3. ESTRUCTURA DEL PROYECTO

Estructura general:

/project
  /app                → páginas Next.js
  /components         → componentes React
  /public             → archivos públicos
  /server             → backend (index.js)
  /uploads            → archivos subidos (evidencias)
  package.json

IMPORTANTE:
La carpeta /uploads debe mantenerse en producción.

--------------------------------------------------------

4. REQUISITOS DEL SISTEMA

- Node.js (recomendado v18 o superior)
- PostgreSQL
- npm o yarn

--------------------------------------------------------

5. CONFIGURACIÓN DE BASE DE DATOS

1. Crear base de datos en PostgreSQL
2. Restaurar archivo .sql entregado

Ejemplo:
- DB_NAME: sistema_tickets
- DB_USER: postgres
- DB_PASSWORD: ********
- DB_HOST: localhost
- DB_PORT: 5432

3. Configurar conexión en el backend (server/index.js)

--------------------------------------------------------

6. ARRANQUE DEL SISTEMA

=== BACKEND ===

1. Ir a carpeta /server (o donde esté index.js)
2. Instalar dependencias:

   npm install

3. Ejecutar servidor:

   node index.js

   o

   npm run dev
   npm start

Puerto esperado:
- http://localhost:3001

---

=== FRONTEND ===

1. Ir a carpeta raíz o frontend
2. Instalar dependencias:

   npm install

3. Ejecutar:

   npm run dev

Acceso:
- http://localhost:3000

--------------------------------------------------------

7. VARIABLES DE ENTORNO (SI APLICAN)

Se recomienda manejar:

- DB_HOST
- DB_PORT
- DB_NAME
- DB_USER
- DB_PASSWORD
- PORT (backend)

Ejemplo:

DB_HOST=localhost
DB_PORT=5432
DB_NAME=sistema_tickets
DB_USER=postgres
DB_PASSWORD=xxxx
PORT=3001

--------------------------------------------------------

8. MANEJO DE ARCHIVOS (UPLOADS)

Ruta:
- /uploads

Subcarpetas comunes:
- /uploads/fotos/facturas
- /uploads/fotos/equipos
- /uploads/fotos/seriales

IMPORTANTE:
- No eliminar esta carpeta
- Mantener permisos de escritura
- Es requerida para evidencias y documentos

--------------------------------------------------------

9. MÓDULOS DEL SISTEMA

- Login / autenticación
- Gestión de tickets
- Asignación de técnicos
- Diagnóstico
- Cotizaciones
- Caja
- Operaciones
- Rutas
- Repuestos
- Despiece
- Reportes
- Dashboard

--------------------------------------------------------

10. MODELO GENERAL DE DATOS

Tabla principal:
- registros_servicio (tickets)

Relaciones principales:

- historial_ticket → seguimiento de estados
- diagnosticos → diagnóstico técnico
- solicitudes_repuestos → repuestos solicitados
- repuestos_inventario → catálogo de repuestos
- movimientos_repuestos → consumo / movimientos
- guias_envio → logística de entrega
- usuarios / roles → control de acceso

--------------------------------------------------------

11. FLUJO GENERAL DEL TICKET

RECIBIDO
→ ASIGNADO
→ EN_DIAGNOSTICO
→ (según tipo)

GARANTÍA:
→ reparación → entrega → cierre

REPARACIÓN:
→ cotización → aprobación → pago
→ repuestos → reparación → entrega → cierre

Casos especiales:
- irreparable
- nota de crédito
- cambio de producto

--------------------------------------------------------

12. USUARIOS Y ROLES

Roles principales:
- ADMIN
- ASISTENTE
- TECNICO
- CAJA
- OPERACIONES
- RUTAS

El sistema controla acceso y acciones según rol.

--------------------------------------------------------

13. CREDENCIALES DE ACCESO

(Completar al momento de entrega)

ADMIN:
usuario:
password:

---

IMPORTANTE:
Cambiar credenciales en producción.

--------------------------------------------------------

14. CONSIDERACIONES IMPORTANTES

- El sistema depende de PostgreSQL activo
- El backend debe estar corriendo antes del frontend
- Validar que los puertos estén disponibles
- No cambiar rutas de /uploads sin ajustar backend
- Revisar CORS si se separa frontend/backend en servidor

--------------------------------------------------------

15. RESPALDOS (BACKUP)

Se recomienda:

Base de datos:
- backup diario con pg_dump

Uploads:
- copia periódica de la carpeta /uploads

--------------------------------------------------------

16. ACTUALIZACIONES

Para actualizar el sistema:

1. Reemplazar código
2. Ejecutar:

   npm install
   npm run build (si aplica)

3. Reiniciar backend

4. Validar funcionamiento

--------------------------------------------------------

17. SOPORTE

Este sistema fue desarrollado como solución interna de operación.

Para cambios o mejoras:
- revisar backend (server/index.js)
- revisar componentes frontend
- validar impacto en flujos de negocio

========================================================
FIN DEL DOCUMENTO
========================================================
```
