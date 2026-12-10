
import sqlite3
from getpass import getpass
from werkzeug.security import generate_password_hash

DB_PATH = "instance/washroom.db"
EMAIL = "admin@campus-demo.edu"

password = getpass("Enter your new demo admin password: ")
confirm = getpass("Confirm your new password: ")

if password != confirm:
    print("Passwords do not match.")
    raise SystemExit(1)

if len(password) < 8:
    print("Password must contain at least 8 characters.")
    raise SystemExit(1)

conn = sqlite3.connect(DB_PATH)

try:
    result = conn.execute(
        """
        UPDATE users
        SET password_hash = ?
        WHERE LOWER(email) = ? AND role = 'admin'
        """,
        (generate_password_hash(password), EMAIL)
    )

    if result.rowcount == 0:
        print("Admin account not found.")
        conn.rollback()
    else:
        conn.commit()
        print("Demo admin password updated successfully.")

finally:
    conn.close()
