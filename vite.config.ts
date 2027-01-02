import { readdirSync, readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { presenceConfig } from './src/presence/config.ts';
import paquete from './package.json' with { type: 'json' };
import { carpetaPueblo, comprobarIdentidad } from './scripts/pueblo.ts';
import { validarColaboradores } from './src/colaboradores.ts';
import { ponerTema, validarTema } from './src/tema.ts';

const escapeHtml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const LICENCIAS = `${import.meta.dirname}/public/licencias/`;
/** Con `PUEBLO`, la carpeta pública es la del pueblo: las licencias, que son comunes, se añaden aparte. */
const licenciasComunes = (): Plugin => ({
  name: 'licencias-comunes',
  configureServer(server) {
    server.middlewares.use('/licencias', (req, res, next) => {
      const nombre = req.url?.split('?')[0].slice(1);
      if (!nombre || !readdirSync(LICENCIAS).includes(nombre)) return next();
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.end(readFileSync(LICENCIAS + nombre));
    });
  },
  generateBundle() {
    for (const nombre of readdirSync(LICENCIAS))
      this.emitFile({ type: 'asset', fileName: `licencias/${nombre}`, source: readFileSync(LICENCIAS + nombre) });
  },
});

export default defineConfig(({ mode }) => {
  const prueba = mode === 'e2e';
  const pueblo = prueba ? '' : carpetaPueblo(import.meta.dirname);
  const rutaConfig = `${import.meta.dirname}/${pueblo}config.json`;
  const config = JSON.parse(readFileSync(rutaConfig, 'utf8')) as {
    id: string;
    nombre: string;
    estado: string;
    descripcion: string;
  };
  if (pueblo) comprobarIdentidad(config);
  const municipio = prueba
    ? { id: 'fixture', nombre: 'Escena de prueba', estado: 'listo', descripcion: 'Escena sintética de pruebas' }
    : config;
  const opciones: {
    id: string;
    modeloLidar?: string;
    modeloEdificio?: string;
    inventarioEdificios?: string;
    estadoCampo?: string;
  } = prueba
    ? {
        id: 'fixture',
        modeloLidar: 'fixture-lidar.json',
        inventarioEdificios: 'fixture-inventario.json',
        estadoCampo: 'fixture-estado.json',
      }
    : municipio;
  const titulo = municipio.id === 'common' ? municipio.nombre : `${municipio.nombre} en 3D`;
  // Un tema mal escrito detiene el build.
  const bruto = (municipio as { tema?: unknown }).tema;
  const tema = bruto === undefined ? undefined : { ...validarTema(bruto, municipio.nombre), nombre: municipio.nombre };
  // Nombres inventados en las pruebas, desordenados a propósito. Una lista mal escrita detiene el build.
  const colaboradores = prueba
    ? ['Zoe Prueba', 'Nuria Inventada', 'Álvaro de Mentira', 'Ñeca Ficticia']
    : validarColaboradores((municipio as { colaboradores?: unknown }).colaboradores ?? []);
  const presence = presenceConfig(
    municipio.id,
    (municipio as { presencia?: unknown }).presencia,
    loadEnv(mode, import.meta.dirname).VITE_PRESENCE_CONVEX_URL,
  );
  return {
    base: './',
    publicDir: prueba ? false : `${pueblo}public`,
    define: {
      __VERSION__: JSON.stringify(paquete.version),
      __COLABORADORES__: JSON.stringify(colaboradores),
      __PRESENCE__: JSON.stringify(presence),
      __MUNICIPIO__: JSON.stringify({
        id: opciones.id,
        nombre: municipio.nombre,
        estado: municipio.estado,
        modeloLidar: opciones.modeloLidar,
        modeloEdificio: opciones.modeloEdificio,
        inventarioEdificios: opciones.inventarioEdificios,
        estadoCampo: opciones.estadoCampo,
      }),
    },
    plugins: [
      react(),
      {
        name: 'municipio-metadata',
        // Tema, créditos y textos salen de aquí: al editarlo en desarrollo se arranca de nuevo.
        configureServer(server) {
          server.watcher.add(rutaConfig);
          server.watcher.on('change', (ruta) => {
            if (ruta === rutaConfig) void server.restart();
          });
        },
        transformIndexHtml: (html) => {
          const pagina = html
            .replace('__PUEBLO_TITLE__', () => escapeHtml(titulo))
            .replace('__PUEBLO_DESCRIPTION__', () => escapeHtml(municipio.descripcion));
          return tema ? ponerTema(pagina, tema) : pagina;
        },
      },
      pueblo ? licenciasComunes() : null,
    ],
    build: {
      chunkSizeWarningLimit: 1500,
      outDir: prueba ? '.playwright-dist' : 'dist',
      // Three y React van aparte. Convex se carga solo al abrir el visor con presencia habilitada.
      rolldownOptions: {
        output: { codeSplitting: { groups: [{ name: 'motor', test: /node_modules\/(?!convex\/)/ }] } },
      },
    },
  };
});
