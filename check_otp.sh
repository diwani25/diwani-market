#!/bin/bash
docker exec diwani_db_prod psql -U diwani_user -d diwani_db -c "SELECT table_name FROM information_schema.tables WHERE table_name LIKE 'users%';"
echo "---"
docker exec diwani_db_prod psql -U diwani_user -d diwani_db -c "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name;"

