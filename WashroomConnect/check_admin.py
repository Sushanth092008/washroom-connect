
import sqlite3

conn = sqlite3.connect("instance/washroom.db")
conn.row_factory = sqlite3.Row

admins = conn.execute(
    "SELECT id, name, email, role FROM users WHERE role = 'admin'"
).fetchall()

print("ADMIN ACCOUNTS:")
for admin in admins:
    print(dict(admin))

conn.close()
