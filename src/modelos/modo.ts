export function modoGeometria(opciones: URLSearchParams) {
  const modo = opciones.get('modelo');
  if (opciones.get('lidar') === '0' || modo === 'original') return 'original';
  return modo === 'lidar' ? 'lidar' : 'personalizado';
}
