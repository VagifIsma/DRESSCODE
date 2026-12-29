#!/bin/sh
# Start a portable release or the checked-out project.
set -eu
cd "$(dirname "$0")"
umask 077
export DRESSCODE_HOST=127.0.0.1
if [ -x ./runtime/node ] && [ -f ./runtime/start.mjs ]; then
    exec ./runtime/node --env-file-if-exists=.env ./runtime/start.mjs
fi
if [ -x ./.local/tools/node/bin/node ]; then
    export PATH="$PWD/.local/tools/node/bin:$PATH"
fi
if ! command -v node >/dev/null 2>&1 || ! node -e 'process.exit(Number(process.versions.node.split(".")[0])>=24?0:1)'; then
    printf '%s\n' 'Для запуска исходников нужен Node.js 24 или новее. В архив Linux уже включена среда запуска.' >&2
    exit 1
fi
if [ "${1:-}" = "--npm" ]; then
    shift
    if [ -x ./.local/tools/jdk/bin/java ]; then
        export JAVA_HOME="$PWD/.local/tools/jdk"
    fi
    if [ -d ./.local/android-sdk ]; then
        export ANDROID_HOME="$PWD/.local/android-sdk" GRADLE_USER_HOME="$PWD/.local/gradle"
    fi
    if [ -x ./.local/webkit ]; then
        export DRESS_WEBKIT="$PWD/.local/webkit"
        export LD_LIBRARY_PATH="$PWD/.local/browser-libs/usr/lib/x86_64-linux-gnu${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
    fi
    exec npm "$@"
fi
if [ ! -x ./node_modules/.bin/tsx ]; then
    npm ci --include=dev --no-audit --no-fund
fi
if [ ! -f dist/index.html ] || [ ! -f dist/sw.js ] || [ "${1:-}" = "--build" ]; then
    npm run build
fi
exec node --env-file-if-exists=.env --import tsx server/start.ts
