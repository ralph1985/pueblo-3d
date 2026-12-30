import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import config from './config.json' with { type: 'json' };
import paquete from './package.json' with { type: 'json' };
import { validarColaboradores } from './src/colaboradores.ts';
import { ponerTema, validarTema } from './src/tema.ts';

const escapeHtml = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export default defineConfig(({ mode }) => {
  const prueba = mode === 'e2e';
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
  return {
    base: './',
    publicDir: prueba ? false : 'public',
    define: {
      __VERSION__: JSON.stringify(paquete.version),
      __COLABORADORES__: JSON.stringify(colaboradores),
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
        transformIndexHtml: (html) => {
          const pagina = html
            .replace('__PUEBLO_TITLE__', () => escapeHtml(titulo))
            .replace('__PUEBLO_DESCRIPTION__', () => escapeHtml(municipio.descripcion));
          return tema ? ponerTema(pagina, tema) : pagina;
        },
      },
    ],
    build: {
      chunkSizeWarningLimit: 1500,
      outDir: prueba ? '.playwright-dist' : 'dist',
      // Three y React van aparte: quien vuelve tras una actualización ya los tiene guardados.
      rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'motor', test: /node_modules/ }] } } },
    },
  };
});
