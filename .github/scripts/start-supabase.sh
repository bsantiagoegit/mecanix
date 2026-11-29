#!/usr/bin/env bash
# Arranca Supabase local en el CI de forma tolerante a fallos del entorno.
#
# Por qué existe (dos fallos reales del job "Database"):
#   1. public.ecr.aws limita las descargas anónimas ("Data limit exceeded" / "toomanyrequests").
#      Si las imágenes se bajan durante `supabase start`, un fallo deja el arranque a medias.
#   2. Un arranque fallido puede dejar tomado el puerto 54322 ("address already in use"), y
#      borrar los contenedores no siempre lo libera.
#
# Qué hace:
#   - Baja las imágenes ANTES, con reintentos y espera creciente (si falla, `supabase start`
#     lo intenta por su cuenta: bajarlas antes es una optimización, no un requisito).
#   - Reintenta `supabase start` hasta 3 veces. Entre intentos limpia contenedores y red y
#     reinicia Docker, que libera cualquier puerto que haya quedado tomado.
#   - Si todo falla, imprime quién usa los puertos y el estado de Docker para poder diagnosticar.
set -uo pipefail

# Etiquetas que usa la versión del CLI fijada en el workflow (supabase/setup-cli, version: 3.0.0).
# Al subir el CLI pueden cambiar: no pasa nada grave (el CLI baja lo que falte), pero conviene
# actualizarlas para seguir evitando el límite del registro.
ECR=public.ecr.aws/supabase
GHCR=ghcr.io/supabase
IMAGES=(
  "postgres:17.11.0.011"
  "gotrue:v2.197.0"
  "postgrest:v16.5"
  "kong:2.8.1"
)
EXCLUDED=studio,imgproxy,edge-runtime,logflare,vector,supavisor,realtime,storage-api,mailpit,postgres-meta
PORTS='543(2[0-9])'
PULL_ATTEMPTS=4
START_ATTEMPTS=3

warn() { echo "::warning::$*"; }

pull_image() {
  local image=$1 try delay=5
  for ((try = 1; try <= PULL_ATTEMPTS; try++)); do
    if docker pull --quiet "$ECR/$image" >/dev/null; then
      echo "Imagen lista: $image"
      return 0
    fi
    # La imagen de Postgres también se publica en GitHub Container Registry.
    if [[ $image == postgres:* ]] && docker pull --quiet "$GHCR/$image" >/dev/null; then
      docker tag "$GHCR/$image" "$ECR/$image"
      echo "Imagen lista (desde ghcr.io): $image"
      return 0
    fi
    echo "Descarga de $image falló (intento $try de $PULL_ATTEMPTS); espera ${delay}s"
    sleep "$delay"
    delay=$((delay * 2))
  done
  warn "No se pudo bajar $image antes de arrancar; lo intentará supabase start"
  return 1
}

prepull_images() {
  local image
  for image in "${IMAGES[@]}"; do
    pull_image "$image" || true
  done
}

diagnose() {
  echo "::group::Diagnóstico: puertos 54320-54329 en uso"
  ss -ltnp 2>/dev/null | grep -E ":${PORTS}\b" || echo "(ningún proceso escucha en esos puertos)"
  echo "::endgroup::"
  echo "::group::Diagnóstico: contenedores y redes de Docker"
  docker ps -a --format 'table {{.Names}}\t{{.Status}}\t{{.Ports}}' || true
  docker network ls || true
  echo "::endgroup::"
}

reset_docker() {
  supabase stop --no-backup || true
  docker ps -aq --filter "name=supabase_" | xargs -r docker rm -f
  docker network rm supabase_network_macanix-web 2>/dev/null || true
  # Reiniciar Docker libera los puertos que un arranque fallido dejó tomados.
  sudo systemctl restart docker || warn "No se pudo reiniciar Docker"
  local i
  for ((i = 0; i < 30; i++)); do
    docker info >/dev/null 2>&1 && return 0
    sleep 2
  done
  warn "Docker no respondió tras reiniciarlo"
}

prepull_images

for ((attempt = 1; attempt <= START_ATTEMPTS; attempt++)); do
  if supabase start -x "$EXCLUDED"; then
    exit 0
  fi
  warn "supabase start falló (intento $attempt de $START_ATTEMPTS)"
  diagnose
  if ((attempt < START_ATTEMPTS)); then
    reset_docker
    prepull_images
    sleep $((attempt * 10))
  fi
done

echo "::error::supabase start falló $START_ATTEMPTS veces"
exit 1
