import type { WebGLProgramParametersWithUniforms } from 'three';
import { alumbrar } from './luces';
import { ocluir } from './oclusion';

/** `onBeforeCompile` de los materiales del pueblo: farolas y oclusión ambiental. */
export function iluminar(s: WebGLProgramParametersWithUniforms) {
  alumbrar(s);
  ocluir(s);
}
