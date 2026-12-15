"""Print a random SECRET_KEY for Vercel or backend/.env.

Usage:  python generate_secret_key.py
"""

import secrets

if __name__ == "__main__":
    print(secrets.token_urlsafe(64))
