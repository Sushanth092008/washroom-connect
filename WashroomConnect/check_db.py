import sqlite3

connection = sqlite3.connect("instance/washroom.db")
cursor = connection.cursor()

tables = cursor.execute(
    "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name"
).fetchall()

print("\nDATABASE TABLES")

for table in tables:
    name = table[0]
    count = cursor.execute(
        f'SELECT COUNT(*) FROM "{name}"'
    ).fetchone()[0]
    print(f"{name}: {count} records")

connection.close()