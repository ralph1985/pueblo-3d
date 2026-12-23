import municipio from '../../config.json' with { type: 'json' };

export { municipio };
export const pending = municipio.estado === 'pendiente';
export const preview = 'http://127.0.0.1:43517';
export const scene = pending ? 'http://127.0.0.1:43518' : preview;
export const hardware = process.env.PW_GL === 'hardware';
