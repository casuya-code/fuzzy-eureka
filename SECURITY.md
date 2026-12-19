# Security Policy

## Reporting a vulnerability

Please do not open a public issue for suspected security vulnerabilities.

Use GitHub's private vulnerability reporting feature for this repository. If that is unavailable,
open a blank issue marked as security-sensitive and provide a safe way to continue the conversation.

## Secret handling

Never commit API keys or credentials. Online AI visitors provide their own Groq API key when prompted.
The app keeps it in memory for the current tab and sends it to `/api/chat` over HTTPS in an
authorization header; the serverless function forwards it to Groq without storing it. Do not add a
shared `GROQ_API_KEY` to server environment variables or hard-code keys in frontend files.
