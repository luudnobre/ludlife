import { useState } from 'react'
import { api } from './storage'
import { ArrowRight, Eye, EyeOff } from 'lucide-react'
export function Logo() {
  return (
    <span className="logo">
      Lud <i>Life</i>
      <sup>27’s</sup>
    </span>
  )
}
export function Login({ recovery, finish }: { recovery: boolean; finish: () => void }) {
  const [reset, ask] = useState(false),
    [password, pass] = useState(''),
    [email, address] = useState(''),
    [show, peek] = useState(false),
    [msg, note] = useState(''),
    [busy, wait] = useState(false)
  async function send() {
    if (!api || busy) return
    wait(true)
    note('')
    try {
      if (recovery) {
        const { error } = await api.auth.updateUser({ password })
        if (error)
          note(
            'Não consegui alterar. Use uma senha nova de pelo menos 10 caracteres ou solicite outro link.',
          )
        else finish()
      } else if (reset) {
        const { error } = await api.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: location.origin + '/',
        })
        note(
          error
            ? 'Confira sua conexão e tente novamente em alguns minutos.'
            : 'Se o endereço estiver cadastrado, procure o link na sua caixa de entrada e no spam.',
        )
      } else {
        const { error } = await api.auth.signInWithPassword({ email: email.trim(), password })
        if (error) note('Não consegui entrar. Confira seu e-mail, senha e a confirmação da conta.')
      }
    } catch {
      note('Verifique sua conexão.')
    } finally {
      wait(false)
    }
  }
  return (
    <main className="login">
      <div className="story">
        <Logo />
        <div>
          <p className="overline">Meu diário de 2027</p>
          <h1>
            Um dia
            <br />
            de <i>cada vez.</i>
          </h1>
        </div>
      </div>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          send()
        }}
      >
        <div className="mini-logo">
          <Logo />
        </div>
        <h2>{recovery ? 'Nova senha' : reset ? 'Recuperar acesso' : 'Bem-vinda de volta'}</h2>
        {!recovery && (
          <label>
            E-mail
            <input
              type="email"
              autoComplete="username"
              value={email}
              required
              onChange={(e) => address(e.target.value)}
            />
          </label>
        )}
        {!reset && (
          <label>
            {recovery ? 'Senha nova · mínimo de 10 caracteres' : 'Senha'}
            <span className="pwd">
              <input
                type={show ? 'text' : 'password'}
                minLength={recovery ? 10 : 1}
                required
                autoComplete={recovery ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => pass(e.target.value)}
              />
              <button
                className="icon"
                type="button"
                aria-label={show ? 'Ocultar senha' : 'Mostrar senha'}
                onClick={() => peek(!show)}
              >
                {show ? <EyeOff /> : <Eye />}
              </button>
            </span>
          </label>
        )}
        {msg && (
          <p role="status" className="muted">
            {msg}
          </p>
        )}
        <button type="submit" className="btn primary" disabled={busy}>
          {busy ? 'Aguarde…' : recovery ? 'Salvar senha' : reset ? 'Enviar link' : 'Entrar'}{' '}
          <ArrowRight />
        </button>
        {!recovery && (
          <button
            type="button"
            className="link"
            onClick={() => {
              ask(!reset)
              note('')
            }}
          >
            {reset ? 'Voltar ao login' : 'Esqueci minha senha'}
          </button>
        )}
      </form>
    </main>
  )
}
