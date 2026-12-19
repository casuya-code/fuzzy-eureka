# Security Policy

## Reporting a vulnerability

Please do not open a public issue for suspected security vulnerabilities.

Use GitHub's private vulnerability reporting feature for this repository. If that is unavailable,
open a blank issue marked as security-sensitive and provide a safe way to continue the conversation.

## Secret handling

Never commit API keys or credentials. Configure `GROQ_API_KEY` through server environment variables
only. The frontend must continue to call `/api/chat` and must not contain provider credentials.
