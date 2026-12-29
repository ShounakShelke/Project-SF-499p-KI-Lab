# KI-Studio Local Bridge (`127.0.0.1:8787`)

Connects the live **GitHub Pages** deployment (`https://shounakshelke.github.io/Project-SF-499p-Astryx-KG-Lab/`) securely to your local **Gemini account** (via SF-499p FastAPI backend) and optional **Antigravity (`agy`)** terminal binary.

## 3-Step Quick Start

1. Start the local bridge:
   ```bash
   node local-bridge/server.mjs
   ```
2. *(Optional for Gemini ADC / Apple On-Device cascade)* Start the SF-499p backend in a second terminal:
   ```bash
   python3 run.py
   ```
3. Open **KI-Studio** on GitHub Pages → click the **Bridge** status pill in the top bar → click **Connect Local Gemini / `agy`**. It performs a local loopback redirect to `http://127.0.0.1:8787/connect`, issues an ephemeral in-memory pairing token, and redirects straight back.

Zero secrets, API keys, or OAuth tokens are ever stored on GitHub or in Supabase.
