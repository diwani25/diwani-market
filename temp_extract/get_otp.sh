#!/bin/bash
docker compose -f /opt/diwani-platform/docker-compose.prod.yml exec -T db psql -U diwani_user -d diwani_db -c "SELECT code FROM users_otpcode WHERE is_used = false ORDER BY created_at DESC LIMIT 1;"
