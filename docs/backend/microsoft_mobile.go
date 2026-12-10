package auth

// Login Microsoft (Entra ID) para o app mobile — copie este arquivo para
// GO/internal/handler/auth/microsoft_mobile.go e siga docs/backend/LOGIN-MICROSOFT-MOBILE.md.
//
// Por que um fluxo à parte: no web o callback grava o JWT num cookie HttpOnly e redireciona para o
// Next. No app o login roda num navegador do sistema (ASWebAuthenticationSession / Custom Tabs),
// que não compartilha cookies com o app. Então, quando o login começou pelo app, o callback gera um
// código de uso único (vale 2 minutos), redireciona para hubfractal://auth?code=... e o app troca
// esse código pelo mesmo AuthResponse do login legado em POST /auth/mobile/exchange.
// O JWT nunca trafega na URL.

import (
	"crypto/rand"
	"encoding/base64"
	"encoding/json"
	"net/http"
	"net/url"
	"os"
	"strings"
	"sync"
	"time"

	"golang.org/x/oauth2"

	"sistemaprospen.com.br/prospen-erp/internal/pkg/utils"
	"sistemaprospen.com.br/prospen-erp/internal/service"
)

const (
	mobileRedirectCookie = "microsoft_oidc_mobile_redirect"
	mobileCodeTTL        = 2 * time.Minute
)

type mobileCodeEntry struct {
	resp      *service.AuthResponse
	expiresAt time.Time
}

// mobileCodeStore guarda os códigos de uso único em memória. Funciona com uma instância da API;
// com várias réplicas atrás de um balanceador, troque por Redis/banco.
type mobileCodeStore struct {
	mu    sync.Mutex
	codes map[string]mobileCodeEntry
}

var mobileCodes = &mobileCodeStore{codes: map[string]mobileCodeEntry{}}

func (s *mobileCodeStore) put(resp *service.AuthResponse) (string, error) {
	b := make([]byte, 32)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	code := base64.RawURLEncoding.EncodeToString(b)

	s.mu.Lock()
	defer s.mu.Unlock()
	now := time.Now()
	for k, v := range s.codes { // limpeza oportunista dos vencidos
		if now.After(v.expiresAt) {
			delete(s.codes, k)
		}
	}
	s.codes[code] = mobileCodeEntry{resp: resp, expiresAt: now.Add(mobileCodeTTL)}
	return code, nil
}

func (s *mobileCodeStore) take(code string) (*service.AuthResponse, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	e, ok := s.codes[code]
	if !ok {
		return nil, false
	}
	delete(s.codes, code) // uso único
	if time.Now().After(e.expiresAt) {
		return nil, false
	}
	return e.resp, true
}

// allowedMobileRedirect aceita só redirects do próprio app. MOBILE_REDIRECT_PREFIXES (separado por
// vírgula) permite incluir "exp://" em desenvolvimento com o Expo Go. Padrão: "hubfractal://".
func allowedMobileRedirect(uri string) bool {
	prefixes := os.Getenv("MOBILE_REDIRECT_PREFIXES")
	if strings.TrimSpace(prefixes) == "" {
		prefixes = "hubfractal://"
	}
	for _, p := range strings.Split(prefixes, ",") {
		if p = strings.TrimSpace(p); p != "" && strings.HasPrefix(uri, p) {
			return true
		}
	}
	return false
}

// MicrosoftMobileStart — GET /auth/microsoft/mobile/start?redirect_uri=hubfractal://auth
// Igual ao MicrosoftLogin, mas redireciona direto (302) para a Microsoft em vez de devolver JSON,
// e marca a sessão de login como "mobile" num cookie temporário.
func (h *Handler) MicrosoftMobileStart(w http.ResponseWriter, r *http.Request) {
	if h.microsoft == nil {
		utils.JSONError(w, "Microsoft OIDC não configurado", http.StatusInternalServerError)
		return
	}

	redirectURI := r.URL.Query().Get("redirect_uri")
	if !allowedMobileRedirect(redirectURI) {
		utils.JSONError(w, "redirect_uri não permitido", http.StatusBadRequest)
		return
	}

	state, err := randB64(32)
	if err != nil {
		utils.JSONError(w, "Erro ao gerar state", http.StatusInternalServerError)
		return
	}
	nonce, err := randB64(32)
	if err != nil {
		utils.JSONError(w, "Erro ao gerar nonce", http.StatusInternalServerError)
		return
	}
	codeVerifier, err := randB64(64)
	if err != nil {
		utils.JSONError(w, "Erro ao gerar pkce", http.StatusInternalServerError)
		return
	}

	setTempCookie(w, "microsoft_oidc_state", state)
	setTempCookie(w, "microsoft_oidc_nonce", nonce)
	setTempCookie(w, "microsoft_oidc_code_verifier", codeVerifier)
	setTempCookie(w, mobileRedirectCookie, base64.RawURLEncoding.EncodeToString([]byte(redirectURI)))

	authURL := h.microsoft.oauth2Config.AuthCodeURL(
		state,
		oauth2.SetAuthURLParam("response_mode", "query"),
		oauth2.SetAuthURLParam("nonce", nonce),
		oauth2.SetAuthURLParam("code_challenge", pkceChallenge(codeVerifier)),
		oauth2.SetAuthURLParam("code_challenge_method", "S256"),
		oauth2.SetAuthURLParam("prompt", "select_account"),
	)
	http.Redirect(w, r, authURL, http.StatusFound)
}

// mobileRedirectFromCookie devolve o redirect do app se este login começou pelo mobile.
func mobileRedirectFromCookie(r *http.Request) (string, bool) {
	c, err := r.Cookie(mobileRedirectCookie)
	if err != nil || c.Value == "" {
		return "", false
	}
	raw, err := base64.RawURLEncoding.DecodeString(c.Value)
	if err != nil || !allowedMobileRedirect(string(raw)) {
		return "", false
	}
	return string(raw), true
}

func appendQuery(base, key, value string) string {
	sep := "?"
	if strings.Contains(base, "?") {
		sep = "&"
	}
	return base + sep + key + "=" + url.QueryEscape(value)
}

// finishMobileLogin é chamado pelo MicrosoftCallback logo depois de criar a sessão. Se o login
// começou pelo app, redireciona para o app com o código de uso único e retorna true.
func (h *Handler) finishMobileLogin(w http.ResponseWriter, r *http.Request, resp *service.AuthResponse) bool {
	redirect, ok := mobileRedirectFromCookie(r)
	if !ok {
		return false
	}
	clearCookie(w, mobileRedirectCookie)

	code, err := mobileCodes.put(resp)
	if err != nil {
		http.Redirect(w, r, appendQuery(redirect, "error", "falha ao criar sessão"), http.StatusFound)
		return true
	}
	http.Redirect(w, r, appendQuery(redirect, "code", code), http.StatusFound)
	return true
}

// failMobileLogin: em erros do callback, devolve o erro para o app (em vez de JSON no navegador).
func (h *Handler) failMobileLogin(w http.ResponseWriter, r *http.Request, msg string) bool {
	redirect, ok := mobileRedirectFromCookie(r)
	if !ok {
		return false
	}
	clearCookie(w, mobileRedirectCookie)
	http.Redirect(w, r, appendQuery(redirect, "error", msg), http.StatusFound)
	return true
}

// MobileExchange — POST /auth/mobile/exchange {"code": "..."} → { token, user, permissions }
func (h *Handler) MobileExchange(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Code string `json:"code"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil || strings.TrimSpace(body.Code) == "" {
		utils.JSONError(w, "code ausente", http.StatusBadRequest)
		return
	}

	resp, ok := mobileCodes.take(strings.TrimSpace(body.Code))
	if !ok {
		utils.JSONError(w, "código inválido ou expirado", http.StatusUnauthorized)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(resp)
}
