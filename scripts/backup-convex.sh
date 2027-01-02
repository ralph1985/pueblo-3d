#!/usr/bin/env bash
set -Eeuo pipefail
umask 077

usage() {
  cat <<'USAGE'
Uso:
  scripts/backup-convex.sh --env-file RUTA_ABSOLUTA --output-dir RUTA_ABSOLUTA

El env file debe ser privado (sin permisos para grupo/otros) y contener solo:
  CONVEX_DEPLOY_KEY                    (clave cloud limitada a un deployment)
  o bien CONVEX_SELF_HOSTED_URL y CONVEX_SELF_HOSTED_ADMIN_KEY

No elimina copias anteriores. Requiere el CLI Convex fijado en node_modules,
Python 3, unzip y flock.
USAGE
}

fail() {
  printf 'backup-convex: %s\n' "$1" >&2
  exit 1
}

env_file=''
output_dir=''
while (($#)); do
  case "$1" in
    --env-file)
      (($# >= 2)) || fail 'falta la ruta de --env-file'
      env_file=$2
      shift 2
      ;;
    --output-dir)
      (($# >= 2)) || fail 'falta la ruta de --output-dir'
      output_dir=$2
      shift 2
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *) fail "opción desconocida: $1" ;;
  esac
done

[[ -n "$env_file" && "$env_file" == /* ]] || fail '--env-file debe ser una ruta absoluta'
[[ -n "$output_dir" && "$output_dir" == /* ]] || fail '--output-dir debe ser una ruta absoluta'

script_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)
repo_dir=$(cd -- "$script_dir/.." && pwd -P)
convex_cli="$repo_dir/node_modules/.bin/convex"
[[ -x "$convex_cli" ]] || fail "no está instalado el CLI fijado: $convex_cli"
command -v python3 >/dev/null || fail 'falta Python 3'
command -v unzip >/dev/null || fail 'falta unzip'
command -v flock >/dev/null || fail 'falta flock'
command -v realpath >/dev/null || fail 'falta realpath'

[[ -f "$env_file" && ! -L "$env_file" ]] || fail 'el env file debe ser un archivo regular, no un enlace simbólico'
env_file=$(realpath -- "$env_file")
env_mode=$(python3 - "$env_file" <<'PY'
import os
import re
import stat
import sys

path = sys.argv[1]
st = os.stat(path, follow_symlinks=False)
if not stat.S_ISREG(st.st_mode) or st.st_uid != os.getuid() or st.st_mode & 0o077:
    raise SystemExit("backup-convex: el env file debe pertenecer al usuario y tener permisos privados (p. ej. 600)")

values = {}
allowed = {"CONVEX_DEPLOY_KEY", "CONVEX_SELF_HOSTED_URL", "CONVEX_SELF_HOSTED_ADMIN_KEY"}
with open(path, encoding="utf-8") as source:
    for number, raw in enumerate(source, 1):
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        key, separator, value = line.partition("=")
        if not separator or not re.fullmatch(r"[A-Z][A-Z0-9_]*", key):
            raise SystemExit(f"backup-convex: línea {number} del env file no tiene formato KEY=VALUE")
        if key not in allowed or key in values:
            raise SystemExit(f"backup-convex: variable no permitida o duplicada en env file: {key}")
        value = value.strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in "'\"":
            value = value[1:-1]
        if not value or "\n" in value or "\r" in value:
            raise SystemExit(f"backup-convex: valor vacío o no válido en env file: {key}")
        values[key] = value

cloud = set(values) == {"CONVEX_DEPLOY_KEY"}
self_hosted = set(values) == {"CONVEX_SELF_HOSTED_URL", "CONVEX_SELF_HOSTED_ADMIN_KEY"}
if cloud:
    if not re.fullmatch(r"(?:dev|prod):[^|\s]+\|[^\s]+", values["CONVEX_DEPLOY_KEY"]):
        raise SystemExit("backup-convex: se requiere una clave Convex cloud limitada a un deployment")
    print("cloud")
elif self_hosted:
    if not re.fullmatch(r"https?://[^\s]+", values["CONVEX_SELF_HOSTED_URL"]):
        raise SystemExit("backup-convex: CONVEX_SELF_HOSTED_URL debe ser una URL HTTP(S)")
    if any(ch.isspace() for ch in values["CONVEX_SELF_HOSTED_ADMIN_KEY"]):
        raise SystemExit("backup-convex: CONVEX_SELF_HOSTED_ADMIN_KEY no puede contener espacios")
    print("self-hosted")
else:
    raise SystemExit("backup-convex: configura solo CONVEX_DEPLOY_KEY o el par self-hosted")
PY
) || exit $?

if [[ ! -e "$output_dir" ]]; then
  mkdir -p -- "$output_dir"
fi
[[ -d "$output_dir" && ! -L "$output_dir" ]] || fail 'output-dir debe ser un directorio real, no un enlace simbólico'
output_dir=$(realpath -- "$output_dir")
python3 - "$output_dir" <<'PY'
import os
import stat
import sys

path = sys.argv[1]
st = os.stat(path, follow_symlinks=False)
if not stat.S_ISDIR(st.st_mode) or st.st_uid != os.getuid() or st.st_mode & 0o077:
    raise SystemExit("backup-convex: output-dir debe pertenecer al usuario y tener permisos privados (p. ej. 700)")
PY

lock_file="$output_dir/.backup-convex.lock"
[[ ! -L "$lock_file" ]] || fail 'el archivo de lock no puede ser un enlace simbólico'
exec 9>"$lock_file"
chmod 600 "$lock_file"
flock -n 9 || fail 'ya hay una copia Convex en curso para este directorio'

staging_dir=$(mktemp -d --tmpdir="$output_dir" '.convex-export.XXXXXXXX')
temporary="$staging_dir/snapshot.zip"
scrubbed=''
cleanup() {
  [[ -z "$scrubbed" ]] || rm -f -- "$scrubbed"
  [[ -z "${temporary:-}" ]] || rm -f -- "$temporary"
  [[ -z "${staging_dir:-}" ]] || rm -rf -- "$staging_dir"
}
trap cleanup EXIT
trap 'exit 129' HUP
trap 'exit 130' INT
trap 'exit 143' TERM

printf 'Exportando Convex (%s)…\n' "$env_mode"
# env -i evita que variables de shell o un destino seleccionado en la sesión
# cambien qué deployment usa el CLI; --env-file aporta la autenticación explícita.
env -i HOME="${HOME:?HOME no está definido}" PATH="${PATH:?PATH no está definido}" \
  "$convex_cli" export --env-file "$env_file" --include-file-storage --path "$temporary"

scrubbed=$(mktemp --tmpdir="$output_dir" '.convex-scrubbed.XXXXXXXX.zip')
python3 - "$temporary" "$scrubbed" <<'PY'
import os
import shutil
import sys
import zipfile

source, destination = sys.argv[1:]
removed = 0
transient_tables = {"residentPresence", "residentPositions", "residentAnalyticsVisits"}

def transient(name):
    return name.split("/", 1)[0] in transient_tables

try:
    with zipfile.ZipFile(source, "r") as incoming, zipfile.ZipFile(destination, "w") as outgoing:
        outgoing.comment = incoming.comment
        for item in incoming.infolist():
            if transient(item.filename):
                removed += 1
                continue
            with incoming.open(item, "r") as reader, outgoing.open(item, "w", force_zip64=True) as writer:
                shutil.copyfileobj(reader, writer)
    with zipfile.ZipFile(destination, "r") as check:
        if any(transient(name) for name in check.namelist()):
            raise RuntimeError("el archivo contiene datos temporales de presencia o medición")
except Exception:
    try:
        os.unlink(destination)
    except FileNotFoundError:
        pass
    raise
os.replace(destination, source)
print(f"Entradas temporales omitidas: {removed} entradas.")
PY
scrubbed=''

unzip -tqq "$temporary" || fail 'el ZIP exportado no supera la comprobación de integridad'
archive_name="convex-backup-$(date -u +%Y%m%dT%H%M%SZ)-$$.zip"
archive_path="$output_dir/$archive_name"
[[ ! -e "$archive_path" ]] || fail "ya existe el destino $archive_path"
mv -n -- "$temporary" "$archive_path"
[[ ! -e "$temporary" ]] || fail 'el destino apareció durante el guardado; no se ha sobrescrito'
temporary=''
rmdir -- "$staging_dir"
staging_dir=''
chmod 600 "$archive_path"
printf 'Copia Convex validada: %s\n' "$archive_path"
