# Plataforma Serlimex

Plataforma de gestión de Serlimex, en línea en app.serlimex.cl (hosting compartido de hosting.cl, Apache con PHP).

## Qué hay en este repositorio

| Carpeta | Qué tiene |
| --- | --- |
| `public/` | La interfaz: `index.html` y `assets/` (app.js, app.css, datos de ejemplo, comunas). Es lo que se sube a la raíz de app.serlimex.cl. |
| `api/` | **Falta.** El código PHP del servidor (`api/*.php` y `app/permisos.php`) no se puede bajar por web porque el servidor lo ejecuta. Hay que traerlo desde el administrador de archivos de hosting.cl o por FTP. |
| `scripts/` | `servir.sh`: corre la plataforma en el computador. |
| `tests/` | `humo.mjs`: prueba automática en computador y celular con los 4 usuarios de demostración. |

## Correrla en el computador

```bash
./scripts/servir.sh          # abre http://localhost:8080
```

Sin el PHP, la plataforma entra sola en **vista previa**: usa los datos de ejemplo y deja entrar como Nelson, Patricia, Andrea o Kelvin. Todo lo que se guarda queda en el navegador (localStorage), no en el servidor.

## Probarla antes de publicar

```bash
NODE_PATH=$(npm root -g) node tests/humo.mjs
NODE_PATH=$(npm root -g) node tests/crear.mjs
```

Entra con cada usuario de demostración, en computador (1366×860) y en celular (iPhone 13), recorre todas las secciones y falla si aparece un error. Deja capturas en `tests/capturas/`.

## Publicar

No se publica nada en app.serlimex.cl sin el sí de Kelvin. Al publicar: subir el contenido de `public/` y subir el número `?v=` de `index.html` para que los navegadores no usen la versión vieja.

## Pendiente de probar en el servidor real

- Guardar un cliente o un trabajador.
- Subir un documento.
- La vista en un celular de verdad.
- El micrófono de Serlimito.
