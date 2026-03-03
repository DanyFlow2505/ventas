# Mi Comunidad App (SaaS comunitario)

Plataforma SaaS para centralizar negocios, servicios y catálogos de una comunidad, sustituyendo la desorganización de grupos de chat.

## Funcionalidades implementadas

- Directorio con búsqueda instantánea por texto y categoría.
- Mapa interactivo con pines de negocios (Leaflet).
- Estatus dinámico `Abierto/Cerrado` por horario o override manual.
- Botón de contacto directo a WhatsApp con mensaje pre-llenado.
- Vista de catálogo por negocio en la tarjeta del directorio.
- Registro de negocio con identidad, dirección y geolocalización.
- Dashboard del dueño para:
  - editar perfil del negocio,
  - gestionar disponibilidad manual,
  - configurar horarios por día,
  - administrar catálogo,
  - subir imágenes a Supabase Storage.
  - archivar/restaurar/borrar definitivamente negocios.

## Requisitos

- Node.js 20+
- Proyecto Supabase

## Variables de entorno

Crea `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
```

## Configuración de base de datos (Supabase)

1. Abre Supabase SQL Editor.
2. Ejecuta el archivo `supabase/schema.sql` completo.
3. Verifica que se haya creado el bucket público `business-media`.

## Ejecutar localmente

```bash
npm install
npm run dev
```

Abre `http://localhost:3000`.

## Flujo recomendado

1. Ir a `/login` y crear cuenta con correo.
2. Ir a `/registro` y publicar negocio.
3. Ir a `/dashboard` para cargar imágenes, horarios y catálogo.
4. Revisar el directorio en `/`.

## Notas de operación

- Al eliminar un negocio desde dashboard, primero se archiva (`is_active=false`) para ocultarlo de inmediato.
- Desde dashboard puedes restaurar o borrar definitivamente negocios archivados.
- El detalle de cada negocio incluye metadata dinámica para mejorar SEO y previews al compartir.
