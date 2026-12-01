#!/usr/bin/env python3
"""
Creates the event_log table in your MySQL database (local or Azure).
Uses the same environment variables as your test_db.py:
  MPS_DB_HOST  MPS_DB_USER  MPS_DB_PASSWORD  [MPS_DB_PORT]

PowerShell example:
  $env:MPS_DB_HOST = "yourserver.mysql.database.azure.com"
  $env:MPS_DB_USER = "mpsadmin"
  $env:MPS_DB_PASSWORD = "your-password"
  python tools/setup_azure_db.py
"""
import os, sys, pathlib
import mysql.connector
from mysql.connector import Error

missing = [v for v in ('MPS_DB_HOST', 'MPS_DB_USER', 'MPS_DB_PASSWORD') if not os.getenv(v)]
if missing:
    sys.exit('Missing environment variables: ' + ', '.join(missing))

sql = (pathlib.Path(__file__).parent.parent / 'db' / 'schema.sql').read_text(encoding='utf8')
statements = [s.strip() for s in sql.split(';') if s.strip() and not all(l.strip().startswith('--') or not l.strip() for l in s.splitlines())]

try:
    conn = mysql.connector.connect(host=os.environ['MPS_DB_HOST'], user=os.environ['MPS_DB_USER'],
                                   password=os.environ['MPS_DB_PASSWORD'], port=int(os.getenv('MPS_DB_PORT', '3306')),
                                   connection_timeout=15)
    cur = conn.cursor()
    for s in statements:
        cur.execute(s)
    conn.commit()
    cur.execute('SHOW TABLES')
    print('Done. Tables now in mps_information_tree:', [r[0] for r in cur.fetchall()])
except Error as e:
    sys.exit(f'Database setup failed: {e}')
finally:
    try: conn.close()
    except Exception: pass
