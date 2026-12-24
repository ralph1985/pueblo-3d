export function modoGeometria(opciones: URLSearchParams) {
  const modo = opciones.get('modelo');
  if (opciones.get('lidar') === '0' || modo === 'original') return 'original';
  return modo === 'lidar' ? 'lidar' : 'personalizado';
}

export function compararGeometria(
  url: URL, modo: ReturnType<typeof modoGeometria>, enriquecimiento?: boolean,
) {
  const salida = new URL(url);
  salida.searchParams.delete('lidar');
  salida.searchParams.set('modelo', modo);
  if (modo === 'personalizado' && enriquecimiento !== undefined) {
    salida.searchParams.set('enriquecimiento', enriquecimiento ? '1' : '0');
  } else {
    salida.searchParams.delete('enriquecimiento');
  }
  return salida.search + salida.hash;
}
