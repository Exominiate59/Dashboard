from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    mongo_uri: str = "mongodb://mongo:27017"
    mongo_db: str = "dashboard"
    jwt_secret: str
    jwt_expire_hours: int = 24
    riot_api_key: str = ""
    github_client_id: str = ""
    github_client_secret: str = ""
    github_redirect_uri: str = "http://localhost:8080/api/github/oauth/callback"
    # Empty: the login reuses github_redirect_uri, already registered on the OAuth App.
    github_login_redirect_uri: str = ""
    google_client_id: str = ""
    google_client_secret: str = ""
    google_redirect_uri: str = "http://localhost:8080/api/auth/oauth/google/callback"
    frontend_url: str = "http://localhost:3000"
    admin_username: str = "admin"
    admin_email: str = ""
    admin_password: str = ""

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")


settings = Settings()
