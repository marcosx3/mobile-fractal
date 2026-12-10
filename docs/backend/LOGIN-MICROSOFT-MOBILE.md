# Login Microsoft no app (patch opcional do backend Go)

O app já funciona **sem mexer no backend** usando o login legado (`POST /auth/login`, e-mail e senha):
o Go devolve `{ token, user, permissions }` e todas as rotas `/api/v1/*` aceitam
`Authorization: Bearer <token>` (ver `internal/middleware/auth.go`).

O login Microsoft do web **não serve direto para o app**: o callback grava o JWT num cookie
HttpOnly e redireciona para o Next. Este patch adiciona um fluxo paralelo para o mobile, sem
alterar o comportamento do web.

## Como funciona

```
App ──abre navegador do sistema──▶ GET /auth/microsoft/mobile/start?redirect_uri=hubfractal://auth
                                     (mesmo state/nonce/PKCE do web + cookie "mobile")
      ◀── login Microsoft ──▶ GET /auth/microsoft/callback   (a MESMA URL já registrada no Entra)
                                     cria a sessão (LoginWithMicrosoft) e, se for mobile:
      ◀── 302 hubfractal://auth?code=<uso único, 2 min>
App ── POST /auth/mobile/exchange {code} ──▶ { token, user, permissions }
```

O JWT nunca vai na URL; o código é de uso único e expira em 2 minutos.

## Passos

1. Copie `microsoft_mobile.go` para `GO/internal/handler/auth/microsoft_mobile.go`.

2. Registre as rotas em `internal/router/auth_routes.go`:

   ```go
   mux.HandleFunc("GET /auth/microsoft/mobile/start", authHandler.MicrosoftMobileStart)
   mux.HandleFunc("POST /auth/mobile/exchange", authHandler.MobileExchange)
   ```

3. Em `internal/handler/auth/auth_handler.go`, no `MicrosoftCallback`, duas inserções:

   - Logo no início, no tratamento do erro devolvido pela Microsoft:

     ```go
     if errParam := r.URL.Query().Get("error"); errParam != "" {
         if h.failMobileLogin(w, r, "login Microsoft cancelado ou recusado") { // ← novo
             return
         }
         utils.JSONError(w, "Falha no login Microsoft", http.StatusUnauthorized)
         return
     }
     ```

   - Depois de criar a sessão, **antes** do `setAuthCookie`:

     ```go
     resp, err := h.service.LoginWithMicrosoft(r.Context(), email)
     if err != nil {
         if h.failMobileLogin(w, r, "usuário sem acesso ao Hub") { // ← novo
             return
         }
         utils.JSONError(w, "falha ao criar sessão", http.StatusInternalServerError)
         return
     }
     if h.finishMobileLogin(w, r, resp) { // ← novo
         return
     }
     setAuthCookie(w, resp.Token)
     ```

4. Variável de ambiente (opcional). Em desenvolvimento com o Expo Go o redirect é `exp://...`:

   ```
   MOBILE_REDIRECT_PREFIXES=hubfractal://,exp://
   ```

   Em produção deixe só `hubfractal://` (é o padrão se a variável não existir).

5. Considere aplicar o mesmo rate limit do login legado em `POST /auth/mobile/exchange`.

6. No app, ligue o botão: `EXPO_PUBLIC_MS_LOGIN=1` no `.env`.

## Observações

- **Nada muda no Entra ID**: o redirect URI continua sendo o `/auth/microsoft/callback` da API.
- Os códigos ficam em memória. Com mais de uma réplica da API atrás de balanceador, troque o
  `mobileCodeStore` por Redis/banco (ou use sticky session).
- O arquivo foi compilado contra stubs das dependências (`oauth2`, `utils`, `service`) com as
  mesmas assinaturas do projeto. Rode `go build ./...` e os testes do pacote `auth` depois de
  aplicar.
