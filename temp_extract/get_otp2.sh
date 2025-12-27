#!/bin/bash
docker exec diwani_db_prod psql -U diwani_user -d diwani_db -c "SELECT code, phone_number, purpose, expires_at FROM otp_codes ORDER BY created_at DESC LIMIT 5;"

