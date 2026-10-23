
import os
import sys
import mysql.connector
from mysql.connector import Error


def main():
    print("Starting MySQL connection test...", flush=True)

    # Make sure the required environment variables exist.
    required_variables = [
        "MPS_DB_HOST",
        "MPS_DB_USER",
        "MPS_DB_PASSWORD",
    ]

    missing = [
        name for name in required_variables
        if not os.getenv(name)
    ]

    if missing:
        print(
            "Missing environment variables: "
            + ", ".join(missing)
        )
        print("Set them in your PowerShell terminal first.")
        sys.exit(1)

    config = {
        "host": os.environ["MPS_DB_HOST"],
        "user": os.environ["MPS_DB_USER"],
        "password": os.environ["MPS_DB_PASSWORD"],
        "port": int(os.getenv("MPS_DB_PORT", "3306")),
        "database": "mps_information_tree",
        "connection_timeout": 10,
    }

    connection = None

    try:
        connection = mysql.connector.connect(**config)

        cursor = connection.cursor()

        cursor.execute("SELECT DATABASE(), VERSION()")
        database, version = cursor.fetchone()

        print("\nSuccessfully connected to MySQL!")
        print(f"Database: {database}")
        print(f"MySQL version: {version}")

        # Verify the tables required by the crawler.
        cursor.execute("SHOW TABLES")
        tables = [row[0] for row in cursor.fetchall()]

        print("\nTables found:")
        for table in tables:
            print(f"  - {table}")

        required_tables = {"source_sites", "resources"}
        missing_tables = required_tables - set(tables)

        if missing_tables:
            print(
                "\nWARNING: Required tables are missing: "
                + ", ".join(sorted(missing_tables))
            )
            sys.exit(1)

        # Verify the district website record.
        cursor.execute("""
            SELECT site_id, site_name, base_url
            FROM source_sites
            WHERE base_url = %s
        """, ("https://www.mpsomaha.org/",))

        site = cursor.fetchone()

        if site:
            print("\nDistrict website record found:")
            print(f"  Site ID: {site[0]}")
            print(f"  Name: {site[1]}")
            print(f"  URL: {site[2]}")
        else:
            print(
                "\nWARNING: The Millard Public Schools "
                "website record was not found."
            )

        # Verify the resource URL hash column exists.
        cursor.execute("SHOW COLUMNS FROM resources")
        columns = {row[0] for row in cursor.fetchall()}

        if "url_hash" in columns:
            print("\nResource URL hash column found.")
        else:
            print("\nWARNING: resources.url_hash is missing.")
            sys.exit(1)

        cursor.close()

    except Error as error:
        print(f"\nMySQL connection/test failed: {error}")
        sys.exit(1)

    finally:
        if connection is not None and connection.is_connected():
            connection.close()
            print("\nDatabase connection closed.")


if __name__ == "__main__":
    main()
