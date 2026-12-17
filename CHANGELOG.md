# Historial de cambios

## v0.8 (sin publicar)

Segunda mejora del informe: botón **+ Crear** desde cualquier pantalla.

- En el computador va arriba del menú lateral; en el celular, a la izquierda de la barra superior.
- Muestra solo lo que cada persona puede crear según sus permisos: cliente, trabajador, ingreso o gasto, documento de un cliente y documento de un trabajador.
- Para un documento, primero se elige el cliente o trabajador (con buscador si hay más de 6) y se abre su ficha con el formulario de subida listo.
- Quien no puede crear nada no ve el botón.
- Usa los mismos formularios de antes; no cambian los datos ni los permisos. Interfaz marcada como ?v=13.
- Nueva prueba automática: tests/crear.mjs.

## v0.7 (sin publicar)

Primera mejora del informe "Cómo hacer más amigable la Plataforma Serlimex": menú de 4 secciones.

- El menú baja de 8 secciones a 4: **Hoy, Clientes, Equipo y Dinero**, más **Ajustes** al pie de la barra lateral.
- Inicio pasa a llamarse Hoy y Personal pasa a llamarse Equipo.
- Flujo de caja, Cobranza e Impuestos quedan como pestañas dentro de Dinero.
- Quien no tiene acceso financiero ve la sección como **Facturas**, porque no ve montos.
- Serlimito sale del menú: se abre con su botón flotante, que ya estaba en todas las pantallas.
- En el celular caben las 4 secciones abajo, sin el botón "Más". El contador de pendientes aparece sobre Hoy.
- Los enlaces anteriores siguen funcionando (#flujo, #cobrar, #impuestos, #usuarios, #asistente) y hay enlaces nuevos: #hoy, #dinero, #ajustes.
- No cambian los datos ni los permisos. Interfaz marcada como ?v=12.

## v0.6 (en línea desde el 17 de diciembre de 2026)

Punto de partida del repositorio: copia exacta de la interfaz publicada en app.serlimex.cl (`?v=11`), bajada el 17 de diciembre de 2026.

- Menú de 8 secciones: Inicio, Flujo de caja, Cuentas por cobrar (o Facturación), Clientes, Personal, Impuestos, Serlimito y Usuarios y permisos.
- Vista previa sin servidor con datos de ejemplo y 4 usuarios de demostración.
