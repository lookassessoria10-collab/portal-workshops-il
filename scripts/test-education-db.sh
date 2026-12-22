#!/usr/bin/env bash
# Aplica 001→última migração em um PostgreSQL LOCAL e DESCARTÁVEL e executa os testes SQL
# de segurança da IL Educação. Nunca aponte este script para o Supabase real.
#
# Uso: scripts/test-education-db.sh            (usa psql local; requer createdb/dropdb)
#      PGTEST_DB=outro_nome scripts/test-education-db.sh
set -euo pipefail

DB="${PGTEST_DB:-il_educacao_test}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PSQL=(psql -q -X -v ON_ERROR_STOP=1 -d "$DB")
export PGOPTIONS="-c client_min_messages=warning"

case "${PGHOST:-localhost}" in
  *supabase.co*|*supabase.com*) echo "Recusado: PGHOST aponta para Supabase." >&2; exit 1 ;;
esac

dropdb --if-exists "$DB"
createdb "$DB"

"${PSQL[@]}" -f "$ROOT/supabase/tests/00_supabase_stub.sql"
for migration in "$ROOT"/supabase/migrations/*.sql; do
  echo "→ aplicando $(basename "$migration")"
  "${PSQL[@]}" -f "$migration"
done
"${PSQL[@]}" -f "$ROOT/supabase/storage.sql"

echo "→ reaplicando a última migração (idempotência)"
"${PSQL[@]}" -f "$(ls "$ROOT"/supabase/migrations/*.sql | tail -n 1)"

echo "→ testes de segurança"
for test in "$ROOT"/supabase/tests/education_rls.test.sql "$ROOT"/supabase/tests/education_editor.test.sql "$ROOT"/supabase/tests/education_direct_publish.test.sql; do
  PGOPTIONS="-c client_min_messages=notice" "${PSQL[@]}" -f "$test" 2>&1 | sed -e 's/^psql:[^ ]* NOTICE:  //'
  test "${PIPESTATUS[0]}" -eq 0
done

dropdb "$DB"
