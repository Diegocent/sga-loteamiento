#!/bin/bash
# Script de backup ejecutable independiente para Linux/Mac
# Uso: ./backup.sh [--db-uri URI] [--output-dir DIRECTORIO] [--db-path RUTA]

python3 backup_standalone.py "$@"

