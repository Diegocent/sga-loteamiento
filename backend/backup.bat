@echo off
REM Script de backup ejecutable independiente para Windows
REM Uso: backup.bat [--db-uri URI] [--output-dir DIRECTORIO] [--db-path RUTA]

python backup_standalone.py %*

